// Connected apps and signed-in devices. Rebuilt from the generated design page with its exact styles.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link, useNavigate } from "react-router-dom";
import { setSessionUser } from "../lib/session";
import { api } from "../lib/api";

const BTN: CSSProperties = {height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer"};
type Session = { id: string; createdAt: number; expiresAt: number; ua: string; current: boolean };
/** "Chrome · Windows" from a user-agent string. */
function device(ua: string) {
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : ua ? "Browser" : "Unknown browser";
  const os = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  return [browser, os].filter(Boolean).join(" · ");
}
const day = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function Row({ title, detail, meta, action, onAction, disabled }: { title: string; detail: string; meta: string; action: string; onAction: () => void; disabled: boolean }) {
  return (
    <div style={{display: "flex", alignItems: "center", gap: "14px", padding: "16px 0", borderTop: "1px solid #19191C"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{title}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{detail}</div></div><span style={{fontSize: "13px", color: "#8E8E96"}}>{meta}</span><button type="button" onClick={onAction} disabled={disabled} aria-label={`${action}: ${title}`} style={BTN}>{action}</button></div>
  );
}

export default function PlaymnConnected() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setError("");
    try {
      const result = await api<{ sessions: Session[] }>("/auth/sessions");
      setSessions(result.sessions);
    } catch (failure) {
      setError((failure as Error).message);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function signOut(session?: Session) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (!session || session.current) {
        await api(session ? "/auth/logout" : "/auth/logout-all", { body: {} });
        setSessionUser(null);
        navigate("/logins");
      } else {
        await api(`/auth/sessions/${session.id}`, { method: "DELETE" });
        setSessions(items => items?.filter(item => item.id !== session.id) ?? null);
      }
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}><section style={{paddingTop: "24px", display: "flex", gap: "48px"}}><div style={{width: "200px", flex: "none", display: "flex", flexDirection: "column", gap: "4px"}}><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/edit-profile">{"Profile"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/link-game">{"Game profiles"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/skin">{"Skin"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/security">{"Login & security"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "#19191C", color: "#EDEDEF", textDecoration: "none"}} to="/connected">{"Connected apps"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/notifs">{"Notifications"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/trust">{"Account standing"}</Link></div><div style={{flex: "1", maxWidth: "760px"}}><div style={{fontSize: "26px", fontWeight: "800"}}>{"Connected apps"}</div><div style={{fontSize: "16px", fontWeight: "600", margin: "24px 0 4px"}}>{"Apps using Sign in with Playmn"}</div>
      <div style={{padding: "16px 0", borderTop: "1px solid #19191C", fontSize: "13px", color: "#8E8E96"}}>{"No apps can use your Playmn account. Apps you sign in to with Playmn will show here."}</div>
      <div style={{fontSize: "16px", fontWeight: "600", margin: "32px 0 4px"}}>{"Signed-in devices and servers"}</div>
      {error && <p role="status">{error} {!sessions && <button type="button" onClick={load} style={BTN}>Try again</button>}</p>}
      {!sessions && !error && <p role="status">Loading devices…</p>}
      {sessions?.map((x) => (
        <Row key={x.id} title={device(x.ua)} detail={x.current ? "This device" : `Signed in ${day(x.createdAt)}`} meta={x.current ? "Signed in" : `Until ${day(x.expiresAt)}`} action="Sign out" onAction={() => void signOut(x)} disabled={busy} />
      ))}
      <div style={{marginTop: "16px"}}><button type="button" onClick={() => void signOut()} disabled={busy} style={BTN}>{"Sign out everywhere"}</button></div></div></section></div>{" "}
    </>
  );
}
