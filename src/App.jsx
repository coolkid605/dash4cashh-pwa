import React, { useEffect, useMemo, useState } from "react";

const sports = ["All", "NBA", "WNBA", "NFL", "MLB", "NHL", "UFC"];
const sample = [
  {id:1,sport:"NBA",player:"Jayson Tatum",team:"BOS",opponent:"NYK",market:"Points",line:27.5,trend:"Over",last:"Illustrative trend",icon:"🏀"},
  {id:2,sport:"NBA",player:"Tyrese Maxey",team:"PHI",opponent:"MIA",market:"Assists",line:5.5,trend:"Over",last:"Illustrative trend",icon:"🏀"},
  {id:3,sport:"WNBA",player:"A'ja Wilson",team:"LV",opponent:"NYL",market:"Rebounds",line:10.5,trend:"Over",last:"Illustrative trend",icon:"🏀"},
  {id:4,sport:"NFL",player:"Jalen Hurts",team:"PHI",opponent:"DAL",market:"Pass yards",line:224.5,trend:"Under",last:"Illustrative trend",icon:"🏈"},
  {id:5,sport:"MLB",player:"Ronald Acuña Jr.",team:"ATL",opponent:"NYM",market:"Hits",line:1.5,trend:"Over",last:"Illustrative trend",icon:"⚾"},
  {id:6,sport:"NHL",player:"Connor McDavid",team:"EDM",opponent:"VAN",market:"Points",line:1.5,trend:"Over",last:"Illustrative trend",icon:"🏒"},
  {id:7,sport:"UFC",player:"Sample fighter",team:"Main card",opponent:"Opponent",market:"Significant strikes",line:65.5,trend:"Over",last:"Illustrative projection",icon:"🥊"}
];
const teamSample = [
  {id:101,sport:"NBA",player:"Boston Celtics",team:"BOS",opponent:"NYK",market:"Game winner",line:"BOS",trend:"More",last:"Illustrative team pick",icon:"🏀"},
  {id:102,sport:"NBA",player:"New York Knicks",team:"NYK",opponent:"BOS",market:"Game spread",line:"+4.5",trend:"More",last:"Illustrative team pick",icon:"🏀"},
  {id:103,sport:"NBA",player:"Celtics vs Knicks",team:"BOS",opponent:"NYK",market:"Game total",line:"Under 221.5",trend:"Less",last:"Illustrative team pick",icon:"🏀"},
  {id:104,sport:"NFL",player:"Kansas City Chiefs",team:"KC",opponent:"BUF",market:"Game winner",line:"KC",trend:"More",last:"Illustrative team pick",icon:"🏈"},
  {id:105,sport:"NFL",player:"Bills vs Chiefs",team:"BUF",opponent:"KC",market:"Game total",line:"Over 46.5",trend:"More",last:"Illustrative team pick",icon:"🏈"},
  {id:106,sport:"MLB",player:"Atlanta Braves",team:"ATL",opponent:"NYM",market:"Game winner",line:"ATL",trend:"More",last:"Illustrative team pick",icon:"⚾"},
  {id:107,sport:"NHL",player:"Edmonton Oilers",team:"EDM",opponent:"VAN",market:"Game spread",line:"-1.5",trend:"More",last:"Illustrative team pick",icon:"🏒"}
];
const read = (key, fallback) => { try { const value=localStorage.getItem(key); return value?JSON.parse(value):fallback; } catch { return fallback; } };
function App(){
  const [tab,setTab]=useState("Picks");
  const [sport,setSport]=useState("All");
  const [pickType,setPickType]=useState("Player");
  const [query,setQuery]=useState("");
  const [market,setMarket]=useState("All markets");
  const [selected,setSelected]=useState([]);
  const [livePicks,setLivePicks]=useState([]);
  const [feedStatus,setFeedStatus]=useState("checking");
  const [feedUpdatedAt,setFeedUpdatedAt]=useState("");
  const [entries,setEntries]=useState(()=>read("d4c-entries",[]));
  const [user,setUser]=useState(()=>localStorage.getItem("d4c-user")||"");
  const [email,setEmail]=useState("");
  const [notice,setNotice]=useState("");
  const [showSlip,setShowSlip]=useState(false);
  useEffect(()=>{
    let active=true;
    const loadFeed=()=>{
      setFeedStatus("loading");
      const feedSport=sport==="All"?"ALL":sport;
      fetch(`/api/board?sport=${feedSport}&type=${pickType.toLowerCase()}`)
        .then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||"Live feed unavailable");return data;})
        .then(data=>{if(active){setLivePicks(data.picks||[]);setFeedUpdatedAt(data.updatedAt||"");setFeedStatus("live");}})
        .catch(error=>{if(active){setLivePicks([]);setFeedStatus(error.message.includes("not connected")?"not-connected":"unavailable");}});
    };
    loadFeed();
    const refresh=setInterval(loadFeed,60_000);
    return ()=>{active=false;clearInterval(refresh);};
  },[sport,pickType]);
  const board=feedStatus==="live"?livePicks:(pickType==="Player"?sample:teamSample);
  const markets=useMemo(()=>["All markets",...new Set(board.map(p=>p.market))],[board]);
  const visible=useMemo(()=>board.filter(p=>(sport==="All"||p.sport===sport)&&(market==="All markets"||p.market===market)&&String(p.player).toLowerCase().includes(query.toLowerCase())),[board,sport,market,query]);
  const selectedPicks=selected.map(({side,...p})=>({...p,trend:side||"More"}));
  function toggle(id,side="More"){const pick=board.find(p=>String(p.id)===String(id));if(!pick)return;setSelected(old=>{const current=old.find(x=>String(x.id)===String(id));if(current?.side===side)return old.filter(x=>String(x.id)!==String(id));return [...old.filter(x=>String(x.id)!==String(id)),{...pick,side}];});}
  function persist(next){setEntries(next);localStorage.setItem("d4c-entries",JSON.stringify(next));}
  function saveEntry(){
    if(!selected.length){setNotice("Choose at least one pick.");return;}
    const next=[{id:Date.now(),type:pickType,picks:selectedPicks,created:new Date().toLocaleString()},...entries];
    persist(next);setSelected([]);setShowSlip(false);setNotice("Demo entry saved. No wager was placed.");
  }
  function signIn(e){e.preventDefault();if(!email.trim())return;localStorage.setItem("d4c-user",email.trim());setUser(email.trim());}
  function signOut(){localStorage.removeItem("d4c-user");setUser("");setSelected([]);setTab("Picks");}
  function removeEntry(id){persist(entries.filter(entry=>entry.id!==id));}
  function clearDemo(){persist([]);setSelected([]);setNotice("Demo history cleared from this device.");}
  return <div className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-mark">D4C</div><div><div className="brand-name">DASH4CASHH</div><div className="brand-sub">MAKE YOUR PICKS.</div></div></div><div className="top-right"><span className="demo-pill">DEMO MODE</span><div className="avatar">{user?user[0].toUpperCase():"G"}</div></div></header>
    <main>
      {!user ? <section className="welcome"><div className="eyebrow">THE GAME STARTS HERE</div><h1>Make every<br/><em>pick count.</em></h1><p>Your sports dashboard for player projections, trends, and tracking entries.</p><form className="login-card" onSubmit={signIn}><label htmlFor="email">Get started with your email</label><input id="email" type="email" placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)} required/><button className="primary" type="submit">Enter DASH4CASHH <span>→</span></button><small>Preview sign-in only. This does not create a secure account or sync data between devices.</small></form><div className="feature-row"><span>✦ Player projections</span><span>✦ Pick tracking</span><span>✦ Entry history</span></div></section>:
      <>
      <section className="hero"><div><div className="eyebrow">WELCOME BACK</div><h1>What's your <em>next play?</em></h1><p>Explore the board and build a demo entry.</p></div><div className="hero-stamp"><b>4</b><span>THE<br/>CASHH</span></div></section>
      <nav className="tabs">{["Picks","My Entries","Profile"].map(t=><button key={t} className={tab===t?"active":""} onClick={()=>{setTab(t);setNotice("");}}>{t}{t==="My Entries"&&entries.length>0?<span className="tab-count">{entries.length}</span>:null}</button>)}</nav>
      {tab==="Picks"&&<><div className="section-head"><div><div className="eyebrow">THE BOARD</div><h2>{pickType==="Player"?"Player Picks":"Team Picks"}</h2></div><span className={feedStatus==="live"?"feed-live":"muted"}>{feedStatus==="live"?(livePicks.length?`LIVE DATA · SportsDataIO · ${feedUpdatedAt?new Date(feedUpdatedAt).toLocaleTimeString(): "updated"}`:"LIVE FEED CONNECTED · NO MARKETS") :feedStatus==="loading"?"Connecting to live feed…":feedStatus==="not-connected"?"LIVE FEED KEY REQUIRED":"Live feed unavailable"}</span></div><div className="pick-type-switch"><button className={pickType==="Player"?"chosen":""} onClick={()=>{setPickType("Player");setMarket("All markets");setSelected([]);}}>Player Picks</button><button className={pickType==="Team"?"chosen":""} onClick={()=>{setPickType("Team");setMarket("All markets");setSelected([]);}}>Team Picks</button></div><div className="tools-row"><input aria-label="Search players or teams" className="search-input" placeholder="Search players or teams..." value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Filter by market" value={market} onChange={e=>setMarket(e.target.value)}>{markets.map(m=><option key={m}>{m}</option>)}</select></div><div className="sports-filter">{sports.map(s=><button key={s} className={sport===s?"chosen":""} onClick={()=>setSport(s)}>{s}</button>)}</div><div className="pick-list">{visible.map(p=><article className={"pick-card "+(selected.some(x=>String(x.id)===String(p.id))?"picked":"")} key={p.id}><div className="pick-main"><div className="sport-icon">{p.icon}</div><div className="player-info"><div className="player-name">{p.player}</div><div className="muted">{p.sport} · {p.team} vs {p.opponent}</div></div><div className="market"><b>{p.line}</b><span>{p.market}</span></div></div><div className="pick-foot"><span className="trend">{p.trend} <small>· {p.last}</small></span><div className="side-buttons"><button className={selected.some(x=>String(x.id)===String(p.id)&&x.side==="More")?"side-btn more active":"side-btn more"} onClick={()=>toggle(p.id,"More")}>More</button><button className={selected.some(x=>String(x.id)===String(p.id)&&x.side==="Less")?"side-btn less active":"side-btn less"} onClick={()=>toggle(p.id,"Less")}>Less</button></div></div></article>)}</div>{visible.length===0&&<div className="empty"><h3>No projections found</h3><p>Try another player name, sport, or market.</p></div>}<div className="slip"><div><b>{selected.length} picks selected</b><span>{feedStatus==="live"?"Live data · Demo entry only":"Demo entry builder · No wager"}</span></div><button className="primary" onClick={()=>setShowSlip(v=>!v)} disabled={!selected.length}>Review entry →</button></div>{showSlip&&<div className="slip-review"><div className="entry-head"><b>Review your demo entry</b><button className="text-button" onClick={()=>setShowSlip(false)}>Close</button></div>{selectedPicks.map(p=><div className="entry-pick" key={p.id}><span>{p.player} · {p.market}</span><b>{p.trend} {p.line}</b><button className="remove-button" onClick={()=>toggle(p.id)}>Remove</button></div>)}<button className="primary full" onClick={saveEntry}>Save demo entry</button></div>}</>}
      {tab==="My Entries"&&<><div className="section-head"><div><div className="eyebrow">YOUR TRACKER</div><h2>My entries</h2></div><span className="muted">{entries.length} saved</span></div>{entries.length===0?<div className="empty"><div>✦</div><h3>No entries yet</h3><p>Your saved demo entries will show up here.</p><button className="primary" onClick={()=>setTab("Picks")}>Browse projections</button></div>:<div className="entry-list">{entries.map(entry=><article className="entry-card" key={entry.id}><div className="entry-head"><b>{entry.picks.length} {entry.type||"Player"} pick demo entry</b><span>{entry.created}</span></div>{entry.picks.map(p=><div className="entry-pick" key={p.id}><span>{p.player} · {p.market}</span><b>{p.trend} {p.line}</b></div>)}<button className="text-button delete-entry" onClick={()=>removeEntry(entry.id)}>Delete entry</button></article>)}</div>}</>}
      {tab==="Profile"&&<div className="profile-card"><div className="eyebrow">ACCOUNT</div><h2>Your profile</h2><p>{user}</p><div className="stat-grid"><div><b>{entries.length}</b><span>Demo entries</span></div><div><b>{entries.reduce((n,e)=>n+e.picks.length,0)}</b><span>Picks tracked</span></div></div><div className="notice">This preview stores demo entries on this device only. Email sign-in is not secure authentication, and data does not sync across devices.</div><h3>Install DASH4CASHH</h3><p className="install-copy">On iPhone: open this site in Safari, tap Share, then Add to Home Screen. On Android: open it in Chrome and choose Install app or Add to Home screen when offered.</p><button className="secondary" onClick={signOut}>Sign out</button><button className="text-button clear-data" onClick={clearDemo}>Clear demo history on this device</button></div>}
      {notice&&<div className="toast" role="status">{notice}</div>}
      </>
      }
    </main>
    <footer><span>© 2026 DASH4CASHH</span><span>PLAY SMART. STAY IN CONTROL.</span></footer>
    <div className="legal">Demo experience only. Live feed data is displayed only when a licensed provider key is configured. Fallback sample lines are illustrative. No deposits, real-money entries, or payouts are enabled.</div>
  </div>
}
export default App;
