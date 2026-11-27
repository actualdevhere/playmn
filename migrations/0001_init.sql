-- Accounts and sessions
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,  -- Minecraft name
  pw_hash TEXT NOT NULL,
  pw_salt TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

-- Per-account settings and UI state (profile, skin, read markers, …), one JSON value per key
CREATE TABLE user_kv (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, key)
);

-- Forum
CREATE TABLE posts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  server TEXT NOT NULL,
  text TEXT NOT NULL,
  images TEXT NOT NULL DEFAULT '[]',
  attach TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX posts_created ON posts(created_at DESC);

-- Replies on any post: a user post id or a design post key such as "help-post"
CREATE TABLE replies (
  id TEXT PRIMARY KEY,
  post_key TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX replies_post ON replies(post_key, created_at);

-- Reactions on anything, keyed like "castle:diamond"
CREATE TABLE reactions (
  target TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (target, user_id)
);

-- Poll votes, one per user per poll
CREATE TABLE poll_votes (
  poll_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  option TEXT NOT NULL,
  PRIMARY KEY (poll_id, user_id)
);
