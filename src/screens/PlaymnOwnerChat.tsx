// Owner dashboard: chat settings for the Playmn plugin's chat bridge. Built from the design's Chat board (exact styles).
import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { Select } from "../components/select";
import { listServers, type OwnedServer } from "../data/owner";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { loginPath, useSession } from "../lib/session";

type Settings = { global: boolean; live: boolean; web: boolean; links: "everyone" | "staff" | "off"; slow: number; words: string[] };
const row: CSSProperties = {display: "flex", alignItems: "center", gap: "16px", padding: "16px 0", borderTop: "1px solid #19191C"};
const field: CSSProperties = {height: "38px", padding: "0 12px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", display: "flex", alignItems: "center", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0", boxSizing: "border-box"};

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} style={{display: "inline-block", width: "40px", height: "22px", borderRadius: "11px", background: on ? "#4F5BEA" : "#222226", position: "relative", flex: "none", border: "0", padding: "0", cursor: "pointer"}}><span style={{position: "absolute", top: "3px", left: on ? "21px" : "3px", width: "16px", height: "16px", borderRadius: "50%", background: "#FFFFFF", transition: "left .15s"}} /></button>;
}
function Line({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return <div style={row}><div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{title}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{hint}</div></div>{children}</div>;
}

export default function PlaymnOwnerChat() {
  const { user, loaded } = useSession();
  const [apiError, setApiError] = useState("");
  const [servers, setServers] = useState<OwnedServer[] | null>(null);
  const [sid, setSid] = useState("");
  const [s, setS] = useState<Settings | null>(null);
  const [today, setToday] = useState(0);
  const [word, setWord] = useState("");
  const [saved, setSaved] = useState("");
  const load = useCallback(() => { if (sid) api<{ settings: Settings; today: number }>(`/owner/chat?server=${sid}`).then((r) => { setS(r.settings); setToday(r.today); }).catch((error: Error) => setApiError(error.message)); }, [sid]);
  useEffect(() => { if (user) listServers().then((x) => { setServers(x); setSid((v) => v || x[0]?.id || ""); }).catch(() => setServers([])); }, [user]);
  useEffect(() => { setS(null); load(); }, [load]);
  if (loaded && !user) return <Navigate to={loginPath()} replace />;
  const server = servers?.find((x) => x.id === sid);
  const update = (patch: Partial<Settings>) => {
    if (!s) return;
    setS({ ...s, ...patch });
    api<{ settings: Settings }>(`/owner/chat?server=${sid}`, { method: "PUT", body: patch }).then((r) => { setS(r.settings); setSaved("Saved"); setTimeout(() => setSaved(""), 1200); }).catch((error: Error) => { load(); setApiError(error.message); });
  };
  const addWord = () => { const w = word.trim().toLowerCase(); if (w && s && !s.words.includes(w)) update({ words: [...s.words, w] }); setWord(""); };
  const me = avatar(user?.avatar);

  return (
    <main style={{flex: "1", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      {apiError && <div role="alert" style={{color: "#FF8A5B", fontSize: "13px"}}>{apiError}</div>}
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Chat"}</div>
        {saved && <span role="status" style={{fontSize: "13px", color: "#4ADE80"}}>{saved}</span>}
        {servers && servers.length > 1 && <Select aria-label="Server" value={sid} onChange={setSid} options={servers.map((x) => ({ value: x.id, label: x.name }))} style={{...field, height: "40px", width: "200px"}} />}
        <img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} /></div>
      {servers && servers.length === 0 ? <div style={{padding: "24px", borderRadius: "16px", background: "#121214", fontSize: "14px", color: "#8E8E96"}}>Add a server first. <Link to="/setup" style={{color: "#4F5BEA"}}>Add your server</Link></div> : s && (
      <div style={{maxWidth: "760px"}}>
        <div style={{display: "flex", alignItems: "baseline", marginBottom: "4px"}}><div style={{flex: "1", fontSize: "16px", fontWeight: "600"}}>{"Settings"}</div><span style={{fontSize: "12px", color: "#8E8E96"}}>{`${today} messages in the last 24h${server ? ` · ` : ""}`}{server && <Link to={`/server/${server.slug}`} style={{color: "#8E8E96", textDecoration: "underline"}}>{"see it live"}</Link>}</span></div>
        <Line title="Join global chat" hint="Your players see /g and can talk to every Playmn server"><Switch label="Join global chat" on={s.global} onChange={(v) => update({ global: v })} /></Line>
        <Line title="Show live chat on your site" hint="Your in-game chat appears on your Playmn page and app"><Switch label="Show live chat on your site" on={s.live} onChange={(v) => update({ live: v })} /></Line>
        <Line title="Players can chat from the web" hint="Shown as [Web] in game"><Switch label="Players can chat from the web" on={s.web && s.live} onChange={(v) => update({ web: v })} /></Line>
        <Line title="Links in chat" hint="Playmn blocks scam links in global chat always">
          <Select aria-label="Links in chat" value={s.links} onChange={(v) => update({ links: v as Settings["links"] })} options={[{ value: "everyone", label: "Everyone" }, { value: "staff", label: "Staff only" }, { value: "off", label: "Nobody" }]} style={{...field, width: "150px"}} />
        </Line>
        <Line title="Slow mode" hint="Seconds between messages per player (web chat)">
          <Select aria-label="Slow mode" value={String(s.slow)} onChange={(v) => update({ slow: Number(v) })} options={[{ value: "0", label: "Off" }, ...[3, 5, 10, 30].map((n) => ({ value: String(n), label: `${n} seconds` }))]} style={{...field, width: "150px"}} />
        </Line>
        <div style={{...row, flexDirection: "column", alignItems: "stretch", gap: "12px"}}>
          <div style={{display: "flex", alignItems: "center", gap: "16px"}}><div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{"Blocked words"}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{"Your own list, on top of the Playmn filter. Shown as ****."}</div></div><span style={{...field, color: "#8E8E96"}}>{`${s.words.length} word${s.words.length === 1 ? "" : "s"}`}</span></div>
          <form onSubmit={(e) => { e.preventDefault(); addWord(); }} style={{display: "flex", gap: "8px"}}><input className="design-input" aria-label="Add a blocked word" placeholder="Add a word" value={word} maxLength={30} onChange={(e) => setWord(e.target.value)} style={{...field, flex: "1"}} /><button type="submit" disabled={!word.trim()} style={{height: "38px", padding: "0 14px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", border: "0", cursor: "pointer", fontFamily: "inherit", opacity: word.trim() ? 1 : 0.5}}>{"Add"}</button></form>
          {s.words.length > 0 && <div style={{display: "flex", flexWrap: "wrap", gap: "6px"}}>{s.words.map((w) => (
            <span key={w} style={{height: "30px", padding: "0 6px 0 10px", borderRadius: "8px", background: "#19191C", fontSize: "13px", display: "inline-flex", alignItems: "center", gap: "6px"}}>{w}<button type="button" aria-label={`Remove ${w}`} onClick={() => update({ words: s.words.filter((x) => x !== w) })} style={{width: "20px", height: "20px", border: "0", background: "transparent", color: "#8E8E96", cursor: "pointer", fontSize: "15px"}}>{"×"}</button></span>))}</div>}
        </div>
        <div style={{marginTop: "16px", fontSize: "12px", color: "#8E8E96"}}>{"Mutes from your staff apply on your server. Playmn network mutes and bans apply everywhere. Needs Playmn plugin 0.5.0 or newer."}</div>
      </div>
      )}
    </main>
  );
}
