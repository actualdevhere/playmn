// Connect your server and monitor the Playmn plugin heartbeat.
import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import type { OwnedServer } from "../data/owner";
import { api, ApiError } from "../lib/api";
import { loginPath, useSession } from "../lib/session";

const PLATFORMS = ["Paper", "Spigot", "Folia", "Velocity", "BungeeCord", "Fabric", "NeoForge"];
// Platforms the current plugin build runs on.
const PAPER = ["Paper"];

export default function PlaymnPlugin() {
  const { user, loaded } = useSession();
  const [params] = useSearchParams();
  const id = params.get("server") ?? "";
  if (loaded && !user) return <Navigate to={loginPath()} replace />;
  if (!id) return <Navigate to="/owner" replace />;
  return user ? <PluginConnection key={`${user.id}:${id}`} id={id} /> : null;
}

type ServerConnection = OwnedServer & { lastHeartbeatAt: number | null; lastReportedPlayers: number | null };

function PluginConnection({ id }: { id: string }) {
  const path = `/owner/servers/${encodeURIComponent(id)}`;
  const [platform, setPlatform] = useState("Paper");
  const [server, setServer] = useState<ServerConnection | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [expires, setExpires] = useState(0);
  const [requestingCode, setRequestingCode] = useState(false);
  const [codeError, setCodeError] = useState("");
  const [statusError, setStatusError] = useState("");
  const [nowMs, setNowMs] = useState(Date.now());
  const [copied, setCopied] = useState(false);
  const connected = !!server?.connected;
  const unlinked = server?.connected === false;
  const left = Math.max(0, Math.ceil((expires - nowMs) / 1000));
  const heartbeat = server?.lastHeartbeatAt ?? null;
  const heartbeatAge = heartbeat === null ? null : Math.max(0, Math.floor((nowMs - heartbeat) / 1000));
  const offline = heartbeatAge !== null && heartbeatAge >= 120;
  const title = !server ? "Plugin connection" : unlinked ? "Waiting for server" : offline ? "Offline" : heartbeat === null ? "Linked · waiting for heartbeat" : "Online";

  const newCode = useCallback(async () => {
    setRequestingCode(true);
    setCodeError("");
    setCopied(false);
    try {
      const result = await api<{ code: string; expiresAt: number }>(`${path}/link-code`, { body: {} });
      setCode(result.code);
      setExpires(result.expiresAt);
    } catch {
      setCodeError("Couldn’t get a link code. Try again.");
    } finally {
      setRequestingCode(false);
    }
  }, [path]);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      let delay = 3000;
      try {
        const { server } = await api<{ server: ServerConnection }>(path);
        if (!active) return;
        setServer(server);
        setStatusError("");
        if (server.lastHeartbeatAt != null) delay = 10000;
      } catch (error) {
        if (!active) return;
        const unavailable = error instanceof ApiError && [401, 403, 404].includes(error.status);
        setStatusError(unavailable ? error.message : "Couldn’t refresh status. Retrying…");
        if (unavailable) {
          setServer(null);
          return;
        }
      }
      if (active) timer = setTimeout(poll, delay);
    }
    void poll();
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(tick);
    };
  }, [path]);

  useEffect(() => {
    if (unlinked) void newCode();
  }, [unlinked, newCode]);

  const copy = () => {
    if (!code || !left || connected) return;
    navigator.clipboard?.writeText(`/playmn link ${code}`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {});
  };

  return (
    <>
      <style>{"body{margin:0;background:#0A0A0B} a{color:#4F5BEA} a:hover{color:#FF6B6F} button{font-family:inherit}"}</style>
      {" "}{" "}<div style={{width: "100%", minHeight: "900px", background: "#0A0A0B", fontFamily: "Inter, system-ui, sans-serif", color: "#EDEDEF", display: "flex", justifyContent: "center", padding: "48px 40px", boxSizing: "border-box"}}><div style={{width: "980px", minWidth: 0, display: "flex", flexDirection: "column", gap: "28px"}}><div style={{display: "flex", alignItems: "center"}}><img alt="Playmn" src="/blob/110ea224620a157ccbdaa0699f45c570.png" style={{height: "26px", width: "auto", flex: "none", display: "block"}} /><span style={{flex: "1"}} /><img alt="" height="32" src="/blob/b10fc9c45160663da0fe5cef7fd93fa4.png" style={{width: "32px", height: "32px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} width="32" /></div><div style={{display: "flex", gap: "10px"}}><div style={{flex: "1", display: "flex", flexDirection: "column", gap: "8px"}}><span style={{height: "4px", borderRadius: "2px", background: "#4F5BEA"}} /><span style={{fontSize: "12px", color: "#8E8E96"}}>{"1 · Account"}</span></div><div style={{flex: "1", display: "flex", flexDirection: "column", gap: "8px"}}><span style={{height: "4px", borderRadius: "2px", background: "#4F5BEA"}} /><span style={{fontSize: "12px", color: "#8E8E96"}}>{"2 · Server"}</span></div><div style={{flex: "1", display: "flex", flexDirection: "column", gap: "8px"}}><span style={{height: "4px", borderRadius: "2px", background: "#4F5BEA"}} /><span style={{fontSize: "12px", color: "#8E8E96"}}>{"3 · Brand"}</span></div><div style={{flex: "1", display: "flex", flexDirection: "column", gap: "8px"}}><span style={{height: "4px", borderRadius: "2px", background: "#4F5BEA"}} /><span style={{fontSize: "12px", color: "#8E8E96"}}>{"4 · Layout"}</span></div><div style={{flex: "1", display: "flex", flexDirection: "column", gap: "8px"}}><span style={{height: "4px", borderRadius: "2px", background: "#4F5BEA"}} /><span style={{fontSize: "12px", color: "#EDEDEF"}}>{"5 · Plugin"}</span></div></div><div className="one-col-phone" style={{display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 360px)", gap: "24px", alignItems: "start"}}><div style={{padding: "16px 0", background: "transparent", borderRadius: "0", borderTop: "1px solid #222226"}}><div style={{display: "flex", flexDirection: "column", gap: "24px"}}><div style={{fontSize: "24px", fontWeight: "700", letterSpacing: "-0.02em"}}>{"Connect your server"}</div>{" "}<div style={{display: "flex", gap: "14px"}}><div style={{display: "flex", flexDirection: "column", alignItems: "center"}}><span style={{width: "28px", height: "28px", flex: "none", borderRadius: "50%", background: "#222226", fontSize: "13px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center"}}>{"1"}</span></div><div style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "12px", paddingTop: "4px"}}><span style={{fontSize: "15px", fontWeight: "600"}}>{"Pick your platform"}</span><div style={{display: "flex", flexWrap: "wrap", gap: "8px"}}>{PLATFORMS.map((p) => (
                <button key={p} type="button" aria-pressed={platform === p} onClick={() => setPlatform(p)} style={{height: "38px", padding: "0 14px", borderRadius: "10px", fontSize: "14px", display: "flex", alignItems: "center", border: "0", cursor: "pointer", background: platform === p ? "#222226" : "#0A0A0B", boxShadow: platform === p ? "inset 0 0 0 1px #4F5BEA" : "inset 0 0 0 1px #2A2A2F", color: platform === p ? "#EDEDEF" : "#8E8E96"}}>{p}</button>
              ))}</div></div></div>{" "}<div style={{display: "flex", gap: "14px"}}><div style={{display: "flex", flexDirection: "column", alignItems: "center"}}><span style={{width: "28px", height: "28px", flex: "none", borderRadius: "50%", background: "#222226", fontSize: "13px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center"}}>{"2"}</span></div><div style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "12px", paddingTop: "4px"}}><span style={{fontSize: "15px", fontWeight: "600"}}>{"Install the plugin"}</span>{PAPER.includes(platform) ? <a href="/download/playmn-link-paper.jar" download style={{alignSelf: "flex-start", height: "44px", padding: "0 16px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", textDecoration: "none", display: "flex", alignItems: "center", gap: "10px"}}><svg aria-hidden="true" fill="#EDEDEF" height="16" style={{color: "#EDEDEF", flex: "none"}} viewBox="0 0 24 24" width="16"><path d="M12 4v15M6 13.5l6 6 6-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.8" /></svg>{"playmn-link-paper.jar"}<span style={{color: "#8E8E96"}}>{"0.9.0"}</span></a> : <span style={{alignSelf: "flex-start", height: "44px", padding: "0 16px", borderRadius: "10px", background: "#19191C", color: "#8E8E96", fontSize: "14px", display: "flex", alignItems: "center"}}>{`${platform} version coming soon. Paper and Purpur work today.`}</span>}</div></div>{" "}<div style={{display: "flex", gap: "14px"}}><div style={{display: "flex", flexDirection: "column", alignItems: "center"}}><span style={{width: "28px", height: "28px", flex: "none", borderRadius: "50%", background: "#222226", fontSize: "13px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center"}}>{"3"}</span></div><div style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "12px", paddingTop: "4px"}}><span style={{fontSize: "15px", fontWeight: "600"}}>{"Run this in the console"}</span><div style={{height: "52px", padding: "0 8px 0 16px", borderRadius: "12px", background: "#0A0A0B", border: "1px solid #2A2A2F", display: "flex", alignItems: "center", gap: "12px"}}><span style={{flex: "1", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "14px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis"}}><span style={{color: "#8E8E96"}}>{"/"}</span>{"playmn link "}<span style={{color: "#93C5FD"}}>{unlinked && left > 0 ? code : "…"}</span></span><button type="button" onClick={copy} disabled={!unlinked || !code || !left || requestingCode} style={{height: "36px", padding: "0 12px", borderRadius: "8px", border: "0", background: "#19191C", color: "#EDEDEF", fontSize: "13px", display: "flex", alignItems: "center", gap: "6px", cursor: "pointer"}}><svg aria-hidden="true" fill="#EDEDEF" height="14" style={{color: "#EDEDEF", flex: "none"}} viewBox="0 0 24 24" width="14"><path d="M9 3h9a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z" fillRule="evenodd" /><path d="M4 8v10a3 3 0 0 0 3 3h10" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.2" /></svg>{copied ? "Copied" : "Copy"}</button></div><span style={{fontSize: "12px", color: "#8E8E96"}}>{connected ? "Linked." : !unlinked ? "Checking server…" : requestingCode ? "Getting link code…" : left > 0 ? `Code expires in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : <button type="button" onClick={newCode} style={{border: "0", background: "transparent", padding: "0", color: "#4F5BEA", cursor: "pointer", font: "inherit"}}>{codeError || "Code expired. Get a new one"}</button>}</span></div></div>{" "}<div style={{display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "4px"}}><Link style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px"}} to={`/setup?server=${id}`}>{"Back"}</Link><span title="RCON support is planned" style={{fontSize: "13px", color: "#8E8E96"}}>{"RCON: coming later"}</span><Link style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", opacity: connected ? "1" : ".45", color: "#FFF", fontSize: "14px", fontWeight: "600", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px"}} to="/owner">{connected ? "Finish" : "Finish later"}</Link></div></div></div><section aria-label="Live plugin status" style={{padding: "20px", background: "#121214", borderRadius: "16px", border: "1px solid #222226"}}>
        <div role="status" style={{display: "flex", alignItems: "center", gap: "10px", fontSize: "17px", fontWeight: "600"}}>
          <span aria-hidden="true" style={{width: "10px", height: "10px", flex: "none", borderRadius: "50%", background: offline ? "#FBBF24" : heartbeat === null ? "#8E8E96" : "#4ADE80"}} />
          {title}
        </div>
        {server && <p style={{fontSize: "14px", color: "#8E8E96", overflowWrap: "anywhere"}}>{server.name} · {server.gameAddress ?? `${server.slug}.playmn.app`}</p>}
        {offline && <p style={{fontSize: "14px"}}>Check that your Minecraft server is running and the Playmn plugin is enabled.</p>}
        {statusError && <p role="status" style={{fontSize: "14px", color: "#FBBF24"}}>{statusError}</p>}
        {connected && <dl style={{display: "grid", gridTemplateColumns: "1fr auto", gap: "10px", fontSize: "14px", marginBottom: 0}}>
          <dt style={{color: "#8E8E96"}}>Last heartbeat</dt>
          <dd style={{margin: 0, textAlign: "right"}}>{heartbeat !== null && heartbeatAge !== null
            ? <time dateTime={new Date(heartbeat).toISOString()} title={new Date(heartbeat).toLocaleString()}>{heartbeatAge < 60 ? `${heartbeatAge}s ago` : `${Math.floor(heartbeatAge / 60).toLocaleString()} min ago`}</time>
            : "Waiting"}</dd>
          <dt style={{color: "#8E8E96"}}>Players last reported</dt>
          <dd style={{margin: 0, textAlign: "right"}}>{server?.lastReportedPlayers?.toLocaleString() ?? "—"}</dd>
        </dl>}
      </section></div></div></div>
    </>
  );
}
