import { useCallback, useEffect, useState } from "react";
import { NOTIFS } from "../data/notifications";
import { api } from "./api";
import { useSession } from "./session";
import { useStored } from "./store";

// Notifications for the bell and the Notifications page: real ones when signed in,
// the design's samples (read state in the browser) for visitors.
export type Note = { id: string; cat: string; title: string; detail: string; time: string; group: "Today" | "Earlier"; unread: boolean; to: string; icon?: string };

const ICON: Record<string, string> = {
  Forum: "/blob/b10fc9c45160663da0fe5cef7fd93fa4.png",
  Servers: "/blob/ceda10c5ff43e92720098d902ed85450.png",
  Ranked: "/blob/b884de1daa24b6f9aeb4d49e06934ade.png",
  Achievements: "/blob/6f3871242fbb5f4377a05476a767c4b9.png",
};

function ago(at: number) {
  const m = Math.round((Date.now() - at) / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h`;
  return new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const listeners = new Set<() => void>();
/** Ask every notifications view to reload (e.g. after marking read elsewhere). */
const refreshAll = () => listeners.forEach((fn) => fn());

export function useNotifications() {
  const { user } = useSession();
  const [read, setRead] = useStored<string[]>("notifs:read", []);
  const [real, setReal] = useState<Note[]>([]);

  const load = useCallback(() => {
    if (!user) return;
    api<{ notifications: { id: string; category: string; title: string; detail: string; link: string; at: number; unread: boolean }[] }>("/notifications")
      .then((r) => setReal(r.notifications.map((n) => ({
        id: n.id, cat: n.category, title: n.title, detail: n.detail, to: n.link, unread: n.unread, icon: ICON[n.category],
        time: ago(n.at), group: Date.now() - n.at < 86_400_000 ? "Today" : "Earlier",
      }))))
      .catch(() => {});
  }, [user]);
  useEffect(() => {
    load();
    listeners.add(load);
    const t = setInterval(load, 30_000);
    return () => { listeners.delete(load); clearInterval(t); };
  }, [load]);

  if (user) {
    return {
      items: real,
      markRead: (id: string) => { setReal((r) => r.map((n) => (n.id === id ? { ...n, unread: false } : n))); api("/notifications/read", { body: { ids: [id] } }).then(refreshAll).catch(() => {}); },
      markAll: () => { setReal((r) => r.map((n) => ({ ...n, unread: false }))); api("/notifications/read", { body: {} }).then(refreshAll).catch(() => {}); },
      demo: false,
    };
  }
  return {
    items: NOTIFS.map((n): Note => ({ id: n.id, cat: n.cat, title: n.title, detail: n.detail, time: n.time, group: n.group, unread: n.unread && !read.includes(n.id), to: n.to, icon: n.icon })),
    markRead: (id: string) => { if (!read.includes(id)) setRead([...read, id]); },
    markAll: () => setRead(NOTIFS.map((n) => n.id)),
    demo: true,
  };
}
