-- Servers owned by Playmn accounts (the owner dashboard)
CREATE TABLE servers (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,            -- <slug>.playmn.app
  accent TEXT NOT NULL DEFAULT '#4F5BEA',
  logo TEXT,                            -- small data URL for now (R2 later)
  game_address TEXT,                    -- e.g. play.cubiq.net
  -- Plugin link
  link_code TEXT UNIQUE,                -- one-time code shown in the dashboard
  link_expires_at INTEGER,
  api_key_hash TEXT,                    -- the plugin's key, hashed
  platform TEXT,                        -- Paper, Velocity, …
  version TEXT,                         -- e.g. Paper 1.21.4
  connected_at INTEGER,
  last_seen_at INTEGER,
  players_online INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX servers_owner ON servers(owner_id, created_at);
