// A player's public Playmn profile (/u/<name>), in the design's Playmn ID styles.
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { MODES, TIER_COLOR, tierNumber } from "../data/ranked";
import { ago } from "../data/posts";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { ACH_ICON } from "../components/owner-kit";

type Profile = {
  name: string; displayName: string; handle: string; bio: string; links: Record<string, string>;
  avatar: string; banner: string | null; bannerColor: string; discord: string | null; joinedAt: number; online: boolean;
  servers: { name: string; slug: string; logo: string | null; accent: string; role: string }[];
  posts: { id: string; server: string; text: string; at: number }[]; postCount: number; you: boolean;
  achievements?: { name: string; description: string; icon: string; server: string; slug: string; earnedAt: number; rarity: number }[];
  ranked?: { mode: string; rating: number; peak: number; wins: number; losses: number; tier: string }[];
  played?: { name: string; slug: string; logo: string | null; accent: string; hours: number; seen: number }[];
};

const btn = {height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px"} as const;
const row = {display: "flex", justifyContent: "space-between", gap: "12px", padding: "14px 0", borderTop: "1px solid #19191C", fontSize: "14px"} as const;
const heading = {fontSize: "16px", fontWeight: "600", marginBottom: "4px"} as const;
const ROLE_COLOR: Record<string, string> = { Owner: "#4F5BEA", Admin: "#4ADE80" };
const linkHref = (url: string) => (/^https?:\/\//.test(url) ? url : `https://${url}`);

export default function ProfilePage() {
  const { name = "" } = useParams();
  const [p, setP] = useState<Profile | null>(null);
  const [missing, setMissing] = useState(false);
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "minecraft" ? "minecraft" : "overview";
  const tabStyle = (on: boolean) => ({height: "34px", padding: "0 14px", borderRadius: "8px", display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", textDecoration: "none", background: on ? "#222226" : "transparent", color: on ? "#EDEDEF" : "#8E8E96", border: "0", cursor: "pointer", fontFamily: "inherit", flex: "none"} as const);
  useEffect(() => {
    setP(null); setMissing(false);
    api<{ profile: Profile }>(`/users/${encodeURIComponent(name)}`).then((r) => setP(r.profile)).catch(() => setMissing(true));
  }, [name]);

  if (missing) {
    return (
      <div style={{padding: "80px 0", textAlign: "center", display: "flex", flexDirection: "column", gap: "14px", alignItems: "center"}}>
        <div style={{fontSize: "26px", fontWeight: "800"}}>Player not found</div>
        <div style={{color: "#8E8E96", fontSize: "14px"}}>No Playmn account is called "{name}".</div>
        <Link to="/" style={btn}>All servers</Link>
      </div>
    );
  }
  if (!p) return <div style={{height: "60vh"}} aria-busy="true" />;

  const joined = new Date(p.joinedAt).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  const av = avatar(p.avatar === "/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" ? null : p.avatar);
  return (
    <div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}>
      <div style={{position: "relative", height: "200px", marginTop: "16px", borderRadius: "18px", overflow: "hidden", background: p.bannerColor}}>
        {p.banner && <img src={p.banner} alt="" aria-hidden="true" style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 60%"}} />}
      </div>
      <div style={{display: "flex", alignItems: "flex-end", gap: "20px", marginTop: "-44px", padding: "0 24px", position: "relative", flexWrap: "wrap"}}>
        <span style={{display: "flex", borderRadius: "12px", boxShadow: "0 0 0 4px #0A0A0B", position: "relative", background: "#0A0A0B"}}>
          <img src={av.src} alt="" width="96" height="96" style={{width: "96px", height: "96px", flex: "none", ...av.style, borderRadius: "12px"}} />
          {p.online && <span title="Online" style={{position: "absolute", right: "-4px", bottom: "-4px", width: "18px", height: "18px", borderRadius: "50%", background: "#4ADE80", boxShadow: "0 0 0 4px #0A0A0B"}} />}
        </span>
        <div style={{flex: "1", minWidth: "200px"}}>
          <h1 style={{margin: "0", fontSize: "34px", fontWeight: "800"}}>{p.displayName}</h1>
          <div style={{fontSize: "14px", color: "#8E8E96"}}>{`@${p.handle} · ${p.name} · joined ${joined}`}</div>
        </div>
        {p.you
          ? <Link style={btn} to="/edit-profile">Edit profile</Link>
          : <Link style={{...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600"}} to={`/messages?to=${encodeURIComponent(p.name)}`}>Message</Link>}
      </div>

      <div role="tablist" style={{display: "flex", gap: "4px", padding: "4px", borderRadius: "10px", background: "#121214", alignSelf: "flex-start", width: "max-content", maxWidth: "100%", overflowX: "auto", margin: "0 0 24px"}}>
        <button type="button" role="tab" aria-selected={tab === "overview"} onClick={() => setParams({}, { replace: true })} style={tabStyle(tab === "overview")}>{"Overview"}</button>
        <button type="button" role="tab" aria-selected={tab === "minecraft"} onClick={() => setParams({ tab: "minecraft" }, { replace: true })} style={tabStyle(tab === "minecraft")}>{`Minecraft · ${p.name}`}</button>
      </div>
      {tab === "minecraft" && <div style={{display: "flex", flexDirection: "column", gap: "32px"}}>
        <div><div style={{fontSize: "16px", fontWeight: "600", marginBottom: "10px"}}>{"Tiers"}</div>
          {(p.ranked?.length ?? 0) === 0 ? <div style={{...row, color: "#8E8E96"}}>{p.you ? "Play ranked on a ranked server to get your tiers." : "No ranked games yet."}</div>
            : <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "0 24px"}}>{p.ranked!.map((x) => {
              const c = TIER_COLOR[tierNumber(x.tier) - 1] ?? "#8E8E96";
              return <Link key={x.mode} to={`/ranked?mode=${x.mode}`} title={`${x.wins}W ${x.losses}L · peak ${x.peak}`} style={{display: "flex", alignItems: "center", gap: "10px", padding: "12px 0", borderTop: "1px solid #19191C", color: "#EDEDEF", textDecoration: "none"}}>
                <img src={MODES.find((m) => m.id === x.mode)?.icon ?? MODES[0].icon} alt="" aria-hidden="true" width="26" height="26" style={{width: "26px", height: "26px", flex: "none", imageRendering: "pixelated"}} />
                <div style={{flex: "1"}}><div style={{fontSize: "13px"}}>{x.mode}</div><div style={{fontSize: "12px", color: "#8E8E96", fontFamily: "'JetBrains Mono', ui-monospace, monospace"}}>{x.rating.toLocaleString("en-US")}</div></div>
                <span style={{height: "22px", padding: "0 8px", borderRadius: "6px", background: `${c}26`, color: c, fontSize: "11px", fontWeight: "800", fontFamily: "'JetBrains Mono', ui-monospace, monospace", display: "inline-flex", alignItems: "center"}}>{x.tier}</span>
              </Link>; })}</div>}
        </div>
        <div className="server-cols" style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "48px", alignItems: "start"}}>
          <div>
          {(

            <section>
              <div style={heading}>Achievements</div>
              {(p.achievements?.length ?? 0) === 0 && <div style={{...row, color: "#8E8E96"}}>{"No achievements yet."}</div>}
              <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "8px", paddingTop: "10px", borderTop: "1px solid #19191C"}}>{(p.achievements ?? []).map((a) => (
                <Link key={a.name + a.slug} to={`/server/${a.slug}`} title={`${a.description} · earned ${new Date(a.earnedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`}
                  style={{display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", borderRadius: "12px", background: "#121214", color: "#EDEDEF", textDecoration: "none"}}>
                  <img src={ACH_ICON[a.icon] ?? ACH_ICON.star} alt="" width="28" height="28" style={{imageRendering: "pixelated", flex: "none"}} />
                  <span style={{flex: "1", minWidth: "0"}}><div style={{fontSize: "14px", fontWeight: "600", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{a.name}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{a.server}</div></span>
                  <span style={{fontSize: "11px", color: a.rarity <= 5 ? "#F59E0B" : "#8E8E96"}}>{`${a.rarity}%`}</span>
                </Link>))}</div>
            </section>
          )}
          </div>
          <div><div style={heading}>{"Servers"}</div>
            {(p.played?.length ?? 0) === 0 && <div style={{...row, color: "#8E8E96"}}>{"No playtime on Playmn servers yet."}</div>}
            {p.played?.map((sv) => <Link key={sv.slug} to={`/server/${sv.slug}`} style={{display: "flex", alignItems: "center", gap: "12px", padding: "14px 0", borderTop: "1px solid #19191C", fontSize: "14px", color: "#EDEDEF", textDecoration: "none"}}>
              {sv.logo ? <img src={sv.logo} alt="" width="30" height="30" style={{width: "30px", height: "30px", flex: "none", objectFit: "contain"}} /> : <span style={{width: "30px", height: "30px", flex: "none", borderRadius: "6px", background: sv.accent, fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{sv.name[0].toUpperCase()}</span>}
              <span style={{flex: "1", minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{sv.name}</span>
              <span style={{color: "#8E8E96", fontSize: "13px"}}>{`seen ${ago(sv.seen)}`}</span>
              <span style={{width: "70px", textAlign: "right", fontFamily: "'JetBrains Mono', ui-monospace, monospace", color: "#8E8E96"}}>{`${sv.hours} h`}</span>
            </Link>)}
          </div>
        </div>
      </div>}
      {tab === "overview" && <div className="server-cols" style={{display: "grid", gridTemplateColumns: "1fr 360px", gap: "48px"}}>
        <div style={{display: "flex", flexDirection: "column", gap: "32px"}}>
          <section>
            <div style={heading}>About</div>
            <div style={{padding: "14px 0", borderTop: "1px solid #19191C", fontSize: "14px", lineHeight: "1.6", color: p.bio ? "#C9C9D1" : "#8E8E96", whiteSpace: "pre-wrap"}}>{p.bio || (p.you ? "Add a bio in Edit profile." : "No bio yet.")}</div>
            {Object.entries(p.links).map(([site, url]) => (
              <div key={site} style={row}><span>{site}</span><a href={linkHref(url)} target="_blank" rel="noopener noreferrer nofollow" style={{color: "#4F5BEA", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{url}</a></div>
            ))}
          </section>
          <section>
            <div style={heading}>Servers</div>
            {p.servers.length === 0 && <div style={{...row, color: "#8E8E96"}}>{p.you ? "Servers you own or help run show here." : "Not on a server team yet."}</div>}
            {p.servers.map((sv) => (
              <Link key={sv.slug} to={`/server/${sv.slug}`} style={{display: "flex", alignItems: "center", gap: "16px", padding: "14px 0", borderTop: "1px solid #19191C", color: "#EDEDEF", textDecoration: "none"}}>
                {sv.logo ? <img src={sv.logo} alt="" width="40" height="40" style={{width: "40px", height: "40px", flex: "none", objectFit: "contain"}} /> : <span style={{width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: sv.accent, fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{sv.name[0].toUpperCase()}</span>}
                <span style={{flex: "1", fontSize: "15px", fontWeight: "600"}}>{sv.name}</span>
                <span style={{height: "24px", padding: "0 10px", borderRadius: "12px", background: `${ROLE_COLOR[sv.role] ?? "#8E8E96"}22`, color: ROLE_COLOR[sv.role] ?? "#8E8E96", fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"}}>{sv.role}</span>
              </Link>
            ))}
          </section>
          <section>
            <div style={heading}>Recent posts</div>
            {p.posts.length === 0 && <div style={{...row, color: "#8E8E96"}}>No posts yet.</div>}
            {p.posts.map((post) => (
              <Link key={post.id} to={`/p/${post.id}`} style={{display: "block", padding: "14px 0", borderTop: "1px solid #19191C", color: "#EDEDEF", textDecoration: "none"}}>
                <div style={{fontSize: "14px", lineHeight: "1.5", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical"}}>{post.text || "Shared a post"}</div>
                <div style={{marginTop: "4px", fontSize: "12px", color: "#8E8E96"}}>{[post.server, ago(post.at)].filter(Boolean).join(" · ")}</div>
              </Link>
            ))}
          </section>
        </div>
        <div>
          <div style={heading}>Across Playmn</div>
          <div style={row}><span>Status</span><span style={{color: p.online ? "#4ADE80" : "#8E8E96"}}>{p.online ? "● Online" : "Offline"}</span></div>
          <div style={row}><span>Posts</span><span style={{color: "#8E8E96"}}>{p.postCount}</span></div>
          <div style={row}><span>Servers</span><span style={{color: "#8E8E96"}}>{p.servers.length}</span></div>
          <div style={row}><span>Discord</span><span style={{color: "#8E8E96"}}>{p.discord ? `${p.discord} ✓` : "Not linked"}</span></div>
          <div style={row}><span>Member since</span><span style={{color: "#8E8E96"}}>{joined}</span></div>
        </div>
      </div>}
    </div>
  );
}
