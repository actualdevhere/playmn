// Owner dashboard: achievements. Stat goals unlock automatically from the plugin's stats; custom ones via /playmn award.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link, Navigate } from "react-router-dom";
import { ACH_ICON, NoServer, OwnerHeader, Switch, ownerField, useOwnerServer } from "../components/owner-kit";
import { Select } from "../components/select";
import { api } from "../lib/api";
import { loginPath, useSession } from "../lib/session";

type Ach = { id: string; name: string; description: string; icon: string; kind: "stat" | "custom"; stat: string | null; goal: number | null; hidden: boolean; active: boolean; earners: number; rarity: number };
type Data = { players: number; stats: { id: string; label: string }[]; icons: string[]; achievements: Ach[] };
type Form = { id?: string; name: string; description: string; icon: string; kind: "stat" | "custom"; stat: string; goal: string; hidden: boolean };
const field: CSSProperties = {...ownerField, height: "44px", width: "100%"};
const blank = (): Form => ({ name: "", description: "", icon: "diamond", kind: "stat", stat: "blocks", goal: "1000", hidden: false });
const seg = (on: boolean): CSSProperties => ({flex: "1", height: "36px", borderRadius: "8px", fontSize: "13px", border: "0", cursor: "pointer", fontFamily: "inherit", background: on ? "#222226" : "transparent", color: on ? "#EDEDEF" : "#8E8E96"});

