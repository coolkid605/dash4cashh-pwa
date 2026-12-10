import express from "express";
import rateLimit from "express-rate-limit";
import path from "node:path";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false }));

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.SPORTSDATAIO_API_KEY;
const API_ROOT = "https://api.sportsdata.io/v3";
const SPORT_CODES = new Set(["NBA", "WNBA", "NFL", "MLB", "NHL", "UFC"]);
const providerSport = code => code === "UFC" ? "mma" : code.toLowerCase();
const cache = new Map();
const TTL_MS = 30_000;

const text = (...values) => values.find(v => v !== undefined && v !== null && String(v).trim() !== "") ?? "";
const arr = value => Array.isArray(value) ? value : [];
const num = value => Number.isFinite(Number(value)) ? Number(value) : null;

async function providerGet(path) {
  if (!API_KEY) throw new Error("Sports data provider key is not configured.");
  const response = await fetch(`${API_ROOT}/${path}`, {
    headers: { "Ocp-Apim-Subscription-Key": API_KEY, "Accept": "application/json" },
    signal: AbortSignal.timeout(12_000)
  });
  if (!response.ok) {
    const detail = response.status === 401 || response.status === 403
      ? "Sports data key is not authorized for this feed."
      : `Sports data provider returned HTTP ${response.status}.`;
    throw new Error(detail);
  }
  return response.json();
}

function normalizeMarket(market, event, sport, type) {
  const outcomes = arr(market.BettingOutcomes || market.BettingOutcome || market.Outcomes || market.outcomes);
  const marketName = String(text(market.MarketTypeName, market.MarketName, market.Name, market.BetTypeName, market.MarketType, "Market"));
  const player = text(market.PlayerName, market.ParticipantName, market.Player?.Name, market.Participant?.Name,
    market.EntityName, marketName.match(/(?:^| - )(.+?) (?:Over|Under|To Score|Points|Rebounds|Assists)/i)?.[1]);
  const isPlayer = Boolean(player) && type === "player";
  const isTeam = !player;
  if (type === "player" && !isPlayer) return null;
  if (type === "team" && !isTeam) return null;

  const line = text(market.Line, market.Points, market.Total, market.Spread, market.Handicap,
    (()=>{const outcome=outcomes.find(o=>num(text(o.Points,o.Line,o.Value))!==null);return outcome?text(outcome.Points,outcome.Line,outcome.Value):"";})());
  if (!line) return null;
  const team = text(market.Team, market.TeamName, market.Participant?.Name, event.AwayTeam, event.HomeTeam);
  const opponent = text(event.HomeTeam && event.AwayTeam ? (team === event.HomeTeam ? event.AwayTeam : event.HomeTeam) : "", event.Opponent);
  const id = text(market.BettingMarketID, market.MarketID, market.Id, `${event.BettingEventID || event.EventID}-${marketName}-${player || team}`);
  return {
    id: String(id), sport, player: String(isPlayer ? player : text(market.TeamName, market.ParticipantName, marketName)),
    team: String(team), opponent: String(opponent), market: marketName, line: String(line),
    trend: "More / Less", last: "Live provider market", icon: ({NBA:"🏀",WNBA:"🏀",NFL:"🏈",MLB:"⚾",NHL:"🏒",UFC:"🥊"})[sport] || "🏟️",
    eventId: text(event.BettingEventID, event.EventID, event.Id), updatedAt: text(market.Updated, market.LastUpdated, event.Updated)
  };
}

app.get("/api/health", (_req, res) => res.json({
  ok: true,
  service: "DASH4CASHH data API",
  providerConfigured: Boolean(API_KEY),
  realMoneyEnabled: false,
  timestamp: new Date().toISOString()
}));

app.get("/api/board", async (req, res) => {
  const sport = String(req.query.sport || "NBA").toUpperCase();
  const type = String(req.query.type || "player").toLowerCase();
  const requestedSports = sport === "ALL" ? [...SPORT_CODES] : [sport];
  if (requestedSports.some(code => !SPORT_CODES.has(code))) return res.status(400).json({ error: "Unsupported sport for this feed." });
  if (!["player", "team"].includes(type)) return res.status(400).json({ error: "type must be player or team." });
  if (!API_KEY) return res.status(503).json({ error: "Live sports feed is not connected yet.", code: "PROVIDER_KEY_REQUIRED", picks: [] });

  const today = new Date().toISOString().slice(0, 10);
  const cacheKey = `${sport}:${type}:${today}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.at < TTL_MS) return res.json(cached.data);

  try {
    const leagueResults = await Promise.all(requestedSports.map(async code => {
      try {
        const events = arr(await providerGet(`${providerSport(code)}/odds/json/BettingEventsByDate/${today}`));
        const limitedEvents = events.slice(0, 20);
        const marketGroups = await Promise.all(limitedEvents.map(async event => {
          const eventId = text(event.BettingEventID, event.EventID, event.Id);
          if (!eventId) return [];
          try {
            const markets = arr(await providerGet(`${providerSport(code)}/odds/json/BettingMarkets/${encodeURIComponent(eventId)}?include=available`));
            return markets.map(m => normalizeMarket(m, event, code, type)).filter(Boolean);
          } catch { return []; }
        }));
        return { sport: code, ok: true, picks: marketGroups.flat() };
      } catch (error) {
        return { sport: code, ok: false, picks: [], error: error.message };
      }
    }));
    const availableLeagues = leagueResults.filter(result => result.ok).map(result => result.sport);
    if (!availableLeagues.length) throw new Error(leagueResults[0]?.error || "No requested league feeds are authorized.");
    const picks = leagueResults.flatMap(result => result.picks);
    const data = { sport, type, date: today, source: "SportsDataIO", live: true, updatedAt: new Date().toISOString(), count: picks.length, availableLeagues, unavailableLeagues: leagueResults.filter(result => !result.ok).map(result => result.sport), picks };
    cache.set(cacheKey, { at: Date.now(), data });
    res.set("Cache-Control", "no-store").json(data);
  } catch (error) {
    res.status(502).json({ error: error.message || "Unable to load live sports data.", code: "UPSTREAM_ERROR", picks: [] });
  }
});

app.get("/api/ready", (_req, res) => res.status(API_KEY ? 200 : 503).json({ ready: Boolean(API_KEY), realMoneyEnabled: false }));
app.use(express.static(path.resolve(process.cwd(), "dist")));
app.get("*", (_req, res) => res.sendFile(path.resolve(process.cwd(), "dist", "index.html")));
app.listen(PORT, "0.0.0.0", () => console.log(`DASH4CASHH API listening on ${PORT}`));
