import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { BansIcon, CopyIcon, DiscordIcon, ForumIcon, HomeIcon, PlayIcon, RulesIcon, SearchIcon, StoreIcon, VoteIcon } from "../icons";
import { copyIp, server } from "./server";

export const B = "/s/cubiq";
export const navItems = [
  { to: B, label: "Home", Icon: HomeIcon },
  { to: B + "/forum", label: "Forum", Icon: ForumIcon },
  { to: B + "/rules", label: "Rules", Icon: RulesIcon },
  { to: B + "/bans", label: "Bans", Icon: BansIcon },
  { to: B + "/vote", label: "Votes", Icon: VoteIcon },
  { to: B + "/store", label: "Store", Icon: StoreIcon },
  { to: B + "/join", label: "Help", Icon: PlayIcon },
];

export default function Layout() {
  const { pathname } = useLocation();
  const title = navItems.find((n) => n.to === pathname)?.label ?? "Profile";
  return (
    <div className="shell">
      <nav aria-label="Main" className="sidebar">
        <Link to={B} className="brand">
          <img src="/img/logo.png" alt="Cubiq logo" width={28} height={28} />
          {server.name}
        </Link>
        {navItems.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} end className={({ isActive }) => "nav-link" + (isActive ? " active" : "")}>
            <Icon />
            {label}
          </NavLink>
        ))}
        <div className="ip-card">
          <div className="eyebrow">Server IP</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className="mono" style={{ fontSize: 13, fontWeight: 500, flex: 1 }}>{server.ip}</span>
            <button className="icon-btn" aria-label="Copy IP" onClick={copyIp}><CopyIcon /></button>
          </div>
          <div className="muted-sm"><span className="dot" />{server.online} online</div>
        </div>
      </nav>
      <main className="main">
        <header className="topbar">
          <h1>{title}</h1>
          <button className="search"><SearchIcon />Search players, pages…<span className="kbd">⌘K</span></button>
          <a href={server.discordUrl} className="btn" style={{ padding: "0 14px" }}><DiscordIcon />Discord</a>
          <Link to={B + "/profile"} aria-label="My profile">
            <img className="pixel" src="/img/avatar.png" alt="" width={34} height={34} style={{ borderRadius: 4, display: "block" }} />
          </Link>
        </header>
        <Outlet />
      </main>
    </div>
  );
}
