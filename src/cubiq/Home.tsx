import { Link } from "react-router-dom";
import { CopyIcon, DiscordIcon, PlayIcon } from "../icons";
import { copyIp, server } from "./server";
import { B } from "./Layout";

const stats = [
  { label: "Players online", value: String(server.online), sub: `of ${server.slots} slots` },
  { label: "TPS", value: server.tps, sub: "stable" },
  { label: "Uptime", value: server.uptime, sub: "online" },
  { label: "Bedrock port", value: server.bedrockPort, sub: "Bedrock" },
];

const modes = [
  { name: "Survival", desc: "Vanilla semi-anarchy", img: "/img/survival.jpg", pos: "center 65%", icon: "/img/mode-survival.png", live: true },
  { name: "Faction", desc: "Build a faction, raid others", img: "/img/hero.jpg", pos: "80% 40%", icon: "/img/mode-faction.png" },
  { name: "More soon", desc: "Vote for the next mode", img: "/img/hero.jpg", pos: "20% 70%", icon: "/img/mode-more.png" },
];

const news = [
  { title: "Season 4 map reset is live", sub: "New world and spawn", date: "Nov 20", isNew: true },
  { title: "Winter build contest opens 1 December", sub: "Theme: cozy village · winners featured at spawn", date: "Nov 12" },
  { title: "Server moved to faster hardware", sub: "Faster chunk loading", date: "Nov 3" },
];

export default function Home() {
  return (
    <div className="content">
      <div className="actions">
        <a href={server.discordUrl} className="btn"><DiscordIcon />Discord</a>
        <Link to={B + "/join"} className="btn btn-primary"><PlayIcon size={14} />Play now</Link>
      </div>

      <section className="hero">
        <img className="cover" src="/img/hero.jpg" alt="" aria-hidden="true" style={{ objectPosition: "center 60%" }} />
        <div className="hero-fade" aria-hidden="true" />
        <div className="hero-body">
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <img src="/img/logo.png" alt="Cubiq logo" width={64} height={64} />
            <div>
              <div className="hero-title">CUBIQ</div>
              <div className="hero-meta">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8, color: "var(--text)" }}><span className="dot" />Online</span>
                {server.online} playing · {server.versions}
              </div>
            </div>
          </div>
          <div className="hero-tag">{server.tagline}</div>
          <div className="ip-pill">
            <div style={{ padding: "0 12px" }}>
              <div className="eyebrow">Server IP</div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 500 }}>{server.ip}</div>
            </div>
            <button className="btn btn-primary btn-lg" onClick={copyIp}><CopyIcon size={15} />Copy IP</button>
          </div>
        </div>
      </section>

      <div className="stats">
        {stats.map((s) => (
          <div className="stat" key={s.label}>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-sub">{s.sub}</div>
          </div>
        ))}
      </div>

      <div>
        <div className="section-head"><h3>Modes</h3><span>One account, one token balance</span></div>
        <div className="modes">
          {modes.map((m) => (
            <Link to={B + "/join"} className="mode" key={m.name}>
              <div className="mode-img">
                <img className="cover" src={m.img} alt="" aria-hidden="true" style={{ objectPosition: m.pos }} />
                <span className="badge">{m.live ? <><span className="dot" />{server.online} playing</> : "Coming soon"}</span>
              </div>
              <div className="mode-body">
                <span className="tile"><img className="pixel" src={m.icon} alt="" width={22} height={22} /></span>
                <div><div className="title">{m.name}</div><div className="sub">{m.desc}</div></div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <section className="panel">
        <div className="section-head"><h3>News</h3><a href="#">All updates</a></div>
        {news.map((n) => (
          <div className="news" key={n.title}>
            <span className={"news-dot" + (n.isNew ? " new" : "")} />
            <div style={{ flex: 1 }}><div className="title">{n.title}</div><div className="sub">{n.sub}</div></div>
            <time>{n.date}</time>
          </div>
        ))}
      </section>
    </div>
  );
}
