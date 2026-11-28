// Super-admin support desk: every ticket from /api/admin/support, in the design's Support styles.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { TicketThread } from "../components/ticket-thread";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { useSession } from "../lib/session";

type Ticket = { id: string; subject: string; category: string; server: string; status: string; updatedAt: number; author: string; avatar: string | null; assignee: string | null; waiting: boolean };
const tab = (on: boolean): CSSProperties => ({height: "42px", padding: "0 14px", borderRadius: "10px", fontSize: "14px", display: "flex", alignItems: "center", background: on ? "#222226" : "#121214", color: on ? "#EDEDEF" : "#8E8E96", border: "0", cursor: "pointer", fontFamily: "inherit"});
const btn: CSSProperties = {height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", fontFamily: "inherit"};
const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `${Math.max(1, m)}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`; };

export default function PlaymnSASupport() {
  const { user } = useSession();
  const [view, setView] = useState<"open" | "mine" | "solved">("open");
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [openCount, setOpenCount] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const load = useCallback(() => {
    api<{ tickets: Ticket[] }>(`/admin/support?view=${view}`).then((r) => setTickets(r.tickets)).catch(() => setTickets([]));
    api<{ support: number }>("/admin/counts").then((r) => setOpenCount(r.support)).catch(() => {});
  }, [view]);
  useEffect(() => { load(); }, [load]);
  const needle = q.trim().toLowerCase();
  const shown = (tickets ?? []).filter((t) => !needle || [t.subject, t.author, t.server, t.category].some((x) => x.toLowerCase().includes(needle)));
  const cur = shown.find((t) => t.id === sel) ?? shown[0];
  const patch = (body: { status?: string; assign?: boolean }) => cur && api(`/admin/support/${cur.id}`, { method: "PATCH", body }).then(load).catch(() => {});
  const me = avatar(user?.avatar);

  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Support"}</div><img alt="" height="36" src={me.src} style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} width="36" /></div>
      <div style={{display: "flex", gap: "10px", flexWrap: "wrap"}}>
        <label style={{flex: "1", minWidth: "220px", height: "42px", padding: "0 14px", borderRadius: "10px", background: "#121214", display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", color: "#8E8E96"}}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input className="design-input" aria-label="Search tickets" placeholder="Search tickets" value={q} onChange={(e) => setQ(e.target.value)} style={{flex: "1", minWidth: "0", background: "transparent", border: "0", outline: "0", color: "#EDEDEF", fontSize: "14px", fontFamily: "inherit"}} />
        </label>
        <div role="tablist" style={{display: "flex", gap: "6px"}}>
          <button type="button" role="tab" aria-selected={view === "open"} onClick={() => setView("open")} style={tab(view === "open")}>{`Open · ${openCount}`}</button>
          <button type="button" role="tab" aria-selected={view === "mine"} onClick={() => setView("mine")} style={tab(view === "mine")}>{"Mine"}</button>
          <button type="button" role="tab" aria-selected={view === "solved"} onClick={() => setView("solved")} style={tab(view === "solved")}>{"Solved"}</button>
        </div>
      </div>
      <div className="server-cols" style={{display: "grid", gridTemplateColumns: "420px 1fr", gap: "14px", alignItems: "start"}}>
        <div style={{display: "flex", flexDirection: "column", gap: "0", minWidth: "0"}}>
          {tickets && shown.length === 0 && <div style={{padding: "14px 0", borderTop: "1px solid #222226", fontSize: "14px", color: "#8E8E96"}}>{view === "solved" ? "Nothing solved yet." : "No tickets. Inbox zero."}</div>}
          {shown.map((t) => { const on = cur?.id === t.id; const av = avatar(t.avatar); return (
            <button key={t.id} type="button" onClick={() => setSel(t.id)} style={{padding: "14px 16px", borderRadius: on ? "14px" : "0", background: on ? "#222226" : "transparent", borderTop: on ? "0" : "1px solid #222226", display: "flex", alignItems: "center", gap: "12px", border: "0", cursor: "pointer", textAlign: "left", color: "#EDEDEF", fontFamily: "inherit"}}>
              <img alt="" height="30" src={av.src} style={{width: "30px", height: "30px", flex: "none", borderRadius: "4px", ...av.style}} width="30" />
              <div style={{flex: "1", minWidth: "0"}}><div style={{fontSize: "14px", fontWeight: "600", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{t.waiting && view !== "solved" && <span title="Waiting for the team" style={{display: "inline-block", width: "7px", height: "7px", borderRadius: "50%", background: "#FBBF24", marginRight: "6px", verticalAlign: "middle"}} />}{t.subject}</div><span style={{fontSize: "12px", color: "#8E8E96"}}>{[t.server, t.author, t.assignee && `→ ${t.assignee}`].filter(Boolean).join(" · ")}</span></div>
              <span style={{height: "24px", padding: "0 9px", borderRadius: "6px", background: "#19191C", fontSize: "12px", color: "#8E8E96", display: "inline-flex", alignItems: "center"}}>{t.category}</span>
              <span style={{fontSize: "12px", color: "#8E8E96"}}>{ago(t.updatedAt)}</span>
            </button>); })}
        </div>
        {cur ? <TicketThread key={cur.id} id={cur.id} staffView onChange={load} actions={(t) => <>
          <button type="button" onClick={() => patch({ assign: cur.assignee !== user?.name })} style={btn}>{cur.assignee === user?.name ? "Unassign" : cur.assignee ? `Take from ${cur.assignee}` : "Assign to me"}</button>
          {t.status === "solved" ? <button type="button" onClick={() => patch({ status: "open" })} style={btn}>{"Reopen"}</button>
            : <button type="button" onClick={() => patch({ status: "solved" })} style={{...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600"}}>{"Resolve"}</button>}
        </>} /> : <div />}
      </div>
    </main>
  );
}
