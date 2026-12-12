// Owner dashboard: your servers. Rebuilt from the generated design page with its exact styles.
import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { COVERS, type OwnedServer } from "../data/owner";
import { api } from "../lib/api";
import { loginPath, useSession } from "../lib/session";

function Check({ done, children, to }: { done: boolean; children: string; to?: string }) {
  const row = (
    <div style={{display: "flex", alignItems: "center", gap: "10px", fontSize: "14px", color: done ? "#8E8E96" : "#EDEDEF"}}>
      <span style={{width: "20px", height: "20px", borderRadius: "50%", background: done ? "#4F5BEA" : "#222226", display: "flex", alignItems: "center", justifyContent: "center"}}>{done && <svg width="12" height="12" viewBox="0 0 24 24" fill="#FFF" style={{color: "#FFF", flex: "none"}} aria-hidden="true"><path d="M5 12.5 10 17.5 19 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}</span>{children}{!done && !to && <span style={{marginLeft: "auto", fontSize: "12px", color: "#8E8E96"}}>Soon</span>}
    </div>
  );
  return !done && to ? <Link to={to} style={{textDecoration: "none"}}>{row}</Link> : row;
}

function ServerCard({ s, i }: { s: OwnedServer; i: number }) {
  const cover = COVERS[i % COVERS.length];
  const status = !s.connected ? "Plugin not connected" : s.online ? `Online · ${s.playersOnline} player${s.playersOnline === 1 ? "" : "s"}` : "Offline · 0 players";
  return (
    <div style={{borderRadius: "16px", overflow: "hidden", background: "#121214"}}>
      <div style={{position: "relative", height: "120px"}}><img src={cover.src} alt="" aria-hidden="true" style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: cover.pos}} /><div style={{position: "absolute", inset: "0", background: "linear-gradient(180deg, rgba(10,10,11,0), rgba(10,10,11,.85))"}} />
        <span style={{position: "absolute", left: "16px", bottom: "14px", display: "flex", alignItems: "center", gap: "10px"}}>{s.logo ? <img src={s.logo} alt="" width="30" height="30" style={{width: "30px", height: "30px", flex: "none", objectFit: "contain"}} /> : <span style={{width: "30px", height: "30px", borderRadius: "8px", background: s.accent, fontSize: "14px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{s.name[0].toUpperCase()}</span>}<span style={{fontSize: "18px", fontWeight: "700"}}>{s.name}</span></span></div>
      <div style={{padding: "16px", display: "flex", flexDirection: "column", gap: "12px"}}>
        <div style={{display: "flex", justifyContent: "space-between", fontSize: "13px"}}><span style={{display: "flex", alignItems: "center", gap: "6px"}}><span style={{width: "8px", height: "8px", borderRadius: "50%", background: s.online ? "#4ADE80" : s.connected ? "#8E8E96" : "#FBBF24"}} />{status}</span><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Minecraft"}</span></div>
        <span style={{fontSize: "13px", color: "#8E8E96"}}>{s.gameAddress ?? `${s.slug}.playmn.app`}</span>
        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px"}}>
          {s.connected ? <Link style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "flex", justifyContent: "center", alignItems: "center", gap: "8px"}} to={`/s/${s.slug}/admin/editor`}>{"Edit site"}</Link> : <Link style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "flex", justifyContent: "center", alignItems: "center", gap: "8px"}} to={`/owner/connect?server=${s.id}`}>{"Connect"}</Link>}
          <Link style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", textDecoration: "none", display: "flex", justifyContent: "center", alignItems: "center", gap: "8px"}} to={`/s/${s.slug}/admin`}>{"Admin"}</Link>
        </div>
      </div>
    </div>
  );
}

