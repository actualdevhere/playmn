import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { currentUser, useSession } from "./session";

// Notifications for the bell and the signed-in inbox.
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
  const userId = user?.id;
  const [real, setReal] = useState<Note[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  const load = useCallback(() => {
    if (!userId) return;
    api<{ notifications: { id: string; category: string; title: string; detail: string; link: string; at: number; unread: boolean }[] }>("/notifications")
      .then((r) => {
        if (currentUser()?.id !== userId) return;
        setReal(r.notifications.map((n) => ({
          id: n.id, cat: n.category, title: n.title, detail: n.detail, to: n.link, unread: n.unread, icon: ICON[n.category],
          time: ago(n.at), group: Date.now() - n.at < 86_400_000 ? "Today" : "Earlier",
        })));
        setStatus("ready");
      })
      .catch(() => { if (currentUser()?.id === userId) setStatus("error"); });
  }, [userId]);
  useEffect(() => {
    setReal([]);
    setStatus("loading");
    load();
    listeners.add(load);
    const t = setInterval(load, 30_000);
    return () => { listeners.delete(load); clearInterval(t); };
  }, [load]);

  if (user) {
    return {
      items: real,
      status,
      reload: load,
      markRead: (id: string) => { setReal((r) => r.map((n) => (n.id === id ? { ...n, unread: false } : n))); api("/notifications/read", { body: { ids: [id] } }).then(refreshAll).catch(() => {}); },
      markAll: async () => {
        await api("/notifications/read", { body: {} });
        if (currentUser()?.id !== userId) return;
        setReal((r) => r.map((n) => ({ ...n, unread: false })));
        refreshAll();
      },
      demo: false,
    };
  }
  return {
    // Logged out: nothing (the design's sample notifications stay on its own board).
    items: [] as Note[],
    status: "loading" as const,
    reload: load,
    markRead: () => {},
    markAll: async () => {},
    demo: true,
  };
}
