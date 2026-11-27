-- Discord sign-in: a linked Discord account per Playmn account
ALTER TABLE users ADD COLUMN discord_id TEXT;
ALTER TABLE users ADD COLUMN discord_name TEXT;
CREATE UNIQUE INDEX users_discord ON users(discord_id);
