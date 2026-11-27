-- Server events (cups, tournaments) that owners publish; players register on /events
CREATE TABLE events (
  id TEXT PRIMARY KEY,
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  mode TEXT NOT NULL,
  format TEXT NOT NULL,
  players INTEGER NOT NULL,
  match TEXT NOT NULL,
  team_size TEXT NOT NULL,
  signups_close INTEGER,
  starts_at INTEGER NOT NULL,
  min_tier TEXT NOT NULL DEFAULT '',
  on_network INTEGER NOT NULL DEFAULT 1,
  prizes TEXT NOT NULL DEFAULT '[]',
  published INTEGER NOT NULL DEFAULT 0,
  ended_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX events_server ON events(server_id);
CREATE TABLE event_registrations (
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  PRIMARY KEY (event_id, user_id)
);
