// Small client for the Playmn API (worker/index.ts).
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: init.method ?? (init.body === undefined ? "GET" : "POST"),
    headers: init.body === undefined ? undefined : { "content-type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? "Something went wrong.");
  return data as T;
}

/** Batches reaction lookups made in the same tick into one request. */
type Reaction = { count: number; mine: boolean };
let pending: Map<string, ((r: Reaction) => void)[]> | null = null;
export function loadReaction(target: string): Promise<Reaction> {
  return new Promise((resolve) => {
    if (!pending) {
      pending = new Map();
      queueMicrotask(async () => {
        const batch = pending!;
        pending = null;
        const result = await api<Record<string, Reaction>>(`/reactions?targets=${encodeURIComponent([...batch.keys()].join(","))}`).catch(() => ({} as Record<string, Reaction>));
        batch.forEach((fns, t) => fns.forEach((fn) => fn(result[t] ?? { count: 0, mine: false })));
      });
    }
    pending.set(target, [...(pending.get(target) ?? []), resolve]);
  });
}
