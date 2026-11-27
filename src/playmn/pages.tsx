import { useState } from "react";
import { Link } from "react-router-dom";
import { DiscordIcon, SearchIcon } from "../icons";
import { events, modes, servers, tierGroups } from "./data";
import { Avatar, P, PageTitle, ServerMark, Tier } from "./ui";

function EventList() {
  return (
    <div className="list">
      {events.map((e) => (
        <div className="list-row" key={e.name}>
          <span className="mono dim" style={{ width: 120, fontSize: 13 }}>{e.date}</span>
          <div style={{ flex: 1 }}><div className="title">{e.name}</div><div className="sub">{e.server}</div></div>
          <span className="dim" style={{ fontSize: 13 }}>{e.slots}</span>
          <button className="pm-btn sm">Register</button>
        </div>
      ))}
    </div>
  );
}

export function NetworkHome() {
  return (
    <div className="net-body">
      <section className="net-hero">
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <h1 className="net-h1">One account.<br />Every server.</h1>
          <div style={{ display: "flex", gap: 10 }}>
            <a href="#" className="pm-btn pm-primary"><DiscordIcon />Join with Discord</a>
            <a href="#" className="pm-btn">Log in</a>
          </div>
          <div style={{ display: "flex", gap: 28 }}>
            {[["6", "servers"], ["674", "online now"], ["2", "live events"]].map(([v, l]) => (
              <div key={l}><div style={{ fontSize: 22, fontWeight: 700 }}>{v}</div><span className="dim" style={{ fontSize: 13 }}>{l}</span></div>
            ))}
          </div>
        </div>
        <div className="ruled">
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <img className="pixel" src="/img/mode-faction.png" alt="" width={22} height={22} />
            <span style={{ flex: 1, fontSize: 15, fontWeight: 600 }}>Sword · top tiers</span>
            <Link to={P + "/tiers"} style={{ fontSize: 13 }}>All</Link>
          </div>
          {[["Steve", "HT1"], ["Steve4", "LT1"], ["Steve7", "HT2"], ["Steve2", "HT2"]].map(([n, t], i) => (
            <div className="rank-row" key={n}><span className="rank-n">{i + 1}</span><Avatar /><span style={{ flex: 1 }}>{n}</span><Tier t={t} /></div>
          ))}
        </div>
      </section>
      <section>
        <h2 className="net-h2">Servers</h2>
        <div className="server-grid">
          {servers.map((s) => (
            <Link to={P + "/servers"} className="server-card" key={s.name}>
              <div className="server-card-img"><img className="cover" src={s.img} alt="" aria-hidden="true" style={{ objectPosition: s.pos }} /><div className="fade-down" /></div>
              <div className="server-card-body">
                <span style={{ display: "flex", alignItems: "flex-end", gap: 12 }}>
                  <ServerMark s={s} />
                  <span style={{ flex: 1, fontSize: 17, fontWeight: 700 }}>{s.name}</span>
                  <span className="dim" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}><span className="dot" />{s.online}</span>
                </span>
                <span className="dim" style={{ fontSize: 13 }}>{s.blurb}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section>
        <div className="net-title" style={{ padding: 0, marginBottom: 12 }}><h2 className="net-h2" style={{ margin: 0 }}>Upcoming events</h2><Link to={P + "/events"} style={{ fontSize: 13 }}>All</Link></div>
        <EventList />
      </section>
    </div>
  );
}

const filters = ["All", "Survival", "PvP", "SMP", "Skyblock", "Bedwars", "Faction", "Economy"];

export function Servers() {
  const [f, setF] = useState("All");
  const [q, setQ] = useState("");
  const shown = servers.filter((s) => (f === "All" || s.tags.includes(f)) && s.name.toLowerCase().includes(q.toLowerCase()));
  const top = servers[0];
  return (
    <div className="net-body">
      <PageTitle right={<a href="#" className="pm-btn pm-primary">Add your server</a>}>Servers</PageTitle>
      <section className="featured">
        <img className="cover" src={top.img} alt="" aria-hidden="true" style={{ objectPosition: top.pos }} />
        <div className="hero-fade" />
        <div className="featured-body">
          <span className="eyebrow">Featured</span>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}><ServerMark s={top} size={52} /><div><div style={{ fontSize: 30, fontWeight: 800 }}>{top.name}</div><div className="sub">{top.tags.slice(0, 2).join(" · ")} · {top.online} online</div></div></div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}><span className="mono">{top.ip}</span><button className="pm-btn pm-primary sm">Join</button></div>
        </div>
      </section>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <div className="chips">{filters.map((x) => <button key={x} className={f === x ? "on" : ""} onClick={() => setF(x)}>{x}</button>)}</div>
        <label className="field" style={{ marginLeft: "auto", width: 260 }}><SearchIcon size={14} /><input aria-label="Search servers" placeholder="Search servers" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      <div className="list">
        {shown.map((s) => (
          <div className="list-row" key={s.name}>
            <span className="rank-n">{servers.indexOf(s) + 1}</span>
            <ServerMark s={s} size={44} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}><span className="title">{s.name}</span>{s.verified && <span className="tag accent">Verified</span>}</div>
              <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>{s.tags.map((t) => <span className="tag" key={t}>{t}</span>)}<span className="tag">{s.version}</span></div>
            </div>
            <div className="num-col"><b>{s.online}</b><span>online</span></div>
            <div className="num-col hide-sm"><b>{s.players}</b><span>players</span></div>
            <span className="mono dim hide-sm" style={{ fontSize: 13, width: 170 }}>{s.ip}</span>
            <button className="pm-btn sm">Join</button>
          </div>
        ))}
        {shown.length === 0 && <div className="list-row dim">No servers match.</div>}
      </div>
    </div>
  );
}

