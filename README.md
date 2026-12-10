# DASH4CASHH

DASH4CASHH is a sports-picks PWA prototype with separate Player Picks and Team Picks boards.

## Live data integration

The backend proxy is in `server/index.js`. It keeps the provider key server-side and exposes:

- `GET /api/health` — API health and provider-key status.
- `GET /api/ready` — readiness check.
- `GET /api/board?sport=ALL&type=player` — player markets across supported leagues.
- `GET /api/board?sport=NBA&type=team` — team/game markets for one league.

Supported provider league codes: NBA, WNBA, NFL, MLB, NHL, UFC (mapped to SportsDataIO's MMA feed).

### Provider key

Set `SPORTSDATAIO_API_KEY` as a server environment variable. Do not place it in frontend code or commit a real key. DASH4CASHH is wired to SportsDataIO's commercial League API endpoints for live scores/props/markets. The provider's Discovery Lab data is delayed by one day and is not licensed for commercial redistribution; commercial live feeds require a separate agreement. See https://sportsdata.io/developers and https://sportsdata.io/developers/api-documentation/nba.

The live board stays in a non-money demo state until the provider agreement, legal review, state controls, payments, identity verification, and operational approvals are complete. No deposits, paid entries, or cashouts are implemented or enabled.

## Local development

```sh
npm install
npm run dev
```

Vite runs the PWA and proxies `/api` requests to the Express server. Configure `SPORTSDATAIO_API_KEY` in the environment before expecting live provider data.

## Production

```sh
npm install
npm run build
npm start
```

The Express server serves the built PWA from `dist`.
