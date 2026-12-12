// Server list entries: real connected servers (from the API) and the design's example servers.
export type Server = {
  name: string;
  logo?: string;
  cover: string;
  coverPos: string;
  tags: string[];
  version: string;
  /** Players online right now. */
  online: number;
  /** Players all time; unknown for real servers until the plugin reports it. */
  players: number | null;
  ip: string;
  verified?: boolean;
  /** Owner shares safety data with Playmn (3 of 4 options on). */
  safe?: boolean;
  /** Real servers: whether the plugin checked in recently. Examples are always shown as online. */
  live?: boolean;
  /** One of the design's sample servers, not a real one. */
  example?: boolean;
  accent?: string;
  /** Real servers: address of their page, /server/<slug>. */
  slug?: string;
};

const night = "/blob/7a8e310191519f54957ac5f25b177bbd.jpg";
const day = "/blob/4c3ab044d482a0e3b14c803ef4918413.jpg";

// In the design's ranking order.
const DESIGN: Server[] = [
  { name: "Cubiq", logo: "/blob/1e0fdea943a96f6d38a96275ae9d67fd.png", cover: night, coverPos: "center 60%", tags: ["Survival", "Faction", "Economy"], version: "1.21+", online: 214, players: 12480, ip: "play.cubiq.net", verified: true },
  { name: "Khaan PvP", cover: night, coverPos: "80% 40%", tags: ["PvP", "Ranked", "Events"], version: "1.21+", online: 121, players: 6210, ip: "play.khaanpvp.mn", verified: true },
  { name: "Mongol Bedwars", cover: day, coverPos: "30% 40%", tags: ["Bedwars", "Minigames"], version: "1.8–1.21", online: 148, players: 9804, ip: "play.mongolbedwars.mn" },
  { name: "Steppe Craft", cover: day, coverPos: "70% 50%", tags: ["Survival", "Economy"], version: "1.21+", online: 96, players: 3120, ip: "play.steppecraft.mn" },
  { name: "Altai SMP", cover: day, coverPos: "60% 30%", tags: ["SMP", "Vanilla"], version: "1.21+", online: 58, players: 1940, ip: "play.altaismp.mn" },
  { name: "Gobi Skyblock", cover: night, coverPos: "20% 70%", tags: ["Skyblock"], version: "1.20+", online: 37, players: 2310, ip: "play.gobiskyblock.mn" },
];

export const exampleServers: Server[] = DESIGN.map((s) => ({ ...s, example: true, live: true }));

export type ApiServer = { id: string; name: string; slug: string; accent: string; logo: string | null; gameAddress: string | null; version: string | null; online: boolean; playersOnline: number; tags: string[]; description: string; createdAt: number; verified?: boolean; safe?: boolean; owner?: string; leaderboards?: Record<string, { name: string; value: number }[]>; staff?: { name: string; role: string; avatar: string | null }[] };

/** Connected servers from the API, shaped like list entries. */
export async function loadRealServers(): Promise<Server[]> {
  const r = await fetch("/api/servers");
  if (!r.ok) throw new Error("Couldn’t load servers.");
  const { servers } = (await r.json()) as { servers: ApiServer[] };
  return servers.map((s, i) => ({
    name: s.name, logo: s.logo ?? undefined, accent: s.accent,
    cover: i % 2 ? day : night, coverPos: i % 2 ? "60% 40%" : "center 60%",
    slug: s.slug, tags: s.tags ?? [], version: s.version?.match(/\d+\.\d+(\.\d+)?/)?.[0] ?? "Java",
    online: s.playersOnline, players: null, live: s.online, verified: !!s.verified, safe: !!s.safe,
    ip: s.gameAddress ?? `${s.slug}.playmn.app`,
  }));
}
