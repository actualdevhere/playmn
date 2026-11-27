-- Server seasons: owners plan them in the dashboard; announced ones show on /season
CREATE TABLE seasons (
  id TEXT PRIMARY KEY,
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT '',
  starts_at INTEGER,                 -- NULL = not decided (TBA)
  ends_at INTEGER,                   -- NULL with open_ended = 0 means not decided
  open_ended INTEGER NOT NULL DEFAULT 0,
  resets TEXT NOT NULL DEFAULT '[]', -- JSON: Map, Economy, Ranks, Ranked rating
  rewards TEXT NOT NULL DEFAULT '',
  on_calendar INTEGER NOT NULL DEFAULT 1,
  announced INTEGER NOT NULL DEFAULT 0,
  ended_at INTEGER,                  -- set when the owner ends it early
  created_at INTEGER NOT NULL
);
CREATE INDEX seasons_server ON seasons(server_id);
