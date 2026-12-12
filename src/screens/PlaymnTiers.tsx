// Tier lists per mode. Started from the generated design page; keeps its exact styles.
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { TierBadge } from "../components/tier-badge";
import { MODES, TIER_COLOR, TIER_MIN, byTier, useRanked, type Mode } from "../data/ranked";
import { loginPath, useSession } from "../lib/session";
import "./PlaymnTiers.css";

const AVATAR = "/blob/b10fc9c45160663da0fe5cef7fd93fa4.png";
const MONO = "'JetBrains Mono', ui-monospace, monospace";

export default function PlaymnTiers() {
  const [params, setParams] = useSearchParams();
  const selected = params.get("mode")?.toLowerCase();
  const mode = MODES.find(option => option.id.toLowerCase() === selected)?.id ?? "Sword";
  return <TierBoard key={mode} mode={mode} setMode={value => setParams({mode: value.toLowerCase()})} />;
}

function TierBoard({ mode, setMode }: { mode: Mode; setMode: (mode: Mode) => void }) {
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const icon = MODES.find((m) => m.id === mode)!.icon;
  const { user } = useSession();
  const { real, entries, me, loaded, error, retry } = useRanked(mode, user?.id);
  const podium = [{ e: entries[1], place: 2 }, { e: entries[0], place: 1 }, { e: entries[2], place: 3 }].filter((p) => p.e);
  const shown = entries.filter(entry => entry.name.toLowerCase().includes(search));
  const columns = byTier(shown);
  // Real ladders show each player's skin; the design's sample shows Steve.
  const face = (name: string, size: number) => (real ? `https://mc-heads.net/avatar/${encodeURIComponent(name)}/${size}` : AVATAR);
  return (
    <>
      <div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}><section style={{paddingTop: "24px", display: "flex", flexDirection: "column", gap: "20px"}}><div style={{display: "flex", alignItems: "center", gap: "14px"}}><h1 style={{margin: "0", flex: "1", fontSize: "40px", letterSpacing: "-0.02em", display: "flex", alignItems: "center", gap: "14px"}}><img src={icon} alt="" aria-hidden="true" width="40" height="40" style={{width: "40px", height: "40px", flex: "none", imageRendering: "pixelated"}} />{mode} tiers</h1><span style={{height: "38px", padding: "0 14px", borderRadius: "10px", background: "#121214", fontSize: "14px", display: "flex", alignItems: "center", gap: "8px"}}><img src="/blob/6f3871242fbb5f4377a05476a767c4b9.png" alt="" aria-hidden="true" width="18" height="18" style={{width: "18px", height: "18px", flex: "none", imageRendering: "pixelated"}} />{"Season 3"}<svg width="14" height="14" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><path d="M12 4v15M6 13.5l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg></span></div><div role="tablist" aria-label="Mode" style={{display: "flex", gap: "6px"}}>{MODES.map((m) => (
          <button key={m.id} type="button" role="tab" aria-selected={mode === m.id} onClick={() => setMode(m.id)} style={{height: "38px", padding: "0 16px", borderRadius: "10px", fontSize: "14px", display: "flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", background: mode === m.id ? "#222226" : "#121214", color: mode === m.id ? "#EDEDEF" : "#8E8E96"}}><img src={m.icon} alt="" aria-hidden="true" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", imageRendering: "pixelated"}} />{m.id}</button>
        ))}</div></section>
      {error && <div role="status">Couldn’t load this ladder. <button type="button" onClick={retry}>Try again</button></div>}
      {!loaded && !error && <div role="status">Loading ladder…</div>}
      {loaded && entries.length === 0 && <div style={{padding: "28px", borderRadius: "16px", background: "#121214", textAlign: "center", fontSize: "14px", color: "#8E8E96"}}>{`No one has a ${mode === "Overall" ? "" : `${mode} `}tier yet. Ranked games on Playmn ranked servers fill this in.`}</div>}
      <div className="tier-board-podium" style={{display: "flex", justifyContent: "center", alignItems: "flex-end", gap: "14px", paddingTop: "8px"}}>{podium.map(({ e, place }) => (
        <div key={place} style={{width: "180px", display: "flex", flexDirection: "column", alignItems: "center", gap: "10px"}}><img src={face(e.name, place === 1 ? 72 : 56)} alt="" width={place === 1 ? "72" : "56"} height={place === 1 ? "72" : "56"} style={{width: place === 1 ? "72px" : "56px", height: place === 1 ? "72px" : "56px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{fontSize: "16px", fontWeight: "700"}}>{e.name}</span><span style={{display: "flex", alignItems: "center", gap: "6px"}}><TierBadge tier={e.tier} /><span style={{fontSize: "13px", color: "#8E8E96", fontFamily: MONO}}>{e.rating.toLocaleString("en-US")}</span></span><div style={{width: "100%", height: place === 1 ? "150px" : place === 2 ? "110px" : "80px", borderRadius: "14px 14px 0 0", background: place === 1 ? "#4F5BEA" : "#19191C", display: "flex", justifyContent: "center", paddingTop: "14px", boxSizing: "border-box", fontSize: "30px", fontWeight: "800"}}>{place}</div></div>
      ))}</div>
      <div style={{padding: "16px 22px", borderRadius: "16px", background: "#121214", boxShadow: "inset 0 0 0 1px #4F5BEA55", flexWrap: "wrap", display: "flex", alignItems: "center", gap: "16px"}}>{me ? <><span style={{fontSize: "15px", fontWeight: "800", color: "#8E8E96"}}>#{me.place}</span><img src={real ? face(user?.name ?? "Steve", 36) : AVATAR} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><div style={{flex: "1"}}><div style={{fontWeight: "500"}}>{real ? `You · ${user?.name}` : "You · Steve"}</div><div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{mode} · {me.form}</div></div><span style={{fontSize: "15px", fontWeight: "700", fontFamily: MONO}}>{me.rating.toLocaleString("en-US")}</span><TierBadge tier={me.tier} /></>
  : <div style={{flex: "1"}}><div style={{fontWeight: "500"}}>{user ? `No ${mode} tier yet` : <Link to={loginPath()}>Log in to see your tier</Link>}</div><div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{"Play a ranked match on any ranked server. Everyone starts at 1,000 (HT5)."}</div></div>}<Link style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px"}} to={mode === "Overall" ? "/ranked" : `/ranked?mode=${mode.toLowerCase()}`}>{"Play ranked"}</Link></div>
      {loaded && entries.length > 0 && <input className="tier-board-search" type="search" aria-label="Find a player" placeholder="Find a player" value={query} onChange={event => setQuery(event.target.value)} />}
      {search && shown.length === 0 && <div role="status">No players match your search.</div>}
      <div style={{display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "12px"}}>{columns.map((col, i) => (
        <div key={i}><div style={{height: "52px", padding: "0 4px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: `2px solid ${TIER_COLOR[i]}`}}><span style={{fontSize: "15px", fontWeight: "700"}}>Tier {i + 1}</span><span style={{fontSize: "12px", color: "#8E8E96", fontFamily: MONO}}>{TIER_MIN[i]}</span></div><div style={{padding: "8px"}}>{col.map((e) => (
          <Link key={e.name} to={`/u/${encodeURIComponent(e.name)}`} className="tier-board-player" style={{height: "44px", padding: "0 8px", display: "flex", alignItems: "center", gap: "10px", fontSize: "14px"}}><img src={face(e.name, 26)} alt="" width="26" height="26" style={{width: "26px", height: "26px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{e.name}</span><span style={{fontSize: "12px", color: "#8E8E96", fontFamily: MONO}}>{e.rating.toLocaleString("en-US")}</span><TierBadge tier={e.tier} /></Link>
        ))}</div></div>
      ))}</div><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Tiers update after every ranked match. No testers."}</span></div>{" "}
    </>
  );
}
