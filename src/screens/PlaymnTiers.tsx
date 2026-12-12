import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { TierBadge } from "../components/tier-badge";
import { MODES, TIER_MIN, byTier, useRanked, type Mode } from "../data/ranked";
import { loginPath, useSession } from "../lib/session";
import "./PlaymnTiers.css";

export default function PlaymnTiers() {
  const [params, setParams] = useSearchParams();
  const selected = params.get("mode")?.toLowerCase();
  const mode = MODES.find(option => option.id.toLowerCase() === selected)?.id ?? "Sword";
  return <TierLadder key={mode} mode={mode} onMode={value => setParams({mode: value.toLowerCase()})} />;
}

function TierLadder({ mode, onMode }: { mode: Mode; onMode: (mode: Mode) => void }) {
  const [query, setQuery] = useState("");
  const { user, loaded: sessionLoaded } = useSession();
  const { entries, me, loaded, error, retry } = useRanked(mode, user?.id);
  const search = query.trim().toLowerCase();
  const shown = entries.filter(entry => entry.name.toLowerCase().includes(search));
  const groups = byTier(shown);

  return (
    <main className="tier-ladder">
      <h1>{mode} tiers</h1>
      <div className="tier-modes" role="group" aria-label="Mode">
        {MODES.map(option => <button key={option.id} type="button" aria-pressed={mode === option.id}
          onClick={() => onMode(option.id)}><img src={option.icon} alt="" width="20" height="20" />{option.id}</button>)}
      </div>
      <div className="tier-standing">
        {me ? <span>Your rank <strong>#{me.place}</strong> · {me.rating.toLocaleString()} <TierBadge tier={me.tier} /></span> :
          loaded && sessionLoaded && (user ? <span>You’re unranked in {mode}.</span> : <Link to={loginPath()}>Log in to see your tier</Link>)}
        <Link to={mode === "Overall" ? "/ranked" : `/ranked?mode=${mode.toLowerCase()}`}>Play ranked</Link>
      </div>
      {error ? <p role="status">Couldn’t load this ladder. <button type="button" onClick={retry}>Try again</button></p> :
        !loaded ? <p role="status">Loading ladder…</p> :
        entries.length === 0 ? <p role="status">No players ranked in {mode} yet.</p> : <>
          {!search && <ol className="tier-leaders" aria-label="Top players">
            {entries.slice(0, 3).map(entry => <li key={entry.name}>
              <Link to={`/u/${encodeURIComponent(entry.name)}`}>{entry.name}</Link> <span>{entry.rating.toLocaleString()}</span>
            </li>)}
          </ol>}
          <label className="tier-search">Find a player
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Minecraft name" />
          </label>
          {shown.length === 0 ? <p role="status">No players match your search.</p> : (
            <div className="tier-groups">
              {groups.map((group, index) => group.length > 0 && <section key={index} aria-label={`Tier ${index + 1}`}>
                <h2>Tier {index + 1} <small>{TIER_MIN[index]}</small></h2>
                <ul>{group.map(entry => <li key={entry.name}>
                  <Link to={`/u/${encodeURIComponent(entry.name)}`} className="tier-player">
                    <img src={`https://mc-heads.net/avatar/${encodeURIComponent(entry.name)}/26`} alt="" width="26" height="26" loading="lazy" />
                    <span>{entry.name}</span>
                    <span>{entry.rating.toLocaleString()}</span>
                    <TierBadge tier={entry.tier} />
                  </Link>
                </li>)}</ul>
              </section>)}
            </div>
          )}
        </>}
    </main>
  );
}
