// Tier 1 story-lite core: generic [data-story] scroll reveal.
// Final-state-first: markup/CSS hide nothing; JS arms
// (.story-armed) only below-fold elements, IO reveals
// (.is-in + .story-in) on entry. In-view = never armed;
// reduced-motion/no-IO = plain final page. Variants: ''|'rise',
// 'fade', 'pop', 'stagger' (children), 'mount'/'off' (skipped).
// Delay reads --qm-i (--story-i alias): authored, batch-assigned,
// or row/child index. Tables stagger real tbody rows;
// [data-qm-count] counts up on reveal. CSS: src/story-lite.css.
// Per-template lazy (hook/article chunk), never core.
import { motionOff } from './haptics.js';

const IO = typeof IntersectionObserver !== 'undefined' ? IntersectionObserver : null;
const $$ = (r, s) => [...r.querySelectorAll(s)];
const rowsOf = (table) => {
  const body = $$(table, 'tbody tr');
  return body.length ? body : $$(table, ':scope > tr');
};
const fmtIN = (v, dec) => v.toLocaleString('en-IN', {
  minimumFractionDigits: dec, maximumFractionDigits: dec,
});

// Count one [data-qm-count] to its target (data-qm-count/-decimals/
// -prefix/-suffix/-final; final defaults to current text). Reduced
// motion/invalid/already-counted settles instantly on final text.
// Optional undo[] receives cleanup; cleanup is also returned.
export function countUp(el, undo) {
  if (!el?.dataset || el.dataset.qmCounted) return () => {};
  const raw = String(el.dataset.qmCount || '').replace(/,/g, '');
  const target = Number(raw);
  const finalText = el.dataset.qmFinal ?? el.textContent;
  if (!Number.isFinite(target) || raw === '') return () => {};
  el.dataset.qmCounted = '1';
  const finish = () => { el.textContent = finalText; };
  const cleanup = () => { finish(); delete el.dataset.qmCounted; };
  if (Array.isArray(undo)) undo.push(cleanup);
  if (motionOff() || typeof requestAnimationFrame === 'undefined') {
    finish();
    return cleanup;
  }
  const dec = el.dataset.qmDecimals !== undefined
    ? Math.min(6, Math.max(0, parseInt(el.dataset.qmDecimals, 10) || 0))
    : (raw.split('.')[1] || '').length;
  const pre = el.dataset.qmPrefix || '';
  const suf = el.dataset.qmSuffix || '';
  el.style.minWidth = `${finalText.length}ch`;
  el.classList.add('qm-count');
  const DURATION = 1100;
  let raf = 0;
  let done = false;
  const settle = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    clearTimeout(backstop);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibility);
    }
    finish();
  };
  // Hidden tab: rAF pauses and timers throttle, which can strand an
  // intermediate number. Settle on the final text instead (the reader
  // cannot see the animation while hidden anyway).
  const onVisibility = () => { if (document.hidden) settle(); };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibility);
  }
  const t0 = performance.now();
  const frame = (now) => {
    const p = Math.min(1, (now - t0) / DURATION);
    const eased = 1 - (1 - p) ** 3;
    el.textContent = `${pre}${fmtIN(target * eased, dec)}${suf}`;
    if (p < 1) raf = requestAnimationFrame(frame);
    else settle();
  };
  raf = requestAnimationFrame(frame);
  const backstop = setTimeout(settle, DURATION + 400); // hidden tab: rAF pauses
  // Replace the plain cleanup with one that also stops the clock.
  const stop = () => { settle(); delete el.dataset.qmCounted; };
  if (Array.isArray(undo)) undo[undo.length - 1] = stop;
  return stop;
}

