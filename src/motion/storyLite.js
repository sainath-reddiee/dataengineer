import { motionOff } from './haptics.js';
const IO = typeof IntersectionObserver !== 'undefined' ? IntersectionObserver : null;
const $$ = (r, s) => [...r.querySelectorAll(s)];
const rowsOf = (t) => { const b = $$(t, 'tbody tr'); return b.length ? b : $$(t, ':scope > tr'); };
const fmtIN = (v, dec) => v.toLocaleString('en-IN', { minimumFractionDigits: dec, maximumFractionDigits: dec });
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
  if (motionOff() || typeof requestAnimationFrame === 'undefined') { finish(); return cleanup; }
  const dec = el.dataset.qmDecimals !== undefined
    ? Math.min(6, Math.max(0, parseInt(el.dataset.qmDecimals, 10) || 0)) : (raw.split('.')[1] || '').length;
  const pre = el.dataset.qmPrefix || '', suf = el.dataset.qmSuffix || '';
  el.style.minWidth = `${finalText.length}ch`;
  el.classList.add('qm-count');
  const DURATION = 1100;
  let raf = 0, done = false;
  const settle = () => { if (done) return; done = true;
    cancelAnimationFrame(raf); clearTimeout(backstop);
    document.removeEventListener?.('visibilitychange', onVisibility); finish(); };
  const onVisibility = () => { if (document.hidden) settle(); };
  document.addEventListener?.('visibilitychange', onVisibility);
  const t0 = performance.now();
  const frame = (now) => { const p = Math.min(1, (now - t0) / DURATION);
    el.textContent = `${pre}${fmtIN(target * (1 - (1 - p) ** 3), dec)}${suf}`;
    if (p < 1) raf = requestAnimationFrame(frame); else settle(); };
  raf = requestAnimationFrame(frame);
  const backstop = setTimeout(settle, DURATION + 400);
  const stop = () => { settle(); delete el.dataset.qmCounted; };
  if (Array.isArray(undo)) undo[undo.length - 1] = stop;
  return stop;
}
// Chapter units (kicker+h2+artifact) rise as one (~15% trigger,
// animated fast-scroll/in-view); sweep+700ms failsafe vs blank code.
export function initStoryLite(root) {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope?.querySelectorAll || motionOff() || !IO || typeof window === 'undefined') return () => {};
  const undo = [], timers = new Set();
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
  const assigned = [];
  const setIndex = (el, i) => { for (const name of ['--qm-i', '--story-i']) {
    if (!el.style.getPropertyValue(name)) { el.style.setProperty(name, i); assigned.push([el, name, String(i)]); } } };
  let targets = [...(scope.matches?.('[data-story]') ? [scope] : []), ...$$(scope, '[data-story]')]
    .filter((el) => !['mount', 'off'].includes(el.dataset.story) && !el.dataset.storyDone && !el.dataset.storyLite);
  const units = new Map(), claimed = new Set(), byMember = new Map();
  for (const head of targets.filter((el) => el.dataset.story === 'section')) {
    const members = [];
    const kicker = head.previousElementSibling;
    if (kicker?.classList.contains('article-chapter-kicker') && !claimed.has(kicker)) {
      members.push({ el: kicker, role: 'kicker', delay: 0 }); claimed.add(kicker); }
    members.push({ el: head, role: 'head', delay: 90 });
    let artifact = null;
    for (let sib = head.nextElementSibling; sib && !sib.matches('h2, .article-chapter-kicker'); sib = sib.nextElementSibling) {
      const cand = sib.matches('figure.article-code, table, figure, pre, .u2-table-frame') ? sib
        : sib.querySelector?.(':scope > figure.article-code, :scope > table');
      if (cand && !claimed.has(cand) && !cand.dataset.storyDone && !cand.closest('[data-scrolly-story]')) { artifact = cand; break; }
    }
    if (artifact) { members.push({ el: artifact, role: 'artifact', delay: 210 }); claimed.add(artifact); }
    units.set(head, { members, artifact, armedAt: 0 });
    members.forEach((m) => byMember.set(m.el, head));
  }
  if (claimed.size) targets = targets.filter(
    (el) => el.dataset.story === 'section' || !claimed.has(el));
  const membersOf = (el) => units.get(el)?.members || [{ el, role: '', delay: 0 }];
  const strip = ({ el }) => { el.classList.remove('story-armed', 'is-in', 'story-in',
    'story-enter', 'story-unit-member', 'story-unit-kicker', 'story-unit-head', 'story-unit-artifact');
    el.style.removeProperty('--story-unit-delay');
    // storyProps stagger delay must not persist past the reveal or
    // every later hover/state transition on the node lags by it.
    el.style.removeProperty('transition-delay'); };
  const pending = new Set();
  const countsOf = (el) => el.hasAttribute('data-qm-count') ? [el, ...$$(el, '[data-qm-count]')] : $$(el, '[data-qm-count]');
  const reveal = (el, instant = false, batchIndex = 0) => {
    if (!pending.delete(el)) return;
    io.unobserve(el); sectionIO.unobserve(el);
    const unit = units.get(el);
    if (unit?.artifact) sectionIO.unobserve(unit.artifact);
    delete el.dataset.storyLite; el.dataset.storyDone = '1';
    const members = membersOf(el);
    if (instant) {
      members.forEach(strip);
      for (const n of countsOf(el)) if (n.dataset.qmFinal !== undefined) {
        n.dataset.qmCounted = '1'; n.textContent = n.dataset.qmFinal; }
    } else {
      if (batchIndex > 0 && !unit) setIndex(el, Math.min(batchIndex, 7));
      members.forEach((m) => m.el.classList.add('is-in', 'story-in'));
      countsOf(el).forEach((n) => countUp(n, undo));
      if (unit?.artifact) {
        unit.artifact.querySelector?.('pre')?.scrollTo?.(0, 0);
        countsOf(unit.artifact).forEach((n) => countUp(n, undo));
      }
      const slow = unit || el.dataset.story === 'stagger' || el.querySelector?.('table');
      later(() => members.forEach(strip), 1250 + Math.min(batchIndex, 7) * 70 + (slow ? 650 : 0));
    }
    if (!pending.size) stopWatching();
  };
  const sweep = () => {
    const vh = window.innerHeight;
    for (const el of [...pending]) {
      const members = membersOf(el);
      const rects = members.map((m) => m.el.getBoundingClientRect());
      if (rects.every((r) => r.bottom <= 0)) { reveal(el, true); continue; }
      const hit = members.some((m, i) => { const line = m.role === 'kicker' ? 0 : m.role ? 0.85 : 0.92;
        return line && rects[i].bottom > 0 && rects[i].top < vh * line; });
      const unit = units.get(el);
      const codeFailsafe = unit?.artifact?.classList.contains('article-code')
        && performance.now() - unit.armedAt > 4000 && unit.artifact.getBoundingClientRect().top < vh * 1.5;
      if (hit || codeFailsafe) reveal(el, false);
    }
  };
  let queued = false;
  const onScroll = () => { if (!queued) { queued = true;
    requestAnimationFrame(() => { queued = false; sweep(); }); } };
  let failsafe = 0;
  const stopWatching = () => { for (const ev of ['scroll', 'resize']) window.removeEventListener(ev, onScroll);
    if (failsafe) { clearInterval(failsafe); failsafe = 0; } };
  const io = new IO((es) => es.filter((e) => e.isIntersecting)
    .forEach((e, i) => reveal(e.target, false, i)), { threshold: 0, rootMargin: '0px 0px -8% 0px' });
  const sectionIO = new IO((es) => { for (const e of es) if (e.isIntersecting)
    reveal(byMember.get(e.target) || e.target, false); }, { threshold: 0, rootMargin: '0px 0px -15% 0px' });
  for (const el of targets) {
    const unit = units.get(el);
    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight && (!unit || rect.bottom <= 0)) {
      el.dataset.storyDone = '1';
      el.style.removeProperty('transition-delay'); // never armed/revealed
      continue;
    }
    const members = membersOf(el);
    if (unit) {
      for (const m of members) { m.el.classList.add('story-unit-member', `story-unit-${m.role}`);
        m.el.style.setProperty('--story-unit-delay', `${m.delay}ms`); }
      if (rect.top <= window.innerHeight) { el.dataset.storyDone = '1';
        members.forEach((m) => m.el.classList.add('story-enter'));
        later(() => members.forEach(strip), 1600); undo.push(() => members.forEach(strip)); continue; }
      unit.armedAt = performance.now();
    }
    el.dataset.storyLite = '1';
    members.forEach((m) => m.el.classList.add('story-armed'));
    if (el.dataset.story === 'stagger') [...el.children].forEach((c, i) => setIndex(c, Math.min(i, 12)));
    const table = el.tagName === 'TABLE' ? el : el.querySelector?.('table') || (unit?.artifact?.tagName === 'TABLE' ? unit.artifact : unit?.artifact?.querySelector?.('table'));
    if (table) rowsOf(table).forEach((tr, i) => setIndex(tr, Math.min(i, 7)));
    for (const n of countsOf(el)) { if (n.dataset.qmCounted) continue;
      const raw = String(n.dataset.qmCount || '').replace(/,/g, '');
      if (raw === '' || !Number.isFinite(Number(raw))) continue;
      if (n.dataset.qmFinal === undefined) n.dataset.qmFinal = n.textContent;
      const dec = n.dataset.qmDecimals !== undefined
        ? Math.min(6, Math.max(0, parseInt(n.dataset.qmDecimals, 10) || 0)) : (raw.split('.')[1] || '').length;
      n.style.minWidth = `${n.dataset.qmFinal.length}ch`;
      n.textContent = `${n.dataset.qmPrefix || ''}${fmtIN(0, dec)}${n.dataset.qmSuffix || ''}`; }
    pending.add(el);
    if (unit) { sectionIO.observe(el); if (unit.artifact) sectionIO.observe(unit.artifact); } else io.observe(el);
    undo.push(() => { members.forEach(strip); delete el.dataset.storyLite;
      for (const n of countsOf(el)) {
        if (n.dataset.qmFinal !== undefined) { n.textContent = n.dataset.qmFinal; delete n.dataset.qmFinal; }
        delete n.dataset.qmCounted; n.style.minWidth = ''; n.classList.remove('qm-count'); }
    });
  }
  if (pending.size) {
    for (const ev of ['scroll', 'resize']) window.addEventListener(ev, onScroll, { passive: true });
    failsafe = setInterval(sweep, 700); sweep();
  }
  return () => {
    io.disconnect(); sectionIO.disconnect(); pending.clear();
    timers.forEach(clearTimeout); timers.clear(); stopWatching();
    [...undo].reverse().forEach((fn) => fn());
    for (const [el, name, value] of assigned) if (el.style.getPropertyValue(name) === value) el.style.removeProperty(name);
  };
}
