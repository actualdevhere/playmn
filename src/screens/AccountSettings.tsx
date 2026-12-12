import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { api } from "../lib/api";
import { refreshNotifications } from "../lib/notifications";
import { useSession } from "../lib/session";

const links = [
  ["/edit-profile", "Profile"], ["/link-game", "Game profiles"], ["/skin", "Skin"],
  ["/security", "Login & security"], ["/connected", "Connected apps"],
  ["/notifs", "Notifications"], ["/trust", "Account standing"],
];
const row: CSSProperties = {display: "flex", alignItems: "center", gap: "12px", padding: "12px 0", borderTop: "1px solid #19191C", fontSize: "14px"};
const button: CSSProperties = {minHeight: "38px", padding: "0 12px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", textDecoration: "none", display: "inline-flex", alignItems: "center", border: 0, cursor: "pointer"};

function SettingsPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="server-cols" style={{paddingTop: "40px", display: "grid", gridTemplateColumns: "200px minmax(0, 760px)", gap: "48px", alignItems: "start"}}>
      <nav aria-label="Account settings" style={{display: "flex", flexDirection: "column", gap: "4px"}}>
        {links.map(([path, label]) => <NavLink key={path} to={path} style={({isActive}) => ({
          ...button, background: isActive ? "#19191C" : "transparent", color: isActive ? "#EDEDEF" : "#8E8E96", fontSize: "14px",
        })}>{label}</NavLink>)}
      </nav>
      <div>
        <h1 style={{margin: "0 0 24px", fontSize: "26px", fontWeight: 800}}>{title}</h1>
        {children}
      </div>
    </section>
  );
}

const categories = ["Forum", "Servers", "Achievements", "Ranked"] as const;
type Category = typeof categories[number];
type Preferences = Partial<Record<Category, boolean>>;
const preferencePath = "/kv/notifications%3Asite";

export function NotificationSettings() {
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let active = true;
    setNotice("");
    api<{ value: Preferences | null }>(preferencePath)
      .then(({value}) => { if (active) setPreferences(value ?? {}); })
      .catch((error: Error) => { if (active) setNotice(error.message); });
    return () => { active = false; };
  }, [attempt]);

  async function toggle(category: Category) {
    if (!preferences || busy) return;
    setBusy(true);
    setNotice("");
    const next = {...preferences, [category]: preferences[category] === false};
    try {
      await api(preferencePath, {method: "PUT", body: next});
      setPreferences(next);
      refreshNotifications();
      setNotice("Saved");
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsPanel title="Notifications">
      <div style={{...row, border: 0, color: "#8E8E96", fontSize: "12px"}}>
        <strong style={{flex: 1, color: "#EDEDEF", fontSize: "15px"}}>Player settings</strong>
        <span style={{width: 44}}>Discord</span><span style={{width: 44}}>Game</span><span style={{width: 44}}>Site</span>
      </div>
      {preferences && categories.map(category => {
        const enabled = preferences[category] !== false;
        return <div key={category} style={row}>
          <span style={{flex: 1}}>{category}</span>
          <span title="Discord delivery is unavailable" style={{width: 44, color: "#8E8E96"}}>—</span>
          <span title="In-game delivery is unavailable" style={{width: 44, color: "#8E8E96"}}>—</span>
          <button type="button" role="switch" aria-checked={enabled} aria-label={`${category} site notifications`} disabled={busy} onClick={() => void toggle(category)}
            style={{position: "relative", width: 40, height: 22, marginRight: 4, borderRadius: 11, background: enabled ? "#4F5BEA" : "#222226", border: 0, padding: 0, cursor: "pointer"}}>
            <span style={{position: "absolute", top: 3, ...(enabled ? {right: 3} : {left: 3}), width: 16, height: 16, borderRadius: "50%", background: "#FFF"}} />
          </button>
        </div>;
      })}
      <p role="status" style={{color: "#8E8E96", fontSize: "13px"}}>{notice || (preferences ? "Choose which notifications appear on Playmn." : "Loading preferences…")}
        {!preferences && notice && <button type="button" style={button} onClick={() => setAttempt(value => value + 1)}>Try again</button>}
      </p>
      <Link to="/notif-list" style={button}>Open notifications</Link>
    </SettingsPanel>
  );
}

export function GameProfiles() {
  const { user } = useSession();
  return <SettingsPanel title="Game profiles">
    <div style={row}>
      <img src="/blob/9130d44192929807f92dd0fed5064ee3.png" alt="" width="36" height="36" />
      <div style={{flex: 1}}><strong>{user?.name}</strong><div style={{fontSize: "12px", color: "#8E8E96"}}>Minecraft · Playmn account name</div></div>
      <Link style={button} to="/profile-overview">View profile</Link>
    </div>
    <div style={{...row, fontSize: "13px", color: "#8E8E96"}}>External game account linking is unavailable.</div>
  </SettingsPanel>;
}

export function AccountStanding() {
  const [standing, setStanding] = useState<{ mutedUntil: number | null } | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    api<{ mutedUntil: number | null }>("/account/standing")
      .then(result => { if (active) setStanding(result); })
      .catch((failure: Error) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [attempt]);

  return <SettingsPanel title="Account standing">
    <div style={row} role="status">
      {error || (standing ? standing.mutedUntil
        ? `Playmn chat mute until ${new Date(standing.mutedUntil).toLocaleString()}.`
        : "No active Playmn chat restriction."
        : "Loading account standing…")}
      {error && <button type="button" style={button} onClick={() => setAttempt(value => value + 1)}>Try again</button>}
    </div>
    <Link to="/support" style={button}>{standing?.mutedUntil ? "Contact support about this mute" : "Contact support"}</Link>
  </SettingsPanel>;
}
