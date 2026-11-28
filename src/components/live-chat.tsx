// Live in-game chat on a server's Playmn page (polls every 3s). Signed-in players can talk into the game as [Web].
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { loginPath, useSession } from "../lib/session";

type Msg = { id: number; source: "game" | "web"; name: string; text: string; at: number };
type Res = { enabled: boolean; web?: boolean; online?: boolean; messages: Msg[] };
const time = (t: number) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export function LiveChat({ slug }: { slug: string }) {
  const { user } = useSession();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [info, setInfo] = useState<Res | null>(null);
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");
  const since = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const poll = useCallback(() => api<Res>(`/servers/${slug}/chat?since=${since.current}`).then((r) => {
    setInfo(r);
    if (r.messages.length) {
      since.current = r.messages[r.messages.length - 1].id;
      setMsgs((m) => [...m, ...r.messages.filter((x) => !m.some((y) => y.id === x.id))].slice(-200));
    }
  }).catch(() => {}), [slug]);
  useEffect(() => { since.current = 0; setMsgs([]); poll(); const t = setInterval(poll, 3000); return () => clearInterval(t); }, [poll]);
  useEffect(() => { if (stick.current && box.current) box.current.scrollTop = box.current.scrollHeight; }, [msgs]);
  if (!info?.enabled) return null;
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft(""); setErr("");
    api<{ message: Msg }>(`/servers/${slug}/chat`, { body: { text } }).then((r) => { since.current = Math.max(since.current, r.message.id); setMsgs((m) => [...m, r.message]); stick.current = true; })
      .catch((e: Error) => { setErr(e.message); setDraft(text); });
  };
  return (
    <div style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}>
      <div style={{display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px"}}>
        <span style={{flex: "1", fontSize: "16px", fontWeight: "600"}}>Live chat</span>
        <span style={{display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: info.online ? "#4ADE80" : "#8E8E96"}}><span className={info.online ? "pm-pulse" : ""} style={{width: "7px", height: "7px", borderRadius: "50%", background: info.online ? "#4ADE80" : "#8E8E96"}} />{info.online ? "Live" : "Server offline"}</span>
      </div>
      <div ref={box} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; }}
        style={{height: "260px", overflowY: "auto", padding: "10px 12px", borderRadius: "12px", background: "#0A0A0B", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px", lineHeight: "1.7"}}>
        {msgs.length === 0 && <div style={{color: "#8E8E96", fontFamily: "Inter, system-ui, sans-serif"}}>Nobody has said anything yet.</div>}
        {msgs.map((m) => (
          <div key={m.id} style={{overflowWrap: "anywhere"}}>
            <span style={{color: "#55555C"}}>{time(m.at)}</span>{" "}
            {m.source === "web" && <span style={{color: "#4F5BEA"}}>[Web] </span>}
            <span style={{color: m.source === "web" ? "#C7CBFF" : "#93C5FD"}}>{m.name}</span><span style={{color: "#8E8E96"}}>{": "}</span><span style={{color: "#EDEDEF"}}>{m.text}</span>
          </div>))}
      </div>
      {info.web && (user ? (
        <form onSubmit={(e) => { e.preventDefault(); send(); }} style={{marginTop: "8px", display: "flex", gap: "8px"}}>
          <input className="design-input" aria-label="Chat message" maxLength={256} placeholder={`Say something in game as ${user.name}…`} value={draft} onChange={(e) => setDraft(e.target.value)} style={{flex: "1", minWidth: "0", height: "40px", padding: "0 12px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0"}} />
          <button type="submit" disabled={!draft.trim()} style={{height: "40px", padding: "0 16px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", border: "0", cursor: "pointer", fontFamily: "inherit", opacity: draft.trim() ? 1 : 0.5}}>Send</button>
        </form>
      ) : <div style={{marginTop: "8px", fontSize: "13px", color: "#8E8E96"}}><Link to={loginPath(`/server/${slug}`)} style={{color: "#4F5BEA"}}>Log in</Link> to chat with players in game.</div>)}
      {err && <div role="alert" style={{marginTop: "6px", fontSize: "12px", color: "#FF8A5B"}}>{err}</div>}
    </div>
  );
}
