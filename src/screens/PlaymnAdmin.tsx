// Super-admin overview: real network numbers from /api/admin/overview, in the design's Overview styles.
// Revenue/plans aren't built yet, so those cards show accounts and sign-ups instead.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { useSession } from "../lib/session";

type Overview = {
  users: number; newUsers: number; reports: number; servers: number; online: number; players: number; posts: number; banned: number; newServers: number; verified: number;
  signups: { d: number; n: number }[];
  offline: { name: string; slug: string; last_seen_at: number | null }[];
  top: { id: string; name: string; slug: string; logo: string | null; players_online: number; last_seen_at: number | null; verified_at: number | null; owner: string }[];
};
const fmt = (n: number) => n.toLocaleString("en-US");
const pill = (c: string) => ({height: "24px", padding: "0 10px", borderRadius: "12px", background: `${c}22`, color: c, fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"} as const);
const GRID = "1.4fr 1fr 1fr 1fr 1fr 90px";
const warn = <svg width="16" height="16" viewBox="0 0 24 24" fill="#FBBF24" style={{flex: "none"}} aria-hidden="true"><path d="M12 3 2 21h20L12 3Zm-1 7h2v5h-2v-5Zm0 7h2v2h-2v-2Z" /></svg>;

function since(t: number | null) {
  if (!t) return "never seen";
  const m = Math.round((Date.now() - t) / 60000);
  return m < 60 ? `offline for ${m} min` : m < 1440 ? `offline for ${Math.round(m / 60)}h` : `offline for ${Math.round(m / 1440)}d`;
}

export default function PlaymnAdmin() {
  const { user } = useSession();
  const [o, setO] = useState<Overview | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { api<Overview>("/admin/overview").then(setO).catch((e: Error) => setErr(e.message)); }, []);
  const me = avatar(user?.avatar);

  // Sign-ups per day for the last 14 days, oldest first.
  const days = Array.from({ length: 14 }, (_, i) => 13 - i).map((d) => ({ d, n: o?.signups.find((x) => x.d === d)?.n ?? 0 }));
  const max = Math.max(1, ...days.map((x) => x.n));
  const label = (d: number) => new Date(Date.now() - d * 864e5).toLocaleDateString("en-US", { day: "numeric" });
  const attention = o ? [
    ...(o.reports > 0 ? [{ text: `${o.reports} reported ${o.reports === 1 ? "post" : "posts"} waiting`, to: "/admin/moderation" }] : []),
    ...o.offline.map((s) => ({ text: `${s.name} ${since(s.last_seen_at)}`, to: "/admin/servers" })),
    ...(o.servers - o.verified > 0 ? [{ text: `${o.servers - o.verified} linked servers not verified yet`, to: "/admin/servers" }] : []),
  ].slice(0, 4) : [];

  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Overview"}</div><img alt="" height="36" src={me.src} style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} width="36" /></div>
      {err && <div role="alert" style={{fontSize: "13px", color: "#FF8A5B"}}>{err}</div>}
      <div className="server-stats" style={{display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px"}}>
        {([["Accounts", o && fmt(o.users), o && `+${o.newUsers} today`], ["Servers", o && fmt(o.servers), o && `+${o.newServers} this month`],
          ["Servers online", o && fmt(o.online), o && `${o.verified} verified`], ["Players online", o && fmt(o.players), o && `${o.posts} posts today`]] as const).map(([k, v, sub]) => (
          <div key={k} style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{k}</span><div style={{marginTop: "10px", fontSize: "28px", fontWeight: "700"}}>{v ?? "—"}</div><div style={{marginTop: "6px", fontSize: "13px", color: "#4ADE80"}}>{sub ?? " "}</div></div>))}
      </div>
      <div className="server-cols" style={{display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "14px", alignItems: "start"}}>
        <div style={{padding: "20px 0 0", borderTop: "1px solid #19191C", minWidth: "0"}}>
          <div style={{display: "flex", alignItems: "center", marginBottom: "14px"}}><span style={{flex: "1", fontSize: "16px", fontWeight: "600"}}>{"Sign-ups"}</span><span style={{fontSize: "12px", color: "#8E8E96"}}>{"Last 14 days · new accounts"}</span></div>
          <div style={{display: "flex", alignItems: "flex-end", gap: "8px", height: "164px"}}>{days.map(({ d, n }) => (
            <div key={d} style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px"}}>
              <span style={{fontSize: "11px", color: "#8E8E96"}}>{n || ""}</span>
              <span title={`${n} sign-ups`} style={{width: "100%", height: `${Math.max(4, Math.round((n / max) * 120))}px`, borderRadius: "6px 6px 0 0", background: d === 0 ? "#4F5BEA" : "#222226", transition: "height .4s"}} />
              <span style={{fontSize: "11px", color: "#8E8E96"}}>{label(d)}</span>
            </div>))}</div>
        </div>
        <div style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}>
          <div style={{fontSize: "16px", fontWeight: "600", marginBottom: "6px"}}>{"Needs attention"}</div>
          {o && attention.length === 0 && <div style={{height: "52px", display: "flex", alignItems: "center", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>All clear.</div>}
          {attention.map((a) => (
            <div key={a.text} style={{height: "52px", display: "flex", alignItems: "center", gap: "12px", borderTop: "1px solid #19191C"}}>{warn}<span style={{flex: "1", fontSize: "14px"}}>{a.text}</span><Link style={{fontSize: "13px", color: "#4F5BEA"}} to={a.to}>{"Open"}</Link></div>))}
          {o && o.banned > 0 && <div style={{height: "52px", display: "flex", alignItems: "center", gap: "12px", borderTop: "1px solid #19191C"}}><span style={{flex: "1", fontSize: "14px", color: "#8E8E96"}}>{`${o.banned} accounts banned`}</span><Link style={{fontSize: "13px", color: "#4F5BEA"}} to="/admin/players">{"Open"}</Link></div>}
        </div>
      </div>
      <div style={{borderRadius: "16px", background: "#121214", overflowX: "auto"}}>
        <div style={{minWidth: "600px"}}>
          <div style={{height: "44px", padding: "0 20px", display: "grid", gridTemplateColumns: GRID, alignItems: "center", fontSize: "12px", color: "#8E8E96"}}><span>{"Top servers"}</span><span>{"Owner"}</span><span>{"Game"}</span><span>{"Badge"}</span><span>{"Players now"}</span><span /></div>
          {o && o.top.length === 0 && <div style={{padding: "20px", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>No linked servers yet.</div>}
          {o?.top.map((s) => { const on = !!s.last_seen_at && Date.now() - s.last_seen_at < 120_000; return (
            <div key={s.id} style={{height: "60px", padding: "0 20px", display: "grid", gridTemplateColumns: GRID, alignItems: "center", fontSize: "14px", borderTop: "1px solid #19191C"}}>
              <span style={{display: "flex", alignItems: "center", gap: "10px", minWidth: "0"}}>{s.logo ? <img alt="" height="28" src={s.logo} style={{width: "28px", height: "28px", flex: "none", objectFit: "contain"}} width="28" /> : <span style={{width: "28px", height: "28px", flex: "none", borderRadius: "7px", background: "#222226", fontSize: "11px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{s.name[0].toUpperCase()}</span>}<span style={{overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{s.name}</span></span>
              <span><Link to={`/u/${s.owner}`} style={{color: "#EDEDEF"}}>{s.owner}</Link></span>
              <span>{"Minecraft"}</span>
              <span>{s.verified_at ? <span style={pill("#4F5BEA")}>{"Verified"}</span> : <span style={pill("#8E8E96")}>{"Unverified"}</span>}</span>
              <span style={{color: on ? "#4ADE80" : "#8E8E96"}}>{on ? fmt(s.players_online) : "Offline"}</span>
              <span><Link to="/admin/servers" style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px"}}>{"Open"}</Link></span>
            </div>); })}
        </div>
      </div>
    </main>
  );
}
