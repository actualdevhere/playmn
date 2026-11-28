// Server list. Started from the generated design page; keeps the design's exact styles.
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CopyIp, JoinButton } from "../components/server-actions";
import { exampleServers, loadRealServers, type Server } from "../data/servers";

const GENRES = ["All", "Survival", "PvP", "SMP", "Skyblock", "Bedwars", "Faction", "Economy"];
const tag = {height: "24px", padding: "0 9px", borderRadius: "6px", background: "#19191C", fontSize: "12px", color: "#8E8E96", display: "inline-flex", alignItems: "center"} as const;

function ServerRow({ sv, rank }: { sv: Server; rank: number }) {
  return (
    <div style={{padding: "12px 0", background: "transparent", textDecoration: "none", color: "#EDEDEF", display: "flex", alignItems: "center", gap: "18px", borderRadius: "0", borderTop: "1px solid #222226"}}>
      <span style={{width: "28px", textAlign: "center", fontSize: "16px", fontWeight: "800", color: "#8E8E96"}}>{rank}</span>
      <Link to={sv.slug ? `/server/${sv.slug}` : "/server"} aria-label={`${sv.name} server page`} style={{position: "relative", width: "220px", height: "96px", flex: "none", borderRadius: "12px", overflow: "hidden"}}><img alt="" aria-hidden="true" src={sv.cover} style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: sv.coverPos}} /></Link>
      {sv.logo
        ? <img alt={`${sv.name} logo`} height="48" src={sv.logo} style={{width: "48px", height: "48px", flex: "none", objectFit: "contain"}} width="48" />
        : <span style={{width: "48px", height: "48px", flex: "none", borderRadius: "12px", background: sv.accent ?? "#222226", color: sv.accent === "#EDEDEF" ? "#0A0A0B" : "#EDEDEF", fontSize: "20px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{sv.name[0].toUpperCase()}</span>}
      <div style={{flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "8px"}}>
        <div style={{display: "flex", alignItems: "center", gap: "8px"}}>
          <Link to={sv.slug ? `/server/${sv.slug}` : "/server"} style={{fontSize: "18px", fontWeight: "700", color: "#EDEDEF", textDecoration: "none"}}>{sv.name}</Link>
          {sv.example && <span title="A sample server from the design" style={{height: "24px", padding: "0 10px", borderRadius: "12px", background: "#19191C", color: "#8E8E96", fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"}}>Example</span>}
          {sv.verified && <span style={{height: "24px", padding: "0 10px", borderRadius: "12px", background: "#4F5BEA22", color: "#4F5BEA", fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"}}>Verified</span>}{sv.safe && <span title="Safe server: shares safety data with Playmn" style={{height: "24px", padding: "0 10px", borderRadius: "12px", background: "#4ADE8022", color: "#4ADE80", fontSize: "12px", fontWeight: "600", display: "inline-flex", alignItems: "center"}}>Safe</span>}
        </div>
        <div style={{display: "flex", flexWrap: "wrap", gap: "6px"}}>{[...sv.tags, sv.version].map((t) => <span key={t} style={tag}>{t}</span>)}</div>
      </div>
      <div style={{width: "110px", display: "flex", flexDirection: "column", gap: "4px"}}><span style={{display: "flex", alignItems: "center", gap: "6px", fontSize: "15px", fontWeight: "700"}}><span style={{width: "8px", height: "8px", borderRadius: "50%", background: sv.live ? "#4ADE80" : "#8E8E96"}} />{sv.online}</span><span style={{fontSize: "12px", color: "#8E8E96"}}>{sv.live ? "online" : "offline"}</span></div>
      <div style={{width: "110px", display: "flex", flexDirection: "column", gap: "4px"}}><span style={{fontSize: "15px", fontWeight: "700"}}>{sv.players === null ? "—" : sv.players.toLocaleString("en-US")}</span><span style={{fontSize: "12px", color: "#8E8E96"}}>players</span></div>
      <CopyIp ip={sv.ip} style={{height: "40px", padding: "0 12px", borderRadius: "10px", background: "#0A0A0B", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px", display: "flex", alignItems: "center", gap: "8px"}} />
      <JoinButton ip={sv.ip} />
    </div>
  );
}

export default function PlaymnServers() {
  const [params] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  // The header search sends people here with ?q=…
  useEffect(() => { setQuery(params.get("q") ?? ""); }, [params]);
  const [genre, setGenre] = useState("All");
  // "online" keeps the design's ranking order (as shown in the design under "Most online").
  const [sort, setSort] = useState<"online" | "players">("online");
  const [real, setReal] = useState<Server[]>([]);
  useEffect(() => { loadRealServers().then(setReal).catch(() => {}); }, []);
  // Real servers first (live and busiest first, as the API orders them), then the design's examples.
  // An example is hidden once a real server uses its name.
  const all = useMemo(() => {
    const taken = new Set(real.map((s) => s.name.toLowerCase()));
    return [...real, ...exampleServers.filter((s) => !taken.has(s.name.toLowerCase()))];
  }, [real]);
  const featured = real.find((s) => s.live && s.online > 0) ?? exampleServers[0];
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all
      .filter((sv) => genre === "All" || sv.tags.includes(genre))
      .filter((sv) => !q || sv.name.toLowerCase().includes(q) || sv.ip.includes(q) || sv.tags.some((t) => t.toLowerCase().includes(q)))
      .sort((a, b) => (sort === "players" ? (b.players ?? b.online) - (a.players ?? a.online) : 0));
  }, [all, query, genre, sort]);
  return (
    <>
      <div style={{display: "flex", flexDirection: "column", gap: "40px", paddingTop: "16px"}}><section style={{paddingTop: "24px", display: "flex", flexDirection: "column", gap: "18px"}}><h1 style={{margin: "0", fontSize: "40px", letterSpacing: "-0.02em"}}>{"Servers"}</h1><div style={{display: "flex", gap: "10px"}}><label style={{flex: "1", height: "48px", padding: "0 16px", borderRadius: "12px", background: "#121214", display: "flex", alignItems: "center", gap: "10px", fontSize: "15px", color: "#8E8E96"}}><svg aria-hidden="true" fill="#8E8E96" height="18" style={{color: "#8E8E96", flex: "none"}} viewBox="0 0 24 24" width="18"><path d="M10.5 3a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15Zm0 3a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z" fillRule="evenodd" /><rect height="8" rx="1.5" transform="rotate(-45 16.5 18)" width="3" x="15" y="14" /></svg><input className="design-input" aria-label="Search servers" placeholder="Search servers" value={query} onChange={(e) => setQuery(e.target.value)} style={{flex: "1", minWidth: "0", height: "100%", border: "0", outline: "0", background: "transparent", color: "#EDEDEF", fontSize: "15px", fontFamily: "inherit"}} /></label><Link style={{height: "48px", padding: "0 18px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px"}} to="/setup"><svg aria-hidden="true" fill="#EDEDEF" height="16" style={{color: "#EDEDEF", flex: "none"}} viewBox="0 0 24 24" width="16"><path d="M12 4v16M4 12h16" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="3" /></svg>{"Add your server"}</Link></div><div style={{display: "flex", alignItems: "center", gap: "6px"}}>{GENRES.map((g) => (
                <button key={g} type="button" aria-pressed={genre === g} onClick={() => setGenre(g)} style={{height: "36px", padding: "0 14px", borderRadius: "10px", fontSize: "14px", display: "flex", alignItems: "center", border: "0", cursor: "pointer", background: genre === g ? "#222226" : "#121214", color: genre === g ? "#EDEDEF" : "#8E8E96"}}>{g}</button>
              ))}<span style={{flex: "1"}} /><button type="button" onClick={() => setSort(sort === "online" ? "players" : "online")} style={{height: "36px", padding: "0 12px", borderRadius: "10px", background: "#121214", fontSize: "14px", display: "flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer", color: "#EDEDEF"}}>{sort === "online" ? "Most online" : "Most players"}<svg aria-hidden="true" fill="#8E8E96" height="14" style={{color: "#8E8E96", flex: "none"}} viewBox="0 0 24 24" width="14"><path d="M12 4v15M6 13.5l6 6 6-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.8" /></svg></button></div></section><div style={{position: "relative", height: "240px", borderRadius: "20px", overflow: "hidden", display: "flex", alignItems: "flex-end", padding: "28px", textDecoration: "none", color: "#EDEDEF"}}><img alt="" aria-hidden="true" src={featured.cover} style={{position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover", objectPosition: featured.coverPos}} /><div style={{position: "absolute", inset: "0", background: "linear-gradient(90deg, rgba(10,10,11,.92), rgba(10,10,11,.2))"}} /><div style={{position: "relative", flex: "1", display: "flex", alignItems: "center", gap: "18px"}}>{featured.logo ? <img alt="" height="72" src={featured.logo} style={{width: "72px", height: "72px", flex: "none", objectFit: "contain"}} width="72" /> : <span style={{width: "72px", height: "72px", flex: "none", borderRadius: "16px", background: featured.accent ?? "#222226", fontSize: "30px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center"}}>{featured.name[0].toUpperCase()}</span>}<div style={{flex: "1"}}><div style={{fontSize: "12px", color: "#4F5BEA", fontWeight: "600"}}>{"Featured"}</div><div style={{marginTop: "4px", fontSize: "34px", fontWeight: "800", letterSpacing: "-0.02em"}}>{featured.name}</div><div style={{marginTop: "8px", display: "flex", gap: "6px"}}>{[...featured.tags.slice(0, 2), `${featured.online} online`].map((t) => <span key={t} style={{height: "24px", padding: "0 9px", borderRadius: "6px", background: "#19191C", fontSize: "12px", color: "#8E8E96", display: "inline-flex", alignItems: "center"}}>{t}</span>)}</div></div><CopyIp ip={featured.ip} style={{height: "40px", padding: "0 12px", borderRadius: "10px", background: "#0A0A0B", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "13px", display: "flex", alignItems: "center", gap: "8px"}} icon={<svg aria-hidden="true" fill="#8E8E96" height="14" style={{color: "#8E8E96", flex: "none"}} viewBox="0 0 24 24" width="14"><path d="M9 3h9a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z" fillRule="evenodd" /><path d="M4 8v10a3 3 0 0 0 3 3h10" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.2" /></svg>} /><JoinButton ip={featured.ip} /></div></div><div style={{display: "flex", flexDirection: "column", gap: "0"}}>{shown.map((sv, i) => <ServerRow key={`${sv.example ? "example" : "real"}:${sv.name}:${sv.ip}`} sv={sv} rank={i + 1} />)}{shown.length === 0 && <div style={{padding: "24px 0", borderTop: "1px solid #222226", color: "#8E8E96", fontSize: "14px"}}>No servers match your search.</div>}</div></div>{" "}
    </>
  );
}
