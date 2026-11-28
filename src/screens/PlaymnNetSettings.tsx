// Owner dashboard: network settings. Built from the design's Network board (exact styles where it maps).
import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { NoServer, OwnerHeader, SettingRow, Switch, ownerField, useOwnerServer } from "../components/owner-kit";
import { Select } from "../components/select";
import { MODES } from "../data/ranked";
import { api } from "../lib/api";
import { loginPath, useSession } from "../lib/session";

type Settings = { ranked: boolean; region: string; listed: boolean; events: boolean; forum: boolean };
type Data = { settings: Settings; regions: string[]; stats: { matchesToday: number; players: number; events: number } };

export default function PlaymnNetSettings() {
  const { user, loaded } = useSession();
  const { servers, sid, setSid, server } = useOwnerServer();
  const [d, setD] = useState<Data | null>(null);
  const [saved, setSaved] = useState(false);
  const load = useCallback(() => { if (sid) api<Data>(`/owner/network?server=${sid}`).then(setD).catch(() => {}); }, [sid]);
  useEffect(() => { setD(null); load(); }, [load]);
  if (loaded && !user) return <Navigate to={loginPath()} replace />;
  const set = (patch: Partial<Settings>) => {
    if (!d) return;
    setD({ ...d, settings: { ...d.settings, ...patch } });
    api<Data>(`/owner/network?server=${sid}`, { method: "PUT", body: patch }).then((r) => { setD(r); setSaved(true); setTimeout(() => setSaved(false), 1200); }).catch(load);
  };
  const s = d?.settings;
  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <OwnerHeader title={`Network${server && (servers?.length ?? 0) > 1 ? ` · ${server.name}` : ""}`} servers={servers} sid={sid} setSid={setSid} extra={saved && <span role="status" style={{fontSize: "13px", color: "#4ADE80"}}>Saved</span>} />
      {servers && servers.length === 0 ? <NoServer what="choose how it joins the Playmn network" /> : s && d && (
      <div className="server-cols" style={{display: "grid", gridTemplateColumns: "1fr 320px", gap: "40px", alignItems: "start"}}>
        <div style={{minWidth: "0"}}>
          <div style={{fontSize: "16px", fontWeight: "600", marginBottom: "4px"}}>{"Ranked"}</div>
          <SettingRow title="Host ranked matches" hint="Your duels count for Playmn tiers on every server"><Switch label="Host ranked matches" on={s.ranked} onChange={(v) => set({ ranked: v })} /></SettingRow>
          <SettingRow title="Region" hint="Shown to players picking where to play"><Select aria-label="Region" value={s.region} onChange={(v) => set({ region: v })} options={d.regions} style={{...ownerField, width: "170px"}} /></SettingRow>
          <SettingRow title="Modes" hint="Report results with /playmn match <winner> <loser> <mode>">
            <div style={{display: "flex", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end", maxWidth: "300px"}}>{MODES.filter((m) => m.id !== "Overall").map((m) => <span key={m.id} style={{height: "30px", padding: "0 10px", borderRadius: "8px", background: "#19191C", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "6px"}}><img src={m.icon} alt="" width="16" height="16" style={{imageRendering: "pixelated"}} />{m.id}</span>)}</div>
          </SettingRow>
          <div style={{fontSize: "16px", fontWeight: "600", margin: "28px 0 4px"}}>{"Network"}</div>
          <SettingRow title="Shared Playmn login" hint="Required on all network servers"><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Required"}</span></SettingRow>
          <SettingRow title="Show on network home" hint="Listed on playmn.app. Off = only people with your link find you"><Switch label="Show on network home" on={s.listed} onChange={(v) => set({ listed: v })} /></SettingRow>
          <SettingRow title="Host events" hint="Run tournaments on your server and list them on /events"><Switch label="Host events" on={s.events} onChange={(v) => set({ events: v })} /></SettingRow>
          <SettingRow title="Forum section" hint="Your own section in the network forum"><Switch label="Forum section" on={s.forum} onChange={(v) => set({ forum: v })} /></SettingRow>
        </div>
        <div className="side-col" style={{padding: "20px", borderRadius: "16px", background: "#121214"}}>
          <div style={{fontSize: "16px", fontWeight: "600", marginBottom: "6px"}}>{"Ranked status"}</div>
          {([["Matches today", d.stats.matchesToday], ["Ranked players · 7 days", d.stats.players], ["Live events", d.stats.events]] as const).map(([k, v]) => (
            <div key={k} style={{display: "flex", justifyContent: "space-between", padding: "12px 0", borderTop: "1px solid #19191C", fontSize: "14px"}}><span style={{color: "#8E8E96"}}>{k}</span><b>{v.toLocaleString("en-US")}</b></div>))}
        </div>
      </div>)}
    </main>
  );
}
