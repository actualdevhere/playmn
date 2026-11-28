// Site editor blocks: what each block renders on a server's home page and which settings it has.
import { useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Leaderboard } from "../components/leaderboards";
import { LiveChat } from "../components/live-chat";
import { eventWhen } from "../data/events";
import type { Site } from "./ServerSite";

export type Block = { id: string; type: string; hidden?: "desktop" | "phone"; props: Record<string, unknown> };
export type Field = { key: string; label: string; kind: "text" | "textarea" | "number" | "toggle" | "choice" | "pairs" | "image"; choices?: string[]; pair?: [string, string] };
type Meta = { label: string; hint: string; fields: Field[]; defaults: (site: Site) => Record<string, unknown> };

const mnt = (n: number) => `₮${n.toLocaleString("en-US")}`;
const str = (v: unknown, d = "") => (typeof v === "string" ? v : d);
const num = (v: unknown, d: number) => (typeof v === "number" ? v : d);
const pairs = (v: unknown) => (Array.isArray(v) ? (v as Record<string, string>[]) : []);
const rad = (site: Site, px: number) => (site.brand.rounded ? `${px}px` : `${Math.min(4, px)}px`);
const box = (site: Site): CSSProperties => ({padding: "20px", borderRadius: rad(site, 16), background: "#121214"});
const h2: CSSProperties = {fontSize: "18px", fontWeight: "700", marginBottom: "12px"};

export const BLOCKS: Record<string, Meta> = {
  hero: { label: "Hero", hint: "Big banner with your name and IP", defaults: (s) => ({ title: s.name, text: s.brand.tagline, background: s.banner, darken: 60, height: "L", copyIp: true, discord: !!s.brand.discord }),
    fields: [{ key: "title", label: "Title", kind: "text" }, { key: "text", label: "Text", kind: "text" }, { key: "background", label: "Background", kind: "image" }, { key: "darken", label: "Darken (%)", kind: "number" },
      { key: "height", label: "Height", kind: "choice", choices: ["S", "M", "L", "Full"] }, { key: "copyIp", label: "Copy IP button", kind: "toggle" }, { key: "discord", label: "Discord button", kind: "toggle" }] },
  modes: { label: "Modes", hint: "Your game modes, from Admin → Modes", defaults: () => ({ title: "" }), fields: [{ key: "title", label: "Title (optional)", kind: "text" }] },
  stats: { label: "Stats", hint: "Players online, peak, version, staff", defaults: () => ({}), fields: [] },
  features: { label: "Features", hint: "Up to 6 short selling points", defaults: () => ({ title: "The server", items: [{ title: "No pay-to-win", text: "Ranks are cosmetic." }, { title: "Active staff", text: "Help when you need it." }, { title: "No lag", text: "Stable 20 TPS." }] }),
    fields: [{ key: "title", label: "Title", kind: "text" }, { key: "items", label: "Features", kind: "pairs", pair: ["title", "text"] }] },
  news: { label: "News", hint: "Updates for your players", defaults: () => ({ title: "News", items: [{ title: "Welcome to the new site", text: "Built with Playmn." }] }),
    fields: [{ key: "title", label: "Title", kind: "text" }, { key: "items", label: "Posts", kind: "pairs", pair: ["title", "text"] }] },
  text: { label: "Text", hint: "A heading and a paragraph", defaults: (s) => ({ title: `About ${s.name}`, body: s.description }),
    fields: [{ key: "title", label: "Title", kind: "text" }, { key: "body", label: "Text", kind: "textarea" }] },
  store: { label: "Store", hint: "Your top store items", defaults: () => ({ title: "Store", count: 6 }), fields: [{ key: "title", label: "Title", kind: "text" }, { key: "count", label: "How many", kind: "number" }] },
  leaderboards: { label: "Leaderboards", hint: "Top players from the plugin", defaults: () => ({ title: "Leaderboards" }), fields: [{ key: "title", label: "Title", kind: "text" }] },
  events: { label: "Events", hint: "Cups and seasons", defaults: () => ({ title: "Events & seasons" }), fields: [{ key: "title", label: "Title", kind: "text" }] },
  staff: { label: "Staff", hint: "Your team", defaults: () => ({ title: "Staff" }), fields: [{ key: "title", label: "Title", kind: "text" }] },
  discord: { label: "Discord", hint: "Invite to your Discord", defaults: (s) => ({ title: "Join our Discord", text: `Chat with the ${s.name} community, get news first.`, button: "Join Discord" }),
    fields: [{ key: "title", label: "Title", kind: "text" }, { key: "text", label: "Text", kind: "text" }, { key: "button", label: "Button", kind: "text" }] },
  faq: { label: "FAQ", hint: "Questions and answers", defaults: () => ({ title: "FAQ", items: [{ q: "Is it free?", a: "Yes." }, { q: "Version?", a: "1.21+" }] }),
    fields: [{ key: "title", label: "Title", kind: "text" }, { key: "items", label: "Questions", kind: "pairs", pair: ["q", "a"] }] },
  chat: { label: "Live chat", hint: "In-game chat, live", defaults: () => ({}), fields: [] },
};

