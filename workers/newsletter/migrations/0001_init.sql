-- dehub-newsletter D1 schema (P3-1 + P3-4 §10 deltas, folded in).
-- Timestamps: UTC ISO-8601 TEXT 'YYYY-MM-DDTHH:MM:SSZ'. IDs preserved on import.
PRAGMA foreign_keys = ON;

CREATE TABLE subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  public_id TEXT,
  email TEXT NOT NULL CHECK (email = lower(trim(email)) AND length(email) BETWEEN 3 AND 190),
  email_hash TEXT NOT NULL CHECK (length(email_hash) = 64 AND email_hash NOT GLOB '*[^0-9a-f]*'),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','unsubscribed')),
  frequency TEXT NOT NULL DEFAULT 'weekly_only' CHECK (frequency IN ('weekly_only','every_article','both')),
  topics TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(topics) AND json_type(topics) = 'array'),
  first_name TEXT CHECK (length(first_name) <= 80),
  source TEXT CHECK (length(source) <= 60),
  token_hash TEXT CHECK (token_hash IS NULL OR (length(token_hash) = 64 AND token_hash NOT GLOB '*[^0-9a-f]*')),
  subscribed_date TEXT, confirmed_date TEXT, confirm_expires TEXT,
  suppressed_at TEXT, suppression_reason TEXT CHECK (length(suppression_reason) <= 60),
  unsubscribed_at TEXT, created_at TEXT, updated_at TEXT,
  soft_bounce_count INTEGER NOT NULL DEFAULT 0,
  last_soft_bounce_at TEXT,
  extra_json TEXT CHECK (extra_json IS NULL OR json_valid(extra_json))
);
CREATE UNIQUE INDEX ux_subscribers_email ON subscribers(email);
CREATE UNIQUE INDEX ux_subscribers_email_hash ON subscribers(email_hash);
CREATE UNIQUE INDEX ux_subscribers_public_id ON subscribers(public_id) WHERE public_id IS NOT NULL;
CREATE UNIQUE INDEX ux_subscribers_token_hash ON subscribers(token_hash) WHERE token_hash IS NOT NULL;
CREATE INDEX ix_subscribers_segment ON subscribers(status, frequency) WHERE suppressed_at IS NULL;

CREATE TABLE candidates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  public_id TEXT,
  type TEXT NOT NULL CHECK (type IN ('weekly','article')),
  status TEXT NOT NULL DEFAULT 'pending_approval'
    CHECK (status IN ('draft','pending_approval','approved','queued','sending','sent','blocked','rejected','friday_only','coalesced','expired')),
  item_key TEXT NOT NULL CHECK (length(item_key) BETWEEN 1 AND 190),
  post_id INTEGER,
  title TEXT NOT NULL DEFAULT '' CHECK (length(title) <= 255),
  subject TEXT NOT NULL DEFAULT '' CHECK (length(subject) <= 255),
  preheader TEXT NOT NULL DEFAULT '' CHECK (length(preheader) <= 160),
  topics TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(topics) AND json_type(topics)='array'),
  payload TEXT CHECK (payload IS NULL OR json_valid(payload)),
  segment_counts TEXT CHECK (segment_counts IS NULL OR json_valid(segment_counts)),
  source TEXT NOT NULL DEFAULT 'seed' CHECK (length(source) <= 60),
  created_by TEXT, approved_by TEXT, approved_at TEXT, scheduled_for TEXT,
  test_sent_at TEXT, test_preview_error TEXT,
  test_preview_attempts INTEGER NOT NULL DEFAULT 0,
  sent_at TEXT, block_reason TEXT CHECK (length(block_reason) <= 255),
  created_at TEXT NOT NULL, updated_at TEXT,
  extra_json TEXT CHECK (extra_json IS NULL OR json_valid(extra_json))
);
CREATE UNIQUE INDEX ux_candidates_item ON candidates(item_key, type);
CREATE UNIQUE INDEX ux_candidates_public_id ON candidates(public_id) WHERE public_id IS NOT NULL;
CREATE INDEX ix_candidates_gate ON candidates(status, type, created_at);
CREATE INDEX ix_candidates_due ON candidates(scheduled_for) WHERE status = 'queued';
CREATE INDEX ix_candidates_week ON candidates(type, status, approved_at);
CREATE INDEX ix_candidates_friday ON candidates(created_at) WHERE type='article' AND status='friday_only';

