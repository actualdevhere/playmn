-- Network bans: a banned account can't sign in or use Playmn until banned_until (NULL = permanent while banned_at is set)
ALTER TABLE users ADD COLUMN banned_at INTEGER;
ALTER TABLE users ADD COLUMN banned_until INTEGER;
ALTER TABLE users ADD COLUMN ban_reason TEXT;
