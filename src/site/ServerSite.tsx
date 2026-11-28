// A real server's own website at /s/<slug>, in the design's Cubiq template, branded by the owner (Owner → Branding).
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link, NavLink, Navigate, Route, Routes, useOutletContext, useParams, Outlet } from "react-router-dom";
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
const r = (site: Site, px: number) => (site.brand.rounded ? `${px}px` : `${Math.min(4, px)}px`);
const ICON: Record<string, ReactNode> = {
  home: <path d="M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z" />,
  store: <path d="M4 4h16l1 5a3 3 0 0 1-5 2.2A3 3 0 0 1 12 12a3 3 0 0 1-4-.8A3 3 0 0 1 3 9l1-5Zm1 9.6a5 5 0 0 0 3-.3 5 5 0 0 0 4 .7 5 5 0 0 0 4-.7 5 5 0 0 0 3 .3V20a1 1 0 0 1-1 1h-4v-5h-4v5H6a1 1 0 0 1-1-1v-6.4Z" />,
  rules: <path d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm2 9v2h8v-2H8Zm0 4v2h6v-2H8Z" />,
  join: <path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm-1 5v6h2V7h-2Zm0 8v2h2v-2h-2Z" />,
};

function CopyIp({ ip, accent, style }: { ip: string; accent: string; style?: CSSProperties }) {
  const [done, setDone] = useState(false);
  return <button type="button" onClick={() => { navigator.clipboard?.writeText(ip).catch(() => {}); setDone(true); setTimeout(() => setDone(false), 1200); }}
    style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: accent, color: "#FFF", fontSize: "14px", fontWeight: "600", border: "0", cursor: "pointer", fontFamily: "inherit", ...style}}>{done ? "Copied!" : "Copy IP"}</button>;
}

