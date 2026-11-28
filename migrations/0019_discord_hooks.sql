-- Discord channel webhooks per server: Playmn posts events, seasons and store thank-yous there
CREATE TABLE discord_hooks (
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,            -- events | seasons | store
  url TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT '',
  guild TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (server_id, kind)
);
