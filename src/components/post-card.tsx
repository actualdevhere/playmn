// A forum post, in the feed's design styles (author row, server chip, title line, pictures, poll, reactions, replies, share).
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PostImageViewer } from "./post-image-viewer";
import { FEED_ICONS } from "./feed-icons";
import { ReportButton } from "./report-button";
import { Reaction, ShareButton } from "./social";
import { CATEGORY_LABEL, ago, type ApiPost } from "../data/posts";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { loginPath, useSession } from "../lib/session";

const chip: CSSProperties = {height: "32px", padding: "0 10px", borderRadius: "16px", background: "#19191C", display: "flex", alignItems: "center", gap: "6px", fontSize: "13px"};
const pix = (src: string) => <img alt="" aria-hidden="true" height="16" src={src} style={{width: "16px", height: "16px", flex: "none", imageRendering: "pixelated"}} width="16" />;
const tag: CSSProperties = {height: "22px", padding: "0 8px", borderRadius: "6px", background: "#222226", fontSize: "11px", fontWeight: "600", color: "#8E8E96", display: "inline-flex", alignItems: "center", gap: "5px", textDecoration: "none", whiteSpace: "nowrap"};
const small: CSSProperties = {border: "0", background: "transparent", color: "#8E8E96", fontSize: "13px", cursor: "pointer", fontFamily: "inherit", padding: "0 4px"};

/** The design's poll bars, counting real votes (one per account; you can change yours). */
function Poll({ id, options }: { id: string; options: string[] }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const [st, setSt] = useState<{ counts: Record<string, number>; mine: string | null }>({ counts: {}, mine: null });
  useEffect(() => { api<typeof st>(`/polls/${id}`).then(setSt).catch(() => {}); }, [id, user]);
  const total = options.reduce((a, o) => a + (st.counts[o] ?? 0), 0);
  const vote = (o: string) => { if (!user) { navigate(loginPath()); return; } api<typeof st>(`/polls/${id}`, { body: { option: o } }).then(setSt).catch(() => {}); };
  return (
    <div style={{display: "flex", flexDirection: "column", gap: "8px"}}>
      {options.map((o) => {
        const picked = st.mine === o;
        const pct = total ? Math.round(((st.counts[o] ?? 0) / total) * 100) : 0;
        return (
          <button key={o} type="button" aria-pressed={picked} onClick={() => vote(o)} style={{position: "relative", display: "block", width: "100%", height: "42px", borderRadius: "10px", background: "#19191C", overflow: "hidden", border: "0", padding: "0", cursor: "pointer", color: "#EDEDEF", fontFamily: "inherit", textAlign: "left", ...(picked ? { boxShadow: "inset 0 0 0 1px #4F5BEA" } : {})}}>
            <div style={{position: "absolute", inset: "0 auto 0 0", width: `${st.mine ? pct : 0}%`, background: picked ? "#4F5BEA55" : "#4F5BEA26", transition: "width .3s"}} />
            <div style={{position: "relative", height: "100%", padding: "0 14px", display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "14px"}}><span style={{display: "flex", alignItems: "center", gap: "8px"}}>{picked && FEED_ICONS.Check}{o}</span>{st.mine && <span style={{color: "#8E8E96"}}>{`${pct}%`}</span>}</div>
          </button>);
      })}
      <span style={{fontSize: "12px", color: "#8E8E96"}}>{`${total.toLocaleString("en-US")} vote${total === 1 ? "" : "s"}${st.mine ? "" : " · vote to see results"}`}</span>
    </div>
  );
}

