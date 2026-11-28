// Type-ahead for players (and optionally servers) from /api/search, with profile pictures.
// Used by the Team "Add someone" field and the header search.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";

export type FoundUser = { name: string; discord: string | null; avatar: string | null };
export type FoundServer = { name: string; slug: string; logo: string | null; accent: string; online: boolean; players: number };
type Hit = { kind: "user"; user: FoundUser } | { kind: "server"; server: FoundServer };

/** Debounced search; empty query → no results. */
export function useSearch(q: string, servers: boolean) {
  const [hits, setHits] = useState<Hit[]>([]);
  useEffect(() => {
    const term = q.trim();
    if (!term) { setHits([]); return; }
    let live = true;
    const t = setTimeout(() => {
      api<{ users: FoundUser[]; servers: FoundServer[] }>(`/search?q=${encodeURIComponent(term)}`).then((r) => {
        if (!live) return;
        setHits([...(servers ? r.servers.map((s) => ({ kind: "server" as const, server: s })) : []), ...r.users.map((u) => ({ kind: "user" as const, user: u }))]);
      }).catch(() => live && setHits([]));
    }, 140);
    return () => { live = false; clearTimeout(t); };
  }, [q, servers]);
  return hits;
}

/** Shared list rendering: arrow keys move, Enter picks, Esc closes. */
export function SuggestList({ hits, active, onPick, onHover, style }: { hits: Hit[]; active: number; onPick: (h: Hit) => void; onHover: (i: number) => void; style?: CSSProperties }) {
  return (
    <ul role="listbox" className="pm-select-list" style={{position: "absolute", left: "0", right: "0", top: "calc(100% + 6px)", zIndex: 60, margin: "0", padding: "6px", listStyle: "none", maxHeight: "340px", overflowY: "auto", borderRadius: "12px", background: "#19191C", boxShadow: "0 0 0 1px #2A2A2F, 0 16px 40px rgba(0,0,0,.55)", ...style}}>
      {hits.map((h, i) => {
        const key = h.kind === "user" ? `u:${h.user.name}` : `s:${h.server.slug}`;
        const row: CSSProperties = {display: "flex", alignItems: "center", gap: "10px", padding: "8px 10px", borderRadius: "8px", cursor: "pointer", background: i === active ? "#26262B" : "transparent"};
        if (h.kind === "user") {
          const av = avatar(h.user.avatar);
          return (
            <li key={key} role="option" aria-selected={i === active} onMouseEnter={() => onHover(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(h)} style={row}>
              <img src={av.src} alt="" width="28" height="28" style={{width: "28px", height: "28px", borderRadius: "6px", flex: "none", ...av.style}} />
              <span style={{flex: "1", minWidth: "0"}}><div style={{fontSize: "14px", color: "#EDEDEF", overflow: "hidden", textOverflow: "ellipsis"}}>{h.user.name}</div>{h.user.discord && <div style={{fontSize: "12px", color: "#8E8E96"}}>{`@${h.user.discord} on Discord`}</div>}</span>
            </li>
          );
        }
        const s = h.server;
        return (
          <li key={key} role="option" aria-selected={i === active} onMouseEnter={() => onHover(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(h)} style={row}>
            {s.logo ? <img src={s.logo} alt="" width="28" height="28" style={{width: "28px", height: "28px", objectFit: "contain", flex: "none"}} /> : <span style={{width: "28px", height: "28px", borderRadius: "7px", background: s.accent, fontSize: "12px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center", flex: "none", color: "#FFF"}}>{s.name[0].toUpperCase()}</span>}
            <span style={{flex: "1", minWidth: "0", fontSize: "14px", color: "#EDEDEF"}}>{s.name}</span>
            <span style={{fontSize: "12px", color: s.online ? "#4ADE80" : "#8E8E96"}}>{s.online ? `${s.players} online` : "Server"}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** A text input that suggests Playmn players while you type. */
export function UserSuggest({ value, onChange, onPick, placeholder, style, "aria-label": label }: { value: string; onChange: (v: string) => void; onPick?: (u: FoundUser) => void; placeholder?: string; style?: CSSProperties; "aria-label"?: string }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLSpanElement>(null);
  const hits = useSearch(open ? value : "", false);
  useEffect(() => setActive(0), [hits.length]);
  const pick = (h: Hit) => { if (h.kind !== "user") return; onChange(h.user.name); onPick?.(h.user); setOpen(false); };
  const onKey = (e: KeyboardEvent) => {
    if (!open || !hits.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(hits.length - 1, a + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    if (e.key === "Enter" && hits[active]) { e.preventDefault(); pick(hits[active]); }
    if (e.key === "Escape") setOpen(false);
  };
  return (
    <span ref={box} style={{position: "relative", display: "flex", flex: style?.flex, minWidth: style?.minWidth}} onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <input className="design-input" aria-label={label} aria-autocomplete="list" aria-expanded={open && hits.length > 0} role="combobox" autoComplete="off" placeholder={placeholder} value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKey} style={{...style, flex: "1", width: "100%"}} />
      {open && hits.length > 0 && <SuggestList hits={hits} active={active} onPick={pick} onHover={setActive} />}
    </span>
  );
}
