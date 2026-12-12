// Login & security settings. Started from the generated design page; keeps its exact styles.
import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { discordSignIn, refreshSession, useSession } from "../lib/session";
import { FEED_ICONS } from "../components/feed-icons";

const FIELD: CSSProperties = { height: "44px", padding: "0 14px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", color: "#EDEDEF", fontSize: "14px", fontFamily: "inherit", outline: "0", width: "200px" };
export default function PlaymnSecurity() {
  const [busy, setBusy] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [pwError, setPwError] = useState("");
  const [notice, setNotice] = useState("");

  const { user } = useSession();
  const discordLinked = !!user?.discord;
  const toggleDiscord = async () => {
    if (busy) return;
    if (!discordLinked) { discordSignIn("/security"); return; }
    setBusy(true);
    setNotice("");
    try {
      await api("/auth/discord/unlink", { body: {} });
      await refreshSession();
      setNotice("Discord unlinked.");
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    if (new URLSearchParams(location.search).get("error") === "discord-taken") setNotice("That Discord account is linked to another Playmn account.");
  }, []);
  const savePassword = async () => {
    if (busy) return;
    if (pw.length < 8) return setPwError("Use at least 8 characters.");
    if (pw !== pw2) return setPwError("The passwords don't match.");
    setBusy(true);
    setPwError("");
    setNotice("");
    try {
      await api("/auth/password", { body: { password: pw } });
      await refreshSession();
      setPw(""); setPw2(""); setPwOpen(false); setNotice("Password saved.");
    } catch (error) {
      setPwError((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}><section style={{paddingTop: "24px", display: "flex", gap: "48px"}}><div style={{width: "200px", flex: "none", display: "flex", flexDirection: "column", gap: "4px"}}><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/edit-profile">{"Profile"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/link-game">{"Game profiles"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/skin">{"Skin"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "#19191C", color: "#EDEDEF", textDecoration: "none"}} to="/security">{"Login & security"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/connected">{"Connected apps"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/notifs">{"Notifications"}</Link><Link style={{height: "38px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", fontSize: "14px", background: "transparent", color: "#8E8E96", textDecoration: "none"}} to="/trust">{"Account standing"}</Link></div><div style={{flex: "1", maxWidth: "720px"}}><div style={{fontSize: "26px", fontWeight: "800"}}>{"Login & security"}</div>{" "}<div style={{fontSize: "16px", fontWeight: "600", margin: "24px 0 4px"}}>{"Sign-in methods"}</div>{" "}<div style={{display: "flex", alignItems: "center", gap: "14px", padding: "16px 0", borderTop: "1px solid #19191C"}}><span style={{width: "40px", height: "40px", borderRadius: "10px", background: "#5865F2", display: "flex", alignItems: "center", justifyContent: "center", flex: "none"}}><svg width="20" height="20" viewBox="0 0 24 24" fill="#FFF" style={{color: "#FFF", flex: "none"}} aria-hidden="true"><path d="M19.27 5.33C17.94 4.71 16.5 4.26 15 4a.1.1 0 0 0-.07.03c-.18.33-.39.76-.53 1.09a16.1 16.1 0 0 0-4.8 0c-.14-.34-.35-.76-.54-1.09c-.01-.02-.04-.03-.07-.03c-1.5.26-2.93.71-4.27 1.33c-.01 0-.02.01-.03.02c-2.72 4.07-3.47 8.03-3.1 11.95c0 .02.01.04.03.05c1.8 1.32 3.53 2.12 5.24 2.65c.03.01.06 0 .07-.02c.4-.55.76-1.13 1.07-1.74c.02-.04 0-.08-.04-.09c-.57-.22-1.110-.48-1.64-.78c-.04-.02-.04-.08-.01-.11c.11-.08.22-.17.33-.25c.02-.02.05-.02.07-.01c3.44 1.57 7.15 1.57 10.55 0c.02-.01.05-.01.07.01c.11.09.22.17.33.26c.04.03.04.09-.01.11c-.52.31-1.07.56-1.64.78c-.04.01-.05.06-.04.09c.32.61.68 1.19 1.07 1.74c.03.01.06.02.09.01c1.72-.53 3.45-1.33 5.25-2.65c.02-.01.03-.03.03-.05c.44-4.53-.73-8.46-3.1-11.95c-.01-.01-.02-.02-.04-.02M8.52 14.91c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12c0 1.17-.84 2.12-1.89 2.12m6.97 0c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12c0 1.17-.83 2.12-1.89 2.12" /></svg></span><div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{"Discord"}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{discordLinked ? `${user?.discord} · used to sign in` : "Sign in with your Discord account"}</div></div><span style={{fontSize: "12px", color: discordLinked ? "#4ADE80" : "#8E8E96"}}>{discordLinked ? <>{FEED_ICONS.Check} Linked</> : "Not linked"}</span><button type="button" onClick={toggleDiscord} disabled={busy || (discordLinked && !user?.hasPassword)} title={discordLinked && !user?.hasPassword ? "Set a password before unlinking Discord" : undefined} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer"}}>{discordLinked ? "Unlink" : "Link"}</button></div>{" "}<div style={{display: "flex", alignItems: "center", gap: "14px", padding: "16px 0", borderTop: "1px solid #19191C"}}><span style={{width: "40px", height: "40px", borderRadius: "10px", background: "#2F2F2F", display: "flex", alignItems: "center", justifyContent: "center", flex: "none"}}><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#FFFFFF" d="M2 3h9v9H2zm9 19H2v-9h9zM21 3v9h-9V3zm0 19h-9v-9h9z" /></svg></span><div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{"Microsoft"}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{"Microsoft sign-in is unavailable"}</div></div><span style={{fontSize: "12px", color: "#8E8E96"}}>{"Not linked"}</span><button type="button" disabled style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer"}}>{"Link"}</button></div>{" "}<div style={{display: "flex", alignItems: "center", gap: "14px", padding: "16px 0", borderTop: "1px solid #19191C"}}><span style={{width: "40px", height: "40px", borderRadius: "10px", background: "#222226", display: "flex", alignItems: "center", justifyContent: "center", flex: "none"}}><svg width="18" height="18" viewBox="0 0 24 24" fill="#EDEDEF" style={{color: "#EDEDEF", flex: "none"}} aria-hidden="true"><path fillRule="evenodd" d="M7 9V7a5 5 0 1 1 10 0v2a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3Zm2 0h6V7a3 3 0 1 0-6 0Zm3 4.5a1.5 1.5 0 0 0-1 2.6V18a1 1 0 0 0 2 0v-1.9a1.5 1.5 0 0 0-1-2.6Z" /></svg></span><div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{"Playmn password"}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{"Use your password to sign in to Playmn"}</div></div><span style={{fontSize: "12px", color: "#4ADE80"}}>{user?.hasPassword ? <>{FEED_ICONS.Check} Set</> : "Not set"}</span><button type="button" disabled={busy} onClick={() => setPwOpen(!pwOpen)} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer"}}>{pwOpen ? "Cancel" : user?.hasPassword ? "Change" : "Set password"}</button></div>{pwOpen && (
          <form onSubmit={(e) => { e.preventDefault(); savePassword(); }} style={{display: "flex", gap: "10px", padding: "0 0 16px 54px", alignItems: "center", flexWrap: "wrap"}}>
            <input type="password" autoComplete="new-password" readOnly={busy} className="design-input" aria-label="New password" placeholder="New password" value={pw} onChange={(e) => setPw(e.target.value)} style={FIELD} />
            <input type="password" autoComplete="new-password" readOnly={busy} className="design-input" aria-label="Repeat password" placeholder="Repeat password" value={pw2} onChange={(e) => setPw2(e.target.value)} style={FIELD} />
            <button type="submit" disabled={busy} style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", border: "0", cursor: "pointer"}}>Save password</button>
            {pwError && <span style={{fontSize: "12px", color: "#FF8A5B", width: "100%"}}>{pwError}</span>}
          </form>
        )}{" "}<div style={{fontSize: "16px", fontWeight: "600", margin: "28px 0 4px"}}>{"Protection"}</div>{" "}<div style={{display: "flex", alignItems: "center", gap: "14px", padding: "16px 0", borderTop: "1px solid #19191C"}}><span style={{width: "40px", height: "40px", borderRadius: "10px", background: "#222226", display: "flex", alignItems: "center", justifyContent: "center", flex: "none"}}><svg width="18" height="18" viewBox="0 0 24 24" fill="#EDEDEF" style={{color: "#EDEDEF", flex: "none"}} aria-hidden="true"><path fillRule="evenodd" d="M12 2.5 19 5v6.5c0 4.6-3 8.3-7 10-4-1.7-7-5.4-7-10V5Zm3.2 6.8a1 1 0 0 0-1.4 0L11 12.1l-.8-.8a1 1 0 0 0-1.4 1.4l1.5 1.5a1 1 0 0 0 1.4 0l3.5-3.5a1 1 0 0 0 0-1.4Z" /></svg></span><div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{"2-step login"}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{"Authenticator sign-in is unavailable"}</div></div><span style={{fontSize: "12px", color: "#8E8E96"}}>{"Off"}</span><button type="button" disabled style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer"}}>{"Turn on"}</button></div>{" "}<div style={{display: "flex", alignItems: "center", gap: "14px", padding: "16px 0", borderTop: "1px solid #19191C"}}><span style={{width: "40px", height: "40px", borderRadius: "10px", background: "#222226", display: "flex", alignItems: "center", justifyContent: "center", flex: "none"}}><svg width="18" height="18" viewBox="0 0 24 24" fill="#EDEDEF" style={{color: "#EDEDEF", flex: "none"}} aria-hidden="true"><path fillRule="evenodd" d="M8.5 4a6 6 0 0 1 5.6 8.1l7.2 7.2a1.2 1.2 0 0 1 0 1.7l-1 1a1.2 1.2 0 0 1-1.7 0l-.9-.9-1.2 1.2a1 1 0 0 1-1.4 0l-.7-.7a1 1 0 0 1 0-1.4l1.2-1.2-3.6-3.6A6 6 0 1 1 8.5 4Zm-1.2 3.5a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6Z" /></svg></span><div style={{flex: "1"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{"Backup codes"}</div><div style={{fontSize: "12px", color: "#8E8E96"}}>{"Requires 2-step login"}</div></div><button type="button" disabled style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer"}}>{"View"}</button></div>{" "}<div role="status" style={{fontSize: "12px", color: "#8E8E96", marginTop: "14px"}}>{notice || "Keep at least one sign-in method."}</div></div></section></div>{" "}
    </>
  );
}
