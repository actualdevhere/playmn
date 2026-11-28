// Server events from the API (worker/index.ts: /api/events, /api/owner/events). Options match the API.
export const EVENT = {
  mode: ["Sword", "Axe", "Crystal", "UHC", "Pot", "Mace"],
  format: ["Single elimination", "Double elimination", "Round robin"],
  players: [8, 16, 32, 64, 128],
  match: ["Best of 1", "Best of 3", "Best of 5"],
  team: ["1v1", "2v2", "3v3", "4v4"],
  tier: ["", "LT5 or higher", "LT4 or higher", "LT3 or higher", "LT2 or higher", "HT1 only"],
};

export type PlaymnEvent = {
  id: string; serverId: string; server: string; name: string; mode: string; format: string; players: number; match: string; teamSize: string;
  signupsClose: number | null; startsAt: number; minTier: string; onNetwork: boolean; prizes: string[]; status: "Draft" | "Upcoming" | "Live" | "Ended";
  registered?: number; mine?: boolean; slug?: string; logo?: string | null; winner?: string | null; rounds?: number;
};

/** "Dec 8 · 20:00" */
export function eventWhen(t: number) {
  const d = new Date(t);
  return `${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })} · ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}
