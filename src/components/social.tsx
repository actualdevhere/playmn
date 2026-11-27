import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { api, loadReaction } from "../lib/api";
import { loginPath, useSession } from "../lib/session";
import { useStored } from "../lib/store";

const ring = "inset 0 0 0 1px #4F5BEA";

/**
 * A reaction chip (diamond, emerald, star…), shared by everyone through the API.
 * `base` is the design's sample count; real reactions are added to it. The design shows some
 * chips as already yours (`mineAtStart`); that sample reaction isn't anyone's, so it's left out.
 */
export function Reaction({ id, base, mineAtStart = false, icon, label, style, inline = false }: {
  id: string; base: number; mineAtStart?: boolean; icon: ReactNode; label: string; style: CSSProperties;
  /** Small text-style reaction (as on replies): highlights by colour instead of a ring. */
  inline?: boolean;
}) {
  const navigate = useNavigate();
  const { user } = useSession();
  const [state, setState] = useState<{ count: number; mine: boolean }>({ count: 0, mine: false });
  useEffect(() => {
    let live = true;
    loadReaction(id).then((r) => { if (live) setState(r); });
    return () => { live = false; };
  }, [id, user]);
  const toggle = () => {
    if (!user) { navigate(loginPath()); return; }
    setState((s) => ({ count: s.count + (s.mine ? -1 : 1), mine: !s.mine }));
    api<{ count: number; mine: boolean }>("/reactions", { body: { target: id } }).then(setState).catch(() => {});
  };
  const mine = state.mine;
  const count = base - (mineAtStart ? 1 : 0) + state.count;
  const { boxShadow: _ignored, color, ...rest } = style;
  return (
    <button type="button" aria-pressed={mine} aria-label={`${label}, ${count}`} onClick={toggle}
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
