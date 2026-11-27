-- Playmn super-admins, and admin controls over servers
ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0;
ALTER TABLE servers ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0;      -- left out of public lists, page still reachable
ALTER TABLE servers ADD COLUMN suspended_at INTEGER;                   -- off Playmn entirely
ALTER TABLE servers ADD COLUMN verified_at INTEGER;                    -- Playmn-verified badge
