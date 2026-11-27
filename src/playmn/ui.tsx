import { Link, NavLink, Outlet } from "react-router-dom";
import { SearchIcon } from "../icons";
import type { Server } from "./data";

export const P = "/network";

const tierColor = ["#F59E0B", "#A1A1AA", "#D08A5A", "#8E8E96", "#6B6B73"];

export function Tier({ t }: { t: string }) {
  const c = tierColor[Number(t.slice(-1)) - 1] ?? "#8E8E96";
  return <span className="tier mono" style={{ background: c + "26", color: c }}>{t}</span>;
}

export function Avatar({ size = 28 }: { size?: number }) {
  return <img className="pixel" src="/img/avatar.png" alt="" width={size} height={size} style={{ borderRadius: 4, flex: "none" }} />;
}

export function ServerMark({ s, size = 36 }: { s: Server; size?: number }) {
  return s.logo
    ? <img src={s.logo} alt="" width={size} height={size} style={{ flex: "none", objectFit: "contain" }} />
    : <span className="mark" style={{ width: size, height: size }}>{s.letter}</span>;
}

const nav = [["servers", "Servers"], ["ranked", "Ranked"], ["tiers", "Tiers"], ["seasons", "Seasons"], ["events", "Events"], ["forum", "Forum"]];

export function NetworkLayout() {
  return (
    <div className="pm">
      <div className="pm-wrap net">
        <header className="net-header">
          <Link to={P} style={{ display: "flex" }}><img src="/img/playmn-wordmark.png" alt="Playmn" style={{ height: 28 }} /></Link>
          <nav className="net-nav">
            {nav.map(([to, l]) => <NavLink key={to} to={`${P}/${to}`} className={({ isActive }) => (isActive ? "on" : "")}>{l}</NavLink>)}
          </nav>
          <label className="net-search"><SearchIcon size={14} /><input placeholder="Players, servers" aria-label="Search players and servers" /></label>
          <button className="net-icon" aria-label="Messages, 3 unread">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M5 4h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 4v-4H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" /></svg>
            <span className="net-badge">3</span>
          </button>
          <button className="net-icon" aria-label="Notifications">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5a6.5 6.5 0 0 1 6.5 6.5v4.2l1.8 2.9a1 1 0 0 1-.85 1.5H4.55a1 1 0 0 1-.85-1.5l1.8-2.9V9A6.5 6.5 0 0 1 12 2.5Z" /><rect x="9" y="18.5" width="6" height="3" rx="1.5" /></svg>
          </button>
          <span className="net-user"><Avatar size={34} />Steve</span>
        </header>
        <Outlet />
      </div>
    </div>
  );
}

export function PageTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return <div className="net-title"><h1>{children}</h1>{right}</div>;
}
