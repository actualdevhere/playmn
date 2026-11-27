// Direct messages. Rebuilt from the generated design page with the design's exact styles.
import { useState } from "react";
import { Link } from "react-router-dom";
import { TierBadge } from "../components/tier-badge";
import { CONVOS, preview, type Msg } from "../data/messages";
import { useSession } from "../lib/session";
import { useStored } from "../lib/store";
import MessagesLive from "./MessagesLive";

const AVATAR = "/blob/b10fc9c45160663da0fe5cef7fd93fa4.png";
const FILTERS = ["All", "Unread", "Requests"] as const;

export default function PlaymnMessages() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [openId, setOpenId] = useState(CONVOS[0].id);
  const [readIds, setReadIds] = useStored<string[]>("dm:read", []);
  const [sent, setSent] = useStored<Record<string, string[]>>("dm:sent", {});
  const [accepted, setAccepted] = useStored<string[]>("dm:accepted", []);
  const [sentNow, setSentNow] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState("");

  const unreadOf = (c: (typeof CONVOS)[number]) => (readIds.includes(c.id) ? 0 : c.unread);
  const unreadTotal = CONVOS.reduce((n, c) => n + unreadOf(c), 0);
  const requestCount = CONVOS.filter((c) => c.request && !accepted.includes(c.id)).length;
  const withSent = CONVOS.map((c) => ({ ...c, messages: [...c.messages, ...(sent[c.id] ?? []).map((text): Msg => ({ from: "me", text }))] }));
  const list = withSent.filter((c) => filter === "All" || (filter === "Unread" ? unreadOf(c) > 0 : c.request && !accepted.includes(c.id)));
  const convo = withSent.find((c) => c.id === openId)!;
  const thread = convo.messages;

  const open = (id: string) => {
    setOpenId(id);
    if (!readIds.includes(id)) setReadIds([...readIds, id]);
  };
  const { user } = useSession();
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setSent({ ...sent, [convo.id]: [...(sent[convo.id] ?? []), text] });
    setSentNow(new Set(sentNow).add(convo.id));
    setDraft("");
  };

  // Signed in: real conversations. Signed out: the design's sample conversations as a demo.
  if (user) return <MessagesLive />;

  return (
    <>
      <div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}><section style={{paddingTop: "16px", display: "flex", gap: "24px", height: "720px"}}><div style={{width: "320px", flex: "none", display: "flex", flexDirection: "column", gap: "8px"}}><div style={{display: "flex", alignItems: "center"}}><span style={{flex: "1", fontSize: "26px", fontWeight: "800"}}>{"Messages"}</span><svg width="18" height="18" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><path d="M15.6 3.6a2.6 2.6 0 0 1 3.7 0l1.1 1.1a2.6 2.6 0 0 1 0 3.7L9.2 19.6 3.3 21a.8.8 0 0 1-1-1l1.4-5.9Z" /></svg></div>
      <div role="tablist" style={{display: "flex", gap: "6px", margin: "4px 0"}}>{FILTERS.map((f) => (
        <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} style={{height: "30px", padding: "0 12px", borderRadius: "8px", fontSize: "13px", display: "flex", alignItems: "center", border: "0", cursor: "pointer", background: filter === f ? "#222226" : "transparent", color: filter === f ? "#EDEDEF" : "#8E8E96"}}>{f === "Unread" ? `Unread · ${unreadTotal}` : f === "Requests" ? `Requests · ${requestCount}` : f}</button>
      ))}</div>
      {list.map((c) => (
        <button key={c.id} type="button" aria-current={c.id === openId} onClick={() => open(c.id)} style={{display: "flex", alignItems: "center", gap: "12px", padding: "12px", borderRadius: "12px", background: c.id === openId ? "#19191C" : "transparent", border: "0", cursor: "pointer", color: "#EDEDEF", textAlign: "left", fontFamily: "inherit", width: "100%"}}><img src={AVATAR} alt="" width="40" height="40" style={{width: "40px", height: "40px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><div style={{flex: "1", minWidth: "0"}}><div style={{display: "flex", alignItems: "center", gap: "6px", fontSize: "14px", fontWeight: "500"}}>{c.name}{c.tier && <TierBadge tier={c.tier} />}</div><div style={{fontSize: "13px", color: "#8E8E96", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis"}}>{preview(c, sent[c.id])}</div></div>{unreadOf(c) > 0 && <span style={{minWidth: "20px", height: "20px", borderRadius: "10px", background: "#4F5BEA", fontSize: "11px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center"}}>{unreadOf(c)}</span>}</button>
      ))}
      {list.length === 0 && <div style={{padding: "12px", fontSize: "13px", color: "#8E8E96"}}>No conversations here.</div>}
    </div>
    <div style={{flex: "1", display: "flex", flexDirection: "column", gap: "16px", padding: "20px", borderRadius: "18px", background: "#141417", minWidth: "0"}}><div style={{display: "flex", alignItems: "center", gap: "12px", paddingBottom: "14px", borderBottom: "1px solid #19191C"}}><img src={AVATAR} alt="" width="40" height="40" style={{width: "40px", height: "40px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><div style={{flex: "1"}}><div style={{display: "flex", gap: "6px", alignItems: "center", fontSize: "15px", fontWeight: "600"}}>{convo.name + " "}{convo.tier && <TierBadge tier={convo.tier} />}</div><div style={{fontSize: "12px", color: convo.status.startsWith("Online") ? "#4ADE80" : "#8E8E96"}}>{convo.status}</div></div>
      {convo.status.startsWith("Online") && <Link to="/server" style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px"}}>{"Join their server"}</Link>}<svg width="18" height="18" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><rect x="3" y="5" width="18" height="2.4" rx="1.2" /><rect x="3" y="11" width="18" height="2.4" rx="1.2" /><rect x="3" y="17" width="18" height="2.4" rx="1.2" /><circle cx="15" cy="6.2" r="3" /><circle cx="8" cy="12.2" r="3" /><circle cx="13" cy="18.2" r="3" /></svg></div>
      <div style={{flex: "1", display: "flex", flexDirection: "column", gap: "12px", justifyContent: "flex-end", minHeight: "0", overflowY: "auto"}}><div style={{textAlign: "center", fontSize: "12px", color: "#8E8E96"}}>{"Today"}</div>
        {thread.map((m, i) => m.from === "match" ? (
          <div key={i} style={{alignSelf: "flex-start", width: "300px", padding: "12px 14px", borderRadius: "14px", background: "#222226", display: "flex", alignItems: "center", gap: "12px"}}><img src="/blob/b884de1daa24b6f9aeb4d49e06934ade.png" alt="" aria-hidden="true" width="28" height="28" style={{width: "28px", height: "28px", flex: "none", imageRendering: "pixelated"}} /><div style={{flex: "1"}}><div style={{fontSize: "13px", fontWeight: "500"}}>{m.title}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{m.detail}</div></div></div>
        ) : (
          <div key={i} style={{display: "flex", flexDirection: "column", alignItems: m.from === "me" ? "flex-end" : "flex-start", gap: "3px"}}><div style={{maxWidth: "70%", padding: "10px 14px", borderRadius: "16px", ...(m.from === "me" ? {borderBottomRightRadius: "4px", background: "#4F5BEA", color: "#FFF"} : {borderBottomLeftRadius: "4px", background: "#222226", color: "#EDEDEF"}), fontSize: "14px", lineHeight: "1.45", whiteSpace: "pre-wrap", overflowWrap: "anywhere"}}>{m.text}</div>{i === thread.length - 1 && m.from === "me" && <span style={{fontSize: "11px", color: "#8E8E96"}}>{sentNow.has(convo.id) ? "Sent" : "Seen · 14:02"}</span>}</div>
        ))}
      </div>
      {convo.request && !accepted.includes(convo.id) ? (
        <div style={{display: "flex", alignItems: "center", gap: "8px", padding: "8px 8px 8px 16px", borderRadius: "14px", background: "#0A0A0B"}}><span style={{flex: "1", fontSize: "14px", color: "#8E8E96"}}>{convo.name} wants to message you</span><button type="button" onClick={() => setAccepted([...accepted, convo.id])} style={{height: "36px", padding: "0 16px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", display: "flex", alignItems: "center", border: "0", cursor: "pointer"}}>Accept</button></div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); send(); }} style={{display: "flex", alignItems: "center", gap: "8px", padding: "8px 8px 8px 16px", borderRadius: "14px", background: "#0A0A0B"}}><input className="design-input" aria-label={`Message ${convo.name}`} placeholder={`Message ${convo.name}`} value={draft} onChange={(e) => setDraft(e.target.value)} style={{flex: "1", fontSize: "14px", color: "#EDEDEF", border: "0", outline: "0", background: "transparent", fontFamily: "inherit", minWidth: "0"}} /><svg width="18" height="18" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><path fillRule="evenodd" d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm2.5 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM5 17.5 9.5 13l3 3 3-4 3.5 5.5Z" /></svg><button type="submit" style={{height: "36px", padding: "0 16px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", display: "flex", alignItems: "center", border: "0", cursor: "pointer"}}>{"Send"}</button></form>
      )}
    </div></section></div>{" "}
    </>
  );
}
