// Super-admin safety signals: words servers block (→ network filter), flagged players, trusted mods. Design's Safety boards.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { useSession } from "../lib/session";

type Data = {
  words: { word: string; servers: number; by: string[]; kind: string }[]; network: string[];
  players: { id: string; name: string; signals: string[] }[];
  mods: { id: string; name: string; trusted: boolean; reports: number; upheld: number | null; role: string; candidate: boolean }[];
};
const btn: CSSProperties = {height: "36px", padding: "0 14px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", display: "inline-flex", alignItems: "center", border: "0", cursor: "pointer", fontFamily: "inherit", textDecoration: "none"};
const tab = (on: boolean): CSSProperties => ({height: "42px", padding: "0 14px", borderRadius: "10px", fontSize: "14px", display: "flex", alignItems: "center", background: on ? "#222226" : "#121214", color: on ? "#EDEDEF" : "#8E8E96", border: "0", cursor: "pointer", fontFamily: "inherit"});
const pill = (c: string): CSSProperties => ({height: "24px", padding: "0 10px", borderRadius: "12px", background: `${c}22`, color: c, fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center", whiteSpace: "nowrap"});
const row: CSSProperties = {minHeight: "60px", padding: "8px 20px", display: "grid", alignItems: "center", gap: "8px", fontSize: "14px", borderTop: "1px solid #19191C"};

export default function PlaymnSASafety() {
  const { user } = useSession();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [view, setView] = useState<"words" | "players" | "mods">(pathname.endsWith("/trusted") ? "mods" : "words");
  const [d, setD] = useState<Data | null>(null);
  const load = useCallback(() => api<Data>("/admin/safety").then(setD).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setView(pathname.endsWith("/trusted") ? "mods" : (v) => (v === "mods" ? "words" : v)); }, [pathname]);
  const word = (w: string, action: "add" | "reject" | "remove") => api("/admin/safety/words", { body: { word: w, action } }).then(load);
  const trust = (id: string, trusted: boolean) => api(`/admin/safety/trusted/${id}`, { method: "PUT", body: { trusted } }).then(load);
  const go = (v: typeof view) => { if (v === "mods") navigate("/admin/trusted"); else { if (pathname !== "/admin/safety") navigate("/admin/safety"); setView(v); } };
  const me = avatar(user?.avatar);

  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Safety signals"}</div><img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} /></div>
      <div role="tablist" style={{display: "flex", gap: "6px", flexWrap: "wrap"}}>
        <button type="button" role="tab" aria-selected={view === "words"} onClick={() => go("words")} style={tab(view === "words")}>{`Words & links · ${d?.words.length ?? "…"}`}</button>
        <button type="button" role="tab" aria-selected={view === "players"} onClick={() => go("players")} style={tab(view === "players")}>{`Flagged players · ${d?.players.length ?? "…"}`}</button>
        <button type="button" role="tab" aria-selected={view === "mods"} onClick={() => go("mods")} style={tab(view === "mods")}>{"Trusted mods"}</button>
      </div>
      {d && view === "words" && <>
        <div style={{fontSize: "13px", color: "#8E8E96"}}>{"Suggested by servers that share their blocked words · added after review. Added words are filtered on every server that uses the network word filter."}</div>
        <div style={{borderRadius: "16px", background: "#121214", overflowX: "auto"}}><div style={{minWidth: "600px"}}>
          {d.words.length === 0 && <div style={{padding: "20px", fontSize: "14px", color: "#8E8E96"}}>{"No new suggestions."}</div>}
          {d.words.map((w, i) => (
            <div key={w.word} style={{...row, gridTemplateColumns: "1.4fr 0.8fr 1.4fr 170px", borderTop: i ? row.borderTop : "0"}}>
              <span style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px"}}>{w.word}</span>
              <span><span style={pill(w.kind === "Link" ? "#FF8A5B" : "#FBBF24")}>{w.kind}</span></span>
              <span style={{fontSize: "13px", color: "#8E8E96"}} title={w.by.join(", ")}>{`${w.servers} server${w.servers > 1 ? "s" : ""}`}</span>
              <span style={{display: "flex", gap: "6px", justifyContent: "flex-end"}}><button type="button" onClick={() => word(w.word, "reject")} style={btn}>{"Reject"}</button><button type="button" onClick={() => word(w.word, "add")} style={{...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600"}}>{"Add"}</button></span>
            </div>))}
        </div></div>
        {d.network.length > 0 && <div><div style={{fontSize: "16px", fontWeight: "600", marginBottom: "10px"}}>{`Network filter · ${d.network.length}`}</div>
          <div style={{display: "flex", flexWrap: "wrap", gap: "6px"}}>{d.network.map((w) => <span key={w} style={{height: "30px", padding: "0 6px 0 10px", borderRadius: "8px", background: "#19191C", fontSize: "13px", display: "inline-flex", alignItems: "center", gap: "6px"}}>{w}<button type="button" aria-label={`Remove ${w}`} onClick={() => word(w, "remove")} style={{width: "20px", height: "20px", border: "0", background: "transparent", color: "#8E8E96", cursor: "pointer"}}>{"×"}</button></span>)}</div></div>}
      </>}
      {d && view === "players" && (
        <div style={{borderRadius: "16px", background: "#121214", overflowX: "auto"}}><div style={{minWidth: "560px"}}>
          {d.players.length === 0 && <div style={{padding: "20px", fontSize: "14px", color: "#8E8E96"}}>{"Nobody flagged."}</div>}
          {d.players.map((p, i) => (
            <div key={p.id} style={{...row, gridTemplateColumns: "1fr 2fr 100px", borderTop: i ? row.borderTop : "0"}}>
              <span style={{display: "flex", alignItems: "center", gap: "10px"}}><img src={`https://mc-heads.net/avatar/${encodeURIComponent(p.name)}/28`} alt="" width="28" height="28" style={{borderRadius: "4px", imageRendering: "pixelated"}} />{p.name}</span>
              <span style={{display: "flex", gap: "6px", flexWrap: "wrap"}}>{p.signals.map((s) => <span key={s} style={pill(s.startsWith("Banned") ? "#FF8A5B" : "#FBBF24")}>{s}</span>)}</span>
              <span style={{display: "flex", justifyContent: "flex-end"}}><Link to={`/u/${p.name}`} style={btn}>{"Open"}</Link></span>
            </div>))}
        </div></div>
      )}
      {d && view === "mods" && <>
        <div style={{fontSize: "13px", color: "#8E8E96", maxWidth: "760px"}}>{"Players whose reports are usually right. Their reports go to the top of the forum moderation queue. Candidates: 25+ reports, 90%+ upheld."}</div>
        <div style={{borderRadius: "16px", background: "#121214", overflowX: "auto"}}><div style={{minWidth: "640px"}}>
          <div style={{height: "44px", padding: "0 20px", display: "grid", gridTemplateColumns: "1.6fr 0.7fr 0.7fr 0.8fr 150px", alignItems: "center", fontSize: "12px", color: "#8E8E96"}}><span>{"Moderator"}</span><span>{"Reports"}</span><span>{"Upheld"}</span><span>{"Status"}</span><span /></div>
          {d.mods.length === 0 && <div style={{padding: "20px", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>{"Nobody has reported anything yet."}</div>}
          {d.mods.map((m) => (
            <div key={m.id} style={{...row, gridTemplateColumns: "1.6fr 0.7fr 0.7fr 0.8fr 150px"}}>
              <span><div>{m.name}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{m.role}</div></span>
              <span>{m.reports}</span><span>{m.upheld === null ? "—" : `${m.upheld}%`}</span>
              <span>{m.trusted ? <span style={pill("#4ADE80")}>{"Trusted"}</span> : m.candidate ? <span style={pill("#4F5BEA")}>{"Candidate"}</span> : <span style={{color: "#8E8E96"}}>{"—"}</span>}</span>
              <span style={{display: "flex", justifyContent: "flex-end"}}>{m.trusted ? <button type="button" onClick={() => trust(m.id, false)} style={btn}>{"Remove"}</button> : <button type="button" onClick={() => trust(m.id, true)} style={{...btn, ...(m.candidate ? {background: "#4F5BEA", color: "#FFF", fontWeight: "600"} : {})}}>{"Make trusted"}</button>}</span>
            </div>))}
        </div></div>
      </>}
    </main>
  );
}
