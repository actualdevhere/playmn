import { useCallback, useEffect, useState } from "react";

// Local stand-in for the backend: state saved in this browser, shared across pages.
const PREFIX = "playmn:";
const listeners = new Map<string, Set<() => void>>();

function read<T>(key: string, init: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? init : (JSON.parse(raw) as T);
  } catch {
    return init;
  }
}

export function useStored<T>(key: string, init: T) {
  const [value, setValue] = useState<T>(() => read(key, init));
  useEffect(() => {
    const sync = () => setValue(read(key, init));
    const set = listeners.get(key) ?? new Set();
    set.add(sync);
    listeners.set(key, set);
    return () => { set.delete(sync); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const update = useCallback((next: T | ((prev: T) => T)) => {
    const v = typeof next === "function" ? (next as (p: T) => T)(read(key, init)) : next;
    try { localStorage.setItem(PREFIX + key, JSON.stringify(v)); } catch { /* storage unavailable */ }
    listeners.get(key)?.forEach((fn) => fn());
    setValue(v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return [value, update] as const;
}
