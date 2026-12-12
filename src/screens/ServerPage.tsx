import { Leaderboard } from "../components/leaderboards";
import { LiveChat } from "../components/live-chat";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CopyIp } from "../components/server-actions";
import type { ApiServer } from "../data/servers";
import { api, ApiError } from "../lib/api";
import { avatar } from "../lib/avatar";
import "./ServerPage.css";

const tag = {height: "24px", padding: "0 9px", borderRadius: "6px", background: "#19191C", fontSize: "12px", color: "#8E8E96", display: "inline-flex", alignItems: "center"} as const;
const box = {padding: "20px 0 0", borderTop: "1px solid #19191C"} as const;

export default function ServerPage() {
  const { slug = "" } = useParams();
  return <ServerDetails key={slug} slug={slug} />;
}

function ServerDetails({ slug }: { slug: string }) {
  const [server, setServer] = useState<ApiServer | null>(null);
  const [error, setError] = useState<"missing" | "unavailable" | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const { server } = await api<{ server: ApiServer }>(`/servers/${encodeURIComponent(slug)}`);
        if (!active) return;
        setServer(server);
        setError(null);
      } catch (failure) {
        if (!active) return;
        if (failure instanceof ApiError && failure.status === 404) {
          setServer(null);
          setError("missing");
          return;
        }
        setError("unavailable");
      }
      timer = setTimeout(load, 30_000);
    }
    void load();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [slug, attempt]);

  if (!server) {
    return (
      <main className="server-detail-message" aria-busy={!error}>
        <h1>{error === "missing" ? "Server not found" : error ? "Couldn’t load this server" : "Loading server…"}</h1>
        {error === "unavailable" && <button className="server-detail-action" type="button" onClick={() => {
          setError(null);
          setAttempt(value => value + 1);
        }}>Try again</button>}
        <Link to="/" className="server-detail-action">All servers</Link>
      </main>
    );
  }

  const ip = server.gameAddress ?? `${server.slug}.playmn.app`;
  const since = new Date(server.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  const version = server.version?.match(/\d+\.\d+(\.\d+)?/)?.[0];
  return (
    <main>
      <Link className="server-detail-back" to="/">← All servers</Link>
      <section className="server-detail-hero" aria-label="Server overview">
        <img alt="" aria-hidden="true" src="/blob/7a8e310191519f54957ac5f25b177bbd.jpg" style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 60%"}} />
        <div style={{position: "absolute", inset: "0", background: "linear-gradient(180deg, rgba(10,10,11,.1), rgba(10,10,11,.95))"}} />
        <div className="server-detail-identity">
          {server.logo ? <img className="server-detail-logo" src={server.logo} alt="" /> :
            <span className="server-detail-logo" style={{background: server.accent, color: server.accent === "#EDEDEF" ? "#0A0A0B" : undefined}}>{server.name[0].toUpperCase()}</span>}
          <div>
            <h1>{server.name}</h1>
            <div className="server-detail-badges">
              {server.verified && <span style={tag} title="Verified by Playmn">Verified</span>}
              {server.safe && <span style={tag} title="Shares safety data with Playmn">Safe server</span>}
            </div>
            <div style={{marginTop: "10px", display: "flex", gap: "6px", flexWrap: "wrap"}}>{[...server.tags, ...(version ? [version] : [])].map((t) => <span key={t} style={tag}>{t}</span>)}</div>
          </div>
        </div>
      </section>
      <section className="server-detail-join" aria-label="Join server">
        <div>
          <h2>Join server</h2>
          <p className={server.online ? "server-detail-online" : undefined}>
            {server.online ? `Online · ${server.playersOnline.toLocaleString()} ${server.playersOnline === 1 ? "player" : "players"}` : "Offline"}
          </p>
        </div>
        <div className="server-detail-address">
          <CopyIp ip={ip} style={{}} />
          <p>Paste this address into Minecraft’s server list.</p>
        </div>
        <nav className="server-detail-links" aria-label="Server links">
          <Link className="server-detail-action" to={`/s/${server.slug}`}>Website</Link>
          <Link className="server-detail-action" to={`/s/${server.slug}/join`}>How to join</Link>
          <Link className="server-detail-action" to={`/s/${server.slug}/rules`}>Rules</Link>
          <Link className="server-detail-action" to={`/server/${server.slug}/store`}>Store</Link>
        </nav>
      </section>
      {error === "unavailable" && <p role="status">Couldn’t refresh server info. Showing the last update.</p>}
      <div className="server-detail-content">
        <dl className="server-detail-meta">
          <div><dt>Version</dt><dd>{server.version ?? "—"}</dd></div>
          <div><dt>Listed since</dt><dd>{since}</dd></div>
        </dl>
        <div className="server-detail-columns">
          <div style={box}><div style={{fontSize: "16px", fontWeight: "600", marginBottom: "10px"}}>About</div><div style={{fontSize: "14px", lineHeight: "1.6", color: "#C9C9D1", whiteSpace: "pre-wrap"}}>{server.description || `${server.name} hasn't written a description yet.`}</div></div>
          <LiveChat slug={server.slug} />
          {server.leaderboards && Object.keys(server.leaderboards).length > 0 && (
            <div style={box}><div style={{fontSize: "16px", fontWeight: "600", marginBottom: "14px"}}>Leaderboards</div>
              <div style={{display: "flex", flexDirection: "column", gap: "24px"}}>{Object.entries(server.leaderboards).map(([b, rows]) => <Leaderboard key={b} board={b} rows={rows} />)}</div>
            </div>
          )}
          <div style={box}><div style={{fontSize: "16px", fontWeight: "600", marginBottom: "6px"}}>Staff</div>
            {[...(server.owner ? [{ name: server.owner, role: "Owner", avatar: null }] : []), ...(server.staff ?? [])].map((m) => (
              <div key={m.name} style={{height: "50px", display: "flex", alignItems: "center", gap: "10px", borderTop: "1px solid #19191C"}}><img alt="" height="28" src={avatar(m.avatar).src} style={{width: "28px", height: "28px", flex: "none", borderRadius: "4px", ...avatar(m.avatar).style}} width="28" /><Link to={`/u/${m.name}`} style={{flex: "1", fontSize: "14px", color: "#EDEDEF", textDecoration: "none"}}>{m.name}</Link><span style={{height: "24px", padding: "0 10px", borderRadius: "12px", background: m.role === "Owner" ? "#4F5BEA22" : m.role === "Admin" ? "#4ADE8022" : "#8E8E9622", color: m.role === "Owner" ? "#4F5BEA" : m.role === "Admin" ? "#4ADE80" : "#8E8E96", fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"}}>{m.role}</span></div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
