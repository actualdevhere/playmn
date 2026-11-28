-- Chat mutes set by a server's own staff; the plugin blocks their chat and /g on that server.
CREATE TABLE server_mutes (
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  name_key TEXT NOT NULL,
  name TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  until INTEGER,
  by_name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (server_id, name_key)
);
