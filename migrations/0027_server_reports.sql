-- In-game /report from the Playmn plugin, handled in the server's admin panel.
CREATE TABLE server_reports (
  id TEXT PRIMARY KEY,
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  reporter TEXT NOT NULL,              -- Minecraft name
  target TEXT NOT NULL,                -- Minecraft name
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open', -- open | resolved | dismissed
  note TEXT,
  handled_by TEXT,
  handled_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX server_reports_open ON server_reports(server_id, status, created_at);

-- Bans set by a server's own staff (from a report or the admin panel). Only that server enforces them.
CREATE TABLE server_bans (
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  name_key TEXT NOT NULL,              -- lower-case Minecraft name
  name TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  until INTEGER,                       -- NULL = permanent
  by_name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (server_id, name_key)
);
