-- Chat bridge: in-game chat mirrored to Playmn, cross-server global chat, and web chat into the game
CREATE TABLE chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,   -- also the polling cursor
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,  -- where it was said (or the server page it was sent to)
  channel TEXT NOT NULL,                  -- server | global
  source TEXT NOT NULL,                   -- game | web
  name TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX chat_server ON chat_messages(server_id, id);
CREATE INDEX chat_global ON chat_messages(channel, id);
-- Owner chat settings (JSON): global, live, web, links, slow, words
ALTER TABLE servers ADD COLUMN chat TEXT NOT NULL DEFAULT '{}';
