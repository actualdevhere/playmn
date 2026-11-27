// Connected apps and signed-in devices. Rebuilt from the generated design page with its exact styles.
import type { CSSProperties } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSession } from "../lib/session";
import { useStored } from "../lib/store";

const BTN: CSSProperties = {height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer"};
const APPS = [
  { id: "khaan-clan", name: "Khaan Clan", scopes: "Name, tiers, servers", when: "Today" },
  { id: "cubiq-store", name: "Cubiq store", scopes: "Name, skin", when: "Nov 20" },
  { id: "ranked-bot", name: "Ranked Bot (Discord)", scopes: "Tiers, send messages", when: "Nov 2" },
];
const DEVICES = [
  { id: "cubiq", name: "Cubiq · Minecraft", detail: "IP 202.x · Ulaanbaatar", status: "Remembered · 24 days left" },
  { id: "khaan", name: "Khaan PvP · Minecraft", detail: "IP 202.x · Ulaanbaatar", status: "Remembered · 9 days left" },
  { id: "this", name: "Chrome · Windows", detail: "This device", status: "Signed in" },
];

function Row({ title, detail, meta, action, onAction }: { title: string; detail: string; meta: string; action: string; onAction: () => void }) {
  return (
    <div style={{display: "flex", alignItems: "center", gap: "14px", padding: "16px 0", borderTop: "1px solid #19191C"}}><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /><div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{title}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{detail}</div></div><span style={{fontSize: "13px", color: "#8E8E96"}}>{meta}</span><button type="button" onClick={onAction} aria-label={`${action}: ${title}`} style={BTN}>{action}</button></div>
  );
}

export default function PlaymnConnected() {
  const navigate = useNavigate();
  const [, setSession] = useSession();
  const [removed, setRemoved] = useStored<string[]>("account:apps-removed", []);
  const [signedOut, setSignedOut] = useStored<string[]>("account:devices-signed-out", []);
  const signOut = (id: string) => {
    if (id === "this") { setSession(null); navigate("/logins"); return; }
    setSignedOut([...signedOut, id]);
  };
  const signOutEverywhere = () => { setSignedOut(DEVICES.map((d) => d.id)); setSession(null); navigate("/logins"); };

  return (
    <>
      <style>{"body{margin:0;background:#0A0A0B} a{color:#4F5BEA} a:hover{color:#FF6B6F} button{font-family:inherit}"}</style>
      {" "}{" "}<div style={{width: "100%", minHeight: "900px", background: "#0A0A0B", fontFamily: "Inter, system-ui, sans-serif", color: "#EDEDEF"}}><div style={{maxWidth: "1240px", margin: "0 auto", padding: "0 40px 64px"}}><header style={{height: "72px", display: "flex", alignItems: "center", gap: "28px"}}><Link style={{display: "flex"}} to="/network"><img src="/blob/110ea224620a157ccbdaa0699f45c570.png" alt="Playmn" style={{height: "28px", width: "auto", flex: "none", display: "block"}} /></Link><nav style={{flex: "1", display: "flex", gap: "4px"}}><Link style={{height: "36px", padding: "0 14px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "transparent", color: "#8E8E96"}} to="/servers">{"Servers"}</Link><Link style={{height: "36px", padding: "0 14px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "transparent", color: "#8E8E96"}} to="/ranked">{"Ranked"}</Link><Link style={{height: "36px", padding: "0 14px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "transparent", color: "#8E8E96"}} to="/tiers">{"Tiers"}</Link><Link style={{height: "36px", padding: "0 14px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "transparent", color: "#8E8E96"}} to="/season">{"Seasons"}</Link><Link style={{height: "36px", padding: "0 14px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "transparent", color: "#8E8E96"}} to="/events">{"Events"}</Link><Link style={{height: "36px", padding: "0 14px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", textDecoration: "none", background: "transparent", color: "#8E8E96"}} to="/feed">{"Forum"}</Link></nav><span style={{width: "220px", height: "38px", padding: "0 12px", borderRadius: "10px", background: "#121214", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#8E8E96"}}><svg width="15" height="15" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><path fillRule="evenodd" d="M10.5 3a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15Zm0 3a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z" /><rect x="15" y="14" width="3" height="8" rx="1.5" transform="rotate(-45 16.5 18)" /></svg>{"Players, servers"}</span><Link aria-label="Messages" style={{position: "relative", width: "38px", height: "38px", borderRadius: "10px", display: "flex", alignItems: "center", justifyContent: "center", background: "#121214"}} to="/messages"><svg width="17" height="17" viewBox="0 0 24 24" fill="#EDEDEF" style={{color: "#EDEDEF", flex: "none"}} aria-hidden="true"><path d="M5 4h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 4v-4H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" /></svg><span style={{position: "absolute", top: "-4px", right: "-4px", minWidth: "18px", height: "18px", padding: "0 5px", boxSizing: "border-box", borderRadius: "9px", background: "#4F5BEA", color: "#FFF", fontSize: "10px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center"}}>{"3"}</span></Link><Link aria-label="Notifications" style={{width: "38px", height: "38px", borderRadius: "10px", display: "flex", alignItems: "center", justifyContent: "center", background: "#121214"}} to="/notif-list"><svg width="17" height="17" viewBox="0 0 24 24" fill="#8E8E96" style={{color: "#8E8E96", flex: "none"}} aria-hidden="true"><path d="M12 2.5a6 6 0 0 1 6 6v3.6l1.6 2.6a1.5 1.5 0 0 1-1.3 2.3H5.7a1.5 1.5 0 0 1-1.3-2.3L6 12.1V8.5a6 6 0 0 1 6-6Z" /><rect x="9" y="18.5" width="6" height="3" rx="1.5" /></svg></Link><Link style={{display: "flex", alignItems: "center", gap: "10px", textDecoration: "none", color: "#EDEDEF", fontSize: "14px"}} to="/identity"><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="34" height="34" style={{width: "34px", height: "34px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} />{"Steve"}</Link></header><div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}><section style={{paddingTop: "24px", display: "flex", gap: "48px"}}><div style={{width: "200px", flex: "none", display: "flex", flexDirection: "column", gap: "4px"}}><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/edit-profile">{"Profile"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/link-game">{"Game profiles"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/skin">{"Skin"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/security">{"Login & security"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "#19191C", color: "#EDEDEF", textDecoration: "none"}} to="/connected">{"Connected apps"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/notifs">{"Notifications"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/trust">{"Account standing"}</Link></div><div style={{flex: "1", maxWidth: "760px"}}><div style={{fontSize: "26px", fontWeight: "800"}}>{"Connected apps"}</div><div style={{fontSize: "16px", fontWeight: "600", margin: "24px 0 4px"}}>{"Apps using Sign in with Playmn"}</div>
      {APPS.filter((x) => !removed.includes(x.id)).map((x) => (
        <Row key={x.id} title={x.name} detail={x.scopes} meta={x.when} action="Remove" onAction={() => setRemoved([...removed, x.id])} />
      ))}
      {APPS.every((x) => removed.includes(x.id)) && <div style={{padding: "16px 0", borderTop: "1px solid #19191C", fontSize: "13px", color: "#8E8E96"}}>No apps can use your Playmn account.</div>}
      <div style={{fontSize: "16px", fontWeight: "600", margin: "32px 0 4px"}}>{"Signed-in devices and servers"}</div>
      {DEVICES.filter((d) => !signedOut.includes(d.id)).map((d) => (
        <Row key={d.id} title={d.name} detail={d.detail} meta={d.status} action="Sign out" onAction={() => signOut(d.id)} />
      ))}
      <div style={{marginTop: "16px"}}><button type="button" onClick={signOutEverywhere} style={BTN}>{"Sign out everywhere"}</button></div></div></section></div></div></div>{" "}
    </>
  );
}
