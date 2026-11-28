// Events: real events from /api/events in the design's styles; the design's examples show until a server publishes one.
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { type PlaymnEvent, eventWhen } from "../data/events";
import { Bracket, type BracketMatch } from "../components/bracket";
import { api } from "../lib/api";
import { loginPath, useSession } from "../lib/session";
import { useStored } from "../lib/store";

const UPCOMING = [
  { id: "sword-cup-4-dec1", when: "Dec 1 · 20:00", name: "Sword Cup #4", server: "Khaan PvP", slots: (me: number) => `${32 + me} / 64` },
  { id: "build-battle", when: "Dec 5 · 18:00", name: "Build Battle", server: "Cubiq", slots: (me: number) => `${18 + me} / 40` },
  { id: "bedwars-duos", when: "Dec 7 · 21:00", name: "Bedwars Duos", server: "Mongol Bedwars", slots: (me: number) => `${12 + me} teams` },
];

function ExampleEvents() {
  const [joined, setJoined] = useStored<string[]>("events:registered", []);
  const isIn = (id: string) => joined.includes(id);
  const toggle = (id: string) => setJoined(isIn(id) ? joined.filter((x) => x !== id) : [...joined, id]);

  return (
    <>
      <div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}><section style={{padding: "32px", borderRadius: "20px", background: "#121214", display: "flex", alignItems: "center", gap: "28px"}}><span style={{width: "72px", height: "72px", borderRadius: "18px", background: "#4F5BEA22", display: "flex", alignItems: "center", justifyContent: "center"}}><svg width="34" height="34" viewBox="0 0 24 24" fill="#4F5BEA" style={{color: "#4F5BEA", flex: "none"}} aria-hidden="true"><rect x="10.7" y="1" width="2.6" height="19" rx="1.3" transform="rotate(45 12 12)" /><rect x="10.7" y="1" width="2.6" height="19" rx="1.3" transform="rotate(-45 12 12)" /><rect x="2.5" y="15" width="7" height="3" rx="1.5" transform="rotate(45 6 16.5)" /><rect x="14.5" y="15" width="7" height="3" rx="1.5" transform="rotate(-45 18 16.5)" /></svg></span><div style={{flex: "1"}}><div style={{fontSize: "13px", color: "#4F5BEA", fontWeight: "600"}}>{"Live now · Khaan PvP"}</div><div style={{marginTop: "6px", fontSize: "34px", fontWeight: "800", letterSpacing: "-0.02em"}}>{"Sword Cup #4"}</div><div style={{marginTop: "6px"}}><span style={{fontSize: "14px", color: "#8E8E96"}}>{"1v1 · Best of 3 · Prize: Gold rank on all servers"}</span></div></div><div style={{display: "flex", gap: "10px"}}><Link to="/in-game" style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px"}}>{"Watch"}</Link><button type="button" aria-pressed={isIn("sword-cup-4")} onClick={() => toggle("sword-cup-4")} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: isIn("sword-cup-4") ? "#19191C" : "#4F5BEA", color: isIn("sword-cup-4") ? "#EDEDEF" : "#FFF", fontSize: "14px", fontWeight: "600", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer"}}>{isIn("sword-cup-4") ? "Registered" : "Register"}</button></div></section><section><div style={{display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: "18px"}}><h2 style={{margin: "0", fontSize: "26px", letterSpacing: "-0.02em"}}>{"Bracket"}</h2></div><div style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}><div style={{display: "flex", gap: "48px", marginBottom: "12px"}}><span style={{width: "200px", fontSize: "12px", color: "#8E8E96"}}>{"Quarterfinal"}</span><span style={{width: "200px", fontSize: "12px", color: "#8E8E96"}}>{"Semifinal"}</span><span style={{width: "200px", fontSize: "12px", color: "#8E8E96"}}>{"Final"}</span></div><div style={{display: "flex", gap: "48px", height: "340px"}}><div style={{display: "flex", flexDirection: "column", justifyContent: "space-around", gap: "16px"}}><div style={{width: "200px", borderRadius: "10px", background: "#19191C", overflow: "hidden"}}><div style={{height: "36px", padding: "0 10px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{"Steve"}</span><b>{"2"}</b></div><div style={{height: "1px", background: "#222226"}} /><div style={{height: "36px", padding: "0 10px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#8E8E96"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{"Steve9"}</span><span>{"0"}</span></div></div><div style={{width: "200px", borderRadius: "10px", background: "#19191C", overflow: "hidden"}}><div style={{height: "36px", padding: "0 10px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{"Steve4"}</span><b>{"2"}</b></div><div style={{height: "1px", background: "#222226"}} /><div style={{height: "36px", padding: "0 10px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#8E8E96"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{"Steve3"}</span><span>{"0"}</span></div></div><div style={{width: "200px", borderRadius: "10px", background: "#19191C", overflow: "hidden"}}><div style={{height: "36px", padding: "0 10px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{"Steve7"}</span><b>{"2"}</b></div><div style={{height: "1px", background: "#222226"}} /><div style={{height: "36px", padding: "0 10px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#8E8E96"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{"Steve8"}</span><span>{"0"}</span></div></div><div style={{width: "200px", borderRadius: "10px", background: "#19191C", overflow: "hidden"}}><div style={{height: "36px", padding: "0 10px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#8E8E96"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{"Steve2"}</span><span>{"0"}</span></div><div style={{height: "1px", background: "#222226"}} /><div style={{height: "36px", padding: "0 10px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{"Steve5"}</span><b>{"2"}</b></div></div></div><div style={{display: "flex", flexDirection: "column", justifyContent: "space-around"}}><div style={{width: "200px", borderRadius: "10px", background: "#19191C", overflow: "hidden"}}><div style={{height: "36px", padding: "0 10px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{"Steve"}</span><b>{"2"}</b></div><div style={{height: "1px", background: "#222226"}} /><div style={{height: "36px", padding: "0 10px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#8E8E96"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{"Steve4"}</span><span>{"0"}</span></div></div><div style={{width: "200px", borderRadius: "10px", background: "#19191C", overflow: "hidden"}}><div style={{height: "36px", padding: "0 10px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{"Steve7"}</span><b>{"2"}</b></div><div style={{height: "1px", background: "#222226"}} /><div style={{height: "36px", padding: "0 10px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#8E8E96"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{"Steve5"}</span><span>{"0"}</span></div></div></div><div style={{display: "flex", flexDirection: "column", justifyContent: "center", gap: "8px"}}><span style={{fontSize: "12px", color: "#4F5BEA", fontWeight: "600"}}>{"Final · live"}</span><div style={{width: "200px", borderRadius: "10px", background: "#19191C", boxShadow: "inset 0 0 0 2px #4F5BEA"}}><div style={{height: "36px", padding: "0 10px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#8E8E96"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{"Steve"}</span></div><div style={{height: "1px", background: "#222226"}} /><div style={{height: "36px", padding: "0 10px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#8E8E96"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><span style={{flex: "1"}}>{"Steve7"}</span></div></div></div></div></div></section><section><div style={{display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: "18px"}}><h2 style={{margin: "0", fontSize: "26px", letterSpacing: "-0.02em"}}>{"Upcoming"}</h2></div><div style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "16px"}}>{UPCOMING.map((e) => {
            const on = isIn(e.id);
            return (
              <button key={e.id} type="button" aria-pressed={on} aria-label={`${on ? "Leave" : "Register for"} ${e.name}, ${e.when}`} onClick={() => toggle(e.id)} style={{padding: "18px", borderRadius: "16px", background: "#121214", textDecoration: "none", color: "#EDEDEF", display: "flex", flexDirection: "column", gap: "10px", border: "0", cursor: "pointer", textAlign: "left", fontFamily: "inherit", boxShadow: on ? "inset 0 0 0 1px #4F5BEA" : undefined}}><span style={{fontSize: "13px", color: "#4F5BEA", fontWeight: "600"}}>{e.when}</span><span style={{fontSize: "17px", fontWeight: "700"}}>{e.name}</span><span style={{display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#8E8E96", width: "100%"}}><span>{e.server}</span><span>{on ? `Registered · ${e.slots(1)}` : e.slots(0)}</span></span></button>
            );
          })}</div></section></div>{" "}
    </>
  );
}

