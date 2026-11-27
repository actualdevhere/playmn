-- Public profile: genres shown on the server list and page, and a short description
ALTER TABLE servers ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';
ALTER TABLE servers ADD COLUMN description TEXT NOT NULL DEFAULT '';
