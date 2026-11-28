import { api } from "../lib/api";

// Owner dashboard: servers from the API (worker/index.ts).
export type OwnedServer = {
  id: string; name: string; slug: string; accent: string; logo: string | null; gameAddress: string | null;
  platform?: string | null; version?: string | null; connected: boolean; online: boolean; playersOnline: number;
  tags: string[]; description: string; createdAt?: number;
};
/** Genres an owner can pick (up to 3); matches the API. */
export const GENRES = ["Survival", "PvP", "SMP", "Skyblock", "Bedwars", "Faction", "Economy", "Minigames", "Creative", "Practice"];
export const ACCENTS = ["#4F5BEA", "#10B981", "#EF4444", "#8B5CF6", "#F59E0B", "#EDEDEF"];
export const COVERS = [
  { src: "/blob/7a8e310191519f54957ac5f25b177bbd.jpg", pos: "center 60%" },
  { src: "/blob/4c3ab044d482a0e3b14c803ef4918413.jpg", pos: "center 65%" },
];
/** Inside a server's admin panel (/s/<slug>/admin) every owner page works on that one server only. */
let scopedServer: string | null = null;
export const setServerScope = (id: string | null) => { scopedServer = id; };
export const listServers = () => api<{ servers: OwnedServer[] }>("/owner/servers").then((r) => (scopedServer ? r.servers.filter((s) => s.id === scopedServer) : r.servers));
export const siteAddress = (s: { slug: string }) => `${s.slug}.playmn.app`;
