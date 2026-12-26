#!/usr/bin/env node
// Tab-lag + error-recovery regression guard (26 Dec 2026 owner report:
// tab clicks lag, sometimes "ran into a problem", articles broken).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
let failures = 0;
const check = (label, ok) => {
  console.log(`${ok ? '✅' : '❌'} ${label}`);
  if (!ok) failures += 1;
};

const app = read('src/App.jsx');
const main = read('src/main.jsx');
const article = read('src/pages/ArticlePage.jsx');
const layout = read('src/components/Layout.jsx');
const header = read('src/components/Header.jsx');
const chunk = read('src/utils/chunkReload.js');
const wp = read('src/services/wordpressApi.js');
const hook = read('src/hooks/useWordPress.js');
const index = read('index.html');

check('intent prefetch pointerdown+touchstart', app.includes("addEventListener('pointerdown', onIntent") && app.includes("addEventListener('touchstart', onIntent"));
check('boundary uses unified chunk recovery', app.includes('reloadForStaleChunk()') && !app.includes("sessionStorage.setItem('chunk_reload_attempted'"));
check('boundary SSG fallback, never blank article', app.includes('getParkedSsgContent(window.location.pathname)') && app.includes('Showing the saved version'));
check('article routes keyed via SafeRoute', app.includes('path="articles/:slug" element={<SafeRoute') && app.includes('path="announcements/:slug" element={<SafeRoute'));
check('FocusReader isolated', app.includes('<SilentBoundary label="focus-reader">'));
check('Layout toaster/lineage isolated', layout.includes('label="toaster"') && layout.includes('label="tool-lineage"'));
check('article enhancements isolated (>=10)', (article.match(/SilentBoundary label="article-enhancement"/g) || []).length >= 10);
check('dead Try Again fixed (refresh wired)', article.includes('refresh: refetch'));
check('live processing catch fallback', article.includes('Article processing fallback'));
check('homepage chunk only on /', main.includes("window.location.pathname.replace") && main.includes("? import('./pages/HomePage').catch"));
check('stylesheet wait capped 350ms', main.includes('waitForStylesheets(timeoutMs = 350)'));
check('boot failure keeps static page', main.includes('Boot failed, keeping static page'));
check('entry watchdog in shell', index.includes('__DEH_BOOTED__') && index.includes('chunk_reload_at'));
check('chunk reload windowed 60s', chunk.includes('RELOAD_WINDOW_MS = 60_000'));
check('search index not prefetched on touch', header.includes("(hover: hover) and (pointer: fine)"));
check('WP timeout covers body', wp.includes('Timeout stays armed until the body is parsed'));
check('seed fallback on WP error', wp.includes('Seed-only articles'));
check('cached post TTL+shape eviction', hook.includes('age < 30 * 60 * 1000') && hook.includes('shapeOk'));
check('related per_page fixed', hook.includes('per_page: 6'));

if (failures) {
  console.error(`❌ verifyNavLagRecovery: ${failures} failure(s)`);
  process.exit(1);
}
console.log('✅ verifyNavLagRecovery passed');
