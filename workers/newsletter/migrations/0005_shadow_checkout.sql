-- Origin-blocked shadow checkout store (WS5). INERT: not applied anywhere;
-- apply after 0004 only as part of an owner-approved enablement.
-- Shadow subscribe deliberately has NO table here: signups land in the
-- existing subscribers table (one list of record, never two).
-- Timestamps: UTC ISO-8601 TEXT, same as 0001.

CREATE TABLE shadow_orders (
  order_ref  TEXT PRIMARY KEY,
  package    TEXT NOT NULL,
  plan       TEXT NOT NULL,
  price_usd  REAL NOT NULL CHECK (price_usd > 0),
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  company    TEXT NOT NULL DEFAULT '',
  website    TEXT NOT NULL DEFAULT '',
  notes      TEXT NOT NULL DEFAULT '',
  status     TEXT NOT NULL DEFAULT 'created'
             CHECK (status IN ('created','pending','paid','failed',
                               'cancelled','expired','refunded')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX ix_shadow_orders_status ON shadow_orders(status, created_at);
CREATE INDEX ix_shadow_orders_email ON shadow_orders(email);

-- Webhook idempotency: one row per Dodo event id, replay = duplicate ack.
CREATE TABLE shadow_webhook_events (
  event_id    TEXT PRIMARY KEY,
  type        TEXT NOT NULL DEFAULT '',
  order_ref   TEXT NOT NULL DEFAULT '',
  received_at TEXT NOT NULL
);
