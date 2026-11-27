-- Direct messages between Playmn accounts
CREATE TABLE dm_threads (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,  -- lower user id of the pair
  user_b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  accepted INTEGER NOT NULL DEFAULT 0,  -- the other person accepted the request (or replied)
  last_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (user_a, user_b)
);
CREATE INDEX dm_threads_a ON dm_threads(user_a, last_at DESC);
CREATE INDEX dm_threads_b ON dm_threads(user_b, last_at DESC);
CREATE TABLE dm_messages (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES dm_threads(id) ON DELETE CASCADE,
  from_user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX dm_messages_thread ON dm_messages(thread_id, created_at);
CREATE TABLE dm_reads (
  thread_id TEXT NOT NULL REFERENCES dm_threads(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at INTEGER NOT NULL,
  PRIMARY KEY (thread_id, user_id)
);
