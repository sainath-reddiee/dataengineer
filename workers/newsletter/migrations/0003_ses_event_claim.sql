-- D1-A: ses_events.processed_at is the commit point; claimed_at/claim_token
-- serialise concurrent SNS deliveries of one MessageId. A claim older than
-- the stale cutoff (5 min in sesEvent) may be reclaimed after a crash.
ALTER TABLE ses_events ADD COLUMN claimed_at TEXT;
ALTER TABLE ses_events ADD COLUMN claim_token TEXT;
