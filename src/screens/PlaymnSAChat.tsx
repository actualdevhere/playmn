// Super-admin chat reports: reported direct messages with the lines around them. Design's Chat reports styles.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { useSession } from "../lib/session";

type Line = { id: string; text: string; at: number; name: string; reported: boolean };
type Report = { id: string; count: number; reasons: string[]; at: number; text: string; sender: string; senderId: string; muted: boolean; banned: boolean; context: Line[] };
const btn: CSSProperties = {height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", display: "inline-flex", alignItems: "center", border: "0", cursor: "pointer", fontFamily: "inherit"};
const time = (t: number) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export default function PlaymnSAChat() {
  const { user } = useSession();
  const [reports, setReports] = useState<Report[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => api<{ reports: Report[] }>("/admin/chat").then((r) => setReports(r.reports)).catch((e: Error) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const cur = reports?.find((r) => r.id === sel) ?? reports?.[0];
  const act = (action: "dismiss" | "mute" | "remove") => cur && api("/admin/chat/resolve", { body: { id: cur.id, action } }).then(() => { setSel(null); load(); }).catch((e: Error) => setErr(e.message));
  const ban = () => {
    if (!cur || !confirm(`Ban ${cur.sender} on all of Playmn for 30 days (${cur.reasons[0]})?`)) return;
    api(`/admin/players/${cur.senderId}/ban`, { body: { reason: cur.reasons[0], days: 30 } }).then(() => act("remove")).catch((e: Error) => setErr(e.message));
  };
  const me = avatar(user?.avatar);

  return (
    <main style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Chat reports"}</div><img src={me.src} alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} /></div>
      {err && <div role="alert" style={{fontSize: "13px", color: "#FF8A5B"}}>{err}</div>}
      <div className="server-cols" style={{display: "grid", gridTemplateColumns: "380px 1fr", gap: "14px", alignItems: "start"}}>
        <div style={{display: "flex", flexDirection: "column", minWidth: "0"}}>
          {reports && reports.length === 0 && <div style={{padding: "14px 0", borderTop: "1px solid #222226", fontSize: "14px", color: "#8E8E96"}}>{"No reported messages."}</div>}
          {reports?.map((r) => { const on = cur?.id === r.id; return (
            <button key={r.id} type="button" onClick={() => setSel(r.id)} style={{padding: "14px 16px", borderRadius: on ? "14px" : "0", background: on ? "#222226" : "transparent", borderTop: on ? "0" : "1px solid #222226", display: "flex", alignItems: "center", gap: "12px", border: "0", cursor: "pointer", textAlign: "left", color: "#EDEDEF", fontFamily: "inherit"}}>
              <div style={{flex: "1", minWidth: "0"}}><div style={{fontSize: "14px", fontWeight: "600"}}>{`${r.sender} · ${r.reasons.join(", ")}`}</div><span style={{fontSize: "12px", color: "#8E8E96"}}>{`DM · ${r.count} report${r.count > 1 ? "s" : ""}${r.muted ? " · muted" : ""}`}</span></div>
              <span style={{height: "24px", padding: "0 10px", borderRadius: "12px", background: r.count >= 3 ? "#FF8A5B22" : "#FBBF2422", color: r.count >= 3 ? "#FF8A5B" : "#FBBF24", fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"}}>{r.count >= 3 ? "Urgent" : "Open"}</span>
            </button>); })}
        </div>
        {cur && (
          <div style={{padding: "20px 0 0", borderTop: "1px solid #19191C", minWidth: "0"}}>
            <div style={{fontWeight: "500"}}>{`${cur.sender} · ${cur.reasons.join(", ")}`}</div>
            <div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{`Direct message · ${cur.count} report${cur.count > 1 ? "s" : ""}`}{" · "}<Link to={`/u/${cur.sender}`} style={{color: "#8E8E96", textDecoration: "underline"}}>{"profile"}</Link></div>
            <div style={{marginTop: "16px", padding: "16px", borderRadius: "12px", background: "#0A0A0B", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px", lineHeight: "1.9"}}>
              {cur.context.map((l) => (
                <div key={l.id} style={{padding: l.reported ? "2px 8px" : "0 8px", borderRadius: "6px", background: l.reported ? "#FF8A5B22" : "transparent"}}>
                  <span style={{color: "#8E8E96"}}>{time(l.at)}</span>{" "}<span style={{color: l.reported ? "#FF8A5B" : "#93C5FD"}}>{l.name}</span>{" "}<span style={{color: "#EDEDEF", overflowWrap: "anywhere"}}>{l.text}</span>
                </div>))}
            </div>
            <div style={{marginTop: "10px", fontSize: "12px", color: "#8E8E96"}}>{"Staff see only reported messages and the lines around them."}</div>
            <div style={{marginTop: "14px", display: "flex", gap: "8px", flexWrap: "wrap"}}>
              <button type="button" onClick={() => act("dismiss")} style={btn}>{"Dismiss"}</button>
              <button type="button" onClick={() => act("mute")} style={btn}>{"Mute 24 h"}</button>
              <button type="button" onClick={ban} disabled={cur.banned} style={{...btn, background: "#FF8A5B22", color: "#FF8A5B"}}>{cur.banned ? "Already banned" : "Network ban"}</button>
            </div>
            <div style={{marginTop: "8px", fontSize: "12px", color: "#8E8E96"}}>{"Mute and ban also replace the message with “[removed by Playmn]”."}</div>
          </div>
        )}
      </div>
    </main>
  );
}
