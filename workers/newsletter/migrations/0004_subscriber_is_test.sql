-- D1-1: test-flagged subscriber must be distinguishable in segment counts
-- (live list: Active 4 incl. 1 test-flagged). PHP keeps the flag outside the
-- repo schema, so the importer maps it here; default 0 = real subscriber.
-- Additive only; existing rows/code unaffected. Apply after 0003.
ALTER TABLE subscribers ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0
  CHECK (is_test IN (0, 1));
CREATE INDEX ix_subscribers_test ON subscribers(is_test, status)
  WHERE is_test = 1;