const tierScale = [["HT1", "2000+"], ["LT1", "1850+"], ["HT2", "1700+"], ["LT2", "1550+"], ["HT3", "1400+"], ["LT3", "1300+"], ["HT4", "1200+"], ["LT4", "1100+"], ["HT5", "1000+"], ["LT5", "<1000"]];
const matches = [["Steve4", "Win", "3–1", "+14", "HT2"], ["Steve9", "Win", "3–2", "+9", "LT2"], ["Steve2", "Loss", "1–3", "−12", "HT2"], ["Steve5", "Win", "3–0", "+11", "HT3"]];

export function Ranked() {
  const [mode, setMode] = useState("Sword");
  return (
    <div className="net-body">
      <PageTitle>Ranked</PageTitle>
      <div className="two-col">
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <section className="card">
            <h3 className="card-h">Play ranked</h3>
            <div className="sub">Mode</div>
            <div className="chips">{modes.map((m) => <button key={m} className={mode === m ? "on" : ""} onClick={() => setMode(m)}>{m}</button>)}</div>
            <div className="kv"><span>Server</span><span>Khaan PvP</span></div>
            <div className="kv"><span>Match</span><span>First to 3</span></div>
            <button className="pm-btn pm-primary" style={{ justifyContent: "center" }}>Find match</button>
            <div className="sub">38 in queue · ~40s wait</div>
          </section>
          <section className="card">
            <h3 className="card-h">Recent matches</h3>
            <div className="mtable">
              <div className="mrow head"><span>Opponent</span><span>Result</span><span>Score</span><span>Rating</span><span>Their tier</span></div>
              {matches.map(([o, r, s, d, t]) => (
                <div className="mrow" key={o}><span style={{ display: "flex", gap: 10, alignItems: "center" }}><Avatar />{o}</span><span style={{ color: r === "Win" ? "var(--online)" : "var(--danger)" }}>{r}</span><span className="mono">{s}</span><span className="mono">{d}</span><span><Tier t={t} /></span></div>
              ))}
            </div>
          </section>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <section className="card">
            <div className="sub">{mode} rating</div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}><span style={{ fontSize: 40, fontWeight: 800 }}>1,642</span><Tier t="LT2" /><span style={{ color: "var(--online)" }}>+11</span></div>
            <div className="kv"><span>Peak</span><span>1,648 · LT2</span></div>
            <div className="kv"><span>Next: HT2 at 1,700</span><span>58 to go</span></div>
            <div className="bar"><span style={{ width: "62%" }} /></div>
            <div className="kv"><span>Placement · Axe</span><span>7 / 10</span></div>
          </section>
          <section className="card">
            <h3 className="card-h">Tier by rating</h3>
            {tierScale.map(([t, r]) => <div className="kv" key={t}><Tier t={t} /><span className="mono">{r}</span></div>)}
          </section>
          <section className="card">
            {[["No testers", "Tiers move only from ranked matches."], ["Anti-boost", "Same opponent counts once per day; alts banned."], ["Seasons", "Every 3 months; peak tier kept on profile."]].map(([t, d]) => (
              <div key={t}><div className="title">{t}</div><div className="sub">{d}</div></div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}

export function Tiers() {
  const [mode, setMode] = useState("Sword");
  return (
    <div className="net-body">
      <PageTitle right={<span className="tag">Season 3</span>}>{mode} tiers</PageTitle>
      <div className="chips">{["Overall", ...modes].map((m) => <button key={m} className={mode === m ? "on" : ""} onClick={() => setMode(m)}>{m}</button>)}</div>
      <div className="podium">
        {[["Steve4", "LT1", "1,912", 2], ["Steve", "HT1", "2,104", 1], ["Steve7", "HT2", "1,760", 3]].map(([n, t, r, p]) => (
          <div key={n as string} className={"podium-card" + (p === 1 ? " first" : "")}><span className="rank-n">{p}</span><Avatar size={56} /><div className="title">{n}</div><Tier t={t as string} /><span className="mono dim">{r}</span></div>
        ))}
      </div>
      <div className="card" style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <span className="mono dim">#48</span><Avatar size={36} />
        <div style={{ flex: 1 }}><div className="title">You · Steve</div><div className="sub">{mode} · 10 wins in last 14 matches</div></div>
        <span className="mono">1,642</span><Tier t="LT2" />
        <Link to={P + "/ranked"} className="pm-btn pm-primary sm">Play ranked</Link>
      </div>
      <div className="tier-cols">
        {tierGroups.map((g) => (
          <section className="card" key={g.tier}>
            <div style={{ display: "flex", justifyContent: "space-between" }}><h3 className="card-h">Tier {g.tier}</h3><span className="mono dim" style={{ fontSize: 12 }}>{g.min}</span></div>
            {g.players.map(([n, r, t]) => <div className="rank-row" key={n}><Avatar /><span style={{ flex: 1 }}>{n}</span><span className="mono dim" style={{ fontSize: 12 }}>{r}</span><Tier t={t} /></div>)}
          </section>
        ))}
      </div>
      <div className="sub">Tiers update after every ranked match. No testers.</div>
    </div>
  );
}

const bracket = [
  ["Quarterfinal", [[["Steve", 2], ["Steve9", 0]], [["Steve4", 2], ["Steve3", 0]], [["Steve7", 2], ["Steve8", 0]], [["Steve2", 0], ["Steve5", 2]]]],
  ["Semifinal", [[["Steve", 2], ["Steve4", 0]], [["Steve7", 2], ["Steve5", 0]]]],
  ["Final · live", [[["Steve", "–"], ["Steve7", "–"]]]],
] as const;

export function Events() {
  return (
    <div className="net-body">
      <PageTitle>Events</PageTitle>
      <section className="featured" style={{ minHeight: 220 }}>
        <img className="cover" src="/img/hero.jpg" alt="" aria-hidden="true" style={{ objectPosition: "80% 40%" }} />
        <div className="hero-fade" />
        <div className="featured-body">
          <span className="eyebrow" style={{ display: "flex", gap: 6, alignItems: "center" }}><span className="dot" style={{ background: "var(--danger)" }} />Live now · Khaan PvP</span>
          <div style={{ fontSize: 30, fontWeight: 800 }}>Sword Cup #4</div>
          <div className="sub">1v1 · Best of 3 · Prize: Gold rank on all servers</div>
          <div style={{ display: "flex", gap: 10 }}><button className="pm-btn pm-primary sm">Watch</button><button className="pm-btn sm">Register</button></div>
        </div>
      </section>
      <section className="card">
        <h3 className="card-h">Bracket</h3>
        <div className="bracket">
          {bracket.map(([round, games]) => (
            <div className="round" key={round}>
              <div className="sub">{round}</div>
              {games.map((g, i) => (
                <div className="game" key={i}>{g.map(([n, s]) => <div key={n} className="game-row"><Avatar size={22} /><span style={{ flex: 1 }}>{n}</span><b className="mono">{s}</b></div>)}</div>
              ))}
            </div>
          ))}
        </div>
      </section>
      <section><h2 className="net-h2">Upcoming</h2><EventList /></section>
    </div>
  );
}

const posts = [
  { who: "Steve7", tier: "HT2", where: "Cubiq", ago: "2h", text: "Finished my castle after 3 weeks", likes: 31, img: "/img/survival.jpg" },
  { who: "Steve", tier: "HT1", where: "Khaan PvP", ago: "4h", text: "1v3 clutch in Sword Cup #3 final", likes: 47, img: "/img/hero.jpg" },
  { who: "Steve9", tier: "LT2", where: "Khaan PvP", ago: "5h", text: "Finally beat an HT2", likes: 18 },
];

export function Forum() {
  const [tab, setTab] = useState("For you");
  return (
    <div className="net-body">
      <PageTitle>Feed</PageTitle>
      <div className="feed">
        <aside className="feed-side">
          {["Feed", "LFG", "Clips", "Help", "Notifications"].map((x, i) => <a key={x} href="#" className={"side-link" + (i === 0 ? " on" : "")}>{x}</a>)}
          <div className="eyebrow" style={{ margin: "16px 12px 6px" }}>Following</div>
          {servers.slice(0, 4).map((s) => <a key={s.name} href="#" className="side-link"><ServerMark s={s} size={22} />{s.name}</a>)}
        </aside>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          <label className="field" style={{ height: 48 }}><Avatar /><input placeholder="Share something with the network…" aria-label="New post" /></label>
          <div className="chips">{["For you", "Following", "Trending", "New"].map((t) => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}</button>)}</div>
          <div className="card pinned"><span className="eyebrow">Pinned · Cubiq</span><div className="title">Faction season 2 is live — new map, new spawn</div><a href="#" style={{ fontSize: 13 }}>Read</a></div>
          {posts.map((p) => (
            <article className="card" key={p.text}>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}><Avatar size={34} /><div style={{ flex: 1 }}><div style={{ display: "flex", gap: 8, alignItems: "center" }}><b>{p.who}</b><Tier t={p.tier} /></div><div className="sub">{p.where} · {p.ago}</div></div></div>
              <div>{p.text}</div>
              {p.img && <img src={p.img} alt="" style={{ width: "100%", height: 260, objectFit: "cover", borderRadius: 12 }} />}
              <div className="post-actions"><button>♡ {p.likes}</button><button>Reply</button><button>Share</button></div>
            </article>
          ))}
          <article className="card">
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}><Avatar size={34} /><div><div style={{ display: "flex", gap: 8 }}><b>Steve4</b><Tier t="LT1" /></div><div className="sub">Cubiq · 8h</div></div></div>
            <div className="title">Next Cubiq season map?</div>
            {[["Mountains", 48], ["Islands", 31], ["Desert", 21]].map(([o, v]) => (
              <div key={o} className="poll"><span style={{ width: `${v}%` }} /><b>{o}</b><span className="mono">{v}%</span></div>
            ))}
            <div className="sub">1,204 votes · 2 days left</div>
          </article>
        </div>
        <aside className="feed-right">
          <section className="card">
            <h3 className="card-h">Trending</h3>
            {[["1v3 clutch in Sword Cup #3 final", "Khaan PvP · 142 diamonds"], ["Next Cubiq season map?", "Cubiq · 1,204 votes"], ["Best Axe kit layout?", "Khaan PvP · 38 replies"]].map(([t, s]) => <div key={t}><div className="title" style={{ fontSize: 14 }}>{t}</div><div className="sub">{s}</div></div>)}
          </section>
          <section className="card">
            <h3 className="card-h">Looking for group</h3>
            {[["Bedwars Duos", "LT3+ · 1/2"], ["Skyblock island", "Any · 2/4"], ["Crystal 2v2", "HT3+ · 1/2"]].map(([t, s]) => <div key={t} className="rank-row" style={{ borderTop: 0, height: "auto" }}><div style={{ flex: 1 }}><div className="title" style={{ fontSize: 14 }}>{t}</div><div className="sub">{s}</div></div><button className="pm-btn sm">Join</button></div>)}
          </section>
        </aside>
      </div>
    </div>
  );
}

export function Soon({ name }: { name: string }) {
  return <div className="net-body"><PageTitle>{name}</PageTitle><div className="card sub">This page hasn't been built yet.</div></div>;
}
