-- Owner network settings, safety sharing, and achievements
ALTER TABLE servers ADD COLUMN network TEXT NOT NULL DEFAULT '{}';  -- { region, listed, events, forum }
ALTER TABLE servers ADD COLUMN safety TEXT NOT NULL DEFAULT '{}';   -- { words, bans, anticheat, alts, filter, warn }
CREATE TABLE achievements (
  id TEXT PRIMARY KEY,
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'diamond',
  kind TEXT NOT NULL,                 -- stat | custom
  stat TEXT,                          -- playtime | blocks | mobs
  goal INTEGER,                       -- playtime in hours, others as counts
  hidden INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
CREATE INDEX achievements_server ON achievements(server_id);
CREATE TABLE player_achievements (
  achievement_id TEXT NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  name_key TEXT NOT NULL,
  name TEXT NOT NULL,
  earned_at INTEGER NOT NULL,
  PRIMARY KEY (achievement_id, name_key)
);
CREATE INDEX player_achievements_player ON player_achievements(name_key);
