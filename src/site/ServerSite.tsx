// A real server's own website at /s/<slug>, in the design's Cubiq template, branded by the owner (Owner → Branding).
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useOutletContext, useParams, Outlet } from "react-router-dom";
import { avatar } from "../lib/avatar";
import { api } from "../lib/api";
import StorePage from "../screens/StorePage";
import { BrandingEditor } from "../screens/OwnerBranding";
import { Blocks, defaultLayout, type Block } from "./blocks";
import SiteEditor from "./SiteEditor";
import { loginPath, useSession } from "../lib/session";

export type Site = {
  id: string; layout?: { blocks: Block[] } | null;
  name: string; slug: string; logo: string | null; accent: string; gameAddress: string | null; version: string | null; online: boolean; playersOnline: number; description: string;
  verified: boolean; safe: boolean; owner: string; banner: string; peak7d: number; tags: string[];
  brand: { tagline: string; discord: string; website: string; bedrockPort: number | null; footer: string; rounded: boolean; rules: { title: string; text: string }[]; punishments: { when: string; what: string }[] };
  staff: { name: string; role: string }[];
  items: { id: string; name: string; description: string; category: string; price: number; color: string }[];
  events: { id: string; name: string; startsAt: number; status: string; winner: string | null; teamSize: string; match: string }[];
  seasons: { id: string; name: string; mode: string; status: string; startsAt: number | null; endsAt: number | null; openEnded: boolean; rewards: string }[];
  leaderboards: Record<string, { name: string; value: number }[]>;
};
const useSite = () => useOutletContext<Site>();
/** The design's side-menu icons (CubiqSiteLayout). */
const ICON: Record<string, ReactNode> = {
  home: <><rect height="10" rx="2.5" width="8" x="3" y="3" /><rect height="6" rx="2.5" width="8" x="13" y="3" /><rect height="6" rx="2.5" width="8" x="3" y="15" /><rect height="10" rx="2.5" width="8" x="13" y="11" /></>,
  rules: <><path d="M4 5a2 2 0 0 1 2-2h5v17H6a2 2 0 0 0-2 2Z" /><path d="M20 5a2 2 0 0 0-2-2h-5v17h5a2 2 0 0 1 2 2Z" opacity=".55" /></>,
  store: <><path d="M2.5 3.5h2.2a1.5 1.5 0 0 1 1.5 1.2L6.5 6h13.2a1.2 1.2 0 0 1 1.2 1.5l-1.6 6.4A2.5 2.5 0 0 1 16.9 16H9.3a2.5 2.5 0 0 1-2.4-1.9L5 5.5H2.5Z" /><circle cx="9.5" cy="19.5" r="1.8" /><circle cx="17" cy="19.5" r="1.8" /></>,
  join: <path d="M8 5.5v13l10-6.5Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="3" />,
};
const COPY = <><path d="M9 3h9a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z" fillRule="evenodd" /><path d="M4 8v10a3 3 0 0 0 3 3h10" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.2" /></>;
const DISCORD = <path d="M19.27 5.33C17.94 4.71 16.5 4.26 15 4a.1.1 0 0 0-.07.03c-.18.33-.39.76-.53 1.09a16.1 16.1 0 0 0-4.8 0c-.14-.34-.35-.76-.54-1.09c-.01-.02-.04-.03-.07-.03c-1.5.26-2.930.71-4.27 1.33c-.01 0-.02.01-.03.02c-2.72 4.07-3.47 8.03-3.1 11.95c0 .02.01.04.03.05c1.8 1.32 3.53 2.12 5.24 2.65c.03.01.06 0 .07-.02c.4-.55.76-1.13 1.07-1.74c.02-.04 0-.08-.04-.09c-.57-.22-1.11-.48-1.64-.78c-.04-.02-.04-.08-.01-.11c.11-.08.22-.17.33-.25c.02-.02.05-.02.07-.01c3.44 1.57 7.15 1.57 10.55 0c.02-.01.05-.01.07.01c.11.09.22.17.33.26c.04.03.04.09-.01.11c-.52.31-1.07.56-1.640.78c-.04.01-.05.06-.04.09c.32.61.68 1.19 1.07 1.74c.03.01.06.02.09.01c1.72-.53 3.45-1.33 5.25-2.65c.02-.01.03-.03.03-.05c.44-4.53-.73-8.46-3.1-11.95c-.01-.01-.02-.02-.04-.02M8.52 14.91c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12c0 1.17-.84 2.12-1.89 2.12m6.97 0c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12c0 1.17-.83 2.12-1.89 2.12" />;
const card: CSSProperties = {padding: "20px", borderRadius: "6px", background: "#121214", border: "1px solid #2A2A2F", display: "flex", flexDirection: "column", gap: "16px"};
const cardTitle: CSSProperties = {margin: "0", fontSize: "12px", fontWeight: "600", letterSpacing: ".08em", textTransform: "uppercase", color: "#8E8E96"};
const kv = (k: ReactNode, v: ReactNode) => <div style={{display: "flex", justifyContent: "space-between", gap: "12px", fontSize: "14px"}}><span style={{color: "#8E8E96"}}>{k}</span><span>{v}</span></div>;
const greyBtn: CSSProperties = {height: "38px", padding: "0 16px", borderRadius: "4px", background: "#222226", color: "#EDEDEF", fontSize: "14px", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px"};
const ipOf = (site: Site) => site.gameAddress ?? `${site.slug}.playmn.app`;
function useCopy(text: string) {
  const [done, setDone] = useState(false);
  return [done, () => { navigator.clipboard?.writeText(text).catch(() => {}); setDone(true); setTimeout(() => setDone(false), 1200); }] as const;
}

/** The design's page header: title, search, Discord, your avatar. */
function SiteHeader({ title }: { title: string }) {
  const site = useSite();
  const { user } = useSession();
  const navigate = useNavigate();
  const me = avatar(user?.avatar);
  return (
    <header className="site-pad" style={{height: "64px", flex: "none", boxSizing: "border-box", padding: "0 28px", display: "flex", alignItems: "center", gap: "16px"}}>
      <h1 style={{margin: "0", fontSize: "18px", fontWeight: "600", whiteSpace: "nowrap"}}>{title}</h1>
      <form role="search" className="site-search" onSubmit={(e) => { e.preventDefault(); const q = new FormData(e.currentTarget).get("q"); if (q) navigate(`/search?q=${encodeURIComponent(String(q))}`); }} style={{marginLeft: "auto", width: "360px", maxWidth: "40%", height: "38px", padding: "0 12px", borderRadius: "4px", background: "#121214", color: "#8E8E96", fontSize: "14px", display: "flex", alignItems: "center", gap: "10px", boxSizing: "border-box"}}>
        <svg aria-hidden="true" fill="#8E8E96" height="16" style={{flex: "none"}} viewBox="0 0 24 24" width="16"><path d="M10.5 3a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15Zm0 3a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z" fillRule="evenodd" /><rect height="8" rx="1.5" transform="rotate(-45 16.5 18)" width="3" x="15" y="14" /></svg>
        <input name="q" aria-label="Search players" placeholder="Search players, pages…" style={{flex: "1", minWidth: "0", border: "0", outline: "0", background: "transparent", color: "#EDEDEF", fontSize: "14px", fontFamily: "inherit"}} />
      </form>
      {site.brand.discord && <a href={site.brand.discord} target="_blank" rel="noopener noreferrer" style={{height: "38px", padding: "0 14px", borderRadius: "4px", background: "#222226", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "flex", alignItems: "center", gap: "8px", flex: "none"}}><svg aria-hidden="true" fill="#EDEDEF" height="16" style={{flex: "none"}} viewBox="0 0 24 24" width="16">{DISCORD}</svg><span className="hide-phone">{"Discord"}</span></a>}
      {user ? <Link aria-label="My profile" style={{flex: "none", display: "flex"}} to={`/u/${user.name}`}><img alt="" height="34" src={me.src} style={{width: "34px", height: "34px", flex: "none", borderRadius: "4px", ...me.style}} width="34" /></Link>
        : <Link to={loginPath(`/s/${site.slug}`)} style={{...greyBtn, flex: "none"}}>{"Log in"}</Link>}
    </header>
  );
}
/** The design's content column under the header. */
const Body = ({ children }: { children: ReactNode }) => <div className="site-pad" style={{padding: "28px", display: "flex", flexDirection: "column", gap: "24px", maxWidth: "1180px", boxSizing: "border-box", width: "100%"}}>{children}</div>;

function Layout() {
  const { slug = "" } = useParams();
  const { pathname } = useLocation();
  const { user } = useSession();
  const [site, setSite] = useState<Site | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => { api<{ site: Site }>(`/site/${slug}`).then((x) => { setSite(x.site); document.title = x.site.name; }).catch(() => setMissing(true)); }, [slug]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const [copied, copy] = useCopy(site ? ipOf(site) : "");
  if (missing) return <div style={{minHeight: "100vh", background: "#0A0A0B", color: "#8E8E96", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Inter, system-ui, sans-serif", flexDirection: "column", gap: "12px"}}><div style={{fontSize: "22px", color: "#EDEDEF", fontWeight: "700"}}>{"This server's site isn't here"}</div><Link to="/" style={{color: "#4F5BEA"}}>{"Browse Playmn servers"}</Link></div>;
  if (!site) return <div style={{minHeight: "100vh", background: "#0A0A0B"}} aria-busy="true" />;
  const nav = (to: string, label: string, icon: string, end = false) => (
    <NavLink end={end} to={to} style={({ isActive }) => ({height: "38px", padding: "0 12px", borderRadius: "8px", display: "flex", alignItems: "center", gap: "12px", textDecoration: "none", fontSize: "14px", fontWeight: isActive ? "600" : "500", color: isActive ? "#EDEDEF" : "#8E8E96", background: isActive ? "#19191C" : "transparent"})}>
      <svg aria-hidden="true" fill="currentColor" height="17" style={{flex: "none"}} viewBox="0 0 24 24" width="17">{ICON[icon]}</svg>{label}
    </NavLink>);
  const owner = user && user.name.toLowerCase() === site.owner.toLowerCase();
  return (
    <div className="side-frame" style={{width: "100%", boxSizing: "border-box", minHeight: "100vh", display: "flex", background: "#0A0A0B", fontFamily: "Inter, system-ui, sans-serif", color: "#EDEDEF"}}>
      <style>{`body{margin:0;background:#0A0A0B} a{color:#60A5FA} a:hover{color:#93C5FD} button{font-family:inherit} .site-accent{background:${site.accent}!important} @media (max-width:720px){.site-search{display:none!important}.hide-phone{display:none}.site-grid{grid-template-columns:minmax(0,1fr)!important}.site-pad{padding-left:16px!important;padding-right:16px!important}}`}</style>
      <nav className="side-menu" aria-label="Main" style={{width: "232px", flex: "none", boxSizing: "border-box", margin: "12px 0 12px 12px", padding: "18px 12px", borderRadius: "14px", background: "#121214", boxShadow: "0 8px 24px rgba(0,0,0,.35)", display: "flex", flexDirection: "column", gap: "2px", position: "sticky", top: "12px", height: "calc(100vh - 24px)"}}>
        <Link style={{display: "flex", alignItems: "center", gap: "10px", padding: "0 8px 18px", textDecoration: "none", color: "#EDEDEF"}} to={`/s/${slug}`}>
          {site.logo ? <img alt={`${site.name} logo`} height="28" src={site.logo} style={{width: "28px", height: "28px", flex: "none", objectFit: "contain"}} width="28" /> : <span className="site-accent" style={{width: "28px", height: "28px", flex: "none", borderRadius: "7px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{site.name[0].toUpperCase()}</span>}
          <span style={{fontSize: "18px", fontWeight: "700", letterSpacing: "-0.02em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{site.name}</span>
        </Link>
        {nav(`/s/${slug}`, "Home", "home", true)}{nav(`/s/${slug}/rules`, "Rules", "rules")}{nav(`/s/${slug}/store`, "Store", "store")}{nav(`/s/${slug}/join`, "Help", "join")}
        <div style={{marginTop: "auto", padding: "12px", borderRadius: "10px", background: "#19191C", display: "flex", flexDirection: "column", gap: "8px"}}>
          <div style={{fontSize: "11px", fontWeight: "600", letterSpacing: ".08em", color: "#8E8E96"}}>{"SERVER IP"}</div>
          <div style={{display: "flex", alignItems: "center", gap: "8px"}}><span style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px", fontWeight: "500", flex: "1", minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{ipOf(site)}</span>
            <button type="button" aria-label={copied ? "Copied" : "Copy IP"} title={copied ? "Copied" : "Copy IP"} onClick={copy} style={{width: "32px", height: "32px", flex: "none", borderRadius: "8px", border: "0", background: "#222226", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: copied ? "#4ADE80" : "#EDEDEF"}}>{copied ? "✓" : <svg aria-hidden="true" fill="#EDEDEF" height="14" viewBox="0 0 24 24" width="14" style={{color: "#EDEDEF"}}>{COPY}</svg>}</button></div>
          <div style={{display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "#8E8E96"}}><span style={{width: "7px", height: "7px", borderRadius: "50%", background: site.online ? "#4ADE80" : "#55555C"}} />{site.online ? `${site.playersOnline} online` : "Offline"}</div>
        </div>
        {owner && <Link to={`/s/${slug}/admin`} style={{marginTop: "8px", height: "34px", padding: "0 12px", borderRadius: "8px", background: "#19191C", display: "flex", alignItems: "center", fontSize: "13px", color: "#EDEDEF", textDecoration: "none"}}>{"Admin panel"}</Link>}
      </nav>
      <div key={pathname} className="page-enter" style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column"}}>
        <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column"}}><Outlet context={site} /></main>
        <div style={{margin: "0 28px", padding: "18px 0 28px", borderTop: "1px solid #19191C", display: "flex", gap: "16px", flexWrap: "wrap", fontSize: "12px", color: "#8E8E96", maxWidth: "1124px"}}>
          <span style={{flex: "1"}}>{site.brand.footer || `© ${new Date().getFullYear()} ${site.name}`}</span>
          {site.brand.website && <a href={site.brand.website} target="_blank" rel="noopener noreferrer" style={{color: "#8E8E96"}}>{"Website"}</a>}
          <Link to={`/server/${slug}`} style={{color: "#8E8E96"}}>{"Powered by Playmn"}</Link>
        </div>
      </div>
    </div>
  );
}

function Home() {
  const site = useSite();
  return <><SiteHeader title="Home" /><div className="site-pad" style={{padding: "0 28px 28px", maxWidth: "1180px", boxSizing: "border-box", width: "100%"}}><Blocks blocks={site.layout?.blocks ?? defaultLayout(site)} site={site} /></div></>;
}

/** Design's banner strip used on Rules and Join. */
const Banner = ({ site, height, children, pos }: { site: Site; height: string; children: ReactNode; pos: string }) => (
  <section style={{position: "relative", overflow: "hidden", borderRadius: "8px", height, flex: "none"}}>
    <img alt="" aria-hidden="true" src={site.banner} style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: pos}} />
    <div aria-hidden="true" style={{position: "absolute", inset: "0", background: "linear-gradient(90deg, rgba(10,10,11,.9) 0%, rgba(10,10,11,.4) 60%, rgba(10,10,11,.1) 100%)"}} />
    {children}
  </section>);

function Rules() {
  const site = useSite();
  return (<>
    <SiteHeader title="Rules" />
    <Body>
      <Banner site={site} height="150px" pos="left 70%"><div style={{position: "relative", height: "100%", boxSizing: "border-box", padding: "28px", display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: "6px"}}><div style={{fontSize: "30px", fontWeight: "800", letterSpacing: "-0.02em"}}>{"Rules"}</div><div style={{fontSize: "14px", color: "#C9C9D1"}}>{site.brand.tagline || "Be kind. Play fair."}</div></div></Banner>
      <div className="site-grid" style={{display: "grid", gridTemplateColumns: site.brand.punishments.length ? "minmax(0,1fr) 320px" : "minmax(0,1fr)", gap: "24px", alignItems: "start"}}>
        <div style={{display: "flex", flexDirection: "column", gap: "0"}}>
          {site.brand.rules.length === 0 && <div style={{padding: "16px 0", borderTop: "1px solid #222226", fontSize: "14px", color: "#8E8E96"}}>{"No rules posted yet."}</div>}
          {site.brand.rules.map((x, i) => (
            <div key={i} style={{display: "flex", gap: "16px", padding: "16px 0", borderTop: "1px solid #222226"}}>
              <span style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "14px", color: "#8E8E96", width: "24px", flex: "none"}}>{String(i + 1).padStart(2, "0")}</span>
              <div><div style={{fontWeight: "500"}}>{x.title}</div>{x.text && <div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{x.text}</div>}</div>
            </div>))}
        </div>
        {site.brand.punishments.length > 0 && <section style={card}>
          <h3 style={cardTitle}>{"Punishments"}</h3>
          {site.brand.punishments.map((p, i) => <div key={i}>{kv(p.when, p.what)}</div>)}
          {site.brand.discord && <div><a href={site.brand.discord} target="_blank" rel="noopener noreferrer" style={greyBtn}>{"Appeal on Discord"}</a></div>}
        </section>}
      </div>
    </Body>
  </>);
}

function Join() {
  const site = useSite();
  const ip = ipOf(site);
  const [copied, copy] = useCopy(ip);
  const [ed, setEd] = useState<"java" | "bedrock">("java");
  const ver = site.version?.match(/\d+\.\d+(\.\d+)?/)?.[0];
  const steps: [string, ReactNode][] = ed === "java"
    ? [["Open Minecraft", `Any launcher.${ver ? ` ${ver}+.` : ""}`], ["Add server", "Multiplayer → Add Server."], ["Paste IP", "Paste it and join. Your Playmn name works here."]]
    : [["Open Minecraft", "Bedrock: phone, Windows or console."], ["Add server", "Play → Servers → Add Server."], ["Paste IP", `Address below${site.brand.bedrockPort ? `, port ${site.brand.bedrockPort}` : ""}.`]];
  const seg = (on: boolean): CSSProperties => ({height: "34px", padding: "0 14px", borderRadius: "4px", border: "0", fontSize: "13px", background: on ? "#222226" : "transparent", color: on ? "#EDEDEF" : "#8E8E96", cursor: "pointer"});
  return (<>
    <SiteHeader title="Help" />
    <Body>
      <div style={{display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap"}}><span style={{marginRight: "auto"}} />
        <button type="button" className="site-accent" onClick={copy} style={{height: "38px", padding: "0 16px", borderRadius: "4px", border: "0", color: "#FFFFFF", fontSize: "14px", fontWeight: "600", display: "inline-flex", alignItems: "center", gap: "8px", cursor: "pointer"}}><svg aria-hidden="true" fill="#FFFFFF" height="14" viewBox="0 0 24 24" width="14" style={{color: "#FFFFFF"}}>{COPY}</svg>{copied ? "Copied!" : "Copy IP"}</button></div>
      <Banner site={site} height="180px" pos="center 70%"><div style={{position: "relative", padding: "28px", display: "flex", flexDirection: "column", gap: "8px"}}><div style={{fontSize: "28px", fontWeight: "800", letterSpacing: "-0.02em"}}>{"Join"}</div><div style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "16px", wordBreak: "break-all"}}>{ip}</div></div></Banner>
      <div style={{display: "flex", gap: "4px", padding: "4px", borderRadius: "6px", background: "#121214", border: "1px solid #2A2A2F", alignSelf: "flex-start"}}>
        <button type="button" aria-pressed={ed === "java"} onClick={() => setEd("java")} style={seg(ed === "java")}>{"Java edition"}</button>
        <button type="button" aria-pressed={ed === "bedrock"} onClick={() => setEd("bedrock")} style={seg(ed === "bedrock")}>{"Bedrock edition"}</button>
      </div>
      <div className="site-grid" style={{display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "16px"}}>
        {steps.map(([t, x], i) => (
          <section key={t} style={card}>
            <div style={{display: "flex", alignItems: "center", gap: "12px"}}><span className={i === 0 ? "site-accent" : undefined} style={{width: "32px", height: "32px", borderRadius: "4px", background: "#222226", color: "#FFFFFF", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center"}}>{i + 1}</span><div style={{fontSize: "16px", fontWeight: "600"}}>{t}</div></div>
            <div style={{fontSize: "14px", color: "#8E8E96", lineHeight: "1.6"}}>{x}</div>
            {i === 2 && <div style={{display: "flex", alignItems: "center", gap: "8px", padding: "6px", borderRadius: "4px", background: "#0A0A0B"}}><span style={{paddingLeft: "8px", flex: "1", minWidth: "0", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "14px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{ip}</span><button type="button" className="site-accent" onClick={copy} style={{height: "38px", padding: "0 16px", borderRadius: "4px", border: "0", color: "#FFFFFF", fontSize: "14px", fontWeight: "600", cursor: "pointer", flex: "none"}}>{copied ? "Copied" : "Copy"}</button></div>}
          </section>))}
      </div>
      <div className="site-grid" style={{display: "grid", gridTemplateColumns: site.brand.bedrockPort ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)", gap: "16px"}}>
        {site.brand.bedrockPort && <section style={card}><h3 style={cardTitle}>{"Bedrock"}</h3>{kv("Address", ip)}{kv("Port", site.brand.bedrockPort)}<div style={{fontSize: "13px", color: "#8E8E96", lineHeight: "1.6"}}>{"Consoles: add it in the Servers tab."}</div></section>}
        <section style={card}><h3 style={cardTitle}>{"Problems"}</h3>
          {kv("“Outdated client”", ver ? `Update to ${ver}` : "Update Minecraft")}{kv("“Can’t connect”", "Check IP and version")}{kv("Still stuck", site.brand.discord ? "Ask on Discord" : "Playmn Support")}
          <div>{site.brand.discord ? <a href={site.brand.discord} target="_blank" rel="noopener noreferrer" style={greyBtn}>{"Ask on Discord"}</a> : <Link to="/support" style={greyBtn}>{"Open a ticket"}</Link>}</div>
        </section>
      </div>
      <section style={{...card, gap: "0"}}><h3 style={{...cardTitle, marginBottom: "4px"}}>{"First join"}</h3>
        {[["1 · Join the server", "any launcher"], ["2 · Link Playmn", "type /playmn link in game"], ["3 · Same name everywhere", "profile, stats and store"]].map(([a, b]) => <div key={a} style={{display: "flex", alignItems: "center", gap: "12px", padding: "12px 0", borderTop: "1px solid #222226", flexWrap: "wrap"}}><span style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "14px", color: "#EDEDEF"}}>{a}</span><span style={{marginLeft: "auto", fontSize: "13px", color: "#8E8E96"}}>{b}</span></div>)}
      </section>
    </Body>
  </>);
}

function Store() {
  return <><SiteHeader title="Store" /><div className="site-pad" style={{padding: "0 28px 28px", maxWidth: "1180px", boxSizing: "border-box", width: "100%"}}><StorePage /></div></>;
}

/** The server's own admin panel (/s/<slug>/admin), owner only. Same look as the design's Cubiq admin. */
function AdminLayout() {
  const { slug = "" } = useParams();
  const { user, loaded } = useSession();
  const [site, setSite] = useState<Site | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => { api<{ site: Site }>(`/site/${slug}`).then((x) => setSite(x.site)).catch(() => setMissing(true)); }, [slug]);
  if (loaded && !user) return <Navigate to={loginPath(`/s/${slug}/admin`)} replace />;
  if (missing) return <Navigate to="/owner" replace />;
  if (!site || !loaded) return <div style={{minHeight: "100vh", background: "#0A0A0B"}} aria-busy="true" />;
  if (user!.name.toLowerCase() !== site.owner.toLowerCase()) {
    return <div style={{minHeight: "100vh", background: "#0A0A0B", color: "#8E8E96", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "12px", fontFamily: "Inter, system-ui, sans-serif"}}><div style={{fontSize: "22px", color: "#EDEDEF", fontWeight: "700"}}>{`Only ${site.owner} can manage ${site.name}`}</div><Link to={`/s/${slug}`} style={{color: "#4F5BEA"}}>Back to site</Link></div>;
  }
  const item = (to: string, label: string, end = false) => {
    const style = (active: boolean): CSSProperties => ({height: "38px", padding: "0 12px", borderRadius: "8px", display: "flex", alignItems: "center", gap: "12px", textDecoration: "none", fontSize: "14px", fontWeight: active ? "600" : "500", color: active ? "#EDEDEF" : "#8E8E96", background: active ? "#19191C" : "transparent"});
    // Pages the owner dashboard already has open there (one place to manage them).
    return to.startsWith("/owner") ? <Link key={to} to={to} style={style(false)}>{label}<span style={{marginLeft: "auto", fontSize: "11px", color: "#55555C"}}>{"↗"}</span></Link>
      : <NavLink key={to} end={end} to={to} style={({ isActive }) => style(isActive)}>{label}</NavLink>;
  };
  return (
    <div className="side-frame" style={{width: "100%", boxSizing: "border-box", minHeight: "100vh", display: "flex", background: "#0A0A0B", fontFamily: "Inter, system-ui, sans-serif", color: "#EDEDEF"}}>
      <style>{"body{margin:0;background:#0A0A0B} button{font-family:inherit}"}</style>
      <nav className="side-menu" aria-label="Admin" style={{width: "232px", flex: "none", boxSizing: "border-box", margin: "12px 0 12px 12px", padding: "18px 12px", borderRadius: "14px", background: "#121214", boxShadow: "0 8px 24px rgba(0,0,0,.35)", display: "flex", flexDirection: "column", gap: "2px", position: "sticky", top: "12px", height: "calc(100vh - 24px)"}}>
        <Link to={`/s/${slug}/admin`} style={{display: "flex", alignItems: "center", gap: "10px", padding: "0 8px 18px", textDecoration: "none", color: "#EDEDEF"}}>
          {site.logo ? <img alt="" height="28" src={site.logo} style={{width: "28px", height: "28px", objectFit: "contain"}} width="28" /> : <span style={{width: "28px", height: "28px", borderRadius: "7px", background: site.accent, fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{site.name[0].toUpperCase()}</span>}
          <span><div style={{fontSize: "16px", fontWeight: "700"}}>{site.name}</div><div style={{fontSize: "10px", color: "#8E8E96", letterSpacing: ".08em"}}>{"ADMIN PANEL"}</div></span>
        </Link>
        {item(`/s/${slug}/admin`, "Dashboard", true)}
        {item("/owner/store", "Store")}{item("/owner/billing", "Payments")}{item("/owner/team", "Staff")}
        {item(`/s/${slug}/admin/editor`, "Site editor")}
        {item(`/s/${slug}/admin/branding`, "Branding")}
        {item("/owner/network", "Settings")}
        <Link to={`/s/${slug}`} style={{marginTop: "auto", height: "38px", padding: "0 12px", borderRadius: "8px", display: "flex", alignItems: "center", fontSize: "14px", color: "#8E8E96", textDecoration: "none"}}>{"← Back to site"}</Link>
      </nav>
      <div className="page-enter" style={{flex: "1", minWidth: "0", padding: "12px clamp(12px, 3vw, 24px) 40px", display: "flex"}}><Outlet context={site} /></div>
    </div>
  );
}

function AdminDashboard() {
  const site = useSite();
  const card: CSSProperties = {padding: "20px", borderRadius: "16px", background: "#121214", display: "flex", flexDirection: "column", gap: "6px", color: "#EDEDEF", textDecoration: "none"};
  return (
    <main style={{flex: "1", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Dashboard"}</div>
      <div className="server-stats" style={{display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px"}}>
        {([["Players online", site.online ? String(site.playersOnline) : "Offline"], ["Peak this week", String(site.peak7d)], ["Items on sale", String(site.items.length)], ["Staff", String(site.staff.length)]] as const).map(([k, v]) => (
          <div key={k} style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{k}</span><div style={{marginTop: "10px", fontSize: "28px", fontWeight: "700"}}>{v}</div></div>))}
      </div>
      <div className="card-grid" style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "14px"}}>
        {([[`/s/${site.slug}/admin/editor`, "Site editor", "Build your home page from blocks"], [`/s/${site.slug}/admin/branding`, "Branding", "Logo, colours, banner, links and rules for this site"], ["/owner/store", "Store", "Items, orders and sales"], ["/owner/team", "Staff", "Who helps run the server"], ["/owner/events", "Events", "Cups and brackets"], ["/owner/stats", "Stats", "Players online, leaderboards, achievements"], [`/s/${site.slug}`, "View site", "See it as players do"]] as const).map(([to, t, x]) => (
          <Link key={t} to={to} style={card}><span style={{fontSize: "16px", fontWeight: "600"}}>{t}</span><span style={{fontSize: "13px", color: "#8E8E96"}}>{x}</span></Link>))}
      </div>
    </main>
  );
}

function AdminBranding() {
  const site = useSite();
  return <div style={{flex: "1", minWidth: "0"}}><BrandingEditor serverId={site.id} serverName={site.name} /></div>;
}

export default function ServerSite() {
  return (
    <Routes>
      <Route path="admin/editor" element={<SiteEditor />} />
      <Route path="admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="branding" element={<AdminBranding />} />
        <Route path="*" element={<AdminDashboard />} />
      </Route>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="store" element={<Store />} />
        <Route path="rules" element={<Rules />} />
        <Route path="join" element={<Join />} />
        <Route path="*" element={<Home />} />
      </Route>
    </Routes>
  );
}
