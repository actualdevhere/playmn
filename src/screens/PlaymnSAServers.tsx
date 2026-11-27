// Super-admin: every server on Playmn. Built from the design's admin Servers board (exact styles), with /api/admin/servers.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { useSession } from "../lib/session";

type AdminServer = {
  id: string; name: string; slug: string; logo: string | null; owner: string; connected: boolean; online: boolean; playersOnline: number;
  version: string | null; platform: string | null; verified: boolean; hidden: boolean; suspended: boolean; lastSeen: number | null; createdAt: number;
};
const FILTERS = ["All", "Online", "Offline", "Unverified", "Hidden", "Suspended"] as const;
const GRID = "1.6fr 1fr 0.8fr 0.9fr 0.9fr 1fr 40px";
const pill = (c: string): CSSProperties => ({height: "24px", padding: "0 10px", borderRadius: "12px", background: `${c}22`, color: c, fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"});
const btn: CSSProperties = {height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "flex", justifyContent: "center", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", fontFamily: "inherit"};

function ago(t: number | null) {
  if (!t) return "Never";
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 2) return "Just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
}
function status(s: AdminServer): [string, string] {
  if (s.suspended) return ["Suspended", "#FF8A5B"];
  if (!s.connected) return ["Not linked", "#8E8E96"];
  return s.online ? ["Online", "#4ADE80"] : ["Offline", "#FF8A5B"];
}
function Logo({ s, size }: { s: AdminServer; size: number }) {
  return s.logo ? <img src={s.logo} alt="" width={size} height={size} style={{width: `${size}px`, height: `${size}px`, flex: "none", objectFit: "contain"}} />
    : <span style={{width: `${size}px`, height: `${size}px`, flex: "none", borderRadius: `${size / 4}px`, background: "#222226", fontSize: `${Math.round(size * 0.4)}px`, fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{s.name[0].toUpperCase()}</span>;
}

export default function PlaymnSAServers() {
  const { user } = useSession();
  const [servers, setServers] = useState<AdminServer[] | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [sel, setSel] = useState<string | null>(null);
  const [err, setErr] = useState("");

  const load = useCallback(() => api<{ servers: AdminServer[] }>(`/admin/servers?q=${encodeURIComponent(q)}`).then((r) => setServers(r.servers)).catch((e: Error) => setErr(e.message)), [q]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);

  const shown = (servers ?? []).filter((s) => filter === "All" || (filter === "Online" && s.online) || (filter === "Offline" && s.connected && !s.online)
    || (filter === "Unverified" && !s.verified) || (filter === "Hidden" && s.hidden) || (filter === "Suspended" && s.suspended));
  const cur = shown.find((s) => s.id === sel) ?? shown[0];
  const patch = (s: AdminServer, body: Partial<Record<"hidden" | "suspended" | "verified", boolean>>, ask?: string) => {
    if (ask && !confirm(ask)) return;
    setErr("");
    api(`/admin/servers/${s.id}`, { method: "PATCH", body }).then(load).catch((e: Error) => setErr(e.message));
  };
  const me = avatar(user?.avatar);

  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Servers"}</div><img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} /></div>
      <div style={{display: "flex", gap: "10px", flexWrap: "wrap"}}>
        <label style={{flex: "1", minWidth: "220px", height: "42px", padding: "0 14px", borderRadius: "10px", background: "#121214", display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", color: "#8E8E96"}}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input className="design-input" aria-label="Search servers or owners" placeholder="Search servers or owners" value={q} onChange={(e) => setQ(e.target.value)} style={{flex: "1", minWidth: "0", background: "transparent", border: "0", outline: "0", color: "#EDEDEF", fontSize: "14px", fontFamily: "inherit"}} />
        </label>
        <div role="tablist" style={{display: "flex", gap: "6px", flexWrap: "wrap"}}>{FILTERS.map((f) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} style={{height: "42px", padding: "0 14px", borderRadius: "10px", fontSize: "14px", display: "flex", alignItems: "center", background: filter === f ? "#222226" : "#121214", color: filter === f ? "#EDEDEF" : "#8E8E96", border: "0", cursor: "pointer", fontFamily: "inherit"}}>{f}</button>))}</div>
      </div>
      {err && <div role="alert" style={{fontSize: "13px", color: "#FF8A5B"}}>{err}</div>}
      <div className="server-cols" style={{display: "grid", gridTemplateColumns: "1fr 340px", gap: "14px", alignItems: "start"}}>
        <div style={{borderRadius: "16px", background: "#121214", overflowX: "auto"}}>
          <div style={{minWidth: "640px"}}>
            <div style={{height: "44px", padding: "0 20px", display: "grid", gridTemplateColumns: GRID, alignItems: "center", fontSize: "12px", color: "#8E8E96"}}><span>{"Server"}</span><span>{"Owner"}</span><span>{"Online"}</span><span>{"Status"}</span><span>{"Last seen"}</span><span>{"Badge"}</span><span /></div>
            {servers && shown.length === 0 && <div style={{padding: "20px", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>No servers match.</div>}
            {shown.map((s) => { const [st, c] = status(s); const on = cur?.id === s.id; return (
              <div key={s.id} onClick={() => setSel(s.id)} style={{height: "60px", padding: "0 20px", display: "grid", gridTemplateColumns: GRID, alignItems: "center", fontSize: "14px", borderTop: "1px solid #19191C", cursor: "pointer", background: on ? "#19191C" : "transparent"}}>
                <span style={{display: "flex", alignItems: "center", gap: "10px", minWidth: "0"}}><Logo s={s} size={28} /><span style={{overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{s.name}</span>{s.hidden && <span title="Hidden from network" style={{fontSize: "11px", color: "#8E8E96"}}>hidden</span>}</span>
                <span><Link to={`/u/${s.owner}`} onClick={(e) => e.stopPropagation()} style={{color: "#EDEDEF"}}>{s.owner}</Link></span>
                <span>{s.playersOnline}</span>
                <span><span style={pill(c)}>{st}</span></span>
                <span style={{color: "#8E8E96"}}>{ago(s.lastSeen)}</span>
                <span>{s.verified ? <span style={pill("#4F5BEA")}>{"Verified"}</span>
                  : <button type="button" onClick={(e) => { e.stopPropagation(); patch(s, { verified: true }); }} style={{...btn, display: "inline-flex", height: "32px", padding: "0 12px"}}>{"Verify"}</button>}</span>
                <span style={{color: "#8E8E96"}}>›</span>
              </div>); })}
          </div>
        </div>
        {cur && (() => { const [st, c] = status(cur); return (
          <div className="side-col" style={{padding: "20px 0 0", borderTop: "1px solid #19191C", minWidth: "0"}}>
            <div style={{display: "flex", alignItems: "center", gap: "12px"}}>
              <Logo s={cur} size={44} />
              <div style={{flex: "1", minWidth: "0"}}><div style={{fontWeight: "500"}}>{cur.name}</div><div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{`Owner ${cur.owner} · ${cur.slug}.playmn.app`}</div></div>
              <span style={pill(c)}>{st}</span>
            </div>
            <div style={{marginTop: "16px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px 8px"}}>
              {[["Last seen", ago(cur.lastSeen)], ["Version", cur.version ?? "—"], ["Players now", String(cur.playersOnline)], ["Added", new Date(cur.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })]].map(([k, v]) => (
                <div key={k} style={{padding: "4px 0 4px 12px", boxShadow: "inset 1px 0 0 #222226"}}><span style={{fontSize: "12px", color: "#8E8E96"}}>{k}</span><div style={{marginTop: "4px", fontSize: "15px", fontWeight: "600"}}>{v}</div></div>))}
            </div>
            <div style={{marginTop: "14px", display: "flex", flexDirection: "column", gap: "8px"}}>
              {cur.connected && !cur.suspended && <Link to={`/server/${cur.slug}`} style={btn}>{"Open server page"}</Link>}
              <Link to={`/messages?to=${encodeURIComponent(cur.owner)}`} style={btn}>{"Message owner"}</Link>
              <button type="button" onClick={() => patch(cur, { hidden: !cur.hidden })} style={btn}>{cur.hidden ? "Show on network" : "Hide from network"}</button>
              {cur.verified && <button type="button" onClick={() => patch(cur, { verified: false })} style={btn}>{"Remove verified badge"}</button>}
              {cur.suspended
                ? <button type="button" onClick={() => patch(cur, { suspended: false })} style={{...btn, background: "#4ADE8022", color: "#4ADE80"}}>{"Lift suspension"}</button>
                : <button type="button" onClick={() => patch(cur, { suspended: true }, `Suspend ${cur.name}? It disappears from Playmn until you lift it.`)} style={{...btn, background: "#FF8A5B22", color: "#FF8A5B"}}>{"Suspend server"}</button>}
            </div>
          </div>); })()}
      </div>
    </main>
  );
}
