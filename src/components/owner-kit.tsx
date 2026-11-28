// Small shared pieces for owner dashboard pages: server picker hook, switch, setting row, header.
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Select } from "./select";
import { listServers, type OwnedServer } from "../data/owner";
import { avatar } from "../lib/avatar";
import { useSession } from "../lib/session";

export const ACH_ICON: Record<string, string> = {
  diamond: "/blob/18abe6a5f97f1a13a3b879dd38224ed7.png", sword: "/blob/b884de1daa24b6f9aeb4d49e06934ade.png", pickaxe: "/blob/1bad8c8ff0952b934f4d1310c0375b89.png",
  clock: "/blob/ceda10c5ff43e92720098d902ed85450.png", star: "/blob/6f3871242fbb5f4377a05476a767c4b9.png", dragon: "/blob/6498492552fe2f384a538370d6cdc894.png",
  crown: "/blob/a9f31e10eb38865586174b01bb4f64d3.png", heart: "/blob/14813b7fe530e52011c23f8691fa6ab6.png",
};

/** The owner's servers and which one the page is showing. */
export function useOwnerServer() {
  const { user } = useSession();
  const [servers, setServers] = useState<OwnedServer[] | null>(null);
  const [sid, setSid] = useState("");
  useEffect(() => { if (user) listServers().then((s) => { setServers(s); setSid((x) => x || s[0]?.id || ""); }).catch(() => setServers([])); }, [user]);
  return { servers, sid, setSid, server: servers?.find((s) => s.id === sid) };
}

export function Switch({ on, label, onChange, disabled }: { on: boolean; label: string; onChange: (v: boolean) => void; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} style={{display: "inline-block", width: "40px", height: "22px", borderRadius: "11px", background: on ? "#4F5BEA" : "#222226", position: "relative", flex: "none", border: "0", padding: "0", cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.6 : 1}}><span style={{position: "absolute", top: "3px", left: on ? "21px" : "3px", width: "16px", height: "16px", borderRadius: "50%", background: "#FFFFFF", transition: "left .15s"}} /></button>;
}

export function SettingRow({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return <div style={{display: "flex", alignItems: "center", gap: "16px", padding: "16px 0", borderTop: "1px solid #19191C"}}><div style={{flex: "1", minWidth: "0"}}><div style={{fontSize: "14px", fontWeight: "500"}}>{title}</div>{hint && <div style={{fontSize: "12px", color: "#8E8E96"}}>{hint}</div>}</div>{children}</div>;
}

export const ownerField: CSSProperties = {height: "38px", padding: "0 12px", borderRadius: "10px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "14px", color: "#EDEDEF", fontFamily: "inherit", outline: "0", boxSizing: "border-box"};

export function OwnerHeader({ title, servers, sid, setSid, extra }: { title: string; servers: OwnedServer[] | null; sid: string; setSid: (v: string) => void; extra?: ReactNode }) {
  const { user } = useSession();
  const me = avatar(user?.avatar);
  return (
    <div style={{display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap"}}>
      <div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em", minWidth: "160px"}}>{title}</div>
      {extra}
      {servers && servers.length > 1 && <Select aria-label="Server" value={sid} onChange={setSid} options={servers.map((s) => ({ value: s.id, label: s.name }))} style={{...ownerField, height: "40px", width: "200px"}} />}
      <img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} />
    </div>
  );
}

export function NoServer({ what }: { what: string }) {
  return <div style={{padding: "24px", borderRadius: "16px", background: "#121214", display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap"}}><span style={{flex: "1", fontSize: "14px", color: "#8E8E96"}}>{`Add a server first, then ${what}.`}</span><Link to="/setup" style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", display: "inline-flex", alignItems: "center"}}>Add your server</Link></div>;
}
