-- Ranked: ELO per player per mode, from matches reported by ranked-host servers through the plugin
ALTER TABLE servers ADD COLUMN ranked INTEGER NOT NULL DEFAULT 0;   -- owner turned on ranked hosting
CREATE TABLE ranked_ratings (
  name_key TEXT NOT NULL,          -- lower(Minecraft name)
  mode TEXT NOT NULL,
  name TEXT NOT NULL,              -- display name as last seen
  rating INTEGER NOT NULL DEFAULT 1000,
  peak INTEGER NOT NULL DEFAULT 1000,
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (name_key, mode)
);
CREATE INDEX ranked_ladder ON ranked_ratings(mode, rating DESC);
CREATE TABLE ranked_matches (
  id TEXT PRIMARY KEY,
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  mode TEXT NOT NULL,
  winner TEXT NOT NULL,
  loser TEXT NOT NULL,
  score TEXT NOT NULL DEFAULT '',
  winner_delta INTEGER NOT NULL DEFAULT 0,
  loser_delta INTEGER NOT NULL DEFAULT 0,
  winner_after INTEGER NOT NULL DEFAULT 0,
  loser_after INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'rated',   -- rated | flagged (not rated, waiting for review) | voided
  flag_reason TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX ranked_matches_time ON ranked_matches(created_at);
CREATE INDEX ranked_matches_winner ON ranked_matches(lower(winner), mode, created_at);
CREATE INDEX ranked_matches_loser ON ranked_matches(lower(loser), mode, created_at);
CREATE INDEX ranked_matches_status ON ranked_matches(status, created_at);