export default function PlaymnOwnerAch() {
  const { user, loaded } = useSession();
  const [apiError, setApiError] = useState("");
  const { servers, sid, setSid, server } = useOwnerServer();
  const [d, setD] = useState<Data | null>(null);
  const [f, setF] = useState<Form>(blank());
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const load = useCallback(() => { if (sid) api<Data>(`/owner/achievements?server=${sid}`).then(result => { setD(result); setApiError(""); }).catch((error: Error) => setApiError(error.message)); }, [sid]);
  useEffect(() => { setD(null); load(); }, [load]);
  if (loaded && !user) return <Navigate to={loginPath()} replace />;
  const set = (p: Partial<Form>) => setF((o) => ({ ...o, ...p }));
  const save = () => {
    setMsg(null);
    const body = { ...f, goal: Number(f.goal) };
    (f.id ? api(`/owner/achievements/${f.id}?server=${sid}`, { method: "PATCH", body }) : api(`/owner/achievements?server=${sid}`, { body }))
      .then(() => { setMsg({ text: f.id ? "Saved." : `${f.name} created. Players who already qualify have it now.`, ok: true }); setF(blank()); load(); })
      .catch((e: Error) => setMsg({ text: e.message, ok: false }));
  };
  const remove = (a: Ach) => { if (confirm(`Delete ${a.name}? Players lose it too.`)) api(`/owner/achievements/${a.id}?server=${sid}`, { method: "DELETE" }).then(() => { setF(blank()); load(); }); };
  const statLabel = d?.stats.find((x) => x.id === f.stat)?.label ?? "";

  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      {apiError && <div role="alert" style={{color: "#FF8A5B", fontSize: "13px"}}>{apiError}</div>}
      <OwnerHeader title="Stats" servers={servers} sid={sid} setSid={setSid} />
      <div style={{display: "flex", gap: "4px", padding: "4px", borderRadius: "10px", background: "#121214", alignSelf: "flex-start"}}><Link style={{height: "34px", padding: "0 14px", borderRadius: "8px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "transparent", color: "#8E8E96"}} to="/owner/stats">{"Leaderboards"}</Link><Link style={{height: "34px", padding: "0 14px", borderRadius: "8px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "#222226", color: "#EDEDEF"}} to="/owner/stats/achievements">{"Achievements"}</Link></div>
      {servers && servers.length === 0 ? <NoServer what="add achievements" /> : d && (
      <div className="server-cols" style={{display: "grid", gridTemplateColumns: "1fr 360px", gap: "24px", alignItems: "start"}}>
        <form onSubmit={(e) => { e.preventDefault(); save(); }} style={{padding: "24px", borderRadius: "16px", background: "#121214", display: "flex", flexDirection: "column", gap: "16px", minWidth: "0"}}>
          <div style={{display: "flex", alignItems: "center"}}><span style={{flex: "1", fontSize: "18px", fontWeight: "700"}}>{f.id ? "Edit achievement" : "New achievement"}</span>{f.id && <button type="button" onClick={() => setF(blank())} style={{height: "32px", padding: "0 12px", borderRadius: "8px", background: "#19191C", color: "#EDEDEF", border: "0", cursor: "pointer", fontFamily: "inherit", fontSize: "13px"}}>New instead</button>}</div>
          <div style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Icon"}</span>
            <div style={{display: "flex", gap: "8px", flexWrap: "wrap"}}>{d.icons.map((i) => (
              <button key={i} type="button" aria-label={i} aria-pressed={f.icon === i} onClick={() => set({ icon: i })} style={{width: "44px", height: "44px", borderRadius: "10px", border: "0", cursor: "pointer", background: f.icon === i ? "#222226" : "#0A0A0B", boxShadow: `inset 0 0 0 ${f.icon === i ? 2 : 1}px ${f.icon === i ? "#4F5BEA" : "#2A2A2F"}`, display: "flex", alignItems: "center", justifyContent: "center"}}><img src={ACH_ICON[i]} alt="" width="24" height="24" style={{imageRendering: "pixelated"}} /></button>))}</div></div>
          <div className="form-2" style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px"}}>
            <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Name"}</span><input className="design-input" value={f.name} maxLength={40} placeholder="Diamond hands" onChange={(e) => set({ name: e.target.value })} style={field} /></label>
            <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Description"}</span><input className="design-input" value={f.description} maxLength={120} placeholder="Mine 1,000 blocks" onChange={(e) => set({ description: e.target.value })} style={field} /></label>
          </div>
          <div style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Unlocks by"}</span>
            <div role="radiogroup" style={{display: "flex", gap: "4px", padding: "4px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F"}}>
              <button type="button" role="radio" aria-checked={f.kind === "stat"} onClick={() => set({ kind: "stat" })} style={seg(f.kind === "stat")}>{"Stat goal"}</button>
              <button type="button" role="radio" aria-checked={f.kind === "custom"} onClick={() => set({ kind: "custom" })} style={seg(f.kind === "custom")}>{"Custom"}</button>
            </div>
            {f.kind === "custom" && <span style={{fontSize: "12px", color: "#8E8E96"}}>{`Give it in game with /playmn award <player> ${f.name || "<name>"} (staff, or any plugin's commands). Needs plugin 0.7.0+.`}</span>}
          </div>
          {f.kind === "stat" && <div className="form-2" style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px"}}>
            <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Stat"}</span><Select aria-label="Stat" value={f.stat} onChange={(v) => set({ stat: v })} options={d.stats.map((s) => ({ value: s.id, label: s.label }))} style={field} /></label>
            <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{`Reach (${f.stat === "playtime" ? "hours" : "count"})`}</span><input className="design-input" type="number" min={1} value={f.goal} onChange={(e) => set({ goal: e.target.value })} style={field} /></label>
          </div>}
          <div style={{display: "flex", alignItems: "center", gap: "16px", paddingTop: "14px", borderTop: "1px solid #19191C"}}><div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{"Hidden"}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{"Shows as ??? until someone earns it"}</div></div><Switch label="Hidden" on={f.hidden} onChange={(v) => set({ hidden: v })} /></div>
          <div style={{padding: "14px", borderRadius: "12px", background: "#0A0A0B", display: "flex", alignItems: "center", gap: "12px"}}>
            <img src={ACH_ICON[f.icon]} alt="" width="36" height="36" style={{imageRendering: "pixelated"}} />
            <div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: "600"}}>{f.name || "Achievement name"}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{f.description || (f.kind === "stat" ? `${statLabel}: ${Number(f.goal || 0).toLocaleString("en-US")}` : "Given by staff")}</div></div>
            <span style={{fontSize: "12px", color: "#8E8E96"}}>{server?.name}</span>
          </div>
          <div style={{display: "flex", gap: "8px", alignItems: "center"}}>
            {msg && <span role="status" style={{flex: "1", fontSize: "13px", color: msg.ok ? "#4ADE80" : "#FF8A5B"}}>{msg.text}</span>}
            {f.id && <button type="button" onClick={() => remove(d.achievements.find((a) => a.id === f.id)!)} style={{height: "44px", padding: "0 16px", borderRadius: "10px", background: "transparent", color: "#FF8A5B", border: "0", cursor: "pointer", fontFamily: "inherit", marginRight: msg ? "0" : "auto"}}>{"Delete"}</button>}
            <button type="submit" style={{marginLeft: "auto", height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", border: "0", cursor: "pointer", fontFamily: "inherit"}}>{f.id ? "Save" : "Create"}</button>
          </div>
        </form>
        <div className="side-col" style={{minWidth: "0"}}>
          <div style={{display: "flex", alignItems: "baseline", marginBottom: "4px"}}><span style={{flex: "1", fontSize: "16px", fontWeight: "600"}}>{`${server?.name ?? ""} achievements`}</span><span style={{fontSize: "13px", color: "#8E8E96"}}>{`${d.achievements.length} / 100`}</span></div>
          {d.achievements.length === 0 && <div style={{padding: "14px 0", borderTop: "1px solid #19191C", fontSize: "13px", color: "#8E8E96"}}>{"None yet. Create your first one."}</div>}
          {d.achievements.map((a) => (
            <button key={a.id} type="button" onClick={() => { setF({ id: a.id, name: a.name, description: a.description, icon: a.icon, kind: a.kind, stat: a.stat ?? "blocks", goal: String(a.goal ?? 1000), hidden: a.hidden }); setMsg(null); }}
              style={{width: "100%", display: "flex", alignItems: "center", gap: "12px", padding: "12px 0", borderTop: "1px solid #19191C", background: "transparent", border: "0", borderTopStyle: "solid", color: "#EDEDEF", cursor: "pointer", textAlign: "left", fontFamily: "inherit"}}>
              <img src={ACH_ICON[a.icon]} alt="" width="28" height="28" style={{imageRendering: "pixelated", opacity: a.hidden ? 0.5 : 1}} />
              <div style={{flex: "1", minWidth: "0"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{a.name}{a.hidden && <span style={{marginLeft: "6px", fontSize: "11px", color: "#8E8E96"}}>{"hidden"}</span>}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{a.description || (a.kind === "custom" ? "Custom" : "")}</div></div>
              <span style={{fontSize: "12px", color: "#8E8E96", textAlign: "right"}}>{`${a.rarity}%`}<div style={{fontSize: "11px"}}>{`${a.earners} have it`}</div></span>
            </button>))}
          <div style={{marginTop: "10px", fontSize: "12px", color: "#8E8E96"}}>{`Rarity is set automatically from how many of your ${d.players} tracked players have it.`}</div>
        </div>
      </div>)}
    </main>
  );
}
