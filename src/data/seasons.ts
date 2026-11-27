// Server seasons from the API (worker/index.ts: /api/seasons, /api/owner/seasons).
export type Season = {
  id: string; serverId: string; server: string; name: string; mode: string; startsAt: number | null; endsAt: number | null; openEnded: boolean;
  resets: string[]; rewards: string; onCalendar: boolean; status: "Draft" | "Coming soon" | "Live" | "Ended";
  slug?: string; logo?: string | null; accent?: string;
};

const day = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** "Sep 12 – no end date", "Start TBA", "Nov 1 – Jan 31" */
export function seasonDates(s: Season) {
  if (!s.startsAt) return "Start TBA";
  const end = s.endsAt ? day(s.endsAt) : s.openEnded ? "no end date" : "end TBA";
  return `${day(s.startsAt)} – ${end}`;
}

/** The two lines under a season's progress bar on /season. */
export function seasonProgress(s: Season) {
  const t = Date.now(), D = 864e5;
  if (!s.startsAt) return { pct: 0, left: "Coming soon · date not announced", right: s.endsAt ? `Ends ${day(s.endsAt)}` : "" };
  if (s.startsAt > t) return { pct: 0, left: `Starts ${day(s.startsAt)}`, right: `in ${Math.ceil((s.startsAt - t) / D)} days` };
  const dayN = Math.floor((t - s.startsAt) / D) + 1;
  if (!s.endsAt) return { pct: 60, left: `Started ${day(s.startsAt)} · Day ${dayN}`, right: s.openEnded ? "No end date" : "End not announced" };
  const pct = Math.min(100, Math.max(0, ((t - s.startsAt) / (s.endsAt - s.startsAt)) * 100));
  const left = Math.max(0, Math.ceil((s.endsAt - t) / D));
  return { pct, left: `${day(s.startsAt)} – ${day(s.endsAt)}`, right: left ? `${left} days left` : "Ends today" };
}
