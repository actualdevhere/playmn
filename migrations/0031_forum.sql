-- A real forum: posts belong to a Playmn server (or none), have a category, can be pinned or locked, and can carry a poll.
ALTER TABLE posts ADD COLUMN server_id TEXT REFERENCES servers(id) ON DELETE SET NULL;
ALTER TABLE posts ADD COLUMN category TEXT NOT NULL DEFAULT 'general';  -- general | announcements | builds | help | suggestions | lfg | appeals
ALTER TABLE posts ADD COLUMN pinned_at INTEGER;
ALTER TABLE posts ADD COLUMN locked_at INTEGER;
ALTER TABLE posts ADD COLUMN poll TEXT;                                  -- JSON ["Option A", "Option B", …]
CREATE INDEX posts_server ON posts(server_id, created_at);
-- Link existing posts to the real server they name; the design's example names (Cubiq, …) become "no server".
UPDATE posts SET server_id = (SELECT id FROM servers WHERE lower(servers.name) = lower(posts.server) LIMIT 1);
UPDATE posts SET server = '' WHERE server_id IS NULL;
UPDATE posts SET category = 'lfg' WHERE attach = 'lfg';
-- Pictures attached to posts (served at /api/img/<id>.jpg).
CREATE TABLE uploads (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX uploads_user ON uploads(user_id, created_at);