export function PostCard({ p, onChange, onDelete, full = false, style }: { p: ApiPost; onChange?: (p: ApiPost) => void; onDelete?: () => void; full?: boolean; style?: CSSProperties }) {
  const [title, ...rest] = p.text.split("\n");
  const body = rest.join("\n").trim();
  const patch = (b: { pinned?: boolean; locked?: boolean }) => api<{ post: ApiPost }>(`/posts/${p.id}`, { method: "PATCH", body: b }).then((r) => onChange?.(r.post)).catch(() => {});
  const del = () => { if (confirm(p.mine ? "Delete your post?" : "Delete this post for everyone?")) api(`/posts/${p.id}`, { method: "DELETE" }).then(() => onDelete?.()).catch(() => {}); };
  const [picture, setPicture] = useState<number | null>(null);
  const pictureTrigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (picture === null) pictureTrigger.current?.focus();
  }, [picture]);
  const href = `/p/${p.id}`;
  return (
    <article style={{padding: "16px 0", background: "transparent", display: "flex", flexDirection: "column", gap: "14px", borderRadius: "0", borderTop: "1px solid #222226", ...style}}>
      {p.pinned && <div style={{display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "#4F5BEA", fontWeight: "600"}}>{FEED_ICONS.Pinned}{`Pinned${p.server ? ` · ${p.server.name}` : ""}`}</div>}
      <div style={{display: "flex", alignItems: "center", gap: "10px"}}>
        <Link to={`/u/${p.author}`} aria-label={`${p.author}'s profile`} style={{display: "flex"}}><img alt="" height="36" src={avatar(p.avatar).src} style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...avatar(p.avatar).style}} width="36" /></Link>
        <div style={{flex: "1", minWidth: "0"}}>
          <div style={{display: "flex", alignItems: "center", gap: "6px", fontSize: "14px", fontWeight: "600"}}><Link to={`/u/${p.author}`} style={{color: "inherit", textDecoration: "none"}}>{p.author}</Link></div>
          <div style={{marginTop: "3px", display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "#8E8E96", flexWrap: "wrap"}}>
            {p.server && <Link to={`/s/${p.server.slug}/forum`} style={tag}>{p.server.logo ? <img src={p.server.logo} alt="" width="14" height="14" style={{width: "14px", height: "14px", objectFit: "contain"}} /> : <span style={{width: "14px", height: "14px", borderRadius: "4px", background: p.server.accent, color: "#FFF", fontSize: "8px", fontWeight: "800", display: "inline-flex", alignItems: "center", justifyContent: "center"}}>{p.server.name[0]}</span>}{p.server.name}</Link>}
            {p.category !== "general" && <span style={{...tag, ...(p.category === "announcements" ? { background: "#4F5BEA22", color: "#8B93FF" } : p.category === "lfg" ? { background: "#4ADE8022", color: "#4ADE80" } : {})}}>{CATEGORY_LABEL[p.category] ?? p.category}</span>}
            {p.locked && <span style={tag}>{"🔒 Locked"}</span>}
            <Link to={href} style={{color: "inherit", textDecoration: "none"}}>{ago(p.at)}</Link>
          </div>
        </div>
        {p.canModerate && <><button type="button" onClick={() => patch({ pinned: !p.pinned })} style={small}>{p.pinned ? "Unpin" : "Pin"}</button><button type="button" onClick={() => patch({ locked: !p.locked })} style={small}>{p.locked ? "Unlock" : "Lock"}</button></>}
        {(p.mine || p.canModerate) && <button type="button" onClick={del} style={small}>{"Delete"}</button>}
        {!p.mine && <ReportButton kind="post" id={p.id} />}
      </div>
      {title && (full ? <h1 style={{margin: "0", fontSize: "22px", fontWeight: "700", lineHeight: "1.3", overflowWrap: "anywhere"}}>{title}</h1>
        : <Link to={href} style={{fontSize: "17px", fontWeight: "700", lineHeight: "1.35", color: "#EDEDEF", textDecoration: "none", overflowWrap: "anywhere"}}>{title}</Link>)}
      {body && <div style={{fontSize: "15px", lineHeight: "1.55", color: "#C9C9D1", whiteSpace: "pre-wrap", overflowWrap: "anywhere", ...(full ? {} : { display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" })}}>{body}</div>}
      {p.images.length > 0 && (
        <div style={{display: "grid", gridTemplateColumns: `repeat(${Math.min(p.images.length, 2)}, minmax(0, 1fr))`, gridAutoRows: "minmax(0, 1fr)", gap: "6px", height: full && p.images.length === 1 ? "auto" : "260px"}}>
          {(full ? p.images : p.images.slice(0, 2)).map((src, i) => {
            const remaining = !full && i === 1 ? p.images.length - 2 : 0;
            const tileStyle: CSSProperties = {
              position: "relative", borderRadius: "12px", overflow: "hidden", display: "block",
              gridColumn: full && p.images.length === 3 && i === 2 ? "1 / -1" : undefined,
            };
            const preview = <img alt="" src={src} style={full && p.images.length === 1
              ? {width: "100%", display: "block", maxHeight: "560px", objectFit: "contain", background: "#0A0A0B"}
              : {position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover"}} />;
            return (
              <button key={i} type="button" onClick={event => { pictureTrigger.current = event.currentTarget; setPicture(i); }} aria-label={remaining > 0
                ? `View all ${p.images.length} pictures` : `Open picture ${i + 1} of ${p.images.length}`}
                style={{...tileStyle, padding: 0, border: 0, background: "transparent", cursor: "zoom-in"}}>
                {preview}
                {remaining > 0 && <span aria-hidden="true" style={{position: "absolute", inset: 0, background: "rgba(10,10,11,.6)", display: "flex", alignItems: "center", justifyContent: "center", color: "#EDEDEF", fontSize: "18px", fontWeight: 700}}>
                  {FEED_ICONS.Plus}{remaining}
                </span>}
              </button>
            );
          })}
        </div>)}
      {picture !== null && p.images[picture] && <PostImageViewer images={p.images} index={picture} onSelect={setPicture} onClose={() => setPicture(null)} />}
      {p.poll && <Poll id={p.id} options={p.poll} />}
      <div style={{display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap"}}>
        <Reaction id={`${p.id}:diamond`} base={0} label="Diamond" icon={pix("/blob/18abe6a5f97f1a13a3b879dd38224ed7.png")} style={chip} />
        <Reaction id={`${p.id}:emerald`} base={0} label="Emerald" icon={pix("/blob/8b3c323b014d8b39af1e561a07f6c100.png")} style={chip} />
        <Reaction id={`${p.id}:star`} base={0} label="Star" icon={pix("/blob/6f3871242fbb5f4377a05476a767c4b9.png")} style={chip} />
        <span style={{flex: "1"}} />
        <Link to={href} aria-label={`${p.replies} replies`} style={{display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", color: "#8E8E96", textDecoration: "none"}}>{FEED_ICONS.Replies}{p.category === "lfg" && !full ? "Reply to join" : p.replies}</Link>
        <ShareButton path={href} style={{display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", color: "#8E8E96", marginLeft: "12px"}} icon={FEED_ICONS.Share} />
      </div>
    </article>
  );
}
