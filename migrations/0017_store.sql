-- Server stores: items owners sell, and orders players place
CREATE TABLE store_items (
  id TEXT PRIMARY KEY,
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Ranks',
  price INTEGER NOT NULL,                 -- MNT
  color TEXT NOT NULL DEFAULT '#4F5BEA',
  commands TEXT NOT NULL DEFAULT '[]',    -- JSON: console commands, {player} = buyer's Minecraft name
  active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX store_items_server ON store_items(server_id, sort);
CREATE TABLE store_orders (
  id TEXT PRIMARY KEY,
  number INTEGER NOT NULL UNIQUE,          -- #ST-1001, also the transfer reference
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  item_id TEXT,
  item_name TEXT NOT NULL,
  buyer_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  mc_name TEXT NOT NULL,
  amount INTEGER NOT NULL,
  fee INTEGER NOT NULL DEFAULT 0,          -- Playmn's store fee on this sale (plan fee %)
  commands TEXT NOT NULL DEFAULT '[]',     -- snapshot at purchase
  status TEXT NOT NULL DEFAULT 'pending',  -- pending | paid | delivered | cancelled
  created_at INTEGER NOT NULL,
  paid_at INTEGER,
  delivered_at INTEGER
);
CREATE INDEX store_orders_server ON store_orders(server_id, status, created_at);
CREATE INDEX store_orders_buyer ON store_orders(buyer_id, created_at);
