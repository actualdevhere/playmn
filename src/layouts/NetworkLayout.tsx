import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { avatar } from "../lib/avatar";
import { useNotifications } from "../lib/notifications";
import { loginPath, logOut, useSession } from "../lib/session";
import { SuggestList, useSearch } from "../components/user-suggest";

// The Playmn network app frame: the design's page frame and header, shared by every network page.

const NAV = [["/", "Servers"], ["/ranked", "Ranked"], ["/tiers", "Tiers"], ["/season", "Seasons"], ["/events", "Events"], ["/feed", "Forum"]] as const;
const iconBtn: CSSProperties = {position: "relative", width: "38px", height: "38px", borderRadius: "10px", display: "flex", alignItems: "center", justifyContent: "center", background: "#121214", border: "0", cursor: "pointer", padding: "0"};
const menu: CSSProperties = {position: "absolute", top: "48px", right: "0", zIndex: 50, borderRadius: "18px", background: "#19191C", boxShadow: "0 20px 50px rgba(0,0,0,.6), inset 0 0 0 1px #222226", overflow: "hidden"};
const menuItem: CSSProperties = {display: "block", padding: "12px 18px", fontSize: "14px", color: "#EDEDEF", textDecoration: "none", borderTop: "1px solid #222226", background: "transparent", border: "0", width: "100%", textAlign: "left", cursor: "pointer", fontFamily: "inherit"};

/** Closes a dropdown on outside click, Escape, or navigation. */
function useDropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", click);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [open]);
  return { open, setOpen, ref };
}

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return <span style={{position: "absolute", top: "-4px", right: "-4px", minWidth: "18px", height: "18px", padding: "0 5px", boxSizing: "border-box", borderRadius: "9px", background: "#4F5BEA", color: "#FFF", fontSize: "10px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center"}}>{n}</span>;
}

function Notifications() {
  const { open, setOpen, ref } = useDropdown();
  const { items, markRead, markAll } = useNotifications();
  const [markError, setMarkError] = useState(false);
  const unread = items.filter((n) => n.unread);
  return (
    <div ref={ref} style={{position: "relative"}}>
      <button type="button" aria-label={`Notifications${unread.length ? `, ${unread.length} unread` : ""}`} aria-expanded={open} onClick={() => setOpen(!open)} style={iconBtn}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill={unread.length ? "#EDEDEF" : "#8E8E96"} style={{flex: "none"}} aria-hidden="true"><path d="M12 2.5a6 6 0 0 1 6 6v3.6l1.6 2.6a1.5 1.5 0 0 1-1.3 2.3H5.7a1.5 1.5 0 0 1-1.3-2.3L6 12.1V8.5a6 6 0 0 1 6-6Z" /><rect x="9" y="18.5" width="6" height="3" rx="1.5" /></svg>
        <Badge n={unread.length} />
      </button>
      {open && (
        <div role="dialog" aria-label="Notifications" className="pop" style={{...menu, width: "380px"}}>
          <div style={{height: "52px", padding: "0 18px", display: "flex", alignItems: "center", fontSize: "15px", fontWeight: "700"}}><span style={{flex: "1"}}>Notifications</span><button type="button" disabled={unread.length === 0} onClick={() => {
            setMarkError(false);
            void markAll().catch(() => setMarkError(true));
          }} style={{fontSize: "13px", fontWeight: "400", color: "#4F5BEA", border: "0", background: "transparent", padding: "0", cursor: "pointer"}}>Mark all read</button></div>
          {markError && <p role="status" style={{padding: "0 18px"}}>Couldn’t mark notifications as read.</p>}
          {items.length === 0 && <div style={{padding: "18px", borderTop: "1px solid #222226", fontSize: "13px", color: "#8E8E96"}}>Nothing yet. Replies, reactions and mentions show up here.</div>}
          {items.slice(0, 5).map((n) => {
            const isUnread = n.unread;
            return (
              <Link key={n.id} to={n.to} onClick={() => { if (n.unread) markRead(n.id); }} style={{padding: "12px 18px", display: "flex", gap: "12px", borderTop: "1px solid #222226", background: isUnread ? "#4F5BEA14" : "transparent", color: "#EDEDEF", textDecoration: "none"}}>
                {n.icon ? <img alt="" src={n.icon} width="32" height="32" style={{width: "32px", height: "32px", flex: "none", imageRendering: "pixelated"}} /> : <span style={{width: "32px", height: "32px", flex: "none", borderRadius: "8px", background: "#222226"}} />}
                <div style={{flex: "1", fontSize: "13px", lineHeight: "1.45"}}><b>{n.title}</b><div style={{fontSize: "12px", color: "#8E8E96"}}>{n.detail}</div><div style={{marginTop: "2px", fontSize: "12px", color: "#8E8E96"}}>{n.time}</div></div>
                {isUnread && <span style={{width: "8px", height: "8px", marginTop: "6px", borderRadius: "50%", background: "#4F5BEA"}} />}
              </Link>
            );
          })}
          <Link to="/notif-list" style={{...menuItem, borderTop: "1px solid #222226", color: "#4F5BEA", textAlign: "center"}}>See all notifications</Link>
        </div>
      )}
    </div>
  );
}

