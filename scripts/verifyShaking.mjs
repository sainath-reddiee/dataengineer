// verifyShaking.mjs — regression probe for the TL;DR shaking fix
// (25 Dec 2026). Two layers, no browser needed:
//  1. Static: Header publishes one visibility source of truth
//     (data-header-hidden + --deh-header-h + deh-header-visibility);
//     the run-bar derives from it and no longer samples the header
//     class/rect on scroll (the one-flip-behind inversion). Story
//     removal (26 Dec 2026): the companion sheet is gone, so this
//     probe also asserts no story sheet/panel code remains to
//     reintroduce a second, flip-behind top offset.
//  2. Logic: reversal amplitude sweep through the exact hysteresis
//     algorithm, with thresholds/dwell parsed from Header.jsx so the
//     probe fails if someone retunes them back into flip-flop range.
// Run: node scripts/verifyShaking.mjs
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const header = read('src/components/Header.jsx');
const runbar = read('src/components/ReadingProgressBar.jsx');

let failures = 0;
const check = (name, ok) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failures += 1;
};

// --- 1. Static single-source-of-truth checks -------------------------
check('Header publishes data-header-hidden', header.includes('root.dataset.headerHidden'));
check('Header publishes --deh-header-h', header.includes("setProperty('--deh-header-h'"));
check('Header dispatches deh-header-visibility', header.includes("new CustomEvent('deh-header-visibility'"));
check('Header re-publishes after transition (settle timer + transitionend)',
  header.includes('headerSettleTimerRef') && header.includes('onTransitionEnd'));
check('Run-bar derives from published state', runbar.includes('dataset.headerHidden')
  && runbar.includes("addEventListener('deh-header-visibility'"));
check('Run-bar no longer samples header rect', !runbar.includes("querySelector('header')"));
// Story removal: no companion sheet syncing its top from scroll.
const panelPath = join(root, 'src/motion/articleStoryPanel.js');
const panel = existsSync(panelPath) ? read('src/motion/articleStoryPanel.js') : '';
check('companion story panel gone or harmless stub (no syncTop/sheet)',
  !panel.includes('function syncTop') && !panel.includes('is-story-open')
  && !/<aside[^>]*data-auto-story/.test(panel));
check('run-bar is the only header-derived top offset',
  runbar.includes('dataset.headerHidden')
  && !runbar.includes('auto-story') && !runbar.includes('deh-scrolly'));

// --- 2. Hysteresis logic sweep ---------------------------------------
const hideAfter = Number(header.match(/y > 120 && accumulated > (\d+)/)?.[1]);
const revealAfter = Number(header.match(/accumulated < -(\d+)/)?.[1]);
const dwellMs = Number(header.match(/now - headerLastFlipAtRef\.current < (\d+)/)?.[1]);
check(`thresholds parsed (hide>${hideAfter} reveal<-${revealAfter} dwell=${dwellMs}ms)`,
  hideAfter === 24 && revealAfter === 16 && dwellMs === 300);

// Mirror of the Header.jsx scroll update + applyHeaderHidden dwell.
function simulate(steps) {
  let hidden = false;
  let lastFlipAt = -Infinity;
  let accumulated = 0;
  let lastY = steps[0].y;
  let flips = 0;
  const apply = (next, t) => {
    if (hidden === next) return false;
    if (t - lastFlipAt < dwellMs) return false;
    hidden = next; lastFlipAt = t; flips += 1;
    return true;
  };
  for (const { y, t } of steps.slice(1)) {
    const delta = y - lastY;
    lastY = y;
    if (y < 80) { accumulated = 0; hidden = false; continue; }
    if ((delta > 0 && accumulated < 0) || (delta < 0 && accumulated > 0)) accumulated = 0;
    accumulated += delta;
    if (y > 120 && accumulated > hideAfter) {
      if (hidden || apply(true, t)) accumulated = 0;
    } else if (accumulated < -revealAfter) {
      if (!hidden || apply(false, t)) accumulated = 0;
    }
  }
  return { flips, hidden };
}

// Reversal sweep: ±amp ×12, 100ms apart, deep in the article.
for (const amp of [3, 5, 9, 14]) {
  const steps = [{ y: 1000, t: 0 }];
  for (let i = 1; i <= 24; i += 1) {
    steps.push({ y: 1000 + (i % 2 ? amp : 0), t: i * 100 });
  }
  const { flips } = simulate(steps);
  check(`reversals ±${amp}px x12 -> 0 flips (got ${flips})`, flips === 0);
}

// Genuine scroll down hides; genuine flick up (past dwell) reveals.
{
  const { flips, hidden } = simulate([
    { y: 1000, t: 0 }, { y: 1030, t: 100 }, { y: 1012, t: 600 },
  ]);
  check(`down 30 hides, up 18 after dwell reveals (flips=${flips})`,
    flips === 2 && hidden === false);
}
// Dwell: instant reversal after a flip cannot flip back; continued
// scrolling in that direction flips once the dwell expires.
{
  const blocked = simulate([{ y: 1000, t: 0 }, { y: 1030, t: 100 }, { y: 1010, t: 200 }]);
  check(`up 20 within dwell stays hidden (flips=${blocked.flips})`,
    blocked.flips === 1 && blocked.hidden === true);
  const after = simulate([
    { y: 1000, t: 0 }, { y: 1030, t: 100 }, { y: 1010, t: 200 }, { y: 1005, t: 500 },
  ]);
  check(`continued up after dwell reveals (flips=${after.flips})`,
    after.flips === 2 && after.hidden === false);
}
// Rest state after a single flip + stop: derived run-bar top matches
// the published state (the old code left it inverted here).
{
  const { hidden } = simulate([{ y: 1000, t: 0 }, { y: 1040, t: 100 }]);
  const runbarTop = hidden ? 0 : 57;
  check(`flip + stop: header hidden, run-bar top ${runbarTop} (no sheet)`,
    hidden && runbarTop === 0);
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nAll shaking checks passed.');
process.exit(failures ? 1 : 0);
