import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CopyIp } from "../components/server-actions";
import { loadRealServers, type Server } from "../data/servers";
import { GENRES } from "../data/owner";
import "./PlaymnServers.css";

function ServerEntry({ server, featured = false }: { server: Server; featured?: boolean }) {
  const path = `/server/${server.slug}`;
  return (
    <article className={featured ? "discovery-featured" : "discovery-row"}>
      <Link className="discovery-cover" to={path} aria-label={`View ${server.name}`}>
        <img src={server.cover} alt="" style={{objectPosition: server.coverPos}} loading={featured ? "eager" : "lazy"} />
      </Link>
      <div className="discovery-server">
        <div className="discovery-identity">
          {server.logo ? <img className="discovery-logo" src={server.logo} alt="" /> :
            <span className="discovery-logo" style={{background: server.accent, color: server.accent === "#EDEDEF" ? "#0A0A0B" : undefined}}>{server.name[0].toUpperCase()}</span>}
          <div>
            {featured && <span className="discovery-feature-label">Featured server</span>}
            <h2><Link to={path}>{server.name}</Link></h2>
          </div>
        </div>
        <div className="discovery-tags">
          {server.verified && <span className="discovery-verified">Verified</span>}
          {server.safe && <span className="discovery-safe" title="Shares safety data with Playmn">Safe</span>}
          {[...new Set([...server.tags, server.version])].map(tag => <span key={tag}>{tag}</span>)}
        </div>
      </div>
      <div className="discovery-status">
        <span className={server.live ? "is-online" : ""}>{server.live ? "Online" : "Offline"}</span>
        {server.live && <small>{server.online.toLocaleString()} {server.online === 1 ? "player" : "players"}</small>}
      </div>
      <div className="discovery-address">
        <CopyIp ip={server.ip} style={{}} />
      </div>
    </article>
  );
}

export default function PlaymnServers() {
  const [params] = useSearchParams();
  const headerQuery = params.get("q") ?? "";
  const [query, setQuery] = useState(headerQuery);
  const [genre, setGenre] = useState("All");
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [sort, setSort] = useState("online");
  const [servers, setServers] = useState<Server[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => { setQuery(headerQuery); }, [headerQuery]);
  useEffect(() => {
    let active = true;
    loadRealServers().then(result => {
      if (active) setServers(result);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [attempt]);

  const q = query.trim().toLowerCase();
  const filtering = Boolean(q) || genre !== "All" || onlineOnly;
  const onlineFirst = [...(servers ?? [])].sort((a, b) => Number(b.live) - Number(a.live) || b.online - a.online);
  const featured = !filtering && sort === "online" ? onlineFirst.find(server => server.live) : undefined;
  const shown = onlineFirst.filter(server => {
    if (onlineOnly && !server.live) return false;
    if (genre !== "All" && !server.tags.includes(genre)) return false;
    return !q || [server.name, server.ip, ...server.tags].some(value => value.toLowerCase().includes(q));
  });
  if (sort === "name") shown.sort((a, b) => a.name.localeCompare(b.name));

  function clearFilters() {
    setQuery("");
    setGenre("All");
    setOnlineOnly(false);
  }

  return (
    <main className="discovery">
      <div className="discovery-heading">
        <h1>Servers</h1>
        <Link className="discovery-control" to="/setup">Add your server</Link>
      </div>
      <div className="discovery-tools">
        <input type="search" aria-label="Search servers" placeholder="Search by name, address, or genre" value={query}
          onChange={event => setQuery(event.target.value)} />
        <label className="discovery-control discovery-online"><input type="checkbox" checked={onlineOnly}
          onChange={event => setOnlineOnly(event.target.checked)} /> Online only</label>
        <select className="discovery-control" aria-label="Sort servers" value={sort} onChange={event => setSort(event.target.value)}>
          <option value="online">Most online</option>
          <option value="name">Name A–Z</option>
        </select>
      </div>
      <div className="discovery-genres" role="group" aria-label="Filter by genre">
        {["All", ...GENRES].map(value => <button className="discovery-control" key={value} type="button"
          aria-pressed={genre === value} onClick={() => setGenre(value)}>{value}</button>)}
      </div>
      {featured && <ServerEntry server={featured} featured />}
      {servers && shown.length > 0 && (
        <section className="discovery-results" aria-label="Server results">
          {shown.map(server => <ServerEntry key={server.slug} server={server} />)}
        </section>
      )}
      {failed ? <div className="discovery-message" role="status">Couldn’t load servers.
        <button className="discovery-control" type="button" onClick={() => {
          setFailed(false);
          setAttempt(value => value + 1);
        }}>Try again</button>
      </div> : !servers ? <p className="discovery-message" role="status">Loading servers…</p> :
        shown.length === 0 && <div className="discovery-message" role="status">
          {filtering ? "No servers match your filters." : "No servers are listed yet."}
          {filtering && <button className="discovery-control" type="button" onClick={clearFilters}>Clear filters</button>}
        </div>}
    </main>
  );
}