function Account() {
  const { user, loaded } = useSession();
  const { open, setOpen, ref } = useDropdown();
  const navigate = useNavigate();
  if (loaded && !user) {
    return <Link to={loginPath()} style={{height: "38px", padding: "0 16px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", textDecoration: "none", display: "inline-flex", alignItems: "center"}}>Log in</Link>;
  }
  return (
    <div ref={ref} style={{position: "relative"}}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} style={{display: "flex", alignItems: "center", gap: "10px", color: "#EDEDEF", fontSize: "14px", background: "transparent", border: "0", padding: "0", cursor: "pointer", fontFamily: "inherit"}}>
        <img src={avatar(user?.avatar).src} alt="" width="34" height="34" style={{width: "34px", height: "34px", flex: "none", borderRadius: "4px", ...avatar(user?.avatar).style}} />{user?.name ?? ""}
      </button>
      {open && (
        <div role="menu" className="pop" style={{...menu, width: "220px"}}>
          <Link role="menuitem" to={user ? `/u/${user.name}` : "/identity"} style={{...menuItem, borderTop: "0"}}>Your profile</Link>
          <Link role="menuitem" to="/edit-profile" style={{...menuItem, borderTop: "1px solid #222226"}}>Settings</Link>
          <Link role="menuitem" to="/owner" style={{...menuItem, borderTop: "1px solid #222226"}}>Server dashboard</Link>
          <Link role="menuitem" to="/setup" style={{...menuItem, borderTop: "1px solid #222226"}}>Add your server</Link>
          <Link role="menuitem" to="/orders" style={{...menuItem, borderTop: "1px solid #222226"}}>My orders</Link>
          <Link role="menuitem" to="/support" style={{...menuItem, borderTop: "1px solid #222226"}}>Support</Link>
          {user?.isAdmin && <Link role="menuitem" to="/admin" style={{...menuItem, borderTop: "1px solid #222226", color: "#4F5BEA"}}>Playmn admin</Link>}
          <button role="menuitem" type="button" onClick={() => logOut().then(() => navigate("/logins"))} style={{...menuItem, borderTop: "1px solid #222226", color: "#FF8A5B"}}>Log out</button>
        </div>
      )}
    </div>
  );
}

