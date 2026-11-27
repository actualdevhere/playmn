import { TIER_COLOR, tierNumber } from "../data/ranked";

/** The design's tier pill (HT1 … LT5), coloured by tier. */
export function TierBadge({ tier }: { tier: string }) {
  const c = TIER_COLOR[tierNumber(tier) - 1] ?? "#8E8E96";
  return <span style={{height: "22px", padding: "0 8px", borderRadius: "6px", background: `${c}26`, color: c, fontSize: "11px", fontWeight: "800", fontFamily: "'JetBrains Mono', ui-monospace, monospace", display: "inline-flex", alignItems: "center"}}>{tier}</span>;
}
