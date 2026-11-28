-- Game modes a server lists on its site and admin (Survival, Faction, …): JSON array.
ALTER TABLE servers ADD COLUMN modes TEXT NOT NULL DEFAULT '[]';