CREATE TABLE queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  candidate_id INTEGER NOT NULL REFERENCES candidates(id) ON DELETE RESTRICT,
  subscriber_id INTEGER NOT NULL REFERENCES subscribers(id) ON DELETE RESTRICT,
  item_key TEXT NOT NULL CHECK (length(item_key) <= 190),
  type TEXT NOT NULL CHECK (type IN ('weekly','article')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','skipped','failed')),
  scheduled_for TEXT,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  last_error TEXT CHECK (length(last_error) <= 255),
  sent_at TEXT, lease_token TEXT, lease_expires_at TEXT, dispatched_at TEXT,
  created_at TEXT NOT NULL, updated_at TEXT
);
CREATE UNIQUE INDEX ux_queue_candidate_subscriber ON queue(candidate_id, subscriber_id);
CREATE INDEX ix_queue_due ON queue(scheduled_for, id) WHERE status = 'pending';
CREATE INDEX ix_queue_candidate_pending ON queue(candidate_id) WHERE status = 'pending';
CREATE INDEX ix_queue_subscriber ON queue(subscriber_id, status);

-- No FK to subscribers by design: dedupe record must survive row deletion.
CREATE TABLE send_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subscriber_id INTEGER NOT NULL,
  item_key TEXT NOT NULL CHECK (length(item_key) <= 190),
  type TEXT NOT NULL CHECK (type IN ('weekly','article','welcome','seed_test')),
  candidate_id INTEGER,
  status TEXT NOT NULL DEFAULT 'claimed' CHECK (status IN ('claimed','sent','failed')),
  claim_token TEXT, claimed_at TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  provider_message_id TEXT,
  last_error TEXT CHECK (length(last_error) <= 255),
  sent_at TEXT, created_at TEXT NOT NULL, updated_at TEXT
);
CREATE UNIQUE INDEX ux_ledger_dedupe ON send_ledger(subscriber_id, item_key, type);
CREATE INDEX ix_ledger_caps ON send_ledger(subscriber_id, sent_at) WHERE status='sent' AND type IN ('weekly','article');
CREATE INDEX ix_ledger_day ON send_ledger(sent_at) WHERE status='sent' AND type <> 'seed_test';
CREATE INDEX ix_ledger_stale ON send_ledger(claimed_at) WHERE status='claimed';

CREATE TABLE suppressions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL CHECK (email = lower(trim(email)) AND length(email) <= 190),
  email_hash TEXT NOT NULL CHECK (length(email_hash) = 64 AND email_hash NOT GLOB '*[^0-9a-f]*'),
  reason TEXT NOT NULL CHECK (length(reason) BETWEEN 1 AND 60),
  detail TEXT CHECK (length(detail) <= 255),
  source TEXT, created_at TEXT NOT NULL, updated_at TEXT
);
CREATE UNIQUE INDEX ux_suppressions_email_hash ON suppressions(email_hash);
CREATE UNIQUE INDEX ux_suppressions_email ON suppressions(email);
CREATE INDEX ix_suppressions_reason ON suppressions(reason, created_at);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL CHECK (json_valid(value_json)),
  updated_at TEXT NOT NULL
);

CREATE TABLE rate_limits (
  bucket_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_start TEXT NOT NULL, expires_at TEXT NOT NULL
);
CREATE INDEX ix_rate_limits_expiry ON rate_limits(expires_at);

CREATE TABLE idempotency_keys (
  key TEXT PRIMARY KEY, scope TEXT NOT NULL, request_hash TEXT NOT NULL,
  response_json TEXT CHECK (response_json IS NULL OR json_valid(response_json)),
  status_code INTEGER, created_at TEXT NOT NULL, expires_at TEXT NOT NULL
);

CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL, action TEXT NOT NULL, entity_type TEXT NOT NULL,
  entity_id TEXT,
  detail_json TEXT CHECK (detail_json IS NULL OR json_valid(detail_json)),
  created_at TEXT NOT NULL
);
CREATE INDEX ix_audit_entity ON audit_log(entity_type, entity_id, created_at);
CREATE INDEX ix_audit_time ON audit_log(created_at);

CREATE TABLE dispatch_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at TEXT NOT NULL, finished_at TEXT,
  mode TEXT NOT NULL, epoch INTEGER NOT NULL,
  leased INTEGER NOT NULL DEFAULT 0, enqueued INTEGER NOT NULL DEFAULT 0,
  gate_reason TEXT,
  detail_json TEXT CHECK (detail_json IS NULL OR json_valid(detail_json))
);

CREATE TABLE ses_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sns_message_id TEXT NOT NULL, ses_message_id TEXT,
  event_type TEXT NOT NULL, recipient_hash TEXT,
  bounce_type TEXT, bounce_subtype TEXT,
  payload_hash TEXT NOT NULL, received_at TEXT NOT NULL,
  processed_at TEXT, action TEXT
);
CREATE UNIQUE INDEX ux_ses_events_sns ON ses_events(sns_message_id);
CREATE UNIQUE INDEX ux_ses_events_dedupe ON ses_events(ses_message_id, event_type, recipient_hash)
  WHERE ses_message_id IS NOT NULL;
