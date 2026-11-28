-- Server website branding (the /s/<slug> site): tagline, banner, links, rules, look
ALTER TABLE servers ADD COLUMN brand TEXT NOT NULL DEFAULT '{}';
ALTER TABLE servers ADD COLUMN banner TEXT;   -- data:image/… (≤ 600 KB) or a preset path
