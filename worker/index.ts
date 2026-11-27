// Playmn API on Cloudflare Workers + D1. Serves /api/*; everything else is the static site.

interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

type User = { id: string; name: string };

const SESSION_DAYS = 30;
const NAME = /^[A-Za-z0-9_]{3,16}$/;
const enc = new TextEncoder();

// ---------- helpers ----------

const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", ...headers } });
const fail = (status: number, error: string) => json({ error }, status);
const now = () => Date.now();
const id = () => crypto.randomUUID();
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

async function hashPassword(password: string, saltHex?: string) {
  const salt = saltHex ? Uint8Array.from(saltHex.match(/../g)!.map((h) => parseInt(h, 16))) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100_000 }, key, 256);
  return { hash: hex(bits), salt: hex(salt) };
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function cookie(req: Request, name: string) {
  const m = (req.headers.get("cookie") ?? "").match(new RegExp(`(?:^|; )${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

function sessionCookie(token: string, maxAge: number, req: Request) {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return `pm_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

async function currentUser(req: Request, env: Env): Promise<User | null> {
  const token = cookie(req, "pm_session");
  if (!token) return null;
  return env.DB.prepare(
    "SELECT u.id, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?",
  ).bind(token, now()).first<User>();
}

async function startSession(env: Env, req: Request, user: User) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.prepare("INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .bind(token, user.id, now(), now() + SESSION_DAYS * 86400_000).run();
  return json({ user }, 200, { "set-cookie": sessionCookie(token, SESSION_DAYS * 86400, req) });
}

async function body<T>(req: Request): Promise<T | null> {
  try { return (await req.json()) as T; } catch { return null; }
}

// ---------- routes ----------

async function api(req: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.replace(/^\/api/, "");
  const method = req.method;

  // Auth
  if (path === "/auth/register" && method === "POST") {
    const b = await body<{ name?: string; password?: string }>(req);
    if (!b?.name || !NAME.test(b.name)) return fail(400, "Minecraft names are 3–16 letters, numbers or _.");
    if (!b.password || b.password.length < 8) return fail(400, "Use at least 8 characters for your password.");
    const exists = await env.DB.prepare("SELECT 1 FROM users WHERE name = ?").bind(b.name).first();
    if (exists) return fail(409, "That name already has a Playmn account.");
    const { hash, salt } = await hashPassword(b.password);
    const user = { id: id(), name: b.name };
    await env.DB.prepare("INSERT INTO users (id, name, pw_hash, pw_salt, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(user.id, user.name, hash, salt, now()).run();
    return startSession(env, req, user);
  }
  if (path === "/auth/login" && method === "POST") {
    const b = await body<{ name?: string; password?: string }>(req);
    const row = b?.name ? await env.DB.prepare("SELECT id, name, pw_hash, pw_salt FROM users WHERE name = ?").bind(b.name)
      .first<{ id: string; name: string; pw_hash: string; pw_salt: string }>() : null;
    const check = await hashPassword(b?.password ?? "", row?.pw_salt ?? "00".repeat(16));
    if (!row || !timingSafeEqual(check.hash, row.pw_hash)) return fail(401, "Wrong name or password.");
    return startSession(env, req, { id: row.id, name: row.name });
  }
  if (path === "/auth/logout" && method === "POST") {
    const token = cookie(req, "pm_session");
    if (token) await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
    return json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0, req) });
  }
  if (path === "/auth/logout-all" && method === "POST") {
    const user = await currentUser(req, env);
    if (user) await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id).run();
    return json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0, req) });
  }
  if (path === "/auth/password" && method === "POST") {
    const user = await currentUser(req, env);
    if (!user) return fail(401, "Sign in first.");
    const b = await body<{ password?: string }>(req);
    if (!b?.password || b.password.length < 8) return fail(400, "Use at least 8 characters.");
    const { hash, salt } = await hashPassword(b.password);
    await env.DB.prepare("UPDATE users SET pw_hash = ?, pw_salt = ? WHERE id = ?").bind(hash, salt, user.id).run();
    return json({ ok: true });
  }
  if (path === "/me" && method === "GET") {
    return json({ user: await currentUser(req, env) });
  }

  // Everything below can be read signed out; writes need an account.
  const user = await currentUser(req, env);
  const needUser = () => (user ? null : fail(401, "Sign in first."));

  // Per-account key/value state
  const kv = path.match(/^\/kv\/([\w:.-]{1,80})$/);
  if (kv) {
    if (!user) return fail(401, "Sign in first.");
    if (method === "GET") {
      const row = await env.DB.prepare("SELECT value FROM user_kv WHERE user_id = ? AND key = ?").bind(user.id, kv[1]).first<{ value: string }>();
      return json({ value: row ? JSON.parse(row.value) : null, found: !!row });
    }
    if (method === "PUT") {
      const text = await req.text();
      if (text.length > 1_500_000) return fail(413, "Too large.");
      try { JSON.parse(text); } catch { return fail(400, "Expected JSON."); }
      await env.DB.prepare("INSERT INTO user_kv (user_id, key, value, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
        .bind(user.id, kv[1], text, now()).run();
      return json({ ok: true });
    }
  }

  // Posts
  if (path === "/posts" && method === "GET") {
    const { results } = await env.DB.prepare(
      "SELECT p.id, p.server, p.text, p.images, p.attach, p.created_at AS at, u.name AS author, p.user_id = ? AS mine FROM posts p JOIN users u ON u.id = p.user_id ORDER BY p.created_at DESC LIMIT 50",
    ).bind(user?.id ?? "").all<{ images: string; mine: number }>();
    return json({ posts: results.map((p) => ({ ...p, images: JSON.parse(p.images), mine: !!p.mine })) });
  }
  if (path === "/posts" && method === "POST") {
    const denied = needUser(); if (denied) return denied;
    const b = await body<{ server?: string; text?: string; images?: string[]; attach?: string | null }>(req);
    const text = (b?.text ?? "").trim().slice(0, 2000);
    const images = Array.isArray(b?.images) ? b!.images.filter((s) => typeof s === "string" && s.startsWith("/")).slice(0, 4) : [];
    const attach = ["match", "lfg", "poll"].includes(b?.attach ?? "") ? b!.attach : null;
    if (!text && !images.length && !attach) return fail(400, "Write something first.");
    const post = { id: id(), server: (b?.server ?? "Cubiq").slice(0, 40), text, images, attach, at: now(), author: user!.name, mine: true };
    await env.DB.prepare("INSERT INTO posts (id, user_id, server, text, images, attach, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(post.id, user!.id, post.server, text, JSON.stringify(images), attach, post.at).run();
    return json({ post }, 201);
  }
  const postId = path.match(/^\/posts\/([\w-]+)$/);
  if (postId && method === "DELETE") {
    const denied = needUser(); if (denied) return denied;
    await env.DB.prepare("DELETE FROM posts WHERE id = ? AND user_id = ?").bind(postId[1], user!.id).run();
    return json({ ok: true });
  }

  // Replies
  if (path === "/replies" && method === "GET") {
    const key = url.searchParams.get("post") ?? "";
    const { results } = await env.DB.prepare(
      "SELECT r.id, r.text, r.created_at AS at, u.name AS author, r.user_id = ? AS mine FROM replies r JOIN users u ON u.id = r.user_id WHERE r.post_key = ? ORDER BY r.created_at",
    ).bind(user?.id ?? "", key).all<{ mine: number }>();
    return json({ replies: results.map((r) => ({ ...r, mine: !!r.mine })) });
  }
  if (path === "/replies" && method === "POST") {
    const denied = needUser(); if (denied) return denied;
    const b = await body<{ post?: string; text?: string }>(req);
    const text = (b?.text ?? "").trim().slice(0, 2000);
    if (!b?.post || !text) return fail(400, "Write a reply first.");
    const reply = { id: id(), text, at: now(), author: user!.name, mine: true };
    await env.DB.prepare("INSERT INTO replies (id, post_key, user_id, text, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(reply.id, b.post.slice(0, 80), user!.id, text, reply.at).run();
    return json({ reply }, 201);
  }
  const replyId = path.match(/^\/replies\/([\w-]+)$/);
  if (replyId && method === "DELETE") {
    const denied = needUser(); if (denied) return denied;
    await env.DB.prepare("DELETE FROM replies WHERE id = ? AND user_id = ?").bind(replyId[1], user!.id).run();
    return json({ ok: true });
  }

  // Reactions: GET ?targets=a,b,c → { a: { count, mine } }; POST { target } toggles
  if (path === "/reactions" && method === "GET") {
    const targets = (url.searchParams.get("targets") ?? "").split(",").filter(Boolean).slice(0, 100);
    if (!targets.length) return json({});
    const marks = targets.map(() => "?").join(",");
    const { results } = await env.DB.prepare(
      `SELECT target, COUNT(*) AS count, SUM(user_id = ?) AS mine FROM reactions WHERE target IN (${marks}) GROUP BY target`,
    ).bind(user?.id ?? "", ...targets).all<{ target: string; count: number; mine: number }>();
    return json(Object.fromEntries(results.map((r) => [r.target, { count: r.count, mine: r.mine > 0 }])));
  }
  if (path === "/reactions" && method === "POST") {
    const denied = needUser(); if (denied) return denied;
    const b = await body<{ target?: string }>(req);
    if (!b?.target) return fail(400, "Missing target.");
    const del = await env.DB.prepare("DELETE FROM reactions WHERE target = ? AND user_id = ?").bind(b.target, user!.id).run();
    if (!del.meta.changes) await env.DB.prepare("INSERT INTO reactions (target, user_id, created_at) VALUES (?, ?, ?)").bind(b.target.slice(0, 120), user!.id, now()).run();
    const r = await env.DB.prepare("SELECT COUNT(*) AS count FROM reactions WHERE target = ?").bind(b.target).first<{ count: number }>();
    return json({ count: r?.count ?? 0, mine: !del.meta.changes });
  }

  // Polls: GET → { counts: {option: n}, mine }; POST { option }
  const poll = path.match(/^\/polls\/([\w:-]+)$/);
  if (poll) {
    if (method === "POST") {
      const denied = needUser(); if (denied) return denied;
      const b = await body<{ option?: string }>(req);
      if (!b?.option) return fail(400, "Pick an option.");
      await env.DB.prepare("INSERT INTO poll_votes (poll_id, user_id, option) VALUES (?, ?, ?) ON CONFLICT(poll_id, user_id) DO UPDATE SET option = excluded.option")
        .bind(poll[1], user!.id, b.option.slice(0, 60)).run();
    }
    const { results } = await env.DB.prepare("SELECT option, COUNT(*) AS n FROM poll_votes WHERE poll_id = ? GROUP BY option").bind(poll[1]).all<{ option: string; n: number }>();
    const mine = user ? await env.DB.prepare("SELECT option FROM poll_votes WHERE poll_id = ? AND user_id = ?").bind(poll[1], user.id).first<{ option: string }>() : null;
    return json({ counts: Object.fromEntries(results.map((r) => [r.option, r.n])), mine: mine?.option ?? null });
  }

  return fail(404, "Not found.");
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await api(req, env, url);
      } catch (e) {
        console.error(e);
        return fail(500, "Something went wrong.");
      }
    }
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
