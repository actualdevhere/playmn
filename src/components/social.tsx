import { useState, type CSSProperties, type ReactNode } from "react";
import { useStored } from "../lib/store";

const ring = "inset 0 0 0 1px #4F5BEA";

/** A reaction chip (diamond, emerald, star…). `mineAtStart` matches the design's highlighted chip. */
export function Reaction({ id, base, mineAtStart = false, icon, label, style, inline = false }: {
  id: string; base: number; mineAtStart?: boolean; icon: ReactNode; label: string; style: CSSProperties;
  /** Small text-style reaction (as on replies): highlights by colour instead of a ring. */
  inline?: boolean;
}) {
  const [mine, setMine] = useStored(`reaction:${id}`, mineAtStart);
  const count = base - (mineAtStart ? 1 : 0) + (mine ? 1 : 0);
  const { boxShadow: _ignored, color, ...rest } = style;
  return (
    <button type="button" aria-pressed={mine} aria-label={`${label}, ${count}`} onClick={() => setMine(!mine)}
      style={{ background: "transparent", padding: "0", fontSize: "inherit", ...rest, color: mine && inline ? "#4F5BEA" : color ?? "inherit", boxShadow: mine && !inline ? ring : undefined, border: "0", cursor: "pointer", fontFamily: "inherit" }}>
      {icon}{count.toLocaleString("en-US")}
    </button>
  );
}

/** Join / leave a looking-for-group post. */
export function LfgJoin({ id, style }: { id: string; style: CSSProperties }) {
  const [joined, setJoined] = useStored(`lfg:${id}`, false);
  return (
    <button type="button" aria-pressed={joined} onClick={() => setJoined(!joined)}
      style={{ ...style, border: "0", cursor: "pointer", fontFamily: "inherit", ...(joined ? { background: "#19191C", color: "#EDEDEF" } : {}) }}>
      {joined ? "Joined" : "Join"}
    </button>
  );
}

/** "Share" copies a link to the post. */
export function ShareButton({ path, style, icon }: { path: string; style: CSSProperties; icon: ReactNode }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" onClick={() => {
      navigator.clipboard?.writeText(location.origin + path).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {});
    }} style={{ ...style, border: "0", background: "transparent", padding: "0", cursor: "pointer", fontFamily: "inherit" }}>
      {icon}{copied ? "Link copied" : "Share"}
    </button>
  );
}