// Arm + reveal every [data-story] under root (root itself counts;
// default document). Returns cleanup(): disconnect, un-arm,
// restore count text + JS-assigned vars, strip reveal classes.
// Seen nodes keep data-story-done: re-init never re-hides them.
export function initStoryLite(root) {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope?.querySelectorAll || motionOff() || !IO
    || typeof window === 'undefined') return () => {};

  const undo = [];
  const timers = new Set();
  const later = (fn, ms) => {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
  };
  // Track JS-assigned stagger vars so cleanup restores authored state.
  const assigned = [];
  const setIndex = (el, i) => {
    for (const name of ['--qm-i', '--story-i']) {
      if (!el.style.getPropertyValue(name)) {
        el.style.setProperty(name, String(i));
        assigned.push([el, name, String(i)]);
      }
    }
  };

  const targets = [
    ...(scope.matches?.('[data-story]') ? [scope] : []),
    ...$$(scope, '[data-story]'),
  ].filter((el) => el.dataset.story !== 'mount'
    && el.dataset.story !== 'off'
    && !el.dataset.storyDone
    && !el.dataset.storyLite);

  const pending = new Set();
  const countsOf = (el) => (el.hasAttribute('data-qm-count')
    ? [el, ...$$(el, '[data-qm-count]')]
    : $$(el, '[data-qm-count]'));

  const reveal = (el, instant = false, batchIndex = 0) => {
    if (!pending.delete(el)) return;
    io.unobserve(el);
    delete el.dataset.storyLite;
    el.dataset.storyDone = '1';
    if (instant) {
      // Jumped past (anchor/fling): settle final, no animation.
      el.classList.remove('story-armed', 'is-in', 'story-in');
      for (const n of countsOf(el)) {
        if (n.dataset.qmFinal !== undefined) {
          n.dataset.qmCounted = '1';
          n.textContent = n.dataset.qmFinal;
        }
      }
      return;
    }
    if (batchIndex > 0) setIndex(el, Math.min(batchIndex, 7));
    el.classList.add('is-in', 'story-in');
    countsOf(el).forEach((n) => countUp(n, undo));
    // Strip reveal classes once settled so hover transforms and
    // transitions on the element are its own again. Table rows /
    // stagger children need the longer window.
    const slow = el.dataset.story === 'stagger' || el.querySelector?.('table');
    later(() => el.classList.remove('story-armed', 'is-in', 'story-in'),
      1250 + Math.min(batchIndex, 7) * 70 + (slow ? 450 : 0));
    if (!pending.size) {
      for (const ev of ['scroll', 'resize']) window.removeEventListener(ev, onScroll);
    }
  };
  // IO alone cannot reveal an element jumped past (below -> above
  // crosses no threshold); a scroll sweep settles passed elements.
  const sweepPassed = () => {
    for (const el of [...pending]) {
      if (el.getBoundingClientRect().top < 0) reveal(el, true);
    }
  };
  let sweepQueued = false;
  const onScroll = () => {
    if (sweepQueued) return;
    sweepQueued = true;
    requestAnimationFrame(() => { sweepQueued = false; sweepPassed(); });
  };
  const io = new IO((entries) => {
    entries.filter((e) => e.isIntersecting)
      .forEach((e, i) => reveal(e.target, false, i));
  }, { threshold: 0, rootMargin: '0px 0px -8% 0px' });

  for (const el of targets) {
    // In view / above viewport at arm time: never arm, final stands.
    if (el.getBoundingClientRect().top <= window.innerHeight) {
      el.dataset.storyDone = '1';
      continue;
    }
    el.dataset.storyLite = '1';
    el.classList.add('story-armed');
    if (el.dataset.story === 'stagger') {
      [...el.children].forEach((child, i) => setIndex(child, Math.min(i, 12)));
    }
    const table = el.tagName === 'TABLE' ? el : el.querySelector?.('table');
    if (table) rowsOf(table).forEach((tr, i) => setIndex(tr, Math.min(i, 7)));
    for (const n of countsOf(el)) {
      if (n.dataset.qmCounted) continue;
      // Invalid target: leave authored text untouched (countUp would
      // no-op, but zeroing here would strand a "0" in its place).
      const rawTarget = String(n.dataset.qmCount || '').replace(/,/g, '');
      if (rawTarget === '' || !Number.isFinite(Number(rawTarget))) continue;
      // Preserve the authored final text; another system (query
      // motion) may already have saved it — never overwrite with 0.
      if (n.dataset.qmFinal === undefined) n.dataset.qmFinal = n.textContent;
      const raw = String(n.dataset.qmCount || '').replace(/,/g, '');
      const dec = n.dataset.qmDecimals !== undefined
        ? Math.min(6, Math.max(0, parseInt(n.dataset.qmDecimals, 10) || 0))
        : (raw.split('.')[1] || '').length;
      n.style.minWidth = `${n.dataset.qmFinal.length}ch`;
      n.textContent = `${n.dataset.qmPrefix || ''}${fmtIN(0, dec)}${n.dataset.qmSuffix || ''}`;
    }
    pending.add(el);
    io.observe(el);
    undo.push(() => {
      el.classList.remove('story-armed', 'is-in', 'story-in');
      delete el.dataset.storyLite;
      for (const n of countsOf(el)) {
        if (n.dataset.qmFinal !== undefined) {
          n.textContent = n.dataset.qmFinal;
          delete n.dataset.qmFinal;
        }
        delete n.dataset.qmCounted;
        n.style.minWidth = '';
        n.classList.remove('qm-count');
      }
    });
  }
  if (pending.size) {
    for (const ev of ['scroll', 'resize']) {
      window.addEventListener(ev, onScroll, { passive: true });
    }
    sweepPassed();
  }

  return () => {
    io.disconnect();
    pending.clear();
    timers.forEach(clearTimeout);
    timers.clear();
    for (const ev of ['scroll', 'resize']) window.removeEventListener(ev, onScroll);
    // Reverse: count cleanups (pushed at reveal) run before the
    // per-element restore that clears qmFinal/qmCounted.
    [...undo].reverse().forEach((fn) => fn());
    for (const [el, name, value] of assigned) {
      if (el.style.getPropertyValue(name) === value) el.style.removeProperty(name);
    }
  };
}
