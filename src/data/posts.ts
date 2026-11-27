// Posts written in this browser (stand-in for the forum backend).
export type Attach = "match" | "lfg" | "poll" | null;
export type MyPost = { id: string; text: string; server: string; images: string[]; attach: Attach; at: number };

export function ago(at: number): string {
  const m = Math.max(0, Math.round((Date.now() - at) / 60000));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h` : `${Math.round(h / 24)}d`;
}
