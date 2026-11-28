// Server leaderboards from the plugin's per-player stats (playtime, blocks mined, mobs killed).
export const BOARD_INFO: Record<string, { label: string; icon: string; fmt: (n: number) => string }> = {
  playtime: { label: "Playtime", icon: "/blob/ceda10c5ff43e92720098d902ed85450.png", fmt: (n) => (n < 3600 ? `${Math.round(n / 60)} min` : `${(n / 3600).toFixed(n < 36000 ? 1 : 0)} h`) },
  blocks: { label: "Blocks mined", icon: "/blob/1bad8c8ff0952b934f4d1310c0375b89.png", fmt: (n) => n.toLocaleString("en-US") },
  mobs: { label: "Mobs killed", icon: "/blob/b884de1daa24b6f9aeb4d49e06934ade.png", fmt: (n) => n.toLocaleString("en-US") },
};

export function Leaderboard({ board, rows }: { board: string; rows: { name: string; value: number }[] }) {
  const info = BOARD_INFO[board];
  if (!info) return null;
  return (
    <div>
      <div style={{display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px"}}><img src={info.icon} alt="" aria-hidden="true" width="20" height="20" style={{width: "20px", height: "20px", imageRendering: "pixelated"}} /><span style={{fontSize: "15px", fontWeight: "600"}}>{info.label}</span></div>
      {rows.length === 0 && <div style={{padding: "12px 0", borderTop: "1px solid #19191C", fontSize: "13px", color: "#8E8E96"}}>No one yet.</div>}
      {rows.map((r, i) => (
        <div key={r.name} style={{display: "flex", alignItems: "center", gap: "12px", padding: "10px 0", borderTop: "1px solid #19191C", fontSize: "14px"}}>
          <span style={{width: "24px", height: "24px", borderRadius: "7px", background: i === 0 ? "#F59E0B26" : "#222226", color: i === 0 ? "#F59E0B" : "#8E8E96", fontSize: "12px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center"}}>{i + 1}</span>
          <img src={`https://mc-heads.net/avatar/${encodeURIComponent(r.name)}/24`} alt="" width="24" height="24" style={{width: "24px", height: "24px", borderRadius: "4px", imageRendering: "pixelated"}} onError={(e) => { e.currentTarget.src = "/blob/b10fc9c45160663da0fe5cef7fd93fa4.png"; }} />
          <span style={{flex: "1", overflow: "hidden", textOverflow: "ellipsis"}}>{r.name}</span>
          <span style={{fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px", color: "#8E8E96"}}>{info.fmt(r.value)}</span>
        </div>
      ))}
    </div>
  );
}
