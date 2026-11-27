-- Notifications for an account (replies, reactions, mentions, server events)
CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,          -- Forum | Servers | Ranked | Achievements
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '/',
  dedupe TEXT,                     -- e.g. "reaction:<target>:<actor>" so re-reacting doesn't repeat
  created_at INTEGER NOT NULL,
  read_at INTEGER
);
CREATE INDEX notifications_user ON notifications(user_id, created_at DESC);
CREATE UNIQUE INDEX notifications_dedupe ON notifications(user_id, dedupe);
