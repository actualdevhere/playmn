// The forum, in the network feed's design layout (sidebar · posts · trending & LFG).
// /feed shows every post; a server's forum (/s/<slug>/forum) is the same posts filtered to that server.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Composer } from "./Composer";
import { FEED_ICONS } from "./feed-icons";
import { PostCard } from "./post-card";
import { CATEGORY_LABEL, ago, type ApiPost } from "../data/posts";
import { api } from "../lib/api";
import { avatar } from "../lib/avatar";
import { loginPath, useSession } from "../lib/session";

export type ForumServer = { name: string; slug: string; logo: string | null; accent: string };
const TABS = [["For you", "foryou"], ["Following", "following"], ["Trending", "trending"], ["New", "new"]] as const;
const CATS = ["announcements", "builds", "help", "suggestions", "lfg", "appeals"] as const;
const CAT_ICON: Record<string, ReactNode> = { lfg: FEED_ICONS.LFG, help: FEED_ICONS.Help, builds: FEED_ICONS.Clips, announcements: FEED_ICONS.Pinned };
const side = (on: boolean): CSSProperties => ({height: "40px", padding: "0 12px", borderRadius: "10px", display: "flex", alignItems: "center", gap: "10px", fontSize: "14px", textDecoration: "none", border: "0", cursor: "pointer", textAlign: "left", background: on ? "#19191C" : "transparent", color: on ? "#EDEDEF" : "#8E8E96", fontFamily: "inherit", width: "100%", boxSizing: "border-box"});
const heading: CSSProperties = {margin: "18px 12px 8px", fontSize: "12px", color: "#8E8E96"};
const quick: CSSProperties = {width: "40px", height: "40px", borderRadius: "10px", background: "#19191C", display: "flex", alignItems: "center", justifyContent: "center", border: "0", cursor: "pointer", color: "#8E8E96", flex: "none"};
const box: CSSProperties = {padding: "18px 0 0", borderTop: "1px solid #19191C"};
const ServerMark = ({ s, size = 22 }: { s: ForumServer; size?: number }) => s.logo
  ? <img src={s.logo} alt="" width={size} height={size} style={{width: `${size}px`, height: `${size}px`, flex: "none", objectFit: "contain"}} />
  : <span style={{width: `${size}px`, height: `${size}px`, flex: "none", borderRadius: "6px", background: s.accent, color: "#FFF", fontSize: "11px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center"}}>{s.name[0]?.toUpperCase()}</span>;

