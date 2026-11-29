-- Each server's forum settings: which categories exist and who can post in them.
-- JSON { "categories": { "<category>": "everyone" | "staff" | "off" } }; missing = the default.
ALTER TABLE servers ADD COLUMN forum TEXT NOT NULL DEFAULT '{}';