/** Used until the owner publishes their own layout. */
export function defaultLayout(site: Site): Block[] {
  const mk = (type: string): Block => ({ id: type, type, props: BLOCKS[type].defaults(site) });
  return [...(site.modes?.length ? ["hero", "modes"] : ["hero"]), "stats", "text", "store", "events", "leaderboards", "staff", "chat"].map(mk);
}

function CopyIp({ ip, site }: { ip: string; site: Site }) {
  const [done, setDone] = useState(false);
  return <button type="button" onClick={() => { navigator.clipboard?.writeText(ip).catch(() => {}); setDone(true); setTimeout(() => setDone(false), 1200); }}
    style={{height: "44px", padding: "0 18px", borderRadius: rad(site, 10), background: site.accent, color: "#FFF", fontSize: "14px", fontWeight: "600", border: "0", cursor: "pointer"}}>{done ? "Copied!" : "Copy IP"}</button>;
}

export function renderBlock(b: Block, site: Site): ReactNode {
  const p = b.props;
  const ip = site.gameAddress ?? `${site.slug}.playmn.app`;
  switch (b.type) {
    case "hero": {
      const h = { S: "220px", M: "300px", L: "380px", Full: "calc(100vh - 48px)" }[str(p.height, "L")] ?? "380px";
      const dark = Math.max(0, Math.min(95, num(p.darken, 60))) / 100;
      return (
        <section style={{position: "relative", minHeight: h, borderRadius: rad(site, 20), overflow: "hidden", display: "flex", alignItems: "flex-end", padding: "32px"}}>
          <img src={str(p.background) || site.banner} alt="" aria-hidden="true" style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover"}} />
          <div style={{position: "absolute", inset: "0", background: `linear-gradient(0deg, rgba(10,10,11,${Math.min(1, dark + 0.3)}), rgba(10,10,11,${dark * 0.4}) 70%)`}} />
          <div style={{position: "relative", flex: "1", display: "flex", alignItems: "flex-end", gap: "20px", flexWrap: "wrap"}}>
            <div style={{flex: "1", minWidth: "220px"}}>
              <div style={{display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: site.online ? "#4ADE80" : "#8E8E96"}}><span style={{width: "8px", height: "8px", borderRadius: "50%", background: site.online ? "#4ADE80" : "#8E8E96"}} />{site.online ? `Online · ${site.playersOnline} playing` : "Offline right now"}</div>
              <h1 style={{margin: "8px 0 0", fontSize: "clamp(30px, 8vw, 56px)", fontWeight: "900", letterSpacing: "-0.03em", lineHeight: "1", textTransform: "uppercase", overflowWrap: "anywhere"}}>{str(p.title, site.name)}</h1>
              {str(p.text) && <div style={{marginTop: "10px", fontSize: "16px", color: "#C9C9D1"}}>{str(p.text)}</div>}
            </div>
            <div style={{display: "flex", alignItems: "center", gap: "10px", padding: "8px 8px 8px 16px", borderRadius: rad(site, 14), background: "rgba(10,10,11,.75)", backdropFilter: "blur(8px)"}}>
              <span><div style={{fontSize: "11px", color: "#8E8E96"}}>{"SERVER IP"}</div><div style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "15px"}}>{ip}</div></span>
              {p.copyIp !== false && <CopyIp ip={ip} site={site} />}
              {p.discord === true && site.brand.discord && <a href={site.brand.discord} target="_blank" rel="noopener noreferrer" style={{height: "44px", padding: "0 16px", borderRadius: rad(site, 10), background: "#5865F2", color: "#FFF", fontSize: "14px", fontWeight: "600", display: "inline-flex", alignItems: "center", textDecoration: "none"}}>{"Discord"}</a>}
            </div>
          </div>
        </section>);
    }
    case "stats":
      return (
        <div className="server-stats" style={{display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px"}}>
          {([["Players online", site.online ? String(site.playersOnline) : "0", site.online ? "right now" : "offline"], ["Peak this week", String(site.peak7d), "players"], ["Version", site.version?.match(/\d+\.\d+(\.\d+)?/)?.[0] ?? "Java", site.brand.bedrockPort ? `Bedrock port ${site.brand.bedrockPort}` : "Java edition"], ["Staff", String(site.staff.length), "on the team"]] as const).map(([k, v, sub]) => (
            <div key={k} style={{padding: "18px 0 0", borderTop: "1px solid #19191C"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{k}</span><div style={{marginTop: "8px", fontSize: "26px", fontWeight: "700"}}>{v}</div><div style={{marginTop: "4px", fontSize: "12px", color: "#8E8E96"}}>{sub}</div></div>))}
        </div>);
    case "features":
      return (
        <section><div style={h2}>{str(p.title)}</div>
          <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "12px"}}>{pairs(p.items).map((x, i) => (
            <div key={i} style={{...box(site), boxShadow: `inset 3px 0 0 ${site.accent}`}}><div style={{fontSize: "15px", fontWeight: "600"}}>{x.title}</div><div style={{marginTop: "4px", fontSize: "13px", color: "#8E8E96"}}>{x.text}</div></div>))}</div>
        </section>);
    case "news":
      return (
        <section style={box(site)}><div style={h2}>{str(p.title, "News")}</div>
          {pairs(p.items).map((x, i) => <div key={i} style={{padding: "12px 0", borderTop: "1px solid #19191C"}}><div style={{fontSize: "15px", fontWeight: "600"}}>{x.title}</div><div style={{marginTop: "4px", fontSize: "14px", color: "#C9C9D1", whiteSpace: "pre-wrap"}}>{x.text}</div></div>)}
        </section>);
    case "text":
      return <section style={box(site)}><div style={h2}>{str(p.title)}</div><div style={{fontSize: "14px", lineHeight: "1.6", color: "#C9C9D1", whiteSpace: "pre-wrap"}}>{str(p.body) || `${site.name} is on Playmn. Jump in with the IP above.`}</div></section>;
    case "store":
      if (!site.items.length) return null;
      return (
        <section>
          <div style={{display: "flex", alignItems: "baseline", marginBottom: "12px"}}><span style={{...h2, flex: "1", marginBottom: "0"}}>{str(p.title, "Store")}</span><Link to={`/s/${site.slug}/store`} style={{fontSize: "13px"}}>{"See all"}</Link></div>
          <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "12px"}}>{site.items.slice(0, Math.max(1, Math.min(6, num(p.count, 6)))).map((i) => (
            <Link key={i.id} to={`/s/${site.slug}/store`} style={{padding: "16px", borderRadius: rad(site, 14), background: `linear-gradient(160deg, ${i.color}26, #121214 60%)`, boxShadow: "inset 0 0 0 1px #222226", color: "#EDEDEF", textDecoration: "none", display: "flex", flexDirection: "column", gap: "6px"}}>
              <span style={{fontSize: "12px", color: "#8E8E96"}}>{i.category}</span><span style={{fontSize: "18px", fontWeight: "800", color: i.color}}>{i.name}</span><span style={{fontSize: "16px", fontWeight: "700"}}>{mnt(i.price)}</span>
            </Link>))}</div>
        </section>);
    case "leaderboards": {
      const boards = Object.entries(site.leaderboards);
      if (!boards.length) return null;
      return <section><div style={h2}>{str(p.title, "Leaderboards")}</div><div style={{display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "12px"}}>{boards.map(([k, rows]) => <div key={k} style={box(site)}><Leaderboard board={k} rows={rows} /></div>)}</div></section>;
    }
    case "modes": {
      // The design's mode cards (Main board): picture, live dot or "Coming soon", icon, name and a short line.
      const modes = site.modes ?? [];
      if (!modes.length) return null;
      return (
        <section style={{display: "flex", flexDirection: "column", gap: "12px"}}>
          {str(p.title) && <div style={{...h2, marginBottom: "0"}}>{str(p.title)}</div>}
          <div className="site-grid" style={{display: "grid", gridTemplateColumns: `repeat(${Math.min(3, modes.length)}, minmax(0, 1fr))`, gap: "16px"}}>
            {modes.map((m) => (
              <Link key={m.id} to={`/s/${site.slug}/join`} style={{borderRadius: rad(site, 10), background: "#121214", overflow: "hidden", textDecoration: "none", color: "#EDEDEF", display: "flex", flexDirection: "column"}}>
                <div style={{position: "relative", height: "110px"}}><img alt="" aria-hidden="true" src={m.image} style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 65%"}} />
                  <span style={{position: "absolute", top: "10px", right: "10px", height: "24px", padding: "0 8px", borderRadius: "4px", background: "rgba(10,10,11,.85)", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px"}}>{m.live && <span style={{width: "7px", height: "7px", borderRadius: "50%", background: site.online ? "#4ADE80" : "#8E8E96"}} />}{m.live ? (site.online ? "Open" : "Offline") : "Coming soon"}</span></div>
                <div style={{padding: "14px", display: "flex", alignItems: "center", gap: "12px", minWidth: "0"}}>
                  <span style={{width: "36px", height: "36px", flex: "none", borderRadius: "8px", background: "#222226", display: "flex", alignItems: "center", justifyContent: "center"}}><img alt="" aria-hidden="true" height="22" src={m.icon} style={{width: "22px", height: "22px", flex: "none", imageRendering: "pixelated"}} width="22" /></span>
                  <div style={{minWidth: "0"}}><div style={{fontWeight: "500"}}>{m.name}{m.version && <span style={{marginLeft: "6px", fontSize: "12px", color: "#8E8E96", fontWeight: "400"}}>{m.version}</span>}</div>{m.text && <div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{m.text}</div>}</div>
                </div>
              </Link>))}
          </div>
        </section>);
    }
    case "events":
      if (!site.events.length && !site.seasons.length) return null;
      return (
        <section style={box(site)}><div style={h2}>{str(p.title, "Events & seasons")}</div>
          {site.events.map((e) => <Link key={e.id} to="/events" style={{display: "flex", gap: "12px", padding: "12px 0", borderTop: "1px solid #19191C", color: "#EDEDEF", textDecoration: "none", fontSize: "14px"}}><span style={{flex: "1"}}>{`🏆 ${e.name}`}<div style={{fontSize: "12px", color: "#8E8E96"}}>{`${e.teamSize} · ${e.match}`}</div></span><span style={{fontSize: "13px", color: e.winner ? "#F59E0B" : site.accent}}>{e.winner ? `Won by ${e.winner}` : eventWhen(e.startsAt)}</span></Link>)}
          {site.seasons.map((x) => <Link key={x.id} to="/season" style={{display: "flex", gap: "12px", padding: "12px 0", borderTop: "1px solid #19191C", color: "#EDEDEF", textDecoration: "none", fontSize: "14px"}}><span style={{flex: "1"}}>{`📅 ${x.name}`}<div style={{fontSize: "12px", color: "#8E8E96"}}>{[x.mode, x.rewards].filter(Boolean).join(" · ")}</div></span><span style={{fontSize: "13px", color: x.status === "Live" ? "#4ADE80" : "#8E8E96"}}>{x.status}</span></Link>)}
        </section>);
    case "staff":
      return (
        <section style={box(site)}><div style={h2}>{str(p.title, "Staff")}</div>
          <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "4px 16px"}}>{site.staff.map((m) => <Link key={m.name} to={`/u/${m.name}`} style={{display: "flex", alignItems: "center", gap: "10px", padding: "8px 0", color: "#EDEDEF", textDecoration: "none", fontSize: "14px"}}><img src={`https://mc-heads.net/avatar/${encodeURIComponent(m.name)}/28`} alt="" width="28" height="28" style={{borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{m.name}</span><span style={{fontSize: "12px", color: m.role === "Owner" ? site.accent : "#8E8E96"}}>{m.role}</span></Link>)}</div>
        </section>);
    case "discord":
      if (!site.brand.discord) return null;
      return (
        <section style={{...box(site), background: "linear-gradient(135deg, #5865F233, #121214 60%)", display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap"}}>
          <div style={{flex: "1", minWidth: "200px"}}><div style={{fontSize: "18px", fontWeight: "700"}}>{str(p.title, "Join our Discord")}</div><div style={{marginTop: "4px", fontSize: "14px", color: "#C9C9D1"}}>{str(p.text)}</div></div>
          <a href={site.brand.discord} target="_blank" rel="noopener noreferrer" style={{height: "44px", padding: "0 18px", borderRadius: rad(site, 10), background: "#5865F2", color: "#FFF", fontSize: "14px", fontWeight: "600", display: "inline-flex", alignItems: "center", textDecoration: "none"}}>{str(p.button, "Join Discord")}</a>
        </section>);
    case "faq":
      return (
        <section style={box(site)}><div style={h2}>{str(p.title, "FAQ")}</div>
          {pairs(p.items).map((x, i) => <details key={i} style={{padding: "12px 0", borderTop: "1px solid #19191C"}}><summary style={{cursor: "pointer", fontSize: "15px", fontWeight: "600"}}>{x.q}</summary><div style={{marginTop: "6px", fontSize: "14px", color: "#C9C9D1"}}>{x.a}</div></details>)}
        </section>);
    case "chat":
      return <LiveChat slug={site.slug} />;
    default:
      return null;
  }
}

/** Renders a page of blocks; hidden-on-phone/desktop blocks get a class the stylesheet hides at that width. */
export function Blocks({ blocks, site }: { blocks: Block[]; site: Site }) {
  return <div style={{display: "flex", flexDirection: "column", gap: "24px"}}>{blocks.map((b) => <div key={b.id} className={b.hidden ? `hide-${b.hidden}` : undefined}>{renderBlock(b, site)}</div>)}</div>;
}
