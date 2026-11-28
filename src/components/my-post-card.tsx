import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ReportButton } from "./report-button";
import { ago, type ApiPost } from "../data/posts";
import { avatar } from "../lib/avatar";
import { Reaction } from "./social";
import { TierBadge } from "./tier-badge";

// A post from the network (API), drawn with the feed's photo-post styles.
const chip: CSSProperties = {height: "32px", padding: "0 10px", borderRadius: "16px", background: "#19191C", display: "flex", alignItems: "center", gap: "6px", fontSize: "13px"};
const pix = (src: string) => <img alt="" aria-hidden="true" height="16" src={src} style={{width: "16px", height: "16px", flex: "none", imageRendering: "pixelated"}} width="16" />;
const ATTACH_LABEL = { match: "Ranked match", lfg: "Looking for group", poll: "Poll" } as const;

export function MyPostCard({ p, onDelete, style }: { p: ApiPost; onDelete: () => void; style?: CSSProperties }) {
  return (
    <article style={{padding: "16px 0", background: "transparent", display: "flex", flexDirection: "column", gap: "14px", borderRadius: "0", borderTop: "1px solid #222226", ...style}}>
      <div style={{display: "flex", alignItems: "center", gap: "10px"}}>
        <Link to={`/u/${p.author}`} aria-label={`${p.author}'s profile`} style={{display: "flex"}}><img alt="" height="36" src={avatar(p.avatar).src} style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...avatar(p.avatar).style}} width="36" /></Link>
        <div style={{flex: "1", minWidth: "0"}}>
          <div style={{display: "flex", alignItems: "center", gap: "6px", fontSize: "14px", fontWeight: "600"}}><Link to={`/u/${p.author}`} style={{color: "inherit", textDecoration: "none"}}>{p.author}</Link>{p.mine && <TierBadge tier="LT2" />}</div>
          <div style={{marginTop: "3px", display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "#8E8E96"}}>
            <span style={{height: "22px", padding: "0 8px", borderRadius: "6px", background: "#222226", fontSize: "11px", fontWeight: "600", color: "#8E8E96", display: "inline-flex", alignItems: "center", gap: "5px"}}>{p.server}</span>
            <span>{ago(p.at)}</span>
          </div>
        </div>
        {!p.mine && <ReportButton kind="post" id={p.id} />}
        {p.mine && <button type="button" onClick={onDelete} style={{border: "0", background: "transparent", color: "#8E8E96", fontSize: "13px", cursor: "pointer", fontFamily: "inherit"}}>Delete</button>}
      </div>
      {p.text && <div style={{fontSize: "17px", fontWeight: "700", lineHeight: "1.35", whiteSpace: "pre-wrap"}}>{p.text}</div>}
      {p.attach && <span style={{alignSelf: "flex-start", height: "24px", padding: "0 10px", borderRadius: "12px", background: "#4F5BEA22", color: "#4F5BEA", fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"}}>{ATTACH_LABEL[p.attach]}</span>}
      {p.images.length > 0 && (
        <div style={{display: "grid", gridTemplateColumns: `repeat(${Math.min(p.images.length, 2)}, 1fr)`, gap: "6px", height: "260px"}}>
          {p.images.slice(0, 2).map((src, i) => (
            <div key={i} style={{position: "relative", borderRadius: "12px", overflow: "hidden"}}>
              <img alt="" aria-hidden="true" src={src} style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover"}} />
              {i === 1 && p.images.length > 2 && <div style={{position: "absolute", inset: "0", background: "rgba(10,10,11,.6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", fontWeight: "700"}}>+{p.images.length - 2}</div>}
            </div>
          ))}
        </div>
      )}
      <div style={{display: "flex", alignItems: "center", gap: "6px"}}>
        <Reaction id={`${p.id}:diamond`} base={0} label="Diamond" icon={pix("/blob/18abe6a5f97f1a13a3b879dd38224ed7.png")} style={chip} />
        <Reaction id={`${p.id}:emerald`} base={0} label="Emerald" icon={pix("/blob/8b3c323b014d8b39af1e561a07f6c100.png")} style={chip} />
        <Reaction id={`${p.id}:star`} base={0} label="Star" icon={pix("/blob/6f3871242fbb5f4377a05476a767c4b9.png")} style={chip} />
      </div>
    </article>
  );
}