const btn = {height: "44px", padding: "0 18px", borderRadius: "10px", fontSize: "14px", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", fontFamily: "inherit"} as const;

export default function PlaymnEvents() {
  const [events, setEvents] = useState<PlaymnEvent[] | null>(null);
  const load = useCallback(() => api<{ events: PlaymnEvent[] }>("/events").then((r) => setEvents(r.events)).catch(() => setEvents([])), []);
  useEffect(() => { load(); }, [load]);
  if (events === null) return <div style={{height: "60vh"}} aria-busy="true" />;
  return events.length ? <RealEvents events={events} reload={load} /> : <ExampleEvents />;
}

function RealEvents({ events, reload }: { events: PlaymnEvent[]; reload: () => void }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const [err, setErr] = useState("");
  const hero = events.find((e) => e.status === "Live") ?? events[0];
  const rest = events.filter((e) => e !== hero);
  const closed = (e: PlaymnEvent) => (e.signupsClose ?? e.startsAt) <= Date.now();
  const toggle = (e: PlaymnEvent) => {
    if (!user) return navigate(loginPath("/events"));
    setErr("");
    api(`/events/${e.id}/register`, { method: e.mine ? "DELETE" : "POST" }).then(reload).catch((x: Error) => setErr(x.message));
  };
  const regLabel = (e: PlaymnEvent) => (e.mine ? "Registered" : closed(e) ? "Sign-ups closed" : (e.registered ?? 0) >= e.players ? "Full" : "Register");
  const details = (e: PlaymnEvent) => [`${e.teamSize}`, e.match, e.format, e.minTier, e.prizes[0] && `Prize: ${e.prizes[0]}`].filter(Boolean).join(" · ");
  return (
    <div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}>
      <section className="hero-row" style={{padding: "32px", borderRadius: "20px", background: "#121214", display: "flex", alignItems: "center", gap: "28px", flexWrap: "wrap"}}>
        <span style={{width: "72px", height: "72px", borderRadius: "18px", background: "#4F5BEA22", display: "flex", alignItems: "center", justifyContent: "center", flex: "none"}}><svg width="34" height="34" viewBox="0 0 24 24" fill="#4F5BEA" style={{color: "#4F5BEA", flex: "none"}} aria-hidden="true"><rect x="10.7" y="1" width="2.6" height="19" rx="1.3" transform="rotate(45 12 12)" /><rect x="10.7" y="1" width="2.6" height="19" rx="1.3" transform="rotate(-45 12 12)" /><rect x="2.5" y="15" width="7" height="3" rx="1.5" transform="rotate(45 6 16.5)" /><rect x="14.5" y="15" width="7" height="3" rx="1.5" transform="rotate(-45 18 16.5)" /></svg></span>
        <div style={{flex: "1", minWidth: "220px"}}>
          <div style={{fontSize: "13px", color: "#4F5BEA", fontWeight: "600"}}>{hero.winner ? `Finished · ${hero.server}` : hero.status === "Live" ? `Live now · ${hero.server}` : `${eventWhen(hero.startsAt)} · ${hero.server}`}</div>
          <div style={{marginTop: "6px", fontSize: "34px", fontWeight: "800", letterSpacing: "-0.02em"}}>{hero.name}</div>
          <div style={{marginTop: "6px"}}><span style={{fontSize: "14px", color: "#8E8E96"}}>{details(hero)}</span></div>
        </div>
        <div style={{display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap"}}>
          <span style={{fontSize: "13px", color: "#8E8E96"}}>{`${hero.registered ?? 0} / ${hero.players}`}</span>
          <Link to={`/server/${hero.slug}`} style={{...btn, background: "#19191C", color: "#EDEDEF", fontWeight: "500"}}>{"Server"}</Link>
          <button type="button" aria-pressed={!!hero.mine} disabled={!hero.mine && (closed(hero) || (hero.registered ?? 0) >= hero.players)} onClick={() => toggle(hero)} style={{...btn, background: hero.mine ? "#19191C" : "#4F5BEA", color: hero.mine ? "#EDEDEF" : "#FFF", fontWeight: "600", opacity: !hero.mine && closed(hero) ? 0.5 : 1}}>{regLabel(hero)}</button>
        </div>
      </section>
      {err && <div role="alert" style={{marginTop: "-24px", fontSize: "13px", color: "#FF8A5B"}}>{err}</div>}
      {(hero.rounds ?? 0) > 0 && <LiveBracket eventId={hero.id} />}
      {hero.prizes.length > 0 && (
        <section>
          <div style={{display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: "18px"}}><h2 style={{margin: "0", fontSize: "26px", letterSpacing: "-0.02em"}}>{"Prizes"}</h2></div>
          {hero.prizes.map((p, i) => (
            <div key={i} style={{display: "flex", alignItems: "center", gap: "12px", padding: "14px 0", borderTop: "1px solid #19191C", fontSize: "14px"}}>
              <span style={{width: "28px", height: "28px", borderRadius: "8px", background: "#222226", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700"}}>{i + 1}</span>{p}
            </div>
          ))}
        </section>
      )}
      <section>
        <div style={{display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: "18px"}}><h2 style={{margin: "0", fontSize: "26px", letterSpacing: "-0.02em"}}>{"Upcoming"}</h2></div>
        {rest.length === 0 && <div style={{padding: "14px 0", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>Nothing else scheduled yet.</div>}
        <div className="card-grid" style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "16px"}}>{rest.map((e) => (
          <button key={e.id} type="button" aria-pressed={!!e.mine} aria-label={`${e.mine ? "Leave" : "Register for"} ${e.name}, ${eventWhen(e.startsAt)}`} onClick={() => toggle(e)} disabled={!e.mine && closed(e)} style={{padding: "18px", borderRadius: "16px", background: "#121214", textDecoration: "none", color: "#EDEDEF", display: "flex", flexDirection: "column", gap: "10px", border: "0", cursor: "pointer", textAlign: "left", fontFamily: "inherit", boxShadow: e.mine ? "inset 0 0 0 1px #4F5BEA" : undefined}}>
            <span style={{fontSize: "13px", color: "#4F5BEA", fontWeight: "600"}}>{e.status === "Live" ? "Live now" : eventWhen(e.startsAt)}</span>
            <span style={{fontSize: "17px", fontWeight: "700"}}>{e.name}</span>
            <span style={{fontSize: "13px", color: "#8E8E96"}}>{`${e.mode} · ${e.teamSize} · ${e.match}`}</span>
            <span style={{display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#8E8E96", width: "100%"}}><span>{e.server}</span><span>{e.mine ? `Registered · ${e.registered} / ${e.players}` : `${e.registered ?? 0} / ${e.players}`}</span></span>
          </button>
        ))}</div>
      </section>
    </div>
  );
}

function LiveBracket({ eventId }: { eventId: string }) {
  const [b, setB] = useState<{ rounds: number; matches: BracketMatch[]; winner: string | null } | null>(null);
  useEffect(() => {
    const load = () => api<{ rounds: number; matches: BracketMatch[]; winner: string | null }>(`/events/${eventId}/bracket`).then(setB).catch(() => {});
    load(); const t = setInterval(load, 15000); return () => clearInterval(t);
  }, [eventId]);
  if (!b || !b.rounds) return null;
  return (
    <section>
      <div style={{display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: "18px"}}><h2 style={{margin: "0", fontSize: "26px", letterSpacing: "-0.02em"}}>{"Bracket"}</h2>{b.winner && <span style={{fontSize: "14px", color: "#F59E0B", fontWeight: "600"}}>{`🏆 ${b.winner}`}</span>}</div>
      <div style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}><Bracket rounds={b.rounds} matches={b.matches} winner={b.winner} /></div>
    </section>
  );
}
