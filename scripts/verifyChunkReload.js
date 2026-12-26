#!/usr/bin/env node
// scripts/verifyChunkReload.js — old-chunk 404 guard (Agent D P2).
// Behavioural test of src/utils/chunkReload.js with a stubbed window:
// reloads exactly once per session on a stale-chunk error, never loops,
// and the matcher ignores ordinary runtime/offline errors. Also asserts
// main.jsx wires both vite:preloadError and unhandledrejection.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const check = (label, ok) => {
  console.log(`${ok ? '✅' : '❌'} ${label}`);
  if (!ok) failures += 1;
};

// Stub window/sessionStorage before importing the module under test.
const store = new Map();
let reloads = 0;
globalThis.window = {
  sessionStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  },
  location: { reload: () => { reloads += 1; } },
};

const { isChunkLoadError, reloadForStaleChunk } = await import(
  path.join(root, 'src', 'utils', 'chunkReload.js')
);

check('matcher: dynamic import failure', isChunkLoadError(new Error('Failed to fetch dynamically imported module: https://x/assets/a.js')));
check('matcher: Loading chunk failed', isChunkLoadError(new Error('Loading chunk 42 failed')));
check('matcher: ChunkLoadError name', isChunkLoadError(Object.assign(new Error('x'), { name: 'ChunkLoadError' })));
check('matcher: Safari module script', isChunkLoadError(new Error('Importing a module script failed')));
check('matcher ignores ordinary TypeError', !isChunkLoadError(new TypeError('x is not a function')));
check('matcher ignores offline fetch', !isChunkLoadError(new Error('Failed to fetch')));
check('matcher ignores null', !isChunkLoadError(null));

check('first stale-chunk error reloads', reloadForStaleChunk() === true && reloads === 1);
check('immediate second error does NOT reload (no loop)', reloadForStaleChunk() === false && reloads === 1);
// Second deploy in same long-lived tab: after the 60s window, recover again.
store.set('chunk_reload_at', String(Date.now() - 61_000));
check('stale flag (>60s) reloads again for next deploy', reloadForStaleChunk() === true && reloads === 2);
check('fresh flag blocks loop again', reloadForStaleChunk() === false && reloads === 2);

const main = fs.readFileSync(path.join(root, 'src', 'main.jsx'), 'utf8');
check('main.jsx listens for vite:preloadError', main.includes("addEventListener('vite:preloadError'"));
check('main.jsx listens for unhandledrejection', main.includes("addEventListener('unhandledrejection'"));
check('main.jsx gates rejection on isChunkLoadError', /unhandledrejection[\s\S]{0,200}isChunkLoadError/.test(main));

if (failures) {
  console.error(`❌ verifyChunkReload: ${failures} failure(s)`);
  process.exit(1);
}
console.log('✅ verifyChunkReload passed');
