// Playmn API on Cloudflare Workers + D1. Serves /api/*; everything else is the static site.

interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** Discord application (OAuth2). The secret is a Cloudflare secret, not a var. */
  DISCORD_CLIENT_ID?: string;
  DISCORD_CLIENT_SECRET?: string;
  /** wire.mn payment gateway (Cloudflare secrets): project secret key sk_live_… and webhook signing secret whsec_…. */
  WIRE_API_KEY?: string;
  WIRE_WEBHOOK_SECRET?: string;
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
    "SELECT u.id, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ? AND NOT (u.banned_at IS NOT NULL AND (u.banned_until IS NULL OR u.banned_until > ?))",
  ).bind(token, now(), now()).first<User>();
}

/** Why this account can't sign in, or null if it isn't banned. */
async function banMessage(env: Env, userId: string) {
  const b = await env.DB.prepare("SELECT banned_at, banned_until, ban_reason FROM users WHERE id = ?").bind(userId).first<{ banned_at: number | null; banned_until: number | null; ban_reason: string | null }>();
  if (!b?.banned_at || (b.banned_until && b.banned_until <= now())) return null;
  const until = b.banned_until ? ` until ${new Date(b.banned_until).toISOString().slice(0, 10)}` : "";
  return `This account is banned from Playmn${until}${b.ban_reason ? `: ${b.ban_reason}` : ""}.`;
}

/** Network-banned accounts among these Minecraft names (Playmn names are Minecraft names; case-insensitive). */
/** Players muted on this server by its own staff. */
async function mutedAmong(env: Env, serverId: string, names: string[]) {
  const out: { name: string; until: number | null; message: string }[] = [];
  for (let i = 0; i < names.length; i += 90) {
    const chunk = names.slice(i, i + 90);
    const { results } = await env.DB.prepare(`SELECT name, reason, until FROM server_mutes WHERE server_id = ? AND name_key IN (${chunk.map(() => "?").join(", ")}) AND (until IS NULL OR until > ?)`)
      .bind(serverId, ...chunk.map((n) => n.toLowerCase()), now()).all<{ name: string; reason: string; until: number | null }>();
    for (const r of results) {
      const mins = r.until ? Math.max(1, Math.ceil((r.until - now()) / 60000)) : 0;
      const left = r.until ? (mins < 60 ? `${mins} min` : mins < 2880 ? `${Math.ceil(mins / 60)} h` : `${Math.ceil(mins / 1440)} days`) : "";
      out.push({ name: chunk.find((n) => n.toLowerCase() === r.name.toLowerCase()) ?? r.name, until: r.until, message: `You are muted on this server${left ? ` for ${left} more` : ""}.${r.reason ? ` Reason: ${r.reason}` : ""}` });
    }
  }
  return out;
}

async function bannedAmong(env: Env, names: string[], serverId?: string) {
  const out: { name: string; reason: string; until: number | null; message: string; local?: boolean }[] = [];
  for (let i = 0; i < names.length; i += 90) {
    const chunk = names.slice(i, i + 90);
    const { results } = await env.DB.prepare(`SELECT name, ban_reason, banned_until FROM users WHERE lower(name) IN (${chunk.map(() => "?").join(", ")})
      AND banned_at IS NOT NULL AND (banned_until IS NULL OR banned_until > ?)`).bind(...chunk.map((n) => n.toLowerCase()), now()).all<{ name: string; ban_reason: string | null; banned_until: number | null }>();
    for (const r of results) {
      const until = r.banned_until ? ` until ${new Date(r.banned_until).toISOString().slice(0, 10)}` : "";
      const name = chunk.find((n) => n.toLowerCase() === r.name.toLowerCase()) ?? r.name;
      out.push({ name, reason: r.ban_reason ?? "", until: r.banned_until, message: `You are banned from the Playmn network${until}.${r.ban_reason ? ` Reason: ${r.ban_reason}` : ""}` });
    }
    if (!serverId) continue;
    // This server's own bans (always enforced by the plugin, even with network bans off).
    const local = await env.DB.prepare(`SELECT name, reason, until FROM server_bans WHERE server_id = ? AND name_key IN (${chunk.map(() => "?").join(", ")}) AND (until IS NULL OR until > ?)`)
      .bind(serverId, ...chunk.map((n) => n.toLowerCase()), now()).all<{ name: string; reason: string; until: number | null }>();
    for (const r of local.results) {
      if (out.some((o) => o.name.toLowerCase() === r.name.toLowerCase())) continue;
      const name = chunk.find((n) => n.toLowerCase() === r.name.toLowerCase()) ?? r.name;
      const until = r.until ? ` until ${new Date(r.until).toISOString().slice(0, 16).replace("T", " ")} UTC` : "";
      out.push({ name, reason: r.reason, until: r.until, local: true, message: `You are banned from this server${until}.${r.reason ? ` Reason: ${r.reason}` : ""}` });
    }
  }
  return out;
}

