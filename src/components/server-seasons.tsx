// Live server seasons for /season, in the design's card styles. Shows the design's examples until a real one exists.
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { type Season, seasonProgress } from "../data/seasons";
import { api } from "../lib/api";

const BADGE: Record<string, string> = { Live: "#4ADE80", "Coming soon": "#4F5BEA" };
const btn = {height: "44px", padding: "0 18px", borderRadius: "10px", fontSize: "14px", textDecoration: "none", display: "flex", justifyContent: "center", alignItems: "center", gap: "8px"} as const;

export default function ServerSeasons({ examples }: { examples: ReactNode }) {
  const [seasons, setSeasons] = useState<Season[] | null>(null);
  useEffect(() => { api<{ seasons: Season[] }>("/seasons").then((r) => setSeasons(r.seasons)).catch(() => setSeasons([])); }, []);
  if (!seasons || seasons.length === 0) return <>{examples}</>;
  return (
    <>
      {seasons.map((s) => {
        const c = BADGE[s.status] ?? "#8E8E96";
        const p = seasonProgress(s);
        const bar = s.status === "Live" ? `linear-gradient(90deg, ${c} 0%, ${c}66 ${p.pct}%, #222226 100%)` : "#222226";
        return (
          <div key={s.id} style={{padding: "16px 0", background: "transparent", display: "flex", flexDirection: "column", gap: "14px", borderRadius: "0", borderTop: "1px solid #222226"}}>
            <div style={{display: "flex", alignItems: "center", gap: "12px"}}>
              {s.logo ? <img alt={`${s.server} logo`} height="40" src={s.logo} style={{width: "40px", height: "40px", flex: "none", objectFit: "contain"}} width="40" />
                : <span style={{width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#222226", fontSize: "16px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{s.server[0].toUpperCase()}</span>}
              <div style={{flex: "1"}}><div style={{fontWeight: "500"}}>{s.name}</div><div style={{marginTop: "3px", fontSize: "13px", color: "#8E8E96"}}>{s.server}{s.mode ? ` · ${s.mode}` : ""}</div></div>
              <span style={{height: "24px", padding: "0 10px", borderRadius: "12px", background: `${c}22`, color: c, fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"}}>{s.status}</span>
            </div>
            <div style={{display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", color: "#8E8E96"}}>
              <img alt="" aria-hidden="true" height="20" src="/blob/b884de1daa24b6f9aeb4d49e06934ade.png" style={{width: "20px", height: "20px", flex: "none", imageRendering: "pixelated"}} width="20" />
              <span style={{flex: "1"}}>{s.rewards || (s.resets.length ? `Fresh start · resets ${s.resets.join(", ").toLowerCase()}` : "New season")}</span>
            </div>
            <div style={{display: "flex", flexDirection: "column", gap: "6px"}}>
              <div style={{height: "6px", borderRadius: "3px", background: bar}} />
              <div style={{display: "flex", justifyContent: "space-between", fontSize: "12px", color: "#8E8E96"}}><span>{p.left}</span><span>{p.right}</span></div>
            </div>
            <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px"}}>
              <Link style={{...btn, background: "#19191C", color: "#EDEDEF", fontWeight: "500"}} to={`/server/${s.slug}`}>{"Leaderboard"}</Link>
              <Link style={{...btn, background: "#4F5BEA", color: "#FFF", fontWeight: "600"}} to={`/server/${s.slug}`}>{s.status === "Live" ? "Join server" : "View server"}</Link>
            </div>
          </div>
        );
      })}
    </>
  );
}