export default function PlaymnDash() {
  const { user, loaded } = useSession();
  const [summary, setSummary] = useState<{ revenue: number; orders: number } | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [servers, setServers] = useState<OwnedServer[] | null>(null);
  useEffect(() => {
    if (!user) return;
    let active = true;
    setError("");
    setServers(null);
    setSummary(null);
    Promise.all([api<{ servers: OwnedServer[] }>("/owner/servers"), api<{ revenue: number; orders: number }>("/owner/summary")])
      .then(([list, totals]) => { if (active) { setServers(list.servers); setSummary(totals); } })
      .catch((failure: Error) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [user, retry]);
  if (loaded && !user) return <Navigate to={loginPath()} replace />;
  const players = (servers ?? []).reduce((n, s) => n + s.playersOnline, 0);
  const first = servers?.[0];

  return (
    <main style={{flex: "1", display: "flex", flexDirection: "column", gap: "18px", padding: "8px 8px 0"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px"}}><div style={{flex: "1"}}><div style={{fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Servers"}</div></div><Link style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px"}} to="/setup"><svg width="16" height="16" viewBox="0 0 24 24" fill="#FFF" style={{color: "#FFF", flex: "none"}} aria-hidden="true"><path d="M12 4v16M4 12h16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>{"New server"}</Link><img src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" alt="" width="36" height="36" style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /></div>
      {error && <div role="alert">{error} <button type="button" onClick={() => setRetry(value => value + 1)}>Try again</button></div>}
      <div style={{display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px"}}>
        <div style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Revenue · 30d"}</span><div style={{marginTop: "10px", fontSize: "28px", fontWeight: "700", letterSpacing: "-0.02em"}}>{summary ? `₮${summary.revenue.toLocaleString("en-US")}` : "—"}</div><div style={{marginTop: "6px", fontSize: "13px", color: "#8E8E96", minHeight: "16px"}}>{summary ? "Paid and delivered orders" : "Loading…"}</div></div>
        <div style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Players online"}</span><div style={{marginTop: "10px", fontSize: "28px", fontWeight: "700", letterSpacing: "-0.02em"}}>{players.toLocaleString("en-US")}</div><div style={{marginTop: "6px", fontSize: "13px", color: "#8E8E96", minHeight: "16px"}}>{`${(servers ?? []).filter((s) => s.online).length} of ${(servers ?? []).length} servers online`}</div></div>
        <div style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Orders"}</span><div style={{marginTop: "10px", fontSize: "28px", fontWeight: "700", letterSpacing: "-0.02em"}}>{summary ? summary.orders.toLocaleString("en-US") : "—"}</div><div style={{marginTop: "6px", fontSize: "13px", color: "#8E8E96", minHeight: "16px"}}>{""}</div></div>
        <div style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}><span style={{fontSize: "13px", color: "#8E8E96"}}>{"Discord members"}</span><div style={{marginTop: "10px", fontSize: "28px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"—"}</div><div style={{marginTop: "6px", fontSize: "13px", color: "#8E8E96", minHeight: "16px"}}>{"Bot not added"}</div></div>
      </div>
      <div style={{display: "grid", gridTemplateColumns: "1fr 300px", gap: "14px", alignItems: "start"}}>
        <div className="one-col-phone" style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "14px"}}>
          {servers?.map((s, i) => <ServerCard key={s.id} s={s} i={i} />)}
          {servers && <Link style={{borderRadius: "16px", background: "#121214", boxShadow: "inset 0 0 0 1px #222226", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "10px", color: "#8E8E96", textDecoration: "none", fontSize: "14px", minHeight: "300px"}} to="/setup"><span style={{width: "44px", height: "44px", borderRadius: "12px", background: "#19191C", display: "flex", alignItems: "center", justifyContent: "center"}}><svg width="20" height="20" viewBox="0 0 24 24" fill="#EDEDEF" style={{color: "#EDEDEF", flex: "none"}} aria-hidden="true"><path d="M12 4v16M4 12h16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg></span>{servers?.length ? "New server" : "Create your first server"}</Link>}
        </div>
        <div style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}><div style={{fontSize: "16px", fontWeight: "600"}}>{first ? `Finish setup · ${first.name}` : "Finish setup"}</div><div style={{marginTop: "14px", display: "flex", flexDirection: "column", gap: "10px"}}>
          <Check done={!!first} to="/setup">Create server</Check>
          <Check done={!!first?.logo} to={first ? `/setup?server=${first.id}` : "/setup"}>Upload logo</Check>
          <Check done={false}>Connect QPay</Check>
          <Check done={!!first?.connected} to={first ? `/owner/connect?server=${first.id}` : "/setup"}>Install plugin</Check>
          <Check done={false}>Add Discord bot</Check>
        </div></div>
      </div>
    </main>
  );
}