async function startSession(env: Env, req: Request, user: User) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.prepare("INSERT INTO sessions (token, user_id, created_at, expires_at, ua) VALUES (?, ?, ?, ?, ?)")
    .bind(token, user.id, now(), now() + SESSION_DAYS * 86400_000, (req.headers.get("user-agent") ?? "").slice(0, 200)).run();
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
    if (!row || !row.pw_hash || !timingSafeEqual(check.hash, row.pw_hash)) return fail(401, "Wrong name or password.");
    const ban = await banMessage(env, row.id);
    if (ban) return fail(403, ban);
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
    const u = await currentUser(req, env);
    if (!u) return json({ user: null });
    const extra = await env.DB.prepare("SELECT discord_id, discord_name, discord_avatar, discord_banner, pw_hash != '' AS has_password, is_admin FROM users WHERE id = ?").bind(u.id)
      .first<{ discord_id: string | null; discord_name: string | null; discord_avatar: string | null; discord_banner: string | null; has_password: number; is_admin: number }>();
    return json({ user: { ...u, isAdmin: !!extra?.is_admin, discord: extra?.discord_name ?? null, hasPassword: !!extra?.has_password,
      avatar: extra ? avatarOf(extra) : null, banner: discordImage("banners", extra?.discord_id ?? null, extra?.discord_banner ?? null, 600) } });
  }

  // ---------- Discord sign-in (OAuth2) ----------
  if (path === "/auth/discord" && method === "GET") return discordStart(req, env, url);
  if (path === "/auth/discord/callback" && method === "GET") return discordCallback(req, env, url);
  if (path === "/auth/discord/unlink" && method === "POST") {
    const u = await currentUser(req, env);
    if (!u) return fail(401, "Sign in first.");
    const row = await env.DB.prepare("SELECT pw_hash FROM users WHERE id = ?").bind(u.id).first<{ pw_hash: string }>();
    if (!row?.pw_hash) return fail(400, "Set a Playmn password first, so you can still sign in.");
    await env.DB.prepare("UPDATE users SET discord_id = NULL, discord_name = NULL, discord_avatar = NULL, discord_banner = NULL WHERE id = ?").bind(u.id).run();
    return json({ ok: true });
  }

  // Everything below can be read signed out; writes need an account.
  const user = await currentUser(req, env);
  const needUser = () => (user ? null : fail(401, "Sign in first."));

  // Per-account key/value state
  // Keys arrive URL-encoded (e.g. "notifs%3Aread"), so decode before checking them.
  const kvRaw = path.match(/^\/kv\/([^/]{1,240})$/);
  const kvKey = kvRaw ? (() => { try { return decodeURIComponent(kvRaw[1]); } catch { return ""; } })() : "";
  const kv = kvRaw && /^[\w:.-]{1,80}$/.test(kvKey) ? [kvRaw[0], kvKey] : null;
  if (kvRaw && !kv) return fail(400, "Bad key.");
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

  // Your signed-in devices (Settings → Connected). Ids are a hash of the session, never the token itself.
  if (path === "/auth/sessions" && method === "GET") {
    const denied = needUser(); if (denied) return denied;
    const mine = cookie(req, "pm_session") ?? "";
    const { results } = await env.DB.prepare("SELECT token, created_at, expires_at, ua FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY created_at DESC LIMIT 30").bind(user!.id, now())
      .all<{ token: string; created_at: number; expires_at: number; ua: string | null }>();
    return json({ sessions: await Promise.all(results.map(async (x) => ({ id: (await sha256(x.token)).slice(0, 24), createdAt: x.created_at, expiresAt: x.expires_at, ua: x.ua ?? "", current: x.token === mine }))) });
  }
  const sesDel = path.match(/^\/auth\/sessions\/([0-9a-f]{24})$/);
  if (sesDel && method === "DELETE") {
    const denied = needUser(); if (denied) return denied;
    const { results } = await env.DB.prepare("SELECT token FROM sessions WHERE user_id = ?").bind(user!.id).all<{ token: string }>();
    for (const x of results) if ((await sha256(x.token)).startsWith(sesDel[1])) await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(x.token).run();
    return json({ ok: true });
  }
  // Forum posts (network-wide; a server's forum is the same posts filtered to that server).
  if (path === "/posts" && method === "GET") return listPosts(env, user, url);
  if (path === "/posts" && method === "POST") {
    const denied = needUser() ?? await mutedFail(env, user!); if (denied) return denied;
    return createPost(req, env, user!);
  }
  if (path === "/posts/servers" && method === "GET") return forumServers(env, user);
  const fi = path.match(/^\/site\/([a-z0-9-]{1,30})\/forum$/);
  if (fi && method === "GET") {
    const srv = await env.DB.prepare("SELECT id, forum FROM servers WHERE slug = ? AND suspended_at IS NULL").bind(fi[1]).first<{ id: string; forum: string }>();
    if (!srv) return fail(404, "Server not found.");
    const { results: top } = await env.DB.prepare(`SELECT u.name, u.discord_id, u.discord_avatar, COUNT(x.target) AS score FROM posts p JOIN users u ON u.id = p.user_id
        LEFT JOIN reactions x ON x.target LIKE p.id || ':%' WHERE p.server_id = ? AND p.created_at > ? GROUP BY p.user_id ORDER BY score DESC, COUNT(DISTINCT p.id) DESC LIMIT 3`)
      .bind(srv.id, now() - 7 * 864e5).all<{ name: string; discord_id: string | null; discord_avatar: string | null; score: number }>();
    return json({ categories: forumConfig(srv.forum), staff: user ? await canModerate(env, user, srv.id) : false,
      top: top.map((t) => ({ name: t.name, score: t.score, avatar: avatarOf({ discord_id: t.discord_id, discord_avatar: t.discord_avatar }) })) });
  }
  if (path === "/uploads" && method === "POST") {
    const denied = needUser() ?? await mutedFail(env, user!); if (denied) return denied;
    const b = await body<{ image?: string }>(req);
    const img = String(b?.image ?? "");
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img)) return fail(400, "That isn't an image.");
    if (img.length > 700_000) return fail(413, "That picture is too big. Try a smaller one.");
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM uploads WHERE user_id = ? AND created_at > ?").bind(user!.id, now() - 3600e3).first<{ n: number }>();
    if ((recent?.n ?? 0) >= 40) return fail(429, "That's a lot of pictures this hour. Try again later.");
    const uid = id();
    await env.DB.prepare("INSERT INTO uploads (id, user_id, data, created_at) VALUES (?, ?, ?, ?)").bind(uid, user!.id, img, now()).run();
    return json({ url: `/api/img/${uid}.jpg` }, 201);
  }
  const imgm = path.match(/^\/img\/([\w-]{8,40})\.jpg$/);
  if (imgm && method === "GET") {
    const r = await env.DB.prepare("SELECT data FROM uploads WHERE id = ?").bind(imgm[1]).first<{ data: string }>();
    const m = r?.data.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
    if (!m) return fail(404, "No picture.");
    return new Response(Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)), { headers: { "content-type": m[1], "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
  }
  const onePost = path.match(/^\/posts\/([\w-]+)$/);
  if (onePost && method === "GET") {
    const [post] = await postRows(env, user, "p.id = ?", [onePost[1]], 1);
    return post ? json({ post }) : fail(404, "This post was deleted or never existed.");
  }
  if (onePost && method === "PATCH") {
    const denied = needUser(); if (denied) return denied;
    const row = await env.DB.prepare("SELECT server_id FROM posts WHERE id = ?").bind(onePost[1]).first<{ server_id: string | null }>();
    if (!row) return fail(404, "Post not found.");
    if (!(await canModerate(env, user!, row.server_id))) return fail(403, "Only this server's staff can do that.");
    const b = await body<{ pinned?: boolean; locked?: boolean }>(req);
    if (typeof b?.pinned === "boolean") await env.DB.prepare("UPDATE posts SET pinned_at = ? WHERE id = ?").bind(b.pinned ? now() : null, onePost[1]).run();
    if (typeof b?.locked === "boolean") await env.DB.prepare("UPDATE posts SET locked_at = ? WHERE id = ?").bind(b.locked ? now() : null, onePost[1]).run();
    const [post] = await postRows(env, user, "p.id = ?", [onePost[1]], 1);
    return json({ post });
  }
  const postId = path.match(/^\/posts\/([\w-]+)$/);
  if (postId && method === "DELETE") {
    const denied = needUser(); if (denied) return denied;
    const row = await env.DB.prepare("SELECT user_id, server_id FROM posts WHERE id = ?").bind(postId[1]).first<{ user_id: string; server_id: string | null }>();
    if (!row) return json({ ok: true });
    if (row.user_id !== user!.id && !(await canModerate(env, user!, row.server_id))) return fail(403, "You can only delete your own posts.");
    await env.DB.prepare("DELETE FROM posts WHERE id = ?").bind(postId[1]).run();
    await env.DB.prepare("DELETE FROM replies WHERE post_key = ?").bind(postId[1]).run();
    return json({ ok: true });
  }

  // Replies
  if (path === "/replies" && method === "GET") {
    const key = url.searchParams.get("post") ?? "";
    const { results } = await env.DB.prepare(
      "SELECT r.id, r.text, r.created_at AS at, u.name AS author, u.discord_id, u.discord_avatar, r.user_id = ? AS mine FROM replies r JOIN users u ON u.id = r.user_id WHERE r.post_key = ? ORDER BY r.created_at",
    ).bind(user?.id ?? "", key).all<{ mine: number; discord_id: string | null; discord_avatar: string | null }>();
    return json({ replies: results.map(({ discord_id, discord_avatar, ...r }) => ({ ...r, mine: !!r.mine, avatar: avatarOf({ discord_id, discord_avatar }) })) });
  }
  if (path === "/replies" && method === "POST") {
    const denied = needUser() ?? await mutedFail(env, user!); if (denied) return denied;
    const b = await body<{ post?: string; text?: string }>(req);
    const text = (b?.text ?? "").trim().slice(0, 2000);
    if (!b?.post || !text) return fail(400, "Write a reply first.");
    const locked = await env.DB.prepare("SELECT locked_at FROM posts WHERE id = ?").bind(b.post).first<{ locked_at: number | null }>();
    if (locked?.locked_at) return fail(403, "This thread is locked.");
    const me = await env.DB.prepare("SELECT discord_id, discord_avatar FROM users WHERE id = ?").bind(user!.id).first<{ discord_id: string | null; discord_avatar: string | null }>();
    const reply = { id: id(), text, at: now(), author: user!.name, mine: true, avatar: me ? avatarOf(me) : null };
    await env.DB.prepare("INSERT INTO replies (id, post_key, user_id, text, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(reply.id, b.post.slice(0, 80), user!.id, text, reply.at).run();
    const author = await postAuthor(env, b.post);
    const link = author ? `/p/${b.post}` : "/feed";
    await notify(env, author?.user_id, user!.id, { category: "Forum", title: `${user!.name} replied to your post`, detail: `"${text.slice(0, 80)}"`, link });
    await notifyMentions(env, user!, text, "a reply", link, [author?.user_id]);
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
    if (!del.meta.changes) {
      await env.DB.prepare("INSERT INTO reactions (target, user_id, created_at) VALUES (?, ?, ?)").bind(b.target.slice(0, 120), user!.id, now()).run();
      const [postKey, kind = "diamond"] = b.target.split(":");
      const author = await postAuthor(env, postKey);
      if (author) await notify(env, author.user_id, user!.id, {
        category: "Forum", title: `${user!.name} reacted ${kind} to your post`, detail: author.text ? `"${author.text.slice(0, 80)}"` : "", link: `/p/${postKey}`,
        dedupe: `reaction:${b.target}:${user!.id}`,
      });
    }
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
      // A post's poll only takes its own options.
      const own = await env.DB.prepare("SELECT poll FROM posts WHERE id = ?").bind(poll[1]).first<{ poll: string | null }>();
      if (own && (!own.poll || !(JSON.parse(own.poll) as string[]).includes(b.option))) return fail(400, "That isn't one of the options.");
      await env.DB.prepare("INSERT INTO poll_votes (poll_id, user_id, option) VALUES (?, ?, ?) ON CONFLICT(poll_id, user_id) DO UPDATE SET option = excluded.option")
        .bind(poll[1], user!.id, b.option.slice(0, 60)).run();
    }
    const { results } = await env.DB.prepare("SELECT option, COUNT(*) AS n FROM poll_votes WHERE poll_id = ? GROUP BY option").bind(poll[1]).all<{ option: string; n: number }>();
    const mine = user ? await env.DB.prepare("SELECT option FROM poll_votes WHERE poll_id = ? AND user_id = ?").bind(poll[1], user.id).first<{ option: string }>() : null;
    return json({ counts: Object.fromEntries(results.map((r) => [r.option, r.n])), mine: mine?.option ?? null });
  }

  // ---------- Public profiles ----------
  const prof = path.match(/^\/users\/([A-Za-z0-9_]{1,16})$/);
  if (prof && method === "GET") return publicProfile(env, prof[1], user);

  if (path === "/account/standing" && method === "GET") {
    const denied = needUser(); if (denied) return denied;
    const row = await env.DB.prepare("SELECT muted_until FROM users WHERE id = ?").bind(user!.id).first<{ muted_until: number | null }>();
    return json({ mutedUntil: row?.muted_until && row.muted_until > now() ? row.muted_until : null });
  }

  // ---------- Notifications ----------
  if (path === "/notifications" && method === "GET") {
    if (!user) return fail(401, "Sign in first.");
    const { results } = await env.DB.prepare(`SELECT n.id, n.category, n.title, n.detail, n.link, n.created_at, n.read_at FROM notifications n
      LEFT JOIN user_kv p ON p.user_id = n.user_id AND p.key = 'notifications:site'
      WHERE n.user_id = ? AND COALESCE(json_extract(p.value, '$.' || n.category), 1) != 0
      ORDER BY n.created_at DESC LIMIT 50`)
      .bind(user.id).all<{ id: string; category: string; title: string; detail: string; link: string; created_at: number; read_at: number | null }>();
    return json({ notifications: results.map((n) => ({ id: n.id, category: n.category, title: n.title, detail: n.detail, link: n.link, at: n.created_at, unread: !n.read_at })) });
  }
  if (path === "/notifications/read" && method === "POST") {
    if (!user) return fail(401, "Sign in first.");
    const b = await body<{ ids?: string[] }>(req);
    if (b?.ids?.length) {
      const ids = b.ids.slice(0, 100);
      await env.DB.prepare(`UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL AND id IN (${ids.map(() => "?").join(",")})`).bind(now(), user.id, ...ids).run();
    } else {
      await env.DB.prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL").bind(now(), user.id).run();
    }
    return json({ ok: true });
  }

  // ---------- Direct messages ----------
  if (path.startsWith("/dm")) {
    if (!user) return fail(401, "Sign in first.");
    return dm(req, env, user, path, method, url);
  }

  // ---------- Public server list (servers whose plugin has connected) ----------
  if (path === "/servers" && method === "GET") {
    const { results } = await env.DB.prepare(
      `SELECT ${SERVER_COLS} FROM servers WHERE connected_at IS NOT NULL AND hidden = 0 AND suspended_at IS NULL AND COALESCE(json_extract(network, '$.listed'), 1) != 0 ORDER BY (last_seen_at > ?) DESC, players_online DESC, created_at LIMIT 100`,
    ).bind(now() - 120_000).all<ServerRow>();
    return json({ servers: results.map(publicServer) });
  }

  const pub = path.match(/^\/servers\/([a-z0-9-]{1,30})$/);
  if (pub && method === "GET") {
    const row = await env.DB.prepare(`SELECT ${SERVER_COLS.split(", ").map((c) => "s." + c).join(", ")}, u.name AS owner FROM servers s JOIN users u ON u.id = s.owner_id WHERE s.slug = ? AND s.connected_at IS NOT NULL AND s.suspended_at IS NULL`)
      .bind(pub[1]).first<ServerRow & { owner: string }>();
    if (!row) return fail(404, "Server not found.");
    const { results: staff } = await env.DB.prepare(`SELECT u.name, u.discord_id, u.discord_avatar, t.role FROM team_members t JOIN users u ON u.id = t.user_id
      WHERE t.owner_id = (SELECT owner_id FROM servers WHERE id = ?) AND (t.server_id IS NULL OR t.server_id = ?) ORDER BY CASE t.role WHEN 'Admin' THEN 0 WHEN 'Moderator' THEN 1 ELSE 2 END, u.name`)
      .bind(row.id, row.id).all<{ name: string; discord_id: string | null; discord_avatar: string | null; role: string }>();
    return json({ server: { ...publicServer(row), owner: row.owner, staff: staff.map((m) => ({ name: m.name, role: m.role, avatar: avatarOf(m) })), leaderboards: await leaderboards(env, row.id, row.boards, 10) } });
  }

  if (path === "/events" && method === "GET") {
    const { results } = await env.DB.prepare(`SELECT ${EVENT_COLS}, s.name AS server, s.slug, s.logo,
        (SELECT COUNT(*) FROM event_registrations r WHERE r.event_id = e.id) AS registered,
        EXISTS(SELECT 1 FROM event_registrations r WHERE r.event_id = e.id AND r.user_id = ?) AS mine
      FROM events e JOIN servers s ON s.id = e.server_id
      WHERE e.published = 1 AND e.on_network = 1 AND (e.ended_at IS NULL OR (e.winner IS NOT NULL AND e.ended_at > ?)) AND s.connected_at IS NOT NULL AND s.hidden = 0 AND s.suspended_at IS NULL AND COALESCE(json_extract(s.network, '$.events'), 1) != 0 AND (e.starts_at > ? OR e.rounds > 0)
      ORDER BY e.ended_at IS NOT NULL, e.starts_at LIMIT 30`).bind(user?.id ?? "", now() - 864e5, now() - 6 * 3600e3).all<EventRow & { server: string; slug: string; logo: string | null; registered: number; mine: number }>();
    return json({ events: results.map((r) => ({ ...eventOut(r), server: r.server, slug: r.slug, logo: r.logo, registered: r.registered, mine: !!r.mine })) });
  }
  const br = path.match(/^\/events\/([\w-]+)\/bracket$/);
  if (br && method === "GET") return json(await bracketOf(env, br[1]));
  const reg = path.match(/^\/events\/([\w-]+)\/register$/);
  if (reg && (method === "POST" || method === "DELETE")) {
    if (!user) return fail(401, "Sign in to register.");
    const ev = await env.DB.prepare(`SELECT ${EVENT_COLS}, (SELECT COUNT(*) FROM event_registrations r WHERE r.event_id = e.id) AS registered FROM events e WHERE e.id = ? AND e.published = 1 AND e.ended_at IS NULL`)
      .bind(reg[1]).first<EventRow & { registered: number }>();
    if (!ev) return fail(404, "Event not found.");
    if (method === "DELETE") {
      await env.DB.prepare("DELETE FROM event_registrations WHERE event_id = ? AND user_id = ?").bind(ev.id, user.id).run();
      return json({ ok: true });
    }
    if ((ev.signups_close ?? ev.starts_at) <= now()) return fail(400, "Sign-ups are closed.");
    if (ev.registered >= ev.players) return fail(400, "This event is full.");
    await env.DB.prepare("INSERT OR IGNORE INTO event_registrations (event_id, user_id, at) VALUES (?, ?, ?)").bind(ev.id, user.id, now()).run();
    return json({ ok: true });
  }

  if (path === "/seasons" && method === "GET") {
    const { results } = await env.DB.prepare(`SELECT ${SEASON_COLS}, s.name AS server, s.slug, s.logo, s.accent FROM seasons x JOIN servers s ON s.id = x.server_id
      WHERE x.announced = 1 AND x.on_calendar = 1 AND s.connected_at IS NOT NULL AND s.hidden = 0 AND s.suspended_at IS NULL AND (x.ended_at IS NULL OR x.ended_at > ?) AND (x.ends_at IS NULL OR x.ends_at > ?)
      ORDER BY COALESCE(x.starts_at, 9e15) LIMIT 50`).bind(now() - 7 * 864e5, now() - 7 * 864e5).all<SeasonRow & { server: string; slug: string; logo: string | null; accent: string }>();
    return json({ seasons: results.map((r) => ({ ...seasonOut(r), server: r.server, slug: r.slug, logo: r.logo, accent: r.accent })) });
  }

  if (path === "/support" || path.startsWith("/support/")) return support(req, env, user, path, method);
  if (path === "/announcement" && method === "GET") {
    const a = await getSetting<{ text: string; on: boolean; at: number }>(env, "announcement");
    return json({ announcement: a?.on && a.text ? { text: a.text, at: a.at } : null });
  }
  if (path === "/plans" && method === "GET") return json({ plans: await getPlans(env) });
  const rk = path.match(/^\/ranked\/(\w{2,10})$/);
  if (rk && method === "GET") return rankedLadder(env, user, rk[1]);
  const sb = path.match(/^\/site\/([a-z0-9-]{1,30})\/banner$/);
  if (sb && method === "GET") {
    const r = await env.DB.prepare("SELECT banner FROM servers WHERE slug = ? AND suspended_at IS NULL").bind(sb[1]).first<{ banner: string | null }>();
    const m = r?.banner?.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
    if (!m) return fail(404, "No banner.");
    return new Response(Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)), { headers: { "content-type": m[1], "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" } });
  }
  const mi = path.match(/^\/site\/([a-z0-9-]{1,30})\/modes\/([\w-]{1,40})\.jpg$/);
  if (mi && method === "GET") {
    const r = await env.DB.prepare("SELECT i.data FROM mode_images i JOIN servers s ON s.id = i.server_id WHERE s.slug = ? AND i.mode_id = ? AND s.suspended_at IS NULL").bind(mi[1], mi[2]).first<{ data: string }>();
    const m = r?.data.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
    if (!m) return fail(404, "No picture.");
    return new Response(Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)), { headers: { "content-type": m[1], "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" } });
  }
  const site = path.match(/^\/site\/([a-z0-9-]{1,30})$/);
  if (site && method === "GET") return siteData(env, site[1]);
  const sc = path.match(/^\/servers\/([a-z0-9-]{1,30})\/chat$/);
  if (sc) return serverChat(req, env, user, sc[1], method, url);
  // Type-ahead: players (by Playmn or Discord name) and listed servers.
  if (path === "/search" && method === "GET") {
    const q = (url.searchParams.get("q") ?? "").trim().replace(/^@/, "").toLowerCase().slice(0, 32);
    if (q.length < 1) return json({ users: [], servers: [] });
    const like = q.replace(/[%_]/g, "") + "%";
    const [{ results: users }, { results: servers }] = await Promise.all([
      env.DB.prepare(`SELECT name, discord_name, discord_id, discord_avatar FROM users
        WHERE (lower(name) LIKE ? OR lower(COALESCE(discord_name, '')) LIKE ?) AND (banned_at IS NULL OR banned_until <= ?)
        ORDER BY lower(name) = ? DESC, length(name) LIMIT 8`).bind(like, like, now(), q).all<{ name: string; discord_name: string | null; discord_id: string | null; discord_avatar: string | null }>(),
      env.DB.prepare(`SELECT name, slug, logo, accent, last_seen_at, players_online FROM servers WHERE connected_at IS NOT NULL AND hidden = 0 AND suspended_at IS NULL
        AND (lower(name) LIKE ? OR lower(name) LIKE ?) ORDER BY players_online DESC LIMIT 5`).bind(like, "% " + like).all<{ name: string; slug: string; logo: string | null; accent: string; last_seen_at: number | null; players_online: number }>(),
    ]);
    return json({
      users: users.map((u) => ({ name: u.name, discord: u.discord_name, avatar: avatarOf(u) })),
      servers: servers.map((s) => { const online = !!s.last_seen_at && now() - s.last_seen_at < 120_000; return { name: s.name, slug: s.slug, logo: s.logo, accent: s.accent, online, players: online ? s.players_online : 0 }; }),
    });
  }
  if (path === "/wire/webhook" && method === "POST") return wireWebhook(req, env);
  if (path.startsWith("/store/")) return store(req, env, user, path, method);
  if (path.startsWith("/billing")) return billing(req, env, user, path, method, url);
  if (path.startsWith("/admin/")) return admin(req, env, user, path, method, url);

  if (path === "/reports" && method === "POST") {
    if (!user) return fail(401, "Sign in to report.");
    const b = await body<{ kind?: string; id?: string; reason?: string }>(req);
    const kind = b?.kind === "reply" ? "reply" : b?.kind === "post" ? "post" : b?.kind === "dm" ? "dm" : null;
    const reason = (b?.reason ?? "").trim().slice(0, 60);
    if (!kind || !b?.id || !REPORT_REASONS.includes(reason)) return fail(400, "Pick a reason.");
    const exists = kind === "dm"
      // Only someone in the conversation can report a DM.
      ? await env.DB.prepare("SELECT m.from_user AS user_id FROM dm_messages m JOIN dm_threads t ON t.id = m.thread_id WHERE m.id = ? AND (t.user_a = ? OR t.user_b = ?)").bind(b.id, user.id, user.id).first<{ user_id: string }>()
      : await env.DB.prepare(`SELECT user_id FROM ${kind === "post" ? "posts" : "replies"} WHERE id = ?`).bind(b.id).first<{ user_id: string }>();
    if (!exists) return fail(404, "That's already gone.");
    if (exists.user_id === user.id) return fail(400, "You can't report your own post.");
    await env.DB.prepare("INSERT OR IGNORE INTO reports (id, kind, target_id, reporter_id, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id(), kind, b.id, user.id, reason, now()).run();
    return json({ ok: true });
  }

  // ---------- Owner dashboard: servers ----------
  if (path.startsWith("/owner/")) {
    if (!user) return fail(401, "Sign in first.");
    if (path === "/owner/summary" && method === "GET") {
      const totals = await env.DB.prepare(`SELECT COUNT(*) AS orders, COALESCE(SUM(o.amount), 0) AS revenue
        FROM store_orders o JOIN servers s ON s.id = o.server_id
        WHERE s.owner_id = ? AND o.status IN ('paid', 'delivered') AND o.paid_at >= ?`)
        .bind(user.id, now() - 30 * 86400_000).first<{ orders: number; revenue: number }>();
      return json({ orders: totals?.orders ?? 0, revenue: totals?.revenue ?? 0 });
    }
    if (path.startsWith("/owner/team")) return team(req, env, user, path, method);
    if (path.startsWith("/owner/seasons")) return ownerSeasons(req, env, user, path, method);
    if (path.startsWith("/owner/events")) return ownerEvents(req, env, user, path, method);
    if (path.startsWith("/owner/store")) return ownerStore(req, env, user, path, method, url);
    if (path.startsWith("/owner/discord")) return ownerDiscord(req, env, user, path, method, url);
    if (path === "/owner/chat") return ownerChat(req, env, user, method, url);
    if (path === "/owner/ranked") return ownerRanked(req, env, user, method, url);
    if (path === "/owner/branding") return ownerBranding(req, env, user, method, url);
    if (path === "/owner/layout" && method === "PUT") return ownerLayout(req, env, user, url);
    if (path === "/owner/network" || path === "/owner/safety") return ownerNetwork(req, env, user, path, method, url);
    if (path.startsWith("/owner/achievements")) return ownerAchievements(req, env, user, path, method, url);
    const srep = path.match(/^\/owner\/servers\/([\w-]+)\/reports(?:\/([\w-]+))?$/);
    if (srep) {
      const srv = await env.DB.prepare("SELECT id FROM servers WHERE id = ? AND owner_id = ?").bind(srep[1], user.id).first<{ id: string }>();
      if (!srv) return fail(404, "Server not found.");
      if (srep[2] && method === "PATCH") {
        const b = await body<{ status?: string; note?: string }>(req);
        const status = ["open", "resolved", "dismissed"].includes(String(b?.status)) ? String(b!.status) : null;
        if (!status) return fail(400, "Bad status.");
        const r = await env.DB.prepare("UPDATE server_reports SET status = ?, note = COALESCE(?, note), handled_by = ?, handled_at = ? WHERE id = ? AND server_id = ?")
          .bind(status, b?.note ? String(b.note).slice(0, 300) : null, status === "open" ? null : user.name, status === "open" ? null : now(), srep[2], srv.id).run();
        if (!r.meta.changes) return fail(404, "Report not found.");
        return json({ ok: true });
      }
      if (!srep[2] && method === "GET") {
        const st = url.searchParams.get("status") === "closed" ? "closed" : "open";
        const { results } = await env.DB.prepare(`SELECT id, reporter, target, reason, status, note, handled_by AS handledBy, handled_at AS handledAt, created_at AS createdAt,
            (SELECT COUNT(*) FROM server_reports x WHERE x.server_id = r.server_id AND lower(x.target) = lower(r.target)) AS times
          FROM server_reports r WHERE server_id = ? AND ${st === "open" ? "status = 'open'" : "status != 'open'"} ORDER BY created_at DESC LIMIT 100`).bind(srv.id).all();
        const open = await env.DB.prepare("SELECT COUNT(*) AS n FROM server_reports WHERE server_id = ? AND status = 'open'").bind(srv.id).first<{ n: number }>();
        return json({ reports: results, open: open?.n ?? 0 });
      }
    }
    const sban = path.match(/^\/owner\/servers\/([\w-]+)\/(bans|mutes)(?:\/(\w{3,16}))?$/);
    if (sban) {
      const table = sban[2] === "mutes" ? "server_mutes" : "server_bans";
      const srv = await env.DB.prepare("SELECT id FROM servers WHERE id = ? AND owner_id = ?").bind(sban[1], user.id).first<{ id: string }>();
      if (!srv) return fail(404, "Server not found.");
      if (!sban[3] && method === "GET") {
        const { results } = await env.DB.prepare(`SELECT name, reason, until, by_name AS byName, created_at AS createdAt FROM ${table} WHERE server_id = ? AND (until IS NULL OR until > ?) ORDER BY created_at DESC LIMIT 200`).bind(srv.id, now()).all();
        return json({ bans: results });
      }
      if (!sban[3] && method === "POST") {
        const b = await body<{ name?: string; reason?: string; hours?: number | null; report?: string }>(req);
        const name = String(b?.name ?? "");
        if (!/^\w{3,16}$/.test(name)) return fail(400, "Bad player name.");
        const hours = b?.hours ? Math.min(24 * 3650, Math.max(1 / 12, Number(b.hours))) : null;
        const reason = String(b?.reason ?? "").slice(0, 200);
        await env.DB.prepare(`INSERT OR REPLACE INTO ${table} (server_id, name_key, name, reason, until, by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
          .bind(srv.id, name.toLowerCase(), name, reason, hours ? now() + hours * 3600e3 : null, user.name, now()).run();
        if (b?.report) await env.DB.prepare("UPDATE server_reports SET status = 'resolved', note = ?, handled_by = ?, handled_at = ? WHERE id = ? AND server_id = ?")
          .bind(`${sban[2] === "mutes" ? "Muted" : "Banned"}${hours ? ` ${hours < 1 ? `${Math.round(hours * 60)} min` : hours < 24 ? `${hours} h` : `${Math.round(hours / 24)} d`}` : " permanently"}`, user.name, now(), String(b.report), srv.id).run();
        return json({ ok: true });
      }
      if (sban[3] && method === "DELETE") {
        await env.DB.prepare(`DELETE FROM ${table} WHERE server_id = ? AND name_key = ?`).bind(srv.id, sban[3].toLowerCase()).run();
        return json({ ok: true });
      }
    }
    const mup = path.match(/^\/owner\/servers\/([\w-]+)\/modes\/([\w-]{1,40})\/image$/);
    if (mup && method === "PUT") {
      const srv = await env.DB.prepare("SELECT id, slug FROM servers WHERE id = ? AND owner_id = ?").bind(mup[1], user.id).first<{ id: string; slug: string }>();
      if (!srv) return fail(404, "Server not found.");
      const b = await body<{ image?: string }>(req);
      const img = String(b?.image ?? "");
      if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img)) return fail(400, "That isn't an image.");
      if (img.length > 600_000) return fail(413, "That picture is too big. Try a smaller one (under about 400 KB).");
      const t = now();
      await env.DB.prepare("INSERT OR REPLACE INTO mode_images (server_id, mode_id, data, updated_at) VALUES (?, ?, ?, ?)").bind(srv.id, mup[2], img, t).run();
      return json({ url: `/api/site/${srv.slug}/modes/${mup[2]}.jpg?v=${t}` });
    }
    const smodes = path.match(/^\/owner\/servers\/([\w-]+)\/modes$/);
    if (smodes) {
      const srv = await env.DB.prepare("SELECT id, modes FROM servers WHERE id = ? AND owner_id = ?").bind(smodes[1], user.id).first<{ id: string; modes: string }>();
      if (!srv) return fail(404, "Server not found.");
      if (method === "PUT") {
        const b = await body<{ modes?: unknown[] }>(req);
        const modes = (Array.isArray(b?.modes) ? b!.modes : []).slice(0, 12).map(cleanMode).filter((m): m is Mode => !!m);
        await env.DB.prepare("UPDATE servers SET modes = ? WHERE id = ?").bind(JSON.stringify(modes), srv.id).run();
        // Pictures of modes that were removed (or switched to a built-in picture) go too.
        const keep = modes.filter((m) => MODE_UPLOAD.test(m.image)).map((m) => m.id);
        await env.DB.prepare(`DELETE FROM mode_images WHERE server_id = ?${keep.length ? ` AND mode_id NOT IN (${keep.map(() => "?").join(", ")})` : ""}`).bind(srv.id, ...keep).run();
        return json({ modes });
      }
      return json({ modes: parseModes(srv.modes) });
    }
    const sforum = path.match(/^\/owner\/servers\/([\w-]+)\/forum(?:\/reports\/([\w-]+))?$/);
    if (sforum) {
      const srv = await env.DB.prepare("SELECT id, forum FROM servers WHERE id = ? AND owner_id = ?").bind(sforum[1], user.id).first<{ id: string; forum: string }>();
      if (!srv) return fail(404, "Server not found.");
      if (sforum[2] && method === "POST") {
        const b = await body<{ action?: string }>(req);
        const post = await env.DB.prepare("SELECT id FROM posts WHERE id = ? AND server_id = ?").bind(sforum[2], srv.id).first();
        if (!post) return fail(404, "That post isn't on this server.");
        if (b?.action === "delete") { await env.DB.prepare("DELETE FROM posts WHERE id = ?").bind(sforum[2]).run(); await env.DB.prepare("DELETE FROM replies WHERE post_key = ?").bind(sforum[2]).run(); }
        if (b?.action === "lock") await env.DB.prepare("UPDATE posts SET locked_at = ? WHERE id = ?").bind(now(), sforum[2]).run();
        await env.DB.prepare("UPDATE reports SET status = ?, handled_by = ?, handled_at = ? WHERE kind = 'post' AND target_id = ? AND status = 'open'")
          .bind(b?.action === "delete" ? "removed" : "dismissed", user.name, now(), sforum[2]).run();
        return json({ ok: true });
      }
      if (!sforum[2] && method === "PUT") {
        const b = await body<{ categories?: Record<string, string> }>(req);
        const cfg = forumConfig(JSON.stringify({ categories: b?.categories ?? {} }));
        cfg.general = cfg.general === "off" ? "everyone" : cfg.general; // the forum always has General
        await env.DB.prepare("UPDATE servers SET forum = ? WHERE id = ?").bind(JSON.stringify({ categories: cfg }), srv.id).run();
        return json({ categories: cfg });
      }
      if (!sforum[2] && method === "GET") {
        const day = now() - 864e5;
        const [stats, counts, reported, pinned] = await Promise.all([
          env.DB.prepare(`SELECT (SELECT COUNT(*) FROM posts WHERE server_id = ?1 AND created_at > ?2) AS today, (SELECT COUNT(*) FROM posts WHERE server_id = ?1 AND locked_at IS NOT NULL) AS locked,
              (SELECT COUNT(DISTINCT user_id) FROM posts WHERE server_id = ?1) AS members, (SELECT COUNT(DISTINCT r.target_id) FROM reports r JOIN posts p ON p.id = r.target_id WHERE r.kind = 'post' AND r.status = 'open' AND p.server_id = ?1) AS reported`)
            .bind(srv.id, day).first<{ today: number; locked: number; members: number; reported: number }>(),
          env.DB.prepare("SELECT category, COUNT(*) AS n FROM posts WHERE server_id = ? GROUP BY category").bind(srv.id).all<{ category: string; n: number }>(),
          env.DB.prepare(`SELECT r.target_id AS id, COUNT(*) AS n, group_concat(DISTINCT r.reason) AS reasons, MAX(r.created_at) AS last FROM reports r JOIN posts p ON p.id = r.target_id
              WHERE r.kind = 'post' AND r.status = 'open' AND p.server_id = ? GROUP BY r.target_id ORDER BY n DESC, last DESC LIMIT 50`).bind(srv.id).all<{ id: string; n: number; reasons: string; last: number }>(),
          postRows(env, user, "p.server_id = ? AND p.pinned_at IS NOT NULL", [srv.id], 20, "p.pinned_at DESC"),
        ]);
        const posts = reported.results.length ? await postRows(env, user, `p.id IN (${reported.results.map(() => "?").join(", ")})`, reported.results.map((x) => x.id), 50) : [];
        return json({
          stats, categories: forumConfig(srv.forum), counts: Object.fromEntries(counts.results.map((c) => [c.category, c.n])), pinned,
          reports: reported.results.map((x) => ({ count: x.n, reasons: x.reasons.split(","), last: x.last, post: posts.find((p) => p.id === x.id) })).filter((x) => x.post),
        });
      }
    }
    const dash = path.match(/^\/owner\/servers\/([\w-]+)\/dashboard$/);
    if (dash && method === "GET") {
      const srv = await env.DB.prepare("SELECT id, players_online, last_seen_at, connected_at, version, platform FROM servers WHERE id = ? AND owner_id = ?").bind(dash[1], user.id)
        .first<{ id: string; players_online: number; last_seen_at: number | null; connected_at: number | null; version: string | null; platform: string | null }>();
      if (!srv) return fail(404, "Server not found.");
      const day = new Date(); day.setUTCHours(0, 0, 0, 0); const today = day.getTime();
      const [peak, sales, pending, newPlayers, players, orders, reports] = await Promise.all([
        env.DB.prepare("SELECT MAX(peak) AS p FROM server_history WHERE server_id = ? AND hour >= ?").bind(srv.id, today).first<{ p: number | null }>(),
        env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(amount), 0) AS sum FROM store_orders WHERE server_id = ? AND status IN ('paid','delivered') AND created_at >= ?").bind(srv.id, today).first<{ n: number; sum: number }>(),
        env.DB.prepare("SELECT id, number, item_name, mc_name, amount, created_at FROM store_orders WHERE server_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 5").bind(srv.id).all<{ id: string; number: number; item_name: string; mc_name: string; amount: number; created_at: number }>(),
        env.DB.prepare("SELECT COUNT(*) AS n FROM player_stats WHERE server_id = ? AND playtime < 7200 AND updated_at >= ?").bind(srv.id, today).first<{ n: number }>(),
        env.DB.prepare("SELECT COUNT(*) AS n FROM player_stats WHERE server_id = ?").bind(srv.id).first<{ n: number }>(),
        env.DB.prepare("SELECT number, item_name, mc_name, amount, status, created_at FROM store_orders WHERE server_id = ? ORDER BY created_at DESC LIMIT 6").bind(srv.id).all<{ number: number; item_name: string; mc_name: string; amount: number; status: string; created_at: number }>(),
        env.DB.prepare("SELECT id, reporter, target, reason, created_at AS createdAt FROM server_reports WHERE server_id = ? AND status = 'open' ORDER BY created_at DESC LIMIT 50").bind(srv.id).all<{ id: string; reporter: string; target: string; reason: string; createdAt: number }>(),
      ]);
      const online = !!srv.last_seen_at && now() - srv.last_seen_at < 120_000;
      return json({
        online, playersOnline: online ? srv.players_online : 0, peakToday: peak?.p ?? 0, salesToday: sales?.sum ?? 0, ordersToday: sales?.n ?? 0,
        newPlayers: newPlayers?.n ?? 0, players: players?.n ?? 0, pending: pending.results, orders: orders.results, reports: reports.results,
        version: srv.version, platform: srv.platform, lastSeen: srv.last_seen_at, connected: !!srv.connected_at,
      });
    }
    const hist = path.match(/^\/owner\/servers\/([\w-]+)\/history$/);
    if (hist && method === "GET") {
      const srv = await env.DB.prepare("SELECT id FROM servers WHERE id = ? AND owner_id = ?").bind(hist[1], user.id).first();
      if (!srv) return fail(404, "Server not found.");
      const days = Math.min(30, Math.max(1, Number(url.searchParams.get("days")) || 7));
      const { results } = await env.DB.prepare("SELECT hour, peak FROM server_history WHERE server_id = ? AND hour >= ? ORDER BY hour").bind(hist[1], now() - days * 864e5).all<{ hour: number; peak: number }>();
      return json({ days, points: results });
    }
    const st = path.match(/^\/owner\/servers\/([\w-]+)\/stats$/);
    if (st) {
      const srv = await env.DB.prepare("SELECT id, boards FROM servers WHERE id = ? AND owner_id = ?").bind(st[1], user.id).first<{ id: string; boards: string }>();
      if (!srv) return fail(404, "Server not found.");
      if (method === "PATCH") {
        const b = await body<{ boards?: string[] }>(req);
        const boards = [...new Set((b?.boards ?? []).filter((x) => BOARDS.includes(x)))].slice(0, 4);
        await env.DB.prepare("UPDATE servers SET boards = ? WHERE id = ?").bind(JSON.stringify(boards), srv.id).run();
        return json({ ok: true, boards });
      }
      const totals = await env.DB.prepare("SELECT COUNT(*) AS players, COALESCE(SUM(playtime), 0) AS playtime, COALESCE(SUM(blocks), 0) AS blocks, COALESCE(SUM(mobs), 0) AS mobs FROM player_stats WHERE server_id = ?")
        .bind(srv.id).first<{ players: number; playtime: number; blocks: number; mobs: number }>();
      return json({ boards: parseBoards(srv.boards), totals, leaderboards: await leaderboards(env, srv.id, JSON.stringify(BOARDS), 3) });
    }
    if (path === "/owner/servers" && method === "GET") {
      const { results } = await env.DB.prepare(`SELECT ${SERVER_COLS} FROM servers WHERE owner_id = ? ORDER BY created_at`).bind(user.id).all<ServerRow>();
      return json({ servers: results.map(publicServer) });
    }
    if (path === "/owner/servers" && method === "POST") {
      const b = await body<{ name?: string; accent?: string; logo?: string | null; slug?: string; tags?: string[]; description?: string }>(req);
      const name = (b?.name ?? "").trim().slice(0, 32);
      if (name.length < 2) return fail(400, "Give your server a name.");
      const slug = slugify(b?.slug || name);
      if (slug.length < 3) return fail(400, "The address needs at least 3 letters or numbers.");
      if (RESERVED.has(slug)) return fail(409, "That address is reserved.");
      const taken = await env.DB.prepare("SELECT 1 FROM servers WHERE slug = ?").bind(slug).first();
      if (taken) return fail(409, `${slug}.playmn.app is taken. Try another name.`);
      const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM servers WHERE owner_id = ?").bind(user.id).first<{ n: number }>();
      const plan = await userPlan(env, user.id);
      if ((count?.n ?? 0) >= plan.limits.servers) return fail(403, `Your ${PLAN_NAME[plan.key]} plan allows ${plan.limits.servers} server${plan.limits.servers > 1 ? "s" : ""}. Upgrade in Billing to add more.`);
      const logo = validLogo(b?.logo);
      if (logo === false) return fail(400, "Logos must be PNG, JPG or WebP under 200 KB.");
      const server = { id: id(), name, slug, accent: validAccent(b?.accent), logo };
      const tags = validTags(b?.tags);
      const description = (b?.description ?? "").trim().slice(0, 300);
      await env.DB.prepare("INSERT INTO servers (id, owner_id, name, slug, accent, logo, tags, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(server.id, user.id, name, slug, server.accent, logo, JSON.stringify(tags), description, now()).run();
      return json({ server: { ...server, tags, description, connected: false, playersOnline: 0, online: false } }, 201);
    }
    const one = path.match(/^\/owner\/servers\/([\w-]+)(\/link-code)?$/);
    if (one) {
      const row = await env.DB.prepare(`SELECT ${SERVER_COLS} FROM servers WHERE id = ? AND owner_id = ?`).bind(one[1], user.id).first<ServerRow>();
      if (!row) return fail(404, "Server not found.");
      if (one[2] && method === "POST") {
        // A fresh one-time code for `/playmn link <code>`, valid 10 minutes.
        const code = "PLM-" + randomCode(4) + "-" + randomCode(4);
        await env.DB.prepare("UPDATE servers SET link_code = ?, link_expires_at = ? WHERE id = ?").bind(code, now() + 600_000, row.id).run();
        return json({ code, expiresAt: now() + 600_000 });
      }
      if (!one[2] && method === "GET") return json({ server: publicServer(row) });
      if (!one[2] && method === "PATCH") {
        const b = await body<{ name?: string; accent?: string; logo?: string | null; gameAddress?: string; tags?: string[]; description?: string }>(req);
        const name = b?.name !== undefined ? b.name.trim().slice(0, 32) : row.name;
        if (name.length < 2) return fail(400, "Give your server a name.");
        const logo = b?.logo !== undefined ? validLogo(b.logo) : row.logo;
        if (logo === false) return fail(400, "Logos must be PNG, JPG or WebP under 200 KB.");
        const address = b?.gameAddress !== undefined ? b.gameAddress.trim().slice(0, 100) || null : row.game_address;
        const tags = b?.tags !== undefined ? JSON.stringify(validTags(b.tags)) : row.tags;
        const description = b?.description !== undefined ? b.description.trim().slice(0, 300) : row.description;
        await env.DB.prepare("UPDATE servers SET name = ?, accent = ?, logo = ?, game_address = ?, tags = ?, description = ? WHERE id = ?")
          .bind(name, b?.accent !== undefined ? validAccent(b.accent) : row.accent, logo, address, tags, description, row.id).run();
        const updated = await env.DB.prepare(`SELECT ${SERVER_COLS} FROM servers WHERE id = ?`).bind(row.id).first<ServerRow>();
        return json({ server: publicServer(updated!) });
      }
      if (!one[2] && method === "DELETE") {
        await env.DB.prepare("DELETE FROM servers WHERE id = ?").bind(row.id).run();
        return json({ ok: true });
      }
    }
  }

  // ---------- Minecraft plugin ----------
  // The Playmn plugin links with the dashboard code, then authenticates with its API key.
  if (path === "/plugin/link" && method === "POST") {
    const b = await body<{ code?: string; platform?: string; version?: string; address?: string }>(req);
    const code = (b?.code ?? "").trim().toUpperCase();
    const row = code ? await env.DB.prepare("SELECT id, name, owner_id, slug FROM servers WHERE link_code = ? AND link_expires_at > ?").bind(code, now())
      .first<{ id: string; name: string; owner_id: string; slug: string }>() : null;
    if (!row) return fail(400, "That code is wrong or has expired. Get a new one on playmn.app.");
    const key = "pmk_" + hex(crypto.getRandomValues(new Uint8Array(24)));
    await env.DB.prepare("UPDATE servers SET link_code = NULL, link_expires_at = NULL, api_key_hash = ?, platform = ?, version = ?, game_address = COALESCE(?, game_address), connected_at = ?, last_seen_at = ? WHERE id = ?")
      .bind(await sha256(key), (b?.platform ?? "").slice(0, 30) || null, (b?.version ?? "").slice(0, 40) || null, (b?.address ?? "").slice(0, 100) || null, now(), now(), row.id).run();
    await notify(env, row.owner_id, null, { category: "Servers", title: `${row.name} is connected`, detail: `${(b?.version ?? "Plugin")} linked to Playmn`, link: `/server/${row.slug}` });
    return json({ server: { id: row.id, name: row.name }, apiKey: key });
  }
  if (path === "/plugin/heartbeat" && method === "POST") {
    const auth = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    const row = auth ? await env.DB.prepare("SELECT id, name FROM servers WHERE api_key_hash = ?").bind(await sha256(auth)).first<{ id: string; name: string }>() : null;
    if (!row) return fail(401, "Unknown server key.");
    const b = await body<{ playersOnline?: number; version?: string; players?: string[]; stats?: Record<string, { playtime?: number; blocks?: number; mobs?: number }> }>(req);
    const players = Math.max(0, Math.min(100_000, Math.floor(Number(b?.playersOnline) || 0)));
    await env.DB.prepare("UPDATE servers SET players_online = ?, last_seen_at = ?, version = COALESCE(?, version) WHERE id = ?")
      .bind(players, now(), b?.version?.slice(0, 40) ?? null, row.id).run();
    // Anyone online right now who is network-banned gets kicked by the plugin.
    await saveStats(env, row.id, b?.stats);
    await checkStatAchievements(env, row.id, Object.keys((b?.stats as object) ?? {}));
    await env.DB.prepare("INSERT INTO server_history (server_id, hour, peak) VALUES (?, ?, ?) ON CONFLICT (server_id, hour) DO UPDATE SET peak = MAX(peak, excluded.peak)")
      .bind(row.id, Math.floor(now() / 3600e3) * 3600e3, players).run();
    const names = (Array.isArray(b?.players) ? b!.players : []).filter((n) => typeof n === "string" && /^\w{1,16}$/.test(n)).slice(0, 500);
    return json({ ok: true, server: row.name, warn: names.length ? await riskyAmong(env, row.id, names) : [], kick: names.length ? await bannedAmong(env, names, row.id) : [], mute: names.length ? await mutedAmong(env, row.id, names) : [], deliver: names.length ? await deliveriesFor(env, row.id, names) : [] });
  }
  // Chat bridge: the plugin sends what was said and gets back global + web messages since its cursor.
  if (path === "/plugin/chat" && method === "POST") {
    const auth = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    const row = auth ? await env.DB.prepare("SELECT id, name, chat FROM servers WHERE api_key_hash = ? AND suspended_at IS NULL").bind(await sha256(auth)).first<{ id: string; name: string; chat: string }>() : null;
    if (!row) return fail(401, "Unknown server key.");
    return pluginChat(req, env, row);
  }
  // A ranked match result from a ranked-host server (the duels plugin runs /playmn match …).
  if (path === "/plugin/match" && method === "POST") {
    const auth = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    const row = auth ? await env.DB.prepare("SELECT id, ranked FROM servers WHERE api_key_hash = ? AND suspended_at IS NULL").bind(await sha256(auth)).first<{ id: string; ranked: number }>() : null;
    if (!row) return fail(401, "Unknown server key.");
    if (!row.ranked) return fail(403, "Ranked hosting is off for this server. Turn it on in Playmn → Dashboard → Ranked hosting.");
    return reportMatch(env, row.id, (await body(req)) ?? {});
  }
  // /report <player> <reason> from the plugin: lands in the server's admin panel, the owner gets a notification.
  if (path === "/plugin/report" && method === "POST") {
    const auth = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    const row = auth ? await env.DB.prepare("SELECT id, owner_id, slug FROM servers WHERE api_key_hash = ?").bind(await sha256(auth)).first<{ id: string; owner_id: string; slug: string }>() : null;
    if (!row) return fail(401, "Unknown server key.");
    const b = await body<{ reporter?: string; player?: string; reason?: string }>(req);
    const reporter = String(b?.reporter ?? ""), target = String(b?.player ?? ""), reason = String(b?.reason ?? "").trim().slice(0, 300);
    if (!/^\w{3,16}$/.test(reporter) || !/^\w{3,16}$/.test(target)) return fail(400, "Bad player name.");
    if (!reason) return fail(400, "Say why you're reporting them.");
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM server_reports WHERE server_id = ? AND lower(reporter) = lower(?) AND created_at > ?").bind(row.id, reporter, now() - 3600e3).first<{ n: number }>();
    if ((recent?.n ?? 0) >= 10) return fail(429, "You've sent a lot of reports this hour. Staff will get to them.");
    const dupe = await env.DB.prepare("SELECT id FROM server_reports WHERE server_id = ? AND lower(reporter) = lower(?) AND lower(target) = lower(?) AND status = 'open'").bind(row.id, reporter, target).first();
    if (dupe) return json({ ok: true, duplicate: true });
    await env.DB.prepare("INSERT INTO server_reports (id, server_id, reporter, target, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(crypto.randomUUID(), row.id, reporter, target, reason, now()).run();
    await notify(env, row.owner_id, null, { category: "Servers", title: `New report: ${target}`, detail: `${reporter}: ${reason.slice(0, 120)}`, link: `/s/${row.slug}/admin/reports` });
    return json({ ok: true });
  }
  // /playmn award <player> <achievement> — custom achievements given by staff or another plugin.
  if (path === "/plugin/award" && method === "POST") {
    const auth = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    const row = auth ? await env.DB.prepare("SELECT id FROM servers WHERE api_key_hash = ?").bind(await sha256(auth)).first<{ id: string }>() : null;
    if (!row) return fail(401, "Unknown server key.");
    const b = await body<{ player?: string; achievement?: string }>(req);
    const player = String(b?.player ?? "");
    if (!/^\w{3,16}$/.test(player)) return fail(400, "Bad player name.");
    const ach = await env.DB.prepare("SELECT id, name FROM achievements WHERE server_id = ? AND active = 1 AND (id = ?2 OR lower(name) = lower(?2)) LIMIT 1").bind(row.id, String(b?.achievement ?? "")).first<{ id: string; name: string }>();
    if (!ach) return fail(404, "No such achievement on this server. Create it in Playmn → Dashboard → Stats → Achievements.");
    const r = await env.DB.prepare("INSERT OR IGNORE INTO player_achievements (achievement_id, name_key, name, earned_at) VALUES (?, ?, ?, ?)").bind(ach.id, player.toLowerCase(), player, now()).run();
    return json({ ok: true, new: !!r.meta.changes, achievement: ach.name });
  }
  // The plugin reports which store deliveries it ran.
  if (path === "/plugin/delivered" && method === "POST") {
    const auth = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    const row = auth ? await env.DB.prepare("SELECT id FROM servers WHERE api_key_hash = ?").bind(await sha256(auth)).first<{ id: string }>() : null;
    if (!row) return fail(401, "Unknown server key.");
    const b = await body<{ ids?: string[] }>(req);
    const ids = (b?.ids ?? []).filter((x) => typeof x === "string").slice(0, 100);
    for (const oid of ids) {
      const o = await env.DB.prepare("UPDATE store_orders SET status = 'delivered', delivered_at = ? WHERE id = ? AND server_id = ? AND status = 'paid' RETURNING buyer_id, item_name, number").bind(now(), oid, row.id).first<{ buyer_id: string | null; item_name: string; number: number }>();
      if (o?.buyer_id) await notify(env, o.buyer_id, null, { category: "Servers", title: `${o.item_name} delivered in game`, detail: `Order #ST-${o.number}`, link: "/orders" });
      if (o) await postStoreToDiscord(env, row.id, oid);
    }
    return json({ ok: true });
  }
  // The plugin asks before letting a player join (AsyncPlayerPreLoginEvent).
  if (path === "/plugin/check" && method === "POST") {
    const auth = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    const row = auth ? await env.DB.prepare("SELECT id FROM servers WHERE api_key_hash = ?").bind(await sha256(auth)).first<{ id: string }>() : null;
    if (!row) return fail(401, "Unknown server key.");
    const b = await body<{ name?: string }>(req);
    const name = String(b?.name ?? "");
    if (!/^\w{1,16}$/.test(name)) return fail(400, "Bad player name.");
    const [hit] = await bannedAmong(env, [name], row.id);
    return json(hit ? { banned: true, local: !!hit.local, reason: hit.reason, until: hit.until, message: hit.message } : { banned: false });
  }

  return fail(404, "Not found.");
}

// ---------- Forum ----------

const CATEGORIES = ["general", "announcements", "builds", "help", "suggestions", "lfg", "appeals"];
type Who = "everyone" | "staff" | "off";
const FORUM_DEFAULTS: Record<string, Who> = { general: "everyone", announcements: "staff", builds: "everyone", help: "everyone", suggestions: "everyone", lfg: "everyone", appeals: "everyone" };
const forumConfig = (raw: string | null): Record<string, Who> => {
  let c: Record<string, string> = {};
  try { c = (JSON.parse(raw ?? "{}") as { categories?: Record<string, string> }).categories ?? {}; } catch { /* default */ }
  return Object.fromEntries(CATEGORIES.map((k) => [k, (["everyone", "staff", "off"].includes(c[k]) ? c[k] : FORUM_DEFAULTS[k]) as Who]));
};
type PostOut = {
  id: string; text: string; images: string[]; attach: string | null; at: number; author: string; avatar: string | null; mine: boolean;
  server: { name: string; slug: string; logo: string | null; accent: string } | null; category: string; pinned: boolean; locked: boolean;
  poll: string[] | null; replies: number; reactions: number; canModerate: boolean;
};

/** Owner, the server's team (all-servers or this one), or a Playmn super-admin. No server = super-admin only. */
async function canModerate(env: Env, user: User, serverId: string | null) {
  const admin = await env.DB.prepare("SELECT is_admin FROM users WHERE id = ?").bind(user.id).first<{ is_admin: number }>();
  if (admin?.is_admin) return true;
  if (!serverId) return false;
  const r = await env.DB.prepare(`SELECT 1 FROM servers s WHERE s.id = ?1 AND (s.owner_id = ?2 OR EXISTS (SELECT 1 FROM team_members t WHERE t.owner_id = s.owner_id AND t.user_id = ?2 AND (t.server_id IS NULL OR t.server_id = s.id)))`).bind(serverId, user.id).first();
  return !!r;
}

async function postRows(env: Env, user: User | null, where: string, binds: unknown[], limit: number, order = "p.created_at DESC"): Promise<PostOut[]> {
  const { results } = await env.DB.prepare(`SELECT p.id, p.text, p.images, p.attach, p.created_at AS at, p.category, p.pinned_at, p.locked_at, p.poll, p.server_id,
      u.name AS author, u.discord_id, u.discord_avatar, p.user_id = ? AS mine, s.name AS s_name, s.slug AS s_slug, s.logo AS s_logo, s.accent AS s_accent,
      (SELECT COUNT(*) FROM replies r WHERE r.post_key = p.id) AS replies,
      (SELECT COUNT(*) FROM reactions x WHERE x.target LIKE p.id || ':%') AS reactions
    FROM posts p JOIN users u ON u.id = p.user_id LEFT JOIN servers s ON s.id = p.server_id
    WHERE ${where} ORDER BY ${order} LIMIT ${limit}`).bind(user?.id ?? "", ...binds).all<Record<string, unknown>>();
  const isAdmin = user ? !!(await env.DB.prepare("SELECT is_admin FROM users WHERE id = ?").bind(user.id).first<{ is_admin: number }>())?.is_admin : false;
  const modOf = new Map<string, boolean>();
  if (user && !isAdmin) {
    for (const sid of new Set(results.map((r) => r.server_id).filter(Boolean) as string[])) modOf.set(sid, await canModerate(env, user, sid));
  }
  return results.map((r) => ({
    id: String(r.id), text: String(r.text), images: JSON.parse(String(r.images ?? "[]")), attach: (r.attach as string | null) ?? null, at: Number(r.at),
    author: String(r.author), avatar: avatarOf({ discord_id: r.discord_id as string | null, discord_avatar: r.discord_avatar as string | null }), mine: !!r.mine,
    server: r.s_slug ? { name: String(r.s_name), slug: String(r.s_slug), logo: (r.s_logo as string | null) ?? null, accent: String(r.s_accent) } : null,
    category: String(r.category ?? "general"), pinned: !!r.pinned_at, locked: !!r.locked_at,
    poll: (() => { try { return r.poll ? (JSON.parse(String(r.poll)) as string[]) : null; } catch { return null; } })(),
    replies: Number(r.replies), reactions: Number(r.reactions), canModerate: isAdmin || (!!r.server_id && !!modOf.get(String(r.server_id))),
  }));
}

/** GET /posts?server=<slug>&category=&sort=new|trending|following&before=<ms> — pinned posts first on the first page. */
async function listPosts(env: Env, user: User | null, url: URL) {
  const where: string[] = ["1 = 1"]; const binds: unknown[] = [];
  const slug = url.searchParams.get("server");
  if (slug) { where.push("s.slug = ?"); binds.push(slug); }
  const cat = url.searchParams.get("category");
  if (cat && CATEGORIES.includes(cat)) { where.push("p.category = ?"); binds.push(cat); }
  const sort = url.searchParams.get("sort") ?? "new";
  if (sort === "following") {
    if (!user) return json({ posts: [], more: false });
    // Servers you own, staff on, or have posted in.
    where.push(`p.server_id IN (SELECT id FROM servers WHERE owner_id = ?1x UNION SELECT COALESCE(t.server_id, s2.id) FROM team_members t JOIN servers s2 ON s2.owner_id = t.owner_id WHERE t.user_id = ?1x UNION SELECT server_id FROM posts WHERE user_id = ?1x AND server_id IS NOT NULL)`.replaceAll("?1x", "?"));
    binds.push(user.id, user.id, user.id);
  }
  const before = Number(url.searchParams.get("before")) || 0;
  if (before) { where.push("p.created_at < ?"); binds.push(before); }
  if (sort === "trending") { where.push("p.created_at > ?"); binds.push(now() - 7 * 864e5); }
  // For you: engagement, fading with age (a day-old post needs ~13 more points than a new one).
  if (sort === "foryou") { where.push("p.created_at > ?"); binds.push(now() - 30 * 864e5); }
  const order = sort === "foryou" ? `(replies * 2 + reactions + 1) * 1.0 / ((${now()} - p.created_at) / 3600000.0 + 2) DESC` : sort === "trending" ? "(replies * 2 + reactions) DESC, p.created_at DESC" : (!before && slug ? "p.pinned_at IS NULL, p.pinned_at DESC, p.created_at DESC" : "p.created_at DESC");
  const posts = await postRows(env, user, where.join(" AND "), binds, 21, order);
  return json({ posts: posts.slice(0, 20), more: posts.length > 20 });
}

async function createPost(req: Request, env: Env, user: User) {
  const b = await body<{ server?: string | null; category?: string; text?: string; images?: string[]; attach?: string | null; poll?: string[] }>(req);
  const text = (b?.text ?? "").trim().slice(0, 2000);
  const images = Array.isArray(b?.images) ? b!.images.filter((s) => typeof s === "string" && /^\/(api\/img\/[\w-]+\.jpg|blob\/[0-9a-f]{32}\.(png|jpg))$/.test(s)).slice(0, 4) : [];
  const attach = ["match", "lfg", "poll"].includes(b?.attach ?? "") ? b!.attach! : null;
  const poll = attach === "poll" ? (Array.isArray(b?.poll) ? b!.poll.map((o) => String(o).trim().slice(0, 60)).filter(Boolean) : []) : [];
  if (attach === "poll" && (poll.length < 2 || poll.length > 4 || new Set(poll.map((o) => o.toLowerCase())).size !== poll.length)) return fail(400, "A poll needs 2 to 4 different options.");
  if (!text && !images.length) return fail(400, "Write something first.");
  let category = CATEGORIES.includes(b?.category ?? "") ? b!.category! : attach === "lfg" ? "lfg" : "general";
  const srv = b?.server ? await env.DB.prepare("SELECT id, name, owner_id, forum FROM servers WHERE slug = ? AND suspended_at IS NULL").bind(b.server).first<{ id: string; name: string; owner_id: string; forum: string }>() : null;
  if (b?.server && !srv) return fail(404, "That server isn't on Playmn.");
  if (category === "appeals" && !srv) category = "general";
  if (srv) {
    const who = forumConfig(srv.forum)[category];
    if (who === "off") return fail(400, `${srv.name} doesn't use ${category === "lfg" ? "LFG" : category} posts.`);
    const staff = await canModerate(env, user, srv.id);
    if (who === "staff" && !staff) return fail(403, `Only ${srv.name}'s staff can post there.`);
    // Muted on this server (Admin → Reports) = can't post on its forum either. Appeals stay open.
    const muted = !staff && category !== "appeals" ? await env.DB.prepare("SELECT until FROM server_mutes WHERE server_id = ? AND name_key = ? AND (until IS NULL OR until > ?)").bind(srv.id, user.name.toLowerCase(), now()).first<{ until: number | null }>() : null;
    if (muted) return fail(403, `You're muted on ${srv.name}${muted.until ? ` until ${new Date(muted.until).toISOString().slice(0, 16).replace("T", " ")} UTC` : ""}. You can still post an appeal.`);
  } else if (category === "announcements" && !(await canModerate(env, user, null))) return fail(403, "Pick a server you run to post an announcement.");
  const pid = id();
  await env.DB.prepare("INSERT INTO posts (id, user_id, server, server_id, category, text, images, attach, poll, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(pid, user.id, srv?.name ?? "", srv?.id ?? null, category, text, JSON.stringify(images), attach, poll.length ? JSON.stringify(poll) : null, now()).run();
  await notifyMentions(env, user, text, srv ? `post on ${srv.name}` : "a post", `/p/${pid}`);
  const [post] = await postRows(env, user, "p.id = ?", [pid], 1);
  return json({ post }, 201);
}

/** Sidebar: servers you're part of, then servers with the most posts this month. */
async function forumServers(env: Env, user: User | null) {
  const mine = user ? (await env.DB.prepare(`SELECT DISTINCT s.name, s.slug, s.logo, s.accent FROM servers s WHERE s.suspended_at IS NULL AND (s.owner_id = ?1
      OR s.id IN (SELECT COALESCE(t.server_id, s2.id) FROM team_members t JOIN servers s2 ON s2.owner_id = t.owner_id WHERE t.user_id = ?1)
      OR s.id IN (SELECT server_id FROM posts WHERE user_id = ?1)) LIMIT 8`).bind(user.id).all<{ name: string; slug: string; logo: string | null; accent: string }>()).results : [];
  const { results: active } = await env.DB.prepare(`SELECT s.name, s.slug, s.logo, s.accent, COUNT(*) AS n FROM posts p JOIN servers s ON s.id = p.server_id
    WHERE p.created_at > ? AND s.suspended_at IS NULL GROUP BY s.id ORDER BY n DESC LIMIT 8`).bind(now() - 30 * 864e5).all<{ name: string; slug: string; logo: string | null; accent: string }>();
  const seen = new Set(mine.map((m) => m.slug));
  return json({ mine, active: active.filter((a) => !seen.has(a.slug)).map(({ name, slug, logo, accent }) => ({ name, slug, logo, accent })) });
}

// ---------- Public profiles ----------

type SavedProfile = {
  name?: string; handle?: string; bio?: string; banner?: string | null; bannerColor?: string; avatar?: string;
  links?: Record<string, string>; showOnline?: boolean; featured?: string;
};
const SKIN = "/blob/b10fc9c45160663da0fe5cef7fd93fa4.png";
const BANNER = "/blob/7a8e310191519f54957ac5f25b177bbd.jpg";

async function profileAchievements(env: Env, name: string) {
  const { results } = await env.DB.prepare(`SELECT a.name, a.description, a.icon, s.name AS server, s.slug, pa.earned_at,
      (SELECT COUNT(*) FROM player_achievements x WHERE x.achievement_id = a.id) AS earners,
      (SELECT COUNT(*) FROM player_stats ps WHERE ps.server_id = a.server_id) AS players
    FROM player_achievements pa JOIN achievements a ON a.id = pa.achievement_id JOIN servers s ON s.id = a.server_id
    WHERE pa.name_key = ? AND s.suspended_at IS NULL ORDER BY pa.earned_at DESC LIMIT 24`).bind(name.toLowerCase()).all<{ name: string; description: string; icon: string; server: string; slug: string; earned_at: number; earners: number; players: number }>();
  return results.map((a) => ({ name: a.name, description: a.description, icon: a.icon, server: a.server, slug: a.slug, earnedAt: a.earned_at, rarity: rarity(a.earners, a.players) }));
}

async function publicProfile(env: Env, name: string, viewer: User | null) {
  const u = await env.DB.prepare(`SELECT id, name, created_at, discord_id, discord_name, discord_avatar, discord_banner,
      (SELECT MAX(created_at) FROM sessions s WHERE s.user_id = users.id) AS seen FROM users WHERE name = ?`).bind(name)
    .first<{ id: string; name: string; created_at: number; discord_id: string | null; discord_name: string | null; discord_avatar: string | null; discord_banner: string | null; seen: number | null }>();
  if (!u) return fail(404, "No Playmn player with that name.");
  const kv = await env.DB.prepare("SELECT value FROM user_kv WHERE user_id = ? AND key = 'profile'").bind(u.id).first<{ value: string }>();
  let p: SavedProfile = {};
  try { p = kv ? JSON.parse(kv.value) : {}; } catch { /* keep defaults */ }
  const links = Object.fromEntries(Object.entries(p.links ?? {}).filter(([k, v]) => ["YouTube", "Twitch", "TikTok"].includes(k) && typeof v === "string" && v.trim()).map(([k, v]) => [k, v.trim().slice(0, 120)]));
  const [owned, staffOf, posts] = await Promise.all([
    env.DB.prepare("SELECT name, slug, logo, accent FROM servers WHERE owner_id = ? AND connected_at IS NOT NULL AND hidden = 0 AND suspended_at IS NULL ORDER BY created_at").bind(u.id).all<{ name: string; slug: string; logo: string | null; accent: string }>(),
    env.DB.prepare(`SELECT s.name, s.slug, s.logo, s.accent, t.role FROM team_members t JOIN servers s ON s.owner_id = t.owner_id AND (t.server_id IS NULL OR t.server_id = s.id)
      WHERE t.user_id = ? AND s.connected_at IS NOT NULL AND s.hidden = 0 AND s.suspended_at IS NULL ORDER BY s.name`).bind(u.id).all<{ name: string; slug: string; logo: string | null; accent: string; role: string }>(),
    env.DB.prepare("SELECT id, server, text, created_at AS at FROM posts WHERE user_id = ? ORDER BY created_at DESC LIMIT 5").bind(u.id).all<{ id: string; server: string; text: string; at: number }>(),
  ]);
  const postCount = await env.DB.prepare("SELECT COUNT(*) AS n FROM posts WHERE user_id = ?").bind(u.id).first<{ n: number }>();
  // Minecraft tab: ranked tiers per mode, and servers this name plays on (playtime reported by the plugin).
  const [ranked, played] = await Promise.all([
    env.DB.prepare("SELECT mode, rating, peak, wins, losses FROM ranked_ratings WHERE name_key = ? ORDER BY rating DESC").bind(u.name.toLowerCase()).all<{ mode: string; rating: number; peak: number; wins: number; losses: number }>(),
    env.DB.prepare(`SELECT s.name, s.slug, s.logo, s.accent, ps.playtime, ps.updated_at AS seen FROM player_stats ps JOIN servers s ON s.id = ps.server_id
      WHERE lower(ps.name) = ? AND s.hidden = 0 AND s.suspended_at IS NULL ORDER BY ps.playtime DESC LIMIT 12`).bind(u.name.toLowerCase()).all<{ name: string; slug: string; logo: string | null; accent: string; playtime: number; seen: number }>(),
  ]);
  const online = p.showOnline !== false && !!u.seen && now() - u.seen < 15 * 60_000;
  return json({ profile: {
    name: u.name,
    displayName: (p.name ?? "").trim().slice(0, 32) || u.name,
    handle: (p.handle ?? "").replace(/[^a-z0-9_]/g, "").slice(0, 20) || u.name.toLowerCase(),
    bio: (p.bio ?? "").slice(0, 160),
    links,
    avatar: p.avatar || avatarOf(u) || SKIN,
    banner: p.banner === null ? null : p.banner || discordImage("banners", u.discord_id, u.discord_banner, 600) || BANNER,
    bannerColor: p.bannerColor ?? "#1E2A4A",
    discord: u.discord_name,
    joinedAt: u.created_at,
    online,
    servers: [
      ...owned.results.map((sv) => ({ ...sv, role: "Owner" })),
      ...staffOf.results.filter((sv) => !owned.results.some((o) => o.slug === sv.slug)),
    ],
    posts: posts.results,
    postCount: postCount?.n ?? 0,
    ranked: ranked.results.map((x) => ({ ...x, tier: tierOf(x.rating) })),
    played: played.results.map((x) => ({ ...x, hours: Math.round(x.playtime / 3600) })),
    achievements: await profileAchievements(env, u.name),
    you: viewer?.id === u.id,
  } });
}

// ---------- Team ----------

const ROLES = ["Admin", "Moderator", "Builder"];

async function team(req: Request, env: Env, owner: User, path: string, method: string): Promise<Response> {
  const lastSeen = "(SELECT MAX(created_at) FROM sessions s WHERE s.user_id = u.id)";
  if (path === "/owner/team" && method === "GET") {
    const me = await env.DB.prepare(`SELECT u.id, u.name, u.discord_id, u.discord_avatar, ${lastSeen} AS seen FROM users u WHERE u.id = ?`).bind(owner.id)
      .first<{ id: string; name: string; discord_id: string | null; discord_avatar: string | null; seen: number | null }>();
    const { results } = await env.DB.prepare(`SELECT u.id, u.name, u.discord_id, u.discord_avatar, t.role, t.server_id, srv.name AS server_name, ${lastSeen} AS seen
      FROM team_members t JOIN users u ON u.id = t.user_id LEFT JOIN servers srv ON srv.id = t.server_id WHERE t.owner_id = ? ORDER BY t.added_at`)
      .bind(owner.id).all<{ id: string; name: string; discord_id: string | null; discord_avatar: string | null; role: string; server_id: string | null; server_name: string | null; seen: number | null }>();
    return json({ members: [
      { id: me!.id, name: me!.name, avatar: avatarOf(me!), role: "Owner", serverId: null, access: "Everything", lastSeen: me!.seen, you: true },
      ...results.map((m) => ({ id: m.id, name: m.name, avatar: avatarOf(m), role: m.role, serverId: m.server_id, access: m.server_name ?? "All servers", lastSeen: m.seen, you: false })),
    ] });
  }
  const checkServer = async (serverId: string | null | undefined) =>
    !serverId || !!(await env.DB.prepare("SELECT 1 FROM servers WHERE id = ? AND owner_id = ?").bind(serverId, owner.id).first());
  if (path === "/owner/team" && method === "POST") {
    const b = await body<{ who?: string; role?: string; serverId?: string | null }>(req);
    const who = (b?.who ?? "").trim().replace(/^@/, "");
    if (!who) return fail(400, "Enter a Playmn name or Discord username.");
    if (!ROLES.includes(b?.role ?? "")) return fail(400, "Pick a role.");
    if (!(await checkServer(b?.serverId))) return fail(400, "Unknown server.");
    const member = await env.DB.prepare("SELECT id, name FROM users WHERE name = ? OR discord_name = ? COLLATE NOCASE LIMIT 1").bind(who, who).first<User>();
    if (!member) return fail(404, `No Playmn account for "${who}". They need to sign in to Playmn once first.`);
    if (member.id === owner.id) return fail(400, "You're the owner already.");
    const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM team_members WHERE owner_id = ?").bind(owner.id).first<{ n: number }>();
    const existing = await env.DB.prepare("SELECT 1 FROM team_members WHERE owner_id = ? AND user_id = ?").bind(owner.id, member.id).first();
    const plan = await userPlan(env, owner.id);
    // Seats include the owner.
    if (!existing && (count?.n ?? 0) + 1 >= plan.limits.seats) return fail(403, `Your ${PLAN_NAME[plan.key]} plan has ${plan.limits.seats} staff seats (you included). Upgrade in Billing for more.`);
    await env.DB.prepare("INSERT INTO team_members (owner_id, user_id, role, server_id, added_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(owner_id, user_id) DO UPDATE SET role = excluded.role, server_id = excluded.server_id")
      .bind(owner.id, member.id, b!.role, b?.serverId || null, now()).run();
    const where = b?.serverId ? (await env.DB.prepare("SELECT name FROM servers WHERE id = ?").bind(b.serverId).first<{ name: string }>())?.name : "all their servers";
    await notify(env, member.id, owner.id, { category: "Servers", title: `${owner.name} added you to their team`, detail: `${b!.role} · ${where}`, link: "/owner" });
    return json({ ok: true }, 201);
  }
  const one = path.match(/^\/owner\/team\/([\w-]+)$/);
  if (one && method === "PATCH") {
    const b = await body<{ role?: string; serverId?: string | null }>(req);
    if (b?.role !== undefined && !ROLES.includes(b.role)) return fail(400, "Pick a role.");
    if (b?.serverId !== undefined && !(await checkServer(b.serverId))) return fail(400, "Unknown server.");
    await env.DB.prepare("UPDATE team_members SET role = COALESCE(?, role), server_id = CASE WHEN ? THEN ? ELSE server_id END WHERE owner_id = ? AND user_id = ?")
      .bind(b?.role ?? null, b?.serverId !== undefined ? 1 : 0, b?.serverId || null, owner.id, one[1]).run();
    return json({ ok: true });
  }
  if (one && method === "DELETE") {
    await env.DB.prepare("DELETE FROM team_members WHERE owner_id = ? AND user_id = ?").bind(owner.id, one[1]).run();
    return json({ ok: true });
  }
  return fail(404, "Not found.");
}

// ---------- Notifications ----------

type NotifyInput = { category: "Forum" | "Servers" | "Ranked" | "Achievements"; title: string; detail?: string; link: string; dedupe?: string };

/** Adds a notification for a user (never for yourself; dedupe keys are kept once). */
async function notify(env: Env, userId: string | null | undefined, actorId: string | null, n: NotifyInput) {
  if (!userId || userId === actorId) return;
  await env.DB.prepare("INSERT OR IGNORE INTO notifications (id, user_id, category, title, detail, link, dedupe, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id(), userId, n.category, n.title.slice(0, 140), (n.detail ?? "").slice(0, 200), n.link, n.dedupe ?? null, now()).run();
}

/** Notifies each @Name mentioned in a text (up to 5 people). */
async function notifyMentions(env: Env, actor: User, text: string, where: string, link: string, skip: (string | undefined)[] = []) {
  const names = [...new Set([...text.matchAll(/@([A-Za-z0-9_]{3,16})/g)].map((m) => m[1].toLowerCase()))].slice(0, 5);
  for (const name of names) {
    const u = await env.DB.prepare("SELECT id FROM users WHERE name = ?").bind(name).first<{ id: string }>();
    if (u && skip.includes(u.id)) continue; // already told about this (e.g. the reply itself)
    await notify(env, u?.id, actor.id, { category: "Forum", title: `${actor.name} mentioned you`, detail: `"${text.slice(0, 80)}" · ${where}`, link });
  }
}

/** The author of a network post, if the key is a real post id. */
async function postAuthor(env: Env, postKey: string) {
  return env.DB.prepare("SELECT user_id, text FROM posts WHERE id = ?").bind(postKey).first<{ user_id: string; text: string }>();
}

// ---------- Direct messages ----------

async function dm(req: Request, env: Env, user: User, path: string, method: string, url: URL): Promise<Response> {
  // Conversations with the other person, last message and unread count.
  if (path === "/dm" && method === "GET") {
    const { results } = await env.DB.prepare(`
      SELECT t.id, t.accepted, t.started_by, t.last_at, o.id AS other_id, o.name AS other_name, o.discord_id, o.discord_avatar,
        (SELECT text FROM dm_messages m WHERE m.thread_id = t.id ORDER BY created_at DESC LIMIT 1) AS last_text,
        (SELECT from_user FROM dm_messages m WHERE m.thread_id = t.id ORDER BY created_at DESC LIMIT 1) AS last_from,
        (SELECT COUNT(*) FROM dm_messages m WHERE m.thread_id = t.id AND m.from_user != ?1
           AND m.created_at > COALESCE((SELECT read_at FROM dm_reads r WHERE r.thread_id = t.id AND r.user_id = ?1), 0)) AS unread
      FROM dm_threads t JOIN users o ON o.id = CASE WHEN t.user_a = ?1 THEN t.user_b ELSE t.user_a END
      WHERE t.user_a = ?1 OR t.user_b = ?1 ORDER BY t.last_at DESC LIMIT 100`).bind(user.id).all<{
        id: string; accepted: number; started_by: string; last_at: number; other_id: string; other_name: string;
        last_text: string | null; last_from: string | null; unread: number; discord_id: string | null; discord_avatar: string | null }>();
    return json({ threads: results.map((t) => ({
      id: t.id, with: t.other_name, avatar: avatarOf(t), lastText: t.last_text ?? "", lastFromMe: t.last_from === user.id, lastAt: t.last_at,
      unread: t.unread, request: !t.accepted && t.started_by !== user.id,
    })) });
  }
  // Start (or find) a conversation with a player by name.
  if (path === "/dm" && method === "POST") {
    const muted = await mutedFail(env, user); if (muted) return muted;
    const b = await body<{ to?: string; text?: string }>(req);
    const other = b?.to ? await env.DB.prepare("SELECT id, name FROM users WHERE name = ?").bind(b.to.trim()).first<User>() : null;
    if (!other) return fail(404, "No Playmn player with that name.");
    if (other.id === user.id) return fail(400, "That's you.");
    const [a, z] = [user.id, other.id].sort();
    let thread = await env.DB.prepare("SELECT id FROM dm_threads WHERE user_a = ? AND user_b = ?").bind(a, z).first<{ id: string }>();
    if (!thread) {
      thread = { id: id() };
      await env.DB.prepare("INSERT INTO dm_threads (id, user_a, user_b, started_by, accepted, last_at, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)")
        .bind(thread.id, a, z, user.id, now(), now()).run();
    }
    if (b?.text?.trim()) await sendDm(env, user, thread.id, b.text);
    return json({ thread: { id: thread.id, with: other.name } }, 201);
  }
  const t = path.match(/^\/dm\/([\w-]+)(\/(messages|read|accept))?$/);
  if (!t) return fail(404, "Not found.");
  const thread = await env.DB.prepare("SELECT * FROM dm_threads WHERE id = ? AND (user_a = ? OR user_b = ?)").bind(t[1], user.id, user.id)
    .first<{ id: string; user_a: string; user_b: string; started_by: string; accepted: number }>();
  if (!thread) return fail(404, "Conversation not found.");
  const sub = t[3];
  if (sub === "messages" && method === "GET") {
    const since = Number(url.searchParams.get("since") ?? 0) || 0;
    const { results } = await env.DB.prepare("SELECT id, from_user, text, created_at FROM dm_messages WHERE thread_id = ? AND created_at > ? ORDER BY created_at LIMIT 200")
      .bind(thread.id, since).all<{ id: string; from_user: string; text: string; created_at: number }>();
    const otherId = thread.user_a === user.id ? thread.user_b : thread.user_a;
    const seen = await env.DB.prepare("SELECT read_at FROM dm_reads WHERE thread_id = ? AND user_id = ?").bind(thread.id, otherId).first<{ read_at: number }>();
    return json({
      messages: results.map((m) => ({ id: m.id, mine: m.from_user === user.id, text: m.text, at: m.created_at })),
      otherReadAt: seen?.read_at ?? 0,
      request: !thread.accepted && thread.started_by !== user.id,
    });
  }
  if (sub === "messages" && method === "POST") {
    const muted = await mutedFail(env, user); if (muted) return muted;
    const b = await body<{ text?: string }>(req);
    if (!b?.text?.trim()) return fail(400, "Write a message first.");
    // Replying to a request accepts it.
    if (!thread.accepted && thread.started_by !== user.id) await env.DB.prepare("UPDATE dm_threads SET accepted = 1 WHERE id = ?").bind(thread.id).run();
    const message = await sendDm(env, user, thread.id, b.text);
    return json({ message }, 201);
  }
  if (sub === "read" && method === "POST") {
    await env.DB.prepare("INSERT INTO dm_reads (thread_id, user_id, read_at) VALUES (?, ?, ?) ON CONFLICT(thread_id, user_id) DO UPDATE SET read_at = excluded.read_at")
      .bind(thread.id, user.id, now()).run();
    return json({ ok: true });
  }
  if (sub === "accept" && method === "POST") {
    await env.DB.prepare("UPDATE dm_threads SET accepted = 1 WHERE id = ?").bind(thread.id).run();
    return json({ ok: true });
  }
  return fail(404, "Not found.");
}

async function sendDm(env: Env, user: User, threadId: string, text: string) {
  const message = { id: id(), mine: true, text: text.trim().slice(0, 2000), at: now() };
  await env.DB.batch([
    env.DB.prepare("INSERT INTO dm_messages (id, thread_id, from_user, text, created_at) VALUES (?, ?, ?, ?, ?)").bind(message.id, threadId, user.id, message.text, message.at),
    env.DB.prepare("UPDATE dm_threads SET last_at = ? WHERE id = ?").bind(message.at, threadId),
    env.DB.prepare("INSERT INTO dm_reads (thread_id, user_id, read_at) VALUES (?, ?, ?) ON CONFLICT(thread_id, user_id) DO UPDATE SET read_at = excluded.read_at").bind(threadId, user.id, message.at),
  ]);
  return message;
}

// ---------- Discord ----------

/** Discord CDN URL for an avatar/banner hash (animated ones start with a_). */
function discordImage(kind: "avatars" | "banners", discordId: string | null, hash: string | null, size: number) {
  if (!discordId || !hash) return null;
  return `https://cdn.discordapp.com/${kind}/${discordId}/${hash}.${hash.startsWith("a_") ? "gif" : "png"}?size=${size}`;
}
const avatarOf = (r: { discord_id?: string | null; discord_avatar?: string | null }) => discordImage("avatars", r.discord_id ?? null, r.discord_avatar ?? null, 128);

const DISCORD = "https://discord.com";
const OAUTH_COOKIE = "pm_oauth";

/** Same-site path to return to after sign-in (never another origin). */
function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next.slice(0, 200) : "/";
}

function discordRedirectUri(url: URL) {
  return `${url.origin}/api/auth/discord/callback`;
}

function backTo(url: URL, path: string, cookies: string[] = []) {
  const headers = new Headers({ location: new URL(path, url.origin).toString() });
  cookies.forEach((c) => headers.append("set-cookie", c));
  return new Response(null, { status: 302, headers });
}

async function discordStart(req: Request, env: Env, url: URL) {
  const next = safeNext(url.searchParams.get("next"));
  if (!env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) return backTo(url, "/logins?error=discord-not-configured");
  const state = hex(crypto.getRandomValues(new Uint8Array(16)));
  const secure = url.protocol === "https:" ? "; Secure" : "";
  const authorize = new URL(`${DISCORD}/oauth2/authorize`);
  authorize.search = new URLSearchParams({
    client_id: env.DISCORD_CLIENT_ID, response_type: "code", scope: "identify",
    redirect_uri: discordRedirectUri(url), state, prompt: "none",
  }).toString();
  const headers = new Headers({ location: authorize.toString() });
  headers.append("set-cookie", `${OAUTH_COOKIE}=${state}.${encodeURIComponent(next)}; Path=/api/auth/discord; HttpOnly; SameSite=Lax; Max-Age=600${secure}`);
  return new Response(null, { status: 302, headers });
}

async function discordCallback(req: Request, env: Env, url: URL) {
  const clear = `${OAUTH_COOKIE}=; Path=/api/auth/discord; HttpOnly; SameSite=Lax; Max-Age=0`;
  const saved = cookie(req, OAUTH_COOKIE) ?? "";
  const [state, nextEnc = ""] = saved.split(".");
  const next = safeNext(decodeURIComponent(nextEnc));
  if (url.searchParams.get("error")) return backTo(url, "/logins?error=discord-cancelled", [clear]);
  if (!state || state !== url.searchParams.get("state")) return backTo(url, "/logins?error=discord-state", [clear]);
  const code = url.searchParams.get("code");
  if (!code || !env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) return backTo(url, "/logins?error=discord-failed", [clear]);

  // Exchange the code, then read who signed in.
  try {
    return await discordFinish(req, env, url, code, next, clear);
  } catch (e) {
    console.error("discord sign-in", e);
    return backTo(url, "/logins?error=discord-failed", [clear]);
  }
}

async function discordFinish(req: Request, env: Env, url: URL, code: string, next: string, clear: string) {
  const tokenRes = await fetch(`${DISCORD}/api/oauth2/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code", code, redirect_uri: discordRedirectUri(url),
      client_id: env.DISCORD_CLIENT_ID!, client_secret: env.DISCORD_CLIENT_SECRET!,
    }),
  });
  if (!tokenRes.ok) return backTo(url, "/logins?error=discord-failed", [clear]);
  const { access_token } = (await tokenRes.json()) as { access_token: string };
  const meRes = await fetch(`${DISCORD}/api/users/@me`, { headers: { authorization: `Bearer ${access_token}` } });
  if (!meRes.ok) return backTo(url, "/logins?error=discord-failed", [clear]);
  const d = (await meRes.json()) as { id: string; username: string; global_name?: string | null; avatar?: string | null; banner?: string | null };

  const owner = await env.DB.prepare("SELECT id, name FROM users WHERE discord_id = ?").bind(d.id).first<User>();
  const signedIn = await currentUser(req, env);

  // Signed in already: link Discord to this account.
  if (signedIn) {
    if (owner && owner.id !== signedIn.id) return backTo(url, `${next}${next.includes("?") ? "&" : "?"}error=discord-taken`, [clear]);
    await env.DB.prepare("UPDATE users SET discord_id = ?, discord_name = ?, discord_avatar = ?, discord_banner = ? WHERE id = ?")
      .bind(d.id, d.username, d.avatar ?? null, d.banner ?? null, signedIn.id).run();
    return backTo(url, next, [clear]);
  }

  // Returning Discord user, or a new account named after their Discord name.
  let user = owner;
  if (!user) {
    const base = (d.username.replace(/[^A-Za-z0-9_]/g, "") || "player").slice(0, 12).padEnd(3, "_");
    let name = base;
    for (let i = 2; await env.DB.prepare("SELECT 1 FROM users WHERE name = ?").bind(name).first(); i++) name = `${base}${i}`.slice(0, 16);
    user = { id: id(), name };
    await env.DB.prepare("INSERT INTO users (id, name, pw_hash, pw_salt, created_at, discord_id, discord_name, discord_avatar, discord_banner) VALUES (?, ?, '', '', ?, ?, ?, ?, ?)")
      .bind(user.id, name, now(), d.id, d.username, d.avatar ?? null, d.banner ?? null).run();
  } else {
    // Keep the pictures current each time they sign in with Discord.
    await env.DB.prepare("UPDATE users SET discord_name = ?, discord_avatar = ?, discord_banner = ? WHERE id = ?").bind(d.username, d.avatar ?? null, d.banner ?? null, user.id).run();
  }
  if (await banMessage(env, user.id)) return backTo(url, `/logins?error=banned`, [clear]);
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.prepare("INSERT INTO sessions (token, user_id, created_at, expires_at, ua) VALUES (?, ?, ?, ?, ?)")
    .bind(token, user.id, now(), now() + SESSION_DAYS * 86400_000, (req.headers.get("user-agent") ?? "").slice(0, 200)).run();
  return backTo(url, next !== "/" ? next : "/network", [clear, sessionCookie(token, SESSION_DAYS * 86400, req)]);
}

// ---------- servers ----------

type ServerRow = {
  id: string; name: string; slug: string; accent: string; logo: string | null; game_address: string | null;
  platform: string | null; version: string | null; connected_at: number | null; last_seen_at: number | null; players_online: number;
  tags: string; description: string; created_at: number; boards: string; safety: string;
  hidden: number; suspended_at: number | null; verified_at: number | null };
const SERVER_COLS = "id, name, slug, accent, logo, game_address, platform, version, connected_at, last_seen_at, players_online, tags, description, created_at, hidden, suspended_at, verified_at, boards, safety";
const GENRES = ["Survival", "PvP", "SMP", "Skyblock", "Bedwars", "Faction", "Economy", "Minigames", "Creative", "Practice"];
const RESERVED = new Set(["www", "api", "app", "admin", "mc", "play", "playmn", "support", "help", "status", "mail", "orders"]);
const ACCENTS = ["#4F5BEA", "#10B981", "#EF4444", "#8B5CF6", "#F59E0B", "#EDEDEF"];

function publicServer(r: ServerRow) {
  // A server counts as online if the plugin checked in within the last 2 minutes.
  const online = !!r.last_seen_at && now() - r.last_seen_at < 120_000;
  return {
    id: r.id, name: r.name, slug: r.slug, accent: r.accent, logo: r.logo, gameAddress: r.game_address,
    platform: r.platform, version: r.version, connected: !!r.connected_at, online, playersOnline: online ? r.players_online : 0,
    tags: JSON.parse(r.tags || "[]") as string[], description: r.description, createdAt: r.created_at,
    verified: !!r.verified_at, hidden: !!r.hidden, suspended: !!r.suspended_at, boards: parseBoards(r.boards), safe: safeBadge(r.safety),
  };
}
/** Up to 3 genres from the known list. */
function validTags(tags: unknown): string[] {
  return Array.isArray(tags) ? [...new Set(tags.filter((t): t is string => GENRES.includes(t as string)))].slice(0, 3) : [];
}
function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);
}
function validAccent(a?: string) {
  return a && ACCENTS.includes(a.toUpperCase()) ? a.toUpperCase() : ACCENTS[0];
}
function validLogo(logo?: string | null): string | null | false {
  if (!logo) return null;
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(logo) || logo.length > 280_000) return false;
  return logo;
}
function randomCode(n: number) {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O, 1/I
  return [...crypto.getRandomValues(new Uint8Array(n))].map((b) => alphabet[b % alphabet.length]).join("");
}
async function sha256(s: string) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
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

// ---------- Seasons ----------
type SeasonRow = { id: string; server_id: string; name: string; mode: string; starts_at: number | null; ends_at: number | null; open_ended: number; resets: string; rewards: string; on_calendar: number; announced: number; ended_at: number | null; created_at: number };
const SEASON_COLS = "x.id, x.server_id, x.name, x.mode, x.starts_at, x.ends_at, x.open_ended, x.resets, x.rewards, x.on_calendar, x.announced, x.ended_at, x.created_at";
const RESETS = ["Map", "Economy", "Ranks", "Ranked rating"];
function seasonStatus(r: SeasonRow) {
  const t = now();
  if (!r.announced) return "Draft";
  if (r.ended_at && r.ended_at <= t) return "Ended";
  if (r.ends_at && r.ends_at <= t) return "Ended";
  if (r.starts_at && r.starts_at <= t) return "Live";
  return "Coming soon";
}
function seasonOut(r: SeasonRow) {
  let resets: string[] = [];
  try { resets = JSON.parse(r.resets); } catch { /* keep empty */ }
  return { id: r.id, serverId: r.server_id, name: r.name, mode: r.mode, startsAt: r.starts_at, endsAt: r.ended_at ?? r.ends_at, openEnded: !!r.open_ended && !r.ended_at,
    resets, rewards: r.rewards, onCalendar: !!r.on_calendar, status: seasonStatus(r) };
}
type SeasonInput = { serverId?: string; name?: string; mode?: string; startsAt?: number | null; endsAt?: number | null; openEnded?: boolean; resets?: string[]; rewards?: string; onCalendar?: boolean; announce?: boolean };
function seasonFields(b: SeasonInput) {
  const name = (b.name ?? "").trim().slice(0, 40);
  if (name.length < 2) return "Give the season a name.";
  const okDate = (d: unknown) => d == null || (typeof d === "number" && d > 1e12 && d < 4e12);
  if (!okDate(b.startsAt) || !okDate(b.endsAt)) return "Pick a valid date.";
  if (b.startsAt && b.endsAt && b.endsAt <= b.startsAt) return "The end has to be after the start.";
  return { name, mode: (b.mode ?? "").trim().slice(0, 30), starts_at: b.startsAt ?? null, ends_at: b.openEnded ? null : b.endsAt ?? null,
    open_ended: b.openEnded ? 1 : 0, resets: JSON.stringify((b.resets ?? []).filter((x) => RESETS.includes(x))), rewards: (b.rewards ?? "").trim().slice(0, 120), on_calendar: b.onCalendar === false ? 0 : 1 };
}
async function ownerSeasons(req: Request, env: Env, user: User, path: string, method: string): Promise<Response> {
  if (path === "/owner/seasons" && method === "GET") {
    const { results } = await env.DB.prepare(`SELECT ${SEASON_COLS}, s.name AS server FROM seasons x JOIN servers s ON s.id = x.server_id WHERE s.owner_id = ? ORDER BY x.created_at DESC`)
      .bind(user.id).all<SeasonRow & { server: string }>();
    return json({ seasons: results.map((r) => ({ ...seasonOut(r), server: r.server })) });
  }
  if (path === "/owner/seasons" && method === "POST") {
    const b = (await body<SeasonInput>(req)) ?? {};
    const srv = await env.DB.prepare("SELECT id FROM servers WHERE id = ? AND owner_id = ?").bind(b.serverId ?? "", user.id).first();
    if (!srv) return fail(400, "Pick one of your servers.");
    const f = seasonFields(b);
    if (typeof f === "string") return fail(400, f);
    const sid = id();
    await env.DB.prepare("INSERT INTO seasons (id, server_id, name, mode, starts_at, ends_at, open_ended, resets, rewards, on_calendar, announced, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(sid, b.serverId, f.name, f.mode, f.starts_at, f.ends_at, f.open_ended, f.resets, f.rewards, f.on_calendar, b.announce ? 1 : 0, now()).run();
    if (b.announce) await postSeasonToDiscord(env, b.serverId!, f.name, f.mode, f.starts_at, f.rewards);
    return json({ id: sid }, 201);
  }
  const one = path.match(/^\/owner\/seasons\/([\w-]+)(\/end)?$/);
  if (!one) return fail(404, "Not found.");
  const row = await env.DB.prepare(`SELECT ${SEASON_COLS} FROM seasons x JOIN servers s ON s.id = x.server_id WHERE x.id = ? AND s.owner_id = ?`).bind(one[1], user.id).first<SeasonRow>();
  if (!row) return fail(404, "Season not found.");
  if (one[2] && method === "POST") {
    await env.DB.prepare("UPDATE seasons SET ended_at = ? WHERE id = ?").bind(now(), row.id).run();
    return json({ ok: true });
  }
  if (method === "PATCH") {
    const b = (await body<SeasonInput>(req)) ?? {};
    const f = seasonFields(b);
    if (typeof f === "string") return fail(400, f);
    await env.DB.prepare("UPDATE seasons SET name = ?, mode = ?, starts_at = ?, ends_at = ?, open_ended = ?, resets = ?, rewards = ?, on_calendar = ?, announced = MAX(announced, ?) WHERE id = ?")
      .bind(f.name, f.mode, f.starts_at, f.ends_at, f.open_ended, f.resets, f.rewards, f.on_calendar, b.announce ? 1 : 0, row.id).run();
    if (b.announce && !row.announced) await postSeasonToDiscord(env, row.server_id, f.name, f.mode, f.starts_at, f.rewards);
    return json({ ok: true });
  }
  if (method === "DELETE") {
    await env.DB.prepare("DELETE FROM seasons WHERE id = ?").bind(row.id).run();
    return json({ ok: true });
  }
  return fail(405, "Method not allowed.");
}

// ---------- Events ----------
type EventRow = { winner?: string | null; rounds?: number; id: string; server_id: string; name: string; mode: string; format: string; players: number; match: string; team_size: string; signups_close: number | null; starts_at: number; min_tier: string; on_network: number; prizes: string; published: number; ended_at: number | null; created_at: number };
const EVENT_COLS = "e.winner, e.rounds, e.id, e.server_id, e.name, e.mode, e.format, e.players, e.match, e.team_size, e.signups_close, e.starts_at, e.min_tier, e.on_network, e.prizes, e.published, e.ended_at, e.created_at";
const EVENT_OPTIONS = {
  mode: ["Sword", "Axe", "Crystal", "UHC", "Pot", "Mace"], format: ["Single elimination", "Double elimination", "Round robin"],
  players: [8, 16, 32, 64, 128], match: ["Best of 1", "Best of 3", "Best of 5"], team: ["1v1", "2v2", "3v3", "4v4"],
  tier: ["", "LT5 or higher", "LT4 or higher", "LT3 or higher", "LT2 or higher", "HT1 only"],
};
function eventStatus(r: EventRow) {
  if (!r.published) return "Draft";
  if (r.ended_at) return "Ended";
  return r.starts_at <= now() ? "Live" : "Upcoming";
}
function eventOut(r: EventRow) {
  let prizes: string[] = [];
  try { prizes = JSON.parse(r.prizes); } catch { /* keep empty */ }
  return { id: r.id, serverId: r.server_id, name: r.name, mode: r.mode, format: r.format, players: r.players, match: r.match, teamSize: r.team_size,
    signupsClose: r.signups_close, startsAt: r.starts_at, minTier: r.min_tier, onNetwork: !!r.on_network, prizes, status: eventStatus(r), winner: r.winner ?? null, rounds: r.rounds ?? 0 };
}
type EventInput = { serverId?: string; name?: string; mode?: string; format?: string; players?: number; match?: string; teamSize?: string; signupsClose?: number | null; startsAt?: number; minTier?: string; onNetwork?: boolean; prizes?: string[]; publish?: boolean };
function eventFields(b: EventInput) {
  const O = EVENT_OPTIONS;
  const name = (b.name ?? "").trim().slice(0, 40);
  if (name.length < 2) return "Give the event a name.";
  if (!O.mode.includes(b.mode ?? "") || !O.format.includes(b.format ?? "") || !O.players.includes(b.players ?? 0) || !O.match.includes(b.match ?? "") || !O.team.includes(b.teamSize ?? "") || !O.tier.includes(b.minTier ?? "")) return "Pick an option for every field.";
  const ok = (d: unknown) => typeof d === "number" && d > 1e12 && d < 4e12;
  if (!ok(b.startsAt)) return "Pick when it starts.";
  if (b.signupsClose != null && (!ok(b.signupsClose) || b.signupsClose > (b.startsAt as number))) return "Sign-ups have to close before it starts.";
  const prizes = (b.prizes ?? []).slice(0, 3).map((x) => String(x).trim().slice(0, 60));
  return { name, mode: b.mode!, format: b.format!, players: b.players!, match: b.match!, team_size: b.teamSize!, signups_close: b.signupsClose ?? null, starts_at: b.startsAt as number,
    min_tier: b.minTier ?? "", on_network: b.onNetwork === false ? 0 : 1, prizes: JSON.stringify(prizes) };
}
async function ownerEvents(req: Request, env: Env, user: User, path: string, method: string): Promise<Response> {
  if (path === "/owner/events" && method === "GET") {
    const { results } = await env.DB.prepare(`SELECT ${EVENT_COLS}, s.name AS server, (SELECT COUNT(*) FROM event_registrations r WHERE r.event_id = e.id) AS registered
      FROM events e JOIN servers s ON s.id = e.server_id WHERE s.owner_id = ? ORDER BY e.starts_at DESC`).bind(user.id).all<EventRow & { server: string; registered: number }>();
    return json({ events: results.map((r) => ({ ...eventOut(r), server: r.server, registered: r.registered })) });
  }
  if (path === "/owner/events" && method === "POST") {
    const b = (await body<EventInput>(req)) ?? {};
    const srv = await env.DB.prepare("SELECT id FROM servers WHERE id = ? AND owner_id = ?").bind(b.serverId ?? "", user.id).first();
    if (!srv) return fail(400, "Pick one of your servers.");
    const f = eventFields(b);
    if (typeof f === "string") return fail(400, f);
    const eid = id();
    await env.DB.prepare("INSERT INTO events (id, server_id, name, mode, format, players, match, team_size, signups_close, starts_at, min_tier, on_network, prizes, published, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(eid, b.serverId, f.name, f.mode, f.format, f.players, f.match, f.team_size, f.signups_close, f.starts_at, f.min_tier, f.on_network, f.prizes, b.publish ? 1 : 0, now()).run();
    if (b.publish) await postEventToDiscord(env, b.serverId!, f.name, f.starts_at, `${f.team_size} · ${f.match} · ${f.format}`, JSON.parse(f.prizes) as string[]);
    return json({ id: eid }, 201);
  }
  const bk = path.match(/^\/owner\/events\/([\w-]+)\/bracket(?:\/([\w-]+))?$/);
  if (bk) return ownerBracket(req, env, user, bk[1], bk[2], method);
  const one = path.match(/^\/owner\/events\/([\w-]+)(\/end)?$/);
  if (!one) return fail(404, "Not found.");
  const row = await env.DB.prepare(`SELECT ${EVENT_COLS} FROM events e JOIN servers s ON s.id = e.server_id WHERE e.id = ? AND s.owner_id = ?`).bind(one[1], user.id).first<EventRow>();
  if (!row) return fail(404, "Event not found.");
  if (one[2] && method === "POST") {
    await env.DB.prepare("UPDATE events SET ended_at = ? WHERE id = ?").bind(now(), row.id).run();
    return json({ ok: true });
  }
  if (method === "PATCH") {
    const b2 = (await body<EventInput>(req)) ?? {};
    const f = eventFields(b2);
    if (typeof f === "string") return fail(400, f);
    await env.DB.prepare("UPDATE events SET name = ?, mode = ?, format = ?, players = ?, match = ?, team_size = ?, signups_close = ?, starts_at = ?, min_tier = ?, on_network = ?, prizes = ?, published = MAX(published, ?) WHERE id = ?")
      .bind(f.name, f.mode, f.format, f.players, f.match, f.team_size, f.signups_close, f.starts_at, f.min_tier, f.on_network, f.prizes, b2.publish ? 1 : 0, row.id).run();
    if (b2.publish && !row.published) await postEventToDiscord(env, row.server_id, f.name, f.starts_at, `${f.team_size} · ${f.match} · ${f.format}`, JSON.parse(f.prizes) as string[]);
    return json({ ok: true });
  }
  if (method === "DELETE") {
    await env.DB.prepare("DELETE FROM events WHERE id = ?").bind(row.id).run();
    return json({ ok: true });
  }
  return fail(405, "Method not allowed.");
}

// ---------- Super-admin (users.is_admin, granted only directly in the database) ----------
async function admin(req: Request, env: Env, user: User | null, path: string, method: string, url: URL): Promise<Response> {
  if (!user) return fail(401, "Sign in first.");
  const me = await env.DB.prepare("SELECT is_admin FROM users WHERE id = ?").bind(user.id).first<{ is_admin: number }>();
  if (!me?.is_admin) return fail(403, "Playmn admins only.");
  if (path === "/admin/overview" && method === "GET") {
    const n = async (sql: string, ...b: unknown[]) => (await env.DB.prepare(sql).bind(...b).first<{ n: number }>())?.n ?? 0;
    const day = now() - 864e5;
    return json({
      users: await n("SELECT COUNT(*) AS n FROM users"), newUsers: await n("SELECT COUNT(*) AS n FROM users WHERE created_at > ?", day),
      servers: await n("SELECT COUNT(*) AS n FROM servers WHERE connected_at IS NOT NULL"), online: await n("SELECT COUNT(*) AS n FROM servers WHERE last_seen_at > ?", now() - 120_000),
      players: await n("SELECT COALESCE(SUM(players_online), 0) AS n FROM servers WHERE last_seen_at > ?", now() - 120_000),
      posts: await n("SELECT COUNT(*) AS n FROM posts WHERE created_at > ?", day),
      banned: await n("SELECT COUNT(*) AS n FROM users WHERE banned_at IS NOT NULL AND (banned_until IS NULL OR banned_until > ?)", now()),
      newServers: await n("SELECT COUNT(*) AS n FROM servers WHERE created_at > ?", now() - 30 * 864e5),
      verified: await n("SELECT COUNT(*) AS n FROM servers WHERE verified_at IS NOT NULL"),
      reports: await n("SELECT COUNT(DISTINCT kind || target_id) AS n FROM reports WHERE status = 'open'"),
      flagged: await n("SELECT COUNT(*) AS n FROM ranked_matches WHERE status = 'flagged'"),
      signups: (await env.DB.prepare("SELECT CAST((? - created_at) / 86400000 AS INTEGER) AS d, COUNT(*) AS n FROM users WHERE created_at > ? GROUP BY d").bind(now(), now() - 14 * 864e5).all<{ d: number; n: number }>()).results,
      offline: (await env.DB.prepare("SELECT name, slug, last_seen_at FROM servers WHERE connected_at IS NOT NULL AND suspended_at IS NULL AND last_seen_at < ? ORDER BY last_seen_at DESC LIMIT 5").bind(now() - 120_000).all()).results,
      top: (await env.DB.prepare(`SELECT s.id, s.name, s.slug, s.logo, s.players_online, s.last_seen_at, s.verified_at, u.name AS owner FROM servers s JOIN users u ON u.id = s.owner_id
        WHERE s.connected_at IS NOT NULL ORDER BY (s.last_seen_at > ?) DESC, s.players_online DESC LIMIT 5`).bind(now() - 120_000).all()).results,
    });
  }
  if (path === "/admin/counts" && method === "GET") {
    const n = async (sql: string) => (await env.DB.prepare(sql).first<{ n: number }>())?.n ?? 0;
    return json({
      reports: await n("SELECT COUNT(DISTINCT kind || target_id) AS n FROM reports WHERE status = 'open' AND kind != 'dm'"),
      chat: await n("SELECT COUNT(DISTINCT target_id) AS n FROM reports WHERE status = 'open' AND kind = 'dm'"),
      support: await n("SELECT COUNT(*) AS n FROM tickets WHERE status = 'open'"),
      payments: await n("SELECT COUNT(*) AS n FROM invoices WHERE status = 'pending'"),
      ranked: await n("SELECT COUNT(*) AS n FROM ranked_matches WHERE status = 'flagged'"),
    });
  }
  if (path === "/admin/support" && method === "GET") {
    const view = url.searchParams.get("view") ?? "open";
    const where = view === "solved" ? "t.status = 'solved'" : view === "mine" ? "t.status = 'open' AND t.assigned_to = ?" : "t.status = 'open'";
    const stmt = env.DB.prepare(`SELECT t.id, t.subject, t.category, t.server, t.status, t.created_at, t.updated_at, u.name AS author, u.discord_id, u.discord_avatar, a.name AS assignee,
        (SELECT staff FROM ticket_messages m WHERE m.ticket_id = t.id ORDER BY created_at DESC LIMIT 1) AS last_staff
      FROM tickets t JOIN users u ON u.id = t.user_id LEFT JOIN users a ON a.id = t.assigned_to WHERE ${where} ORDER BY t.updated_at ${view === "solved" ? "DESC" : "ASC"} LIMIT 200`);
    const { results } = await (view === "mine" ? stmt.bind(user.id) : stmt).all<TicketRow & { author: string; discord_id: string | null; discord_avatar: string | null; assignee: string | null; last_staff: number | null }>();
    return json({ tickets: results.map((t) => ({ ...ticketOut(t), author: t.author, avatar: avatarOf(t), assignee: t.assignee, waiting: !t.last_staff })) });
  }
  const tk = path.match(/^\/admin\/support\/([\w-]+)$/);
  if (tk && method === "PATCH") {
    const b = await body<{ status?: string; assign?: boolean }>(req);
    const t = await env.DB.prepare("SELECT id, user_id, subject FROM tickets WHERE id = ?").bind(tk[1]).first<{ id: string; user_id: string; subject: string }>();
    if (!t) return fail(404, "Ticket not found.");
    if (b?.assign !== undefined) await env.DB.prepare("UPDATE tickets SET assigned_to = ? WHERE id = ?").bind(b.assign ? user.id : null, t.id).run();
    if (b?.status === "solved" || b?.status === "open") {
      await env.DB.prepare("UPDATE tickets SET status = ?, updated_at = ? WHERE id = ?").bind(b.status, now(), t.id).run();
      if (b.status === "solved") await notify(env, t.user_id, user.id, { category: "Servers", title: `Support marked “${t.subject}” solved`, detail: "Reply if it's not fixed and it reopens.", link: `/support?t=${t.id}` });
    }
    return json({ ok: true });
  }
  if (path.startsWith("/admin/payments") || path.startsWith("/admin/settings") || path.startsWith("/admin/chat")) return adminMore(req, env, user, path, method);
  if (path === "/admin/ranked" && method === "GET") return adminRanked(env, url);
  if (path.startsWith("/admin/safety")) return adminSafety(req, env, path, method);
  const rv = path.match(/^\/admin\/ranked\/([\w-]+)$/);
  if (rv && method === "POST") return adminRankedAction(env, rv[1], (await body<{ action?: string }>(req))?.action ?? "");
  if (path === "/admin/reports" && method === "GET") {
    const status = url.searchParams.get("status") === "resolved" ? "resolved" : "open";
    const { results } = await env.DB.prepare(`SELECT r.kind, r.target_id, COUNT(*) AS n, GROUP_CONCAT(DISTINCT r.reason) AS reasons, MIN(r.created_at) AS first, MAX(r.status) AS status, MAX(h.name) AS handler, MAX(COALESCE(tr.trusted, 0)) AS trusted,
        COALESCE(p.text, rp.text) AS text, COALESCE(p.server, '') AS server, a.name AS author, a.banned_at AS author_banned
      FROM reports r LEFT JOIN posts p ON r.kind = 'post' AND p.id = r.target_id LEFT JOIN replies rp ON r.kind = 'reply' AND rp.id = r.target_id
      LEFT JOIN users a ON a.id = COALESCE(p.user_id, rp.user_id) LEFT JOIN users h ON h.id = r.handled_by LEFT JOIN users tr ON tr.id = r.reporter_id
      WHERE r.kind != 'dm' AND ${status === "open" ? "r.status = 'open'" : "r.status != 'open'"} GROUP BY r.kind, r.target_id ORDER BY ${status === "open" ? "MAX(COALESCE(tr.trusted, 0)) DESC, n DESC, first" : "MAX(r.handled_at) DESC"} LIMIT 100`)
      .all<{ trusted: number; kind: string; target_id: string; n: number; reasons: string; first: number; status: string; handler: string | null; text: string | null; server: string; author: string | null; author_banned: number | null }>();
    const counts = await env.DB.prepare("SELECT COUNT(DISTINCT kind || target_id) AS n FROM reports WHERE status = 'open' AND kind != 'dm'").first<{ n: number }>();
    return json({ open: counts?.n ?? 0, reports: results.map((r) => ({ trusted: !!r.trusted, kind: r.kind, id: r.target_id, count: r.n, reasons: (r.reasons ?? "").split(","), at: r.first, status: r.status, handler: r.handler,
      text: r.text, server: r.server, author: r.author, authorBanned: !!r.author_banned })) });
  }
  if (path === "/admin/reports/resolve" && method === "POST") {
    const b = await body<{ kind?: string; id?: string; action?: string }>(req);
    if (!b?.id || (b.kind !== "post" && b.kind !== "reply") || (b.action !== "remove" && b.action !== "dismiss")) return fail(400, "Bad request.");
    if (b.action === "remove") {
      if (b.kind === "post") await env.DB.batch([env.DB.prepare("DELETE FROM posts WHERE id = ?").bind(b.id), env.DB.prepare("DELETE FROM replies WHERE post_key = ?").bind(b.id)]);
      else await env.DB.prepare("DELETE FROM replies WHERE id = ?").bind(b.id).run();
    }
    await env.DB.prepare("UPDATE reports SET status = ?, handled_by = ?, handled_at = ? WHERE kind = ? AND target_id = ? AND status = 'open'")
      .bind(b.action === "remove" ? "removed" : "dismissed", user.id, now(), b.kind, b.id).run();
    return json({ ok: true });
  }
  if (path === "/admin/servers" && method === "GET") {
    const q = `%${(url.searchParams.get("q") ?? "").trim().toLowerCase()}%`;
    const { results } = await env.DB.prepare(`SELECT ${SERVER_COLS.split(", ").map((c) => "s." + c).join(", ")}, u.name AS owner, u.id AS owner_id
      FROM servers s JOIN users u ON u.id = s.owner_id WHERE lower(s.name) LIKE ? OR lower(u.name) LIKE ? OR s.slug LIKE ? ORDER BY s.created_at DESC LIMIT 200`)
      .bind(q, q, q).all<ServerRow & { owner: string; owner_id: string }>();
    return json({ servers: results.map((r) => ({ ...publicServer(r), owner: r.owner, lastSeen: r.last_seen_at })) });
  }
  if (path === "/admin/players" && method === "GET") {
    const q = `%${(url.searchParams.get("q") ?? "").trim().toLowerCase()}%`;
    const { results } = await env.DB.prepare(`SELECT u.id, u.name, u.discord_name, u.discord_id, u.discord_avatar, u.created_at, u.is_admin, u.banned_at, u.banned_until, u.ban_reason,
        (SELECT MAX(created_at) FROM sessions s WHERE s.user_id = u.id) AS seen, (SELECT COUNT(*) FROM posts p WHERE p.user_id = u.id) AS posts,
        (SELECT COUNT(*) FROM servers v WHERE v.owner_id = u.id) AS servers
      FROM users u WHERE lower(u.name) LIKE ? OR lower(COALESCE(u.discord_name, '')) LIKE ? ORDER BY u.created_at DESC LIMIT 200`).bind(q, q)
      .all<{ id: string; name: string; discord_name: string | null; discord_id: string | null; discord_avatar: string | null; created_at: number; is_admin: number; banned_at: number | null; banned_until: number | null; ban_reason: string | null; seen: number | null; posts: number; servers: number }>();
    return json({ players: results.map((r) => ({ id: r.id, name: r.name, discord: r.discord_name, avatar: avatarOf(r), joinedAt: r.created_at, admin: !!r.is_admin,
      banned: !!r.banned_at && (!r.banned_until || r.banned_until > now()), bannedUntil: r.banned_until, banReason: r.ban_reason, lastSeen: r.seen, posts: r.posts, servers: r.servers })) });
  }
  const pl = path.match(/^\/admin\/players\/([\w-]+)\/ban$/);
  if (pl && (method === "POST" || method === "DELETE")) {
    const target = await env.DB.prepare("SELECT id, is_admin FROM users WHERE id = ?").bind(pl[1]).first<{ id: string; is_admin: number }>();
    if (!target) return fail(404, "Player not found.");
    if (method === "DELETE") {
      await env.DB.prepare("UPDATE users SET banned_at = NULL, banned_until = NULL, ban_reason = NULL WHERE id = ?").bind(target.id).run();
      return json({ ok: true });
    }
    if (target.id === user.id || target.is_admin) return fail(400, "Admins can't be banned. Remove their admin first.");
    const b = (await body<{ reason?: string; days?: number | null }>(req)) ?? {};
    const reason = (b.reason ?? "").trim().slice(0, 120);
    if (reason.length < 3) return fail(400, "Give a reason.");
    const days = b.days == null ? null : Number(b.days);
    if (days !== null && !(days >= 1 && days <= 3650)) return fail(400, "Pick a ban length.");
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET banned_at = ?, banned_until = ?, ban_reason = ? WHERE id = ?").bind(now(), days ? now() + days * 864e5 : null, reason, target.id),
      env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(target.id),
    ]);
    return json({ ok: true });
  }
  const sv = path.match(/^\/admin\/servers\/([\w-]+)$/);
  if (sv && method === "PATCH") {
    const b = (await body<{ hidden?: boolean; suspended?: boolean; verified?: boolean }>(req)) ?? {};
    const row = await env.DB.prepare("SELECT id FROM servers WHERE id = ?").bind(sv[1]).first();
    if (!row) return fail(404, "Server not found.");
    if (b.hidden !== undefined) await env.DB.prepare("UPDATE servers SET hidden = ? WHERE id = ?").bind(b.hidden ? 1 : 0, sv[1]).run();
    if (b.suspended !== undefined) await env.DB.prepare("UPDATE servers SET suspended_at = ? WHERE id = ?").bind(b.suspended ? now() : null, sv[1]).run();
    if (b.verified !== undefined) await env.DB.prepare("UPDATE servers SET verified_at = ? WHERE id = ?").bind(b.verified ? now() : null, sv[1]).run();
    return json({ ok: true });
  }
  return fail(404, "Not found.");
}

// ---------- Reports & per-player stats ----------
const REPORT_REASONS = ["Spam", "Scam", "Harassment", "Cheating or boosting", "Inappropriate", "Other"];
const BOARDS = ["playtime", "blocks", "mobs"];
function parseBoards(raw: string | null | undefined): string[] {
  try { const v = JSON.parse(raw || "[]"); return Array.isArray(v) ? v.filter((x) => BOARDS.includes(x)) : []; } catch { return []; }
}
/** Adds the plugin's per-player deltas since its last heartbeat. Deltas are capped so a bad client can't inflate boards. */
async function saveStats(env: Env, serverId: string, stats: unknown) {
  if (!stats || typeof stats !== "object") return;
  const n = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
  const rows = Object.entries(stats as Record<string, { playtime?: number; blocks?: number; mobs?: number }>).filter(([name]) => /^\w{1,16}$/.test(name)).slice(0, 500);
  if (!rows.length) return;
  await env.DB.batch(rows.map(([name, d]) => env.DB.prepare(`INSERT INTO player_stats (server_id, name, playtime, blocks, mobs, updated_at) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (server_id, name) DO UPDATE SET playtime = playtime + excluded.playtime, blocks = blocks + excluded.blocks, mobs = mobs + excluded.mobs, updated_at = excluded.updated_at`)
    .bind(serverId, name, n(d?.playtime, 600), n(d?.blocks, 20_000), n(d?.mobs, 5_000), now())));
}
async function leaderboards(env: Env, serverId: string, boardsRaw: string, limit: number) {
  const out: Record<string, { name: string; value: number }[]> = {};
  for (const b of parseBoards(boardsRaw)) {
    const { results } = await env.DB.prepare(`SELECT name, ${b} AS value FROM player_stats WHERE server_id = ? AND ${b} > 0 ORDER BY ${b} DESC LIMIT ?`).bind(serverId, limit).all<{ name: string; value: number }>();
    out[b] = results;
  }
  return out;
}

// ---------- Support tickets ----------
const TICKET_CATEGORIES = ["Account", "Server setup", "Plugin", "Ranked", "Billing", "Report a player", "Other"];
type TicketRow = { id: string; subject: string; category: string; server: string; status: string; created_at: number; updated_at: number };
const ticketOut = (t: TicketRow) => ({ id: t.id, subject: t.subject, category: t.category, server: t.server, status: t.status, createdAt: t.created_at, updatedAt: t.updated_at });

async function support(req: Request, env: Env, user: User | null, path: string, method: string): Promise<Response> {
  if (!user) return fail(401, "Sign in first.");
  const isAdmin = !!(await env.DB.prepare("SELECT is_admin FROM users WHERE id = ?").bind(user.id).first<{ is_admin: number }>())?.is_admin;
  if (path === "/support" && method === "GET") {
    const { results } = await env.DB.prepare("SELECT id, subject, category, server, status, created_at, updated_at FROM tickets WHERE user_id = ? ORDER BY status = 'solved', updated_at DESC LIMIT 50").bind(user.id).all<TicketRow>();
    return json({ tickets: results.map(ticketOut), categories: TICKET_CATEGORIES });
  }
  if (path === "/support" && method === "POST") {
    const b = await body<{ subject?: string; category?: string; text?: string; server?: string }>(req);
    const subject = (b?.subject ?? "").trim().slice(0, 80), text = (b?.text ?? "").trim().slice(0, 2000);
    if (subject.length < 4) return fail(400, "Add a short subject.");
    if (text.length < 10) return fail(400, "Tell us a bit more (10+ characters).");
    if (!TICKET_CATEGORIES.includes(b?.category ?? "")) return fail(400, "Pick a topic.");
    const open = await env.DB.prepare("SELECT COUNT(*) AS n FROM tickets WHERE user_id = ? AND status = 'open'").bind(user.id).first<{ n: number }>();
    if ((open?.n ?? 0) >= 5) return fail(400, "You have 5 open tickets. Wait for an answer on those first.");
    const tid = id(), t = now();
    await env.DB.batch([
      env.DB.prepare("INSERT INTO tickets (id, user_id, subject, category, server, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(tid, user.id, subject, b!.category, (b?.server ?? "").trim().slice(0, 40), t, t),
      env.DB.prepare("INSERT INTO ticket_messages (id, ticket_id, user_id, staff, text, created_at) VALUES (?, ?, ?, 0, ?, ?)").bind(id(), tid, user.id, text, t),
    ]);
    return json({ id: tid }, 201);
  }
  const m = path.match(/^\/support\/([\w-]+)(\/messages)?$/);
  if (!m) return fail(404, "Not found.");
  const t = await env.DB.prepare("SELECT t.*, u.name AS author FROM tickets t JOIN users u ON u.id = t.user_id WHERE t.id = ?").bind(m[1]).first<TicketRow & { user_id: string; author: string; assigned_to: string | null }>();
  if (!t || (t.user_id !== user.id && !isAdmin)) return fail(404, "Ticket not found.");
  if (!m[2] && method === "GET") {
    const { results } = await env.DB.prepare(`SELECT m.id, m.text, m.staff, m.created_at AS at, u.name AS author, u.discord_id, u.discord_avatar FROM ticket_messages m JOIN users u ON u.id = m.user_id
      WHERE m.ticket_id = ? ORDER BY m.created_at`).bind(t.id).all<{ id: string; text: string; staff: number; at: number; author: string; discord_id: string | null; discord_avatar: string | null }>();
    return json({ ticket: { ...ticketOut(t), author: t.author }, messages: results.map((x) => ({ id: x.id, text: x.text, staff: !!x.staff, at: x.at, author: x.author, avatar: avatarOf(x), mine: x.author === user.name })) });
  }
  if (m[2] && method === "POST") {
    const b = await body<{ text?: string }>(req);
    const text = (b?.text ?? "").trim().slice(0, 2000);
    if (!text) return fail(400, "Write a message.");
    const staff = isAdmin && t.user_id !== user.id ? 1 : 0;
    await env.DB.batch([
      env.DB.prepare("INSERT INTO ticket_messages (id, ticket_id, user_id, staff, text, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id(), t.id, user.id, staff, text, now()),
      // A reply from the player reopens a solved ticket; staff replying claims it if nobody has.
      env.DB.prepare(`UPDATE tickets SET updated_at = ?, status = CASE WHEN ? = 0 THEN 'open' ELSE status END, assigned_to = CASE WHEN ? = 1 AND assigned_to IS NULL THEN ? ELSE assigned_to END WHERE id = ?`)
        .bind(now(), staff, staff, user.id, t.id),
    ]);
    if (staff) await notify(env, t.user_id, user.id, { category: "Servers", title: `Playmn support replied: ${t.subject}`, detail: text.slice(0, 120), link: `/support?t=${t.id}` });
    return json({ ok: true }, 201);
  }
  return fail(405, "Method not allowed.");
}

// ---------- Mutes ----------
async function mutedFail(env: Env, user: User) {
  const r = await env.DB.prepare("SELECT muted_until FROM users WHERE id = ?").bind(user.id).first<{ muted_until: number | null }>();
  if (r?.muted_until && r.muted_until > now()) return fail(403, `You're muted until ${new Date(r.muted_until).toISOString().slice(0, 16).replace("T", " ")} UTC.`);
  return null;
}

// ---------- Settings, plans, billing ----------
async function getSetting<T>(env: Env, key: string): Promise<T | null> {
  const r = await env.DB.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first<{ value: string }>();
  try { return r ? (JSON.parse(r.value) as T) : null; } catch { return null; }
}
async function putSetting(env: Env, key: string, value: unknown) {
  await env.DB.prepare("INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(key, JSON.stringify(value), now()).run();
}
type Plan = { price: number; fee: number; domain: boolean; seats: number; servers: number; storage: string };
type PlanKey = "free" | "plus" | "pro";
const PAID: PlanKey[] = ["plus", "pro"];
const PLAN_NAME: Record<PlanKey, string> = { free: "Free", plus: "Plus", pro: "Pro" };
const DEFAULT_PLANS: Record<PlanKey, Plan> = {
  free: { price: 0, fee: 5, domain: false, seats: 3, servers: 1, storage: "1 GB" },
  plus: { price: 14900, fee: 2, domain: false, seats: 5, servers: 2, storage: "5 GB" },
  pro: { price: 29900, fee: 0, domain: true, seats: 10, servers: 5, storage: "10 GB" },
};
async function getPlans(env: Env) {
  const saved = await getSetting<Partial<Record<PlanKey, Partial<Plan>>>>(env, "plans");
  return { free: { ...DEFAULT_PLANS.free, ...saved?.free }, plus: { ...DEFAULT_PLANS.plus, ...saved?.plus }, pro: { ...DEFAULT_PLANS.pro, ...saved?.pro } };
}
/** The plan an owner has right now (paid plans lapse to Free when plan_until passes). */
async function userPlan(env: Env, userId: string) {
  const u = await env.DB.prepare("SELECT plan, plan_until FROM users WHERE id = ?").bind(userId).first<{ plan: string; plan_until: number | null }>();
  const active = !!u && PAID.includes(u.plan as PlanKey) && (!u.plan_until || u.plan_until > now());
  const key: PlanKey = active ? (u!.plan as PlanKey) : "free";
  return { key, until: active ? u!.plan_until : null, limits: (await getPlans(env))[key] };
}
type BankAccount = { bank: string; account: string; iban: string; holder: string };
const BANKS = ["Khan Bank", "Golomt Bank", "TDB (Trade and Development Bank)", "XacBank", "State Bank", "Capitron Bank", "Bogd Bank", "Arig Bank", "Transport and Development Bank", "M Bank", "National Investment Bank", "Chinggis Khaan Bank"];
/** Mongolian IBAN: MN + 2 check digits + 4-digit bank code + 12-digit account (20 chars). Empty is allowed. */
function cleanBank(b: Partial<BankAccount> | null): BankAccount | string {
  const bank = String(b?.bank ?? "");
  if (!BANKS.includes(bank)) return "Pick your bank.";
  const account = String(b?.account ?? "").replace(/[\s-]/g, "");
  if (!/^\d{6,20}$/.test(account)) return "Account number should be 6–20 digits.";
  const iban = String(b?.iban ?? "").replace(/\s/g, "").toUpperCase();
  if (iban && !/^MN\d{18}$/.test(iban)) return "IBAN looks like MN + 18 digits (e.g. MN12 0005 00 5012345678).";
  const holder = String(b?.holder ?? "").trim().slice(0, 60);
  if (holder.length < 2) return "Add the account holder's name.";
  return { bank, account, iban, holder };
}
const invoiceOut = (i: { id: string; number: number; item: string; months: number; amount: number; method: string; status: string; created_at: number; paid_at: number | null }) =>
  ({ id: i.id, number: `PX-${i.number}`, item: i.item, months: i.months, amount: i.amount, method: i.method, status: i.status, createdAt: i.created_at, paidAt: i.paid_at });

async function billing(req: Request, env: Env, user: User | null, path: string, method: string, url: URL): Promise<Response> {
  if (!user) return fail(401, "Sign in first.");
  if (path === "/billing" && method === "GET") {
    const cur = await userPlan(env, user.id);
    const [{ results: invoices }, payout, servers, seats, playmnBank] = await Promise.all([
      env.DB.prepare("SELECT * FROM invoices WHERE user_id = ? ORDER BY created_at DESC LIMIT 24").bind(user.id).all<Parameters<typeof invoiceOut>[0]>(),
      env.DB.prepare("SELECT bank, account, iban, holder FROM payout_accounts WHERE user_id = ?").bind(user.id).first<BankAccount>(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM servers WHERE owner_id = ?").bind(user.id).first<{ n: number }>(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM team_members WHERE owner_id = ?").bind(user.id).first<{ n: number }>(),
      getSetting<BankAccount>(env, "playmn_bank"),
    ]);
    return json({ plan: cur.key, planUntil: cur.until, plans: await getPlans(env), invoices: invoices.map(invoiceOut), payout, banks: BANKS,
      usage: { servers: servers?.n ?? 0, seats: (seats?.n ?? 0) + 1 }, payTo: playmnBank, wire: !!env.WIRE_API_KEY });
  }
  if (path === "/billing/upgrade" && method === "POST") {
    const b = await body<{ months?: number; plan?: string }>(req);
    const want = (PAID.includes(b?.plan as PlanKey) ? b!.plan : "pro") as PlanKey;
    const cur = await userPlan(env, user.id);
    if (cur.key === "pro" && want === "plus") return fail(400, "You're on Pro until it ends. Plus can be bought after that.");
    const months = [1, 3, 12].includes(Number(b?.months)) ? Number(b!.months) : 1;
    const pending = await env.DB.prepare("SELECT id FROM invoices WHERE user_id = ? AND status = 'pending'").bind(user.id).first();
    if (pending) return fail(400, "You already have an invoice waiting. Pay or cancel it first.");
    const plans = await getPlans(env);
    const amount = plans[want].price * months;
    if (amount <= 0) return fail(400, `${PLAN_NAME[want]} isn't priced yet. Try again later.`);
    const last = await env.DB.prepare("SELECT MAX(number) AS n FROM invoices").first<{ n: number | null }>();
    const inv = { id: id(), number: Math.max(1000, last?.n ?? 1000) + 1 };
    await env.DB.prepare("INSERT INTO invoices (id, number, user_id, item, plan, months, amount, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(inv.id, inv.number, user.id, `${PLAN_NAME[want]} plan · ${months} month${months > 1 ? "s" : ""}`, want, months, amount, now()).run();
    return json({ id: inv.id, number: `PX-${inv.number}` }, 201);
  }
  // Pay an invoice through wire.mn hosted checkout (QR / bank apps).
  const pay = path.match(/^\/billing\/invoices\/([\w-]+)\/(wire|check)$/);
  if (pay && method === "POST") {
    const i = await env.DB.prepare("SELECT * FROM invoices WHERE id = ? AND user_id = ?").bind(pay[1], user.id).first<InvoiceRow>();
    if (!i) return fail(404, "Invoice not found.");
    if (!env.WIRE_API_KEY) return fail(503, "Online payment isn't switched on yet. Pay by bank transfer.");
    if (pay[2] === "check") {
      // Back from checkout: ask wire.mn directly (works even before the webhook is set up).
      if (i.status === "pending" && i.wire_intent) await settleFromWire(env, i.wire_intent);
      const now2 = await env.DB.prepare("SELECT status FROM invoices WHERE id = ?").bind(i.id).first<{ status: string }>();
      return json({ status: now2?.status });
    }
    if (i.status !== "pending") return fail(400, "This invoice isn't waiting for payment.");
    try {
      // Reuse a live intent that is already waiting for the buyer, so reopening the panel shows the same QR.
      if (i.wire_intent) {
        const old = await wireApi<WireIntent>(env, "GET", `/v1/payment_intents/${i.wire_intent}`).catch(() => null);
        if (old?.status === "succeeded") { await settleFromWire(env, old.id); return json({ status: "paid" }); }
        if (old?.status === "requires_action" && old.next_action) return json({ status: "pending", intent: old.id, nextAction: old.next_action, expiresAt: old.expires_at ?? null });
      }
      // Otherwise a fresh intent (unpaid ones expire on wire.mn), confirmed right away so we get the QR and bank links.
      const attempt = Math.floor(now() / 60e3);
      const pi = await wireApi<WireIntent>(env, "POST", "/v1/payment_intents", { amount: i.amount, currency: "MNT", description: `Playmn ${i.item} #PX-${i.number}`, metadata: { invoice: i.id, number: `PX-${i.number}` }, expires_at: Math.floor(now() / 1000) + 30 * 60 }, `px-${i.number}-pi-${attempt}`);
      await env.DB.prepare("UPDATE invoices SET wire_intent = ?, method = 'wire' WHERE id = ?").bind(pi.id, i.id).run();
      const conf = await wireApi<WireIntent>(env, "POST", `/v1/payment_intents/${pi.id}/confirm`, { return_url: `${url.origin}/owner/billing?invoice=${i.id}` }, `px-${i.number}-confirm-${pi.id}`);
      return json({ status: "pending", intent: conf.id, nextAction: conf.next_action, expiresAt: conf.expires_at ?? null });
    } catch (e) {
      return fail(502, `wire.mn: ${(e as Error).message}`);
    }
  }
  const cancel = path.match(/^\/billing\/invoices\/([\w-]+)\/cancel$/);
  if (cancel && method === "POST") {
    await env.DB.prepare("UPDATE invoices SET status = 'cancelled' WHERE id = ? AND user_id = ? AND status = 'pending'").bind(cancel[1], user.id).run();
    return json({ ok: true });
  }
  if (path === "/billing/payout" && method === "PUT") {
    const acct = cleanBank(await body<Partial<BankAccount>>(req));
    if (typeof acct === "string") return fail(400, acct);
    await env.DB.prepare("INSERT INTO payout_accounts (user_id, bank, account, iban, holder, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET bank = excluded.bank, account = excluded.account, iban = excluded.iban, holder = excluded.holder, updated_at = excluded.updated_at")
      .bind(user.id, acct.bank, acct.account, acct.iban, acct.holder, now()).run();
    return json({ payout: acct });
  }
  if (path === "/billing/payout" && method === "DELETE") {
    await env.DB.prepare("DELETE FROM payout_accounts WHERE user_id = ?").bind(user.id).run();
    return json({ ok: true });
  }
  return fail(404, "Not found.");
}

// Admin: payments, plans & settings, chat reports. Called from admin() after the is_admin check.
async function adminMore(req: Request, env: Env, user: User, path: string, method: string): Promise<Response> {
  if (path === "/admin/payments" && method === "GET") {
    const month = new Date(); month.setUTCDate(1); month.setUTCHours(0, 0, 0, 0);
    const [{ results }, pro, newPro, revenue, pending, { results: payouts }] = await Promise.all([
      env.DB.prepare("SELECT i.*, u.name AS owner FROM invoices i JOIN users u ON u.id = i.user_id ORDER BY i.status = 'pending' DESC, i.created_at DESC LIMIT 200").all<Parameters<typeof invoiceOut>[0] & { owner: string }>(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE plan IN ('plus', 'pro') AND (plan_until IS NULL OR plan_until > ?)").bind(now()).first<{ n: number }>(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM invoices WHERE status = 'paid' AND paid_at >= ?").bind(month.getTime()).first<{ n: number }>(),
      env.DB.prepare("SELECT COALESCE(SUM(amount), 0) AS n FROM invoices WHERE status = 'paid' AND paid_at >= ?").bind(month.getTime()).first<{ n: number }>(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM invoices WHERE status = 'pending'").first<{ n: number }>(),
      env.DB.prepare("SELECT u.name AS owner, p.bank, p.account, p.iban, p.holder, p.updated_at FROM payout_accounts p JOIN users u ON u.id = p.user_id ORDER BY p.updated_at DESC LIMIT 200").all(),
    ]);
    return json({ stats: { pro: pro?.n ?? 0, newPaid: newPro?.n ?? 0, revenue: revenue?.n ?? 0, pending: pending?.n ?? 0 }, invoices: results.map((i) => ({ ...invoiceOut(i), owner: i.owner })), payouts });
  }
  const inv = path.match(/^\/admin\/payments\/([\w-]+)$/);
  if (inv && method === "PATCH") {
    const b = await body<{ status?: string }>(req);
    const i = await env.DB.prepare("SELECT * FROM invoices WHERE id = ?").bind(inv[1]).first<{ id: string; user_id: string; months: number; status: string; number: number; plan: PlanKey }>();
    if (!i) return fail(404, "Invoice not found.");
    if (b?.status === "paid" && i.status === "pending") {
      await markInvoicePaid(env, i.id, user.id);
      return json({ ok: true });
    }
    if (b?.status === "cancelled" && i.status === "pending") {
      await env.DB.prepare("UPDATE invoices SET status = 'cancelled', handled_by = ? WHERE id = ?").bind(user.id, i.id).run();
      return json({ ok: true });
    }
    return fail(400, "Only waiting invoices can be changed.");
  }
  if (path === "/admin/settings" && method === "GET") {
    return json({ plans: await getPlans(env), bank: await getSetting(env, "playmn_bank"), announcement: await getSetting(env, "announcement"), banks: BANKS });
  }
  if (path === "/admin/settings" && method === "PUT") {
    const b = await body<{ plans?: Record<string, Partial<Plan>>; bank?: Partial<BankAccount> | null; announcement?: { text?: string; on?: boolean } }>(req);
    if (b?.plans) {
      const clean = (p: Partial<Plan> | undefined, d: Plan): Plan => ({
        price: Math.max(0, Math.min(10_000_000, Math.round(Number(p?.price ?? d.price)) || 0)), fee: Math.max(0, Math.min(50, Number(p?.fee ?? d.fee) || 0)),
        domain: !!(p?.domain ?? d.domain), seats: Math.max(1, Math.min(500, Math.round(Number(p?.seats ?? d.seats)) || 1)),
        servers: Math.max(1, Math.min(100, Math.round(Number(p?.servers ?? d.servers)) || 1)), storage: String(p?.storage ?? d.storage).slice(0, 20),
      });
      await putSetting(env, "plans", { free: clean(b.plans.free, DEFAULT_PLANS.free), plus: clean(b.plans.plus, DEFAULT_PLANS.plus), pro: clean(b.plans.pro, DEFAULT_PLANS.pro) });
    }
    if (b?.bank !== undefined) {
      if (b.bank === null) await env.DB.prepare("DELETE FROM settings WHERE key = 'playmn_bank'").run();
      else { const acct = cleanBank(b.bank); if (typeof acct === "string") return fail(400, acct); await putSetting(env, "playmn_bank", acct); }
    }
    if (b?.announcement) await putSetting(env, "announcement", { text: String(b.announcement.text ?? "").trim().slice(0, 140), on: !!b.announcement.on, at: now() });
    return json({ ok: true });
  }
  if (path === "/admin/chat" && method === "GET") {
    const { results } = await env.DB.prepare(`SELECT r.target_id, COUNT(*) AS n, GROUP_CONCAT(DISTINCT r.reason) AS reasons, MIN(r.created_at) AS first,
        m.text, m.thread_id, m.created_at AS at, s.id AS sender_id, s.name AS sender, s.muted_until, s.banned_at
      FROM reports r JOIN dm_messages m ON m.id = r.target_id JOIN users s ON s.id = m.from_user
      WHERE r.kind = 'dm' AND r.status = 'open' GROUP BY r.target_id ORDER BY n DESC, first LIMIT 100`)
      .all<{ target_id: string; n: number; reasons: string; first: number; text: string; thread_id: string; at: number; sender_id: string; sender: string; muted_until: number | null; banned_at: number | null }>();
    // Staff see the reported message and only the lines right around it.
    const items = await Promise.all(results.map(async (r) => {
      const ctx = await env.DB.prepare(`SELECT * FROM (SELECT m.id, m.text, m.created_at AS at, u.name FROM dm_messages m JOIN users u ON u.id = m.from_user WHERE m.thread_id = ? AND m.created_at <= ? ORDER BY m.created_at DESC LIMIT 4)
        UNION ALL SELECT * FROM (SELECT m.id, m.text, m.created_at AS at, u.name FROM dm_messages m JOIN users u ON u.id = m.from_user WHERE m.thread_id = ? AND m.created_at > ? ORDER BY m.created_at LIMIT 2) ORDER BY at`)
        .bind(r.thread_id, r.at, r.thread_id, r.at).all<{ id: string; text: string; at: number; name: string }>();
      return { id: r.target_id, count: r.n, reasons: r.reasons.split(","), at: r.at, text: r.text, sender: r.sender, senderId: r.sender_id,
        muted: !!r.muted_until && r.muted_until > now(), banned: !!r.banned_at, context: ctx.results.map((c) => ({ ...c, reported: c.id === r.target_id })) };
    }));
    return json({ reports: items });
  }
  if (path === "/admin/chat/resolve" && method === "POST") {
    const b = await body<{ id?: string; action?: string }>(req);
    const m = await env.DB.prepare("SELECT from_user FROM dm_messages WHERE id = ?").bind(b?.id ?? "").first<{ from_user: string }>();
    if (!m || !["dismiss", "mute", "remove"].includes(b?.action ?? "")) return fail(400, "Bad request.");
    const stmts = [env.DB.prepare("UPDATE reports SET status = ?, handled_by = ?, handled_at = ? WHERE kind = 'dm' AND target_id = ? AND status = 'open'")
      .bind(b!.action === "dismiss" ? "dismissed" : "removed", user.id, now(), b!.id)];
    if (b!.action === "mute") stmts.push(env.DB.prepare("UPDATE users SET muted_until = ? WHERE id = ?").bind(now() + 864e5, m.from_user));
    if (b!.action !== "dismiss") stmts.push(env.DB.prepare("UPDATE dm_messages SET text = '[removed by Playmn]' WHERE id = ?").bind(b!.id));
    await env.DB.batch(stmts);
    return json({ ok: true });
  }
  return fail(404, "Not found.");
}

// ---------- wire.mn ----------
type WireIntent = { id: string; status: string; amount: number; currency: string; next_action?: unknown; expires_at?: number };
type InvoiceRow = { id: string; number: number; user_id: string; item: string; plan: PlanKey; months: number; amount: number; status: string; wire_intent: string | null };
/** Turns the plan on for a pending invoice. Same plan extends from its current end; a different plan starts now. Safe to call twice. */
async function markInvoicePaid(env: Env, invoiceId: string, handledBy: string | null) {
  const i = await env.DB.prepare("SELECT * FROM invoices WHERE id = ?").bind(invoiceId).first<InvoiceRow>();
  if (!i || i.status !== "pending") return false;
  const cur = await userPlan(env, i.user_id);
  const from = cur.key === i.plan && cur.until ? cur.until : now();
  const until = from + i.months * 30 * 864e5;
  const res = await env.DB.prepare("UPDATE invoices SET status = 'paid', paid_at = ?, handled_by = ? WHERE id = ? AND status = 'pending'").bind(now(), handledBy, i.id).run();
  if (!res.meta.changes) return false; // someone else (webhook vs. check) got there first
  await env.DB.prepare("UPDATE users SET plan = ?, plan_until = ? WHERE id = ?").bind(i.plan, until, i.user_id).run();
  await notify(env, i.user_id, handledBy, { category: "Servers", title: `Payment received for #PX-${i.number}`, detail: `${PLAN_NAME[i.plan]} is on until ${new Date(until).toISOString().slice(0, 10)}.`, link: "/owner/billing" });
  return true;
}
async function wireApi<T>(env: Env, method: "GET" | "POST", path: string, payload?: unknown, idempotencyKey?: string): Promise<T> {
  const headers: Record<string, string> = { authorization: `Bearer ${env.WIRE_API_KEY}`, "content-type": "application/json" };
  if (idempotencyKey) headers["idempotency-key"] = idempotencyKey;
  const res = await fetch(`https://api.wire.mn${path}`, { method, headers, body: payload ? JSON.stringify(payload) : undefined });
  const data = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: string } } & T;
  if (!res.ok) throw new Error(data.error?.message ?? data.error?.code ?? `HTTP ${res.status}`);
  return data;
}
/** Asks wire.mn for an intent's real status and settles the matching invoice if it's paid in full. */
async function settleFromWire(env: Env, intentId: string) {
  if (!/^pi_\w+$/.test(intentId)) return;
  const pi = await wireApi<{ id: string; status: string; amount: number; currency: string }>(env, "GET", `/v1/payment_intents/${intentId}`).catch(() => null);
  if (!pi || pi.status !== "succeeded" || pi.currency !== "MNT") return;
  const i = await env.DB.prepare("SELECT id, amount FROM invoices WHERE wire_intent = ? AND status = 'pending'").bind(pi.id).first<{ id: string; amount: number }>();
  if (i && pi.amount >= i.amount) await markInvoicePaid(env, i.id, null);
}
async function wireWebhook(req: Request, env: Env): Promise<Response> {
  if (!env.WIRE_WEBHOOK_SECRET) return fail(503, "Webhook not configured.");
  const raw = await req.text();
  const sig = req.headers.get("WirePayment-Signature") ?? "";
  const t = sig.match(/(?:^|,)t=(\d+)/)?.[1], v1 = sig.match(/(?:^|,)v1=([0-9a-f]+)/)?.[1];
  if (!t || !v1 || Math.abs(Date.now() / 1000 - Number(t)) > 300) return fail(400, "Bad signature.");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.WIRE_WEBHOOK_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = hex(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${raw}`))));
  if (!timingSafeEqual(mac, v1)) return fail(400, "Bad signature.");
  let event: { type?: string; data?: { id?: string } } = {};
  try { event = JSON.parse(raw); } catch { return fail(400, "Bad JSON."); }
  // The endpoint verification ping and other events just get a 2xx.
  if (event.type === "payment_intent.succeeded" && event.data?.id) {
    // Don't trust the payload alone: confirm the amount and status with wire.mn's API.
    await settleFromWire(env, event.data.id);
  }
  return json({ received: true });
}

// ---------- Server stores ----------
type ItemRow = { id: string; server_id: string; name: string; description: string; category: string; price: number; color: string; commands: string; active: number; sort: number };
type OrderRow = { id: string; number: number; server_id: string; item_id: string | null; item_name: string; buyer_id: string | null; mc_name: string; amount: number; fee: number; commands: string; status: string; created_at: number; paid_at: number | null; delivered_at: number | null };
const STORE_CATEGORIES = ["Ranks", "Kits", "Keys", "Coins", "Cosmetics", "Other"];
const itemOut = (i: ItemRow, withCommands = false) => ({ id: i.id, name: i.name, description: i.description, category: i.category, price: i.price, color: i.color, active: !!i.active, sort: i.sort,
  ...(withCommands ? { commands: JSON.parse(i.commands || "[]") as string[] } : {}) });
const orderOut = (o: OrderRow & { server?: string; slug?: string }) => ({ id: o.id, number: `ST-${o.number}`, item: o.item_name, mcName: o.mc_name, amount: o.amount, fee: o.fee, status: o.status,
  createdAt: o.created_at, paidAt: o.paid_at, deliveredAt: o.delivered_at, server: o.server, slug: o.slug });

/** Paid orders waiting for a player who is online right now. */
async function deliveriesFor(env: Env, serverId: string, names: string[]) {
  const lower = names.map((n) => n.toLowerCase()).slice(0, 90);
  const { results } = await env.DB.prepare(`SELECT id, mc_name, commands FROM store_orders WHERE server_id = ? AND status = 'paid' AND lower(mc_name) IN (${lower.map(() => "?").join(", ")}) LIMIT 20`)
    .bind(serverId, ...lower).all<{ id: string; mc_name: string; commands: string }>();
  return results.map((o) => ({ id: o.id, player: names.find((n) => n.toLowerCase() === o.mc_name.toLowerCase()) ?? o.mc_name, commands: (JSON.parse(o.commands || "[]") as string[]).slice(0, 20) }));
}

async function store(req: Request, env: Env, user: User | null, path: string, method: string): Promise<Response> {
  // GET /store/:slug — public store
  const pub = path === "/store/orders" ? null : path.match(/^\/store\/([a-z0-9-]{1,30})$/);
  if (pub && method === "GET") {
    const srv = await env.DB.prepare("SELECT s.id, s.name, s.slug, s.logo, s.accent, s.owner_id, s.connected_at FROM servers s WHERE s.slug = ? AND s.suspended_at IS NULL").bind(pub[1]).first<{ id: string; name: string; slug: string; logo: string | null; accent: string; owner_id: string; connected_at: number | null }>();
    if (!srv || !srv.connected_at) return fail(404, "Store not found.");
    const [{ results }, payout] = await Promise.all([
      env.DB.prepare("SELECT * FROM store_items WHERE server_id = ? AND active = 1 ORDER BY sort, price").bind(srv.id).all<ItemRow>(),
      env.DB.prepare("SELECT 1 FROM payout_accounts WHERE user_id = ?").bind(srv.owner_id).first(),
    ]);
    const mine = user ? await env.DB.prepare("SELECT * FROM store_orders WHERE server_id = ? AND buyer_id = ? ORDER BY created_at DESC LIMIT 10").bind(srv.id, user.id).all<OrderRow>() : null;
    return json({ server: { name: srv.name, slug: srv.slug, logo: srv.logo, accent: srv.accent }, items: results.map((i) => itemOut(i)), open: !!payout, orders: (mine?.results ?? []).map(orderOut) });
  }
  if (!user) return fail(401, "Sign in to buy.");
  // POST /store/:slug/orders {item, mcName}
  const buy = path.match(/^\/store\/([a-z0-9-]{1,30})\/orders$/);
  if (buy && method === "POST") {
    const muted = await mutedFail(env, user); if (muted) return muted;
    const b = await body<{ item?: string; mcName?: string }>(req);
    const mc = String(b?.mcName ?? "").trim();
    if (!/^\w{3,16}$/.test(mc)) return fail(400, "Enter your Minecraft name (3–16 letters, numbers or _).");
    const item = await env.DB.prepare("SELECT i.*, s.owner_id FROM store_items i JOIN servers s ON s.id = i.server_id WHERE i.id = ? AND s.slug = ? AND i.active = 1 AND s.suspended_at IS NULL").bind(b?.item ?? "", buy[1]).first<ItemRow & { owner_id: string }>();
    if (!item) return fail(404, "That item isn't for sale.");
    const open = await env.DB.prepare("SELECT COUNT(*) AS n FROM store_orders WHERE buyer_id = ? AND status = 'pending'").bind(user.id).first<{ n: number }>();
    if ((open?.n ?? 0) >= 3) return fail(400, "You have 3 unpaid orders. Pay or cancel one first.");
    const fee = Math.round((item.price * (await userPlan(env, item.owner_id)).limits.fee) / 100);
    const last = await env.DB.prepare("SELECT MAX(number) AS n FROM store_orders").first<{ n: number | null }>();
    const o = { id: id(), number: Math.max(1000, last?.n ?? 1000) + 1 };
    await env.DB.prepare("INSERT INTO store_orders (id, number, server_id, item_id, item_name, buyer_id, mc_name, amount, fee, commands, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(o.id, o.number, item.server_id, item.id, item.name, user.id, mc, item.price, fee, item.commands, now()).run();
    await notify(env, item.owner_id, user.id, { category: "Servers", title: `New store order #ST-${o.number}: ${item.name}`, detail: `${mc} · ₮${item.price.toLocaleString("en-US")} · waiting for transfer`, link: "/owner/store" });
    return json({ id: o.id }, 201);
  }
  // GET /store/orders/:id — buyer's order with the owner's bank details; POST .../cancel
  const ord = path.match(/^\/store\/orders\/([\w-]+)(\/cancel)?$/);
  if (ord) {
    const o = await env.DB.prepare("SELECT o.*, s.name AS server, s.slug, s.owner_id FROM store_orders o JOIN servers s ON s.id = o.server_id WHERE o.id = ? AND o.buyer_id = ?").bind(ord[1], user.id).first<OrderRow & { server: string; slug: string; owner_id: string }>();
    if (!o) return fail(404, "Order not found.");
    if (ord[2] && method === "POST") {
      await env.DB.prepare("UPDATE store_orders SET status = 'cancelled' WHERE id = ? AND status = 'pending'").bind(o.id).run();
      return json({ ok: true });
    }
    const payTo = o.status === "pending" ? await env.DB.prepare("SELECT bank, account, iban, holder FROM payout_accounts WHERE user_id = ?").bind(o.owner_id).first<BankAccount>() : null;
    return json({ order: orderOut(o), payTo });
  }
  if (path === "/store/orders" && method === "GET") {
    const { results } = await env.DB.prepare("SELECT o.*, s.name AS server, s.slug FROM store_orders o JOIN servers s ON s.id = o.server_id WHERE o.buyer_id = ? ORDER BY o.created_at DESC LIMIT 50").bind(user.id).all<OrderRow & { server: string; slug: string }>();
    return json({ orders: results.map(orderOut) });
  }
  return fail(404, "Not found.");
}

async function ownerStore(req: Request, env: Env, user: User, path: string, method: string, url: URL): Promise<Response> {
  const sid = url.searchParams.get("server") ?? "";
  const own = async (serverId: string) => env.DB.prepare("SELECT id FROM servers WHERE id = ? AND owner_id = ?").bind(serverId, user.id).first();
  if (path === "/owner/store" && method === "GET") {
    if (!(await own(sid))) return fail(404, "Server not found.");
    const month = new Date(); month.setUTCDate(1); month.setUTCHours(0, 0, 0, 0);
    const [{ results: items }, { results: orders }, sales, payout] = await Promise.all([
      env.DB.prepare("SELECT * FROM store_items WHERE server_id = ? ORDER BY sort, price").bind(sid).all<ItemRow>(),
      env.DB.prepare("SELECT * FROM store_orders WHERE server_id = ? ORDER BY status = 'pending' DESC, created_at DESC LIMIT 100").bind(sid).all<OrderRow>(),
      env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(amount), 0) AS total, COALESCE(SUM(fee), 0) AS fees FROM store_orders WHERE server_id = ? AND status IN ('paid', 'delivered') AND paid_at >= ?").bind(sid, month.getTime()).first<{ n: number; total: number; fees: number }>(),
      env.DB.prepare("SELECT 1 FROM payout_accounts WHERE user_id = ?").bind(user.id).first(),
    ]);
    return json({ items: items.map((i) => itemOut(i, true)), orders: orders.map(orderOut), sales, categories: STORE_CATEGORIES, payout: !!payout });
  }
  const clean = (b: { name?: string; description?: string; category?: string; price?: number; color?: string; commands?: string[]; active?: boolean }) => {
    const name = String(b.name ?? "").trim().slice(0, 40);
    if (name.length < 2) return "Give the item a name.";
    const price = Math.round(Number(b.price));
    if (!(price >= 100 && price <= 10_000_000)) return "Price must be between ₮100 and ₮10,000,000.";
    const commands = (Array.isArray(b.commands) ? b.commands : []).map((c) => String(c).trim().replace(/^\//, "").slice(0, 200)).filter(Boolean).slice(0, 10);
    if (!commands.length) return "Add at least one command to run (e.g. lp user {player} parent add vip).";
    return { name, description: String(b.description ?? "").trim().slice(0, 200), category: STORE_CATEGORIES.includes(String(b.category)) ? String(b.category) : "Other",
      price, color: /^#[0-9A-Fa-f]{6}$/.test(String(b.color)) ? String(b.color) : "#4F5BEA", commands: JSON.stringify(commands), active: b.active === false ? 0 : 1 };
  };
  if (path === "/owner/store/items" && method === "POST") {
    if (!(await own(sid))) return fail(404, "Server not found.");
    const f = clean((await body(req)) ?? {});
    if (typeof f === "string") return fail(400, f);
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM store_items WHERE server_id = ?").bind(sid).first<{ n: number }>();
    if ((n?.n ?? 0) >= 60) return fail(400, "A store can have up to 60 items.");
    const iid = id();
    await env.DB.prepare("INSERT INTO store_items (id, server_id, name, description, category, price, color, commands, active, sort, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(iid, sid, f.name, f.description, f.category, f.price, f.color, f.commands, f.active, n?.n ?? 0, now()).run();
    return json({ id: iid }, 201);
  }
  const it = path.match(/^\/owner\/store\/items\/([\w-]+)$/);
  if (it) {
    const row = await env.DB.prepare("SELECT i.id FROM store_items i JOIN servers s ON s.id = i.server_id WHERE i.id = ? AND s.owner_id = ?").bind(it[1], user.id).first();
    if (!row) return fail(404, "Item not found.");
    if (method === "DELETE") { await env.DB.prepare("DELETE FROM store_items WHERE id = ?").bind(it[1]).run(); return json({ ok: true }); }
    if (method === "PATCH") {
      const f = clean((await body(req)) ?? {});
      if (typeof f === "string") return fail(400, f);
      await env.DB.prepare("UPDATE store_items SET name = ?, description = ?, category = ?, price = ?, color = ?, commands = ?, active = ? WHERE id = ?")
        .bind(f.name, f.description, f.category, f.price, f.color, f.commands, f.active, it[1]).run();
      return json({ ok: true });
    }
  }
  const od = path.match(/^\/owner\/store\/orders\/([\w-]+)$/);
  if (od && method === "PATCH") {
    const b = await body<{ status?: string }>(req);
    const o = await env.DB.prepare("SELECT o.* FROM store_orders o JOIN servers s ON s.id = o.server_id WHERE o.id = ? AND s.owner_id = ?").bind(od[1], user.id).first<OrderRow>();
    if (!o) return fail(404, "Order not found.");
    if (b?.status === "paid" && o.status === "pending") {
      await env.DB.prepare("UPDATE store_orders SET status = 'paid', paid_at = ? WHERE id = ?").bind(now(), o.id).run();
      if (o.buyer_id) await notify(env, o.buyer_id, user.id, { category: "Servers", title: `Payment confirmed: ${o.item_name}`, detail: `It's delivered next time ${o.mc_name} is online.`, link: "/orders" });
      return json({ ok: true });
    }
    if (b?.status === "cancelled" && o.status === "pending") { await env.DB.prepare("UPDATE store_orders SET status = 'cancelled' WHERE id = ?").bind(o.id).run(); return json({ ok: true }); }
    if (b?.status === "redeliver" && o.status === "delivered") { await env.DB.prepare("UPDATE store_orders SET status = 'paid', delivered_at = NULL WHERE id = ?").bind(o.id).run(); return json({ ok: true }); }
    return fail(400, "That order can't change like that.");
  }
  return fail(404, "Not found.");
}

// ---------- Discord webhooks (per server) ----------
const HOOK_KINDS = ["events", "seasons", "store"] as const;
type HookKind = (typeof HOOK_KINDS)[number];
const HOOK_RE = /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/webhooks\/(\d{5,25})\/([\w-]{20,100})$/;

async function discordSend(url: string, payload: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "Playmn", allowed_mentions: { parse: [] }, ...(payload as object) }) });
  return res.ok;
}
/** Posts to a server's channel for this kind, if the owner connected one. Never throws. */
async function postToDiscord(env: Env, serverId: string, kind: HookKind, embed: Record<string, unknown>) {
  try {
    const hook = await env.DB.prepare("SELECT h.url, s.name, s.slug, s.accent FROM discord_hooks h JOIN servers s ON s.id = h.server_id WHERE h.server_id = ? AND h.kind = ?").bind(serverId, kind).first<{ url: string; name: string; slug: string; accent: string }>();
    if (!hook) return;
    const color = parseInt(hook.accent.replace("#", ""), 16) || 0x4f5bea;
    await discordSend(hook.url, { embeds: [{ color, footer: { text: `${hook.name} · Playmn` }, timestamp: new Date().toISOString(), ...embed }] });
  } catch { /* a broken webhook never breaks the action that triggered it */ }
}
const discordTime = (ms: number) => `<t:${Math.floor(ms / 1000)}:F> (<t:${Math.floor(ms / 1000)}:R>)`;
async function postEventToDiscord(env: Env, serverId: string, name: string, startsAt: number, details: string, prizes: string[]) {
  await postToDiscord(env, serverId, "events", { title: `🏆 ${name}`, url: "https://playmn.app/events", description: `${details}\nStarts ${discordTime(startsAt)}`,
    fields: prizes.length ? [{ name: "Prizes", value: prizes.map((p, i) => `${i + 1}. ${p}`).join("\n").slice(0, 1000) }] : [] });
}
async function postSeasonToDiscord(env: Env, serverId: string, name: string, mode: string, startsAt: number | null, rewards: string) {
  await postToDiscord(env, serverId, "seasons", { title: `📅 ${name}${mode ? ` · ${mode}` : ""}`, description: `${startsAt ? `Starts ${discordTime(startsAt)}` : "Start date coming soon"}${rewards ? `\nRewards: ${rewards}` : ""}` });
}
async function postStoreToDiscord(env: Env, serverId: string, orderId: string) {
  const o = await env.DB.prepare("SELECT mc_name, item_name FROM store_orders WHERE id = ?").bind(orderId).first<{ mc_name: string; item_name: string }>();
  if (o) await postToDiscord(env, serverId, "store", { title: "💎 Thank you!", description: `**${o.mc_name}** just got **${o.item_name}**. Thanks for supporting the server!`, thumbnail: { url: `https://mc-heads.net/avatar/${encodeURIComponent(o.mc_name)}/64` } });
}

async function ownerDiscord(req: Request, env: Env, user: User, path: string, method: string, url: URL): Promise<Response> {
  const sid = url.searchParams.get("server") ?? "";
  const srv = await env.DB.prepare("SELECT id, name FROM servers WHERE id = ? AND owner_id = ?").bind(sid, user.id).first<{ id: string; name: string }>();
  if (!srv) return fail(404, "Server not found.");
  if (path === "/owner/discord" && method === "GET") {
    const { results } = await env.DB.prepare("SELECT kind, channel, guild, updated_at FROM discord_hooks WHERE server_id = ?").bind(sid).all<{ kind: string; channel: string; guild: string; updated_at: number }>();
    return json({ hooks: Object.fromEntries(results.map((h) => [h.kind, { channel: h.channel, guild: h.guild, updatedAt: h.updated_at }])) });
  }
  if (path === "/owner/discord" && method === "PUT") {
    const b = await body<{ kind?: string; url?: string | null }>(req);
    const kind = b?.kind as HookKind;
    if (!HOOK_KINDS.includes(kind)) return fail(400, "Unknown post type.");
    if (!b?.url) {
      await env.DB.prepare("DELETE FROM discord_hooks WHERE server_id = ? AND kind = ?").bind(sid, kind).run();
      return json({ ok: true });
    }
    const hookUrl = b.url.trim();
    if (!HOOK_RE.test(hookUrl)) return fail(400, "Paste a Discord webhook link (Channel settings → Integrations → Webhooks → Copy Webhook URL).");
    // Ask Discord about the webhook: proves it works and gives us the channel name to show.
    let info: { channel_id?: string; guild_id?: string; name?: string } = {};
    try {
      const res = await fetch(hookUrl);
      if (!res.ok) return fail(400, "Discord says this webhook doesn't exist. Copy it again from the channel settings.");
      info = await res.json();
    } catch { return fail(502, "Couldn't reach Discord. Try again."); }
    await env.DB.prepare("INSERT INTO discord_hooks (server_id, kind, url, channel, guild, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (server_id, kind) DO UPDATE SET url = excluded.url, channel = excluded.channel, guild = excluded.guild, updated_at = excluded.updated_at")
      .bind(sid, kind, hookUrl, info.name ? `${info.name}` : "", info.guild_id ?? "", now()).run();
    await postToDiscord(env, sid, kind, { title: "✅ Connected to Playmn", description: `${srv.name} will post **${kind === "store" ? "store thank-yous" : kind}** here.` });
    return json({ ok: true });
  }
  if (path === "/owner/discord/test" && method === "POST") {
    const b = await body<{ kind?: string }>(req);
    const hook = await env.DB.prepare("SELECT url FROM discord_hooks WHERE server_id = ? AND kind = ?").bind(sid, b?.kind ?? "").first<{ url: string }>();
    if (!hook) return fail(404, "Not connected.");
    const ok = await discordSend(hook.url, { embeds: [{ title: "👋 Test from Playmn", description: `If you see this, ${srv.name}'s ${b!.kind} posts land here.`, color: 0x4f5bea }] }).catch(() => false);
    return ok ? json({ ok: true }) : fail(502, "Discord didn't accept the message. The webhook may have been deleted.");
  }
  return fail(404, "Not found.");
}

// ---------- Chat bridge ----------
type ChatSettings = { global: boolean; live: boolean; web: boolean; links: "everyone" | "staff" | "off"; slow: number; words: string[] };
const CHAT_DEFAULTS: ChatSettings = { global: true, live: true, web: true, links: "staff", slow: 0, words: [] };
const chatSettings = (raw: string | null | undefined): ChatSettings => { try { return { ...CHAT_DEFAULTS, ...JSON.parse(raw || "{}") }; } catch { return CHAT_DEFAULTS; } };
const LINK_RE = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|net|org|xyz|gg|io|me|mn|ru|tk|link|click|top|shop|site)\b(?:\/\S*)?/gi;
/** Applies the owner's word list and link rules. Global chat never carries links. Returns null if nothing is left. */
function cleanChat(text: string, cfg: ChatSettings, channel: "server" | "global", staff = false) {
  let t = text.replace(/[\u0000-\u001f\u007f]/g, "").replace(/§./g, "").trim().slice(0, 256);
  if (channel === "global" || cfg.links === "off" || (cfg.links === "staff" && !staff)) t = t.replace(LINK_RE, "[link removed]");
  for (const w of cfg.words) if (w) t = t.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "*".repeat(Math.min(8, w.length)));
  return t || null;
}
const chatOut = (m: { id: number; channel: string; source: string; name: string; text: string; created_at: number; server?: string }) =>
  ({ id: m.id, channel: m.channel, source: m.source, name: m.name, text: m.text, at: m.created_at, server: m.server });

async function withNetworkWords(env: Env, serverId: string, cfg: ChatSettings) {
  const s = await env.DB.prepare("SELECT safety FROM servers WHERE id = ?").bind(serverId).first<{ safety: string }>();
  if (!parse(s?.safety, SAFETY_DEFAULTS).filter) return cfg;
  const net = (await getSetting<string[]>(env, "network_words")) ?? [];
  return { ...cfg, words: [...new Set([...cfg.words, ...net])] };
}
async function pluginChat(req: Request, env: Env, row: { id: string; name: string; chat: string }) {
  const cfg = await withNetworkWords(env, row.id, chatSettings(row.chat));
  const b = await body<{ since?: number; messages?: { name?: string; text?: string; global?: boolean; staff?: boolean }[] }>(req);
  const incoming = (Array.isArray(b?.messages) ? b!.messages : []).slice(0, 50);
  const names = [...new Set(incoming.map((m) => String(m.name ?? "")).filter((n) => /^\w{1,16}$/.test(n)))];
  // Network-banned or muted Playmn accounts can't reach the site or global chat (the server keeps its own chat).
  const blocked = new Set<string>();
  if (names.length) {
    const { results } = await env.DB.prepare(`SELECT lower(name) AS n FROM users WHERE lower(name) IN (${names.map(() => "?").join(", ")})
      AND ((banned_at IS NOT NULL AND (banned_until IS NULL OR banned_until > ?)) OR muted_until > ?)`).bind(...names.map((n) => n.toLowerCase()), now(), now()).all<{ n: string }>();
    results.forEach((x) => blocked.add(x.n));
  }
  const stmts: D1PreparedStatement[] = [];
  for (const m of incoming) {
    const name = String(m.name ?? "");
    if (!/^\w{1,16}$/.test(name) || blocked.has(name.toLowerCase())) continue;
    const channel = m.global && cfg.global ? "global" : "server";
    if (channel === "server" && !cfg.live) continue;
    const text = cleanChat(String(m.text ?? ""), cfg, channel, !!m.staff);
    if (text) stmts.push(env.DB.prepare("INSERT INTO chat_messages (server_id, channel, source, name, text, created_at) VALUES (?, ?, 'game', ?, ?, ?)").bind(row.id, channel, name, text, now()));
  }
  if (stmts.length) await env.DB.batch(stmts);
  // First poll: start at the newest message, so a restart doesn't replay history.
  let since = Math.max(0, Math.floor(Number(b?.since) || 0));
  if (!since) since = (await env.DB.prepare("SELECT COALESCE(MAX(id), 0) AS n FROM chat_messages").first<{ n: number }>())?.n ?? 0;
  const { results } = await env.DB.prepare(`SELECT m.id, m.channel, m.source, m.name, m.text, m.created_at, s.name AS server FROM chat_messages m JOIN servers s ON s.id = m.server_id
    WHERE m.id > ? AND ((m.channel = 'global' AND ? = 1 AND NOT (m.server_id = ? AND m.source = 'game')) OR (m.channel = 'server' AND m.server_id = ? AND m.source = 'web')) ORDER BY m.id LIMIT 100`)
    .bind(since, cfg.global ? 1 : 0, row.id, row.id).all<{ id: number; channel: string; source: string; name: string; text: string; created_at: number; server: string }>();
  const last = results.length ? results[results.length - 1].id : (await env.DB.prepare("SELECT COALESCE(MAX(id), ?) AS n FROM chat_messages").bind(since).first<{ n: number }>())?.n ?? since;
  return json({ since: last, messages: results.map(chatOut), settings: { global: cfg.global, slow: cfg.slow } });
}

async function serverChat(req: Request, env: Env, user: User | null, slug: string, method: string, url: URL) {
  const srv = await env.DB.prepare("SELECT id, chat, owner_id, last_seen_at FROM servers WHERE slug = ? AND connected_at IS NOT NULL AND suspended_at IS NULL").bind(slug).first<{ id: string; chat: string; owner_id: string; last_seen_at: number | null }>();
  if (!srv) return fail(404, "Server not found.");
  const cfg = await withNetworkWords(env, srv.id, chatSettings(srv.chat));
  if (!cfg.live) return json({ enabled: false, messages: [] });
  if (method === "GET") {
    const since = Math.max(0, Math.floor(Number(url.searchParams.get("since")) || 0));
    const { results } = since
      ? await env.DB.prepare("SELECT id, channel, source, name, text, created_at FROM chat_messages WHERE server_id = ? AND channel = 'server' AND id > ? ORDER BY id LIMIT 100").bind(srv.id, since).all<{ id: number; channel: string; source: string; name: string; text: string; created_at: number }>()
      : await env.DB.prepare("SELECT * FROM (SELECT id, channel, source, name, text, created_at FROM chat_messages WHERE server_id = ? AND channel = 'server' ORDER BY id DESC LIMIT 50) ORDER BY id").bind(srv.id).all<{ id: number; channel: string; source: string; name: string; text: string; created_at: number }>();
    return json({ enabled: true, web: cfg.web, online: !!srv.last_seen_at && now() - srv.last_seen_at < 120_000, messages: results.map(chatOut) });
  }
  if (method === "POST") {
    if (!user) return fail(401, "Log in to chat.");
    if (!cfg.web) return fail(403, "This server doesn't take chat from the web.");
    const muted = await mutedFail(env, user); if (muted) return muted;
    if (cfg.slow > 0) {
      const last = await env.DB.prepare("SELECT MAX(created_at) AS t FROM chat_messages WHERE server_id = ? AND source = 'web' AND lower(name) = lower(?)").bind(srv.id, user.name).first<{ t: number | null }>();
      if (last?.t && now() - last.t < cfg.slow * 1000) return fail(429, `Slow mode: wait ${Math.ceil((cfg.slow * 1000 - (now() - last.t)) / 1000)}s.`);
    }
    const b = await body<{ text?: string }>(req);
    const staff = user.id === srv.owner_id || !!(await env.DB.prepare("SELECT 1 FROM team_members WHERE owner_id = ? AND user_id = ?").bind(srv.owner_id, user.id).first());
    const text = cleanChat(String(b?.text ?? ""), cfg, "server", staff);
    if (!text) return fail(400, "Write a message.");
    const r = await env.DB.prepare("INSERT INTO chat_messages (server_id, channel, source, name, text, created_at) VALUES (?, 'server', 'web', ?, ?, ?)").bind(srv.id, user.name, text, now()).run();
    return json({ message: { id: r.meta.last_row_id, channel: "server", source: "web", name: user.name, text, at: now() } }, 201);
  }
  return fail(405, "Method not allowed.");
}

async function ownerChat(req: Request, env: Env, user: User, method: string, url: URL) {
  const srv = await env.DB.prepare("SELECT id, chat FROM servers WHERE id = ? AND owner_id = ?").bind(url.searchParams.get("server") ?? "", user.id).first<{ id: string; chat: string }>();
  if (!srv) return fail(404, "Server not found.");
  if (method === "GET") {
    const today = await env.DB.prepare("SELECT COUNT(*) AS n FROM chat_messages WHERE server_id = ? AND created_at > ?").bind(srv.id, now() - 864e5).first<{ n: number }>();
    return json({ settings: chatSettings(srv.chat), today: today?.n ?? 0 });
  }
  if (method === "PUT") {
    const b = (await body<Partial<ChatSettings>>(req)) ?? {};
    const cur = chatSettings(srv.chat);
    const next: ChatSettings = {
      global: b.global ?? cur.global, live: b.live ?? cur.live, web: b.web ?? cur.web,
      links: (["everyone", "staff", "off"] as const).includes(b.links as "staff") ? (b.links as ChatSettings["links"]) : cur.links,
      slow: [0, 3, 5, 10, 30].includes(Number(b.slow)) ? Number(b.slow) : cur.slow,
      words: Array.isArray(b.words) ? [...new Set(b.words.map((w) => String(w).trim().toLowerCase().slice(0, 30)).filter(Boolean))].slice(0, 100) : cur.words,
    };
    await env.DB.prepare("UPDATE servers SET chat = ? WHERE id = ?").bind(JSON.stringify(next), srv.id).run();
    return json({ settings: next });
  }
  return fail(405, "Method not allowed.");
}

// ---------- Ranked ----------
const RANKED_MODES = ["Sword", "Axe", "Crystal", "UHC", "Pot", "SMP", "Mace"];
const START_RATING = 1000;
function tierOf(rating: number) {
  const steps: [number, string][] = [[2000, "HT1"], [1850, "LT1"], [1700, "HT2"], [1550, "LT2"], [1400, "HT3"], [1300, "LT3"], [1200, "HT4"], [1100, "LT4"], [1000, "HT5"]];
  return steps.find(([min]) => rating >= min)?.[1] ?? "LT5";
}
/** Standard ELO; new players (under 10 games) move faster. */
function eloDelta(a: number, b: number, games: number) {
  const k = games < 10 ? 40 : 24;
  return Math.round(k * (1 - 1 / (1 + 10 ** ((b - a) / 400))));
}

async function reportMatch(env: Env, serverId: string, b: { mode?: string; winner?: string; loser?: string; score?: string }) {
  const mode = RANKED_MODES.find((m) => m.toLowerCase() === String(b.mode ?? "").toLowerCase());
  const winner = String(b.winner ?? ""), loser = String(b.loser ?? "");
  if (!mode) return fail(400, `Unknown mode. Use one of: ${RANKED_MODES.join(", ")}.`);
  if (!/^\w{3,16}$/.test(winner) || !/^\w{3,16}$/.test(loser) || winner.toLowerCase() === loser.toLowerCase()) return fail(400, "Give two different Minecraft names.");
  const score = String(b.score ?? "").replace(/[^0-9-]/g, "").slice(0, 7);
  const wk = winner.toLowerCase(), lk = loser.toLowerCase(), t = now();
  // Integrity: the same pair over and over in a day looks like boosting; banned accounts never gain rating.
  const pair = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ranked_matches WHERE mode = ? AND created_at > ? AND status != 'voided'
    AND ((lower(winner) = ? AND lower(loser) = ?) OR (lower(winner) = ? AND lower(loser) = ?))`).bind(mode, t - 864e5, wk, lk, lk, wk).first<{ n: number }>();
  const banned = await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE lower(name) IN (?, ?) AND banned_at IS NOT NULL AND (banned_until IS NULL OR banned_until > ?)").bind(wk, lk, t).first<{ n: number }>();
  const flag = (banned?.n ?? 0) > 0 ? "Banned player" : (pair?.n ?? 0) >= 5 ? "Same opponents 6+ times in 24h" : "";
  const get = (k: string, name: string) => env.DB.prepare("SELECT * FROM ranked_ratings WHERE name_key = ? AND mode = ?").bind(k, mode).first<{ rating: number; wins: number; losses: number }>()
    .then((r) => r ?? { rating: START_RATING, wins: 0, losses: 0, name });
  const [w, l] = await Promise.all([get(wk, winner), get(lk, loser)]);
  const id = crypto.randomUUID();
  if (flag) {
    await env.DB.prepare("INSERT INTO ranked_matches (id, server_id, mode, winner, loser, score, winner_after, loser_after, status, flag_reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'flagged', ?, ?)")
      .bind(id, serverId, mode, winner, loser, score, w.rating, l.rating, flag, t).run();
    return json({ ok: true, rated: false, reason: flag });
  }
  const gain = Math.max(1, eloDelta(w.rating, l.rating, w.wins + w.losses));
  const loss = Math.max(1, eloDelta(w.rating, l.rating, l.wins + l.losses));
  const wAfter = w.rating + gain, lAfter = Math.max(0, l.rating - loss);
  const up = (k: string, name: string, rating: number, win: boolean) => env.DB.prepare(`INSERT INTO ranked_ratings (name_key, mode, name, rating, peak, wins, losses, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (name_key, mode) DO UPDATE SET name = excluded.name, rating = excluded.rating, peak = MAX(peak, excluded.rating), wins = wins + ?, losses = losses + ?, updated_at = excluded.updated_at`)
    .bind(k, mode, name, rating, Math.max(rating, START_RATING), win ? 1 : 0, win ? 0 : 1, t, win ? 1 : 0, win ? 0 : 1);
  await env.DB.batch([
    up(wk, winner, wAfter, true), up(lk, loser, lAfter, false),
    env.DB.prepare("INSERT INTO ranked_matches (id, server_id, mode, winner, loser, score, winner_delta, loser_delta, winner_after, loser_after, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, serverId, mode, winner, loser, score, gain, -loss, wAfter, lAfter, t),
  ]);
  return json({ ok: true, rated: true, winner: { rating: wAfter, delta: gain, tier: tierOf(wAfter) }, loser: { rating: lAfter, delta: -loss, tier: tierOf(lAfter) } });
}

async function rankedLadder(env: Env, user: User | null, modeIn: string) {
  // Overall: each player's best rating in any mode.
  if (modeIn.toLowerCase() === "overall") {
    const { results } = await env.DB.prepare(`SELECT name, MAX(rating) AS rating, SUM(wins) AS wins, SUM(losses) AS losses FROM ranked_ratings GROUP BY name_key ORDER BY rating DESC LIMIT 100`)
      .all<{ name: string; rating: number; wins: number; losses: number }>();
    const total = await env.DB.prepare("SELECT COUNT(DISTINCT name_key) AS n FROM ranked_ratings").first<{ n: number }>();
    let me = null;
    if (user) {
      const r = await env.DB.prepare("SELECT MAX(rating) AS rating, MAX(peak) AS peak, SUM(wins) AS wins, SUM(losses) AS losses FROM ranked_ratings WHERE name_key = ?").bind(user.name.toLowerCase())
        .first<{ rating: number | null; peak: number; wins: number; losses: number }>();
      if (r?.rating) {
        const place = await env.DB.prepare("SELECT COUNT(*) + 1 AS n FROM (SELECT MAX(rating) AS best FROM ranked_ratings GROUP BY name_key) WHERE best > ?").bind(r.rating).first<{ n: number }>();
        me = { place: place?.n ?? 0, rating: r.rating, peak: r.peak, tier: tierOf(r.rating), peakTier: tierOf(r.peak), wins: r.wins, losses: r.losses, recent: [], series: [], form: `${r.wins} wins, ${r.losses} losses in all modes` };
      }
    }
    return json({ mode: "Overall", total: total?.n ?? 0, ladder: results.map((e) => ({ ...e, tier: tierOf(e.rating) })), me, hosts: [] });
  }
  const mode = RANKED_MODES.find((m) => m.toLowerCase() === modeIn.toLowerCase());
  if (!mode) return fail(404, "Unknown mode.");
  const { results } = await env.DB.prepare("SELECT name, rating, wins, losses FROM ranked_ratings WHERE mode = ? ORDER BY rating DESC LIMIT 100").bind(mode).all<{ name: string; rating: number; wins: number; losses: number }>();
  const total = await env.DB.prepare("SELECT COUNT(*) AS n FROM ranked_ratings WHERE mode = ?").bind(mode).first<{ n: number }>();
  let me = null;
  if (user) {
    const r = await env.DB.prepare("SELECT rating, peak, wins, losses FROM ranked_ratings WHERE name_key = ? AND mode = ?").bind(user.name.toLowerCase(), mode).first<{ rating: number; peak: number; wins: number; losses: number }>();
    if (r) {
      const place = await env.DB.prepare("SELECT COUNT(*) + 1 AS n FROM ranked_ratings WHERE mode = ? AND rating > ?").bind(mode, r.rating).first<{ n: number }>();
      const { results: hist } = await env.DB.prepare(`SELECT CASE WHEN lower(winner) = ?1 THEN winner_after ELSE loser_after END AS r, lower(winner) = ?1 AS won FROM ranked_matches
        WHERE mode = ?2 AND status = 'rated' AND (lower(winner) = ?1 OR lower(loser) = ?1) ORDER BY created_at DESC LIMIT 14`).bind(user.name.toLowerCase(), mode).all<{ r: number; won: number }>();
      const { results: recent } = await env.DB.prepare(`SELECT winner, loser, score, winner_delta, loser_delta, winner_after, loser_after, lower(winner) = ?1 AS won FROM ranked_matches
        WHERE mode = ?2 AND status = 'rated' AND (lower(winner) = ?1 OR lower(loser) = ?1) ORDER BY created_at DESC LIMIT 8`).bind(user.name.toLowerCase(), mode)
        .all<{ winner: string; loser: string; score: string; winner_delta: number; loser_delta: number; winner_after: number; loser_after: number; won: number }>();
      const recentOut = recent.map((m) => ({ opponent: m.won ? m.loser : m.winner, won: !!m.won, score: m.score, delta: m.won ? m.winner_delta : m.loser_delta, theirTier: tierOf(m.won ? m.loser_after : m.winner_after) }));
      me = { place: place?.n ?? 0, rating: r.rating, peak: r.peak, tier: tierOf(r.rating), peakTier: tierOf(r.peak), wins: r.wins, losses: r.losses, recent: recentOut,
        series: hist.map((h) => h.r).reverse(), form: `${hist.filter((h) => h.won).length} wins in last ${hist.length} matches` };
    }
  }
  const { results: hosts } = await env.DB.prepare(`SELECT name, slug, game_address, last_seen_at, players_online FROM servers WHERE ranked = 1 AND connected_at IS NOT NULL AND hidden = 0 AND suspended_at IS NULL
    ORDER BY (last_seen_at > ?) DESC, players_online DESC LIMIT 20`).bind(now() - 120_000).all<{ name: string; slug: string; game_address: string | null; last_seen_at: number | null; players_online: number }>();
  return json({ mode, total: total?.n ?? 0, ladder: results.map((e) => ({ ...e, tier: tierOf(e.rating) })), me,
    hosts: hosts.map((h) => { const online = !!h.last_seen_at && now() - h.last_seen_at < 120_000; return { name: h.name, slug: h.slug, address: h.game_address ?? `${h.slug}.playmn.app`, online, players: online ? h.players_online : 0 }; }) });
}

async function ownerRanked(req: Request, env: Env, user: User, method: string, url: URL) {
  const srv = await env.DB.prepare("SELECT id, ranked FROM servers WHERE id = ? AND owner_id = ?").bind(url.searchParams.get("server") ?? "", user.id).first<{ id: string; ranked: number }>();
  if (!srv) return fail(404, "Server not found.");
  if (method === "PUT") {
    const b = await body<{ ranked?: boolean }>(req);
    await env.DB.prepare("UPDATE servers SET ranked = ? WHERE id = ?").bind(b?.ranked ? 1 : 0, srv.id).run();
    return json({ ranked: !!b?.ranked });
  }
  const [{ results }, today] = await Promise.all([
    env.DB.prepare("SELECT mode, winner, loser, score, winner_delta, loser_delta, status, flag_reason, created_at FROM ranked_matches WHERE server_id = ? ORDER BY created_at DESC LIMIT 50").bind(srv.id).all(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM ranked_matches WHERE server_id = ? AND created_at > ?").bind(srv.id, now() - 864e5).first<{ n: number }>(),
  ]);
  return json({ ranked: !!srv.ranked, today: today?.n ?? 0, matches: results });
}

async function adminRanked(env: Env, url: URL) {
  const view = url.searchParams.get("view") === "all" ? "all" : "flagged";
  const { results } = await env.DB.prepare(`SELECT m.*, s.name AS server FROM ranked_matches m JOIN servers s ON s.id = m.server_id ${view === "flagged" ? "WHERE m.status = 'flagged'" : ""} ORDER BY m.created_at DESC LIMIT 100`).all();
  const n = async (sql: string, ...b: unknown[]) => (await env.DB.prepare(sql).bind(...b).first<{ n: number }>())?.n ?? 0;
  return json({
    matches: results,
    stats: { today: await n("SELECT COUNT(*) AS n FROM ranked_matches WHERE created_at > ?", now() - 864e5), flagged: await n("SELECT COUNT(*) AS n FROM ranked_matches WHERE status = 'flagged'"),
      players: await n("SELECT COUNT(DISTINCT name_key) AS n FROM ranked_ratings"), hosts: await n("SELECT COUNT(*) AS n FROM servers WHERE ranked = 1 AND suspended_at IS NULL") },
  });
}
/** approve: rate a flagged match now. void: undo a rated match's rating change (or drop a flagged one). */
async function adminRankedAction(env: Env, matchId: string, action: string) {
  const m = await env.DB.prepare("SELECT * FROM ranked_matches WHERE id = ?").bind(matchId).first<{ id: string; server_id: string; mode: string; winner: string; loser: string; score: string; winner_delta: number; loser_delta: number; status: string }>();
  if (!m) return fail(404, "Match not found.");
  if (action === "void") {
    const stmts = [env.DB.prepare("UPDATE ranked_matches SET status = 'voided' WHERE id = ?").bind(m.id)];
    if (m.status === "rated") {
      stmts.push(env.DB.prepare("UPDATE ranked_ratings SET rating = MAX(0, rating - ?), wins = MAX(0, wins - 1) WHERE name_key = ? AND mode = ?").bind(m.winner_delta, m.winner.toLowerCase(), m.mode));
      stmts.push(env.DB.prepare("UPDATE ranked_ratings SET rating = rating - ?, losses = MAX(0, losses - 1) WHERE name_key = ? AND mode = ?").bind(m.loser_delta, m.loser.toLowerCase(), m.mode));
    }
    await env.DB.batch(stmts);
    return json({ ok: true });
  }
  if (action === "approve" && m.status === "flagged") {
    // An admin looked at it and it's fine: rate it now (rateDirect re-inserts the match as rated).
    await env.DB.prepare("DELETE FROM ranked_matches WHERE id = ?").bind(m.id).run();
    return rateDirect(env, m);
  }
  return fail(400, "Unknown action.");
}
async function rateDirect(env: Env, m: { id: string; server_id: string; mode: string; winner: string; loser: string; score: string }) {
  const get = (k: string) => env.DB.prepare("SELECT rating, wins, losses FROM ranked_ratings WHERE name_key = ? AND mode = ?").bind(k, m.mode).first<{ rating: number; wins: number; losses: number }>().then((r) => r ?? { rating: START_RATING, wins: 0, losses: 0 });
  const [w, l] = await Promise.all([get(m.winner.toLowerCase()), get(m.loser.toLowerCase())]);
  const gain = Math.max(1, eloDelta(w.rating, l.rating, w.wins + w.losses)), loss = Math.max(1, eloDelta(w.rating, l.rating, l.wins + l.losses));
  const t = now();
  const up = (name: string, rating: number, win: boolean) => env.DB.prepare(`INSERT INTO ranked_ratings (name_key, mode, name, rating, peak, wins, losses, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (name_key, mode) DO UPDATE SET rating = excluded.rating, peak = MAX(peak, excluded.rating), wins = wins + ?, losses = losses + ?, updated_at = excluded.updated_at`)
    .bind(name.toLowerCase(), m.mode, name, rating, Math.max(rating, START_RATING), win ? 1 : 0, win ? 0 : 1, t, win ? 1 : 0, win ? 0 : 1);
  await env.DB.batch([up(m.winner, w.rating + gain, true), up(m.loser, Math.max(0, l.rating - loss), false),
    env.DB.prepare("INSERT INTO ranked_matches (id, server_id, mode, winner, loser, score, winner_delta, loser_delta, winner_after, loser_after, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(m.id, m.server_id, m.mode, m.winner, m.loser, m.score, gain, -loss, w.rating + gain, Math.max(0, l.rating - loss), t)]);
  return json({ ok: true });
}

// ---------- Owner network settings & safety ----------
type NetworkSettings = { region: string; listed: boolean; events: boolean; forum: boolean };
type SafetySettings = { words: boolean; bans: boolean; anticheat: boolean; alts: boolean; filter: boolean; warn: boolean };
const NET_DEFAULTS: NetworkSettings = { region: "Ulaanbaatar", listed: true, events: true, forum: true };
const SAFETY_DEFAULTS: SafetySettings = { words: true, bans: true, anticheat: false, alts: false, filter: true, warn: true };
const REGIONS = ["Ulaanbaatar", "Erdenet", "Darkhan", "Seoul", "Tokyo", "Singapore", "Frankfurt"];
const parse = <T,>(raw: string | null | undefined, d: T): T => { try { return { ...d, ...JSON.parse(raw || "{}") }; } catch { return d; } };
/** "Safe server": at least 3 of the 4 sharing options on. */
const safeBadge = (raw: string | null | undefined) => { const s = parse(raw, SAFETY_DEFAULTS); return [s.words, s.bans, s.anticheat, s.alts].filter(Boolean).length >= 3; };

async function ownerNetwork(req: Request, env: Env, user: User, path: string, method: string, url: URL) {
  const srv = await env.DB.prepare("SELECT id, name, ranked, network, safety, chat FROM servers WHERE id = ? AND owner_id = ?").bind(url.searchParams.get("server") ?? "", user.id).first<{ id: string; name: string; ranked: number; network: string; safety: string; chat: string }>();
  if (!srv) return fail(404, "Server not found.");
  if (path === "/owner/network") {
    if (method === "PUT") {
      const b = (await body<Partial<NetworkSettings> & { ranked?: boolean }>(req)) ?? {};
      const cur = parse(srv.network, NET_DEFAULTS);
      const next: NetworkSettings = { region: REGIONS.includes(String(b.region)) ? String(b.region) : cur.region, listed: b.listed ?? cur.listed, events: b.events ?? cur.events, forum: b.forum ?? cur.forum };
      await env.DB.prepare("UPDATE servers SET network = ?, ranked = COALESCE(?, ranked) WHERE id = ?").bind(JSON.stringify(next), b.ranked === undefined ? null : b.ranked ? 1 : 0, srv.id).run();
    }
    const fresh = await env.DB.prepare("SELECT ranked, network FROM servers WHERE id = ?").bind(srv.id).first<{ ranked: number; network: string }>();
    const n = async (sql: string, ...b: unknown[]) => (await env.DB.prepare(sql).bind(...b).first<{ n: number }>())?.n ?? 0;
    return json({ settings: { ...parse(fresh!.network, NET_DEFAULTS), ranked: !!fresh!.ranked }, regions: REGIONS,
      stats: { matchesToday: await n("SELECT COUNT(*) AS n FROM ranked_matches WHERE server_id = ? AND created_at > ?", srv.id, now() - 864e5),
        players: await n("SELECT COUNT(DISTINCT lower(winner)) + COUNT(DISTINCT lower(loser)) AS n FROM ranked_matches WHERE server_id = ? AND created_at > ?", srv.id, now() - 7 * 864e5),
        events: await n("SELECT COUNT(*) AS n FROM events WHERE server_id = ? AND published = 1 AND ended_at IS NULL", srv.id) } });
  }
  // /owner/safety
  if (method === "PUT") {
    const b = (await body<Partial<SafetySettings>>(req)) ?? {};
    const cur = parse(srv.safety, SAFETY_DEFAULTS);
    const next = Object.fromEntries(Object.keys(SAFETY_DEFAULTS).map((k) => [k, typeof b[k as keyof SafetySettings] === "boolean" ? b[k as keyof SafetySettings] : cur[k as keyof SafetySettings]])) as SafetySettings;
    await env.DB.prepare("UPDATE servers SET safety = ? WHERE id = ?").bind(JSON.stringify(next), srv.id).run();
    srv.safety = JSON.stringify(next);
  }
  const words = parse(srv.chat, { words: [] as string[] }).words.length;
  const banned = await env.DB.prepare(`SELECT COUNT(DISTINCT u.id) AS n FROM users u JOIN player_stats ps ON lower(ps.name) = lower(u.name) AND ps.server_id = ?
    WHERE u.banned_at IS NOT NULL`).bind(srv.id).first<{ n: number }>();
  const flagged = await env.DB.prepare("SELECT COUNT(*) AS n FROM ranked_matches WHERE server_id = ? AND status != 'rated'").bind(srv.id).first<{ n: number }>();
  return json({ settings: parse(srv.safety, SAFETY_DEFAULTS), safe: safeBadge(srv.safety), stats: { words, bannedPlayers: banned?.n ?? 0, flagged: flagged?.n ?? 0 } });
}

// ---------- Achievements ----------
type AchRow = { id: string; server_id: string; name: string; description: string; icon: string; kind: string; stat: string | null; goal: number | null; hidden: number; active: number; created_at: number };
const ACH_STATS: Record<string, { label: string; column: string; scale: number }> = {
  playtime: { label: "Hours played", column: "playtime", scale: 3600 }, blocks: { label: "Blocks mined", column: "blocks", scale: 1 }, mobs: { label: "Mobs killed", column: "mobs", scale: 1 },
};
const ACH_ICONS = ["diamond", "sword", "pickaxe", "clock", "star", "dragon", "crown", "heart"];
const rarity = (earners: number, players: number) => (players > 0 ? Math.round((earners / players) * 1000) / 10 : 0);
/** Grants stat-goal achievements to these players if their totals now reach the goal. */
async function checkStatAchievements(env: Env, serverId: string, names: string[]) {
  const valid = names.filter((n) => /^\w{1,16}$/.test(n)).slice(0, 90);
  if (!valid.length) return;
  const { results: achs } = await env.DB.prepare("SELECT id, stat, goal FROM achievements WHERE server_id = ? AND kind = 'stat' AND active = 1").bind(serverId).all<{ id: string; stat: string; goal: number }>();
  if (!achs.length) return;
  const stmts: D1PreparedStatement[] = [];
  for (const a of achs) {
    const st = ACH_STATS[a.stat];
    if (!st) continue;
    stmts.push(env.DB.prepare(`INSERT OR IGNORE INTO player_achievements (achievement_id, name_key, name, earned_at)
      SELECT ?, lower(name), name, ? FROM player_stats WHERE server_id = ? AND ${st.column} >= ? AND lower(name) IN (${valid.map(() => "?").join(", ")})`)
      .bind(a.id, now(), serverId, a.goal * st.scale, ...valid.map((n) => n.toLowerCase())));
  }
  if (stmts.length) await env.DB.batch(stmts);
}

async function ownerAchievements(req: Request, env: Env, user: User, path: string, method: string, url: URL) {
  const sid = url.searchParams.get("server") ?? "";
  const srv = await env.DB.prepare("SELECT id FROM servers WHERE id = ? AND owner_id = ?").bind(sid, user.id).first();
  if (!srv) return fail(404, "Server not found.");
  if (path === "/owner/achievements" && method === "GET") {
    const players = (await env.DB.prepare("SELECT COUNT(*) AS n FROM player_stats WHERE server_id = ?").bind(sid).first<{ n: number }>())?.n ?? 0;
    const { results } = await env.DB.prepare("SELECT a.*, (SELECT COUNT(*) FROM player_achievements p WHERE p.achievement_id = a.id) AS earners FROM achievements a WHERE a.server_id = ? ORDER BY a.created_at").bind(sid).all<AchRow & { earners: number }>();
    return json({ players, stats: Object.entries(ACH_STATS).map(([id, v]) => ({ id, label: v.label })), icons: ACH_ICONS,
      achievements: results.map((a) => ({ id: a.id, name: a.name, description: a.description, icon: a.icon, kind: a.kind, stat: a.stat, goal: a.goal, hidden: !!a.hidden, active: !!a.active, earners: a.earners, rarity: rarity(a.earners, players) })) });
  }
  const clean = (b: { name?: string; description?: string; icon?: string; kind?: string; stat?: string; goal?: number; hidden?: boolean; active?: boolean }) => {
    const name = String(b.name ?? "").trim().slice(0, 40);
    if (name.length < 2) return "Give it a name.";
    const kind = b.kind === "custom" ? "custom" : "stat";
    if (kind === "stat" && (!ACH_STATS[String(b.stat)] || !(Number(b.goal) >= 1 && Number(b.goal) <= 1e9))) return "Pick a stat and a goal.";
    return { name, description: String(b.description ?? "").trim().slice(0, 120), icon: ACH_ICONS.includes(String(b.icon)) ? String(b.icon) : "star", kind,
      stat: kind === "stat" ? String(b.stat) : null, goal: kind === "stat" ? Math.round(Number(b.goal)) : null, hidden: b.hidden ? 1 : 0, active: b.active === false ? 0 : 1 };
  };
  if (path === "/owner/achievements" && method === "POST") {
    const f = clean((await body(req)) ?? {});
    if (typeof f === "string") return fail(400, f);
    const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM achievements WHERE server_id = ?").bind(sid).first<{ n: number }>();
    if ((count?.n ?? 0) >= 100) return fail(400, "Up to 100 achievements per server.");
    const aid = id();
    await env.DB.prepare("INSERT INTO achievements (id, server_id, name, description, icon, kind, stat, goal, hidden, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(aid, sid, f.name, f.description, f.icon, f.kind, f.stat, f.goal, f.hidden, f.active, now()).run();
    // Players who already reach the goal get it right away.
    if (f.kind === "stat") {
      const st = ACH_STATS[f.stat!];
      await env.DB.prepare(`INSERT OR IGNORE INTO player_achievements (achievement_id, name_key, name, earned_at) SELECT ?, lower(name), name, ? FROM player_stats WHERE server_id = ? AND ${st.column} >= ?`)
        .bind(aid, now(), sid, f.goal! * st.scale).run();
    }
    return json({ id: aid }, 201);
  }
  const one = path.match(/^\/owner\/achievements\/([\w-]+)$/);
  if (one) {
    const a = await env.DB.prepare("SELECT id FROM achievements WHERE id = ? AND server_id = ?").bind(one[1], sid).first();
    if (!a) return fail(404, "Not found.");
    if (method === "DELETE") { await env.DB.prepare("DELETE FROM achievements WHERE id = ?").bind(one[1]).run(); return json({ ok: true }); }
    if (method === "PATCH") {
      const f = clean((await body(req)) ?? {});
      if (typeof f === "string") return fail(400, f);
      await env.DB.prepare("UPDATE achievements SET name = ?, description = ?, icon = ?, kind = ?, stat = ?, goal = ?, hidden = ?, active = ? WHERE id = ?")
        .bind(f.name, f.description, f.icon, f.kind, f.stat, f.goal, f.hidden, f.active, one[1]).run();
      return json({ ok: true });
    }
  }
  return fail(404, "Not found.");
}

/** Players worth a heads-up to staff (if the owner turned "Warn staff" on): muted on Playmn, or held by ranked integrity in the last 30 days. */
async function riskyAmong(env: Env, serverId: string, names: string[]) {
  const s = await env.DB.prepare("SELECT safety FROM servers WHERE id = ?").bind(serverId).first<{ safety: string }>();
  if (!parse(s?.safety, SAFETY_DEFAULTS).warn) return [];
  const lower = names.map((n) => n.toLowerCase()).slice(0, 90), q = lower.map(() => "?").join(", ");
  const [{ results: muted }, { results: flagged }] = await Promise.all([
    env.DB.prepare(`SELECT name FROM users WHERE lower(name) IN (${q}) AND muted_until > ?`).bind(...lower, now()).all<{ name: string }>(),
    env.DB.prepare(`SELECT DISTINCT winner AS name FROM ranked_matches WHERE status != 'rated' AND created_at > ? AND lower(winner) IN (${q})`).bind(now() - 30 * 864e5, ...lower).all<{ name: string }>(),
  ]);
  const out = new Map<string, string>();
  muted.forEach((m) => out.set(m.name.toLowerCase(), "muted on Playmn for chat abuse"));
  flagged.forEach((m) => out.set(m.name.toLowerCase(), out.has(m.name.toLowerCase()) ? `${out.get(m.name.toLowerCase())}, ranked matches held for review` : "ranked matches held for review (possible boosting)"));
  return [...out].map(([k, reason]) => ({ name: names.find((n) => n.toLowerCase() === k) ?? k, reason }));
}

// ---------- Event brackets (single elimination) ----------
type EMatch = { id: string; round: number; slot: number; a: string | null; b: string | null; winner: string | null; score: string };
async function bracketOf(env: Env, eventId: string) {
  const ev = await env.DB.prepare("SELECT id, name, mode, rounds, winner, ended_at FROM events WHERE id = ?").bind(eventId).first<{ id: string; name: string; mode: string; rounds: number; winner: string | null; ended_at: number | null }>();
  if (!ev || !ev.rounds) return { rounds: 0, matches: [] as EMatch[], winner: null };
  const { results } = await env.DB.prepare("SELECT id, round, slot, a, b, winner, score FROM event_matches WHERE event_id = ? ORDER BY round, slot").bind(eventId).all<EMatch>();
  return { rounds: ev.rounds, matches: results, winner: ev.winner };
}
/** Puts a match's winner into the next round (or finishes the event after the final). */
async function advance(env: Env, eventId: string, rounds: number, m: EMatch, winner: string) {
  if (m.round >= rounds) {
    await env.DB.prepare("UPDATE events SET winner = ?, ended_at = ? WHERE id = ?").bind(winner, now(), eventId).run();
    return;
  }
  const next = { round: m.round + 1, slot: Math.floor(m.slot / 2) };
  const side = m.slot % 2 === 0 ? "a" : "b";
  await env.DB.prepare(`UPDATE event_matches SET ${side} = ? WHERE event_id = ? AND round = ? AND slot = ?`).bind(winner, eventId, next.round, next.slot).run();
}
async function ownerBracket(req: Request, env: Env, user: User, eventId: string, matchId: string | undefined, method: string) {
  const ev = await env.DB.prepare(`SELECT e.id, e.name, e.mode, e.players, e.rounds, e.winner, e.ended_at, e.server_id, e.prizes FROM events e JOIN servers s ON s.id = e.server_id WHERE e.id = ? AND s.owner_id = ?`)
    .bind(eventId, user.id).first<{ id: string; name: string; mode: string; players: number; rounds: number; winner: string | null; ended_at: number | null; server_id: string; prizes: string }>();
  if (!ev) return fail(404, "Event not found.");
  if (!matchId && method === "GET") return json(await bracketOf(env, ev.id));
  // Start: seed registered players by their rating in the event's mode (best first), pad with byes.
  if (!matchId && method === "POST") {
    if (ev.rounds) return fail(400, "The bracket already started.");
    const { results: regs } = await env.DB.prepare(`SELECT u.name, COALESCE(r.rating, 0) AS rating FROM event_registrations er JOIN users u ON u.id = er.user_id
      LEFT JOIN ranked_ratings r ON r.name_key = lower(u.name) AND r.mode = ? WHERE er.event_id = ? ORDER BY rating DESC, er.at`).bind(ev.mode, ev.id).all<{ name: string; rating: number }>();
    if (regs.length < 2) return fail(400, "At least 2 registered players are needed.");
    const size = 2 ** Math.ceil(Math.log2(regs.length)), rounds = Math.log2(size);
    // Standard seeding order (1 vs last, 2 vs second last…, spread across the bracket).
    let order = [1];
    while (order.length < size) order = order.flatMap((x) => [x, order.length * 2 + 1 - x]);
    const seeded = order.map((seed) => regs[seed - 1]?.name ?? null);
    const stmts: D1PreparedStatement[] = [];
    for (let r = 1; r <= rounds; r++) for (let slot = 0; slot < size / 2 ** r; slot++) {
      const a = r === 1 ? seeded[slot * 2] : null, b = r === 1 ? seeded[slot * 2 + 1] : null;
      stmts.push(env.DB.prepare("INSERT INTO event_matches (id, event_id, round, slot, a, b) VALUES (?, ?, ?, ?, ?, ?)").bind(id(), ev.id, r, slot, a, b));
    }
    stmts.push(env.DB.prepare("UPDATE events SET rounds = ? WHERE id = ?").bind(rounds, ev.id));
    await env.DB.batch(stmts);
    // Byes: a lone player goes straight through.
    const { results: first } = await env.DB.prepare("SELECT id, round, slot, a, b, winner, score FROM event_matches WHERE event_id = ? AND round = 1").bind(ev.id).all<EMatch>();
    for (const m of first) if ((m.a && !m.b) || (!m.a && m.b)) {
      const w = (m.a ?? m.b)!;
      await env.DB.prepare("UPDATE event_matches SET winner = ?, score = 'bye' WHERE id = ?").bind(w, m.id).run();
      await advance(env, ev.id, rounds, m, w);
    }
    return json(await bracketOf(env, ev.id));
  }
  // Set a match winner.
  if (matchId && method === "POST") {
    const b = await body<{ winner?: string; score?: string }>(req);
    const m = await env.DB.prepare("SELECT id, round, slot, a, b, winner, score FROM event_matches WHERE id = ? AND event_id = ?").bind(matchId, ev.id).first<EMatch>();
    if (!m) return fail(404, "Match not found.");
    if (m.winner) return fail(400, "This match already has a winner.");
    if (!m.a || !m.b) return fail(400, "Both players aren't known yet.");
    const w = b?.winner === m.a || b?.winner === m.b ? b.winner : null;
    if (!w) return fail(400, "Pick one of the two players.");
    await env.DB.prepare("UPDATE event_matches SET winner = ?, score = ? WHERE id = ?").bind(w, String(b?.score ?? "").replace(/[^0-9-]/g, "").slice(0, 7), m.id).run();
    await advance(env, ev.id, ev.rounds, m, w);
    if (m.round >= ev.rounds) {
      const prizes = (() => { try { return JSON.parse(ev.prizes) as string[]; } catch { return []; } })();
      const champ = await env.DB.prepare("SELECT id FROM users WHERE lower(name) = lower(?)").bind(w).first<{ id: string }>();
      if (champ) await notify(env, champ.id, user.id, { category: "Achievements", title: `You won ${ev.name}! 🏆`, detail: prizes[0] ? `Prize: ${prizes[0]}` : "Congrats, champion.", link: "/events" });
      await postToDiscord(env, ev.server_id, "events", { title: `🏆 ${w} won ${ev.name}!`, description: prizes[0] ? `Prize: ${prizes[0]}` : "GG to everyone who played." });
    }
    return json(await bracketOf(env, ev.id));
  }
  if (!matchId && method === "DELETE") {
    if (ev.winner) return fail(400, "The event is finished.");
    await env.DB.batch([env.DB.prepare("DELETE FROM event_matches WHERE event_id = ?").bind(ev.id), env.DB.prepare("UPDATE events SET rounds = 0 WHERE id = ?").bind(ev.id)]);
    return json({ ok: true });
  }
  return fail(405, "Method not allowed.");
}

// ---------- Admin safety signals & trusted mods ----------
async function adminSafety(req: Request, env: Env, path: string, method: string) {
  if (path === "/admin/safety" && method === "GET") {
    const [net, rejected, { results: servers }] = await Promise.all([
      getSetting<string[]>(env, "network_words"), getSetting<string[]>(env, "rejected_words"),
      env.DB.prepare("SELECT name, chat, safety FROM servers WHERE suspended_at IS NULL").all<{ name: string; chat: string; safety: string }>(),
    ]);
    const done = new Set([...(net ?? []), ...(rejected ?? [])]);
    const tally = new Map<string, string[]>();
    for (const sv of servers) {
      if (!parse(sv.safety, SAFETY_DEFAULTS).words) continue;
      for (const w of chatSettings(sv.chat).words) if (!done.has(w)) tally.set(w, [...(tally.get(w) ?? []), sv.name]);
    }
    const words = [...tally].map(([word, by]) => ({ word, servers: by.length, by: by.slice(0, 5), kind: new RegExp(LINK_RE.source, "i").test(word) ? "Link" : "Word" })).sort((a, b) => b.servers - a.servers).slice(0, 100);
    const t = now();
    const { results: flagged } = await env.DB.prepare(`SELECT u.id, u.name, u.banned_at, u.banned_until, u.ban_reason, u.muted_until,
        (SELECT COUNT(*) FROM ranked_matches m WHERE m.status != 'rated' AND (lower(m.winner) = lower(u.name) OR lower(m.loser) = lower(u.name))) AS held,
        (SELECT COUNT(*) FROM reports r LEFT JOIN posts p ON r.kind = 'post' AND p.id = r.target_id WHERE r.status = 'removed' AND p.user_id = u.id) AS removed
      FROM users u WHERE (u.banned_at IS NOT NULL AND (u.banned_until IS NULL OR u.banned_until > ?)) OR u.muted_until > ?
        OR EXISTS (SELECT 1 FROM ranked_matches m WHERE m.status != 'rated' AND (lower(m.winner) = lower(u.name) OR lower(m.loser) = lower(u.name)))
      ORDER BY u.banned_at IS NOT NULL DESC, held DESC LIMIT 50`).bind(t, t).all<{ id: string; name: string; banned_at: number | null; banned_until: number | null; ban_reason: string | null; muted_until: number | null; held: number; removed: number }>();
    const { results: mods } = await env.DB.prepare(`SELECT u.id, u.name, u.trusted, COUNT(*) AS reports, SUM(r.status = 'removed') AS upheld, SUM(r.status != 'open') AS resolved,
        (SELECT s.name FROM servers s WHERE s.owner_id = u.id LIMIT 1) AS owns,
        (SELECT s.name || ' · ' || t.role FROM team_members t JOIN servers s ON s.owner_id = t.owner_id WHERE t.user_id = u.id LIMIT 1) AS staff
      FROM reports r JOIN users u ON u.id = r.reporter_id GROUP BY u.id ORDER BY u.trusted DESC, reports DESC LIMIT 50`).all<{ id: string; name: string; trusted: number; reports: number; upheld: number; resolved: number; owns: string | null; staff: string | null }>();
    return json({
      words, network: net ?? [],
      players: flagged.map((f) => ({ id: f.id, name: f.name, signals: [
        f.banned_at && (!f.banned_until || f.banned_until > t) ? `Banned${f.ban_reason ? `: ${f.ban_reason}` : ""}` : null,
        f.muted_until && f.muted_until > t ? "Muted" : null, f.held ? `${f.held} ranked match${f.held > 1 ? "es" : ""} held` : null, f.removed ? `${f.removed} post${f.removed > 1 ? "s" : ""} removed` : null,
      ].filter(Boolean) })),
      mods: mods.map((m) => ({ id: m.id, name: m.name, trusted: !!m.trusted, reports: m.reports, upheld: m.resolved ? Math.round((m.upheld / m.resolved) * 100) : null,
        role: m.owns ? `${m.owns} · Owner` : m.staff ?? "Player", candidate: !m.trusted && m.reports >= 25 && m.resolved > 0 && m.upheld / m.resolved >= 0.9 })),
    });
  }
  if (path === "/admin/safety/words" && method === "POST") {
    const b = await body<{ word?: string; action?: string }>(req);
    const word = String(b?.word ?? "").trim().toLowerCase().slice(0, 60);
    if (!word || !["add", "reject", "remove"].includes(b?.action ?? "")) return fail(400, "Bad request.");
    const key = b!.action === "reject" ? "rejected_words" : "network_words";
    const cur = (await getSetting<string[]>(env, key)) ?? [];
    await putSetting(env, key, b!.action === "remove" ? cur.filter((w) => w !== word) : [...new Set([...cur, word])].slice(0, 2000));
    return json({ ok: true });
  }
  const tm = path.match(/^\/admin\/safety\/trusted\/([\w-]+)$/);
  if (tm && method === "PUT") {
    const b = await body<{ trusted?: boolean }>(req);
    await env.DB.prepare("UPDATE users SET trusted = ? WHERE id = ?").bind(b?.trusted ? 1 : 0, tm[1]).run();
    return json({ ok: true });
  }
  return fail(404, "Not found.");
}

// ---------- Server websites & branding (/s/<slug>) ----------
type Brand = { tagline: string; discord: string; website: string; bedrockPort: number | null; footer: string; rounded: boolean; rules: { title: string; text: string }[]; punishments: { when: string; what: string }[] };
const BRAND_DEFAULTS: Brand = {
  tagline: "", discord: "", website: "", bedrockPort: null, footer: "", rounded: true,
  rules: [{ title: "Be respectful", text: "No harassment or hate speech." }, { title: "No cheating", text: "No hacked clients, x-ray or exploits." }, { title: "Keep chat clean", text: "No spam or advertising." }, { title: "Listen to staff", text: "Appeals go to Discord." }],
  punishments: [{ when: "First time", what: "Warning" }, { when: "Second time", what: "24 h mute or ban" }, { when: "Cheating or hate speech", what: "Permanent ban" }],
};
/** Uploaded banners are served from their own URL (cached); presets are static files. */
const bannerUrl = (slug: string, banner: string | null) => (!banner ? BANNER_PRESETS[0] : banner.startsWith("data:") ? `/api/site/${slug}/banner?v=${banner.length}` : banner);
const BANNER_PRESETS = ["/blob/7a8e310191519f54957ac5f25b177bbd.jpg", "/blob/4c3ab044d482a0e3b14c803ef4918413.jpg"];
const cleanUrl = (u: unknown, hosts?: RegExp) => { const v = String(u ?? "").trim().slice(0, 200); if (!v) return ""; try { const x = new URL(v.startsWith("http") ? v : `https://${v}`); return x.protocol === "https:" && (!hosts || hosts.test(x.hostname)) ? x.toString() : ""; } catch { return ""; } };

type Mode = { id: string; name: string; text: string; version: string; join: string; icon: string; image: string; live: boolean; onSite: boolean };
const MODE_IMG = /^\/blob\/[0-9a-f]{32}\.(png|jpg)$/;
const MODE_UPLOAD = /^\/api\/site\/[a-z0-9-]{1,30}\/modes\/[\w-]{1,40}\.jpg\?v=\d+$/;
function cleanMode(x: unknown): Mode | null {
  const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const name = String(o.name ?? "").trim().slice(0, 40);
  if (!name) return null;
  return {
    id: String(o.id ?? crypto.randomUUID()).replace(/[^\w-]/g, "").slice(0, 40) || crypto.randomUUID(), name,
    text: String(o.text ?? "").slice(0, 120), version: String(o.version ?? "").slice(0, 20), join: String(o.join ?? "").slice(0, 80),
    icon: MODE_IMG.test(String(o.icon)) ? String(o.icon) : "/blob/1bad8c8ff0952b934f4d1310c0375b89.png",
    image: MODE_IMG.test(String(o.image)) || MODE_UPLOAD.test(String(o.image)) ? String(o.image) : "/blob/4c3ab044d482a0e3b14c803ef4918413.jpg",
    live: o.live !== false, onSite: o.onSite !== false,
  };
}
const parseModes = (s: string | null) => { try { return (JSON.parse(s ?? "[]") as unknown[]).map(cleanMode).filter((m): m is Mode => !!m); } catch { return []; } };

async function siteData(env: Env, slug: string) {
  const row = await env.DB.prepare(`SELECT ${SERVER_COLS.split(", ").map((c) => "s." + c).join(", ")}, s.brand, s.banner, s.layout, s.modes, u.name AS owner FROM servers s JOIN users u ON u.id = s.owner_id WHERE s.slug = ? AND s.connected_at IS NOT NULL AND s.suspended_at IS NULL`)
    .bind(slug).first<ServerRow & { brand: string; banner: string | null; layout: string | null; modes: string; owner: string }>();
  if (!row) return fail(404, "Server not found.");
  const brand = parse(row.brand, BRAND_DEFAULTS);
  const [{ results: staff }, { results: items }, { results: events }, { results: seasons }, peak] = await Promise.all([
    env.DB.prepare(`SELECT u.name, u.discord_id, u.discord_avatar, t.role FROM team_members t JOIN users u ON u.id = t.user_id WHERE t.owner_id = (SELECT owner_id FROM servers WHERE id = ?) AND (t.server_id IS NULL OR t.server_id = ?)`).bind(row.id, row.id).all<{ name: string; discord_id: string | null; discord_avatar: string | null; role: string }>(),
    env.DB.prepare("SELECT * FROM store_items WHERE server_id = ? AND active = 1 ORDER BY sort, price LIMIT 6").bind(row.id).all<ItemRow>(),
    env.DB.prepare(`SELECT ${EVENT_COLS} FROM events e WHERE e.server_id = ? AND e.published = 1 AND (e.ended_at IS NULL OR e.ended_at > ?) ORDER BY e.starts_at LIMIT 4`).bind(row.id, now() - 864e5).all<EventRow>(),
    env.DB.prepare(`SELECT ${SEASON_COLS} FROM seasons x WHERE x.server_id = ? AND x.announced = 1 ORDER BY x.created_at DESC LIMIT 3`).bind(row.id).all<SeasonRow>(),
    env.DB.prepare("SELECT MAX(peak) AS n FROM server_history WHERE server_id = ? AND hour > ?").bind(row.id, now() - 7 * 864e5).first<{ n: number | null }>(),
  ]);
  return json({ site: {
    ...publicServer(row), owner: row.owner, brand, banner: bannerUrl(row.slug, row.banner), layout: (() => { try { return row.layout ? JSON.parse(row.layout) : null; } catch { return null; } })(), modes: parseModes(row.modes).filter((m) => m.onSite), peak7d: peak?.n ?? 0,
    staff: [{ name: row.owner, role: "Owner" }, ...staff.map((m) => ({ name: m.name, role: m.role }))],
    items: items.map((i) => itemOut(i)), events: events.map(eventOut), seasons: seasons.map(seasonOut),
    leaderboards: await leaderboards(env, row.id, row.boards, 5),
  } });
}

async function ownerBranding(req: Request, env: Env, user: User, method: string, url: URL) {
  const srv = await env.DB.prepare("SELECT id, slug, brand, banner, accent, logo, description, game_address FROM servers WHERE id = ? AND owner_id = ?").bind(url.searchParams.get("server") ?? "", user.id)
    .first<{ id: string; slug: string; brand: string; banner: string | null; accent: string; logo: string | null; description: string; game_address: string | null }>();
  if (!srv) return fail(404, "Server not found.");
  if (method === "PUT") {
    const b = (await body<Partial<Brand> & { accent?: string; logo?: string | null; banner?: string | null; description?: string; address?: string }>(req)) ?? {};
    const cur = parse(srv.brand, BRAND_DEFAULTS);
    const next: Brand = {
      tagline: String(b.tagline ?? cur.tagline).trim().slice(0, 80),
      discord: b.discord === undefined ? cur.discord : cleanUrl(b.discord, /^(discord\.gg|discord\.com|www\.discord\.com)$/),
      website: b.website === undefined ? cur.website : cleanUrl(b.website),
      bedrockPort: b.bedrockPort === undefined ? cur.bedrockPort : Number(b.bedrockPort) >= 1 && Number(b.bedrockPort) <= 65535 ? Math.round(Number(b.bedrockPort)) : null,
      footer: String(b.footer ?? cur.footer).trim().slice(0, 120),
      rounded: b.rounded ?? cur.rounded,
      rules: Array.isArray(b.rules) ? b.rules.slice(0, 20).map((x) => ({ title: String(x?.title ?? "").trim().slice(0, 60), text: String(x?.text ?? "").trim().slice(0, 240) })).filter((x) => x.title) : cur.rules,
      punishments: Array.isArray(b.punishments) ? b.punishments.slice(0, 8).map((x) => ({ when: String(x?.when ?? "").trim().slice(0, 40), what: String(x?.what ?? "").trim().slice(0, 60) })).filter((x) => x.when) : cur.punishments,
    };
    let banner = srv.banner;
    if (b.banner !== undefined) {
      if (b.banner === null || BANNER_PRESETS.includes(String(b.banner))) banner = b.banner;
      else if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(String(b.banner)) && String(b.banner).length <= 820_000) banner = String(b.banner);
      else return fail(400, "Banner must be a JPG, PNG or WebP under 600 KB.");
    }
    let logo: string | null | false = srv.logo;
    if (b.logo !== undefined) { logo = validLogo(b.logo); if (logo === false) return fail(400, "Logos must be PNG, JPG or WebP under 200 KB."); }
    const address = b.address === undefined ? srv.game_address : String(b.address).trim().toLowerCase().replace(/[^a-z0-9.:-]/g, "").slice(0, 80) || null;
    await env.DB.prepare("UPDATE servers SET brand = ?, banner = ?, accent = ?, logo = ?, description = ?, game_address = ? WHERE id = ?")
      .bind(JSON.stringify(next), banner, b.accent && /^#[0-9a-f]{6}$/i.test(b.accent) ? b.accent.toUpperCase() : srv.accent, logo, b.description === undefined ? srv.description : String(b.description).trim().slice(0, 300), address, srv.id).run();
  }
  const fresh = await env.DB.prepare("SELECT slug, brand, banner, accent, logo, description, game_address FROM servers WHERE id = ?").bind(srv.id).first<{ slug: string; brand: string; banner: string | null; accent: string; logo: string | null; description: string; game_address: string | null }>();
  return json({ brand: parse(fresh!.brand, BRAND_DEFAULTS), banner: bannerUrl(fresh!.slug, fresh!.banner), presets: BANNER_PRESETS, accent: fresh!.accent, logo: fresh!.logo,
    description: fresh!.description, address: fresh!.game_address ?? `${fresh!.slug}.playmn.app`, slug: fresh!.slug });
}

// ---------- Site editor ----------
const BLOCK_TYPES = ["hero", "stats", "features", "news", "text", "store", "leaderboards", "events", "staff", "discord", "faq", "chat"];
/** Keeps only known block types and plain, length-limited values (strings, numbers, booleans, short lists of those). */
function cleanBlock(b: unknown): { id: string; type: string; hidden?: string; props: Record<string, unknown> } | null {
  if (!b || typeof b !== "object") return null;
  const o = b as { id?: unknown; type?: unknown; hidden?: unknown; props?: unknown };
  if (!BLOCK_TYPES.includes(String(o.type))) return null;
  const val = (v: unknown, depth = 0): unknown => {
    if (typeof v === "string") return v.slice(0, 600);
    if (typeof v === "number" && Number.isFinite(v)) return Math.max(-1e6, Math.min(1e6, v));
    if (typeof v === "boolean") return v;
    // Block props → lists (features, FAQ…) → their items: three levels at most.
    if (Array.isArray(v) && depth < 3) return v.slice(0, 12).map((x) => val(x, depth + 1)).filter((x) => x !== undefined);
    if (v && typeof v === "object" && depth < 3) return Object.fromEntries(Object.entries(v).slice(0, 12).filter(([k]) => /^\w{1,24}$/.test(k)).map(([k, x]) => [k, val(x, depth + 1)]));
    return undefined;
  };
  const props = (val(o.props ?? {}) ?? {}) as Record<string, unknown>;
  // Images: only the server's own banner, the presets, or http(s) URLs.
  if (typeof props.background === "string" && !/^(\/blob\/[\w.]+|\/api\/site\/[\w-]+\/banner(\?v=\d+)?|https:\/\/\S+)$/.test(props.background)) props.background = "";
  return { id: String(o.id ?? crypto.randomUUID()).slice(0, 40), type: String(o.type), hidden: ["desktop", "phone"].includes(String(o.hidden)) ? String(o.hidden) : undefined, props };
}
async function ownerLayout(req: Request, env: Env, user: User, url: URL) {
  const srv = await env.DB.prepare("SELECT id FROM servers WHERE id = ? AND owner_id = ?").bind(url.searchParams.get("server") ?? "", user.id).first<{ id: string }>();
  if (!srv) return fail(404, "Server not found.");
  const b = await body<{ blocks?: unknown[] | null }>(req);
  if (b?.blocks === null) { await env.DB.prepare("UPDATE servers SET layout = NULL WHERE id = ?").bind(srv.id).run(); return json({ ok: true, layout: null }); }
  const blocks = (Array.isArray(b?.blocks) ? b!.blocks : []).slice(0, 30).map(cleanBlock).filter(Boolean);
  const raw = JSON.stringify({ blocks });
  if (raw.length > 60_000) return fail(400, "That page is too big. Remove some blocks or text.");
  await env.DB.prepare("UPDATE servers SET layout = ? WHERE id = ?").bind(raw, srv.id).run();
  return json({ ok: true, layout: { blocks } });
}
