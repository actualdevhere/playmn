// Owner players-over-time chart: peak players per hour (24h) or per day (7d / 30d), from heartbeats.
import { useEffect, useState } from "react";
import { api } from "../lib/api";

const RANGES = [["24h", 1], ["7 days", 7], ["30 days", 30]] as const;

export function PlayersChart({ serverId }: { serverId: string }) {
  const [days, setDays] = useState<number>(7);
  const [points, setPoints] = useState<{ hour: number; peak: number }[] | null>(null);
  useEffect(() => { setPoints(null); api<{ points: { hour: number; peak: number }[] }>(`/owner/servers/${serverId}/history?days=${days}`).then((r) => setPoints(r.points)).catch(() => setPoints([])); }, [serverId, days]);

  // Buckets: hours for 24h, days otherwise. Empty buckets (server offline) stay at 0.
  const step = days === 1 ? 3600e3 : 864e5;
  const n = days === 1 ? 24 : days;
  const start = Math.floor(Date.now() / step) * step - (n - 1) * step;
  const bars = Array.from({ length: n }, (_, i) => start + i * step).map((t) => ({ t, v: Math.max(0, ...(points ?? []).filter((p) => p.hour >= t && p.hour < t + step).map((p) => p.peak)) }));
  const max = Math.max(1, ...bars.map((b) => b.v));
  const peak = Math.max(0, ...bars.map((b) => b.v));
  const label = (t: number) => days === 1 ? new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit" }) : new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const every = Math.ceil(n / 8);

  return (
    <div style={{padding: "20px 0 0", borderTop: "1px solid #19191C"}}>
      <div style={{display: "flex", alignItems: "center", gap: "12px", marginBottom: "14px", flexWrap: "wrap"}}>
        <div style={{flex: "1"}}><div style={{fontSize: "16px", fontWeight: "600"}}>Players online</div><div style={{fontSize: "12px", color: "#8E8E96", marginTop: "2px"}}>{points ? (points.length ? `Peak ${peak} · highest count per ${days === 1 ? "hour" : "day"}` : "No data yet. It fills in while the plugin reports.") : "Loading…"}</div></div>
        <div role="tablist" style={{display: "flex", gap: "4px", padding: "4px", borderRadius: "10px", background: "#121214"}}>{RANGES.map(([t, d]) => (
          <button key={t} type="button" role="tab" aria-selected={days === d} onClick={() => setDays(d)} style={{height: "30px", padding: "0 12px", borderRadius: "8px", fontSize: "13px", border: "0", cursor: "pointer", fontFamily: "inherit", background: days === d ? "#222226" : "transparent", color: days === d ? "#EDEDEF" : "#8E8E96"}}>{t}</button>))}</div>
      </div>
      <div style={{display: "flex", alignItems: "flex-end", gap: n > 24 ? "3px" : "6px", height: "140px"}}>
        {bars.map((b, i) => (
          <div key={b.t} title={`${label(b.t)}: ${b.v} players`} style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px"}}>
            <span style={{width: "100%", height: `${Math.max(3, Math.round((b.v / max) * 110))}px`, borderRadius: "4px 4px 0 0", background: i === n - 1 ? "#4F5BEA" : b.v ? "#2E3460" : "#19191C", transition: "height .4s"}} />
            <span style={{fontSize: "10px", color: "#8E8E96", height: "12px", whiteSpace: "nowrap", visibility: i % every === 0 || i === n - 1 ? "visible" : "hidden"}}>{label(b.t)}</span>
          </div>))}
      </div>
    </div>
  );
}
