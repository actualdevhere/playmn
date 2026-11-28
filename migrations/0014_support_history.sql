-- Support tickets between players/owners and the Playmn team
CREATE TABLE tickets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  category TEXT NOT NULL,
  server TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',   -- open | solved
  assigned_to TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX tickets_user ON tickets(user_id, updated_at);
CREATE INDEX tickets_status ON tickets(status, updated_at);
CREATE TABLE ticket_messages (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  staff INTEGER NOT NULL DEFAULT 0,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX ticket_messages_ticket ON ticket_messages(ticket_id, created_at);
-- Peak players per server per hour, from heartbeats (owner players-over-time chart)
CREATE TABLE server_history (
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  hour INTEGER NOT NULL,                 -- unix ms of the hour start
  peak INTEGER NOT NULL,
  PRIMARY KEY (server_id, hour)
);
