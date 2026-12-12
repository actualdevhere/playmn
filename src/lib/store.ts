import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { useSession } from "./session";

// Per-account state (profile, settings, read markers…). Signed in, it's saved to the account
// through /api/kv; signed out, it stays in this browser. The browser copy is a cache, kept
// separately for each account so nothing leaks between people sharing a device.
const listeners = new Map<string, Set<() => void>>();
const storageKey = (owner: string, key: string) => `playmn:${owner}:${key}`;

function readLocal<T>(owner: string, key: string, init: T): T {
  try {
    const raw = localStorage.getItem(storageKey(owner, key));
    return raw === null ? init : (JSON.parse(raw) as T);
  } catch {
    return init;
  }
}
function writeLocal(owner: string, key: string, value: unknown) {
  try { localStorage.setItem(storageKey(owner, key), JSON.stringify(value)); } catch { /* storage unavailable */ }
  listeners.get(storageKey(owner, key))?.forEach((fn) => fn());
}

export function useStored<T>(key: string, init: T) {
  const { user, loaded } = useSession();
  const owner = user?.id ?? "anon";
  const [value, setValue] = useState<T>(() => readLocal(owner, key, init));

  // Follow other components using the same key, and switch when the account changes.
  useEffect(() => {
    const k = storageKey(owner, key);
    const sync = () => setValue(readLocal(owner, key, init));
    sync();
    const set = listeners.get(k) ?? new Set();
    set.add(sync);
    listeners.set(k, set);
    return () => { set.delete(sync); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, key]);

  // Signed in: the account's saved value wins over the cache.
  useEffect(() => {
    if (!loaded || !user) return;
    let live = true;
    api<{ value: T; found: boolean }>(`/kv/${encodeURIComponent(key)}`)
      .then((r) => { if (live && r.found) writeLocal(user.id, key, r.value); })
      .catch(() => {});
    return () => { live = false; };
  }, [loaded, user, key]);

  const update = useCallback((next: T | ((prev: T) => T)) => {
    const v = typeof next === "function" ? (next as (p: T) => T)(readLocal(owner, key, init)) : next;
    writeLocal(owner, key, v);
    setValue(v);
    if (owner !== "anon") {
      fetch(`/api/kv/${encodeURIComponent(key)}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(v) }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, key]);

  const save = async (next: T) => {
    if (!user) throw new Error("Sign in first.");
    await api(`/kv/${encodeURIComponent(key)}`, { method: "PUT", body: next });
    writeLocal(owner, key, next);
  };

  return [value, update, save] as const;
}
