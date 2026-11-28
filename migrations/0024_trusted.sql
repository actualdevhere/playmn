-- Trusted moderators: their forum reports go to the top of the Playmn queue
ALTER TABLE users ADD COLUMN trusted INTEGER NOT NULL DEFAULT 0;
