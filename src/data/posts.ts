// Network posts from the API (worker/index.ts).
export type Attach = "match" | "lfg" | "poll" | null;
export type ApiPost = { id: string; server: string; text: string; images: string[]; attach: Attach; at: number; author: string; mine: boolean; avatar?: string | null };
export type ApiReply = { id: string; text: string; at: number; author: string; mine: boolean; avatar?: string | null };

export function ago(at: number): string {
  const m = Math.max(0, Math.round((Date.now() - at) / 60000));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h` : `${Math.round(h / 24)}d`;
}
