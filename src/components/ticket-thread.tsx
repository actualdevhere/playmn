// One support ticket's conversation, used by /support (players) and /admin/support (Playmn team).
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";

export type TicketMessage = { id: string; text: string; staff: boolean; at: number; author: string; avatar: string | null; mine: boolean };
export type TicketInfo = { id: string; subject: string; category: string; server: string; status: string; createdAt: number; updatedAt: number; author?: string };
const time = (t: number) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });

export function TicketThread({ id, staffView, onChange, actions }: { id: string; staffView?: boolean; onChange?: () => void; actions?: (t: TicketInfo) => React.ReactNode }) {
  const [ticket, setTicket] = useState<TicketInfo | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const load = useCallback(() => api<{ ticket: TicketInfo; messages: TicketMessage[] }>(`/support/${id}`).then((r) => { setTicket(r.ticket); setMessages(r.messages); }).catch((e: Error) => setErr(e.message)), [id]);
  useEffect(() => { setTicket(null); setMessages([]); load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [messages.length]);
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft(""); setErr("");
    api(`/support/${id}/messages`, { body: { text } }).then(() => { load(); onChange?.(); }).catch((e: Error) => { setErr(e.message); setDraft(text); });
  };
  if (!ticket) return <div style={{padding: "20px 0", color: "#8E8E96", fontSize: "14px"}}>{err || "Loading…"}</div>;
  // "Ours" = right-aligned blue bubbles: staff messages in the admin view, your own messages in the player view.
  const ours = (m: TicketMessage) => (staffView ? m.staff : m.mine);
  return (
    <div style={{padding: "20px 0 0", borderTop: "1px solid #19191C", minWidth: "0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px", flexWrap: "wrap"}}>
        <div style={{flex: "1", minWidth: "180px"}}><div style={{fontWeight: "500"}}>{ticket.subject}</div><div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{[ticket.server, ticket.author, ticket.category, ticket.status === "solved" ? "Solved" : null].filter(Boolean).join(" · ")}</div></div>
        {actions?.(ticket)}
      </div>
      <div style={{display: "flex", flexDirection: "column", gap: "0", maxHeight: "460px", overflowY: "auto"}}>
        {messages.map((m) => (
          <div key={m.id} style={{display: "flex", justifyContent: ours(m) ? "flex-end" : "flex-start", marginTop: ours(m) ? "8px" : "0"}}>
            <div style={ours(m) ? {maxWidth: "70%", padding: "12px 14px", borderRadius: "14px", background: "#4F5BEA", fontSize: "14px", lineHeight: "1.45", whiteSpace: "pre-wrap", overflowWrap: "anywhere"}
              : {maxWidth: "70%", padding: "12px 0", background: "transparent", fontSize: "14px", lineHeight: "1.45", borderRadius: "0", borderTop: "1px solid #222226", whiteSpace: "pre-wrap", overflowWrap: "anywhere"}}>
              {m.text}
              <div style={{marginTop: "4px", fontSize: "11px", opacity: ".7"}}>{`${m.staff ? `${m.author} · Playmn team` : m.author} · ${time(m.at)}`}</div>
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(); }} style={{marginTop: "14px", display: "flex", gap: "8px"}}>
        <input className="design-input" aria-label="Reply" placeholder={ticket.status === "solved" && !staffView ? "Still broken? Reply to reopen…" : "Reply…"} value={draft} maxLength={2000} onChange={(e) => setDraft(e.target.value)} style={{flex: "1", minWidth: "0", height: "44px", padding: "0 14px", borderRadius: "10px", background: "#0A0A0B", border: "0", outline: "0", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit"}} />
        <button type="submit" disabled={!draft.trim()} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", display: "inline-flex", alignItems: "center", border: "0", cursor: "pointer", fontFamily: "inherit", opacity: draft.trim() ? 1 : 0.5}}>{"Send"}</button>
      </form>
      {err && <div role="alert" style={{marginTop: "8px", fontSize: "13px", color: "#FF8A5B"}}>{err}</div>}
    </div>
  );
}
