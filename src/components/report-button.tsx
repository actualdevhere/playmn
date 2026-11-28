// "Report" on someone else's post or reply: pick a reason, it goes to the Playmn admin moderation queue.
import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";

const REASONS = ["Spam", "Scam", "Harassment", "Cheating or boosting", "Inappropriate", "Other"];
const plain = {border: "0", background: "transparent", color: "#8E8E96", fontSize: "13px", cursor: "pointer", fontFamily: "inherit", padding: "0"} as const;

export function ReportButton({ kind, id, style }: { kind: "post" | "reply" | "dm"; id: string; style?: React.CSSProperties }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  if (done) return <span role="status" style={{...plain, cursor: "default", ...style}}>{done}</span>;
  const send = (reason: string) => {
    setOpen(false);
    api("/reports", { body: { kind, id, reason } }).then(() => setDone("Reported")).catch((e: Error) => setDone(e.message));
  };
  return (
    <span ref={box} style={{position: "relative", display: "inline-flex"}}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} style={{...plain, ...style}}>Report</button>
      {open && (
        <span role="menu" style={{position: "absolute", ...(kind === "dm" ? {left: "0", bottom: "calc(100% + 6px)"} : {right: "0", top: "calc(100% + 6px)"}), zIndex: 50, width: "200px", padding: "6px", borderRadius: "12px", background: "#19191C", boxShadow: "0 12px 32px rgba(0,0,0,.5)", display: "flex", flexDirection: "column"}}>
          <span style={{padding: "6px 10px", fontSize: "12px", color: "#8E8E96"}}>Why are you reporting this?</span>
          {REASONS.map((r) => <button key={r} role="menuitem" type="button" onClick={() => send(r)} style={{...plain, color: "#EDEDEF", fontSize: "14px", textAlign: "left", padding: "8px 10px", borderRadius: "8px"}}>{r}</button>)}
        </span>
      )}
    </span>
  );
}