/** `cats`: the server's category settings (everyone / staff / off); `staff`: you moderate this server. */
export function Forum({ server, side: extraSide, composeOpen, onCloseCompose, cats, staff = false }: { server?: ForumServer; side?: ReactNode; composeOpen?: boolean; onCloseCompose?: () => void; cats?: Record<string, string>; staff?: boolean }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const [sort, setSort] = useState<(typeof TABS)[number][1]>(server ? "new" : "foryou");
  const [cat, setCat] = useState<string>("");
  const [filter, setFilter] = useState<ForumServer | null>(null); // network feed: show one server's posts
  const [posts, setPosts] = useState<ApiPost[] | null>(null);
  const request = useRef(0);
  const invalidateRequests = useCallback(() => { request.current++; }, []);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [more, setMore] = useState(false);
  const [compose, setCompose] = useState<{ category: string; poll?: boolean } | null>(null);
  const [servers, setServers] = useState<{ mine: ForumServer[]; active: ForumServer[] }>({ mine: [], active: [] });
  const [trending, setTrending] = useState<ApiPost[]>([]);
  const [lfg, setLfg] = useState<ApiPost[]>([]);
  const scope = server ?? filter;
  const q = useCallback((extra: Record<string, string>) => new URLSearchParams({ ...(scope ? { server: scope.slug } : {}), ...extra }).toString(), [scope]);
  const load = useCallback(async (before?: number) => {
    const current = ++request.current;
    setLoading(true);
    setLoadError(false);
    const params: Record<string, string> = { sort: cat ? "new" : sort };
    if (cat) params.category = cat;
    if (before !== undefined) params.before = String(before);
    try {
      const result = await api<{ posts: ApiPost[]; more: boolean }>(`/posts?${q(params)}`);
      if (current !== request.current) return;
      setPosts(existing => before === undefined ? result.posts : [...(existing ?? []), ...result.posts]);
      setMore(result.more);
    } catch {
      if (current === request.current) setLoadError(true);
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [q, sort, cat]);
  useEffect(() => {
    setPosts(null);
    setMore(false);
    void load();
    return invalidateRequests;
  }, [invalidateRequests, load, user]);
  useEffect(() => {
    api<{ posts: ApiPost[] }>(`/posts?${q({ sort: "trending" })}`).then((r) => setTrending(r.posts.filter((p) => p.reactions + p.replies > 0).slice(0, 3))).catch(() => {});
    api<{ posts: ApiPost[] }>(`/posts?${q({ category: "lfg" })}`).then((r) => setLfg(r.posts.filter((p) => Date.now() - p.at < 2 * 864e5).slice(0, 3))).catch(() => {});
  }, [q, user]);
  useEffect(() => { if (!server) api<typeof servers>("/posts/servers").then(setServers).catch(() => {}); }, [server, user]);
  const open = (category = "general", poll = false) => { if (!user) { navigate(loginPath()); return; } setCompose({ category, poll }); };
  const showCompose = compose ?? (composeOpen ? { category: "general", poll: false } : null);
  const closeCompose = () => { setCompose(null); onCloseCompose?.(); };
  const update = (p: ApiPost) => setPosts((ps) => ps?.map((x) => (x.id === p.id ? p : x)) ?? ps);
  const remove = (id: string) => setPosts((ps) => ps?.filter((x) => x.id !== id) ?? ps);
  const label = cat ? CATEGORY_LABEL[cat] : scope ? scope.name : "everyone";
  const me = avatar(user?.avatar);
  const shownCats = CATS.filter((c) => (server ? (cats?.[c] ?? "everyone") !== "off" : c !== "appeals"));
  const canPostIn = ["general", ...CATS].filter((c) => (server ? (cats?.[c] ?? "everyone") === "everyone" || ((cats?.[c] ?? "") === "staff" && staff) : c !== "appeals" && c !== "announcements"));
  const chip = (on: boolean): CSSProperties => ({height: "36px", padding: "0 14px", borderRadius: "10px", fontSize: "14px", display: "flex", alignItems: "center", gap: "8px", background: on ? "#222226" : "#121214", color: on ? "#EDEDEF" : "#8E8E96", border: "0", cursor: "pointer", fontFamily: "inherit", flex: "none"});

  return (
    <div className="forum-cols" style={{display: "grid", gridTemplateColumns: server ? "minmax(0, 1fr) 300px" : "220px minmax(0, 1fr) 300px", gap: server ? "16px" : "24px", paddingTop: server ? "0" : "16px", alignItems: "start"}}>
      {!server && <aside className="forum-side" style={{display: "flex", flexDirection: "column", gap: "4px"}}>
        <button type="button" aria-pressed={!cat && !filter} onClick={() => { setCat(""); setFilter(null); }} style={side(!cat && !filter)}>{FEED_ICONS.Feed}{server ? "All posts" : "Feed"}</button>
        {shownCats.map((c) => <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(cat === c ? "" : c)} style={side(cat === c)}>{CAT_ICON[c] ?? FEED_ICONS.Feed}{CATEGORY_LABEL[c]}</button>)}
        {!server && <Link to="/notif-list" style={side(false)}>{FEED_ICONS.Notifications}{"Notifications"}</Link>}
        {!server && (servers.mine.length > 0 || servers.active.length > 0) && <>
          {servers.mine.length > 0 && <div style={heading}>{"Your servers"}</div>}
          {servers.mine.map((s) => <button key={s.slug} type="button" aria-pressed={filter?.slug === s.slug} onClick={() => { setFilter(filter?.slug === s.slug ? null : s); setCat(""); }} style={{...side(filter?.slug === s.slug), color: "#EDEDEF"}}><ServerMark s={s} /><span style={{flex: "1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{s.name}</span></button>)}
          {servers.active.length > 0 && <div style={heading}>{"Active servers"}</div>}
          {servers.active.map((s) => <button key={s.slug} type="button" aria-pressed={filter?.slug === s.slug} onClick={() => { setFilter(filter?.slug === s.slug ? null : s); setCat(""); }} style={{...side(filter?.slug === s.slug), color: "#EDEDEF"}}><ServerMark s={s} /><span style={{flex: "1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{s.name}</span></button>)}
        </>}
      </aside>}
      <div style={{display: "flex", flexDirection: "column", gap: "0", minWidth: "0"}}>
        {filter && <div style={{display: "flex", alignItems: "center", gap: "10px", padding: "0 0 14px", fontSize: "14px"}}><ServerMark s={filter} size={28} /><b style={{flex: "1"}}>{filter.name}</b><Link to={`/s/${filter.slug}/forum`} style={{fontSize: "13px"}}>{"Open server forum ↗"}</Link></div>}
        <div style={{padding: "14px 0", display: "flex", alignItems: "center", gap: "12px", borderTop: "1px solid #222226"}}>
          <img alt="" height="36" src={me.src} style={{width: "36px", height: "36px", flex: "none", borderRadius: "4px", ...me.style}} width="36" />
          <button type="button" onClick={() => open(cat || "general")} style={{flex: "1", minWidth: "0", height: "42px", padding: "0 14px", borderRadius: "12px", background: "#0A0A0B", display: "flex", alignItems: "center", fontSize: "14px", color: "#8E8E96", border: "0", cursor: "pointer", fontFamily: "inherit", textAlign: "left", overflow: "hidden", whiteSpace: "nowrap"}}>{scope ? `Post to ${scope.name}…` : "Share something with the network…"}</button>
          <button type="button" aria-label="New poll" title="Poll" onClick={() => open("general", true)} style={quick}>{FEED_ICONS.Newpoll}</button>
          {canPostIn.includes("lfg") && <button type="button" aria-label="Looking for group" title="LFG" onClick={() => open("lfg")} style={quick}>{FEED_ICONS.Newlfg}</button>}
        </div>
        {server && <div role="tablist" aria-label="Categories" style={{display: "flex", flexWrap: "wrap", gap: "6px", padding: "0 0 14px"}}>
          <button type="button" role="tab" aria-selected={!cat} onClick={() => setCat("")} style={chip(!cat)}>{"All"}</button>
          {shownCats.map((c) => <button key={c} type="button" role="tab" aria-selected={cat === c} onClick={() => setCat(cat === c ? "" : c)} style={chip(cat === c)}>{CAT_ICON[c] ?? FEED_ICONS.Feed}{CATEGORY_LABEL[c]}</button>)}
        </div>}
        {!cat && !server && <div role="tablist" style={{display: "flex", gap: "4px", padding: "0 0 12px"}}>{TABS.map(([t, k]) => (
          <button key={k} type="button" role="tab" aria-selected={sort === k} onClick={() => setSort(k)} style={{height: "36px", padding: "0 14px", borderRadius: "10px", fontSize: "14px", display: "flex", alignItems: "center", border: "0", cursor: "pointer", fontFamily: "inherit", background: sort === k ? "#222226" : "transparent", color: sort === k ? "#EDEDEF" : "#8E8E96", flex: "none"}}>{t}</button>))}</div>}
        {cat && !server && <div style={{display: "flex", alignItems: "center", gap: "10px", padding: "0 0 12px"}}><span style={{fontSize: "16px", fontWeight: "600", flex: "1"}}>{CATEGORY_LABEL[cat]}</span><button type="button" onClick={() => setCat("")} style={{border: "0", background: "transparent", color: "#8E8E96", cursor: "pointer", fontFamily: "inherit", fontSize: "13px"}}>{"Show all"}</button></div>}
        {posts === null && loading && <div aria-busy="true" style={{padding: "40px 0", color: "#8E8E96", fontSize: "14px", borderTop: "1px solid #222226"}}>{"Loading…"}</div>}
        {!loadError && posts?.length === 0 && <div style={{padding: "40px 0", textAlign: "center", color: "#8E8E96", fontSize: "14px", borderTop: "1px solid #222226"}}>
          {sort === "following" && !cat ? "Nothing yet from your servers. Post on a server or join one's team to follow it." : `No posts in ${label} yet.`}
          <div style={{marginTop: "12px"}}><button type="button" onClick={() => open(cat || "general")} style={{height: "40px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", cursor: "pointer", fontFamily: "inherit"}}>{"Write the first one"}</button></div>
        </div>}
        {posts?.map((p) => <PostCard key={p.id} p={p} onChange={update} onDelete={() => remove(p.id)} />)}
        {loadError && <p role="status">Couldn’t load posts.{" "}
          {!more && <button type="button" style={chip(false)} onClick={() => void load()}>Try again</button>}
        </p>}
        {more && !!posts?.length && <button type="button" disabled={loading} onClick={() => void load(posts[posts.length - 1].at)} style={{margin: "8px 0 24px", height: "40px", borderRadius: "10px", border: "0", background: "#19191C", color: "#EDEDEF", fontSize: "14px", cursor: "pointer", fontFamily: "inherit"}}>{loading ? "Loading…" : loadError ? "Retry loading more" : "Load more"}</button>}
      </div>
      <div className="forum-right" style={{display: "flex", flexDirection: "column", gap: "14px", minWidth: "0"}}>
        {extraSide}
        <div style={box}><div style={{fontSize: "15px", fontWeight: "600", marginBottom: "8px"}}>{"Trending"}</div>
          {trending.length === 0 && <div style={{padding: "10px 0", borderTop: "1px solid #19191C", fontSize: "13px", color: "#8E8E96"}}>{"Nothing trending this week yet."}</div>}
          {trending.map((p) => <Link key={p.id} to={`/p/${p.id}`} style={{display: "block", padding: "10px 0", borderTop: "1px solid #19191C", color: "#EDEDEF", textDecoration: "none"}}><div style={{fontSize: "14px", fontWeight: "500", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{p.text.split("\n")[0] || "Picture"}</div><div style={{marginTop: "4px"}}><span style={{fontSize: "12px", color: "#8E8E96"}}>{[p.server?.name, `${p.reactions} reaction${p.reactions === 1 ? "" : "s"}`, `${p.replies} repl${p.replies === 1 ? "y" : "ies"}`].filter(Boolean).join(" · ")}</span></div></Link>)}
        </div>
        <div style={box}><div style={{display: "flex", alignItems: "center", marginBottom: "8px"}}><div style={{fontSize: "15px", fontWeight: "600", flex: "1"}}>{"Looking for group"}</div><button type="button" onClick={() => open("lfg")} style={{border: "0", background: "transparent", color: "#60A5FA", fontSize: "13px", cursor: "pointer", fontFamily: "inherit"}}>{"Post"}</button></div>
          {lfg.length === 0 && <div style={{padding: "10px 0", borderTop: "1px solid #19191C", fontSize: "13px", color: "#8E8E96"}}>{"No groups looking right now."}</div>}
          {lfg.map((p) => <div key={p.id} style={{minHeight: "52px", display: "flex", alignItems: "center", gap: "10px", borderTop: "1px solid #19191C"}}>
            <img alt="" height="28" src={avatar(p.avatar).src} style={{width: "28px", height: "28px", flex: "none", borderRadius: "4px", ...avatar(p.avatar).style}} width="28" />
            <div style={{flex: "1", minWidth: "0"}}><div style={{fontSize: "13px", fontWeight: "500", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{p.text.split("\n")[0]}</div><span style={{fontSize: "11px", color: "#8E8E96"}}>{[p.author, p.server?.name, ago(p.at)].filter(Boolean).join(" · ")}</span></div>
            <Link to={`/p/${p.id}`} style={{height: "32px", padding: "0 12px", borderRadius: "10px", background: "#19191C", color: "#EDEDEF", fontSize: "14px", fontWeight: "500", textDecoration: "none", display: "inline-flex", alignItems: "center", flex: "none"}}>{"Join"}</Link>
          </div>)}
        </div>
      </div>
      {showCompose && (
        <div role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) closeCompose(); }} onKeyDown={(e) => { if (e.key === "Escape") closeCompose(); }}
          className="backdrop" style={{position: "fixed", inset: "0", zIndex: 100, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "10vh 16px 16px", overflowY: "auto"}}>
          <Composer key={showCompose.category} server={scope ?? undefined} category={canPostIn.includes(showCompose.category) ? showCompose.category : "general"} allowed={canPostIn} startPoll={showCompose.poll} onClose={closeCompose}
            onPosted={(p) => { closeCompose(); setCat(""); setSort("new"); setPosts((ps) => [p, ...(ps ?? []).filter((x) => x.id !== p.id)]); }} />
        </div>)}
    </div>
  );
}
