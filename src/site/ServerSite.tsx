// A real server's own website at /s/<slug>, in the design's Cubiq template, branded by the owner (Owner → Branding).
import { Suspense, useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useOutletContext, useParams, Outlet } from "react-router-dom";
import { avatar } from "../lib/avatar";
import { ADMIN_ICONS } from "./admin-icons";
import { setServerScope } from "../data/owner";
import { SERVER_PAGES, rememberAdminSlug, serverPage } from "./server-pages";
import { api } from "../lib/api";
import StorePage from "../screens/StorePage";
import { BrandingEditor, readImage } from "../screens/OwnerBranding";
import { Forum } from "../components/forum";
import { CATEGORY_LABEL, type ApiPost } from "../data/posts";
import { Blocks, defaultLayout, renderBlock, type Block } from "./blocks";
import SiteEditor from "./SiteEditor";
import { loginPath, useSession } from "../lib/session";
import { PhoneMenu } from "../components/phone-menu";

export type Site = {
  id: string; layout?: { blocks: Block[] } | null;
  modes?: { id: string; name: string; text: string; version: string; join: string; icon: string; image: string; live: boolean; onSite: boolean }[];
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
  forum: <path d="M5 4h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 4v-4H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" />,
  rules: <><path d="M4 5a2 2 0 0 1 2-2h5v17H6a2 2 0 0 0-2 2Z" /><path d="M20 5a2 2 0 0 0-2-2h-5v17h5a2 2 0 0 1 2 2Z" opacity=".55" /></>,
  store: <><path d="M2.5 3.5h2.2a1.5 1.5 0 0 1 1.5 1.2L6.5 6h13.2a1.2 1.2 0 0 1 1.2 1.5l-1.6 6.4A2.5 2.5 0 0 1 16.9 16H9.3a2.5 2.5 0 0 1-2.4-1.9L5 5.5H2.5Z" /><circle cx="9.5" cy="19.5" r="1.8" /><circle cx="17" cy="19.5" r="1.8" /></>,
  join: <path d="M8 5.5v13l10-6.5Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="3" />,
};
const COPY = <><path d="M9 3h9a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z" fillRule="evenodd" /><path d="M4 8v10a3 3 0 0 0 3 3h10" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.2" /></>;
const DISCORD = <path d="M19.27 5.33C17.94 4.71 16.5 4.26 15 4a.1.1 0 0 0-.07.03c-.18.33-.39.76-.53 1.09a16.1 16.1 0 0 0-4.8 0c-.14-.34-.35-.76-.54-1.09c-.01-.02-.04-.03-.07-.03c-1.5.26-2.930.71-4.27 1.33c-.01 0-.02.01-.03.02c-2.72 4.07-3.47 8.03-3.1 11.95c0 .02.01.04.03.05c1.8 1.32 3.53 2.12 5.24 2.65c.03.01.06 0 .07-.02c.4-.55.76-1.13 1.07-1.74c.02-.04 0-.08-.04-.09c-.57-.22-1.11-.48-1.64-.78c-.04-.02-.04-.08-.01-.11c.11-.08.22-.17.33-.25c.02-.02.05-.02.07-.01c3.44 1.57 7.15 1.57 10.55 0c.02-.01.05-.01.07.01c.11.09.22.17.33.26c.04.03.04.09-.01.11c-.52.31-1.07.56-1.640.78c-.04.01-.05.06-.04.09c.32.61.68 1.19 1.07 1.74c.03.01.06.02.09.01c1.72-.53 3.45-1.33 5.25-2.65c.02-.01.03-.03.03-.05c.44-4.53-.73-8.46-3.1-11.95c-.01-.01-.02-.02-.04-.02M8.52 14.91c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12c0 1.17-.84 2.12-1.89 2.12m6.97 0c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12c0 1.17-.83 2.12-1.89 2.12" />;
const card: CSSProperties = {padding: "20px", borderRadius: "6px", background: "#121214", border: "0", display: "flex", flexDirection: "column", gap: "16px"};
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
  // The server's logo is the tab icon on its site; Playmn's comes back when you leave.
  useEffect(() => {
    if (!site?.logo) return;
    const link = document.querySelector<HTMLLinkElement>("link[rel~='icon']") ?? Object.assign(document.head.appendChild(document.createElement("link")), { rel: "icon" });
    const before = link.href; link.href = site.logo;
    return () => { link.href = before; };
  }, [site?.logo]);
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
      <nav className="side-menu" aria-label="Main" style={{width: "232px", flex: "none", boxSizing: "border-box", margin: "12px 0 12px 12px", padding: "18px 12px", borderRadius: "14px", background: "#121214", boxShadow: "0 8px 24px rgba(0,0,0,.35)", display: "flex", flexDirection: "column", gap: "2px", position: "sticky", top: "12px", height: "calc(100vh - 24px)"}}><PhoneMenu />
        <Link style={{display: "flex", alignItems: "center", gap: "10px", padding: "0 8px 18px", textDecoration: "none", color: "#EDEDEF"}} to={`/s/${slug}`}>
          {site.logo ? <img alt={`${site.name} logo`} height="28" src={site.logo} style={{width: "28px", height: "28px", flex: "none", objectFit: "contain"}} width="28" /> : <span className="site-accent" style={{width: "28px", height: "28px", flex: "none", borderRadius: "7px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{site.name[0].toUpperCase()}</span>}
          <span style={{fontSize: "18px", fontWeight: "700", letterSpacing: "-0.02em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{site.name}</span>
        </Link>
        {nav(`/s/${slug}`, "Home", "home", true)}{nav(`/s/${slug}/forum`, "Forum", "forum")}{nav(`/s/${slug}/rules`, "Rules", "rules")}{nav(`/s/${slug}/store`, "Store", "store")}{nav(`/s/${slug}/join`, "Help", "join")}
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
          {site.brand.rules.length === 0 && <div style={{padding: "16px 0", borderTop: "1px solid #1C1C1F", fontSize: "14px", color: "#8E8E96"}}>{"No rules posted yet."}</div>}
          {site.brand.rules.map((x, i) => (
            <div key={i} style={{display: "flex", gap: "16px", padding: "16px 0", borderTop: "1px solid #1C1C1F"}}>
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
      <div style={{display: "flex", gap: "4px", padding: "4px", borderRadius: "6px", background: "#121214", alignSelf: "flex-start"}}>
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
        {[["1 · Join the server", "any launcher"], ["2 · Link Playmn", "type /playmn link in game"], ["3 · Same name everywhere", "profile, stats and store"]].map(([a, b]) => <div key={a} style={{display: "flex", alignItems: "center", gap: "12px", padding: "12px 0", borderTop: "1px solid #1C1C1F", flexWrap: "wrap"}}><span style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "14px", color: "#EDEDEF"}}>{a}</span><span style={{marginLeft: "auto", fontSize: "13px", color: "#8E8E96"}}>{b}</span></div>)}
      </section>
    </Body>
  </>);
}

type ForumInfo = { categories: Record<string, string>; staff: boolean; top: { name: string; score: number; avatar: string | null }[] };
/** The design's server Forum board: this server's posts on the Playmn forum (same posts, same replies). */
function ForumPage() {
  const site = useSite();
  const [info, setInfo] = useState<ForumInfo | null>(null);
  useEffect(() => { api<ForumInfo>(`/site/${site.slug}/forum`).then(setInfo).catch(() => setInfo({ categories: {}, staff: false, top: [] })); }, [site.slug]);
  const box: CSSProperties = {padding: "18px 0 0", borderTop: "1px solid #19191C"};
  const row: CSSProperties = {height: "46px", display: "flex", alignItems: "center", gap: "10px", borderTop: "1px solid #19191C", color: "#EDEDEF", textDecoration: "none"};
  const head = (name: string, px: number) => <img alt="" height={px} src={`https://mc-heads.net/avatar/${encodeURIComponent(name)}/${px}`} onError={(e) => { e.currentTarget.src = "/blob/b10fc9c45160663da0fe5cef7fd93fa4.png"; }} style={{width: `${px}px`, height: `${px}px`, flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} width={px} />;
  const side = <>
    {site.staff.length > 0 && <div style={box}><div style={{fontSize: "15px", fontWeight: "600", marginBottom: "8px"}}>{"Staff"}</div>
      {site.staff.slice(0, 6).map((m) => <Link key={m.name} to={`/u/${m.name}`} style={row}>{head(m.name, 28)}<span style={{flex: "1", fontSize: "14px"}}>{m.name}</span><span style={{height: "24px", padding: "0 10px", borderRadius: "12px", background: m.role === "Owner" ? "#4F5BEA22" : "#222226", color: m.role === "Owner" ? "#8B93FF" : "#8E8E96", fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"}}>{m.role}</span></Link>)}</div>}
    {info && info.top.length > 0 && <div style={box}><div style={{fontSize: "15px", fontWeight: "600", marginBottom: "8px"}}>{"Top this week"}</div>
      {info.top.map((t, i) => <Link key={t.name} to={`/u/${t.name}`} style={row}><span style={{width: "16px", fontWeight: "800", color: "#8E8E96"}}>{i + 1}</span><img alt="" height="26" src={avatar(t.avatar).src} style={{width: "26px", height: "26px", flex: "none", borderRadius: "4px", ...avatar(t.avatar).style}} width="26" /><span style={{flex: "1", fontSize: "14px"}}>{t.name}</span><span style={{display: "flex", alignItems: "center", gap: "4px", fontSize: "13px", color: "#8E8E96"}}><img alt="" aria-hidden="true" height="14" src="/blob/18abe6a5f97f1a13a3b879dd38224ed7.png" style={{width: "14px", height: "14px", flex: "none", imageRendering: "pixelated"}} width="14" />{t.score}</span></Link>)}</div>}
    {site.brand.rules.length > 0 && <div style={{padding: "16px 0 0", borderTop: "1px solid #19191C"}}><div style={{display: "flex", alignItems: "center", gap: "10px"}}><span style={{flex: "1", fontSize: "14px"}}>{"Read the forum rules before posting."}</span><Link style={{fontSize: "13px"}} to={`/s/${site.slug}/rules`}>{"Rules"}</Link></div></div>}
  </>;
  return (<>
    <SiteHeader title="Forum" />
    <Body>
      <div style={{display: "flex", alignItems: "center", gap: "10px", padding: "12px 16px", borderRadius: "14px", background: "#121214", fontSize: "13px", color: "#8E8E96", flexWrap: "wrap"}}>
        <img alt="" aria-hidden="true" src="/blob/b48857407954758bc1a3066f17ebbb92.png" style={{height: "13px", width: "auto", flex: "none"}} />
        <span style={{flex: "1", minWidth: "200px"}}>{`Posts here also show in the ${site.name} section on playmn.app. Same account, same replies.`}</span>
        <Link style={{fontSize: "13px"}} to="/feed">{"Open network feed"}</Link>
      </div>
      {info && <Forum server={{ name: site.name, slug: site.slug, logo: site.logo, accent: site.accent }} cats={info.categories} staff={info.staff} side={side} />}
    </Body>
  </>);
}

function Store() {
  return <><SiteHeader title="Store" /><div className="site-pad" style={{padding: "0 28px 28px", maxWidth: "1180px", boxSizing: "border-box", width: "100%"}}><StorePage /></div></>;
}

/** The server's own admin panel (/s/<slug>/admin), owner only. Same look as the design's Cubiq admin. */
function AdminLayout() {
  const { slug = "" } = useParams();
  const { pathname } = useLocation();
  const { user, loaded } = useSession();
  const [site, setSite] = useState<Site | null>(null);
  const [missing, setMissing] = useState(false);
  const [pending, setPending] = useState(0);
  const [reports, setReports] = useState(0);
  const [tick, setTick] = useState(0);
  useEffect(() => { const f = () => setTick((t) => t + 1); window.addEventListener("admin-counts", f); return () => window.removeEventListener("admin-counts", f); }, []);
  useEffect(() => { api<{ site: Site }>(`/site/${slug}`).then((x) => { setSite(x.site); document.title = `Admin · ${x.site.name}`; }).catch(() => setMissing(true)); }, [slug]);
  useEffect(() => { if (site && user && user.name.toLowerCase() === site.owner.toLowerCase()) api<{ pending: unknown[]; reports: unknown[] }>(`/owner/servers/${site.id}/dashboard`).then((d) => { setPending(d.pending.length); setReports(d.reports.length); }).catch(() => {}); }, [site, user, pathname, tick]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => () => setServerScope(null), []);
  if (loaded && !user) return <Navigate to={loginPath(`/s/${slug}/admin`)} replace />;
  if (missing) return <Navigate to="/owner" replace />;
  if (!site || !loaded) return <div style={{minHeight: "100vh", background: "#0A0A0B"}} aria-busy="true" />;
  if (user!.name.toLowerCase() !== site.owner.toLowerCase()) {
    return <div style={{minHeight: "100vh", background: "#0A0A0B", color: "#8E8E96", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "12px", fontFamily: "Inter, system-ui, sans-serif"}}><div style={{fontSize: "22px", color: "#EDEDEF", fontWeight: "700"}}>{`Only ${site.owner} can manage ${site.name}`}</div><Link to={`/s/${slug}`} style={{color: "#4F5BEA"}}>{"Back to site"}</Link></div>;
  }
  // Owner pages rendered below work on this server only (set before they fetch).
  setServerScope(site.id);
  rememberAdminSlug(site.slug);
  const style = (active: boolean): CSSProperties => ({height: "38px", padding: "0 12px", borderRadius: "8px", display: "flex", alignItems: "center", gap: "12px", textDecoration: "none", fontSize: "14px", fontWeight: active ? "600" : "500", color: active ? "#EDEDEF" : "#8E8E96", background: active ? "#19191C" : "transparent"});
  // Pages that live in the owner dashboard open there (↗), so there's one place to manage each.
  const item = (to: string, label: string, icon: string, extra?: ReactNode, end = false) => to.startsWith("/owner")
    ? <Link key={to} to={to} style={style(false)}>{ADMIN_ICONS[icon]}{label}{extra ?? <span style={{marginLeft: "auto", fontSize: "11px", color: "#55555C"}}>{"↗"}</span>}</Link>
    : <NavLink key={to} end={end} to={to} style={({ isActive }) => style(isActive)}>{ADMIN_ICONS[icon]}{label}{extra}</NavLink>;
  const group: CSSProperties = {padding: "14px 12px 6px", fontSize: "11px", fontWeight: "600", letterSpacing: ".08em", color: "#55555C"};
  const badge = (n: number) => n > 0 ? <span style={{marginLeft: "auto", height: "20px", minWidth: "20px", padding: "0 6px", boxSizing: "border-box", borderRadius: "10px", background: "#4F5BEA", color: "#FFFFFF", fontSize: "11px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center"}}>{n}</span> : undefined;
  return (
    <div className="side-frame" style={{width: "100%", boxSizing: "border-box", minHeight: "100vh", display: "flex", background: "#0A0A0B", fontFamily: "Inter, system-ui, sans-serif", color: "#EDEDEF"}}>
      <style>{"body{margin:0;background:#0A0A0B} a{color:#60A5FA} a:hover{color:#93C5FD} button{font-family:inherit} @media (max-width:720px){.site-grid{grid-template-columns:minmax(0,1fr)!important}.site-pad{padding-left:16px!important;padding-right:16px!important}.stat-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}"}</style>
      <nav className="side-menu" aria-label="Admin" style={{width: "232px", flex: "none", boxSizing: "border-box", margin: "12px 0 12px 12px", padding: "18px 12px", borderRadius: "14px", background: "#121214", boxShadow: "0 8px 24px rgba(0,0,0,.35)", display: "flex", flexDirection: "column", gap: "2px", position: "sticky", top: "12px", height: "calc(100vh - 24px)", overflowY: "auto"}}><PhoneMenu />
        <div style={{display: "flex", alignItems: "center", gap: "10px", padding: "0 8px 6px"}}>
          {site.logo ? <img alt={`${site.name} logo`} height="28" src={site.logo} style={{width: "28px", height: "28px", flex: "none", objectFit: "contain"}} width="28" /> : <span style={{width: "28px", height: "28px", flex: "none", borderRadius: "7px", background: site.accent, fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{site.name[0].toUpperCase()}</span>}
          <span style={{fontSize: "18px", fontWeight: "700", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{site.name}</span>
        </div>
        <div style={{padding: "0 8px 16px", fontSize: "11px", fontWeight: "600", letterSpacing: ".08em", color: "#8E8E96"}}>{"ADMIN PANEL"}</div>
        {item(`/s/${slug}/admin`, "Dashboard", "Dashboard", undefined, true)}
        {item(`/s/${slug}/admin/reports`, "Reports", "Reports", badge(reports))}
        {item(`/s/${slug}/admin/stats`, "Players & stats", "Players")}
        {item(`/s/${slug}/admin/modes`, "Modes", "Modes")}
        {item(`/s/${slug}/admin/forum`, "Forum", "Forum")}
        {item(`/s/${slug}/admin/store`, "Store", "Store", badge(pending))}
        {item(`/s/${slug}/admin/events`, "Events", "Modes")}
        {item(`/s/${slug}/admin/seasons`, "Seasons", "Forum")}
        {item(`/s/${slug}/admin/team`, "Staff", "Staff")}
        <div style={group}>{"WEBSITE"}</div>
        {item(`/s/${slug}/admin/editor`, "Site editor", "Dashboard")}
        {item(`/s/${slug}/admin/branding`, "Branding", "Branding")}
        <div style={group}>{"CONNECT"}</div>
        {item(`/s/${slug}/admin/chat`, "Chat", "Forum")}
        {item(`/s/${slug}/admin/discord`, "Discord", "Payments")}
        {item(`/s/${slug}/admin/ranked`, "Ranked hosting", "Modes")}
        {item(`/s/${slug}/admin/network`, "Network", "Settings")}
        {item(`/s/${slug}/admin/safety`, "Safety", "Bans")}
        <div style={group}>{"ACCOUNT"}</div>
        {item("/owner", "All servers", "Dashboard", <span />)}
        {item("/owner/billing", "Plan & payouts", "Payments", <span />)}
        <Link to={`/s/${slug}`} style={{...style(false), marginTop: "auto"}}>{ADMIN_ICONS["Back to site"]}{"Back to site"}</Link>
      </nav>
      <div key={pathname} className="page-enter" style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column"}}><Outlet context={site} /></div>
    </div>
  );
}

type Dash = { online: boolean; playersOnline: number; peakToday: number; salesToday: number; ordersToday: number; newPlayers: number; players: number; version: string | null; platform: string | null; lastSeen: number | null; connected: boolean;
  pending: { id: string; number: number; item_name: string; mc_name: string; amount: number; created_at: number }[];
  orders: { number: number; item_name: string; mc_name: string; amount: number; status: string; created_at: number }[];
  reports: { id: string; reporter: string; target: string; reason: string; createdAt: number }[] };
const ago = (t: number) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? "now" : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`; };
const mnt = (n: number) => `₮${n.toLocaleString("en-US")}`;
const AdminHeader = ({ title }: { title: string }) => {
  const { user } = useSession();
  const me = avatar(user?.avatar);
  return <header className="site-pad" style={{height: "64px", flex: "none", padding: "0 28px", display: "flex", alignItems: "center", gap: "12px"}}><h1 style={{margin: "0", fontSize: "18px", fontWeight: "600", marginRight: "auto"}}>{title}</h1><Link aria-label="My profile" to={user ? `/u/${user.name}` : "/"} style={{display: "flex"}}><img alt="" height="34" src={me.src} style={{width: "34px", height: "34px", flex: "none", borderRadius: "4px", ...me.style}} width="34" /></Link></header>;
};

/** The design's "Players · 24 h" card: the same peaks the owner chart uses. */
function PlayersCard({ serverId }: { serverId: string }) {
  const [days, setDays] = useState(1);
  const [points, setPoints] = useState<{ hour: number; peak: number }[] | null>(null);
  useEffect(() => { setPoints(null); api<{ points: { hour: number; peak: number }[] }>(`/owner/servers/${serverId}/history?days=${days}`).then((r) => setPoints(r.points)).catch(() => setPoints([])); }, [serverId, days]);
  const step = days === 1 ? 3600e3 : 864e5, n = days === 1 ? 24 : days;
  const start = Math.floor(Date.now() / step) * step - (n - 1) * step;
  const bars = Array.from({ length: n }, (_, i) => start + i * step).map((t) => ({ t, v: Math.max(0, ...(points ?? []).filter((p) => p.hour >= t && p.hour < t + step).map((p) => p.peak)) }));
  const max = Math.max(1, ...bars.map((b) => b.v));
  const label = (t: number) => days === 1 ? new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const seg = (on: boolean): CSSProperties => ({height: "34px", padding: "0 14px", borderRadius: "4px", border: "0", fontSize: "13px", background: on ? "#222226" : "transparent", color: on ? "#EDEDEF" : "#8E8E96", cursor: "pointer"});
  return (
    <section style={card}>
      <div style={{display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap"}}><h3 style={cardTitle}>{`Players · ${days === 1 ? "24 h" : `${days} d`}`}</h3>
        <span style={{marginLeft: "auto"}}><div style={{display: "flex", gap: "4px", padding: "4px", borderRadius: "6px", background: "#121214", border: "0"}}>
          {([[1, "24 h"], [7, "7 d"], [30, "30 d"]] as const).map(([d, t]) => <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)} style={seg(days === d)}>{t}</button>)}
        </div></span></div>
      <div role="img" aria-label="Players online over time" style={{display: "flex", alignItems: "flex-end", gap: n > 24 ? "3px" : "4px", height: "160px"}}>
        {bars.map((b, i) => <span key={b.t} title={`${label(b.t)}: ${b.v} players`} style={{flex: "1", minWidth: "0", height: `${Math.max(2, Math.round((b.v / max) * 150))}px`, borderRadius: "3px 3px 0 0", background: i === n - 1 ? "#4F5BEA" : b.v ? "#2E3460" : "#19191C", transition: "height .4s"}} />)}
      </div>
      <div style={{display: "flex", justifyContent: "space-between", fontSize: "12px", color: "#8E8E96"}}><span>{label(bars[0].t)}</span><span>{"now"}</span></div>
      {points && !points.length && <div style={{fontSize: "12px", color: "#8E8E96", marginTop: "-8px"}}>{"No data yet: it fills in while the plugin reports."}</div>}
    </section>
  );
}

function AdminDashboard() {
  const site = useSite();
  const [d, setD] = useState<Dash | null>(null);
  const [loadError, setLoadError] = useState("");
  useEffect(() => { api<Dash>(`/owner/servers/${site.id}/dashboard`).then(result => { setD(result); setLoadError(""); }).catch((error: Error) => setLoadError(error.message)); }, [site.id]);
  const stat = (k: string, v: string, x: string) => <div style={{padding: "2px 0 2px 16px", boxShadow: "inset 1px 0 0 #1C1C1F"}}><div style={{fontSize: "12px", color: "#8E8E96"}}>{k}</div><div style={{marginTop: "4px", fontSize: "20px", fontWeight: "600"}}>{v}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{x}</div></div>;
  const head: CSSProperties = {display: "grid", gridTemplateColumns: "1.4fr 1.6fr .8fr .6fr", gap: "16px", padding: "0 20px", height: "44px", alignItems: "center", fontSize: "12px", fontWeight: "600", letterSpacing: ".06em", textTransform: "uppercase", color: "#8E8E96"};
  const row: CSSProperties = {display: "grid", gridTemplateColumns: "1.4fr 1.6fr .8fr .6fr", gap: "16px", alignItems: "center", padding: "0 20px", minHeight: "56px", borderTop: "1px solid #1C1C1F", fontSize: "14px"};
  const outline: CSSProperties = {height: "38px", padding: "0 16px", borderRadius: "4px", border: "0", background: "#222226", color: "#EDEDEF", fontSize: "14px", textDecoration: "none", display: "inline-flex", alignItems: "center"};
  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column"}}>
      <AdminHeader title="Dashboard" />{loadError && <div role="alert" style={{color: "#FF8A5B", padding: "8px 28px"}}>{loadError}</div>}
      <div className="site-pad" style={{padding: "8px 28px 28px", display: "flex", flexDirection: "column", gap: "20px", maxWidth: "1180px", boxSizing: "border-box", width: "100%"}}>
        <div className="stat-grid" style={{display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "16px"}}>
          {stat("Online now", d ? (d.online ? String(d.playersOnline) : "Offline") : "…", d ? `peak ${d.peakToday} today` : "")}
          {stat("New players", d ? String(d.newPlayers) : "…", d ? `today · ${d.players} total` : "")}
          {stat("Sales today", d ? mnt(d.salesToday) : "…", d ? `${d.ordersToday} order${d.ordersToday === 1 ? "" : "s"}` : "")}
          {stat("Open reports", d ? String(d.reports.length) : "…", d ? (d.pending.length ? `${d.pending.length} order${d.pending.length === 1 ? "" : "s"} waiting` : "from /report") : "")}
        </div>
        <div className="site-grid" style={{display: "grid", gridTemplateColumns: "minmax(0,1fr) 320px", gap: "20px", alignItems: "start"}}>
          <div style={{display: "flex", flexDirection: "column", gap: "16px", minWidth: "0"}}>
            <PlayersCard serverId={site.id} />
            <h3 style={cardTitle}>{"Recent orders"}</h3>
            <div style={{borderRadius: "6px", background: "#121214", overflowX: "auto"}}><div style={{minWidth: "560px"}}>
              <div className="keep-grid" style={head}><div>{"Player"}</div><div>{"Item"}</div><div>{"Price"}</div><div>{"Time"}</div></div>
              {d && d.orders.length === 0 && <div style={{...row, display: "flex", color: "#8E8E96"}}>{"No orders yet. "}<Link to="/owner/store" style={{marginLeft: "6px"}}>{"Add store items"}</Link></div>}
              {d?.orders.map((o) => (
                <div key={o.number} className="keep-grid" style={row}>
                  <div style={{minWidth: "0", display: "flex", alignItems: "center", gap: "10px"}}><img alt="" height="26" src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" style={{width: "26px", height: "26px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} width="26" /><span style={{overflow: "hidden", textOverflow: "ellipsis"}}>{o.mc_name}</span></div>
                  <div style={{minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{o.item_name}{o.status === "pending" && <span style={{marginLeft: "8px", fontSize: "12px", color: "#FBBF24"}}>{"waiting"}</span>}{o.status === "cancelled" && <span style={{marginLeft: "8px", fontSize: "12px", color: "#8E8E96"}}>{"cancelled"}</span>}</div>
                  <div>{mnt(o.amount)}</div><div><span style={{color: "#8E8E96"}}>{ago(o.created_at)}</span></div>
                </div>))}
            </div></div>
          </div>
          <div style={{display: "flex", flexDirection: "column", gap: "16px"}}>
            <section style={card}>
              <div style={{display: "flex"}}><h3 style={cardTitle}>{"Open reports"}</h3><Link style={{marginLeft: "auto", fontSize: "13px"}} to={`/s/${site.slug}/admin/reports`}>{"View all"}</Link></div>
              {d && d.reports.length === 0 && <div style={{fontSize: "13px", color: "#8E8E96"}}>{"No open reports."}</div>}
              {d?.reports.slice(0, 4).map((r) => (
                <div key={r.id} style={{display: "flex", gap: "12px", alignItems: "center"}}><span style={{width: "8px", height: "8px", flex: "none", borderRadius: "50%", background: /x-?ray|hack|cheat|fly|kill ?aura|dupe/i.test(r.reason) ? "#FF8A5B" : "#FBBF24"}} />
                  <div style={{flex: "1", minWidth: "0"}}><div style={{fontWeight: "500", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{`${r.target} · ${r.reason}`}</div><div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{`reported by ${r.reporter}`}</div></div>
                  <span style={{fontSize: "12px", color: "#8E8E96", flex: "none"}}>{ago(r.createdAt)}</span></div>))}
            </section>
            <section style={card}>
              <div style={{display: "flex"}}><h3 style={cardTitle}>{"Waiting orders"}</h3><Link style={{marginLeft: "auto", fontSize: "13px"}} to="/owner/store">{"View all"}</Link></div>
              {d && d.pending.length === 0 && <div style={{fontSize: "13px", color: "#8E8E96"}}>{"Nothing waiting."}</div>}
              {d?.pending.map((o) => (
                <div key={o.id} style={{display: "flex", gap: "12px", alignItems: "center"}}><span style={{width: "8px", height: "8px", flex: "none", borderRadius: "50%", background: Date.now() - o.created_at > 864e5 ? "#FF8A5B" : "#FBBF24"}} />
                  <div style={{flex: "1", minWidth: "0"}}><div style={{fontWeight: "500", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{`${o.mc_name} · ${o.item_name}`}</div><div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{`#ST-${o.number} · ${mnt(o.amount)}`}</div></div>
                  <span style={{fontSize: "12px", color: "#8E8E96"}}>{ago(o.created_at)}</span></div>))}
            </section>
            <section style={card}>
              <h3 style={cardTitle}>{"Server"}</h3>
              {kv("Status", <span style={{display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#EDEDEF"}}><span style={{width: "7px", height: "7px", borderRadius: "50%", background: d?.online ? "#4ADE80" : "#55555C"}} />{d ? (d.online ? "Online" : d.connected ? "Offline" : "Plugin not linked") : "…"}</span>)}
              {kv("Version", d?.version?.match(/\d+\.\d+(\.\d+)?/)?.[0] ?? "—")}
              {kv("Platform", d?.platform ?? "—")}
              {kv("Last heartbeat", d?.lastSeen ? ago(d.lastSeen) : "never")}
              <div style={{display: "flex", gap: "8px", flexWrap: "wrap"}}><Link to={`/s/${site.slug}/admin/editor`} style={outline}>{"Edit site"}</Link><Link to={d?.connected ? "/owner/stats" : "/owner"} style={outline}>{d?.connected ? "Stats" : "Link plugin"}</Link></div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

type SReport = { id: string; reporter: string; target: string; reason: string; status: string; note: string | null; handledBy: string | null; handledAt: number | null; createdAt: number; times: number };
type SBan = { name: string; reason: string; until: number | null; byName: string; createdAt: number; kind?: "ban" | "mute" };
const head36 = (name: string) => `https://mc-heads.net/avatar/${encodeURIComponent(name)}/36`;
const SKIN = "/blob/b10fc9c45160663da0fe5cef7fd93fa4.png";
const BAN_TIMES: [string, number | null][] = [["1 day", 24], ["7 days", 168], ["30 days", 720], ["Forever", null]];
const MUTE_TIMES: [string, number][] = [["10 min", 1 / 6], ["1 hour", 1], ["1 day", 24], ["7 days", 168]];

/** The design's Reports board: /report from the game, with Ban / Dismiss. */
function AdminReports() {
  const site = useSite();
  const [tab, setTab] = useState<"open" | "closed" | "bans">("open");
  const [list, setList] = useState<SReport[] | null>(null);
  const [bans, setBans] = useState<SBan[] | null>(null);
  const [open, setOpen] = useState(0);
  const [banning, setBanning] = useState<{ id: string; kind: "bans" | "mutes" } | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => {
    if (tab === "bans") Promise.all([api<{ bans: SBan[] }>(`/owner/servers/${site.id}/bans`), api<{ bans: SBan[] }>(`/owner/servers/${site.id}/mutes`)])
      .then(([b, m]) => setBans([...b.bans.map((x) => ({ ...x, kind: "ban" as const })), ...m.bans.map((x) => ({ ...x, kind: "mute" as const }))])).catch(() => setBans([]));
    else api<{ reports: SReport[]; open: number }>(`/owner/servers/${site.id}/reports?status=${tab}`).then((r) => { setList(r.reports); setOpen(r.open); window.dispatchEvent(new Event("admin-counts")); }).catch(() => setList([]));
  }, [site.id, tab]);
  useEffect(() => { setList(null); load(); }, [load]);
  const set = (r: SReport, status: string) => api(`/owner/servers/${site.id}/reports/${r.id}`, { method: "PATCH", body: { status } }).then(load).catch((e: Error) => setErr(e.message));
  const ban = (r: SReport, hours: number | null, kind: "bans" | "mutes") => api(`/owner/servers/${site.id}/${kind}`, { body: { name: r.target, reason: r.reason, hours, report: r.id } }).then(() => { setBanning(null); load(); }).catch((e: Error) => setErr(e.message));
  const unban = (b: SBan) => api(`/owner/servers/${site.id}/${b.kind === "mute" ? "mutes" : "bans"}/${b.name}`, { method: "DELETE" }).then(load).catch((e: Error) => setErr(e.message));
  const seg = (on: boolean): CSSProperties => ({height: "34px", padding: "0 14px", borderRadius: "4px", border: "0", fontSize: "13px", background: on ? "#222226" : "transparent", color: on ? "#EDEDEF" : "#8E8E96", cursor: "pointer"});
  const blue: CSSProperties = {height: "38px", padding: "0 16px", borderRadius: "4px", border: "0", background: "#4F5BEA", color: "#FFFFFF", fontSize: "14px", fontWeight: "600", cursor: "pointer"};
  const grey: CSSProperties = {height: "38px", padding: "0 16px", borderRadius: "4px", border: "0", background: "#222226", color: "#EDEDEF", fontSize: "14px", cursor: "pointer"};
  const face = (name: string) => <img alt="" height="36" src={head36(name)} onError={(e) => { e.currentTarget.src = SKIN; }} style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} width="36" />;
  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column"}}>
      <AdminHeader title="Reports" />
      <div className="site-pad" style={{padding: "8px 28px 28px", display: "flex", flexDirection: "column", gap: "20px", maxWidth: "1180px", boxSizing: "border-box", width: "100%"}}>
        <div style={{display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap"}}>
          <div role="tablist" style={{display: "flex", gap: "4px", padding: "4px", borderRadius: "6px", background: "#121214", alignSelf: "flex-start"}}>
            <button type="button" role="tab" aria-selected={tab === "open"} onClick={() => setTab("open")} style={seg(tab === "open")}>{`Open ${open || ""}`.trim()}</button>
            <button type="button" role="tab" aria-selected={tab === "closed"} onClick={() => setTab("closed")} style={seg(tab === "closed")}>{"Resolved"}</button>
            <button type="button" role="tab" aria-selected={tab === "bans"} onClick={() => setTab("bans")} style={seg(tab === "bans")}>{"Bans & mutes"}</button>
          </div>
          <span style={{fontSize: "13px", color: "#8E8E96"}}>{"Players send these with /report <player> <reason> in game (plugin 0.8.0+; mutes need 0.9.0)."}</span>
        </div>
        {err && <div role="alert" style={{fontSize: "13px", color: "#FF8A5B"}}>{err}</div>}
        {tab !== "bans" && list && list.length === 0 && <div style={{padding: "16px 0", borderTop: "1px solid #1C1C1F", fontSize: "14px", color: "#8E8E96"}}>{tab === "open" ? "No open reports. Nice." : "Nothing handled yet."}</div>}
        {tab !== "bans" && <div className="site-grid" style={{display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "16px"}}>
          {list?.map((r) => {
            const urgent = r.times >= 3 || /x-?ray|hack|cheat|fly|kill ?aura|dupe/i.test(r.reason);
            return (
              <article key={r.id} style={{padding: "16px 0", display: "flex", flexDirection: "column", gap: "12px", borderTop: "1px solid #1C1C1F", minWidth: "0"}}>
                <div style={{display: "flex", alignItems: "center", gap: "10px"}}>{face(r.target)}
                  <div style={{flex: "1", minWidth: "0"}}><div style={{fontWeight: "500"}}>{r.target}{r.times > 1 && <span style={{color: "#8E8E96", fontWeight: "400"}}>{` · reported ${r.times}×`}</span>}</div><div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{`Reported by ${r.reporter} · ${ago(r.createdAt)}`}</div></div>
                  <span style={{display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#EDEDEF", flex: "none"}}><span style={{width: "7px", height: "7px", borderRadius: "50%", background: r.status === "open" ? (urgent ? "#FF8A5B" : "#FBBF24") : r.status === "resolved" ? "#4ADE80" : "#55555C"}} />{r.status === "open" ? (urgent ? "Urgent" : "Open") : r.status === "resolved" ? "Resolved" : "Dismissed"}</span>
                </div>
                <div style={{fontSize: "14px", color: "#C9C9D1", lineHeight: "1.6", overflowWrap: "anywhere"}}>{r.reason}</div>
                {r.status !== "open" ? <div style={{display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", color: "#8E8E96", flexWrap: "wrap"}}>{`${r.note ? `${r.note} · ` : ""}by ${r.handledBy ?? "staff"}${r.handledAt ? ` · ${ago(r.handledAt)}` : ""}`}<button type="button" onClick={() => set(r, "open")} style={{...grey, height: "30px", padding: "0 12px", fontSize: "13px"}}>{"Reopen"}</button></div>
                  : banning?.id === r.id ? <div style={{display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{`${banning.kind === "bans" ? "Ban" : "Mute"} ${r.target} for`}</span>{(banning.kind === "bans" ? BAN_TIMES : MUTE_TIMES).map(([t, h]) => <button key={t} type="button" onClick={() => ban(r, h, banning.kind)} style={h === null ? blue : grey}>{t}</button>)}<button type="button" onClick={() => setBanning(null)} style={{...grey, background: "transparent", color: "#8E8E96"}}>{"Cancel"}</button></div>
                  : <div style={{display: "flex", gap: "8px", flexWrap: "wrap"}}>
                    <button type="button" onClick={() => setBanning({ id: r.id, kind: "bans" })} style={blue}>{"Ban"}</button>
                    <button type="button" onClick={() => setBanning({ id: r.id, kind: "mutes" })} style={grey}>{"Mute"}</button>
                    <button type="button" onClick={() => set(r, "resolved")} style={grey}>{"Resolved"}</button>
                    <Link to={`/u/${r.target}`} style={{...grey, display: "inline-flex", alignItems: "center", textDecoration: "none"}}>{"Profile"}</Link>
                    <button type="button" onClick={() => set(r, "dismissed")} style={grey}>{"Dismiss"}</button>
                  </div>}
              </article>);
          })}
        </div>}
        {tab === "bans" && bans && (bans.length === 0
          ? <div style={{padding: "16px 0", borderTop: "1px solid #1C1C1F", fontSize: "14px", color: "#8E8E96"}}>{"Nobody is banned or muted on this server."}</div>
          : <div style={{borderRadius: "6px", background: "#121214", overflowX: "auto"}}><div style={{minWidth: "620px"}}>
            {bans.map((b, i) => (
              <div key={`${b.kind}-${b.name}`} className="keep-grid" style={{display: "grid", gridTemplateColumns: "1.2fr 2fr .9fr 100px", gap: "16px", alignItems: "center", padding: "0 20px", minHeight: "60px", borderTop: i ? "1px solid #1C1C1F" : "0", fontSize: "14px"}}>
                <div style={{display: "flex", alignItems: "center", gap: "10px", minWidth: "0"}}>{face(b.name)}<span style={{overflow: "hidden", textOverflow: "ellipsis"}}>{b.name}</span><span style={{height: "20px", padding: "0 6px", borderRadius: "4px", background: b.kind === "mute" ? "#2A2310" : "#2A1410", color: b.kind === "mute" ? "#FBBF24" : "#FF8A5B", fontSize: "11px", fontWeight: "600", display: "inline-flex", alignItems: "center", flex: "none"}}>{b.kind === "mute" ? "Muted" : "Banned"}</span></div>
                <div style={{color: "#C9C9D1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}} title={b.reason}>{b.reason || "—"}</div>
                <div style={{color: "#8E8E96", fontSize: "13px"}}>{b.until ? `until ${new Date(b.until).toLocaleString("en-US", { month: "short", day: "numeric", ...(b.until - Date.now() < 864e5 ? { hour: "2-digit", minute: "2-digit" } : {}) })}` : "forever"}</div>
                <div style={{display: "flex", justifyContent: "flex-end"}}><button type="button" onClick={() => unban(b)} style={{...grey, height: "32px", padding: "0 12px", fontSize: "13px"}}>{b.kind === "mute" ? "Unmute" : "Unban"}</button></div>
              </div>))}
          </div></div>)}
      </div>
    </main>
  );
}

type Mode = NonNullable<Site["modes"]>[number];
const MODE_ICONS = ["1bad8c8ff0952b934f4d1310c0375b89", "b884de1daa24b6f9aeb4d49e06934ade", "9cf87b28d54fc20f79c652c1c0efcc56", "1ba15a6f97e3241782d7c38f68f23655", "87e10a0c44e0314b73bd89823911425a", "8b3c323b014d8b39af1e561a07f6c100", "94eb472d0cf7bb466f97ae3cdb8e8367", "40a36f52dd2204fdcb47ba2579e71fdd", "6f3871242fbb5f4377a05476a767c4b9", "edc1e008090c2b387c13de704a629da6"].map((h) => `/blob/${h}.png`);
const MODE_PICS = ["/blob/4c3ab044d482a0e3b14c803ef4918413.jpg", "/blob/7a8e310191519f54957ac5f25b177bbd.jpg"];

/** The design's Modes board: the game modes a server runs, shown as cards on its site. */
function AdminModes() {
  const site = useSite();
  const [saved, setSaved] = useState<Mode[] | null>(null);
  const [modes, setModes] = useState<Mode[]>([]);
  const [edit, setEdit] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  useEffect(() => { api<{ modes: Mode[] }>(`/owner/servers/${site.id}/modes`).then((r) => { setSaved(r.modes); setModes(r.modes); }).catch(() => setSaved([])); }, [site.id]);
  const dirty = saved !== null && JSON.stringify(saved) !== JSON.stringify(modes);
  const put = (id: string, p: Partial<Mode>) => setModes((ms) => ms.map((m) => (m.id === id ? { ...m, ...p } : m)));
  const add = () => { const m: Mode = { id: Math.random().toString(36).slice(2, 10), name: modes.length ? "New mode" : "Survival", text: "", version: site.version?.match(/\d+\.\d+/)?.[0] ? `${site.version.match(/\d+\.\d+/)![0]}+` : "", join: "", icon: MODE_ICONS[modes.length % MODE_ICONS.length], image: MODE_PICS[modes.length % 2], live: true, onSite: true }; setModes([...modes, m]); setEdit(m.id); };
  const save = () => { setMsg(null); api<{ modes: Mode[] }>(`/owner/servers/${site.id}/modes`, { method: "PUT", body: { modes } }).then((r) => { setSaved(r.modes); setModes(r.modes); setMsg({ text: "Saved. Your site shows the modes switched on.", ok: true }); }).catch((e: Error) => setMsg({ text: e.message, ok: false })); };
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= modes.length) return; const n = [...modes]; [n[i], n[j]] = [n[j], n[i]]; setModes(n); };
  const [uploading, setUploading] = useState(false);
  const upload = (id: string) => {
    const input = document.createElement("input");
    input.type = "file"; input.accept = "image/png,image/jpeg,image/webp";
    input.onchange = () => {
      const f = input.files?.[0]; if (!f) return;
      setUploading(true); setMsg(null);
      readImage(f, 900, 500).then((data) => api<{ url: string }>(`/owner/servers/${site.id}/modes/${id}/image`, { method: "PUT", body: { image: data } }))
        .then((r) => put(id, { image: r.url })).catch((e: Error) => setMsg({ text: e.message, ok: false })).finally(() => setUploading(false));
    };
    input.click();
  };
  const cols = "2fr 1.6fr .8fr .9fr .9fr";
  const head: CSSProperties = {display: "grid", gridTemplateColumns: cols, gap: "16px", padding: "0 20px", height: "44px", alignItems: "center", fontSize: "12px", fontWeight: "600", letterSpacing: ".06em", textTransform: "uppercase", color: "#8E8E96"};
  const row: CSSProperties = {display: "grid", gridTemplateColumns: cols, gap: "16px", alignItems: "center", padding: "0 20px", minHeight: "64px", borderTop: "1px solid #1C1C1F", fontSize: "14px"};
  const sw = (on: boolean, name: string, f: (v: boolean) => void) => <button type="button" role="switch" aria-checked={on} aria-label={name} onClick={() => f(!on)} style={{display: "inline-block", width: "40px", height: "22px", borderRadius: "11px", background: on ? "#4F5BEA" : "#222226", position: "relative", flex: "none", border: "0", padding: "0", cursor: "pointer"}}><span style={{position: "absolute", top: "3px", ...(on ? {right: "3px"} : {left: "3px"}), width: "16px", height: "16px", borderRadius: "50%", background: "#FFFFFF"}} /></button>;
  const inp: CSSProperties = {height: "40px", padding: "0 12px", borderRadius: "8px", background: "#0A0A0B", border: "1px solid #1F1F23", color: "#EDEDEF", fontSize: "14px", fontFamily: "inherit", outline: "0", width: "100%", boxSizing: "border-box"};
  const lab: CSSProperties = {display: "flex", flexDirection: "column", gap: "8px", fontSize: "13px", color: "#8E8E96", minWidth: "0"};
  const gBtn: CSSProperties = {height: "38px", padding: "0 16px", borderRadius: "4px", border: "0", background: "#222226", color: "#EDEDEF", fontSize: "14px", cursor: "pointer"};
  const cur = modes.find((m) => m.id === edit);
  const live = modes.filter((m) => m.live).length;
  const stat = (k: string, v: string, x: string) => <div style={{padding: "2px 0 2px 16px", boxShadow: "inset 1px 0 0 #1C1C1F"}}><div style={{fontSize: "12px", color: "#8E8E96"}}>{k}</div><div style={{marginTop: "4px", fontSize: "20px", fontWeight: "600"}}>{v}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{x}</div></div>;
  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column"}}>
      <AdminHeader title="Modes" />
      <div className="site-pad" style={{padding: "8px 28px 28px", display: "flex", flexDirection: "column", gap: "20px", maxWidth: "1180px", boxSizing: "border-box", width: "100%"}}>
        <div className="stat-grid" style={{display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "16px"}}>
          {stat("Modes", String(modes.length), `${live} live · ${modes.length - live} draft`)}
          {stat("Players now", site.online ? String(site.playersOnline) : "—", site.online ? "all modes" : "server offline")}
          {stat("On website", String(modes.filter((m) => m.onSite).length), "shown as cards")}
          {stat("Server", site.online ? "Online" : "Offline", ipOf(site))}
        </div>
        <div style={{display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap"}}>
          <span role="status" style={{flex: "1", minWidth: "200px", fontSize: "13px", color: msg ? (msg.ok ? "#4ADE80" : "#FF8A5B") : "#8E8E96"}}>{msg?.text ?? (dirty ? "Unsaved changes" : "Modes show on your home page as cards. Add the Modes block in the Site editor to place them.")}</span>
          {dirty && <button type="button" onClick={() => { setModes(saved ?? []); setEdit(null); }} style={gBtn}>{"Discard"}</button>}
          <button type="button" onClick={add} disabled={modes.length >= 12} style={gBtn}>{"+ Add mode"}</button>
          <button type="button" onClick={save} disabled={!dirty} style={{...gBtn, background: "#4F5BEA", color: "#FFF", fontWeight: "600", opacity: dirty ? 1 : 0.5}}>{"Save"}</button>
        </div>
        <div style={{borderRadius: "6px", background: "#121214", overflowX: "auto"}}><div style={{minWidth: "640px"}}>
          <div className="keep-grid" style={head}><div>{"Mode"}</div><div>{"How to join"}</div><div>{"Status"}</div><div>{"On website"}</div><div /></div>
          {saved && modes.length === 0 && <div style={{...row, display: "flex", color: "#8E8E96"}}>{"No modes yet. "}<button type="button" onClick={add} style={{marginLeft: "6px", border: "0", background: "transparent", color: "#60A5FA", cursor: "pointer", font: "inherit", padding: "0"}}>{"Add your first mode"}</button></div>}
          {modes.map((m, i) => (
            <div key={m.id} className="keep-grid" style={{...row, background: edit === m.id ? "#19191C" : "transparent"}}>
              <div style={{minWidth: "0", display: "flex", alignItems: "center", gap: "12px"}}><span style={{width: "40px", height: "40px", flex: "none", borderRadius: "8px", background: "#222226", display: "flex", alignItems: "center", justifyContent: "center"}}><img alt="" aria-hidden="true" height="24" src={m.icon} style={{width: "24px", height: "24px", imageRendering: "pixelated"}} width="24" /></span>
                <div style={{minWidth: "0"}}><div style={{fontWeight: "500", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{m.name}</div><div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{m.version || "any version"}</div></div></div>
              <div style={{minWidth: "0"}}><span style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px", color: "#8E8E96", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block"}}>{m.join || ipOf(site)}</span></div>
              <div><span style={{display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "13px"}}><span style={{width: "7px", height: "7px", borderRadius: "50%", background: m.live ? "#4ADE80" : "#FBBF24"}} />{m.live ? "Live" : "Draft"}</span></div>
              <div>{sw(m.onSite, `Show ${m.name} on website`, (v) => put(m.id, { onSite: v }))}</div>
              <div style={{display: "flex", gap: "4px", justifyContent: "flex-end"}}>
                <button type="button" aria-label={`Move ${m.name} up`} disabled={i === 0} onClick={() => move(i, -1)} style={{...gBtn, width: "30px", height: "30px", padding: "0", background: "transparent", color: "#8E8E96", opacity: i ? 1 : 0.3}}>{"↑"}</button>
                <button type="button" onClick={() => setEdit(edit === m.id ? null : m.id)} style={{border: "0", background: "transparent", color: "#60A5FA", cursor: "pointer", fontSize: "13px", padding: "0 6px"}}>{edit === m.id ? "Close" : "Edit"}</button>
              </div>
            </div>))}
        </div></div>
        {cur && <section style={{...card, gap: "16px"}}>
          <div style={{display: "flex", alignItems: "center", gap: "10px"}}><h3 style={cardTitle}>{`Edit · ${cur.name}`}</h3>
            <button type="button" onClick={() => { setModes(modes.filter((m) => m.id !== cur.id)); setEdit(null); }} style={{...gBtn, marginLeft: "auto", background: "transparent", color: "#FF8A5B"}}>{"Remove mode"}</button></div>
          <div className="site-grid" style={{display: "grid", gridTemplateColumns: "minmax(0,1fr) 280px", gap: "20px", alignItems: "start"}}>
            <div style={{display: "flex", flexDirection: "column", gap: "14px", minWidth: "0"}}>
              <div className="site-grid" style={{display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "14px"}}>
                <label style={lab}>{"Name"}<input className="design-input" value={cur.name} maxLength={40} onChange={(e) => put(cur.id, { name: e.target.value })} style={inp} /></label>
                <label style={lab}>{"Version"}<input className="design-input" value={cur.version} maxLength={20} placeholder="1.21+" onChange={(e) => put(cur.id, { version: e.target.value })} style={inp} /></label>
              </div>
              <label style={lab}>{"Short line"}<input className="design-input" value={cur.text} maxLength={120} placeholder="Build a faction, raid others" onChange={(e) => put(cur.id, { text: e.target.value })} style={inp} /></label>
              <label style={lab}>{"How to join"}<input className="design-input" value={cur.join} maxLength={80} placeholder={`${ipOf(site)} or /server ${cur.name.toLowerCase()}`} onChange={(e) => put(cur.id, { join: e.target.value })} style={{...inp, fontFamily: "'JetBrains Mono', ui-monospace, monospace"}} /></label>
              <div style={lab}>{"Icon"}<div style={{display: "flex", gap: "8px", flexWrap: "wrap"}}>{MODE_ICONS.map((ic) => <button key={ic} type="button" aria-label="Use this icon" aria-pressed={cur.icon === ic} onClick={() => put(cur.id, { icon: ic })} style={{width: "40px", height: "40px", borderRadius: "8px", background: "#222226", border: "0", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: cur.icon === ic ? "0 0 0 2px #4F5BEA" : "none"}}><img alt="" src={ic} width="24" height="24" style={{imageRendering: "pixelated"}} /></button>)}</div></div>
              <div style={lab}>{"Picture"}<div style={{display: "flex", gap: "8px", flexWrap: "wrap"}}>
                {!MODE_PICS.includes(cur.image) && <span style={{width: "96px", height: "56px", borderRadius: "8px", overflow: "hidden", boxShadow: "0 0 0 2px #4F5BEA"}}><img alt="Your picture" src={cur.image} style={{width: "100%", height: "100%", objectFit: "cover"}} /></span>}
                {MODE_PICS.map((pc) => <button key={pc} type="button" aria-label="Use this picture" aria-pressed={cur.image === pc} onClick={() => put(cur.id, { image: pc })} style={{width: "96px", height: "56px", borderRadius: "8px", border: "0", padding: "0", overflow: "hidden", cursor: "pointer", boxShadow: cur.image === pc ? "0 0 0 2px #4F5BEA" : "none"}}><img alt="" src={pc} style={{width: "100%", height: "100%", objectFit: "cover"}} /></button>)}
                <button type="button" onClick={() => upload(cur.id)} disabled={uploading} style={{width: "96px", height: "56px", borderRadius: "8px", border: "1px dashed #2A2A2F", background: "#0A0A0B", color: "#8E8E96", fontSize: "13px", cursor: "pointer"}}>{uploading ? "Uploading…" : "Upload"}</button></div>
                <span style={{fontSize: "12px"}}>{"Wide pictures work best (about 900 × 500)."}</span></div>
              <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1"}}><div style={{fontWeight: "500"}}>{"Live"}</div><div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{"Off = shows as “Coming soon”"}</div></div>{sw(cur.live, "Live", (v) => put(cur.id, { live: v }))}</div>
            </div>
            <div style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"On your site"}</span>
              <div style={{pointerEvents: "none"}}>{renderBlock({ id: "preview", type: "modes", props: {} }, { ...site, modes: [cur] })}</div></div>
          </div>
        </section>}
      </div>
    </main>
  );
}

type ForumAdmin = {
  stats: { today: number; locked: number; members: number; reported: number };
  categories: Record<string, string>; counts: Record<string, number>; pinned: ApiPost[];
  reports: { count: number; reasons: string[]; last: number; post: ApiPost }[];
};
const WHO: [string, string][] = [["everyone", "Everyone"], ["staff", "Staff only"], ["off", "Off"]];

/** The design's admin Forum board: reported posts, pinned posts and categories for this server's forum. */
function AdminForum() {
  const site = useSite();
  const [d, setD] = useState<ForumAdmin | null>(null);
  const [tab, setTab] = useState<"reported" | "categories" | "pinned">("reported");
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const load = useCallback(() => api<ForumAdmin>(`/owner/servers/${site.id}/forum`).then(setD).catch((error: Error) => setMsg({ text: error.message, ok: false })), [site.id]);
  useEffect(() => { load(); }, [load]);
  const act = (postId: string, action: "keep" | "delete" | "lock") => api(`/owner/servers/${site.id}/forum/reports/${postId}`, { body: { action } }).then(load).catch((e: Error) => setMsg({ text: e.message, ok: false }));
  const mute = (p: ApiPost) => api(`/owner/servers/${site.id}/mutes`, { body: { name: p.author, reason: "Forum", hours: 24 } }).then(() => act(p.id, "keep")).then(() => setMsg({ text: `${p.author} is muted for 1 day (chat in game and this forum).`, ok: true })).catch((e: Error) => setMsg({ text: e.message, ok: false }));
  const setCat = (k: string, v: string) => d && api<{ categories: Record<string, string> }>(`/owner/servers/${site.id}/forum`, { method: "PUT", body: { categories: { ...d.categories, [k]: v } } }).then((r) => { setD({ ...d, categories: r.categories }); setMsg({ text: "Saved.", ok: true }); }).catch((e: Error) => setMsg({ text: e.message, ok: false }));
  const unpin = (p: ApiPost) => api(`/posts/${p.id}`, { method: "PATCH", body: { pinned: false } }).then(load).catch((error: Error) => setMsg({ text: error.message, ok: false }));
  const seg = (on: boolean): CSSProperties => ({height: "34px", padding: "0 14px", borderRadius: "4px", border: "0", fontSize: "13px", background: on ? "#222226" : "transparent", color: on ? "#EDEDEF" : "#8E8E96", cursor: "pointer", flex: "none"});
  const blue: CSSProperties = {height: "38px", padding: "0 16px", borderRadius: "4px", border: "0", background: "#4F5BEA", color: "#FFFFFF", fontSize: "14px", fontWeight: "600", cursor: "pointer"};
  const grey: CSSProperties = {height: "38px", padding: "0 16px", borderRadius: "4px", border: "0", background: "#222226", color: "#EDEDEF", fontSize: "14px", cursor: "pointer"};
  const stat = (k: string, v: number | string) => <div style={{padding: "2px 0 2px 16px", boxShadow: "inset 1px 0 0 #1C1C1F"}}><div style={{fontSize: "12px", color: "#8E8E96"}}>{k}</div><div style={{marginTop: "4px", fontSize: "20px", fontWeight: "600"}}>{v}</div></div>;
  const urgent = (r: ForumAdmin["reports"][number]) => r.count >= 3 || r.reasons.some((x) => /scam|hate|threat|cheat/i.test(x));
  const pinnedCard = (
    <section style={card}><h3 style={cardTitle}>{"Pinned"}</h3>
      {d?.pinned.length === 0 && <div style={{fontSize: "13px", color: "#8E8E96"}}>{"Nothing pinned. Use Pin on a post in the forum."}</div>}
      {d?.pinned.map((p) => <div key={p.id} style={{display: "flex", alignItems: "center", gap: "10px", fontSize: "14px"}}><Link to={`/p/${p.id}`} style={{flex: "1", minWidth: "0", color: "#EDEDEF", textDecoration: "none", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{p.text.split("\n")[0] || "Picture"}</Link><button type="button" onClick={() => unpin(p)} style={{border: "0", background: "transparent", color: "#60A5FA", fontSize: "13px", cursor: "pointer", padding: "0"}}>{"Unpin"}</button></div>)}
    </section>);
  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column"}}>
      <AdminHeader title="Forum" />
      <div className="site-pad" style={{padding: "8px 28px 28px", display: "flex", flexDirection: "column", gap: "20px", maxWidth: "1180px", boxSizing: "border-box", width: "100%"}}>
        <div className="stat-grid" style={{display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "16px"}}>
          {stat("Posts today", d?.stats.today ?? "…")}{stat("Reported", d?.stats.reported ?? "…")}{stat("Locked", d?.stats.locked ?? "…")}{stat("Members", d?.stats.members ?? "…")}
        </div>
        <div style={{display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap"}}>
          <div role="tablist" style={{display: "flex", gap: "4px", padding: "4px", borderRadius: "6px", background: "#121214"}}>
            <button type="button" role="tab" aria-selected={tab === "reported"} onClick={() => setTab("reported")} style={seg(tab === "reported")}>{`Reported${d ? ` · ${d.reports.length}` : ""}`}</button>
            <button type="button" role="tab" aria-selected={tab === "categories"} onClick={() => setTab("categories")} style={seg(tab === "categories")}>{"Categories"}</button>
            <button type="button" role="tab" aria-selected={tab === "pinned"} onClick={() => setTab("pinned")} style={seg(tab === "pinned")}>{"Pinned"}</button>
          </div>
          <Link to={`/s/${site.slug}/forum`} style={{fontSize: "13px"}}>{"Open forum ↗"}</Link>
          {msg && <span role="status" style={{fontSize: "13px", color: msg.ok ? "#4ADE80" : "#FF8A5B"}}>{msg.text}</span>}
        </div>
        {tab === "reported" && <div className="site-grid" style={{display: "grid", gridTemplateColumns: "minmax(0,1fr) 320px", gap: "20px", alignItems: "start"}}>
          <div style={{display: "flex", flexDirection: "column", gap: "0", minWidth: "0"}}>
            <h3 style={{...cardTitle, marginBottom: "8px"}}>{"Reported posts"}</h3>
            {d && d.reports.length === 0 && <div style={{padding: "16px 0", borderTop: "1px solid #1C1C1F", fontSize: "14px", color: "#8E8E96"}}>{"No reported posts. Nice."}</div>}
            {d?.reports.map((r) => (
              <article key={r.post.id} style={{padding: "16px 0", display: "flex", flexDirection: "column", gap: "12px", borderTop: "1px solid #1C1C1F"}}>
                <div style={{display: "flex", alignItems: "center", gap: "10px"}}>
                  <img alt="" height="36" src={avatar(r.post.avatar).src} style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...avatar(r.post.avatar).style}} width="36" />
                  <div style={{flex: "1", minWidth: "0"}}><div style={{fontWeight: "500", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{`${r.post.author} · ${r.post.text.split("\n")[0] || "Picture"}`}</div><div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{`${CATEGORY_LABEL[r.post.category] ?? "General"} · ${r.count} report${r.count === 1 ? "" : "s"} · ${r.reasons.join(", ")}`}</div></div>
                  <span style={{display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "13px", flex: "none"}}><span style={{width: "7px", height: "7px", borderRadius: "50%", background: urgent(r) ? "#FF8A5B" : "#FBBF24"}} />{urgent(r) ? "Urgent" : "Open"}</span>
                </div>
                <Link to={`/p/${r.post.id}`} style={{fontSize: "14px", color: "#C9C9D1", lineHeight: "1.6", textDecoration: "none", overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden"}}>{r.post.text || "(picture only)"}</Link>
                <div style={{display: "flex", gap: "8px", flexWrap: "wrap"}}>
                  <button type="button" onClick={() => { if (confirm("Delete this post for everyone?")) act(r.post.id, "delete"); }} style={blue}>{"Delete post"}</button>
                  <button type="button" onClick={() => mute(r.post)} style={grey}>{"Mute author"}</button>
                  {!r.post.locked && <button type="button" onClick={() => act(r.post.id, "lock")} style={grey}>{"Lock thread"}</button>}
                  <button type="button" onClick={() => act(r.post.id, "keep")} style={grey}>{"Keep"}</button>
                </div>
              </article>))}
          </div>
          <div style={{display: "flex", flexDirection: "column", gap: "16px"}}>{pinnedCard}</div>
        </div>}
        {tab === "pinned" && pinnedCard}
        {tab === "categories" && d && <>
          <div style={{fontSize: "13px", color: "#8E8E96"}}>{"Choose which categories your forum has and who can post in them. Muted players can still post appeals."}</div>
          <div style={{borderRadius: "6px", background: "#121214", overflowX: "auto"}}><div style={{minWidth: "520px"}}>
            <div className="keep-grid" style={{display: "grid", gridTemplateColumns: "1.4fr .6fr 1.6fr", gap: "16px", padding: "0 20px", height: "44px", alignItems: "center", fontSize: "12px", fontWeight: "600", letterSpacing: ".06em", textTransform: "uppercase", color: "#8E8E96"}}><div>{"Category"}</div><div>{"Posts"}</div><div>{"Who can post"}</div></div>
            {Object.keys(CATEGORY_LABEL).map((k) => (
              <div key={k} className="keep-grid" style={{display: "grid", gridTemplateColumns: "1.4fr .6fr 1.6fr", gap: "16px", alignItems: "center", padding: "0 20px", minHeight: "56px", borderTop: "1px solid #1C1C1F", fontSize: "14px"}}>
                <div>{CATEGORY_LABEL[k]}</div><div style={{color: "#8E8E96"}}>{d.counts[k] ?? 0}</div>
                <div style={{display: "flex", gap: "4px", padding: "3px", borderRadius: "6px", background: "#0A0A0B", justifySelf: "start"}}>
                  {WHO.filter(([w]) => k !== "general" || w !== "off").map(([w, t]) => <button key={w} type="button" aria-pressed={d.categories[k] === w} onClick={() => setCat(k, w)} style={{...seg(d.categories[k] === w), height: "30px", padding: "0 10px"}}>{t}</button>)}
                </div>
              </div>))}
          </div></div>
        </>}
      </div>
    </main>
  );
}

/** An owner page shown inside the admin panel, scoped to this server. */
function OwnerPage({ children }: { children: ReactNode }) {
  return <div className="site-pad in-admin" style={{flex: "1", minWidth: "0", display: "flex", padding: "0 20px 28px", boxSizing: "border-box", maxWidth: "1196px"}}><Suspense fallback={<div aria-busy="true" />}>{children}</Suspense></div>;
}

function AdminBranding() {
  const site = useSite();
  return <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column"}}><AdminHeader title="Branding" /><div className="site-pad" style={{padding: "8px 28px 28px", maxWidth: "1180px", boxSizing: "border-box", width: "100%"}}><BrandingEditor serverId={site.id} serverName={site.name} /></div></main>;
}

export default function ServerSite() {
  return (
    <Routes>
      <Route path="admin/editor" element={<SiteEditor />} />
      <Route path="admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="branding" element={<AdminBranding />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="modes" element={<AdminModes />} />
        <Route path="forum" element={<AdminForum />} />
        {SERVER_PAGES.map((pg) => { const Page = serverPage(pg); return Page ? <Route key={pg} path={pg} element={<OwnerPage><Page /></OwnerPage>} /> : null; })}
        <Route path="*" element={<AdminDashboard />} />
      </Route>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="store" element={<Store />} />
        <Route path="forum" element={<ForumPage />} />
        <Route path="rules" element={<Rules />} />
        <Route path="join" element={<Join />} />
        <Route path="*" element={<Home />} />
      </Route>
    </Routes>
  );
}
