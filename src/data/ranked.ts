import { useEffect, useState } from "react";
import { api } from "../lib/api";

// Ranked sample data. Sword matches the design exactly; the other modes are sample
// ladders in the same shape until the ranked backend exists.

export const MODES = [
  { id: "Overall", icon: "/blob/6f3871242fbb5f4377a05476a767c4b9.png" },
  { id: "Sword", icon: "/blob/b884de1daa24b6f9aeb4d49e06934ade.png" },
  { id: "Axe", icon: "/blob/9ce44c83b7fd3c070be880f8eabc7800.png" },
  { id: "Crystal", icon: "/blob/6498492552fe2f384a538370d6cdc894.png" },
  { id: "UHC", icon: "/blob/14813b7fe530e52011c23f8691fa6ab6.png" },
  { id: "Pot", icon: "/blob/a9f31e10eb38865586174b01bb4f64d3.png" },
  { id: "SMP", icon: "/blob/1bad8c8ff0952b934f4d1310c0375b89.png" },
  { id: "Mace", icon: "/blob/91ce01954a2eb4ef3ee2c2dd1863faf0.png" },
] as const;
export type Mode = (typeof MODES)[number]["id"];

/** Tier colour by tier number 1–5, as in the design. */
export const TIER_COLOR = ["#F59E0B", "#A1A1AA", "#D97706", "#4F5BEA", "#8E8E96"];
export const TIER_MIN = ["1850+", "1550+", "1300+", "1100+", "<1100"];

/** Rating → tier label (HT1 … LT5), from the design's "Tier by rating" table. */
export function tierFor(rating: number): string {
  const steps: [number, string][] = [[2000, "HT1"], [1850, "LT1"], [1700, "HT2"], [1550, "LT2"], [1400, "HT3"], [1300, "LT3"], [1200, "HT4"], [1100, "LT4"], [1000, "HT5"]];
  return steps.find(([min]) => rating >= min)?.[1] ?? "LT5";
}
export const tierNumber = (label: string) => Number(label.slice(-1));

export type LadderEntry = { name: string; rating: number; tier: string };

// Sword, exactly as the design shows it (tiers as labelled there).
const SWORD: LadderEntry[] = [
  ["Steve", 2104, "HT1"], ["Steve4", 1912, "LT1"], ["Steve7", 1760, "HT2"], ["Steve2", 1731, "HT2"], ["Steve9", 1640, "LT2"],
  ["Steve3", 1452, "HT3"], ["Steve5", 1421, "HT3"], ["Steve8", 1366, "LT3"], ["Steve6", 1318, "LT3"],
  ["Steve10", 1244, "HT4"], ["Steve11", 1150, "LT4"], ["Steve12", 1120, "LT4"],
  ["Steve13", 1042, "HT5"], ["Steve14", 940, "LT5"], ["Steve15", 902, "LT5"], ["Steve16", 860, "LT5"],
].map(([name, rating, tier]) => ({ name: name as string, rating: rating as number, tier: tier as string }));

// Deterministic sample ladder for the other modes.
function sampleLadder(seed: number): LadderEntry[] {
  let x = seed;
  const rand = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
  const names = SWORD.map((e) => e.name).sort(() => rand() - 0.5);
  return names
    .map((name, i) => ({ name, rating: Math.round(2150 - i * 82 - rand() * 60) }))
    .map((e) => ({ ...e, tier: tierFor(e.rating) }));
}

export function ladder(mode: Mode): LadderEntry[] {
  if (mode === "Sword") return SWORD;
  return sampleLadder(MODES.findIndex((m) => m.id === mode) * 7919 + 17);
}

/** The signed-in player's standing per mode. Sword matches the design; elsewhere it's read from the ladder. */
export function myStanding(mode: Mode) {
  if (mode === "Sword") return { place: 48, rating: 1642, tier: "LT2", form: "10 wins in last 14 matches" };
  const entries = ladder(mode);
  const i = entries.findIndex((e) => e.name === "Steve");
  const e = entries[i];
  return { place: i + 1, rating: e.rating, tier: e.tier, form: `${6 + (i % 5)} wins in last 14 matches` };
}

