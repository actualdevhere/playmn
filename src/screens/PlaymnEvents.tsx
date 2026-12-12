// Events: real events from /api/events in the design's styles. Pick an upcoming event to see it (details, prizes, bracket) and register.
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { type PlaymnEvent, eventWhen } from "../data/events";
import { Bracket, type BracketMatch } from "../components/bracket";
import { api } from "../lib/api";
import { loginPath, useSession } from "../lib/session";
import "./PlaymnEvents.css";

const btn = {height: "44px", padding: "0 18px", borderRadius: "10px", fontSize: "14px", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", fontFamily: "inherit"} as const;

export default function PlaymnEvents() {
  const { user } = useSession();
  const userId = user?.id;
  const [events, setEvents] = useState<PlaymnEvent[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoadError(false);
    api<{ events: PlaymnEvent[] }>("/events")
      .then(result => { if (active) setEvents(result.events); })
      .catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [attempt, userId]);

  function updateRegistration(eventId: string, mine: boolean) {
    setEvents(current => current?.map(event => event.id === eventId && !!event.mine !== mine
      ? { ...event, mine, registered: Math.max(0, (event.registered ?? 0) + (mine ? 1 : -1)) } : event) ?? null);
    setAttempt(value => value + 1);
  }

  if (loadError && !events) return <p role="status">Couldn’t load events.{" "}
    <button type="button" onClick={() => setAttempt(value => value + 1)}>Try again</button>
  </p>;
  if (!events) return <p role="status">Loading events…</p>;
  return events.length ? <RealEvents events={events} onRegistration={updateRegistration} /> : <NoEvents />;
}

function NoEvents() {
  const { user } = useSession();
  return (
    <div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}>
      <section className="event-hero" style={{borderRadius: "20px", background: "#121214", display: "flex", alignItems: "center", gap: "28px", flexWrap: "wrap"}}>
        <span style={{width: "72px", height: "72px", borderRadius: "18px", background: "#4F5BEA22", display: "flex", alignItems: "center", justifyContent: "center", flex: "none", fontSize: "clamp(24px, 5vw, 34px)"}} aria-hidden="true">{"🏆"}</span>
        <div style={{flex: "1", minWidth: 0}}>
          <div style={{fontSize: "13px", color: "#4F5BEA", fontWeight: "600"}}>{"Events"}</div>
          <div style={{marginTop: "6px", fontSize: "clamp(24px, 5vw, 34px)", fontWeight: "800", letterSpacing: "-0.02em"}}>{"No events scheduled yet"}</div>
          <div style={{marginTop: "6px", fontSize: "14px", color: "#8E8E96"}}>{"Cups, build battles and tournaments from Playmn servers show up here. Register in one tap; brackets update live."}</div>
        </div>
        <div style={{display: "flex", gap: "10px", flexWrap: "wrap"}}>
          <Link to="/" style={{...btn, background: "#19191C", color: "#EDEDEF", fontWeight: "500"}}>{"Browse servers"}</Link>
          {user && <Link to="/owner/events" style={{...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600"}}>{"Host an event"}</Link>}
        </div>
      </section>
    </div>
  );
}

function RealEvents({ events, onRegistration }: { events: PlaymnEvent[]; onRegistration: (id: string, mine: boolean) => void }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const [err, setErr] = useState("");
  const [params, setParams] = useSearchParams();
  const [pending, setPending] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusSelection = useRef(false);
  const picked = params.get("event");
  const hero = events.find((e) => e.id === picked) ?? events.find((e) => e.status === "Live") ?? events[0];
  const rest = events.filter((e) => e !== hero);
  useEffect(() => {
    if (!focusSelection.current) return;
    focusSelection.current = false;
    heading.current?.focus();
  }, [picked]);
  const closed = (e: PlaymnEvent) => e.status === "Ended" || (e.signupsClose ?? e.startsAt) <= Date.now();
  const toggle = async (e: PlaymnEvent) => {
    if (pending) return;
    if (!user) return navigate(loginPath());
    setErr("");
    setPending(true);
    try {
      await api(`/events/${e.id}/register`, { method: e.mine ? "DELETE" : "POST" });
      onRegistration(e.id, !e.mine);
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setPending(false);
    }
  };
  const regLabel = (e: PlaymnEvent) => {
    if (pending) return "Saving…";
    if (e.mine) return e.status === "Ended" ? "Registered" : "Cancel registration";
    if (closed(e)) return "Sign-ups closed";
    if ((e.registered ?? 0) >= e.players) return "Full";
    return "Register";
  };
  const details = (e: PlaymnEvent) => [`${e.teamSize}`, e.match, e.format, e.minTier, e.prizes[0] && `Prize: ${e.prizes[0]}`].filter(Boolean).join(" · ");
  return (
    <div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}>
      <section className="event-hero" style={{borderRadius: "20px", background: "#121214", display: "flex", alignItems: "center", gap: "28px", flexWrap: "wrap"}}>
        <span style={{width: "72px", height: "72px", borderRadius: "18px", background: "#4F5BEA22", display: "flex", alignItems: "center", justifyContent: "center", flex: "none"}}><svg width="34" height="34" viewBox="0 0 24 24" fill="#4F5BEA" style={{color: "#4F5BEA", flex: "none"}} aria-hidden="true"><rect x="10.7" y="1" width="2.6" height="19" rx="1.3" transform="rotate(45 12 12)" /><rect x="10.7" y="1" width="2.6" height="19" rx="1.3" transform="rotate(-45 12 12)" /><rect x="2.5" y="15" width="7" height="3" rx="1.5" transform="rotate(45 6 16.5)" /><rect x="14.5" y="15" width="7" height="3" rx="1.5" transform="rotate(-45 18 16.5)" /></svg></span>
        <div style={{flex: "1", minWidth: 0}}>
          <div style={{fontSize: "13px", color: "#4F5BEA", fontWeight: "600"}}>{hero.status === "Ended" ? `Finished · ${hero.server}` : hero.status === "Live" ? `Live now · ${hero.server}` : `${eventWhen(hero.startsAt)} · ${hero.server}`}</div>
          <h1 ref={heading} tabIndex={-1} className="event-title">{hero.name}</h1>
          <div style={{marginTop: "6px"}}><span style={{fontSize: "14px", color: "#8E8E96"}}>{details(hero)}</span></div>
        </div>
        <div style={{display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap"}}>
          <span style={{fontSize: "13px", color: "#8E8E96"}} role="status">{`${hero.mine ? "You’re registered · " : ""}${hero.registered ?? 0} / ${hero.players} spots filled`}</span>
          <Link to={`/server/${hero.slug}`} style={{...btn, background: "#19191C", color: "#EDEDEF", fontWeight: "500"}}>{"Server"}</Link>
          <button type="button" disabled={pending || hero.status === "Ended" || (!hero.mine && (closed(hero) || (hero.registered ?? 0) >= hero.players))} onClick={() => toggle(hero)} style={{...btn, background: hero.mine ? "#19191C" : "#4F5BEA", color: hero.mine ? "#EDEDEF" : "#FFF", fontWeight: "600", opacity: !hero.mine && closed(hero) ? 0.5 : 1}}>{regLabel(hero)}</button>
        </div>
      </section>
      {err && <div role="alert" style={{marginTop: "-24px", fontSize: "13px", color: "#FF8A5B"}}>{err}</div>}
      {(hero.rounds ?? 0) > 0 && <LiveBracket key={hero.id} eventId={hero.id} />}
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
        <div style={{display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: "18px"}}><h2 style={{margin: "0", fontSize: "26px", letterSpacing: "-0.02em"}}>{"More events"}</h2></div>
        {rest.length === 0 && <div style={{padding: "14px 0", borderTop: "1px solid #19191C", fontSize: "14px", color: "#8E8E96"}}>{"Nothing else scheduled yet."}</div>}
        <div className="event-grid">{rest.map((e) => (
          <button key={e.id} type="button" aria-label={`${e.name}, ${eventWhen(e.startsAt)}`} disabled={pending} onClick={() => { setErr(""); focusSelection.current = true; setParams({ event: e.id }); }} style={{padding: "18px", borderRadius: "16px", background: "#121214", textDecoration: "none", color: "#EDEDEF", display: "flex", flexDirection: "column", gap: "10px", border: "0", cursor: "pointer", textAlign: "left", fontFamily: "inherit", boxShadow: e.mine ? "inset 0 0 0 1px #4F5BEA" : undefined}}>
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