function Search() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const hits = useSearch(open ? q : "", true);
  useEffect(() => setActive(-1), [hits.length]);
  const go = (h: (typeof hits)[number]) => { setOpen(false); setQ(""); navigate(h.kind === "user" ? `/u/${h.user.name}` : `/server/${h.server.slug}`); };
  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); if (active >= 0 && hits[active]) return go(hits[active]); setOpen(false); navigate(`/${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}
      style={{position: "relative", width: "220px", height: "38px", padding: "0 12px", boxSizing: "border-box", borderRadius: "10px", background: "#121214", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#8E8E96"}}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><path fillRule="evenodd" d="M10.5 3a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15Zm0 3a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z" /><rect x="15" y="14" width="3" height="8" rx="1.5" transform="rotate(-45 16.5 18)" /></svg>
      <input className="design-input" aria-label="Search players and servers" role="combobox" aria-expanded={open && hits.length > 0} aria-autocomplete="list" autoComplete="off" placeholder="Players, servers" value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(hits.length - 1, a + 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)); }
          if (e.key === "Escape") setOpen(false);
        }}
        style={{flex: "1", minWidth: "0", border: "0", outline: "0", background: "transparent", color: "#EDEDEF", fontSize: "13px", fontFamily: "inherit"}} />
      {open && hits.length > 0 && <SuggestList hits={hits} active={active} onPick={go} onHover={setActive} style={{width: "300px", left: "auto", right: "0"}} />}
    </form>
  );
}

/** Unread messages: real ones when signed in (checked every 20s), the demo's otherwise. */
function useUnreadDms() {
  const { user } = useSession();
  const { pathname } = useLocation();
  const [real, setReal] = useState(0);
  useEffect(() => {
    if (!user) return;
    const load = () => fetch("/api/dm").then((r) => (r.ok ? r.json() : null)).then((d) => d && setReal(d.threads.reduce((n: number, t: { unread: number }) => n + t.unread, 0))).catch(() => {});
    load();
    const t = setInterval(load, 20_000);
    const onUnread = (e: Event) => setReal((e as CustomEvent<number>).detail);
    window.addEventListener("playmn:dm-unread", onUnread);
    return () => { clearInterval(t); window.removeEventListener("playmn:dm-unread", onUnread); };
  }, [user, pathname]);
  return user ? real : 0;
}

export function NetworkHeader() {
  const unreadDms = useUnreadDms();
  return (
    <header className="pm-header" style={{height: "72px", display: "flex", alignItems: "center", gap: "28px"}}>
      <Link style={{display: "flex"}} to="/network"><img alt="Playmn" src="/blob/110ea224620a157ccbdaa0699f45c570.png" style={{height: "28px", width: "auto", flex: "none", display: "block"}} /></Link>
      <nav className="pm-nav" aria-label="Main" style={{flex: "1", display: "flex", gap: "4px"}}>
        {NAV.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === "/"} style={({ isActive }) => ({height: "36px", padding: "0 14px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", flex: "none", background: isActive ? "#19191C" : "transparent", color: isActive ? "#EDEDEF" : "#8E8E96"})}>{label}</NavLink>
        ))}
      </nav>
      <div className="pm-tools" style={{display: "flex", alignItems: "center", gap: "28px"}}>
        <Search />
        <Link aria-label={`Messages${unreadDms ? `, ${unreadDms} unread` : ""}`} style={iconBtn} to="/messages">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="#EDEDEF" style={{color: "#EDEDEF", flex: "none"}} aria-hidden="true"><path d="M5 4h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 4v-4H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" /></svg>
          <Badge n={unreadDms} />
        </Link>
        <Notifications />
        <Account />
      </div>
    </header>
  );
}

export default function NetworkLayout({ children }: { children?: ReactNode }) {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div style={{width: "100%", minHeight: "100vh", background: "#0A0A0B", fontFamily: "Inter, system-ui, sans-serif", color: "#EDEDEF"}}>
      <style>{"body{margin:0;background:#0A0A0B} a{color:#4F5BEA} a:hover{color:#FF6B6F} button{font-family:inherit}"}</style>
      {/* One width for every page, so the header and content never jump between pages. */}
      <div className="pm-sticky">
        <div className="pm-frame" style={{maxWidth: "1240px", margin: "0 auto", padding: "0 40px"}}><NetworkHeader /></div>
      </div>
      <div className="pm-frame" style={{maxWidth: "1240px", margin: "0 auto", padding: "0 40px 64px"}}>
        <Announcement />
        <div key={pathname === "/composer" ? "/feed" : pathname} className="page-enter">{children ?? <Outlet />}</div>
      </div>
    </div>
  );
}

/** Network-wide banner set in Admin → Plans & settings. Closing it hides that message for this browser. */
function Announcement() {
  const [a, setA] = useState<{ text: string; at: number } | null>(null);
  const [closed, setClosed] = useState(() => { try { return localStorage.getItem("pm:announce-closed") ?? ""; } catch { return ""; } });
  useEffect(() => { fetch("/api/announcement").then((r) => r.json()).then((d) => setA(d.announcement)).catch(() => {}); }, []);
  if (!a || closed === String(a.at)) return null;
  const close = () => { setClosed(String(a.at)); try { localStorage.setItem("pm:announce-closed", String(a.at)); } catch { /* private mode */ } };
  return (
    <div role="status" style={{marginTop: "12px", padding: "12px 16px", borderRadius: "12px", background: "#4F5BEA22", color: "#C7CBFF", fontSize: "14px", display: "flex", alignItems: "center", gap: "12px"}}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{flex: "none"}}><path d="M3 10v4a1 1 0 0 0 1 1h2l5 4V5L6 9H4a1 1 0 0 0-1 1Zm13.5 2A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4Z" /></svg>
      <span style={{flex: "1"}}>{a.text}</span>
      <button type="button" aria-label="Close announcement" onClick={close} style={{border: "0", background: "transparent", color: "inherit", cursor: "pointer", fontSize: "18px", lineHeight: "1"}}>×</button>
    </div>
  );
}
