// Owner dashboard: team. Built from the design's Team page (exact styles), with real members.
import { Select } from "../components/select";
import { UserSuggest } from "../components/user-suggest";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link, Navigate } from "react-router-dom";
import { listServers, type OwnedServer } from "../data/owner";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { loginPath, useSession } from "../lib/session";

type Member = { id: string; name: string; avatar: string | null; role: string; serverId: string | null; access: string; lastSeen: number | null; you: boolean };

const ROLES = ["Admin", "Moderator", "Builder"];
const ROLE_COLOR: Record<string, string> = { Owner: "#4F5BEA", Admin: "#4ADE80", Moderator: "#8E8E96", Builder: "#8E8E96" };
const GRID = "1.6fr 1fr 1.4fr 1fr 60px";
const field: CSSProperties = {height: "44px", padding: "0 14px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0"};
const small: CSSProperties = {height: "32px", padding: "0 8px", borderRadius: "8px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "13px", color: "#EDEDEF", fontFamily: "inherit", maxWidth: "100%"};

function seen(at: number | null) {
  if (!at) return "Never";
  const m = Math.round((Date.now() - at) / 60000);
  if (m < 60) return m < 2 ? "Just now" : `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
}

export default function PlaymnTeam() {
  const { user, loaded } = useSession();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [servers, setServers] = useState<OwnedServer[]>([]);
  const [who, setWho] = useState("");
  const [role, setRole] = useState("Moderator");
  const [scope, setScope] = useState("");
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const load = useCallback(() => api<{ members: Member[] }>("/owner/team").then((r) => setMembers(r.members)).catch(() => setMembers([])), []);
  useEffect(() => { if (user) { load(); listServers().then(setServers).catch(() => {}); } }, [user, load]);
  if (loaded && !user) return <Navigate to={loginPath()} replace />;

  const invite = () => {
    setMsg(null);
    api("/owner/team", { body: { who, role, serverId: scope || null } })
      .then(() => { setMsg({ text: `${who.trim()} is on your team.`, ok: true }); setWho(""); load(); })
      .catch((e: Error) => setMsg({ text: e.message, ok: false }));
  };
  const update = (m: Member, patch: { role?: string; serverId?: string | null }) =>
    api(`/owner/team/${m.id}`, { method: "PATCH", body: patch }).then(load).catch((e: Error) => setMsg({ text: e.message, ok: false }));
  const remove = (m: Member) => {
    if (!confirm(`Remove ${m.name} from your team?`)) return;
    api(`/owner/team/${m.id}`, { method: "DELETE" }).then(load).catch(() => {});
  };

  return (
    <main style={{flex: "1", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Team"}</div><img src={avatar(user?.avatar).src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...avatar(user?.avatar).style}} /></div>
      <form onSubmit={(e) => { e.preventDefault(); invite(); }} style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}>
        <div style={{fontSize: "16px", fontWeight: "600", marginBottom: "14px"}}>{"Add someone"}</div>
        <div style={{display: "flex", gap: "10px", flexWrap: "wrap"}}>
          <UserSuggest aria-label="Playmn name or Discord username" placeholder="Playmn name or Discord username" value={who} onChange={setWho} style={{...field, flex: "1", minWidth: "200px"}} />
          <Select aria-label="Role" value={role} onChange={setRole} options={ROLES} style={{...field, display: "flex", alignItems: "center", width: "160px"}} />
          <Select aria-label="Servers" value={scope} onChange={setScope} options={[{ value: "", label: "All servers" }, ...servers.map((s) => ({ value: s.id, label: s.name }))]} style={{...field, display: "flex", alignItems: "center", width: "180px"}} />
          <button type="submit" disabled={!who.trim()} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", opacity: who.trim() ? 1 : 0.5}}>{"Add"}</button>
        </div>
        <div role="status" style={{marginTop: "10px", fontSize: "13px", minHeight: "18px", color: msg ? (msg.ok ? "#4ADE80" : "#FF8A5B") : "#8E8E96"}}>{msg?.text ?? "They need a Playmn account (Discord sign-in works). They'll get a notification."}</div>
      </form>
      <div style={{borderRadius: "16px", background: "#121214", overflow: "hidden"}}>
        <div style={{height: "44px", padding: "0 20px", display: "grid", gridTemplateColumns: GRID, alignItems: "center", fontSize: "12px", color: "#8E8E96"}}><span>{"Member"}</span><span>{"Role"}</span><span>{"Access"}</span><span>{"Last seen"}</span><span /></div>
        {members?.map((m) => (
          <div key={m.id} style={{minHeight: "60px", padding: "0 20px", display: "grid", gridTemplateColumns: GRID, alignItems: "center", gap: "8px", fontSize: "14px", borderTop: "1px solid #19191C"}}>
            <span style={{display: "flex", alignItems: "center", gap: "10px", minWidth: "0"}}><img src={avatar(m.avatar).src} alt="" width="32" height="32" style={{width: "32px", height: "32px", flex: "none", borderRadius: "4px", ...avatar(m.avatar).style}} /><Link to={`/u/${m.name}`} style={{overflow: "hidden", textOverflow: "ellipsis", color: "#EDEDEF", textDecoration: "none"}}>{m.name}{m.you ? " (you)" : ""}</Link></span>
            <span>{m.role === "Owner"
              ? <span style={{height: "24px", padding: "0 10px", borderRadius: "12px", background: `${ROLE_COLOR.Owner}22`, color: ROLE_COLOR.Owner, fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"}}>{"Owner"}</span>
              : <Select aria-label={`Role for ${m.name}`} value={m.role} onChange={(v) => update(m, { role: v })} options={ROLES} style={{...small, display: "flex", alignItems: "center", width: "140px", color: ROLE_COLOR[m.role]}} />}</span>
            <span>{m.role === "Owner" ? m.access
              : <Select aria-label={`Servers for ${m.name}`} value={m.serverId ?? ""} onChange={(v) => update(m, { serverId: v || null })} options={[{ value: "", label: "All servers" }, ...servers.map((s) => ({ value: s.id, label: s.name }))]} style={{...small, display: "flex", alignItems: "center", width: "160px"}} />}</span>
            <span style={{color: "#8E8E96"}}>{seen(m.lastSeen)}</span>
            <span>{!m.you && <button type="button" aria-label={`Remove ${m.name}`} title="Remove" onClick={() => remove(m)} style={{width: "32px", height: "32px", borderRadius: "8px", border: "0", background: "transparent", color: "#8E8E96", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center"}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>}</span>
          </div>
        ))}
      </div>
      <div style={{fontSize: "12px", color: "#8E8E96"}}>Team members show as staff on your servers' Playmn pages. What each role can do on your servers comes with the server admin tools.</div>
    </main>
  );
}
