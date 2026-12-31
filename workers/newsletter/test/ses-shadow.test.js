import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { clampSettings, FROM_NAME, FROM_EMAIL } from '../src/policy.js';
import { sesSendEmailPayload, SesTransport, SES_REGION } from '../src/transport.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('From identity is owner-fixed everywhere settings are read', () => {
  // Stale/imported row (old display name, wrong from) cannot leak into a send:
  // confirm/welcome/Weekly/article/admin all read s.from_name via clampSettings.
  const s = clampSettings({ from_name: 'Sainath · DataEngineer Hub', from_email: 'x@y.blog' });
  assert.equal(s.from_name, 'DataEngineer Hub');
  assert.equal(s.from_email, 'sainath@dataengineerhub.blog');
  assert.equal(s.reply_to, 'sainath@dataengineerhub.blog');
  assert.equal(FROM_NAME, 'DataEngineer Hub');
  assert.equal(FROM_EMAIL, 'sainath@dataengineerhub.blog');
  const seed = read('migrations/0002_seed_settings.sql');
  assert.ok(seed.includes('"from_name":"DataEngineer Hub"'));
  assert.ok(!seed.includes('Sainath ·'));
});

test('SES payload carries exact From; region locked ap-south-1; inert without creds', async () => {
  assert.equal(SES_REGION, 'ap-south-1');
  const p = await sesSendEmailPayload({ to: 'reader@example.com', from: FROM_EMAIL,
    fromName: FROM_NAME, replyTo: FROM_EMAIL, subject: 'S', text: 'hi' });
  assert.equal(p.FromEmailAddress, 'DataEngineer Hub <sainath@dataengineerhub.blog>');
  assert.equal(p.ConfigurationSetName, 'dehub-newsletter-prod');
  let fetched = false;
  const t = new SesTransport({}, { fetch: async () => { fetched = true; } });
  await assert.rejects(() => t.send({ to: 'r@example.com', from: FROM_EMAIL,
    fromName: FROM_NAME, subject: 'S', text: 'hi' }), /ses_transport_not_configured/);
  assert.equal(fetched, false, 'no network call without credentials');
  const wrongRegion = new SesTransport({ SES_ACCESS_KEY_ID: 'x', SES_SECRET_ACCESS_KEY: 'y',
    SES_REGION: 'us-east-1' }, { fetch: async () => { fetched = true; } });
  await assert.rejects(() => wrongRegion.send({ to: 'r@example.com', from: FROM_EMAIL,
    subject: 'S', text: 'hi' }), /ses_region_not_allowed/);
  assert.equal(fetched, false);
});

test('no Brevo, no Workers Paid, env names only in shadow config/docs', () => {
  // Docs may state 'no Brevo'; code/config must not reference it at all.
  const files = ['wrangler.toml.example',
    ...readdirSync(new URL('../src', import.meta.url)).filter((f) => f !== 'templates-data.js')
      .map((f) => `src/${f}`)];
  for (const f of files) assert.ok(!/brevo/i.test(read(f)), f);
  const toml = read('wrangler.toml.example');
  assert.ok(toml.includes('SES_REGION = "ap-south-1"'));
  assert.ok(toml.includes('workers_dev = false'));
  for (const name of ['SES_ACCESS_KEY_ID', 'SES_SECRET_ACCESS_KEY', 'SNS_TOPIC_ARN'])
    assert.ok(read('docs/SECRETS.md').includes(name), name);
});
