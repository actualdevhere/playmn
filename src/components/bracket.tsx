// Single-elimination bracket in the design's Events style. Read-only for players; owners click a name to set the winner.
import { useState } from "react";

export type BracketMatch = { id: string; round: number; slot: number; a: string | null; b: string | null; winner: string | null; score: string };
const face = (n: string) => `https://mc-heads.net/avatar/${encodeURIComponent(n)}/20`;
const roundName = (r: number, rounds: number) => (r === rounds ? "Final" : r === rounds - 1 ? "Semifinal" : r === rounds - 2 ? "Quarterfinal" : `Round ${r}`);

export function Bracket({ rounds, matches, winner, onPick }: { rounds: number; matches: BracketMatch[]; winner?: string | null; onPick?: (m: BracketMatch, player: string, score: string) => void }) {
  const [score, setScore] = useState<Record<string, string>>({});
  const cols = Array.from({ length: rounds }, (_, i) => matches.filter((m) => m.round === i + 1).sort((x, y) => x.slot - y.slot));
  const height = Math.max(160, (cols[0]?.length ?? 1) * 92);
  const line = (m: BracketMatch, who: string | null) => {
    const won = !!who && m.winner === who, lost = !!m.winner && !won;
    const canPick = !!onPick && !!who && !m.winner && !!m.a && !!m.b;
    return (
      <button type="button" disabled={!canPick} onClick={() => canPick && onPick!(m, who!, score[m.id] ?? "")} title={canPick ? `${who} won` : undefined}
        style={{height: "36px", padding: "0 10px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", width: "100%", border: "0", background: canPick ? "transparent" : "transparent", color: lost || !who ? "#8E8E96" : "#EDEDEF", cursor: canPick ? "pointer" : "default", fontFamily: "inherit", textAlign: "left"}}>
        {who ? <img src={face(who)} alt="" width="20" height="20" style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", imageRendering: "pixelated"}} /> : <span style={{width: "20px", height: "20px", flex: "none", borderRadius: "4px", background: "#222226"}} />}
        <span style={{flex: "1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{who ?? (m.round === 1 ? "bye" : "TBD")}</span>
        {won ? <b>{m.score && m.score !== "bye" ? m.score.split("-")[0] : "✓"}</b> : lost && m.score && m.score !== "bye" ? <span>{m.score.split("-")[1] ?? ""}</span> : canPick ? <span style={{fontSize: "11px", color: "#4F5BEA"}}>{"won?"}</span> : null}
      </button>
    );
  };
  return (
    <div style={{overflowX: "auto"}}>
      <div style={{display: "flex", gap: "48px", marginBottom: "12px", minWidth: `${rounds * 248}px`}}>{cols.map((_, i) => <span key={i} style={{width: "200px", fontSize: "12px", color: "#8E8E96"}}>{roundName(i + 1, rounds)}</span>)}</div>
      <div style={{display: "flex", gap: "48px", height: `${height}px`, minWidth: `${rounds * 248}px`}}>
        {cols.map((col, i) => (
          <div key={i} style={{display: "flex", flexDirection: "column", justifyContent: "space-around", gap: "16px"}}>
            {col.map((m) => {
              const live = !m.winner && !!m.a && !!m.b;
              const isFinal = m.round === rounds;
              return (
                <div key={m.id} style={{display: "flex", flexDirection: "column", gap: "6px"}}>
                  {isFinal && <span style={{fontSize: "12px", color: winner ? "#F59E0B" : "#4F5BEA", fontWeight: "600"}}>{winner ? `🏆 ${winner} wins` : live ? "Final · live" : "Final"}</span>}
                  <div style={{width: "200px", borderRadius: "10px", background: "#19191C", overflow: "hidden", boxShadow: isFinal && live ? "inset 0 0 0 2px #4F5BEA" : undefined}}>
                    {line(m, m.a)}<div style={{height: "1px", background: "#222226"}} />{line(m, m.b)}
                  </div>
                  {onPick && live && <input aria-label="Score (optional)" placeholder="Score, e.g. 2-1" value={score[m.id] ?? ""} onChange={(e) => setScore({ ...score, [m.id]: e.target.value })} style={{width: "200px", height: "28px", padding: "0 8px", borderRadius: "8px", background: "#0A0A0B", border: "1px solid #2A2A2F", fontSize: "12px", color: "#EDEDEF", fontFamily: "inherit", boxSizing: "border-box", outline: "0"}} />}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
