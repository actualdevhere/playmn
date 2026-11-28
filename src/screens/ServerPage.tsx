// A real server's public page (/server/<slug>), in the design's server-page styles.
// Shows what Playmn knows about the server; sections without data yet (modes, ranked, forum,
// top players) appear once those features exist.
import { Leaderboard } from "../components/leaderboards";
import { LiveChat } from "../components/live-chat";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CopyIp, JoinButton } from "../components/server-actions";
import type { ApiServer } from "../data/servers";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";

const tag = {height: "24px", padding: "0 9px", borderRadius: "6px", background: "#19191C", fontSize: "12px", color: "#8E8E96", display: "inline-flex", alignItems: "center"} as const;
const statBox = {padding: "4px 0 4px 18px", boxShadow: "inset 1px 0 0 #19191C"} as const;
const box = {padding: "20px 0 0", borderTop: "1px solid #19191C"} as const;

export default function ServerPage() {
  const { slug = "" } = useParams();
  const [server, setServer] = useState<ApiServer | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    setServer(null); setMissing(false);
    const load = () => api<{ server: ApiServer }>(`/servers/${slug}`).then((r) => setServer(r.server)).catch(() => setMissing(true));
    load();
    const t = setInterval(load, 30_000); // keep the online count fresh
    return () => clearInterval(t);
  }, [slug]);

  if (missing) {
    return (
      <div style={{padding: "80px 0", textAlign: "center", display: "flex", flexDirection: "column", gap: "14px", alignItems: "center"}}>
        <div style={{fontSize: "26px", fontWeight: "800"}}>Server not found</div>
        <div style={{color: "#8E8E96", fontSize: "14px"}}>It may not have connected to Playmn yet.</div>
        <Link to="/" style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", textDecoration: "none", display: "inline-flex", alignItems: "center"}}>All servers</Link>
      </div>
    );
  }
  if (!server) return <div style={{height: "60vh"}} aria-busy="true" />;

  const ip = server.gameAddress ?? `${server.slug}.playmn.app`;
  const since = new Date(server.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  const version = server.version?.match(/\d+\.\d+(\.\d+)?/)?.[0];
  return (
    <>
      <section style={{position: "relative", height: "340px", borderRadius: "0 0 24px 24px", overflow: "hidden"}}>
        <img alt="" aria-hidden="true" src="/blob/7a8e310191519f54957ac5f25b177bbd.jpg" style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 60%"}} />
        <div style={{position: "absolute", inset: "0", background: "linear-gradient(180deg, rgba(10,10,11,.1), rgba(10,10,11,.95))"}} />
        <div className="server-hero" style={{position: "absolute", left: "40px", right: "40px", bottom: "28px", display: "flex", alignItems: "flex-end", gap: "22px"}}>
          {server.logo
            ? <img alt="" height="108" src={server.logo} style={{width: "108px", height: "108px", flex: "none", objectFit: "contain"}} width="108" />
            : <span style={{width: "108px", height: "108px", flex: "none", borderRadius: "24px", background: server.accent, color: server.accent === "#EDEDEF" ? "#0A0A0B" : "#EDEDEF", fontSize: "48px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{server.name[0].toUpperCase()}</span>}
          <div style={{flex: "1", minWidth: "0"}}>
            <div style={{display: "flex", alignItems: "center", gap: "10px"}}><h1 style={{margin: "0", fontSize: "44px", fontWeight: "800", letterSpacing: "-0.02em"}}>{server.name}</h1>{server.verified && <span title="Verified by Playmn" style={{height: "26px", padding: "0 10px", borderRadius: "13px", background: "#4F5BEA33", color: "#A5ACFF", fontSize: "13px", fontWeight: "600", display: "inline-flex", alignItems: "center", gap: "5px"}}><svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>Verified</span>}{server.safe && <span title="Safe server: shares safety data with Playmn" style={{height: "26px", padding: "0 10px", borderRadius: "13px", background: "#4ADE8033", color: "#7CF0A8", fontSize: "13px", fontWeight: "600", display: "inline-flex", alignItems: "center", gap: "5px"}}><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z" /></svg>Safe server</span>}</div>
            <div style={{marginTop: "10px", display: "flex", gap: "6px", flexWrap: "wrap"}}>{[...server.tags, ...(version ? [version] : [])].map((t) => <span key={t} style={tag}>{t}</span>)}</div>
          </div>
          <div style={{display: "flex", gap: "8px", flexWrap: "wrap"}}>
            <CopyIp ip={ip} style={{height: "48px", padding: "0 12px", borderRadius: "10px", background: "#0A0A0B", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px", display: "flex", alignItems: "center", gap: "8px"}} />
            <Link to={`/s/${server.slug}`} style={{height: "48px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "600", display: "inline-flex", alignItems: "center", gap: "8px", textDecoration: "none"}}>Website</Link>
            <Link to={`/server/${server.slug}/store`} style={{height: "48px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "600", display: "inline-flex", alignItems: "center", gap: "8px", textDecoration: "none"}}><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 4h16l1 5a3 3 0 0 1-5 2.2A3 3 0 0 1 12 12a3 3 0 0 1-4-.8A3 3 0 0 1 3 9l1-5Zm1 9.6a5 5 0 0 0 3-.3 5 5 0 0 0 4 .7 5 5 0 0 0 4-.7 5 5 0 0 0 3 .3V20a1 1 0 0 1-1 1h-4v-5h-4v5H6a1 1 0 0 1-1-1v-6.4Z" /></svg>Store</Link>
            <JoinButton ip={ip} />
          </div>
        </div>
      </section>
      <div style={{padding: "24px 0 0", display: "flex", flexDirection: "column", gap: "20px"}}>
        <div className="server-stats" style={{display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px"}}>
          <div style={statBox}><span style={{fontSize: "12px", color: "#8E8E96"}}>Online now</span><div style={{marginTop: "6px", fontSize: "24px", fontWeight: "800", display: "flex", alignItems: "center", gap: "8px"}}><span style={{width: "10px", height: "10px", borderRadius: "50%", background: server.online ? "#4ADE80" : "#8E8E96"}} />{server.online ? server.playersOnline : "Offline"}</div></div>
          <div style={statBox}><span style={{fontSize: "12px", color: "#8E8E96"}}>Version</span><div style={{marginTop: "6px", fontSize: "24px", fontWeight: "800"}}>{server.version ?? "—"}</div></div>
          <div style={statBox}><span style={{fontSize: "12px", color: "#8E8E96"}}>Address</span><div style={{marginTop: "6px", fontSize: "18px", fontWeight: "800", fontFamily: "'JetBrains Mono', ui-monospace, monospace", overflowWrap: "anywhere"}}>{ip}</div></div>
          <div style={statBox}><span style={{fontSize: "12px", color: "#8E8E96"}}>Since</span><div style={{marginTop: "6px", fontSize: "24px", fontWeight: "800"}}>{since}</div></div>
        </div>
        <div className="server-cols" style={{display: "grid", gridTemplateColumns: "1fr 360px", gap: "16px", alignItems: "start"}}>
          <div style={box}><div style={{fontSize: "16px", fontWeight: "600", marginBottom: "10px"}}>About</div><div style={{fontSize: "14px", lineHeight: "1.6", color: "#C9C9D1", whiteSpace: "pre-wrap"}}>{server.description || `${server.name} hasn't written a description yet.`}</div></div>
          <LiveChat slug={server.slug} />
          {server.leaderboards && Object.keys(server.leaderboards).length > 0 && (
            <div style={box}><div style={{fontSize: "16px", fontWeight: "600", marginBottom: "14px"}}>Leaderboards</div>
              <div style={{display: "flex", flexDirection: "column", gap: "24px"}}>{Object.entries(server.leaderboards).map(([b, rows]) => <Leaderboard key={b} board={b} rows={rows} />)}</div>
            </div>
          )}
          <div style={box}><div style={{fontSize: "16px", fontWeight: "600", marginBottom: "6px"}}>Staff</div>
            {[{ name: server.owner ?? "", role: "Owner", avatar: null as string | null }, ...(server.staff ?? [])].map((m) => (
              <div key={m.name} style={{height: "50px", display: "flex", alignItems: "center", gap: "10px", borderTop: "1px solid #19191C"}}><img alt="" height="28" src={avatar(m.avatar).src} style={{width: "28px", height: "28px", flex: "none", borderRadius: "4px", ...avatar(m.avatar).style}} width="28" /><Link to={`/u/${m.name}`} style={{flex: "1", fontSize: "14px", color: "#EDEDEF", textDecoration: "none"}}>{m.name}</Link><span style={{height: "24px", padding: "0 10px", borderRadius: "12px", background: m.role === "Owner" ? "#4F5BEA22" : m.role === "Admin" ? "#4ADE8022" : "#8E8E9622", color: m.role === "Owner" ? "#4F5BEA" : m.role === "Admin" ? "#4ADE80" : "#8E8E96", fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"}}>{m.role}</span></div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
