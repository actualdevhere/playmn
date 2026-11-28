-- Event brackets: single-elimination matches the owner fills in (or a duels plugin reports)
CREATE TABLE event_matches (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  round INTEGER NOT NULL,      -- 1 = first round
  slot INTEGER NOT NULL,       -- position in the round, 0-based
  a TEXT,                      -- player names (NULL = waiting for the previous round / bye)
  b TEXT,
  winner TEXT,
  score TEXT NOT NULL DEFAULT '',
  UNIQUE (event_id, round, slot)
);
ALTER TABLE events ADD COLUMN winner TEXT;
ALTER TABLE events ADD COLUMN rounds INTEGER NOT NULL DEFAULT 0;
