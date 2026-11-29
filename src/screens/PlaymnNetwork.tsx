// Network home (/network): the design's board with real numbers, the Sword ladder, the busiest servers and upcoming events.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { type PlaymnEvent, eventWhen } from "../data/events";
import { TIER_COLOR, tierNumber } from "../data/ranked";
import { loadRealServers, type Server } from "../data/servers";
import { api } from "../lib/api";
import { useSession } from "../lib/session";

type Rung = { name: string; rating: number; tier: string };
const btn = {height: "44px", padding: "0 18px", borderRadius: "10px", fontSize: "14px", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px"} as const;
const h2 = {margin: "0", fontSize: "26px", letterSpacing: "-0.02em"} as const;
const head = {display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: "18px"} as const;

export default function PlaymnNetwork() {
  const { user } = useSession();
  const [servers, setServers] = useState<Server[] | null>(null);
  const [events, setEvents] = useState<PlaymnEvent[]>([]);
  const [ladder, setLadder] = useState<Rung[]>([]);
  useEffect(() => {
    loadRealServers().then(setServers).catch(() => setServers([]));
    api<{ events: PlaymnEvent[] }>("/events").then((r) => setEvents(r.events)).catch(() => {});
    api<{ ladder: Rung[] }>("/ranked/Sword").then((r) => setLadder(r.ladder.slice(0, 4))).catch(() => {});
  }, []);
  const live = (servers ?? []).filter((s) => s.live);
  const online = live.reduce((n, s) => n + s.online, 0);
  const liveEvents = events.filter((e) => e.status === "Live").length;
  const top = [...(servers ?? [])].sort((a, b) => Number(!!b.live) - Number(!!a.live) || b.online - a.online).slice(0, 6);
  const upcoming = events.filter((e) => e.status !== "Ended").slice(0, 3);
  const stat = (n: number | string, label: string) => <div><div style={{fontSize: "22px", fontWeight: "700"}}>{n}</div><span style={{fontSize: "13px", color: "#8E8E96"}}>{label}</span></div>;

  return (
    <div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}>
      <section className="server-cols" style={{padding: "48px 0 8px", display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "40px", alignItems: "center"}}>
        <div style={{display: "flex", flexDirection: "column", gap: "20px"}}>
          <h1 style={{margin: "0", fontSize: "56px", lineHeight: "1.03", letterSpacing: "-0.035em", fontWeight: "800"}}>{"One account."}<br />{"Every server."}</h1>
          <div style={{display: "flex", gap: "10px", flexWrap: "wrap"}}>
            {user ? <>
              <Link style={{...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600"}} to="/">{"Find a server"}</Link>
              <Link style={{...btn, background: "#19191C", color: "#EDEDEF", fontWeight: "500"}} to="/feed">{"Forum"}</Link>
            </> : <>
              <Link style={{...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600"}} to="/logins"><svg width="16" height="16" viewBox="0 0 24 24" fill="#FFF" style={{color: "#FFF", flex: "none"}} aria-hidden="true"><path d="M19.27 5.33C17.94 4.71 16.5 4.26 15 4a.1.1 0 0 0-.07.03c-.18.33-.39.76-.53 1.09a16.1 16.1 0 0 0-4.8 0c-.14-.34-.35-.76-.54-1.09c-.01-.02-.04-.03-.07-.03c-1.5.26-2.93.71-4.27 1.33c-.01 0-.02.01-.03.02c-2.72 4.07-3.47 8.03-3.1 11.95c0 .02.01.04.03.05c1.8 1.32 3.53 2.12 5.24 2.65c.03.01.06 0 .07-.02c.4-.55.76-1.13 1.07-1.74c.02-.04 0-.08-.04-.09c-.57-.22-1.110-.48-1.64-.78c-.04-.02-.04-.08-.01-.11c.11-.08.22-.17.33-.25c.02-.02.05-.02.07-.01c3.44 1.57 7.15 1.57 10.55 0c.02-.01.05-.01.07.01c.11.09.22.17.33.26c.04.03.04.09-.01.11c-.52.31-1.07.56-1.64.78c-.04.01-.05.06-.04.09c.32.61.68 1.19 1.07 1.74c.03.01.06.02.09.01c1.72-.53 3.45-1.33 5.25-2.65c.02-.01.03-.03.03-.05c.44-4.53-.73-8.46-3.1-11.95c-.01-.01-.02-.02-.04-.02M8.52 14.91c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12c0 1.17-.84 2.12-1.89 2.12m6.97 0c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12c0 1.17-.83 2.12-1.89 2.12" /></svg>{"Join with Discord"}</Link>
              <Link style={{...btn, background: "#19191C", color: "#EDEDEF", fontWeight: "500"}} to="/logins">{"Log in"}</Link>
            </>}
          </div>
          <div style={{display: "flex", gap: "28px"}}>
            {stat(servers ? live.length : "…", live.length === 1 ? "server online" : "servers online")}
            {stat(servers ? online.toLocaleString("en-US") : "…", "playing now")}
            {stat(liveEvents, liveEvents === 1 ? "live event" : "live events")}
          </div>
        </div>
        <div style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}>
          <div style={{display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px"}}><img src="/blob/b884de1daa24b6f9aeb4d49e06934ade.png" alt="" aria-hidden="true" width="22" height="22" style={{width: "22px", height: "22px", flex: "none", imageRendering: "pixelated"}} /><span style={{flex: "1", fontSize: "15px", fontWeight: "600"}}>{"Sword · top tiers"}</span><Link style={{fontSize: "13px"}} to="/tiers">{"All"}</Link></div>
          {ladder.length === 0 && <div style={{height: "48px", display: "flex", alignItems: "center", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>{"No ranked Sword games yet. Be the first."}</div>}
          {ladder.map((r, i) => { const c = TIER_COLOR[tierNumber(r.tier) - 1] ?? "#8E8E96"; return (
            <Link key={r.name} to={`/u/${r.name}?tab=minecraft`} style={{height: "48px", display: "flex", alignItems: "center", gap: "12px", borderTop: "1px solid #19191C", color: "#EDEDEF", textDecoration: "none"}}>
              <span style={{width: "18px", fontSize: "14px", fontWeight: "800", color: "#8E8E96"}}>{i + 1}</span>
              <img src={`https://mc-heads.net/avatar/${encodeURIComponent(r.name)}/28`} onError={(e) => { e.currentTarget.src = "/blob/b10fc9c45160663da0fe5cef7fd93fa4.png"; }} alt="" width="28" height="28" style={{width: "28px", height: "28px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} />
              <span style={{flex: "1", fontSize: "14px"}}>{r.name}</span>
              <span style={{height: "22px", padding: "0 8px", borderRadius: "6px", background: `${c}26`, color: c, fontSize: "11px", fontWeight: "800", fontFamily: "'JetBrains Mono', ui-monospace, monospace", display: "inline-flex", alignItems: "center"}}>{r.tier}</span>
            </Link>); })}
        </div>
      </section>
      <section>
        <div style={head}><h2 style={h2}>{"Servers"}</h2><Link to="/" style={{fontSize: "14px"}}>{"All"}</Link></div>
        {servers && top.length === 0 && <div style={{padding: "18px 0", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>{"No servers yet. "}<Link to="/setup">{"Add yours"}</Link></div>}
        <div className="card-grid" style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "16px"}}>
          {top.map((sv) => (
            <Link key={sv.slug ?? sv.name} to={sv.slug ? `/server/${sv.slug}` : "/"} style={{borderRadius: "18px", overflow: "hidden", background: "#121214", textDecoration: "none", color: "#EDEDEF"}}>
              <div style={{position: "relative", height: "120px"}}><img src={sv.cover} alt="" aria-hidden="true" style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: sv.coverPos || "center 60%"}} /><div style={{position: "absolute", inset: "0", background: "linear-gradient(180deg, rgba(10,10,11,0), rgba(10,10,11,.8))"}} /></div>
              <div style={{padding: "0 18px 18px", marginTop: "-22px", position: "relative", display: "flex", flexDirection: "column", gap: "12px"}}>
                <span style={{display: "flex", alignItems: "flex-end", gap: "12px"}}>
                  {sv.logo ? <img src={sv.logo} alt={`${sv.name} logo`} width="36" height="36" style={{width: "36px", height: "36px", flex: "none", objectFit: "contain"}} /> : <span style={{width: "36px", height: "36px", flex: "none", borderRadius: "10px", background: sv.accent ?? "#222226", fontSize: "15px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{sv.name[0]?.toUpperCase()}</span>}
                  <span style={{flex: "1", minWidth: "0", fontSize: "17px", fontWeight: "700", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{sv.name}</span>
                  <span style={{display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", color: "#8E8E96"}}><span style={{width: "8px", height: "8px", borderRadius: "50%", background: sv.live ? "#4ADE80" : "#55555C"}} />{sv.live ? sv.online : "offline"}</span>
                </span>
                <span style={{fontSize: "13px", color: "#8E8E96"}}>{sv.tags.slice(0, 2).join(" · ") || "Minecraft"}</span>
              </div>
            </Link>))}
        </div>
      </section>
      <section>
        <div style={head}><h2 style={h2}>{"Upcoming events"}</h2><Link to="/events" style={{fontSize: "14px"}}>{"All"}</Link></div>
        {upcoming.length === 0 && <div style={{padding: "18px 0", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>{"No events scheduled yet."}</div>}
        <div className="card-grid" style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "16px"}}>
          {upcoming.map((e) => (
            <Link key={e.id} style={{padding: "18px", borderRadius: "16px", background: "#121214", textDecoration: "none", color: "#EDEDEF", display: "flex", flexDirection: "column", gap: "10px"}} to="/events">
              <span style={{fontSize: "13px", color: "#4F5BEA", fontWeight: "600"}}>{e.status === "Live" ? "Live now" : eventWhen(e.startsAt)}</span>
              <span style={{fontSize: "17px", fontWeight: "700"}}>{e.name}</span>
              <span style={{display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#8E8E96"}}><span>{e.server}</span><span>{`${e.registered ?? 0} / ${e.players}`}</span></span>
            </Link>))}
        </div>
      </section>
    </div>
  );
}
