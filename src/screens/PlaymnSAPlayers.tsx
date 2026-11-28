// Super-admin: every Playmn account, with network bans. Built from the design's admin Players board (exact styles), with /api/admin/players.
import { Select } from "../components/select";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { useSession } from "../lib/session";

type Player = {
  id: string; name: string; discord: string | null; avatar: string | null; joinedAt: number; admin: boolean; banned: boolean;
  bannedUntil: number | null; banReason: string | null; lastSeen: number | null; posts: number; servers: number;
};
const FILTERS = ["All", "Banned", "Admins", "Server owners"] as const;
const GRID = "1.4fr 1.1fr 0.8fr 0.9fr 1.2fr 180px";
const REASONS = ["Cheating", "Boosting in ranked", "Selling accounts", "Scam", "Harassment", "Spam"];
const LENGTHS: [string, number | null][] = [["1 day", 1], ["7 days", 7], ["30 days", 30], ["90 days", 90], ["Permanent", null]];
const pill = (c: string): CSSProperties => ({height: "24px", padding: "0 10px", borderRadius: "12px", background: `${c}22`, color: c, fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"});
const small: CSSProperties = {height: "32px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", fontFamily: "inherit"};
const field: CSSProperties = {height: "44px", padding: "0 14px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", display: "flex", alignItems: "center", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0", width: "100%", boxSizing: "border-box"};
const fmt = (n: number) => n.toLocaleString("en-US");

function ago(t: number | null) {
  if (!t) return "Never";
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 60) return m < 2 ? "Just now" : `${m}m ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
}

export default function PlaymnSAPlayers() {
  const { user } = useSession();
  const [players, setPlayers] = useState<Player[] | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState(REASONS[0]);
  const [days, setDays] = useState<number | null>(30);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const load = useCallback(() => api<{ players: Player[] }>(`/admin/players?q=${encodeURIComponent(q)}`).then((r) => setPlayers(r.players)).catch((e: Error) => setMsg({ text: e.message, ok: false })), [q]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);

  const list = players ?? [];
  const shown = list.filter((p) => filter === "All" || (filter === "Banned" && p.banned) || (filter === "Admins" && p.admin) || (filter === "Server owners" && p.servers > 0));
  const picked = list.find((p) => p.name.toLowerCase() === target.trim().toLowerCase());
  const day = Date.now() - 864e5;

  const ban = () => {
    setMsg(null);
    if (!picked) return setMsg({ text: "Pick a player from the list, or type their exact name.", ok: false });
    if (!confirm(`Ban ${picked.name} on every Playmn server${days ? ` for ${days} days` : " permanently"}?`)) return;
    api(`/admin/players/${picked.id}/ban`, { body: { reason, days } }).then(() => { setMsg({ text: `${picked.name} is banned.`, ok: true }); load(); })
      .catch((e: Error) => setMsg({ text: e.message, ok: false }));
  };
  const unban = (p: Player) => {
    if (!confirm(`Lift ${p.name}'s ban?`)) return;
    api(`/admin/players/${p.id}/ban`, { method: "DELETE" }).then(() => { setMsg({ text: `${p.name} is unbanned.`, ok: true }); load(); }).catch((e: Error) => setMsg({ text: e.message, ok: false }));
  };
  const me = avatar(user?.avatar);
  const stats: [string, string, string, string][] = [
    ["Accounts", fmt(list.length), `+${list.filter((p) => p.joinedAt > day).length} today`, "#4ADE80"],
    ["Discord linked", list.length ? `${Math.round((list.filter((p) => p.discord).length / list.length) * 100)}%` : "—", "of accounts", "#8E8E96"],
    ["Banned", fmt(list.filter((p) => p.banned).length), "network bans", "#8E8E96"],
    ["Server owners", fmt(list.filter((p) => p.servers > 0).length), "own a server", "#8E8E96"],
  ];

  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Players"}</div><img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} /></div>
      <div className="server-stats" style={{display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px"}}>{stats.map(([k, v, sub, c]) => (
        <div key={k} style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{k}</span><div style={{marginTop: "10px", fontSize: "28px", fontWeight: "700"}}>{v}</div><div style={{marginTop: "6px", fontSize: "13px", color: c}}>{sub}</div></div>))}</div>
      <div style={{display: "flex", gap: "10px", flexWrap: "wrap"}}>
        <label style={{flex: "1", minWidth: "220px", height: "42px", padding: "0 14px", borderRadius: "10px", background: "#121214", display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", color: "#8E8E96"}}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input className="design-input" aria-label="Search by name or Discord" placeholder="Search by name or Discord" value={q} onChange={(e) => setQ(e.target.value)} style={{flex: "1", minWidth: "0", background: "transparent", border: "0", outline: "0", color: "#EDEDEF", fontSize: "14px", fontFamily: "inherit"}} />
        </label>
        <div role="tablist" style={{display: "flex", gap: "6px", flexWrap: "wrap"}}>{FILTERS.map((f) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} style={{height: "42px", padding: "0 14px", borderRadius: "10px", fontSize: "14px", display: "flex", alignItems: "center", background: filter === f ? "#222226" : "#121214", color: filter === f ? "#EDEDEF" : "#8E8E96", border: "0", cursor: "pointer", fontFamily: "inherit"}}>{f}</button>))}</div>
      </div>
      <div className="server-cols" style={{display: "grid", gridTemplateColumns: "1fr 340px", gap: "14px", alignItems: "start"}}>
        <div style={{borderRadius: "16px", background: "#121214", overflowX: "auto"}}>
          <div style={{minWidth: "680px"}}>
            <div style={{height: "44px", padding: "0 20px", display: "grid", gridTemplateColumns: GRID, alignItems: "center", fontSize: "12px", color: "#8E8E96"}}><span>{"Player"}</span><span>{"Discord"}</span><span>{"Last seen"}</span><span>{"Status"}</span><span>{"Reason"}</span><span /></div>
            {players && shown.length === 0 && <div style={{padding: "20px", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>No players match.</div>}
            {shown.map((p) => { const av = avatar(p.avatar); return (
              <div key={p.id} style={{height: "60px", padding: "0 20px", display: "grid", gridTemplateColumns: GRID, alignItems: "center", fontSize: "14px", borderTop: "1px solid #19191C"}}>
                <span style={{display: "flex", alignItems: "center", gap: "10px", minWidth: "0"}}><img src={av.src} alt="" width="28" height="28" style={{width: "28px", height: "28px", flex: "none", borderRadius: "4px", ...av.style}} /><span style={{overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{p.name}</span></span>
                <span style={{color: p.discord ? "#EDEDEF" : "#8E8E96", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{p.discord ?? "—"}</span>
                <span style={{color: "#8E8E96"}}>{ago(p.lastSeen)}</span>
                <span>{p.banned ? <span style={pill("#FF8A5B")}>{"Banned"}</span> : p.admin ? <span style={pill("#4F5BEA")}>{"Admin"}</span> : <span style={pill("#4ADE80")}>{"Active"}</span>}</span>
                <span style={{fontSize: "13px", color: "#8E8E96", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}} title={p.banReason ?? ""}>{p.banned ? `${p.banReason}${p.bannedUntil ? ` · until ${new Date(p.bannedUntil).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : ""}` : "—"}</span>
                <span style={{display: "flex", gap: "6px"}}>
                  <Link to={`/u/${p.name}`} style={small}>{"View"}</Link>
                  {p.banned ? <button type="button" onClick={() => unban(p)} style={small}>{"Unban"}</button>
                    : !p.admin && <button type="button" onClick={() => { setTarget(p.name); setMsg(null); }} style={{...small, boxShadow: picked?.id === p.id ? "inset 0 0 0 1px #4F5BEA" : undefined}}>{"Ban"}</button>}
                </span>
              </div>); })}
          </div>
        </div>
        <form className="side-col" onSubmit={(e) => { e.preventDefault(); ban(); }} style={{padding: "20px 0 0", borderTop: "1px solid #19191C", minWidth: "0"}}>
          <div style={{fontSize: "16px", fontWeight: "600", marginBottom: "12px"}}>{"Network ban"}</div>
          <div style={{display: "flex", flexDirection: "column", gap: "12px"}}>
            <label style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Player"}</span><input className="design-input" list="ban-players" value={target} placeholder="Name" onChange={(e) => setTarget(e.target.value)} style={field} /><datalist id="ban-players">{list.filter((p) => !p.banned && !p.admin).map((p) => <option key={p.id} value={p.name} />)}</datalist></label>
            <label style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Reason"}</span><Select aria-label="Reason" value={reason} onChange={setReason} options={REASONS} style={field} /></label>
            <label style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Length"}</span><Select aria-label="Length" value={days == null ? "" : String(days)} onChange={(v) => setDays(v ? Number(v) : null)} options={LENGTHS.map(([t, d]) => ({ value: d == null ? "" : String(d), label: t }))} style={field} /></label>
            <div style={{padding: "12px", borderRadius: "10px", background: "#19191C", fontSize: "13px", color: "#8E8E96"}}>{"Signs them out everywhere and blocks the Playmn account from signing in, posting and messaging until the ban ends."}</div>
            <button type="submit" style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", display: "flex", justifyContent: "center", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", fontFamily: "inherit"}}>{"Ban on all servers"}</button>
            {msg && <div role="status" style={{fontSize: "13px", color: msg.ok ? "#4ADE80" : "#FF8A5B"}}>{msg.text}</div>}
          </div>
        </form>
      </div>
    </main>
  );
}
