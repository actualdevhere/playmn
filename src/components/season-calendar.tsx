// Seasons calendar with real seasons (from /api/seasons), drawn like the design: 5 months, a bar per season, a "Today" line.
// Until a server announces a season, the design's sample calendar is shown.
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { type Season } from "../data/seasons";
import { api } from "../lib/api";

const LEFT = 200, MONTH = 180, COLS = 5;
const MONO = "'JetBrains Mono', ui-monospace, monospace";

export function SeasonCalendar({ fallback }: { fallback: ReactNode }) {
  const [seasons, setSeasons] = useState<Season[] | null>(null);
  useEffect(() => { api<{ seasons: Season[] }>("/seasons").then((r) => setSeasons(r.seasons)).catch(() => setSeasons([])); }, []);
  if (!seasons || seasons.length === 0) return <>{fallback}</>;

  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const months = Array.from({ length: COLS }, (_, i) => new Date(now.getFullYear(), now.getMonth() + i, 1));
  const end = new Date(now.getFullYear(), now.getMonth() + COLS, 1).getTime();
  // Position within the 5 months, month by month so short and long months both fill their column.
  const x = (t: number) => {
    if (t <= start) return LEFT;
    if (t >= end) return LEFT + COLS * MONTH;
    const d = new Date(t), mi = (d.getFullYear() - now.getFullYear()) * 12 + d.getMonth() - now.getMonth();
    const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return LEFT + mi * MONTH + ((d.getDate() - 1 + d.getHours() / 24) / days) * MONTH;
  };
  const today = x(Date.now());
  const width = LEFT + COLS * MONTH;

  return (
    <div style={{padding: "20px 0 0", borderTop: "1px solid #19191C", overflowX: "auto"}}>
      <div style={{display: "flex", alignItems: "center", gap: "16px", marginBottom: "14px", minWidth: `${width}px`}}>
        <span style={{flex: "1", fontSize: "16px", fontWeight: "600"}}>{"Calendar"}</span>
        {[["Set dates", "#4ADE8033", "inset 0 0 0 1px #4ADE80"], ["No end date", "linear-gradient(90deg, #4ADE8055, #4ADE8000)", "none"], ["Not announced", "repeating-linear-gradient(90deg, transparent 0 4px, #19191C 4px 6px)", "inset 0 0 0 1px #2A2A2F"]].map(([t, bg, sh]) => (
          <span key={t} style={{display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "#8E8E96"}}><span style={{width: "16px", height: "8px", borderRadius: "4px", background: bg, boxShadow: sh}} />{t}</span>))}
      </div>
      <div style={{position: "relative", minWidth: `${width}px`}}>
        <div style={{position: "relative", height: "28px"}}>{months.map((m, i) => (
          <span key={i} style={{position: "absolute", left: `${LEFT + i * MONTH}px`, fontSize: "12px", color: "#8E8E96"}}>{m.toLocaleDateString("en-US", { month: "short" })}</span>))}</div>
        {seasons.map((s) => {
          const live = s.status === "Live";
          const c = live ? "#4ADE80" : "#4F5BEA";
          let bar: ReactNode;
          if (!s.startsAt) {
            bar = <span style={{position: "absolute", left: `${LEFT}px`, right: "0", height: "18px", borderRadius: "9px", boxShadow: "inset 0 0 0 1px #2A2A2F", background: "repeating-linear-gradient(90deg, transparent 0 10px, #19191C 10px 14px)", display: "flex", alignItems: "center", justifyContent: "flex-end", paddingRight: "10px", fontSize: "11px", color: "#8E8E96"}}>{"Coming soon · date not announced"}</span>;
          } else if (!s.endsAt) {
            const l = x(s.startsAt);
            bar = <span style={{position: "absolute", left: `${l}px`, right: "0", height: "18px", borderRadius: "9px 0 0 9px", background: `linear-gradient(90deg, ${c}55, ${c}10 85%, transparent)`, boxShadow: `inset 1px 0 0 ${c}`, display: "flex", alignItems: "center", justifyContent: "flex-end", paddingRight: "10px", fontSize: "11px", color: "#8E8E96"}}>{s.startsAt < start ? `Since ${new Date(s.startsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · end not announced` : "End not announced"}</span>;
          } else {
            const l = x(s.startsAt), r = x(s.endsAt);
            bar = <span title={`${new Date(s.startsAt).toLocaleDateString()} – ${new Date(s.endsAt).toLocaleDateString()}`} style={{position: "absolute", left: `${l}px`, width: `${Math.max(12, r - l)}px`, height: "18px", borderRadius: "9px", background: `${c}33`, boxShadow: `inset 0 0 0 1px ${c}`}} />;
          }
          return (
            <div key={s.id} style={{position: "relative", height: "44px", display: "flex", alignItems: "center"}}>
              <Link to={s.slug ? `/server/${s.slug}` : "#"} style={{position: "absolute", left: "0", width: "190px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#EDEDEF", textDecoration: "none", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis"}}>
                {s.logo ? <img alt="" height="18" src={s.logo} style={{width: "18px", height: "18px", flex: "none", objectFit: "contain"}} width="18" /> : <span style={{width: "18px", height: "18px", flex: "none", borderRadius: "4px", background: "#222226", fontSize: "7px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{s.server[0].toUpperCase()}</span>}
                <span style={{overflow: "hidden", textOverflow: "ellipsis"}} title={`${s.server} · ${s.name}`}>{s.name}<span style={{color: "#8E8E96"}}>{` · ${s.server}`}</span></span>
              </Link>
              {bar}
            </div>
          );
        })}
        <span aria-hidden="true" style={{position: "absolute", left: `${today}px`, top: "22px", bottom: "0", width: "2px", background: "#4F5BEA", borderRadius: "1px"}} />
        <div style={{position: "relative", height: "24px"}}><span style={{position: "absolute", left: `${today - 20}px`, top: "4px", padding: "1px 4px", borderRadius: "4px", background: "#0A0A0B", fontSize: "11px", color: "#4F5BEA", fontFamily: MONO}}>{"Today"}</span></div>
      </div>
    </div>
  );
}
