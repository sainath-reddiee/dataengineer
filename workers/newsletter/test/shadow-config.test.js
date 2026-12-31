import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('wrangler example is inert: REPLACE_ME, test mode, no routes, workers_dev off', () => {
  const toml = read('wrangler.toml.example');
  assert.ok(toml.includes('database_id = "REPLACE_ME"'));
  assert.ok(toml.includes('DEHUB_NL2_MODE = "test"'));
  assert.ok(toml.includes('workers_dev = false'));
  const active = toml.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
  assert.ok(!active.includes('[[routes]]'), 'shadow must bind no route');
  assert.ok(!/account_id\s*=/.test(active));
  assert.ok(!existsSync(new URL('../wrangler.toml', import.meta.url)), 'real wrangler.toml must not be committed');
});

test('secrets doc lists names only; no secret-looking values in shadow files', () => {
  const secrets = read('docs/SECRETS.md');
  for (const name of ['ADMIN_TOKEN', 'NL_TOKEN_SECRET', 'SES_ACCESS_KEY_ID', 'SES_SECRET_ACCESS_KEY', 'SNS_TOPIC_ARN', 'DODO_API_KEY', 'DODO_WEBHOOK_SECRET']) {
    assert.ok(secrets.includes(name), name);
  }
  for (const p of ['docs/SECRETS.md', 'docs/RESOURCES.md', 'wrangler.toml.example']) {
    assert.ok(!/(AKIA[0-9A-Z]{16}|-----BEGIN|secret\s*=\s*["'][^"']{8,})/.test(read(p)), p);
  }
});

test('migrations are sequential and seed stays test+paused', () => {
  const files = readdirSync(new URL('../migrations', import.meta.url)).sort();
  assert.deepEqual(files, ['0001_init.sql', '0002_seed_settings.sql', '0003_ses_event_claim.sql', '0004_subscriber_is_test.sql', '0005_shadow_checkout.sql']);
  const seed = read('migrations/0002_seed_settings.sql');
  assert.ok(seed.includes('"mode":"test"') && seed.includes('"paused":true'));
});

test('origin-blocked shadow gates ship off: SHADOW_ENABLED + Dodo Active false, no plans/key', () => {
  const toml = read('wrangler.toml.example');
  assert.ok(toml.includes('SHADOW_ENABLED = "false"'));
  assert.ok(toml.includes('DODO_PRODUCTS_ACTIVE = "false"'));
  const active = toml.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
  assert.ok(!active.includes('CHECKOUT_PLANS_JSON'), 'no live plans in example config');
  assert.ok(!active.includes('DODO_API_KEY'), 'Dodo key is a secret, never a var');
  assert.ok(!active.includes('/shadow/'), 'no shadow route bound');
});