function Layout() {
  const { slug = "" } = useParams();
  const { user } = useSession();
  const [site, setSite] = useState<Site | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => { api<{ site: Site }>(`/site/${slug}`).then((x) => { setSite(x.site); document.title = x.site.name; }).catch(() => setMissing(true)); }, [slug]);
  if (missing) return <div style={{minHeight: "100vh", background: "#0A0A0B", color: "#8E8E96", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Inter, system-ui, sans-serif", flexDirection: "column", gap: "12px"}}><div style={{fontSize: "22px", color: "#EDEDEF", fontWeight: "700"}}>This server's site isn't here</div><Link to="/" style={{color: "#4F5BEA"}}>Browse Playmn servers</Link></div>;
  if (!site) return <div style={{minHeight: "100vh", background: "#0A0A0B"}} aria-busy="true" />;
  const ip = site.gameAddress ?? `${site.slug}.playmn.app`;
  const nav = (to: string, label: string, icon: string, end = false) => (
    <NavLink end={end} to={to} style={({ isActive }) => ({height: "38px", padding: "0 12px", borderRadius: r(site, 8), display: "flex", alignItems: "center", gap: "12px", textDecoration: "none", fontSize: "14px", fontWeight: isActive ? "600" : "500", color: isActive ? "#EDEDEF" : "#8E8E96", background: isActive ? "#19191C" : "transparent"})}>
      <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{flex: "none"}}>{ICON[icon]}</svg>{label}
    </NavLink>);
  return (
    <div className="side-frame" style={{width: "100%", boxSizing: "border-box", minHeight: "100vh", display: "flex", background: "#0A0A0B", fontFamily: "Inter, system-ui, sans-serif", color: "#EDEDEF"}}>
      <style>{`body{margin:0;background:#0A0A0B} button{font-family:inherit} .site a{color:${site.accent}}`}</style>
      <nav className="side-menu" aria-label="Main" style={{width: "232px", flex: "none", boxSizing: "border-box", margin: "12px 0 12px 12px", padding: "18px 12px", borderRadius: r(site, 14), background: "#121214", boxShadow: "0 8px 24px rgba(0,0,0,.35)", display: "flex", flexDirection: "column", gap: "2px", position: "sticky", top: "12px", height: "calc(100vh - 24px)"}}>
        <Link to={`/s/${slug}`} style={{display: "flex", alignItems: "center", gap: "10px", padding: "0 8px 18px", textDecoration: "none", color: "#EDEDEF"}}>
          {site.logo ? <img alt={`${site.name} logo`} height="28" src={site.logo} style={{width: "28px", height: "28px", flex: "none", objectFit: "contain"}} width="28" /> : <span style={{width: "28px", height: "28px", borderRadius: r(site, 7), background: site.accent, fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{site.name[0].toUpperCase()}</span>}
          <span style={{fontSize: "18px", fontWeight: "700", letterSpacing: "-0.02em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{site.name}</span>
        </Link>
        {nav(`/s/${slug}`, "Home", "home", true)}{nav(`/s/${slug}/store`, "Store", "store")}{nav(`/s/${slug}/rules`, "Rules", "rules")}{nav(`/s/${slug}/join`, "Help", "join")}
        <div style={{marginTop: "auto", padding: "14px", borderRadius: r(site, 12), background: "#0A0A0B", display: "flex", flexDirection: "column", gap: "8px"}}>
          <span style={{fontSize: "11px", color: "#8E8E96", letterSpacing: ".06em"}}>{"SERVER IP"}</span>
          <span style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px", overflow: "hidden", textOverflow: "ellipsis"}}>{ip}</span>
          <span style={{display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: site.online ? "#4ADE80" : "#8E8E96"}}><span style={{width: "7px", height: "7px", borderRadius: "50%", background: site.online ? "#4ADE80" : "#8E8E96"}} />{site.online ? `${site.playersOnline} online` : "Offline"}</span>
          {site.brand.discord && <a href={site.brand.discord} target="_blank" rel="noopener noreferrer" style={{fontSize: "12px", color: "#8E8E96"}}>{"Discord ↗"}</a>}
        </div>
        {user && user.name.toLowerCase() === site.owner.toLowerCase() && <Link to={`/s/${slug}/admin`} style={{marginTop: "10px", height: "34px", padding: "0 12px", borderRadius: "8px", background: "#19191C", display: "flex", alignItems: "center", fontSize: "13px", color: "#EDEDEF", textDecoration: "none"}}>{"Admin panel"}</Link>}
        <Link to={`/server/${slug}`} style={{marginTop: "10px", padding: "0 8px", fontSize: "11px", color: "#55555C", textDecoration: "none"}}>{"on Playmn"}</Link>
      </nav>
      <div className="site page-enter" style={{flex: "1", minWidth: "0", padding: "12px clamp(12px, 3vw, 24px) 40px"}}>
        <Outlet context={site} />
        <div style={{marginTop: "48px", paddingTop: "18px", borderTop: "1px solid #19191C", display: "flex", gap: "16px", flexWrap: "wrap", fontSize: "12px", color: "#8E8E96"}}>
          <span style={{flex: "1"}}>{site.brand.footer || `© ${new Date().getFullYear()} ${site.name}`}</span>
          {site.brand.website && <a href={site.brand.website} target="_blank" rel="noopener noreferrer" style={{color: "#8E8E96"}}>{"Website"}</a>}
          <Link to="/" style={{color: "#8E8E96"}}>{"Powered by Playmn"}</Link>
        </div>
      </div>
    </div>
  );
}

function Home() {
  const site = useSite();
  return <Blocks blocks={site.layout?.blocks ?? defaultLayout(site)} site={site} />;
}

function Rules() {
  const site = useSite();
  return (
    <div style={{display: "flex", flexDirection: "column", gap: "24px", maxWidth: "860px"}}>
      <h1 style={{margin: "12px 0 0", fontSize: "40px", fontWeight: "800", letterSpacing: "-0.02em"}}>{"Rules"}</h1>
      <div style={{display: "flex", flexDirection: "column", gap: "0"}}>{site.brand.rules.map((x, i) => (
        <div key={i} style={{display: "flex", gap: "18px", padding: "18px 0", borderTop: "1px solid #19191C"}}>
          <span style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "14px", color: site.accent, fontWeight: "700"}}>{String(i + 1).padStart(2, "0")}</span>
          <div><div style={{fontSize: "16px", fontWeight: "600"}}>{x.title}</div>{x.text && <div style={{marginTop: "4px", fontSize: "14px", color: "#8E8E96"}}>{x.text}</div>}</div>
        </div>))}</div>
      {site.brand.punishments.length > 0 && <div style={{padding: "20px", borderRadius: r(site, 16), background: "#121214"}}>
        <div style={{fontSize: "16px", fontWeight: "600", marginBottom: "6px"}}>{"Punishments"}</div>
        {site.brand.punishments.map((p, i) => <div key={i} style={{display: "flex", justifyContent: "space-between", padding: "12px 0", borderTop: "1px solid #19191C", fontSize: "14px"}}><span style={{color: "#8E8E96"}}>{p.when}</span><b>{p.what}</b></div>)}
        {site.brand.discord && <a href={site.brand.discord} target="_blank" rel="noopener noreferrer" style={{display: "inline-block", marginTop: "10px", fontSize: "13px"}}>{"Appeal on Discord ↗"}</a>}
      </div>}
    </div>
  );
}

function Join() {
  const site = useSite();
  const ip = site.gameAddress ?? `${site.slug}.playmn.app`;
  const step = (n: number, t: string, x: string) => <div style={{display: "flex", gap: "14px", padding: "16px 0", borderTop: "1px solid #19191C"}}><span style={{width: "28px", height: "28px", borderRadius: "50%", background: "#222226", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700", flex: "none"}}>{n}</span><div><div style={{fontSize: "15px", fontWeight: "600"}}>{t}</div><div style={{fontSize: "13px", color: "#8E8E96", marginTop: "2px"}}>{x}</div></div></div>;
  return (
    <div style={{display: "flex", flexDirection: "column", gap: "24px", maxWidth: "860px"}}>
      <h1 style={{margin: "12px 0 0", fontSize: "40px", fontWeight: "800", letterSpacing: "-0.02em"}}>{"Join"}</h1>
      <div style={{display: "flex", alignItems: "center", gap: "12px", padding: "16px 20px", borderRadius: r(site, 16), background: "#121214", flexWrap: "wrap"}}>
        <span style={{flex: "1", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "20px", minWidth: "200px"}}>{ip}</span><CopyIp ip={ip} accent={site.accent} />
      </div>
      <div>
        {step(1, "Open Minecraft", `Java Edition${site.version ? `, ${site.version.match(/\d+\.\d+(\.\d+)?/)?.[0] ?? ""}` : ""} or newer. Any launcher.`)}
        {step(2, "Add server", "Multiplayer → Add Server.")}
        {step(3, "Paste the IP and join", `Your Playmn account works here: same name, same profile.`)}
      </div>
      {site.brand.bedrockPort && <div style={{padding: "20px", borderRadius: r(site, 16), background: "#121214", fontSize: "14px"}}><div style={{fontSize: "16px", fontWeight: "600", marginBottom: "8px"}}>{"Bedrock"}</div><div style={{display: "flex", justifyContent: "space-between", padding: "8px 0"}}><span style={{color: "#8E8E96"}}>{"Address"}</span><b>{ip}</b></div><div style={{display: "flex", justifyContent: "space-between", padding: "8px 0", borderTop: "1px solid #19191C"}}><span style={{color: "#8E8E96"}}>{"Port"}</span><b>{site.brand.bedrockPort}</b></div></div>}
      <div style={{padding: "20px", borderRadius: r(site, 16), background: "#121214", fontSize: "14px"}}>
        <div style={{fontSize: "16px", fontWeight: "600", marginBottom: "6px"}}>{"Problems"}</div>
        {[["“Outdated client”", "Update Minecraft to the server's version"], ["“Can't connect”", "Check the IP and that the server is online (left)"], ["Still stuck", site.brand.discord ? "Ask on Discord" : "Open a ticket on Playmn Support"]].map(([a, b]) => <div key={a} style={{display: "flex", justifyContent: "space-between", gap: "12px", padding: "10px 0", borderTop: "1px solid #19191C"}}><span>{a}</span><span style={{color: "#8E8E96"}}>{b}</span></div>)}
      </div>
    </div>
  );
}

function Store() {
  return <StorePage />;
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
