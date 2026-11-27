-- An owner's team: staff with a role, on all of the owner's servers or one of them
CREATE TABLE team_members (
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,                -- Admin | Moderator | Builder
  server_id TEXT REFERENCES servers(id) ON DELETE CASCADE,  -- NULL = all servers
  added_at INTEGER NOT NULL,
  PRIMARY KEY (owner_id, user_id)
);
CREATE INDEX team_members_user ON team_members(user_id);
