// Forum posts from the API (worker/index.ts: listPosts / postRows).
export type Attach = "match" | "lfg" | "poll" | null;
export type ApiPost = {
  id: string; text: string; images: string[]; attach: Attach; at: number; author: string; mine: boolean; avatar?: string | null;
  server: { name: string; slug: string; logo: string | null; accent: string } | null;
  category: string; pinned: boolean; locked: boolean; poll: string[] | null; replies: number; reactions: number; canModerate: boolean;
};
export type ApiReply = { id: string; text: string; at: number; author: string; mine: boolean; avatar?: string | null };

export const CATEGORY_LABEL: Record<string, string> = {
  general: "General", announcements: "Announcements", builds: "Builds", help: "Help", suggestions: "Suggestions", lfg: "LFG", appeals: "Appeals",
};

export function ago(at: number): string {
  const m = Math.max(0, Math.round((Date.now() - at) / 60000));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h` : `${Math.round(h / 24)}d`;
}
