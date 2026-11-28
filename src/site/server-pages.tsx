// One place per server: its admin panel (/s/<slug>/admin). The owner pages that manage a single server
// (store, stats, events, chat, …) render there, scoped to that server; their old /owner/… links forward to it.
import { lazy, useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { listServers } from "../data/owner";
import { routes } from "../routes";

export const SERVER_PAGES = ["store", "stats", "stats/achievements", "seasons", "events", "events/new", "chat", "discord", "network", "ranked", "ranked/matches", "safety", "team"];
const OwnerStore = lazy(() => import("../screens/OwnerStore"));
/** The page component for /s/<slug>/admin/<page>. */
export const serverPage = (page: string) => (page === "store" ? OwnerStore : routes.find((r) => r.path === `/owner/${page}`)?.Page);

const KEY = "playmn.admin-slug";
export const rememberAdminSlug = (slug: string) => { try { sessionStorage.setItem(KEY, slug); } catch { /* private mode */ } };

/** /owner/<page> → that page in the admin panel of the server you were last managing (or your first server). */
export function ToServerAdmin({ page, children }: { page: string; children: ReactNode }) {
  const [slug, setSlug] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let last: string | null = null;
    try { last = sessionStorage.getItem(KEY); } catch { /* ignore */ }
    listServers().then((s) => setSlug(s.find((x) => x.slug === last)?.slug ?? s[0]?.slug ?? null)).catch(() => setSlug(null));
  }, []);
  if (slug === undefined) return null;
  if (slug === null) return <>{children}</>; // no server yet: the page shows its own "add a server" prompt
  return <Navigate to={`/s/${slug}/admin/${page}${window.location.search}`} replace />;
}
