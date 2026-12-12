// Owner dashboard: safety sharing with Playmn, and the "Safe server" badge. Built from the design's Safety board.
import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { NoServer, OwnerHeader, SettingRow, Switch, useOwnerServer } from "../components/owner-kit";
import { api } from "../lib/api";
import { loginPath, useSession } from "../lib/session";

type Settings = { words: boolean; bans: boolean; anticheat: boolean; alts: boolean; filter: boolean; warn: boolean };
type Data = { settings: Settings; safe: boolean; stats: { words: number; bannedPlayers: number; flagged: number } };
const SHARE: [keyof Settings, string, string][] = [
  ["words", "Blocked words and links", "Words and scam links your staff block are suggested to the network filter"],
  ["bans", "Ban patterns", "Playmn sees that a player was banned here and why. Never chat logs."],
  ["anticheat", "Anti-cheat flags", "From Vulcan, Grim or Matrix. Used for ranked integrity."],
  ["alts", "Alt detection", "Hashed IP and device only. Raw data never leaves your server."],
];
const USE: [keyof Settings, string, string][] = [
  ["filter", "Network word filter", "Updated as servers report new scams"],
  ["warn", "Warn staff about risky players", "In game, staff get a heads-up when a player muted on Playmn or held by ranked integrity joins"],
];

export default function PlaymnOwnerSafety() {
  const { user, loaded } = useSession();
  const [apiError, setApiError] = useState("");
  const { servers, sid, setSid, server } = useOwnerServer();
  const [d, setD] = useState<Data | null>(null);
  const load = useCallback(() => { if (sid) api<Data>(`/owner/safety?server=${sid}`).then(result => { setD(result); }).catch((error: Error) => setApiError(error.message)); }, [sid]);
  useEffect(() => { setD(null); load(); }, [load]);
  if (loaded && !user) return <Navigate to={loginPath()} replace />;
  const set = (k: keyof Settings, v: boolean) => { if (!d) return; setD({ ...d, settings: { ...d.settings, [k]: v } }); api<Data>(`/owner/safety?server=${sid}`, { method: "PUT", body: { [k]: v } }).then(setD).catch((error: Error) => { load(); setApiError(error.message); }); };
  const sharing = d ? SHARE.filter(([k]) => d.settings[k]).length : 0;
  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      {apiError && <div role="alert" style={{color: "#FF8A5B", fontSize: "13px"}}>{apiError}</div>}
      <OwnerHeader title="Safety" servers={servers} sid={sid} setSid={setSid} />
      {servers && servers.length === 0 ? <NoServer what="set up safety" /> : d && (
      <div className="server-cols" style={{display: "grid", gridTemplateColumns: "1fr 320px", gap: "40px", alignItems: "start"}}>
        <div style={{minWidth: "0"}}>
          <div style={{fontSize: "16px", fontWeight: "600", marginBottom: "4px"}}>{"Share with Playmn"}</div>
          {SHARE.map(([k, t, h]) => <SettingRow key={k} title={t} hint={h}><Switch label={t} on={d.settings[k]} onChange={(v) => set(k, v)} /></SettingRow>)}
          <div style={{fontSize: "16px", fontWeight: "600", margin: "28px 0 4px"}}>{"Use from Playmn"}</div>
          {USE.map(([k, t, h]) => <SettingRow key={k} title={t} hint={h}><Switch label={t} on={d.settings[k]} onChange={(v) => set(k, v)} /></SettingRow>)}
          <SettingRow title="Network bans" hint="Players banned on Playmn can't join your server (plugin setting enforce-network-bans)"><span style={{fontSize: "13px", color: "#4ADE80"}}>{"Always on"}</span></SettingRow>
        </div>
        <div className="side-col" style={{padding: "20px", borderRadius: "16px", background: d.safe ? "linear-gradient(160deg, #4ADE8022, #121214 60%)" : "#121214", display: "flex", flexDirection: "column", gap: "12px"}}>
          <div style={{display: "flex", alignItems: "center", gap: "12px"}}>
            <span style={{width: "40px", height: "40px", borderRadius: "10px", background: d.safe ? "#4ADE80" : "#222226", display: "flex", alignItems: "center", justifyContent: "center", flex: "none"}}><svg width="20" height="20" viewBox="0 0 24 24" fill={d.safe ? "#0A0A0B" : "#8E8E96"} aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Zm-1.2 13.6-3.4-3.4 1.4-1.4 2 2 4.6-4.6 1.4 1.4-6 6Z" /></svg></span>
            <div><div style={{fontSize: "15px", fontWeight: "600"}}>{`${server?.name ?? ""} · Safe server`}</div><div style={{fontSize: "12px", color: d.safe ? "#4ADE80" : "#8E8E96"}}>{d.safe ? "Shown on your listing" : "Not earned yet"}</div></div>
          </div>
          {([["Sharing", `${sharing} / 4 on`], ["Your blocked words", String(d.stats.words)], ["Banned players seen here", String(d.stats.bannedPlayers)], ["Ranked matches held", String(d.stats.flagged)]] as const).map(([k, v]) => (
            <div key={k} style={{display: "flex", justifyContent: "space-between", padding: "10px 0", borderTop: "1px solid #19191C", fontSize: "14px"}}><span style={{color: "#8E8E96"}}>{k}</span><b>{v}</b></div>))}
          <div style={{fontSize: "12px", color: "#8E8E96"}}>{"Keep 3 of 4 sharing options on to keep the badge."}</div>
        </div>
      </div>)}
    </main>
  );
}
