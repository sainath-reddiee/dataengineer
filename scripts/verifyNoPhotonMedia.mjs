// Phase 2 zero-Photon guard (SHADOW PATCH — not yet in build:verify).
// Fails the build if any seed/runtime/contributor surface re-imports a
// Photon (i<N>.wp.com) or app-host uploads URL. Media-host URLs pass.
// Wire into build:verify in the same commit as the seed rewrite (approval B).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const BAD = /i[0-9]\.wp\.com|app\.dataengineerhub\.blog[\\\/]+wp-content[\\\/]+uploads/i;
const targets = [
  ...fs.readdirSync(path.join(root, 'src/data/wp-seed'))
    .filter((f) => /^posts-\d+\.json$/.test(f))
    .map((f) => path.join(root, 'src/data/wp-seed', f)),
  path.join(root, 'src/data/contributors-source.json'),
  path.join(root, 'public/data/runtime/posts-index.json'),
  path.join(root, 'public/rss.xml'),
  path.join(root, 'public/sitemap-articles.xml'),
];
let hits = 0;
for (const f of targets) {
  if (!fs.existsSync(f)) continue;
  const n = (fs.readFileSync(f, 'utf8').match(new RegExp(BAD, 'gi')) || []).length;
  if (n) { console.error(`verifyNoPhotonMedia: ${n} Photon/app uploads in ${path.relative(root, f)}`); hits += n; }
}
if (hits) { console.error(`verifyNoPhotonMedia: FAIL (${hits} hits)`); process.exit(1); }
console.log('verifyNoPhotonMedia: OK (0 Photon/app uploads)');
