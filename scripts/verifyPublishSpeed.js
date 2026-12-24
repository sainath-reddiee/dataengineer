// Guardrail: a WordPress publish must not kick a full Vite + --force rebuild.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ ${message}`);
    process.exit(1);
  }
}

const workflow = readFileSync(join(root, '.github/workflows/deploy.yml'), 'utf8');
const incremental = readFileSync(join(root, 'scripts/generateStaticPagesIncremental.js'), 'utf8');

assert(
  workflow.includes('WordPress publish — skip Vite, incremental pages only'),
  'repository_dispatch must not treat the last main commit as a code change'
);
// Failsafe publish (deliberate): rebuild the 20 most recently modified
// posts + heal missing pages, instead of trusting the single dispatch
// slug — still incremental, never --force/Vite on a content publish.
assert(
  workflow.includes('build_flags=--recent=20'),
  'WordPress publish must stay bounded to the recent-20 failsafe rebuild'
);
assert(
  workflow.includes("github.event_name != 'repository_dispatch'"),
  'Vite must not run on every post publish'
);
assert(
  workflow.includes('Ensure dist exists after a content-only publish'),
  'content-only publish must fall back to Vite only when dist is missing'
);
assert(
  incremental.includes('onlySlug') && incremental.includes('--slug=') && incremental.includes('--recent='),
  'incremental generator must accept --slug and --recent for bounded rebuilds'
);

console.log('✅ WordPress publish stays incremental (no full Vite/--force on every update)');
