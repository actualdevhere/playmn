// Real direct messages (signed in), in the design's Messages styles. Checks for new messages every few seconds.
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ReportButton } from "../components/report-button";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import "./MessagesLive.css";

type Thread = { id: string; with: string; avatar?: string | null; lastText: string; lastFromMe: boolean; lastAt: number; unread: number; request: boolean };
type Message = { id: string; mine: boolean; text: string; at: number };

const FILTERS = ["All", "Unread", "Requests"] as const;
const time = (at: number) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const dayLabel = (at: number) => {
  const d = new Date(at), today = new Date();
  if (d.toDateString() === today.toDateString()) return "Today";
  const y = new Date(today); y.setDate(today.getDate() - 1);
  return d.toDateString() === y.toDateString() ? "Yesterday" : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};
const btn = {height: "36px", padding: "0 16px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", display: "flex", alignItems: "center", border: "0", cursor: "pointer"} as const;

export default function MessagesLive() {
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const openId = params.get("t");
  const composing = params.has("to");
  const [messages, setMessages] = useState<Message[]>([]);
  const [otherReadAt, setOtherReadAt] = useState(0);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [threadError, setThreadError] = useState(false);
  const [messageStatus, setMessageStatus] = useState<"loading" | "ready" | "error">("loading");
  const activeThread = useRef(openId);
  const messageRevision = useRef(0);
  activeThread.current = openId;
  const [to, setTo] = useState(params.get("to") ?? "");
  const [error, setError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  const loadThreads = useCallback(() => api<{ threads: Thread[] }>("/dm").then((r) => {
    setThreads(r.threads);
    setThreadError(false);
    // Keep the header's unread badge in step with what's shown here.
    window.dispatchEvent(new CustomEvent("playmn:dm-unread", { detail: r.threads.reduce((n, t) => n + t.unread, 0) }));
  }).catch(() => setThreadError(true)), []);
  useEffect(() => { loadThreads(); const t = setInterval(loadThreads, 5000); return () => clearInterval(t); }, [loadThreads]);
  useEffect(() => {
    setDraft("");
    setError("");
    setTo(params.get("to") ?? "");
  }, [params]);

  useEffect(() => {
    setMessages([]);
    setOtherReadAt(0);
    setMessageStatus("loading");
    if (!openId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      const revision = messageRevision.current;
      try {
        const result = await api<{ messages: Message[]; otherReadAt: number }>(`/dm/${openId}/messages`);
        if (!active) return;
        if (revision === messageRevision.current) setMessages(result.messages);
        setOtherReadAt(result.otherReadAt);
        setMessageStatus("ready");
        await api(`/dm/${openId}/read`, { body: {} }).catch(() => {});
      } catch {
        if (active) setMessageStatus("error");
      } finally {
        if (active) timer = setTimeout(load, 3000);
      }
    }
    void load();
    return () => { active = false; clearTimeout(timer); };
  }, [openId]);
  useEffect(() => {
    const scroller = bottom.current?.parentElement;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }, [messages.length, openId]);

  const open = (id: string) => setParams({ t: id });
  const convo = threads?.find((t) => t.id === openId) ?? null;
  const unreadTotal = (threads ?? []).reduce((n, t) => n + t.unread, 0);
  const requests = (threads ?? []).filter((t) => t.request);
  const list = (threads ?? []).filter((t) => filter === "All" || (filter === "Unread" ? t.unread > 0 : t.request));

  const send = async () => {
    const text = draft.trim();
    if (!text || !openId || pending) return;
    setPending(true);
    setError("");
    try {
      const { message } = await api<{ message: Message }>(`/dm/${openId}/messages`, { body: { text } });
      if (activeThread.current === openId) {
        messageRevision.current++;
        setMessages(existing => existing.some(item => item.id === message.id) ? existing : [...existing, message]);
        setDraft("");
      }
      void loadThreads();
    } catch (e) {
      if (activeThread.current === openId) setError((e as Error).message);
    } finally {
      setPending(false);
    }
  };
  const start = async () => {
    if (!to.trim() || pending) return;
    setPending(true);
    setError("");
    try {
      const { thread } = await api<{ thread: { id: string } }>("/dm", { body: { to: to.trim() } });
      await loadThreads();
      open(thread.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  };
  const accept = async () => {
    if (!openId || pending) return;
    setPending(true);
    setError("");
    try {
      await api(`/dm/${openId}/accept`, { body: {} });
      await loadThreads();
    } catch (e) {
      if (activeThread.current === openId) setError((e as Error).message);
    } finally {
      setPending(false);
    }
  };

  const lastMine = [...messages].reverse().find((m) => m.mine);
  return (
    <section className="dm-layout" data-view={openId || composing ? "conversation" : "inbox"}>
      <div className="dm-inbox">
        <div style={{display: "flex", alignItems: "center"}}><span style={{flex: "1", fontSize: "26px", fontWeight: "800"}}>Messages</span>
          <button type="button" aria-label="New message" title="New message" onClick={() => setParams({ to: "" })} style={{border: "0", background: "transparent", padding: "4px", cursor: "pointer", display: "flex"}}><svg width="18" height="18" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><path d="M15.6 3.6a2.6 2.6 0 0 1 3.7 0l1.1 1.1a2.6 2.6 0 0 1 0 3.7L9.2 19.6 3.3 21a.8.8 0 0 1-1-1l1.4-5.9Z" /></svg></button></div>
        <div role="tablist" style={{display: "flex", gap: "6px", margin: "4px 0"}}>{FILTERS.map((f) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} style={{height: "30px", padding: "0 12px", borderRadius: "8px", fontSize: "13px", display: "flex", alignItems: "center", border: "0", cursor: "pointer", background: filter === f ? "#222226" : "transparent", color: filter === f ? "#EDEDEF" : "#8E8E96"}}>{f === "Unread" ? `Unread · ${unreadTotal}` : f === "Requests" ? `Requests · ${requests.length}` : f}</button>
        ))}</div>
        <div style={{display: "flex", flexDirection: "column", gap: "8px", overflowY: "auto", minHeight: "0"}}>
          {list.map((t) => (
            <button key={t.id} type="button" aria-current={t.id === openId} onClick={() => open(t.id)} style={{display: "flex", alignItems: "center", gap: "12px", padding: "12px", borderRadius: "12px", background: t.id === openId ? "#19191C" : "transparent", border: "0", cursor: "pointer", color: "#EDEDEF", textAlign: "left", fontFamily: "inherit", width: "100%"}}>
              <img src={avatar(t.avatar).src} alt="" width="40" height="40" style={{width: "40px", height: "40px", flex: "none", borderRadius: "4px", ...avatar(t.avatar).style}} />
              <div style={{flex: "1", minWidth: "0"}}><div style={{display: "flex", alignItems: "center", gap: "6px", fontSize: "14px", fontWeight: "500"}}>{t.with}{t.request && <span style={{fontSize: "11px", color: "#FBBF24"}}>Request</span>}</div><div style={{fontSize: "13px", color: "#8E8E96", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis"}}>{t.lastFromMe ? "You: " : ""}{t.lastText || "No messages yet"}</div></div>
              {t.unread > 0 && <span style={{minWidth: "20px", height: "20px", borderRadius: "10px", background: "#4F5BEA", fontSize: "11px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center"}}>{t.unread}</span>}
            </button>
          ))}
          {threadError && <p role="status">Couldn’t load conversations. Retrying…</p>}
          {!threads && !threadError && <p role="status">Loading conversations…</p>}
          {threads && list.length === 0 && <div style={{padding: "12px", fontSize: "13px", color: "#8E8E96"}}>{threads.length ? "No conversations here." : "No messages yet. Start one with the pencil."}</div>}
        </div>
      </div>

      <div className="dm-conversation">
        {(composing || openId) && <button className="dm-back" type="button" disabled={pending} onClick={() => setParams({})}>← All conversations</button>}
        {composing ? (
          <form onSubmit={(e) => { e.preventDefault(); start(); }} style={{margin: "auto", width: "100%", maxWidth: "380px", display: "flex", flexDirection: "column", gap: "12px", textAlign: "center"}}>
            <div style={{fontSize: "18px", fontWeight: "700"}}>New message</div>
            <div style={{fontSize: "13px", color: "#8E8E96"}}>Message any player by their Minecraft name.</div>
            <input className="design-input" autoFocus aria-label="Player name" placeholder="Minecraft name" value={to} onChange={(e) => setTo(e.target.value)} style={{height: "44px", padding: "0 14px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0"}} />
            {error && <div role="alert" style={{fontSize: "13px", color: "#FF8A5B"}}>{error}</div>}
            <button type="submit" disabled={pending || !to.trim()} style={{...btn, height: "44px", justifyContent: "center", opacity: to.trim() ? 1 : 0.5}}>{pending ? "Starting…" : "Start conversation"}</button>
          </form>
        ) : !convo ? (
          <p role="status">{openId ? threads ? "Conversation unavailable." : "Loading conversation…" : "Select a conversation or start a new message."}</p>
        ) : (
          <>
            <div style={{display: "flex", alignItems: "center", gap: "12px", paddingBottom: "14px", borderBottom: "1px solid #19191C"}}><img src={avatar(convo.avatar).src} alt="" width="40" height="40" style={{width: "40px", height: "40px", flex: "none", borderRadius: "4px", ...avatar(convo.avatar).style}} /><div style={{flex: "1"}}><div style={{fontSize: "15px", fontWeight: "600"}}>{convo.with}</div><Link to={`/u/${convo.with}`} style={{fontSize: "12px", color: "#8E8E96"}}>View profile</Link></div></div>
            <div style={{flex: "1", display: "flex", flexDirection: "column", gap: "12px", minHeight: "0", overflowY: "auto"}}>
              {messageStatus !== "ready" && <p role="status">{messageStatus === "error" ? "Couldn’t load messages. Retrying…" : "Loading messages…"}</p>}
              <div style={{flex: "1"}} />
              {messages.map((m, i) => (
                <div key={m.id}>
                  {(i === 0 || dayLabel(messages[i - 1].at) !== dayLabel(m.at)) && <div style={{textAlign: "center", fontSize: "12px", color: "#8E8E96", margin: "4px 0 12px"}}>{dayLabel(m.at)}</div>}
                  <div style={{display: "flex", flexDirection: "column", alignItems: m.mine ? "flex-end" : "flex-start", gap: "3px"}}>
                    <div title={time(m.at)} style={{maxWidth: "70%", padding: "10px 14px", borderRadius: "16px", ...(m.mine ? {borderBottomRightRadius: "4px", background: "#4F5BEA", color: "#FFF"} : {borderBottomLeftRadius: "4px", background: "#222226", color: "#EDEDEF"}), fontSize: "14px", lineHeight: "1.45", whiteSpace: "pre-wrap", overflowWrap: "anywhere"}}>{m.text}</div>
                    {!m.mine && <span className="dm-report"><ReportButton kind="dm" id={m.id} style={{fontSize: "11px"}} /></span>}
                    {m === lastMine && <span style={{fontSize: "11px", color: "#8E8E96"}}>{otherReadAt >= m.at ? `Seen · ${time(otherReadAt)}` : `Sent · ${time(m.at)}`}</span>}
                  </div>
                </div>
              ))}
              <div ref={bottom} />
            </div>
            {error && <div role="alert" style={{fontSize: "13px", color: "#FF8A5B"}}>{error}</div>}
            {convo.request ? (
              <div style={{display: "flex", alignItems: "center", gap: "8px", padding: "8px 8px 8px 16px", borderRadius: "14px", background: "#0A0A0B"}}><span style={{flex: "1", fontSize: "14px", color: "#8E8E96"}}>{convo.with} wants to message you</span><button type="button" onClick={accept} disabled={pending} style={btn}>{pending ? "Accepting…" : "Accept"}</button></div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); send(); }} style={{display: "flex", alignItems: "center", gap: "8px", padding: "8px 8px 8px 16px", borderRadius: "14px", background: "#0A0A0B"}}>
                <input className="design-input" aria-label={`Message ${convo.with}`} placeholder={`Message ${convo.with}`} value={draft} readOnly={pending} maxLength={2000} onChange={(e) => setDraft(e.target.value)} style={{flex: "1", fontSize: "14px", color: "#EDEDEF", border: "0", outline: "0", background: "transparent", fontFamily: "inherit", minWidth: "0"}} />
                <button type="submit" disabled={pending || !draft.trim()} style={btn}>{pending ? "Sending…" : "Send"}</button>
              </form>
            )}
          </>
        )}
      </div>
    </section>
  );
}
