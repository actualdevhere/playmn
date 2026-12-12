// /support: a player's or owner's tickets with the Playmn team. Same look as the admin Support desk.
import { Select } from "../components/select";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { TicketThread, type TicketInfo } from "../components/ticket-thread";
import { api } from "../lib/api";
import { loginPath, useSession } from "../lib/session";
import "./SupportPage.css";

const field: CSSProperties = {height: "44px", padding: "0 14px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0", width: "100%", boxSizing: "border-box"};
const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `${Math.max(1, m)}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`; };

export default function SupportPage() {
  const { user, loaded } = useSession();
  const [params, setParams] = useSearchParams();
  const [tickets, setTickets] = useState<TicketInfo[] | null>(null);
  const [cats, setCats] = useState<string[]>([]);
  const [form, setForm] = useState({ subject: "", category: "", server: "", text: "" });
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const [listError, setListError] = useState(false);
  const sel = params.get("t");
  const creating = params.has("new");
  const canSend = !sending && form.subject.trim().length >= 4 && form.text.trim().length >= 10 && cats.includes(form.category);
  const load = useCallback(() => api<{ tickets: TicketInfo[]; categories: string[] }>("/support").then((r) => { setTickets(r.tickets); setListError(false); setCats(r.categories); setForm((f) => f.category ? f : { ...f, category: r.categories[0] ?? "" }); }).catch(() => setListError(true)), []);
  useEffect(() => { if (user) load(); }, [user, load]);
  if (loaded && !user) return <Navigate to={loginPath()} replace />;

  const create = async () => {
    if (!canSend) return;
    setErr("");
    setSending(true);
    try {
      const { id } = await api<{ id: string }>("/support", { body: form });
      setForm({ subject: "", category: cats[0] ?? "", server: "", text: "" });
      void load();
      setParams({ t: id }, { replace: true });
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setSending(false);
    }
  };
  return (
    <div style={{display: "flex", flexDirection: "column", gap: "18px", paddingTop: "16px"}}>
      <div><h1 style={{margin: "0", fontSize: "34px", fontWeight: "800", letterSpacing: "-0.02em"}}>Support</h1><div style={{marginTop: "6px", fontSize: "14px", color: "#8E8E96"}}>Talk to the Playmn team about your account, your server, the plugin, ranked or billing.</div></div>
      <div className="support-layout" data-view={sel || creating ? "detail" : "list"}>
        <div className="support-list">
          <button type="button" disabled={sending || !cats.length} onClick={() => setParams({ new: "1" })} style={{height: "44px", marginBottom: "12px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", border: "0", cursor: "pointer", fontFamily: "inherit"}}>+ New ticket</button>
          {listError && <p role="status">Couldn’t load tickets. <button type="button" onClick={load}>Try again</button></p>}
          {!listError && !tickets && <p role="status">Loading tickets…</p>}
          {tickets?.length === 0 && <div style={{padding: "14px 0", borderTop: "1px solid #222226", fontSize: "14px", color: "#8E8E96"}}>No tickets yet.</div>}
          {tickets?.map((t) => (
            <button key={t.id} type="button" disabled={sending} onClick={() => setParams({ t: t.id })} style={{padding: "14px 16px", borderRadius: sel === t.id ? "14px" : "0", background: sel === t.id ? "#222226" : "transparent", borderTop: sel === t.id ? "0" : "1px solid #222226", display: "flex", alignItems: "center", gap: "12px", border: "0", cursor: "pointer", textAlign: "left", color: "#EDEDEF", fontFamily: "inherit"}}>
              <div style={{flex: "1", minWidth: "0"}}><div style={{fontSize: "14px", fontWeight: "600", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{t.subject}</div><span style={{fontSize: "12px", color: t.status === "solved" ? "#4ADE80" : "#8E8E96"}}>{t.status === "solved" ? "Solved" : "Open"}</span></div>
              <span style={{height: "24px", padding: "0 9px", borderRadius: "6px", background: "#19191C", fontSize: "12px", color: "#8E8E96", display: "inline-flex", alignItems: "center"}}>{t.category}</span>
              <span style={{fontSize: "12px", color: "#8E8E96"}}>{ago(t.updatedAt)}</span>
            </button>))}
        </div>
        <div className="support-detail">
        {(sel || creating) && <button className="support-back" type="button" disabled={sending} onClick={() => setParams({})}>← All tickets</button>}
        {sel ? <TicketThread id={sel} onChange={load} /> : creating ? (
          <form aria-busy={sending} onSubmit={(e) => { e.preventDefault(); void create(); }} style={{padding: "16px", borderRadius: "16px", background: "#121214", display: "flex", flexDirection: "column", gap: "16px", minWidth: "0"}}>
            <div style={{fontSize: "18px", fontWeight: "600"}}>New ticket</div>
            <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>Subject (4+ characters)</span><input className="design-input" readOnly={sending} value={form.subject} maxLength={80} placeholder="Plugin won't link" onChange={(e) => setForm({ ...form, subject: e.target.value })} style={field} /></label>
            <div className="form-2" style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px"}}>
              <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>Topic</span><Select aria-label="Topic" value={form.category} onChange={(v) => { if (!sending) setForm({ ...form, category: v }); }} options={cats} style={field} /></label>
              <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>Server (optional)</span><input className="design-input" readOnly={sending} value={form.server} maxLength={40} placeholder="Cubiq" onChange={(e) => setForm({ ...form, server: e.target.value })} style={field} /></label>
            </div>
            <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>What's going on? (10+ characters)</span><textarea className="design-input" readOnly={sending} value={form.text} maxLength={2000} rows={6} placeholder="What happened, what you expected, and anything you already tried." onChange={(e) => setForm({ ...form, text: e.target.value })} style={{...field, height: "auto", padding: "12px 14px", resize: "vertical", lineHeight: "1.5"}} /></label>
            <div style={{display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap"}}><span role="status" style={{flex: "1", fontSize: "13px", color: err ? "#FF8A5B" : "#8E8E96"}}>{err || "You'll get a notification when the team replies."}</span><button type="submit" disabled={!canSend} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", border: "0", cursor: "pointer", fontFamily: "inherit"}}>{sending ? "Sending…" : "Send to Playmn"}</button></div>
          </form>
        ) : <p>Select a ticket or start a new one.</p>}
        </div>
      </div>
    </div>
  );
}
