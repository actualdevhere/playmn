// Connected apps and signed-in devices. Rebuilt from the generated design page with its exact styles.
import { useEffect, useState, type CSSProperties } from "react";
import { Link, useNavigate } from "react-router-dom";
import { logOut } from "../lib/session";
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

function Row({ title, detail, meta, action, onAction }: { title: string; detail: string; meta: string; action: string; onAction: () => void }) {
  return (
    <div style={{display: "flex", alignItems: "center", gap: "14px", padding: "16px 0", borderTop: "1px solid #19191C"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{title}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{detail}</div></div><span style={{fontSize: "13px", color: "#8E8E96"}}>{meta}</span><button type="button" onClick={onAction} aria-label={`${action}: ${title}`} style={BTN}>{action}</button></div>
  );
}

export default function PlaymnConnected() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const load = () => api<{ sessions: Session[] }>("/auth/sessions").then((r) => setSessions(r.sessions)).catch(() => setSessions([]));
  useEffect(() => { load(); }, []);
  const signOut = (x: Session) => {
    if (x.current) { logOut().then(() => navigate("/logins")); return; }
    api(`/auth/sessions/${x.id}`, { method: "DELETE" }).then(load).catch(() => {});
  };
  const signOutEverywhere = () => { logOut(true).then(() => navigate("/logins")); };

  return (
    <>
      <div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}><section style={{paddingTop: "24px", display: "flex", gap: "48px"}}><div style={{width: "200px", flex: "none", display: "flex", flexDirection: "column", gap: "4px"}}><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/edit-profile">{"Profile"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/link-game">{"Game profiles"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/skin">{"Skin"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/security">{"Login & security"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "#19191C", color: "#EDEDEF", textDecoration: "none"}} to="/connected">{"Connected apps"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/notifs">{"Notifications"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/trust">{"Account standing"}</Link></div><div style={{flex: "1", maxWidth: "760px"}}><div style={{fontSize: "26px", fontWeight: "800"}}>{"Connected apps"}</div><div style={{fontSize: "16px", fontWeight: "600", margin: "24px 0 4px"}}>{"Apps using Sign in with Playmn"}</div>
      <div style={{padding: "16px 0", borderTop: "1px solid #19191C", fontSize: "13px", color: "#8E8E96"}}>{"No apps can use your Playmn account. Apps you sign in to with Playmn will show here."}</div>
      <div style={{fontSize: "16px", fontWeight: "600", margin: "32px 0 4px"}}>{"Signed-in devices and servers"}</div>
      {sessions?.map((x) => (
        <Row key={x.id} title={device(x.ua)} detail={x.current ? "This device" : `Signed in ${day(x.createdAt)}`} meta={x.current ? "Signed in" : `Until ${day(x.expiresAt)}`} action="Sign out" onAction={() => signOut(x)} />
      ))}
      <div style={{marginTop: "16px"}}><button type="button" onClick={signOutEverywhere} style={BTN}>{"Sign out everywhere"}</button></div></div></section></div>{" "}
    </>
  );
}
