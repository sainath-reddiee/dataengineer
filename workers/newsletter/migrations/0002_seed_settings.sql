-- Safe defaults: TEST mode + dispatch paused. LIVE/unpause are separate
-- owner-approved flips after cutover proof (P3-4 §13). Postal/from are the
-- owner's live v0.1.6 values; mode=test still holds all marketing mail.
INSERT OR IGNORE INTO settings (key, value_json, updated_at) VALUES
 ('dehub_nl2_settings', '{"mode":"test","from_name":"Sainath · DataEngineer Hub","from_email":"sainath@dataengineerhub.blog","reply_to":"sainath@dataengineerhub.blog","admin_email":"sainath@dataengineerhub.blog","postal_address":"DataEngineer Hub, Hyderabad, India","daily_cap":250,"batch_size":40,"confirm_expiry_hours":48,"quiet_start":22,"quiet_end":7,"issue_number":0}', '2026-12-30T00:00:00Z'),
 ('dispatch_paused', '{"paused":true,"reason":"pre_cutover","actor":"system"}', '2026-12-30T00:00:00Z'),
 ('dispatch_epoch', '1', '2026-12-30T00:00:00Z'),
 ('stale_queue_days', '7', '2026-12-30T00:00:00Z'),
 ('friday_assembly_enabled', 'false', '2026-12-30T00:00:00Z'),
 ('schema_version', '"1"', '2026-12-30T00:00:00Z');
