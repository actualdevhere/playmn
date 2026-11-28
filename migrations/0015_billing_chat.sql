-- Plans, invoices, payout accounts, network settings, and mutes
ALTER TABLE users ADD COLUMN plan TEXT NOT NULL DEFAULT 'free';
ALTER TABLE users ADD COLUMN plan_until INTEGER;
ALTER TABLE users ADD COLUMN muted_until INTEGER;
CREATE TABLE invoices (
  id TEXT PRIMARY KEY,
  number INTEGER NOT NULL UNIQUE,          -- shown as #PX-1001, also the bank transfer reference
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item TEXT NOT NULL,
  months INTEGER NOT NULL DEFAULT 1,
  amount INTEGER NOT NULL,                 -- MNT
  method TEXT NOT NULL DEFAULT 'transfer', -- transfer | wire (wire.mn, later)
  status TEXT NOT NULL DEFAULT 'pending',  -- pending | paid | cancelled
  created_at INTEGER NOT NULL,
  paid_at INTEGER,
  handled_by TEXT
);
CREATE INDEX invoices_user ON invoices(user_id, created_at);
CREATE INDEX invoices_status ON invoices(status, created_at);
-- Where an owner gets paid (store sales by bank transfer, until owners bring their own payment keys)
CREATE TABLE payout_accounts (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  bank TEXT NOT NULL,
  account TEXT NOT NULL,
  iban TEXT NOT NULL DEFAULT '',
  holder TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
-- Network-wide settings edited in Admin → Plans & settings (JSON values)
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
