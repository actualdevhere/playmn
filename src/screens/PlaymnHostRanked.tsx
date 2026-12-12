// Owner dashboard: ranked hosting. Turn it on, hook your duels plugin up to /playmn match, see the match log.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link, Navigate } from "react-router-dom";
import { Select } from "../components/select";
import { TierBadge } from "../components/tier-badge";
import { listServers, type OwnedServer } from "../data/owner";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { loginPath, useSession } from "../lib/session";

type Match = { mode: string; winner: string; loser: string; score: string; winner_delta: number; loser_delta: number; status: string; flag_reason: string; created_at: number };
const MONO = "'JetBrains Mono', ui-monospace, monospace";
const field: CSSProperties = {height: "40px", padding: "0 12px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0", boxSizing: "border-box"};
const pill = (c: string): CSSProperties => ({height: "24px", padding: "0 10px", borderRadius: "12px", background: `${c}22`, color: c, fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"});
const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `${Math.max(1, m)}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`; };
const EXAMPLES = [
  ["Duels (Realized)", "playmn match %winner% %loser% Sword"],
  ["StrikePractice", "playmn match <winner> <loser> <kit>"],
  ["Any plugin / Skript", "playmn match {winner} {loser} Axe 3-1"],
];

export default function PlaymnHostRanked() {
  const { user, loaded } = useSession();
  const [apiError, setApiError] = useState("");
  const [servers, setServers] = useState<OwnedServer[] | null>(null);
  const [sid, setSid] = useState("");
  const [d, setD] = useState<{ ranked: boolean; today: number; matches: Match[] } | null>(null);
  const [copied, setCopied] = useState("");
  const load = useCallback(() => { if (sid) api<{ ranked: boolean; today: number; matches: Match[] }>(`/owner/ranked?server=${sid}`).then(result => { setD(result); setApiError(""); }).catch((error: Error) => setApiError(error.message)); }, [sid]);
  useEffect(() => { if (user) listServers().then((s) => { setServers(s); setSid((x) => x || s[0]?.id || ""); }).catch(() => setServers([])); }, [user]);
  useEffect(() => { setD(null); load(); }, [load]);
  if (loaded && !user) return <Navigate to={loginPath()} replace />;
  const toggle = () => d && api<{ ranked: boolean }>(`/owner/ranked?server=${sid}`, { method: "PUT", body: { ranked: !d.ranked } }).then((r) => { setD({ ...d, ranked: r.ranked }); setApiError(""); }).catch((error: Error) => setApiError(error.message));
  const copy = (t: string) => {
    if (!navigator.clipboard) { setApiError("Clipboard is unavailable."); return; }
    navigator.clipboard.writeText(t)
      .then(() => { setCopied(t); setApiError(""); setTimeout(() => setCopied(""), 1200); })
      .catch((error: Error) => setApiError(error.message));
  };
  const flagged = d?.matches.filter((m) => m.status === "flagged").length ?? 0;
  const me = avatar(user?.avatar);

  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      {apiError && <div role="alert" style={{color: "#FF8A5B", fontSize: "13px"}}>{apiError}</div>}
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Ranked hosting"}</div>
        {servers && servers.length > 1 && <Select aria-label="Server" value={sid} onChange={setSid} options={servers.map((s) => ({ value: s.id, label: s.name }))} style={{...field, width: "200px"}} />}
        <img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} /></div>
      {servers && servers.length === 0 ? <div style={{padding: "24px", borderRadius: "16px", background: "#121214", fontSize: "14px", color: "#8E8E96"}}>Add a server first. <Link to="/setup" style={{color: "#4F5BEA"}}>Add your server</Link></div> : d && <>
        <div style={{display: "flex", alignItems: "center", gap: "14px", padding: "16px 20px", borderRadius: "14px", background: "#141417", flexWrap: "wrap"}}>
          <div style={{flex: "1", minWidth: "220px"}}><div style={{fontSize: "15px", fontWeight: "600"}}>{d.ranked ? "Hosting ranked" : "Ranked hosting is off"}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{d.ranked ? "Verified · results signed with your server key" : "Turn it on and your duels count for Playmn tiers on every server."}</div></div>
          <button type="button" role="switch" aria-checked={d.ranked} aria-label="Host ranked" onClick={toggle} style={{width: "44px", height: "24px", borderRadius: "12px", background: d.ranked ? "#4F5BEA" : "#2A2A2F", position: "relative", border: "0", padding: "0", cursor: "pointer"}}><span style={{position: "absolute", top: "3px", left: d.ranked ? "23px" : "3px", width: "18px", height: "18px", borderRadius: "50%", background: "#FFF", transition: "left .15s"}} /></button>
        </div>
        <div className="server-stats" style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "14px"}}>
          {([["Matches today", String(d.today), "rated and flagged"], ["Recent matches", String(d.matches.length), "last 50 shown below"], ["Flagged", String(flagged), "held for Playmn review"]] as const).map(([k, v, sub]) => (
            <div key={k} style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{k}</span><div style={{marginTop: "10px", fontSize: "28px", fontWeight: "700"}}>{v}</div><div style={{marginTop: "6px", fontSize: "13px", color: "#8E8E96"}}>{sub}</div></div>))}
        </div>
        <div style={{padding: "20px", borderRadius: "16px", background: "#121214", display: "flex", flexDirection: "column", gap: "12px"}}>
          <div style={{fontSize: "16px", fontWeight: "600"}}>{"Connect your duels plugin"}</div>
          <div style={{fontSize: "13px", color: "#8E8E96", lineHeight: "1.6"}}>{"Set your duels plugin to run this console command when a match ends (Playmn plugin 0.6.0+). Modes: Sword, Axe, Crystal, UHC, Pot, SMP, Mace."}</div>
          {EXAMPLES.map(([p, cmd]) => (
            <div key={p} style={{display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap"}}>
              <span style={{width: "150px", fontSize: "13px", color: "#8E8E96"}}>{p}</span>
              <button type="button" onClick={() => copy(cmd)} title="Copy" style={{flex: "1", minWidth: "220px", height: "40px", padding: "0 12px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", color: copied === cmd ? "#4ADE80" : "#EDEDEF", fontFamily: MONO, fontSize: "13px", textAlign: "left", cursor: "copy"}}>{copied === cmd ? "Copied" : cmd}</button>
            </div>))}
        </div>
        <div style={{borderRadius: "16px", background: "#121214", overflowX: "auto"}}>
          <div style={{minWidth: "640px"}}>
            <div style={{height: "44px", padding: "0 20px", display: "grid", gridTemplateColumns: "1.6fr 0.8fr 0.7fr 1fr 0.5fr", alignItems: "center", fontSize: "12px", color: "#8E8E96"}}><span>{"Match log"}</span><span>{"Mode"}</span><span>{"Score"}</span><span>{"Rating"}</span><span>{"When"}</span></div>
            {d.matches.length === 0 && <div style={{padding: "20px", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>{d.ranked ? "No matches yet. Play a duel and it shows here." : "Turn on ranked hosting to start."}</div>}
            {d.matches.map((m, i) => (
              <div key={i} style={{minHeight: "52px", padding: "6px 20px", display: "grid", gridTemplateColumns: "1.6fr 0.8fr 0.7fr 1fr 0.5fr", alignItems: "center", fontSize: "14px", borderTop: "1px solid #19191C"}}>
                <span><b style={{fontWeight: "600"}}>{m.winner}</b><span style={{color: "#8E8E96"}}>{" beat "}</span>{m.loser}</span>
                <span>{m.mode}</span><span style={{fontFamily: MONO, fontSize: "13px"}}>{m.score || "—"}</span>
                <span>{m.status === "rated" ? <span style={{fontFamily: MONO, fontSize: "13px"}}><span style={{color: "#4ADE80"}}>{`+${m.winner_delta}`}</span>{" / "}<span style={{color: "#FF8A5B"}}>{m.loser_delta}</span></span>
                  : <span style={pill(m.status === "flagged" ? "#FBBF24" : "#8E8E96")} title={m.flag_reason}>{m.status === "flagged" ? "Flagged" : "Reversed"}</span>}</span>
                <span style={{color: "#8E8E96", fontSize: "13px"}}>{ago(m.created_at)}</span>
              </div>))}
          </div>
        </div>
        <div style={{display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "#8E8E96"}}>{"Tiers:"}{["HT1", "HT2", "HT3", "HT4", "HT5"].map((t) => <TierBadge key={t} tier={t} />)}<span>{"· everyone starts at 1,000 (HT5)"}</span></div>
      </>}
    </main>
  );
}
