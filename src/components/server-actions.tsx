import { useState, type CSSProperties, type ReactNode } from "react";

function useCopied() {
  const [copied, setCopied] = useState(false);
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
  };
  return [copied, copy] as const;
}

const copyIcon = (
  <svg aria-hidden="true" fill="#8E8E96" height="14" style={{color: "#8E8E96", flex: "none"}} viewBox="0 0 24 24" width="14"><path d="M9 3h9a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z" fillRule="evenodd" /><path d="M4 8v10a3 3 0 0 0 3 3h10" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.2" /></svg>
);

/** The design's IP chip, as a button that copies the address. */
export function CopyIp({ ip, style, icon = copyIcon }: { ip: string; style: CSSProperties; icon?: ReactNode }) {
  const [copied, copy] = useCopied();
  return (
    <button type="button" onClick={() => copy(ip)} aria-label={`Copy server address ${ip}`} title="Copy address"
      style={{ border: "0", cursor: "pointer", color: "#EDEDEF", ...style }}>
      {copied ? "Copied" : ip}{icon}
    </button>
  );
}

/** Join copies the address so players can paste it into Minecraft's server list. */
export function JoinButton({ ip }: { ip: string }) {
  const [copied, copy] = useCopied();
  return (
    <button type="button" onClick={() => copy(ip)} aria-label={`Join: copy ${ip}`}
      style={{height: "44px", padding: "0 18px", borderRadius: "10px", background: "#4F5BEA", color: "#FFF", fontSize: "14px", fontWeight: "600", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", border: "0", cursor: "pointer"}}>
      {copied ? "IP copied" : "Join"}
    </button>
  );
}
