// Owner dashboard: leaderboards. Built from the design's Stats board (exact styles), with stats the Playmn plugin reports.
import { Select } from "../components/select";
import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { BOARD_INFO, Leaderboard } from "../components/leaderboards";
import { PlayersChart } from "../components/players-chart";
import { listServers, type OwnedServer } from "../data/owner";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { loginPath, useSession } from "../lib/session";

type Stats = { boards: string[]; totals: { players: number; playtime: number; blocks: number; mobs: number }; leaderboards: Record<string, { name: string; value: number }[]> };
const LATER = [
  { label: "Island level", icon: "/blob/1bad8c8ff0952b934f4d1310c0375b89.png" },
  { label: "Balance", icon: "/blob/ceda10c5ff43e92720098d902ed85450.png" },
  { label: "Quests done", icon: "/blob/b884de1daa24b6f9aeb4d49e06934ade.png" },
];

function Switch({ on, label, onClick, disabled }: { on: boolean; label: string; onClick?: () => void; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onClick} style={{display: "inline-block", width: "40px", height: "22px", borderRadius: "11px", background: on ? "#4F5BEA" : "#222226", position: "relative", flex: "none", border: "0", padding: "0", cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.5 : 1}}><span style={{position: "absolute", top: "3px", left: on ? "21px" : "3px", width: "16px", height: "16px", borderRadius: "50%", background: "#FFFFFF", transition: "left .15s"}} /></button>;
}

export default function PlaymnOwnerStats() {
  const { user, loaded } = useSession();
  const [servers, setServers] = useState<OwnedServer[] | null>(null);
  const [sid, setSid] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [preview, setPreview] = useState("playtime");
  const [err, setErr] = useState("");
  useEffect(() => { if (user) listServers().then((s) => { setServers(s); setSid((x) => x || s[0]?.id || ""); }).catch(() => setServers([])); }, [user]);
  useEffect(() => { if (sid) { setStats(null); api<Stats>(`/owner/servers/${sid}/stats`).then(setStats).catch((e: Error) => setErr(e.message)); } }, [sid]);
  if (loaded && !user) return <Navigate to={loginPath()} replace />;

  const toggle = (b: string) => {
    if (!stats) return;
    const boards = stats.boards.includes(b) ? stats.boards.filter((x) => x !== b) : [...stats.boards, b];
    setStats({ ...stats, boards });
    api<{ boards: string[] }>(`/owner/servers/${sid}/stats`, { method: "PATCH", body: { boards } }).then((r) => setStats((s) => s && { ...s, boards: r.boards })).catch((e: Error) => setErr(e.message));
  };
  const total = (b: string) => (stats ? BOARD_INFO[b].fmt(stats.totals[b as "playtime" | "blocks" | "mobs"]) : "…");
  const me = avatar(user?.avatar);

  return (
    <main style={{flex: "1", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Stats"}</div>
        {servers && servers.length > 1 && <Select aria-label="Server" value={sid} onChange={setSid} options={servers.map((s) => ({ value: s.id, label: s.name }))} style={{height: "36px", padding: "0 10px", borderRadius: "10px", background: "#121214", border: "1px solid #2A2A2F", color: "#EDEDEF", fontSize: "14px", width: "200px"}} />}
        <img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} /></div>
      <div style={{display: "flex", gap: "4px", padding: "4px", borderRadius: "10px", background: "#121214", alignSelf: "flex-start"}}><Link style={{height: "34px", padding: "0 14px", borderRadius: "8px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "#222226", color: "#EDEDEF"}} to="/owner/stats">{"Leaderboards"}</Link><Link style={{height: "34px", padding: "0 14px", borderRadius: "8px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "transparent", color: "#8E8E96"}} to="/owner/stats/achievements">{"Achievements"}</Link></div>
      {servers && servers.length === 0 ? (
        <div style={{padding: "24px", borderRadius: "16px", background: "#121214", display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap"}}><span style={{flex: "1", fontSize: "14px", color: "#8E8E96"}}>Add a server and install the Playmn plugin to get leaderboards.</span><Link to="/setup" style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", display: "inline-flex", alignItems: "center"}}>Add your server</Link></div>
      ) : (
      <>{sid && <PlayersChart serverId={sid} />}
      <div className="server-cols" style={{display: "flex", gap: "40px", alignItems: "flex-start"}}>
        <div style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px"}}><div>
          <div style={{fontSize: "16px", fontWeight: "600"}}>{"Leaderboards"}</div>
          <div style={{fontSize: "13px", color: "#8E8E96", marginTop: "4px"}}>{"Pick up to 4. Players see them on your Playmn page."}</div>
          {err && <div role="alert" style={{marginTop: "8px", fontSize: "13px", color: "#FF8A5B"}}>{err}</div>}
          {Object.entries(BOARD_INFO).map(([b, info]) => (
            <div key={b} onMouseEnter={() => setPreview(b)} style={{display: "flex", alignItems: "center", gap: "14px", padding: "14px 0", borderTop: "1px solid #19191C"}}>
              <img src={info.icon} alt="" aria-hidden="true" width="22" height="22" style={{width: "22px", height: "22px", flex: "none", imageRendering: "pixelated"}} />
              <div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{info.label}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{"Tracked by the Playmn plugin"}</div></div>
              <span style={{fontSize: "13px", color: "#8E8E96", fontFamily: "'JetBrains Mono', ui-monospace, monospace"}}>{total(b)}</span>
              <Switch on={!!stats?.boards.includes(b)} label={`Show ${info.label}`} onClick={() => toggle(b)} disabled={!stats} />
            </div>))}
          {LATER.map((l) => (
            <div key={l.label} style={{display: "flex", alignItems: "center", gap: "14px", padding: "14px 0", borderTop: "1px solid #19191C", opacity: 0.6}}>
              <img src={l.icon} alt="" aria-hidden="true" width="22" height="22" style={{width: "22px", height: "22px", flex: "none", imageRendering: "pixelated"}} />
              <div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{l.label}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{"Needs a supported plugin (Skyblock / Economy / Quests) · coming later"}</div></div>
              <span style={{fontSize: "13px", color: "#8E8E96", fontFamily: "'JetBrains Mono', ui-monospace, monospace"}}>{"—"}</span>
              <Switch on={false} label={l.label} disabled />
            </div>))}
          <div style={{marginTop: "6px", fontSize: "12px", color: "#8E8E96"}}>{stats ? `${stats.totals.players.toLocaleString("en-US")} players tracked so far. Needs Playmn plugin 0.3.0 or newer.` : " "}</div>
        </div></div>
        <div className="side-col" style={{width: "340px", flex: "none", maxWidth: "100%"}}>
          <div style={{fontSize: "13px", color: "#8E8E96", marginBottom: "10px"}}>{`Preview · ${BOARD_INFO[preview].label}`}</div>
          <Leaderboard board={preview} rows={stats?.leaderboards[preview] ?? []} />
          <div style={{marginTop: "12px", fontSize: "12px", color: "#8E8E96"}}>{"Your Playmn page shows the top 10 of each board you turn on."}</div>
        </div>
      </div></>
      )}
    </main>
  );
}
