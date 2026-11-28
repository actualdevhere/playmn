// Super-admin ranked integrity: matches held by the integrity checks, and every match with a Reverse button.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { useSession } from "../lib/session";

type Match = { id: string; server: string; mode: string; winner: string; loser: string; score: string; winner_delta: number; loser_delta: number; status: string; flag_reason: string; created_at: number };
type Data = { matches: Match[]; stats: { today: number; flagged: number; players: number; hosts: number } };
const GRID = "1.6fr 0.7fr 1fr 1.6fr 0.6fr 200px";
const btn: CSSProperties = {height: "36px", padding: "0 14px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", display: "inline-flex", alignItems: "center", border: "0", cursor: "pointer", fontFamily: "inherit"};
const tab = (on: boolean): CSSProperties => ({height: "42px", padding: "0 14px", borderRadius: "10px", fontSize: "14px", display: "flex", alignItems: "center", background: on ? "#222226" : "#121214", color: on ? "#EDEDEF" : "#8E8E96", border: "0", cursor: "pointer", fontFamily: "inherit"});
const pill = (c: string): CSSProperties => ({height: "24px", padding: "0 10px", borderRadius: "12px", background: `${c}22`, color: c, fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"});
const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `${Math.max(1, m)}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };

export default function PlaymnSARanked() {
  const { user } = useSession();
  const [view, setView] = useState<"flagged" | "all">("flagged");
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => api<Data>(`/admin/ranked?view=${view}`).then(setD).catch((e: Error) => setErr(e.message)), [view]);
  useEffect(() => { load(); }, [load]);
  const act = (m: Match, action: "approve" | "void") => {
    if (action === "void" && !confirm(m.status === "rated" ? `Reverse ${m.winner} vs ${m.loser}? Their rating changes are undone.` : "Drop this match without rating it?")) return;
    api(`/admin/ranked/${m.id}`, { body: { action } }).then(load).catch((e: Error) => setErr(e.message));
  };
  const me = avatar(user?.avatar);
  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Ranked integrity"}</div><img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} /></div>
      {err && <div role="alert" style={{fontSize: "13px", color: "#FF8A5B"}}>{err}</div>}
      <div className="server-stats" style={{display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px"}}>
        {d && ([["Matches today", d.stats.today, "all servers"], ["Flagged", d.stats.flagged, "needs review"], ["Ranked players", d.stats.players, "with a rating"], ["Ranked servers", d.stats.hosts, "hosting now"]] as const).map(([k, v, sub]) => (
          <div key={k} style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{k}</span><div style={{marginTop: "10px", fontSize: "28px", fontWeight: "700"}}>{v.toLocaleString("en-US")}</div><div style={{marginTop: "6px", fontSize: "13px", color: k === "Flagged" && v ? "#FBBF24" : "#8E8E96"}}>{sub}</div></div>))}
      </div>
      <div role="tablist" style={{display: "flex", gap: "6px"}}>
        <button type="button" role="tab" aria-selected={view === "flagged"} onClick={() => setView("flagged")} style={tab(view === "flagged")}>{`Flagged${d?.stats.flagged ? ` · ${d.stats.flagged}` : ""}`}</button>
        <button type="button" role="tab" aria-selected={view === "all"} onClick={() => setView("all")} style={tab(view === "all")}>{"All matches"}</button>
      </div>
      <div style={{borderRadius: "16px", background: "#121214", overflowX: "auto"}}>
        <div style={{minWidth: "820px"}}>
          <div style={{height: "44px", padding: "0 20px", display: "grid", gridTemplateColumns: GRID, alignItems: "center", fontSize: "12px", color: "#8E8E96"}}><span>{"Players"}</span><span>{"Mode"}</span><span>{"Server"}</span><span>{"Signal"}</span><span>{"When"}</span><span /></div>
          {d && d.matches.length === 0 && <div style={{padding: "20px", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>{view === "flagged" ? "Nothing flagged." : "No ranked matches yet."}</div>}
          {d?.matches.map((m) => (
            <div key={m.id} style={{minHeight: "60px", padding: "6px 20px", display: "grid", gridTemplateColumns: GRID, alignItems: "center", gap: "8px", fontSize: "14px", borderTop: "1px solid #19191C"}}>
              <span>{`${m.winner} vs ${m.loser}`}<div style={{fontSize: "12px", color: "#8E8E96"}}>{m.score ? `${m.winner} won ${m.score}` : `${m.winner} won`}</div></span>
              <span>{m.mode}</span><span style={{color: "#C9C9D1"}}>{m.server}</span>
              <span>{m.status === "flagged" ? <span style={pill("#FBBF24")}>{m.flag_reason}</span> : m.status === "voided" ? <span style={pill("#8E8E96")}>{"Reversed"}</span>
                : <span style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px"}}><span style={{color: "#4ADE80"}}>{`+${m.winner_delta}`}</span>{" / "}<span style={{color: "#FF8A5B"}}>{m.loser_delta}</span></span>}</span>
              <span style={{fontSize: "13px", color: "#8E8E96"}}>{ago(m.created_at)}</span>
              <span style={{display: "flex", gap: "6px", justifyContent: "flex-end"}}>
                {m.status === "flagged" && <button type="button" onClick={() => act(m, "approve")} style={btn}>{"Clear"}</button>}
                {m.status !== "voided" && <button type="button" onClick={() => act(m, "void")} style={{...btn, background: "#FF8A5B22", color: "#FF8A5B"}}>{m.status === "rated" ? "Reverse" : "Drop"}</button>}
              </span>
            </div>))}
        </div>
      </div>
      <div className="form-3" style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px"}}>
        {[["Same opponents", "6+ matches between the same two players in 24h are held, not rated."], ["Banned players", "Matches with a network-banned player are never rated."], ["Ranked hosts only", "Results count only from servers that turned on ranked hosting, signed with their server key."]].map(([t, x]) => (
          <div key={t} style={{padding: "18px 0 0", borderTop: "1px solid #19191C"}}><div style={{fontSize: "15px", fontWeight: "600"}}>{t}</div><div style={{marginTop: "6px", fontSize: "13px", color: "#8E8E96"}}>{x}</div></div>))}
      </div>
    </main>
  );
}
