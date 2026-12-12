// One forum post with its replies (/p/<id>), in the design's post-page styles.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PostCard } from "../components/post-card";
import { ReportButton } from "../components/report-button";
import { Reaction } from "../components/social";
import { ago, type ApiPost, type ApiReply } from "../data/posts";
import { FEED_ICONS } from "../components/feed-icons";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { loginPath, useSession } from "../lib/session";

const PLAIN: CSSProperties = { border: "0", background: "transparent", padding: "0", color: "inherit", font: "inherit", cursor: "pointer" };
const pix = (src: string) => <img alt="" aria-hidden="true" height="14" src={src} style={{width: "14px", height: "14px", flex: "none", imageRendering: "pixelated"}} width="14" />;

function Reply({ r, onDelete, onReply }: { r: ApiReply; onDelete: () => void; onReply: () => void }) {
  return (
    <div style={{display: "flex", gap: "12px", padding: "16px 0", background: "transparent", borderRadius: "0", borderTop: "1px solid #222226"}}>
      <Link to={`/u/${r.author}`} style={{display: "flex", alignSelf: "flex-start"}}><img alt="" height="32" src={avatar(r.avatar).src} style={{width: "32px", height: "32px", flex: "none", borderRadius: "4px", ...avatar(r.avatar).style}} width="32" /></Link>
      <div style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "8px"}}>
        <div style={{display: "flex", alignItems: "center", gap: "6px", fontSize: "14px", fontWeight: "600"}}><Link to={`/u/${r.author}`} style={{color: "inherit", textDecoration: "none"}}>{r.author}</Link><span style={{fontSize: "12px", fontWeight: "400", color: "#8E8E96"}}>{ago(r.at)}</span><span style={{flex: "1"}} /></div>
        <div style={{fontSize: "14px", lineHeight: "1.5", color: "#C9C9D1", whiteSpace: "pre-wrap", overflowWrap: "anywhere"}}>{r.text}</div>
        <div style={{display: "flex", alignItems: "center", gap: "14px", fontSize: "12px", color: "#8E8E96"}}>
          <Reaction inline id={`${r.id}:diamond`} base={0} label="Diamond" icon={pix("/blob/18abe6a5f97f1a13a3b879dd38224ed7.png")} style={{display: "flex", alignItems: "center", gap: "5px", fontSize: "12px", color: "#8E8E96"}} />
          <button type="button" onClick={onReply} style={PLAIN}>{"Reply"}</button>
          {r.mine ? <button type="button" onClick={onDelete} style={PLAIN}>{"Delete"}</button> : <ReportButton kind="reply" id={r.id} style={{fontSize: "12px"}} />}
        </div>
      </div>
    </div>
  );
}

export default function PlaymnPost() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useSession();
  const [post, setPost] = useState<ApiPost | null | undefined>(undefined);
  const [replies, setReplies] = useState<ApiReply[]>([]);
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    api<{ post: ApiPost }>(`/posts/${id}`).then((r) => { setPost(r.post); document.title = `${r.post.text.split("\n")[0].slice(0, 60) || "Post"} · Playmn`; }).catch(() => setPost(null));
    api<{ replies: ApiReply[] }>(`/replies?post=${encodeURIComponent(id)}`).then((r) => setReplies(r.replies)).catch(() => {});
  }, [id, user]);
  if (post === undefined) return <div aria-busy="true" style={{minHeight: "60vh"}} />;
  if (post === null) return <div style={{maxWidth: "880px", padding: "60px 0", textAlign: "center", color: "#8E8E96"}}><div style={{fontSize: "20px", color: "#EDEDEF", fontWeight: "700", marginBottom: "10px"}}>{"This post isn't here"}</div>{"It was deleted, or the link is wrong. "}<Link to="/feed">{"Back to the forum"}</Link></div>;
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    if (!user) { navigate(loginPath(`/p/${id}`)); return; }
    setDraft(""); setErr("");
    api<{ reply: ApiReply }>("/replies", { body: { post: id, text } })
      .then((r) => { setReplies((m) => [...m, r.reply]); setPost((p) => (p ? { ...p, replies: p.replies + 1 } : p)); })
      .catch((e: Error) => { setDraft(text); setErr(e.message); });
  };
  const n = replies.length;
  return (
    <div style={{maxWidth: "880px", paddingTop: "16px"}}>
      <div style={{display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#8E8E96", paddingBottom: "8px"}}>
        <Link to={post.server ? `/s/${post.server.slug}/forum` : "/feed"} style={{color: "#8E8E96", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px"}}>{FEED_ICONS.Back}{post.server ? `${post.server.name} forum` : "Forum"}</Link>
      </div>
      <div style={{display: "flex", flexDirection: "column", gap: "0"}}>
        <PostCard p={post} full onChange={setPost} onDelete={() => navigate(post.server ? `/s/${post.server.slug}/forum` : "/feed")} />
        <div style={{fontSize: "15px", fontWeight: "600", padding: "8px 0 4px"}}>{`${n} ${n === 1 ? "reply" : "replies"}`}</div>
        <div style={{display: "flex", flexDirection: "column", gap: "0"}}>
          {replies.map((r) => <Reply key={r.id} r={r} onReply={() => { setDraft(`@${r.author} `); input.current?.focus(); }} onDelete={() => { setReplies(replies.filter((x) => x.id !== r.id)); api(`/replies/${r.id}`, { method: "DELETE" }).catch(() => {}); }} />)}
        </div>
        {post.locked ? <div style={{padding: "16px 0", borderTop: "1px solid #222226", fontSize: "14px", color: "#8E8E96", display: "flex", alignItems: "center", gap: "6px"}}>{FEED_ICONS.Lock}{"This thread is locked. No new replies."}</div>
          : <div style={{padding: "14px 0", background: "transparent", display: "flex", alignItems: "center", gap: "12px", borderRadius: "0", borderTop: "1px solid #222226"}}>
            <img alt="" height="32" src={avatar(user?.avatar).src} style={{width: "32px", height: "32px", flex: "none", borderRadius: "4px", ...avatar(user?.avatar).style}} width="32" />
            <input ref={input} className="design-input" aria-label="Write a reply" placeholder={user ? "Write a reply… use @ to mention" : "Log in to reply"} value={draft} maxLength={2000} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") send(); }} style={{flex: "1", height: "42px", padding: "0 14px", borderRadius: "12px", background: "#0A0A0B", display: "flex", alignItems: "center", fontSize: "14px", color: "#EDEDEF", border: "0", outline: "0", fontFamily: "inherit", minWidth: "0"}} />
            <button type="button" onClick={send} disabled={!draft.trim()} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", opacity: draft.trim() ? 1 : 0.5, flex: "none"}}>{"Reply"}</button>
          </div>}
        {err && <div role="alert" style={{fontSize: "13px", color: "#FF8A5B"}}>{err}</div>}
      </div>
    </div>
  );
}
