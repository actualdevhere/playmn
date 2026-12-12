// Owner dashboard: seasons. Built from the design's Seasons board (exact styles), saved through /api/owner/seasons.
import { Select } from "../components/select";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link, Navigate } from "react-router-dom";
import { listServers, type OwnedServer } from "../data/owner";
import { type Season, seasonDates } from "../data/seasons";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { loginPath, useSession } from "../lib/session";

const RESETS = ["Map", "Economy", "Ranks", "Ranked rating"];
const label: CSSProperties = {fontSize: "13px", color: "#8E8E96"};
const field: CSSProperties = {height: "42px", padding: "0 12px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", display: "flex", alignItems: "center", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0", width: "100%", boxSizing: "border-box"};
const seg = (on: boolean): CSSProperties => ({flex: "1", height: "32px", borderRadius: "7px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", background: on ? "#222226" : "transparent", color: on ? "#EDEDEF" : "#8E8E96", border: "0", cursor: "pointer", fontFamily: "inherit"});
const segWrap: CSSProperties = {display: "flex", gap: "4px", padding: "4px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F"};
const btn: CSSProperties = {height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", fontFamily: "inherit"};
const STATUS_COLOR: Record<string, string> = { Live: "#4ADE80", "Coming soon": "#4F5BEA" };

type Form = { id?: string; serverId: string; name: string; mode: string; start: "date" | "tba"; startDate: string; end: "date" | "open" | "tba"; endDate: string; resets: string[]; rewards: string; onCalendar: boolean };
const blank = (serverId = ""): Form => ({ serverId, name: "", mode: "", start: "tba", startDate: "", end: "open", endDate: "", resets: ["Map", "Economy"], rewards: "", onCalendar: true });
const toDay = (t: number | null) => (t ? new Date(t).toISOString().slice(0, 10) : "");
const fromDay = (d: string) => (d ? new Date(d + "T12:00:00").getTime() : null);

export default function PlaymnOwnerSeasons() {
  const { user, loaded } = useSession();
  const [servers, setServers] = useState<OwnedServer[] | null>(null);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [f, setF] = useState<Form>(blank());
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const visibleSeasons = servers ? seasons.filter(item => servers.some(server => server.id === item.serverId)) : [];
  const set = (p: Partial<Form>) => setF((o) => ({ ...o, ...p }));

  const load = useCallback(() => api<{ seasons: Season[] }>("/owner/seasons").then((r) => setSeasons(r.seasons)).catch((error: Error) => setMsg({ text: error.message, ok: false })), []);
  useEffect(() => {
    if (!user) return;
    load();
    listServers().then((s) => { setServers(s); setF((o) => (o.serverId ? o : { ...o, serverId: s[0]?.id ?? "" })); }).catch(() => setServers([]));
  }, [user, load]);
  if (loaded && !user) return <Navigate to={loginPath()} replace />;

  const edit = (s: Season) => {
    setMsg(null);
    setF({ id: s.id, serverId: s.serverId, name: s.name, mode: s.mode, start: s.startsAt ? "date" : "tba", startDate: toDay(s.startsAt),
      end: s.openEnded ? "open" : s.endsAt ? "date" : "tba", endDate: toDay(s.endsAt), resets: s.resets, rewards: s.rewards, onCalendar: s.onCalendar });
  };
  const save = (announce: boolean) => {
    setMsg(null);
    if (f.start === "date" && !f.startDate) return setMsg({ text: "Pick a start date, or choose “Not decided yet”.", ok: false });
    if (f.end === "date" && !f.endDate) return setMsg({ text: "Pick an end date, or choose another option.", ok: false });
    const payload = { serverId: f.serverId, name: f.name, mode: f.mode, startsAt: f.start === "date" ? fromDay(f.startDate) : null,
      endsAt: f.end === "date" ? fromDay(f.endDate) : null, openEnded: f.end === "open", resets: f.resets, rewards: f.rewards, onCalendar: f.onCalendar, announce };
    const req = f.id ? api(`/owner/seasons/${f.id}`, { method: "PATCH", body: payload }) : api("/owner/seasons", { body: payload });
    req.then(() => { setMsg({ text: announce ? `${f.name.trim()} is announced.` : "Draft saved.", ok: true }); setF(blank(f.serverId)); load(); })
      .catch((e: Error) => setMsg({ text: e.message, ok: false }));
  };
  const end = (s: Season) => { if (confirm(`End ${s.name} now?`)) api(`/owner/seasons/${s.id}/end`, { method: "POST" }).then(load).catch((error: Error) => setMsg({ text: error.message, ok: false })); };
  const remove = (s: Season) => { if (confirm(`Delete ${s.name}?`)) api(`/owner/seasons/${s.id}`, { method: "DELETE" }).then(() => { if (f.id === s.id) setF(blank(f.serverId)); load(); }).catch((error: Error) => setMsg({ text: error.message, ok: false })); };

  const me = avatar(user?.avatar);
  const serverName = servers?.find((s) => s.id === f.serverId)?.name ?? "Your server";
  const calendar = visibleSeasons.filter((s) => s.onCalendar && s.status !== "Ended" && s.status !== "Draft");

  return (
    <main style={{flex: "1", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Seasons"}</div><img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} /></div>
      {servers && servers.length === 0 ? (
        <div style={{padding: "24px", borderRadius: "16px", background: "#121214", display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap"}}>
          <span style={{flex: "1", fontSize: "14px", color: "#8E8E96"}}>Add a server first, then plan its seasons here.</span>
          <Link to="/setup" style={{...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600"}}>Add your server</Link>
        </div>
      ) : (
      <div className="server-cols" style={{display: "flex", gap: "40px", alignItems: "flex-start"}}>
        <form onSubmit={(e) => { e.preventDefault(); save(true); }} style={{flex: "1", minWidth: "0", padding: "24px", borderRadius: "16px", background: "#121214", display: "flex", flexDirection: "column", gap: "18px"}}>
          <div style={{display: "flex", alignItems: "center", gap: "12px"}}>
            <div style={{flex: "1", fontSize: "18px", fontWeight: "600"}}>{f.id ? `Edit ${f.name || "season"}` : "New season"}</div>
            {f.id && <button type="button" onClick={() => setF(blank(f.serverId))} style={{...btn, height: "32px", padding: "0 12px", fontSize: "13px"}}>New instead</button>}
          </div>
          {servers && servers.length > 1 && (
            <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={label}>{"Server"}</span>
              <Select aria-label="Server" value={f.serverId} disabled={!!f.id} onChange={(v) => set({ serverId: v })} options={servers.map((s) => ({ value: s.id, label: s.name }))} style={field} /></label>
          )}
          <div className="form-2" style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px"}}>
            <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={label}>{"Name"}</span><input className="design-input" value={f.name} maxLength={40} placeholder="Season 3" onChange={(e) => set({ name: e.target.value })} style={field} /></label>
            <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={label}>{"Mode"}</span><input className="design-input" value={f.mode} maxLength={30} placeholder="Survival" onChange={(e) => set({ mode: e.target.value })} style={field} /></label>
          </div>
          <div style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={label}>{"Start"}</span>
            <div role="radiogroup" aria-label="Start" style={segWrap}><button type="button" role="radio" aria-checked={f.start === "date"} onClick={() => set({ start: "date" })} style={seg(f.start === "date")}>{"Set a date"}</button><button type="button" role="radio" aria-checked={f.start === "tba"} onClick={() => set({ start: "tba" })} style={seg(f.start === "tba")}>{"Not decided yet"}</button></div>
            {f.start === "date" ? <input type="date" aria-label="Start date" value={f.startDate} onChange={(e) => set({ startDate: e.target.value })} style={{...field, colorScheme: "dark"}} />
              : <span style={{fontSize: "12px", color: "#8E8E96"}}>{"Shows as “TBA” on the Playmn calendar until you pick a date"}</span>}
          </div>
          <div style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={label}>{"End"}</span>
            <div role="radiogroup" aria-label="End" style={segWrap}>{([["date", "Set a date"], ["open", "No end date"], ["tba", "Not decided yet"]] as const).map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={f.end === k} onClick={() => set({ end: k })} style={seg(f.end === k)}>{t}</button>)}</div>
            {f.end === "date" ? <input type="date" aria-label="End date" value={f.endDate} onChange={(e) => set({ endDate: e.target.value })} style={{...field, colorScheme: "dark"}} />
              : <span style={{fontSize: "12px", color: "#8E8E96"}}>{f.end === "open" ? "Open-ended seasons run until you end them" : "Shows as “End not announced”"}</span>}
          </div>
          <div style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={label}>{"Resets when it starts"}</span>
            <div style={{display: "flex", gap: "8px", flexWrap: "wrap"}}>{RESETS.map((r) => { const on = f.resets.includes(r); return (
              <button key={r} type="button" aria-pressed={on} onClick={() => set({ resets: on ? f.resets.filter((x) => x !== r) : [...f.resets, r] })} style={{display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 12px", borderRadius: "8px", background: on ? "#222226" : "transparent", border: "1px solid #2A2A2F", fontSize: "13px", color: on ? "#EDEDEF" : "#8E8E96", cursor: "pointer", fontFamily: "inherit"}}>
                {on && <svg width="13" height="13" viewBox="0 0 24 24" style={{color: "#4ADE80", flex: "none"}} aria-hidden="true"><path d="M5 12.5 10 17.5 19 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}{r}</button>); })}</div>
          </div>
          <label style={{display: "flex", flexDirection: "column", gap: "6px"}}><span style={label}>{"Rewards"}</span><input className="design-input" value={f.rewards} maxLength={120} placeholder="Top 3 on the season board get a tag" onChange={(e) => set({ rewards: e.target.value })} style={field} /></label>
          <div style={{display: "flex", alignItems: "center", gap: "12px", paddingTop: "14px", borderTop: "1px solid #19191C"}}>
            <span style={{flex: "1", fontSize: "14px"}}>{"Show on the Playmn network calendar"}</span>
            <button type="button" role="switch" aria-checked={f.onCalendar} aria-label="Show on the Playmn network calendar" onClick={() => set({ onCalendar: !f.onCalendar })} style={{display: "inline-block", width: "40px", height: "22px", borderRadius: "11px", background: f.onCalendar ? "#4F5BEA" : "#2A2A2F", position: "relative", flex: "none", border: "0", padding: "0", cursor: "pointer"}}><span style={{position: "absolute", top: "3px", left: f.onCalendar ? "21px" : "3px", width: "16px", height: "16px", borderRadius: "50%", background: "#FFFFFF", transition: "left .15s"}} /></button>
          </div>
          <div style={{display: "flex", gap: "8px", justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap"}}>
            <span role="status" style={{marginRight: "auto", fontSize: "13px", color: msg?.ok ? "#4ADE80" : "#FF8A5B"}}>{msg?.text}</span>
            <button type="button" onClick={() => save(false)} style={btn}>{"Save draft"}</button>
            <button type="submit" style={{...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600"}}>{f.id && seasons.find((s) => s.id === f.id)?.status !== "Draft" ? "Save changes" : "Announce season"}</button>
          </div>
        </form>
        <div className="side-col" style={{width: "340px", flex: "none", maxWidth: "100%"}}>
          <div style={{display: "flex", alignItems: "center", marginBottom: "4px"}}><span style={{flex: "1", fontSize: "16px", fontWeight: "600"}}>{"Your seasons"}</span></div>
          {visibleSeasons.length === 0 && <div style={{padding: "14px 0", borderTop: "1px solid #19191C", fontSize: "13px", color: "#8E8E96"}}>No seasons yet. Plan your first one here.</div>}
          {visibleSeasons.map((s) => (
            <div key={s.id} style={{display: "flex", alignItems: "center", gap: "12px", padding: "14px 0", borderTop: "1px solid #19191C"}}>
              <button type="button" onClick={() => edit(s)} title="Edit" style={{flex: "1", minWidth: "0", textAlign: "left", background: "transparent", border: "0", padding: "0", color: "#EDEDEF", cursor: "pointer", fontFamily: "inherit"}}>
                <div style={{fontSize: "14px", fontWeight: "500"}}>{s.name}{servers && servers.length > 1 ? <span style={{color: "#8E8E96", fontWeight: "400"}}> · {s.server}</span> : null}</div>
                <div style={{fontSize: "12px", color: "#8E8E96"}}>{[s.mode, seasonDates(s)].filter(Boolean).join(" · ")}</div>
              </button>
              <span style={{fontSize: "12px", color: STATUS_COLOR[s.status] ?? "#8E8E96"}}>{s.status}</span>
              {s.status === "Live" && <button type="button" onClick={() => end(s)} style={{...btn, height: "28px", padding: "0 10px", fontSize: "12px"}}>End</button>}
              <button type="button" aria-label={`Delete ${s.name}`} title="Delete" onClick={() => remove(s)} style={{width: "28px", height: "28px", borderRadius: "8px", border: "0", background: "transparent", color: "#8E8E96", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center"}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
            </div>
          ))}
          <div style={{marginTop: "22px"}}>
            <div style={{fontSize: "13px", color: "#8E8E96", marginBottom: "10px"}}>{"On the network calendar"}</div>
            <div style={{display: "flex", flexDirection: "column", gap: "8px"}}>
              {(calendar.length ? calendar.map((s) => `${s.server} · ${s.name} · ${s.startsAt ? seasonDates(s) : "TBA"}`) : f.onCalendar && f.name.trim() ? [`${serverName} · ${f.name.trim()} · ${f.start === "date" && f.startDate ? "Preview" : "TBA"}`] : ["Announced seasons show here"]).map((t) => (
                <div key={t} style={{position: "relative", height: "34px", borderRadius: "8px", background: "#121214", overflow: "hidden"}}><span style={{position: "absolute", left: "0", top: "0", bottom: "0", width: "100%", background: "repeating-linear-gradient(135deg, #19191C 0 6px, transparent 6px 12px)"}} /><span style={{position: "absolute", left: "12px", right: "12px", top: "0", bottom: "0", display: "flex", alignItems: "center", fontSize: "13px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis"}}>{t}</span></div>
              ))}
            </div>
          </div>
        </div>
      </div>
      )}
    </main>
  );
}