/** Group a ladder into the five tier columns. */
export function byTier(entries: LadderEntry[]) {
  return [1, 2, 3, 4, 5].map((t) => entries.filter((e) => tierNumber(e.tier) === t));
}

/** Rating threshold for each tier label, low to high. */
const THRESHOLDS: [string, number][] = [["LT5", 0], ["HT5", 1000], ["LT4", 1100], ["HT4", 1200], ["LT3", 1300], ["HT3", 1400], ["LT2", 1550], ["HT2", 1700], ["LT1", 1850], ["HT1", 2000]];

export type ModeStats = {
  rating: number; tier: string; delta: number; peak: number; peakTier: string;
  series: number[]; band: { lo: [string, number]; hi: [string, number] | null };
};

/** Rating card and chart data. Sword's series reproduces the design's chart exactly. */
export function modeStats(mode: Mode): ModeStats {
  const me = myStanding(mode);
  let series: number[];
  if (mode === "Sword") {
    series = [1480, 1512, 1498, 1530, 1561, 1544, 1589, 1602, 1585, 1620, 1648, 1631, 1642];
  } else {
    let x = MODES.findIndex((m) => m.id === mode) * 31 + 7;
    const rand = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
    series = [me.rating];
    for (let i = 0; i < 12; i++) series.unshift(series[0] - Math.round(rand() * 50 - 15));
  }
  const rating = series[series.length - 1];
  const idx = THRESHOLDS.findIndex(([t]) => t === me.tier);
  const peak = Math.max(...series);
  return {
    rating, tier: me.tier, delta: rating - series[series.length - 2], peak, peakTier: tierFor(peak), series,
    band: { lo: THRESHOLDS[idx], hi: THRESHOLDS[idx + 1] ?? null },
  };
}

// ---------- Real ranked data (worker: GET /api/ranked/:mode) ----------

export type RankedHost = { name: string; slug: string; address: string; online: boolean; players: number };
export type RecentMatch = { opponent: string; won: boolean; score: string; delta: number; theirTier: string };
type RealMe = { recent: RecentMatch[]; place: number; rating: number; peak: number; tier: string; peakTier: string; wins: number; losses: number; series: number[]; form: string };
type RealRanked = { total: number; ladder: (LadderEntry & { wins: number; losses: number })[]; me: RealMe | null; hosts: RankedHost[] };

function statsFrom(me: RealMe): ModeStats {
  // Pad to the chart's 13 points so a new player's line still spans the chart.
  const series = [...me.series];
  while (series.length < 13) series.unshift(series[0] ?? me.rating);
  const idx = THRESHOLDS.findIndex(([t]) => t === me.tier);
  return { rating: me.rating, tier: me.tier, delta: me.series.length > 1 ? me.rating - me.series[me.series.length - 2] : 0, peak: me.peak, peakTier: me.peakTier, series,
    band: { lo: THRESHOLDS[idx], hi: THRESHOLDS[idx + 1] ?? null } };
}

/**
 * Ladder, your standing and your rating card for a mode.
 */
export function useRanked(mode: Mode, userId?: string) {
  const [d, setD] = useState<RealRanked | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setD(null);
    setError(false);
    api<RealRanked>(`/ranked/${mode}`).then((r) => live && setD(r)).catch(() => {
      if (live) setError(true);
    });
    return () => { live = false; };
  }, [mode, userId, attempt]);
  // Real data only: an empty ladder until someone plays ranked in this mode.
  return {
    real: true,
    loaded: !!d,
    error,
    retry: () => setAttempt(value => value + 1),
    entries: d?.ladder ?? [],
    me: d?.me ? { place: d.me.place, rating: d.me.rating, tier: d.me.tier, form: d.me.form } : null,
    stats: d?.me && d.me.series.length ? statsFrom(d.me) : null,
    hosts: d?.hosts ?? [],
    recent: d?.me?.recent ?? [],
  };
}
