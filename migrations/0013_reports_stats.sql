-- Forum reports (posts and replies) for the admin moderation queue
CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,                 -- post | reply
  target_id TEXT NOT NULL,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open', -- open | removed | dismissed
  handled_by TEXT,
  handled_at INTEGER,
  created_at INTEGER NOT NULL,
  UNIQUE (kind, target_id, reporter_id)
);
CREATE INDEX reports_status ON reports(status, created_at);
-- Per-player stats the plugin reports with each heartbeat
CREATE TABLE player_stats (
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  playtime INTEGER NOT NULL DEFAULT 0,  -- seconds
  blocks INTEGER NOT NULL DEFAULT 0,
  mobs INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (server_id, name)
);
-- Which leaderboards a server shows on its Playmn page
ALTER TABLE servers ADD COLUMN boards TEXT NOT NULL DEFAULT '["playtime","blocks","mobs"]';
