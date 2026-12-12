// Owner dashboard: events. Built from the design's event setup board (exact styles), saved through /api/owner/events.
import { Select } from "../components/select";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link, Navigate } from "react-router-dom";
import { listServers, type OwnedServer } from "../data/owner";
import { EVENT, type PlaymnEvent, eventWhen } from "../data/events";
import { Bracket, type BracketMatch } from "../components/bracket";
import { api } from "../lib/api";
import { loginPath, useSession } from "../lib/session";

const label: CSSProperties = {fontSize: "13px", color: "#8E8E96"};
const field: CSSProperties = {height: "44px", padding: "0 14px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", display: "flex", alignItems: "center", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0", width: "100%", boxSizing: "border-box", colorScheme: "dark"};
const btn: CSSProperties = {height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", fontFamily: "inherit"};
const primary: CSSProperties = {...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600"};
const pick = (on: boolean): CSSProperties => ({background: on ? "#222226" : "#0A0A0B", boxShadow: `inset 0 0 0 1px ${on ? "#4F5BEA" : "#2A2A2F"}`, color: on ? "#EDEDEF" : "#8E8E96", border: "0", cursor: "pointer", fontFamily: "inherit", textAlign: "left"});
const STATUS_COLOR: Record<string, string> = { Live: "#4ADE80", Upcoming: "#4F5BEA" };
const MODE_ICON: Record<string, string> = {
  Sword: "/blob/b884de1daa24b6f9aeb4d49e06934ade.png", Axe: "/blob/9ce44c83b7fd3c070be880f8eabc7800.png", Crystal: "/blob/6498492552fe2f384a538370d6cdc894.png",
  UHC: "/blob/14813b7fe530e52011c23f8691fa6ab6.png", Pot: "/blob/a9f31e10eb38865586174b01bb4f64d3.png", Mace: "/blob/91ce01954a2eb4ef3ee2c2dd1863faf0.png",
};
const FORMAT_HINT: Record<string, string> = { "Single elimination": "Lose once, out", "Double elimination": "Two lives", "Round robin": "Everyone plays everyone" };

type Form = { id?: string; serverId: string; name: string; mode: string; format: string; players: number; match: string; teamSize: string; close: string; start: string; minTier: string; onNetwork: boolean; prizes: string[] };
const blank = (serverId = ""): Form => ({ serverId, name: "", mode: "Sword", format: "Single elimination", players: 64, match: "Best of 3", teamSize: "1v1", close: "", start: "", minTier: "", onNetwork: true, prizes: ["", "", ""] });
const toLocal = (t: number | null) => { if (!t) return ""; const d = new Date(t); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const fromLocal = (v: string) => (v ? new Date(v).getTime() : null);

function Toggle({ on, label: text, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <div style={{height: "48px", display: "flex", alignItems: "center", gap: "12px", fontSize: "14px"}}><span style={{flex: "1"}}>{text}</span>
      <button type="button" role="switch" aria-checked={on} aria-label={text} onClick={() => onChange(!on)} style={{display: "inline-block", width: "40px", height: "22px", borderRadius: "11px", background: on ? "#4F5BEA" : "#2A2A2F", position: "relative", flex: "none", border: "0", padding: "0", cursor: "pointer"}}><span style={{position: "absolute", top: "3px", left: on ? "21px" : "3px", width: "16px", height: "16px", borderRadius: "50%", background: "#FFFFFF", transition: "left .15s"}} /></button></div>
  );
}

export default function PlaymnEventSetup() {
  const { user, loaded } = useSession();
  const [servers, setServers] = useState<OwnedServer[] | null>(null);
  const [events, setEvents] = useState<PlaymnEvent[]>([]);
  const [f, setF] = useState<Form>(blank());
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [bracketOf, setBracketOf] = useState<PlaymnEvent | null>(null);
  const visibleEvents = servers ? events.filter(item => servers.some(server => server.id === item.serverId)) : [];
  const set = (p: Partial<Form>) => setF((o) => ({ ...o, ...p }));

  const load = useCallback(() => api<{ events: PlaymnEvent[] }>("/owner/events").then((r) => setEvents(r.events)).catch((error: Error) => setMsg({ text: error.message, ok: false })), []);
  useEffect(() => {
    if (!user) return;
    load();
    listServers().then((s) => { setServers(s); setF((o) => (o.serverId ? o : { ...o, serverId: s[0]?.id ?? "" })); }).catch(() => setServers([]));
  }, [user, load]);
  if (loaded && !user) return <Navigate to={loginPath()} replace />;

  const server = servers?.find((s) => s.id === f.serverId);
  const edit = (e: PlaymnEvent) => {
    setMsg(null);
    setF({ id: e.id, serverId: e.serverId, name: e.name, mode: e.mode, format: e.format, players: e.players, match: e.match, teamSize: e.teamSize,
      close: toLocal(e.signupsClose), start: toLocal(e.startsAt), minTier: e.minTier, onNetwork: e.onNetwork, prizes: [0, 1, 2].map((i) => e.prizes[i] ?? "") });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const save = (publish: boolean) => {
    setMsg(null);
    const payload = { serverId: f.serverId, name: f.name, mode: f.mode, format: f.format, players: f.players, match: f.match, teamSize: f.teamSize,
      signupsClose: fromLocal(f.close), startsAt: fromLocal(f.start), minTier: f.minTier, onNetwork: f.onNetwork, prizes: f.prizes.filter((p) => p.trim()), publish };
    const req = f.id ? api(`/owner/events/${f.id}`, { method: "PATCH", body: payload }) : api("/owner/events", { body: payload });
    req.then(() => { setMsg({ text: publish ? `${f.name.trim()} is published.` : "Draft saved.", ok: true }); setF(blank(f.serverId)); load(); })
      .catch((e: Error) => setMsg({ text: e.message, ok: false }));
  };
  const end = (e: PlaymnEvent) => { if (confirm(`End ${e.name}?`)) api(`/owner/events/${e.id}/end`, { method: "POST" }).then(load).catch((error: Error) => setMsg({ text: error.message, ok: false })); };
  const remove = (e: PlaymnEvent) => { if (confirm(`Delete ${e.name}? Registrations are removed too.`)) api(`/owner/events/${e.id}`, { method: "DELETE" }).then(() => { if (f.id === e.id) setF(blank(f.serverId)); load(); }).catch((error: Error) => setMsg({ text: error.message, ok: false })); };
  const editingPublished = !!f.id && events.find((e) => e.id === f.id)?.status !== "Draft";

  if (servers && servers.length === 0) {
    return (
      <main style={{flex: "1", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
        <div style={{fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Events"}</div>
        <div style={{padding: "24px", borderRadius: "16px", background: "#121214", display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap"}}>
          <span style={{flex: "1", fontSize: "14px", color: "#8E8E96"}}>Add a server first, then run cups and tournaments here.</span>
          <Link to="/setup" style={primary}>Add your server</Link>
        </div>
      </main>
    );
  }

  return (
    <main style={{flex: "1", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap"}}>
        <div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em", minWidth: "200px"}}>{servers && servers.length > 1 && server ? `Events · ${server.name}` : "Events"}</div>
        <button type="button" onClick={() => save(false)} style={btn}>{"Save draft"}</button>
        <button type="button" onClick={() => save(true)} style={primary}>{editingPublished ? "Save changes" : "Publish event"}</button>
      </div>
      {msg && <div role="status" style={{fontSize: "13px", color: msg.ok ? "#4ADE80" : "#FF8A5B"}}>{msg.text}</div>}
      {bracketOf && <OwnerBracket ev={bracketOf} onClose={() => { setBracketOf(null); load(); }} />}
      <div className="server-cols" style={{display: "grid", gridTemplateColumns: "1fr 360px", gap: "16px", alignItems: "start"}}>
        <form onSubmit={(e) => { e.preventDefault(); save(true); }} style={{padding: "26px", borderRadius: "16px", background: "#121214", minWidth: "0"}}>
          <div style={{display: "flex", flexDirection: "column", gap: "20px"}}>
            <div style={{display: "flex", alignItems: "center", gap: "12px"}}>
              <div style={{flex: "1", fontSize: "20px", fontWeight: "700"}}>{f.id ? `Edit ${f.name || "event"}` : "New event"}</div>
              {f.id && <button type="button" onClick={() => setF(blank(f.serverId))} style={{...btn, height: "32px", padding: "0 12px", fontSize: "13px"}}>New instead</button>}
            </div>
            {servers && servers.length > 1 && (
              <label style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={label}>{"Server"}</span>
                <Select aria-label="Server" value={f.serverId} disabled={!!f.id} onChange={(v) => set({ serverId: v })} options={servers.map((s) => ({ value: s.id, label: s.name }))} style={field} /></label>
            )}
            <label style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={label}>{"Name"}</span><input className="design-input" value={f.name} maxLength={40} placeholder="Sword Cup #5" onChange={(e) => set({ name: e.target.value })} style={field} /></label>
            <div style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={label}>{"Mode"}</span>
              <div role="radiogroup" aria-label="Mode" style={{display: "flex", flexWrap: "wrap", gap: "8px"}}>{EVENT.mode.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={f.mode === m} onClick={() => set({ mode: m })} style={{height: "40px", padding: "0 14px", borderRadius: "10px", fontSize: "14px", display: "flex", alignItems: "center", gap: "8px", ...pick(f.mode === m)}}><img src={MODE_ICON[m]} alt="" aria-hidden="true" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", imageRendering: "pixelated"}} />{m}</button>))}</div>
            </div>
            <div style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={label}>{"Format"}</span>
              <div role="radiogroup" aria-label="Format" className="form-3" style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px"}}>{EVENT.format.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={f.format === m} onClick={() => set({ format: m })} style={{padding: "14px", borderRadius: "12px", display: "flex", flexDirection: "column", gap: "4px", ...pick(f.format === m), color: "#EDEDEF"}}><span style={{fontSize: "14px", fontWeight: "600"}}>{m}</span><span style={{fontSize: "12px", color: "#8E8E96"}}>{FORMAT_HINT[m]}</span></button>))}</div>
            </div>
            <div className="form-3" style={{display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px"}}>
              <label style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={label}>{"Players"}</span><Select aria-label="Players" value={String(f.players)} onChange={(v) => set({ players: Number(v) })} options={EVENT.players.map(String)} style={field} /></label>
              <label style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={label}>{"Match"}</span><Select aria-label="Match" value={f.match} onChange={(v) => set({ match: v })} options={EVENT.match} style={field} /></label>
              <label style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={label}>{"Team size"}</span><Select aria-label="Team size" value={f.teamSize} onChange={(v) => set({ teamSize: v })} options={EVENT.team} style={field} /></label>
            </div>
            <div className="form-2" style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px"}}>
              <label style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={label}>{"Sign-ups close"}</span><input type="datetime-local" value={f.close} onChange={(e) => set({ close: e.target.value })} style={field} /></label>
              <label style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={label}>{"Starts"}</span><input type="datetime-local" value={f.start} onChange={(e) => set({ start: e.target.value })} style={field} /></label>
            </div>
            <label style={{display: "flex", flexDirection: "column", gap: "8px"}}><span style={label}>{"Minimum tier"}</span><Select aria-label="Minimum tier" value={f.minTier} onChange={(v) => set({ minTier: v })} options={EVENT.tier.map((n) => ({ value: n, label: n || "Anyone can join" }))} style={field} /></label>
            <div><Toggle on={f.onNetwork} label="Show on Playmn network" onChange={(v) => set({ onNetwork: v })} /></div>
          </div>
        </form>
        <div className="side-col" style={{display: "flex", flexDirection: "column", gap: "16px", minWidth: "0"}}>
          <div style={{padding: "20px", borderRadius: "16px", background: "#121214", display: "flex", flexDirection: "column", gap: "12px"}}>
            <div style={{fontSize: "16px", fontWeight: "600"}}>{"Prizes"}</div>
            {f.prizes.map((p, i) => (
              <div key={i} style={{display: "flex", alignItems: "center", gap: "10px"}}>
                <span style={{width: "28px", height: "28px", flex: "none", borderRadius: "8px", background: "#222226", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700"}}>{i + 1}</span>
                <input className="design-input" aria-label={`Prize for place ${i + 1}`} value={p} maxLength={60} placeholder={["Diamond rank · 30 days", "Tokens ×1,000", "Tokens ×500"][i]} onChange={(e) => set({ prizes: f.prizes.map((x, j) => (j === i ? e.target.value : x)) })} style={{...field, height: "40px"}} />
              </div>
            ))}
            <div style={{fontSize: "12px", color: "#8E8E96"}}>{"Your staff hand these out after the event."}</div>
          </div>
          <div>
            <div style={{fontSize: "13px", color: "#8E8E96", marginBottom: "10px"}}>{"Preview"}</div>
            <div style={{padding: "18px", borderRadius: "16px", background: "#121214", display: "flex", flexDirection: "column", gap: "10px"}}>
              <span style={{fontSize: "13px", color: "#4F5BEA", fontWeight: "600"}}>{f.start ? eventWhen(fromLocal(f.start)!) : "Pick a start time"}</span>
              <span style={{fontSize: "17px", fontWeight: "700"}}>{f.name.trim() || "Event name"}</span>
              <span style={{display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#8E8E96"}}><span>{server?.name}</span><span>{`0 / ${f.players}`}</span></span>
            </div>
          </div>
          <div>
            <div style={{fontSize: "16px", fontWeight: "600", marginBottom: "4px"}}>{"Your events"}</div>
            {visibleEvents.length === 0 && <div style={{padding: "14px 0", borderTop: "1px solid #19191C", fontSize: "13px", color: "#8E8E96"}}>No events yet.</div>}
            {visibleEvents.map((e) => (
              <div key={e.id} style={{display: "flex", alignItems: "center", gap: "10px", padding: "14px 0", borderTop: "1px solid #19191C"}}>
                <button type="button" onClick={() => edit(e)} title="Edit" style={{flex: "1", minWidth: "0", textAlign: "left", background: "transparent", border: "0", padding: "0", color: "#EDEDEF", cursor: "pointer", fontFamily: "inherit"}}>
                  <div style={{fontSize: "14px", fontWeight: "500"}}>{e.name}</div>
                  <div style={{fontSize: "12px", color: "#8E8E96"}}>{`${eventWhen(e.startsAt)} · ${e.registered ?? 0} / ${e.players}`}</div>
                </button>
                <span style={{fontSize: "12px", color: STATUS_COLOR[e.status] ?? "#8E8E96"}}>{e.status}</span>
                {e.status !== "Draft" && <button type="button" onClick={() => setBracketOf(e)} style={{...btn, height: "28px", padding: "0 10px", fontSize: "12px"}}>{e.rounds ? "Bracket" : "Start bracket"}</button>}
                {e.status === "Live" && <button type="button" onClick={() => end(e)} style={{...btn, height: "28px", padding: "0 10px", fontSize: "12px"}}>End</button>}
                <button type="button" aria-label={`Delete ${e.name}`} title="Delete" onClick={() => remove(e)} style={{width: "28px", height: "28px", borderRadius: "8px", border: "0", background: "transparent", color: "#8E8E96", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center"}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

function OwnerBracket({ ev, onClose }: { ev: PlaymnEvent; onClose: () => void }) {
  const [b, setB] = useState<{ rounds: number; matches: BracketMatch[]; winner: string | null } | null>(null);
  const [err, setErr] = useState("");
  const url = `/owner/events/${ev.id}/bracket`;
  useEffect(() => { api<{ rounds: number; matches: BracketMatch[]; winner: string | null }>(url).then(setB).catch((e: Error) => setErr(e.message)); }, [url]);
  const run = (p: Promise<{ rounds: number; matches: BracketMatch[]; winner: string | null }>) => { setErr(""); p.then(setB).catch((e: Error) => setErr(e.message)); };
  return (
    <div className="page-enter" style={{padding: "24px", borderRadius: "16px", background: "#121214", display: "flex", flexDirection: "column", gap: "16px"}}>
      <div style={{display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap"}}>
        <div style={{flex: "1", minWidth: "200px"}}><div style={{fontSize: "18px", fontWeight: "700"}}>{`${ev.name} · bracket`}</div><div style={{fontSize: "13px", color: "#8E8E96"}}>{b?.rounds ? (b.winner ? `Finished. ${b.winner} won.` : "Click the winner of each match. Players see it live on /events.") : `${ev.registered ?? 0} registered. Seeded by ${ev.mode} rating.`}</div></div>
        {b && !b.rounds && <button type="button" onClick={() => run(api(url, { method: "POST" }))} style={{...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600"}}>{"Start bracket"}</button>}
        {b && b.rounds > 0 && !b.winner && <button type="button" onClick={() => { if (confirm("Reset the bracket? All results are cleared.")) api(url, { method: "DELETE" }).then(() => setB({ rounds: 0, matches: [], winner: null })); }} style={{...btn, color: "#FF8A5B"}}>{"Reset"}</button>}
        <button type="button" onClick={onClose} style={btn}>{"Close"}</button>
      </div>
      {err && <div role="alert" style={{fontSize: "13px", color: "#FF8A5B"}}>{err}</div>}
      {b && b.rounds > 0 && <Bracket rounds={b.rounds} matches={b.matches} winner={b.winner} onPick={b.winner ? undefined : (m, w, score) => {
        if (confirm(`${w} won${score ? ` ${score}` : ""}?`)) run(api(`${url}/${m.id}`, { body: { winner: w, score } }));
      }} />}
    </div>
  );
}
