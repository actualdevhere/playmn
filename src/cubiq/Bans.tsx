import { useState } from "react";
import { Link } from "react-router-dom";
import { SearchIcon } from "../icons";
import { B } from "./Layout";
import PageBanner from "./PageBanner";

type Status = "Active" | "Expired" | "Appealed";
const statusColor: Record<Status, string> = { Active: "var(--danger)", Expired: "var(--muted)", Appealed: "var(--warn)" };

const rows: { player: string; reason: string; length: string; date: string; status: Status; type: string }[] = [
  { player: "Steve4", reason: "X-ray", length: "Permanent", date: "Nov 24", status: "Active", type: "Bans" },
  { player: "Steve6", reason: "Lag machine", length: "7 days", date: "Nov 22", status: "Active", type: "Bans" },
  { player: "Steve7", reason: "Spam", length: "24 h", date: "Nov 21", status: "Expired", type: "Mutes" },
  { player: "Steve8", reason: "Hacked client", length: "Permanent", date: "Nov 18", status: "Appealed", type: "Bans" },
  { player: "Steve3", reason: "Hate speech", length: "Permanent", date: "Nov 10", status: "Active", type: "Bans" },
];

const tabs = ["All", "Bans", "Mutes", "Kicks"];

export default function Bans() {
  const [tab, setTab] = useState("All");
  const [q, setQ] = useState("");
  const shown = rows.filter((r) => (tab === "All" || r.type === tab) && r.player.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="content">
      <PageBanner title="Bans" sub="Public punishment log." img="/img/hero.jpg" pos="right 60%" />
      <div className="stats" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        {[["Active bans", 37], ["Mutes", 12], ["Appeals open", 4]].map(([l, v]) => (
          <div className="stat" key={l}><div className="stat-label">{l}</div><div className="stat-value">{v}</div></div>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div className="segmented" role="tablist">
          {tabs.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}</button>
          ))}
        </div>
        <label className="field" style={{ marginLeft: "auto", width: 260 }}>
          <SearchIcon size={14} />
          <input aria-label="Search player" placeholder="Search player…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>
      <div className="table-wrap">
        <div style={{ minWidth: 760 }}>
          <div className="trow thead"><div>Player</div><div>Reason</div><div>Length</div><div>Date</div><div>Status</div><div>By</div></div>
          {shown.map((r) => (
            <div className="trow" key={r.player + r.date}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <img className="pixel" src="/img/avatar.png" alt="" width={28} height={28} style={{ borderRadius: 4 }} />{r.player}
              </div>
              <div>{r.reason}</div>
              <div className="dim">{r.length}</div>
              <div className="dim">{r.date}</div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                <span className="dot" style={{ background: statusColor[r.status] }} />{r.status}
              </div>
              <div className="dim">Admin</div>
            </div>
          ))}
        </div>
      </div>
      <div className="callout">
        <span style={{ flex: 1, fontSize: 14 }}>Banned by mistake?</span>
        <Link to={B + "/forum"} className="btn">Appeal on Forum</Link>
      </div>
    </div>
  );
}
