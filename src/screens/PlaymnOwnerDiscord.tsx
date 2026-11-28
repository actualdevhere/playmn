// Owner dashboard: Discord. Built from the design's Discord board; posts go out through channel webhooks (no bot needed).
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link, Navigate } from "react-router-dom";
import { Select } from "../components/select";
import { listServers, type OwnedServer } from "../data/owner";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { loginPath, useSession } from "../lib/session";

type Hook = { channel: string; guild: string; updatedAt: number };
const KINDS = [
  { kind: "events", title: "Events", hint: "New cups and tournaments, with start time and prizes" },
  { kind: "seasons", title: "Seasons", hint: "When you announce a season" },
  { kind: "store", title: "Store purchases", hint: "Public thank-you when an item is delivered" },
] as const;
const LATER = [
  { title: "Playmn verified role", hint: "Everyone who linked Discord to Playmn" },
  { title: "Tier roles", hint: "HT1–LT5 per mode, updated after each match" },
  { title: "Store rank roles", hint: "VIP, MVP… given when bought" },
  { title: "Ranked results", hint: "Matches played on your server" },
];
const field: CSSProperties = {height: "38px", padding: "0 12px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "13px", color: "#EDEDEF", fontFamily: "inherit", outline: "0", width: "100%", boxSizing: "border-box"};
const btn: CSSProperties = {height: "38px", padding: "0 14px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "13px", fontWeight: "500", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap"};
const discordLogo = <svg width="20" height="20" viewBox="0 0 24 24" fill="#FFF" aria-hidden="true"><path d="M19.27 5.33C17.94 4.71 16.5 4.26 15 4l-.6 1.1a16 16 0 0 0-4.8 0L9 4c-1.5.26-2.93.71-4.27 1.33C2 9.4 1.27 13.36 1.64 17.28c1.8 1.32 3.53 2.12 5.24 2.65l1.1-1.76c-.6-.22-1.14-.5-1.66-.8l.4-.3c3.44 1.57 7.15 1.57 10.55 0l.4.3c-.52.3-1.07.58-1.65.8l1.1 1.76c1.71-.53 3.44-1.33 5.24-2.65.44-4.53-.73-8.46-3.1-11.95ZM8.52 14.91c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12 1.9.96 1.89 2.12c0 1.17-.84 2.12-1.89 2.12Zm6.97 0c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12 1.9.96 1.89 2.12c0 1.17-.83 2.12-1.89 2.12Z" /></svg>;

function Row({ title, hint, hook, onSave, onTest }: { title: string; hint: string; hook?: Hook; onSave: (url: string | null) => Promise<void>; onTest: () => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [url, setUrl] = useState("");
  const [state, setState] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const run = (p: Promise<void>, okText: string) => { setBusy(true); setState(null); p.then(() => { setState({ text: okText, ok: true }); setEditing(false); setUrl(""); }).catch((e: Error) => setState({ text: e.message, ok: false })).finally(() => setBusy(false)); };
  return (
    <div style={{padding: "14px 0", borderTop: "1px solid #19191C", display: "flex", flexDirection: "column", gap: "10px"}}>
      <div style={{display: "flex", alignItems: "center", gap: "16px"}}>
        <div style={{flex: "1", minWidth: "0"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{title}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{hint}</div></div>
        {hook && !editing ? <>
          <span style={{height: "38px", padding: "0 12px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", display: "flex", alignItems: "center", fontSize: "14px", maxWidth: "160px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{hook.channel ? `# ${hook.channel}` : "Connected"}</span>
          <button type="button" disabled={busy} onClick={() => run(onTest(), "Test sent. Check the channel.")} style={btn}>{"Test"}</button>
          <button type="button" onClick={() => setEditing(true)} style={btn}>{"Change"}</button>
        </> : !editing && <button type="button" onClick={() => setEditing(true)} style={{...btn, background: "#5865F2", color: "#FFF", fontWeight: "600"}}>{"Connect"}</button>}
      </div>
      {editing && (
        <form onSubmit={(e) => { e.preventDefault(); run(onSave(url.trim()), "Connected. Playmn posted a hello in that channel."); }} style={{display: "flex", gap: "8px", flexWrap: "wrap"}}>
          <input className="design-input" autoFocus aria-label={`${title} webhook URL`} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://discord.com/api/webhooks/…" style={{...field, flex: "1", minWidth: "220px"}} />
          <button type="submit" disabled={busy || !url.trim()} style={{...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600", opacity: busy || !url.trim() ? 0.5 : 1}}>{busy ? "Checking…" : "Save"}</button>
          {hook && <button type="button" disabled={busy} onClick={() => { if (confirm(`Stop posting ${title.toLowerCase()} to Discord?`)) run(onSave(null), "Disconnected."); }} style={{...btn, color: "#FF8A5B"}}>{"Disconnect"}</button>}
          <button type="button" onClick={() => { setEditing(false); setUrl(""); setState(null); }} style={btn}>{"Cancel"}</button>
        </form>
      )}
      {state && <div role="status" style={{fontSize: "12px", color: state.ok ? "#4ADE80" : "#FF8A5B"}}>{state.text}</div>}
    </div>
  );
}

export default function PlaymnOwnerDiscord() {
  const { user, loaded } = useSession();
  const [servers, setServers] = useState<OwnedServer[] | null>(null);
  const [sid, setSid] = useState("");
  const [hooks, setHooks] = useState<Record<string, Hook> | null>(null);
  const load = useCallback(() => { if (sid) api<{ hooks: Record<string, Hook> }>(`/owner/discord?server=${sid}`).then((r) => setHooks(r.hooks)).catch(() => setHooks({})); }, [sid]);
  useEffect(() => { if (user) listServers().then((s) => { setServers(s); setSid((x) => x || s[0]?.id || ""); }).catch(() => setServers([])); }, [user]);
  useEffect(() => { setHooks(null); load(); }, [load]);
  if (loaded && !user) return <Navigate to={loginPath()} replace />;
  const server = servers?.find((s) => s.id === sid);
  const connected = Object.keys(hooks ?? {}).length;
  const me = avatar(user?.avatar);
  const save = (kind: string) => (url: string | null) => api(`/owner/discord?server=${sid}`, { method: "PUT", body: { kind, url } }).then(load);
  const test = (kind: string) => () => api(`/owner/discord/test?server=${sid}`, { body: { kind } }).then(() => {});

  return (
    <main style={{flex: "1", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Discord"}</div>
        {servers && servers.length > 1 && <Select aria-label="Server" value={sid} onChange={setSid} options={servers.map((s) => ({ value: s.id, label: s.name }))} style={{...field, height: "40px", width: "200px", fontSize: "14px"}} />}
        <img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} /></div>
      {servers && servers.length === 0 ? (
        <div style={{padding: "24px", borderRadius: "16px", background: "#121214", display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap"}}><span style={{flex: "1", fontSize: "14px", color: "#8E8E96"}}>Add a server first, then connect its Discord.</span><Link to="/setup" style={{...btn, height: "44px", background: "#4F5BEA", color: "#FFF"}}>Add your server</Link></div>
      ) : (
      <div style={{display: "flex", flexDirection: "column", gap: "26px", maxWidth: "900px"}}>
        <div style={{display: "flex", alignItems: "center", gap: "14px", padding: "16px 20px", borderRadius: "14px", background: "#141417"}}>
          <span style={{width: "40px", height: "40px", borderRadius: "10px", background: "#5865F2", display: "flex", alignItems: "center", justifyContent: "center", flex: "none"}}>{discordLogo}</span>
          <div style={{flex: "1"}}><div style={{fontSize: "15px", fontWeight: "600"}}>{`${server?.name ?? ""} · Discord`}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{hooks === null ? "…" : connected ? `${connected} of ${KINDS.length} post types connected` : "Connect a channel below to start posting"}</div></div>
          <span style={{fontSize: "13px", color: connected ? "#4ADE80" : "#8E8E96"}}>{connected ? "● Connected" : "Not connected"}</span>
        </div>
        <div className="form-2" style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "40px"}}>
          <div>
            <div style={{fontSize: "16px", fontWeight: "600", marginBottom: "4px"}}>{"Posts"}</div>
            {hooks && KINDS.map((k) => <Row key={k.kind} title={k.title} hint={k.hint} hook={hooks[k.kind]} onSave={save(k.kind)} onTest={test(k.kind)} />)}
          </div>
          <div>
            <div style={{fontSize: "16px", fontWeight: "600", marginBottom: "4px"}}>{"How to connect a channel"}</div>
            {["In Discord, open the channel → Edit Channel → Integrations → Webhooks.", "New Webhook → Copy Webhook URL.", "Paste it under Connect here. Playmn posts a hello to confirm."].map((t, i) => (
              <div key={t} style={{display: "flex", gap: "12px", padding: "12px 0", borderTop: "1px solid #19191C", fontSize: "13px", color: "#C9C9D1"}}><span style={{width: "22px", height: "22px", borderRadius: "50%", background: "#222226", fontSize: "12px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center", flex: "none"}}>{i + 1}</span>{t}</div>))}
            <div style={{fontSize: "16px", fontWeight: "600", margin: "22px 0 4px"}}>{"Roles"}</div>
            {LATER.map((l) => (
              <div key={l.title} style={{display: "flex", alignItems: "center", gap: "16px", padding: "14px 0", borderTop: "1px solid #19191C", opacity: 0.55}}>
                <div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{l.title}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{l.hint}</div></div>
                <span style={{fontSize: "12px", color: "#8E8E96"}}>{"Needs the Playmn bot · later"}</span>
              </div>))}
          </div>
        </div>
      </div>
      )}
    </main>
  );
}
