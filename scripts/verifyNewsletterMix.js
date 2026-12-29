// Newsletter E+D+G system guard: flag OFF, templates present, no public
// sitemap copy in templates, no secret, admin gate renders nothing off.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
function assert(c, m) { if (!c) { console.error(`❌ ${m}`); process.exit(1); } }
const config = read('src/newsletter/newsletterFormConfig.js');
assert(/NEWSLETTER_MIX_ENABLED = false/.test(config), 'newsletter mix flag must ship OFF');
assert(/DEFAULT_NEWSLETTER_PROVIDER = 'custom'/.test(config), 'default provider must stay custom');
for (const f of ['E-weekly.html','E-weekly.txt','D-article.html','D-article.txt','G-confirm.html','G-confirm.txt','G-welcome.html','G-welcome.txt','G-preferences.html']) {
  const p = `src/newsletter/templates/${f}`;
  assert(existsSync(join(root,p)), `missing template ${f}`);
  const body = read(p);
  assert(body.length > 500, `template ${f} suspiciously small`);
  assert(!/pages in the sitemap|9,000\+ subscribers/i.test(body), `template ${f} has banned public claim`);
}
for (const f of ['E-weekly.html','D-article.html','G-welcome.html']) {
  assert(read(`src/newsletter/templates/${f}`).includes('rel="sponsored nofollow"'), `${f} sponsor rel must be hard-coded`);
}
const gate = read('src/newsletter/backend/newsletterGate.mjs');
assert(/enabled:\s*false|enabled = false|DEFAULT_CONFIG/.test(gate), 'gate default must be disabled');
const client = read('src/newsletter/backend/buttondownClient.mjs');
assert(client.includes('process.env.BUTTONDOWN_API_KEY'), 'Buttondown key must be env-only');
assert(!/sk-[A-Za-z0-9]|api[_-]?key\s*[:=]\s*['"][^'"]{8,}['"]/i.test(client+config), 'no hard-coded secret');
const admin = read('src/newsletter/admin/AdminNewsletterGate.jsx');
assert(!admin.includes('[DEV SAMPLE]'), 'admin gate must not ship sample data');
const app = read('src/App.jsx');
assert(app.includes('newsletter-gate'), 'admin newsletter-gate route missing');
console.log('✅ Newsletter E+D+G flag OFF, templates present, no banned claims/secrets');
