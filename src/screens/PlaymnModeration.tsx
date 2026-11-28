// Super-admin forum moderation: reported posts and replies from /api/admin/reports, in the design's styles.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { useSession } from "../lib/session";

type Report = { kind: "post" | "reply"; id: string; count: number; reasons: string[]; at: number; status: string; handler: string | null; text: string | null; server: string; author: string | null; authorBanned: boolean };
const GRID = "2fr 1.1fr 1.1fr 0.9fr 220px";
const pill = (c: string): CSSProperties => ({height: "24px", padding: "0 10px", borderRadius: "12px", background: `${c}22`, color: c, fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center", whiteSpace: "nowrap"});
const btn: CSSProperties = {height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", fontFamily: "inherit"};
const tab = (on: boolean): CSSProperties => ({height: "42px", padding: "0 14px", borderRadius: "10px", fontSize: "14px", display: "flex", alignItems: "center", background: on ? "#222226" : "#121214", color: on ? "#EDEDEF" : "#8E8E96", border: "0", cursor: "pointer", fontFamily: "inherit"});
const ICON = {width: "18px", height: "18px", color: "#8E8E96", flex: "none"} as const;

export default function PlaymnModeration() {
  const { user } = useSession();
  const [view, setView] = useState<"open" | "resolved">("open");
  const [reports, setReports] = useState<Report[] | null>(null);
  const [open, setOpen] = useState(0);
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const load = useCallback(() => api<{ open: number; reports: Report[] }>(`/admin/reports?status=${view}`).then((r) => { setReports(r.reports); setOpen(r.open); }).catch((e: Error) => setErr(e.message)), [view]);
  useEffect(() => { setReports(null); load(); }, [load]);

  const act = (r: Report, action: "remove" | "dismiss") => {
    if (action === "remove" && !confirm(`Remove this ${r.kind}${r.author ? ` by ${r.author}` : ""}? It's deleted for everyone.`)) return;
    setErr("");
    api("/admin/reports/resolve", { body: { kind: r.kind, id: r.id, action } }).then(load).catch((e: Error) => setErr(e.message));
  };
  const needle = q.trim().toLowerCase();
  const shown = (reports ?? []).filter((r) => !needle || [r.text, r.author, r.server, ...r.reasons].some((x) => x?.toLowerCase().includes(needle)));
  const me = avatar(user?.avatar);

  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Forum moderation"}</div><img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} /></div>
      <div style={{display: "flex", gap: "10px", flexWrap: "wrap"}}>
        <label style={{flex: "1", minWidth: "220px", height: "42px", padding: "0 14px", borderRadius: "10px", background: "#121214", display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", color: "#8E8E96"}}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input className="design-input" aria-label="Search reports" placeholder="Search reports" value={q} onChange={(e) => setQ(e.target.value)} style={{flex: "1", minWidth: "0", background: "transparent", border: "0", outline: "0", color: "#EDEDEF", fontSize: "14px", fontFamily: "inherit"}} />
        </label>
        <div role="tablist" style={{display: "flex", gap: "6px"}}>
          <button type="button" role="tab" aria-selected={view === "open"} onClick={() => setView("open")} style={tab(view === "open")}>{`Open · ${open}`}</button>
          <button type="button" role="tab" aria-selected={view === "resolved"} onClick={() => setView("resolved")} style={tab(view === "resolved")}>{"Resolved"}</button>
          <Link to="/admin/players" style={{...tab(false), textDecoration: "none"}}>{"Banned"}</Link>
        </div>
      </div>
      {err && <div role="alert" style={{fontSize: "13px", color: "#FF8A5B"}}>{err}</div>}
      <div style={{borderRadius: "16px", background: "#121214", overflowX: "auto"}}>
        <div style={{minWidth: "760px"}}>
          <div style={{height: "44px", padding: "0 20px", display: "grid", gridTemplateColumns: GRID, alignItems: "center", fontSize: "12px", color: "#8E8E96"}}><span>{"Report"}</span><span>{"Section"}</span><span>{view === "open" ? "Reason" : "Handled by"}</span><span>{"Reports"}</span><span /></div>
          {reports && shown.length === 0 && <div style={{padding: "20px", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>{view === "open" ? "Nothing reported. Nice." : "Nothing resolved yet."}</div>}
          {shown.map((r) => (
            <div key={r.kind + r.id} style={{minHeight: "60px", padding: "8px 20px", display: "grid", gridTemplateColumns: GRID, alignItems: "center", gap: "8px", fontSize: "14px", borderTop: "1px solid #19191C"}}>
              <span style={{display: "flex", alignItems: "center", gap: "10px", minWidth: "0"}}>
                <img src={r.author ? `https://mc-heads.net/avatar/${encodeURIComponent(r.author)}/28` : "/blob/b10fc9c45160663da0fe5cef7fd93fa4.png"} alt="" width="28" height="28" onError={(e) => { e.currentTarget.src = "/blob/b10fc9c45160663da0fe5cef7fd93fa4.png"; }} style={{width: "28px", height: "28px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} />
                <span style={{minWidth: "0"}}>
                  <div style={{fontSize: "14px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: r.text ? "#EDEDEF" : "#8E8E96"}}>{r.text || "(removed)"}</div>
                  <div style={{fontSize: "12px", color: "#8E8E96"}}>{r.kind === "reply" ? "Reply" : "Post"}{r.author && <> by <Link to={`/u/${r.author}`} style={{color: "#8E8E96", textDecoration: "underline"}}>{r.author}</Link></>}{r.authorBanned && " · banned"}</div>
                </span>
              </span>
              <span><span style={{height: "22px", padding: "0 8px", borderRadius: "6px", background: "#222226", fontSize: "11px", fontWeight: "600", color: "#8E8E96", display: "inline-flex", alignItems: "center"}}>{r.server || "Playmn"}</span></span>
              <span>{view === "open" ? <span style={{fontSize: "13px", color: "#C9C9D1"}}>{r.reasons.join(", ")}</span> : <span style={pill(r.status === "removed" ? "#FF8A5B" : "#8E8E96")}>{`${r.status === "removed" ? "Removed" : "Dismissed"}${r.handler ? ` · ${r.handler}` : ""}`}</span>}</span>
              <span><span style={pill(r.count >= 3 ? "#FF8A5B" : "#FBBF24")}>{`${r.count} report${r.count === 1 ? "" : "s"}`}</span></span>
              <span style={{display: "flex", gap: "6px"}}>{view === "open" && <>
                <button type="button" onClick={() => act(r, "dismiss")} style={btn}>{"Dismiss"}</button>
                <button type="button" onClick={() => act(r, "remove")} style={{...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600"}}>{"Remove"}</button>
              </>}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="form-3" style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px"}}>
        {[["Reported by players", "Anyone signed in can report a post or reply. Each report lands here, grouped by post.", <svg key="a" viewBox="0 0 24 24" style={ICON} aria-hidden="true"><path d="M5 3v18M5 4h11l-2 4 2 4H5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" /></svg>],
          ["Remove or dismiss", "Remove deletes it for everyone (with its replies). Dismiss keeps it and closes the reports.", <svg key="b" viewBox="0 0 24 24" style={ICON} aria-hidden="true"><path d="M5 12.5 10 17.5 19 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>],
          ["One ban, everywhere", "Repeat offenders: a network ban blocks the Playmn account on the site and every server.", <svg key="c" viewBox="0 0 24 24" style={ICON} aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="m6.5 6.5 11 11" stroke="currentColor" strokeWidth="2.2" /></svg>]].map(([t, d, icon]) => (
          <div key={t as string} style={{padding: "18px 0 0", borderTop: "1px solid #19191C"}}><div style={{display: "flex", alignItems: "center", gap: "10px"}}>{icon}<span style={{fontSize: "15px", fontWeight: "600"}}>{t}</span></div><div style={{marginTop: "8px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{d}</span></div></div>))}
      </div>
    </main>
  );
}
