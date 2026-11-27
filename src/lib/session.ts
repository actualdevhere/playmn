import { useEffect, useState } from "react";
import { api } from "./api";

// The signed-in Playmn account, read from the API and shared by every component.
export type User = { id: string; name: string; discord?: string | null; hasPassword?: boolean; avatar?: string | null; banner?: string | null; isAdmin?: boolean };
type State = { user: User | null; loaded: boolean };

let state: State = { user: null, loaded: false };
const listeners = new Set<(s: State) => void>();
let loading: Promise<void> | null = null;

function set(next: State) {
  state = next;
  listeners.forEach((fn) => fn(state));
}

export function refreshSession() {
  loading = api<{ user: User | null }>("/me")
    .then((r) => set({ user: r.user, loaded: true }))
    .catch(() => set({ user: null, loaded: true }));
  return loading;
}

export function setSessionUser(user: User | null) {
  set({ user, loaded: true });
}

/** Current session; loads it on first use. */
export function useSession() {
  const [s, setS] = useState(state);
  useEffect(() => {
    listeners.add(setS);
    if (!state.loaded && !loading) refreshSession();
    setS(state);
    return () => { listeners.delete(setS); };
  }, []);
  return s;
}

export async function logIn(name: string, password: string) {
  const r = await api<{ user: User }>("/auth/login", { body: { name, password } });
  setSessionUser(r.user);
  await refreshSession(); // full profile: Discord name, avatar, banner
  return r.user;
}
export async function register(name: string, password: string) {
  const r = await api<{ user: User }>("/auth/register", { body: { name, password } });
  setSessionUser(r.user);
  await refreshSession();
  return r.user;
}
export async function logOut(everywhere = false) {
  await api(everywhere ? "/auth/logout-all" : "/auth/logout", { body: {} }).catch(() => {});
  setSessionUser(null);
}
/** The login page, returning to `next` (default: the current page) after signing in. */
export function loginPath(next = location.pathname + location.search) {
  return `/logins?next=${encodeURIComponent(next)}`;
}

/** Sends the browser to Discord to sign in (or to link Discord when already signed in). */
export function discordSignIn(next = "/network") {
  window.location.href = `/api/auth/discord?next=${encodeURIComponent(next)}`;
}

export function currentUser() {
  return state.user;
}
