// Direct messages sample data. Steve4's thread is the design's; the others are short
// sample threads ending in the preview text the design shows.
export type Msg = { from: "me" | "them"; text: string } | { from: "match"; title: string; detail: string };
export type Convo = {
  id: string; name: string; tier?: string; status: string; unread: number; request?: boolean;
  /** List preview as the design shows it. */
  preview: string;
  messages: Msg[];
};

export const CONVOS: Convo[] = [
  { id: "steve4", name: "Steve4", preview: "gg that last round", tier: "LT2", status: "Online · Cubiq", unread: 2, messages: [
    { from: "them", text: "gg that was close" },
    { from: "me", text: "3–2 wow. rematch tomorrow?" },
    { from: "them", text: "yes. also want to play Survival on Cubiq? I have a base near spawn" },
    { from: "match", title: "Ranked · Sword", detail: "Steve 3 – 2 Steve4 · +9" },
    { from: "me", text: "sure, joining now" },
  ] },
  { id: "bat", name: "Bat", preview: "Bedwars tonight?", tier: "HT3", status: "Online · Mongol Bedwars", unread: 0, messages: [
    { from: "me", text: "need a duo partner later" },
    { from: "them", text: "Bedwars tonight?" },
  ] },
  { id: "cubiq-staff", name: "Cubiq staff", preview: "Your appeal was accepted", status: "Staff · Cubiq", unread: 1, messages: [
    { from: "me", text: "Hi, I'd like to appeal my mute from yesterday." },
    { from: "them", text: "Your appeal was accepted" },
  ] },
  { id: "tulga", name: "Tulga", preview: "ok see you", status: "Offline", unread: 0, messages: [
    { from: "me", text: "spawn at 8?" },
    { from: "them", text: "ok see you" },
  ] },
  { id: "saraa", name: "Saraa", preview: "sent a clip", tier: "HT4", status: "Online · Khaan PvP", unread: 0, request: true, messages: [
    { from: "them", text: "sent a clip" },
  ] },
];

/** Your newest sent message replaces the design's preview text. */
export const preview = (c: Convo, sent: string[] = []) => (sent.length ? sent[sent.length - 1] : c.preview);
