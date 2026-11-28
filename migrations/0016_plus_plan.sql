-- Which plan an invoice buys (plus | pro)
ALTER TABLE invoices ADD COLUMN plan TEXT NOT NULL DEFAULT 'pro';
-- wire.mn PaymentIntent paying this invoice (pi_…)
ALTER TABLE invoices ADD COLUMN wire_intent TEXT;
CREATE INDEX invoices_wire ON invoices(wire_intent);
