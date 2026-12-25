// Lazy auto-story engine (extractor: utils/articleAutoStory.js, CSS:
// auto-story.css). initArticleStoryPanel(root?, opts?) -> cleanup().
// Read default: inline stages only. Story opt-in: sticky morphing
// companion. Idempotent per panel; cleanup unwires + restores shell.
// Reduced motion: instant swaps. Scroll never jacked/locked.
import { motionOff } from './haptics.js';
import { firstSentence } from '../utils/articleStory.js';

const MORPH_MS = 650;
const KIND_LABEL = {
  code: 'Code', table: 'Table', figure: 'Figure',
  list: 'List', numbers: 'By the numbers', beat: 'In brief',
};
const pad2 = (n) => String(n).padStart(2, '0');
const $$ = (root, sel) => [...root.querySelectorAll(sel)];

function sanitizeClone(node) {
  const clone = node.cloneNode(true);
  const strip = (el) => {
    for (const attr of [...el.attributes || []]) {
      const name = attr.name.toLowerCase();
      if (name === 'id' || name === 'name' || name === 'tabindex' || name === 'style'
        || name.startsWith('on') || name.startsWith('data-story')
        || name.startsWith('data-qm') || name.startsWith('data-auto-story')) {
        el.removeAttribute(attr.name);
      }
    }
    if (el.tagName === 'IMG') el.removeAttribute('loading');
    // Clone final state only: strip pre-reveal armed classes
    // (deeplink code stayed opacity:0 until Replay, 25 Dec).
    el.classList?.remove('story-armed', 'story-unit-member', 'story-unit-kicker',
      'story-unit-head', 'story-unit-artifact', 'story-enter', 'is-in', 'story-in',
      'stage-armed', 'is-inview', 'qm-armed', 'qm-seq', 'qm-host');
  };
  strip(clone);
  for (const el of $$ (clone, '*')) strip(el);
  for (const el of $$(clone, 'script,style,iframe,object,embed,form,button,input,select,textarea,noscript,template,.qm-type,.qm-pill')) {
    el.remove();
  }
  // Unwrap links: preview only, the chapter keeps the real link.
  for (const a of $$(clone, 'a')) a.replaceWith(...a.childNodes);
  return clone;
}

function numericWrap(sentence) {
  const frag = document.createDocumentFragment();
  const re = /(?:₹|\$|€|£)?\d[\d,]*(?:\.\d+)?(?:\s?(?:%|×|ms|GB|MB|TB|KB|DBU|credits?|rows?|seconds?|minutes?|hours?|days?))?/g;
  let last = 0;
  let m;
  while ((m = re.exec(sentence)) !== null) {
    const bare = m[0].replace(/[₹$€£,\s]/g, '');
    if (/^(19|20)\d{2}$/.test(bare)) continue;
    if (m.index > last) frag.append(sentence.slice(last, m.index));
    const strong = document.createElement('strong');
    strong.className = 'auto-story-num';
    strong.textContent = m[0];
    frag.append(strong);
    last = m.index + m[0].length;
  }
  if (last < sentence.length) frag.append(sentence.slice(last));
  return frag;
}

export function initArticleStoryPanel(root, opts = {}) {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope?.querySelector || typeof window === 'undefined') return () => {};
  const panel = scope.matches?.('[data-auto-story]') ? scope : scope.querySelector('[data-auto-story]');
  if (!panel) return () => {};
  if (opts.enabled === false) {
    panel.classList.add('is-hidden');
    return () => panel.classList.remove('is-hidden');
  }
  if (panel.dataset.autoStoryInit) return () => {};
  const doc = panel.ownerDocument;
  const headings = $$(doc, '[data-auto-story-heading]')
    .sort((a, b) => Number(a.dataset.autoStoryHeading) - Number(b.dataset.autoStoryHeading));
  const stageBox = panel.querySelector('[data-auto-story-stage-box]');
  if (headings.length < 3 || !stageBox) return () => {};
  panel.dataset.autoStoryInit = '1';
  panel.classList.add('is-enhanced');

  const PREF_KEY = 'deh-story-panel';
  const readPref = () => {
    try { return window.localStorage.getItem(PREF_KEY); } catch { return null; }
  };
  const writePref = (value) => {
    try { window.localStorage.setItem(PREF_KEY, value); } catch { /* private mode */ }
  };
  const collapseBtn = panel.querySelector('[data-auto-story-collapse]');
  const applyCollapsed = (collapsed) => {
    panel.classList.toggle('is-collapsed', collapsed);
    if (collapseBtn) {
      collapseBtn.setAttribute('aria-expanded', String(!collapsed));
      collapseBtn.setAttribute('aria-label', collapsed ? 'Show story visual' : 'Hide story visual');
      const icon = collapseBtn.querySelector('span');
      if (icon) icon.textContent = collapsed ? 'Show' : 'Hide';
    }
  };
  const pref = readPref();
  applyCollapsed(pref ? pref !== 'open' : window.innerWidth < 1180);
  let mode = 'read';
  const modeBar = doc.querySelector('[data-auto-mode-bar]');

  const total = headings.length;
  const artifacts = new Map($$(doc, '[data-auto-story-stage]')
    .map((el) => [Number(el.dataset.autoStoryStage), el]));
  const ticks = $$(panel, '[data-auto-story-tick]');
  const prev = panel.querySelector('[data-auto-story-prev]');
  const next = panel.querySelector('[data-auto-story-next]');
  const countLabel = panel.querySelector('[data-auto-story-current-label]');
  const barTitle = panel.querySelector('[data-auto-story-bar-title]');
  const live = panel.querySelector('[data-auto-story-live]');
  const allDetails = panel.querySelector('.auto-story-all');
  let current = Math.min(total, Math.max(1, Number(panel.dataset.autoStoryCurrent) || 1));
  let morphTimer = 0;
  let suppressUntil = 0;
  let destroyed = false;

  const headingText = (n) => (headings[n - 1]?.textContent || '').replace(/\s+/g, ' ').trim();

  // Verbatim fallback/numbers sentence from the chapter itself.
  function chapterSentence(n) {
    const tagged = artifacts.get(n);
    if (tagged?.dataset.autoStoryKind === 'numbers') {
      const text = (tagged.textContent || '').replace(/\s+/g, ' ').trim();
      // The extractor chose the numbers-densest sentence; re-derive
      // it the same way rather than trusting paragraph order.
      let best = firstSentence(text);
      let bestCount = (best.match(/\d/g) || []).length;
      let rest = text;
      while (rest) {
        const sentence = firstSentence(rest);
        if (!sentence) break;
        const count = (sentence.match(/\d/g) || []).length;
        if (sentence.length >= 40 && sentence.length <= 340 && count > bestCount) {
          best = sentence; bestCount = count;
        }
        if (sentence.length >= rest.length) break;
        rest = rest.slice(sentence.length).trim();
      }
      return best;
    }
    let node = headings[n - 1]?.nextElementSibling;
    while (node && !node.matches?.('[data-auto-story-heading]')) {
      if (node.tagName === 'P' && !node.classList.contains('article-chapter-kicker')) {
        const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
        if (text.length >= 20) {
          const sentence = firstSentence(text);
          if (sentence.length <= 340) return sentence;
        }
      }
      node = node.nextElementSibling;
    }
    return '';
  }

  function buildLayer(n) {
    const layer = doc.createElement('div');
    layer.className = 'auto-story-layer';
    layer.dataset.autoStoryLayer = '';
    layer.dataset.chapter = String(n);
    const tagged = artifacts.get(n);
    const kind = tagged?.dataset.autoStoryKind || 'beat';
    const chapter = doc.createElement('p');
    chapter.className = 'auto-story-chapter';
    chapter.textContent = `Chapter ${pad2(n)}/${pad2(total)}`;
    const title = doc.createElement('p');
    title.className = 'auto-story-title';
    title.textContent = headingText(n);
    const chip = doc.createElement('p');
    chip.className = 'auto-story-kind';
    chip.textContent = KIND_LABEL[kind] || KIND_LABEL.beat;
    layer.append(chapter, title, chip);
    // A pathological artifact (thousands of nodes) would jank the
    // morph; the beat sentence stands in, the chapter keeps the rest.
    const cloneOk = tagged && kind !== 'numbers'
      && tagged.querySelectorAll('*').length <= 4000;
    if (cloneOk) {
      const wrap = doc.createElement('div');
      wrap.className = 'auto-story-artifact';
      wrap.dataset.kind = kind;
      wrap.setAttribute('aria-hidden', 'true');
      wrap.append(sanitizeClone(tagged));
      layer.append(wrap);
    } else {
      const sentence = doc.createElement('p');
      sentence.className = 'auto-story-sentence';
      const text = chapterSentence(n);
      if (kind === 'numbers' && text) sentence.append(numericWrap(text));
      else sentence.textContent = text;
      layer.append(sentence);
    }
    return layer;
  }

  function syncChrome(n) {
    panel.dataset.autoStoryCurrent = String(n);
    if (countLabel) countLabel.textContent = pad2(n);
    if (barTitle) barTitle.textContent = headingText(n);
    for (const tick of ticks) {
      const active = Number(tick.dataset.autoStoryTick) === n;
      tick.classList.toggle('is-active', active);
      tick.classList.toggle('is-done', Number(tick.dataset.autoStoryTick) < n);
      if (active) tick.setAttribute('aria-current', 'true');
      else tick.removeAttribute('aria-current');
    }
    const setNav = (el, target) => {
      if (!el) return;
      const disabled = target < 1 || target > total;
      el.classList.toggle('is-disabled', disabled);
      el.setAttribute('aria-disabled', String(disabled));
      const heading = headings[Math.min(total, Math.max(1, target)) - 1];
      if (heading?.id) el.setAttribute('href', `#${heading.id}`);
      el.dataset.autoStoryTarget = String(target);
    };
    setNav(prev, n - 1);
    setNav(next, n + 1);
  }

  function setActive(n, { announce = false, instant = false } = {}) {
    n = Math.min(total, Math.max(1, n));
    // Layer must match current (deeplink preset vs shell layer).
    const activeLayer = stageBox.querySelector('.auto-story-layer.is-active');
    if (n === current && activeLayer
      && Number(activeLayer.dataset.chapter) === n) {
      syncChrome(n);
      return;
    }
    const direction = n > current ? 'forward' : 'back';
    current = n;
    syncChrome(n);
    if (announce && live) live.textContent = `Chapter ${n} of ${total}: ${headingText(n)}`;
    const old = stageBox.querySelector('.auto-story-layer.is-active');
    const layer = buildLayer(n);
    stageBox.dataset.direction = direction;
    if (instant || motionOff() || !old) {
      stageBox.replaceChildren(layer);
      layer.classList.add('is-active');
      return;
    }
    layer.classList.add('is-entering');
    stageBox.append(layer);
    // Force reflow so the entering state paints before transition.
    void layer.offsetHeight;
    layer.classList.remove('is-entering');
    layer.classList.add('is-active');
    old.classList.remove('is-active');
    old.classList.add('is-leaving');
    clearTimeout(morphTimer);
    morphTimer = setTimeout(() => {
      for (const stale of $$(stageBox, '.auto-story-layer.is-leaving')) stale.remove();
    }, MORPH_MS + 60);
  }

  // Active chapter: last heading above the activation line.
  // Sync pinned top with auto-hiding header (no 56px prose gap).
  function syncTop() {
    if (window.innerWidth >= 1180) { panel.style.removeProperty('--as-top'); return; }
    const header = [...doc.querySelectorAll('header')]
      .find((el) => !panel.contains(el) && /(^|\s)sticky(\s|$)/.test(el.className || ''));
    const hidden = header && (header.classList.contains('-translate-y-full')
      || header.getBoundingClientRect().bottom <= 1);
    panel.style.setProperty('--as-top', hidden ? '0px' : (window.innerWidth >= 1024 ? '66px' : '56px'));
  }
  function sweep() {
    syncTop();
    if (destroyed || mode !== 'story' || panel.classList.contains('is-hidden')) return;
    if (performance.now() < suppressUntil) return;
    const panelRect = panel.getBoundingClientRect();
    const stickySheet = window.innerWidth < 1180;
    const line = stickySheet
      ? Math.max(120, Math.min(window.innerHeight * 0.62, panelRect.bottom + 24))
      : window.innerHeight * 0.38;
    let active = 1;
    for (let i = 0; i < headings.length; i += 1) {
      if (headings[i].getBoundingClientRect().top <= line) active = i + 1;
      else break;
    }
    if (active !== current) setActive(active);
  }
  let sweepQueued = false;
  const queueSweep = () => {
    if (sweepQueued) return;
    sweepQueued = true;
    requestAnimationFrame(() => { sweepQueued = false; sweep(); });
  };
  const io = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver(queueSweep, { rootMargin: '-38% 0px -55% 0px', threshold: 0 })
    : null;
  headings.forEach((h) => io?.observe(h));
  window.addEventListener('scroll', queueSweep, { passive: true });
  window.addEventListener('resize', queueSweep, { passive: true });

  // Live anchor scroll-margin (header + sticky sheet).
  function syncOffset() {
    const sheet = mode === 'story' && window.innerWidth < 1180 && !panel.classList.contains('is-hidden');
    const offset = sheet
      ? panel.getBoundingClientRect().height + 72
      : 96;
    doc.documentElement.style.setProperty('--auto-story-scroll-offset', `${Math.round(offset)}px`);
  }

  function goTo(n, event) {
    n = Math.min(total, Math.max(1, n));
    const heading = headings[n - 1];
    if (!heading) return;
    suppressUntil = performance.now() + 800;
    setActive(n, { announce: true });
    heading.scrollIntoView({ block: 'start', behavior: motionOff() ? 'auto' : 'smooth' });
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('chapter', String(n));
      url.hash = heading.id ? heading.id : `chapter-${n}`;
      window.history.replaceState(null, '', url);
    } catch { /* file:// */ }
    // Keyboard activation moves focus to the chapter; pointer users
    // keep their place on the control they tapped.
    if (event && event.detail === 0) {
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    }
    if (allDetails) allDetails.open = false;
  }

  const onPanelClick = (event) => {
    const collapse = event.target.closest?.('[data-auto-story-collapse]');
    if (collapse) {
      const collapsed = !panel.classList.contains('is-collapsed');
      applyCollapsed(collapsed);
      writePref(collapsed ? 'closed' : 'open');
      syncOffset();
      queueSweep();
      return;
    }
    if (event.target.closest?.('[data-auto-story-hide],[data-auto-story-exit]')) {
      applyMode('read', { preserve: true, write: true });
      return;
    }
    const tool = event.target.closest?.('[data-auto-story-replay],[data-auto-story-zoom],[data-auto-story-copy],[data-auto-story-run],[data-auto-story-share]');
    if (tool) {
      if (tool.hasAttribute('data-auto-story-replay') || tool.hasAttribute('data-auto-story-run')) {
        const n = current; current = 0; setActive(n, { announce: true });
      }
      else if (tool.hasAttribute('data-auto-story-zoom')) openZoom();
      else if (tool.hasAttribute('data-auto-story-copy')) copyStage();
      else shareChapter();
      return;
    }
    const nav = event.target.closest?.('[data-auto-story-prev],[data-auto-story-next]');
    if (nav) {
      event.preventDefault();
      if (nav.getAttribute('aria-disabled') !== 'true') {
        goTo(Number(nav.dataset.autoStoryTarget) || current, event);
      }
      return;
    }
    const jump = event.target.closest?.('[data-auto-story-tick],[data-auto-story-goto]');
    if (jump) {
      event.preventDefault();
      goTo(Number(jump.dataset.autoStoryTick || jump.dataset.autoStoryGoto), event);
    }
  };
  panel.addEventListener('click', onPanelClick);


  let toastTimer = 0;
  function toast(text) {
    let el = doc.querySelector('.auto-story-toast');
    if (!el) { el = doc.createElement('p'); el.className = 'auto-story-toast'; el.setAttribute('role', 'status'); doc.body.append(el); }
    el.textContent = text;
    el.classList.add('is-on');
    // Reset per toast: a stale timer must not cut a fresh toast, and
    // the toast must never stay on screen past its own window.
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-on'), 2600);
  }
  function shareChapter() {
    const url = `${window.location.origin}${window.location.pathname}?mode=story&chapter=${current}#chapter-${current}`;
    (navigator.clipboard?.writeText(url) || Promise.reject())
      .then(() => toast('Chapter link copied')).catch(() => toast(url));
  }
  function copyStage() {
    const layer = stageBox.querySelector('.auto-story-layer.is-active');
    (navigator.clipboard?.writeText(layer?.innerText || '') || Promise.reject())
      .then(() => toast('Stage copied')).catch(() => toast('Copy unavailable'));
  }
  let zoomEl = null;
  function openZoom() {
    closeZoom();
    zoomEl = doc.createElement('div');
    zoomEl.className = 'auto-story-zoom';
    zoomEl.setAttribute('role', 'dialog');
    zoomEl.setAttribute('aria-modal', 'true');
    const card = doc.createElement('div');
    card.className = 'auto-story-zoom-card';
    const layer = stageBox.querySelector('.auto-story-layer.is-active');
    if (layer) card.append(sanitizeClone(layer));
    const close = doc.createElement('button');
    close.type = 'button'; close.textContent = 'Close (Esc)';
    close.addEventListener('click', closeZoom);
    card.append(close);
    zoomEl.append(card);
    zoomEl.addEventListener('click', (e) => { if (e.target === zoomEl) closeZoom(); });
    doc.body.append(zoomEl);
  }
  function closeZoom() { zoomEl?.remove(); zoomEl = null; }
  function applyMode(next, { preserve = false, write = false } = {}) {
    // Preserve place: anchor mode bar, compensate sheet-height
    // shift; never jump to a chapter (toggle vanished, 25 Dec).
    const anchor = preserve ? (modeBar || panel) : null;
    const anchorTop = anchor ? anchor.getBoundingClientRect().top : null;
    mode = next;
    panel.classList.toggle('is-story-open', next === 'story');
    panel.classList.toggle('is-hidden', next !== 'story');
    doc.body.classList.toggle('deh-story-mode', next === 'story');
    if (write) {
      try { window.localStorage.setItem('deh-story-mode', next); } catch { /* private mode */ }
      // URL is state: mode writes sync ?mode= (diagram/chapter kept).
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('mode', next);
        window.history.replaceState(null, '', url);
      } catch { /* file:// */ }
      doc.documentElement.classList.toggle('deh-boot-story', next === 'story');
    }
    doc.querySelectorAll('[data-auto-mode]').forEach((btn) => {
      const on = btn.dataset.autoMode === next;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    syncOffset(); syncTop();
    if (next === 'story') { applyCollapsed(false); setActive(current, { instant: true }); queueSweep(); }
    if (anchor && anchorTop != null) {
      const delta = anchor.getBoundingClientRect().top - anchorTop;
      if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
    }
  }
  const onModeClick = (event) => {
    const btn = event.target.closest?.('[data-auto-mode]');
    if (btn) applyMode(btn.dataset.autoMode, { preserve: true, write: true });
  };
  doc.addEventListener('click', onModeClick);

  // Living Diagram: orthogonal opt-in, engine lazy-imported only on
  // toggle/deeplink/early-tap. Chunk failure = article unchanged
  // (host stays hidden, pressed state reverted). Not persisted.
  let diagramMod = null;
  const diagramHost = () => doc.querySelector('[data-living-diagram-host]');
  const setDiagramPressed = (on) => doc.querySelectorAll('[data-living-diagram-toggle]')
    .forEach((b) => { b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
  async function toggleDiagram(forceOpen, chapter, land = false) {
    const host = diagramHost();
    if (!host) return;
    try {
      diagramMod = diagramMod || await import('./livingDiagram.js');
      if (destroyed) return;
      if (forceOpen) diagramMod.openLivingDiagram(host, { surface: 'regular', chapter, land });
      else diagramMod.toggleLivingDiagram(host, { surface: 'regular', chapter });
    } catch (err) {
      console.warn('[living-diagram] engine failed to load, article unchanged', err);
      setDiagramPressed(false);
    }
  }
  const onDiagramClick = (event) => {
    if (event.target.closest?.('[data-living-diagram-toggle]')) { window.__dehDiagramWanted = false; toggleDiagram(false); }
  };
  doc.addEventListener('click', onDiagramClick);
  const onKey = (event) => {
    if (event.key !== 'Escape') return;
    if (zoomEl) closeZoom();
    else if (mode === 'story') applyMode('read', { preserve: true, write: true });
  };
  window.addEventListener('keydown', onKey);


  const inlineStages = $$(doc, '[data-inline-stage]');
  const stageIO = typeof IntersectionObserver !== 'undefined' && !motionOff()
    ? new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-inview');
            stageIO.unobserve(entry.target);
          }
        });
      }, { threshold: 0.18 })
    : null;
  const inlineBars = [];
  for (const stage of inlineStages) {
    stage.classList.add('inline-stage');
    let bar = stage.previousElementSibling;
    if (!bar?.hasAttribute('data-inline-bar')) {
      bar = doc.createElement('span');
      bar.className = 'inline-stage-bar';
      bar.dataset.inlineBar = stage.dataset.inlineStage || '';
      bar.textContent = `Stage ${pad2(Number(stage.dataset.inlineStage) || 0)}`;
      bar.insertAdjacentHTML('beforeend',
        '<button type="button" data-inline-replay>↻ Replay</button>'
        + '<button type="button" data-inline-zoom>⤢ Zoom</button>');
      stage.before(bar);
    }
    inlineBars.push(bar);
    bar.querySelector('[data-inline-replay]')?.addEventListener('click', () => {
      stage.classList.remove('is-inview');
      void stage.offsetHeight;
      stage.classList.add('is-inview');
    });
    bar.querySelector('[data-inline-zoom]')?.addEventListener('click', () => {
      closeZoom();
      zoomEl = doc.createElement('div');
      zoomEl.className = 'auto-story-zoom';
      zoomEl.setAttribute('role', 'dialog');
      zoomEl.setAttribute('aria-modal', 'true');
      const card = doc.createElement('div');
      card.className = 'auto-story-zoom-card';
      card.append(sanitizeClone(stage));
      const close = doc.createElement('button');
      close.type = 'button'; close.textContent = 'Close (Esc)';
      close.addEventListener('click', closeZoom);
      card.append(close);
      zoomEl.append(card);
      zoomEl.addEventListener('click', (e) => { if (e.target === zoomEl) closeZoom(); });
      doc.body.append(zoomEl);
    });
    if (stageIO) { stage.classList.add('stage-armed'); stageIO.observe(stage); }
    else stage.classList.add('is-inview');
  }

  syncChrome(current);
  const params = new URLSearchParams(window.location.search);
  let modePref = null;
  try { modePref = window.localStorage.getItem('deh-story-mode'); } catch { /* private mode */ }
  // Deeplinks: ?mode=story#chapter-N, ?chapter=N, #chapter-N all
  // land+activate in Story; explicit mode=read wins.
  const parseChapterTarget = () => {
    const q = new URLSearchParams(window.location.search).get('chapter');
    const h = window.location.hash.match(/#chapter-(\d+)/);
    const raw = h ? h[1] : (q != null && q !== '' ? q : null);
    if (raw == null) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 1 ? Math.min(total, Math.floor(n)) : null;
  };
  const initialTarget = parseChapterTarget();
  applyMode(params.get('mode') === 'story'
    || (params.get('mode') !== 'read' && (initialTarget != null || modePref === 'story'))
    ? 'story' : 'read');
  syncOffset();
  // Engine owns landing (no #chapter-N DOM id): retry instant
  // scrolls, sweep held, heading re-queried; gesture cancels.
  // Hashchange re-runs it (same-page share links, live defect).
  const deeplinkTimers = [];
  let deeplinkCancel = null;
  const runDeeplink = (target) => {
    deeplinkCancel?.();
    deeplinkTimers.forEach((t) => clearTimeout(t));
    deeplinkTimers.length = 0;
    if (target == null) return;
    if (mode !== 'story') applyMode('story');
    let cancelled = false;
    deeplinkCancel = () => { cancelled = true; };
    const onGesture = () => { cancelled = true; };
    window.addEventListener('wheel', onGesture, { passive: true, once: true });
    window.addEventListener('touchmove', onGesture, { passive: true, once: true });
    const offsetFor = () => (mode === 'story' && window.innerWidth < 1180
      && !panel.classList.contains('is-hidden')
      ? (window.innerWidth >= 1024 ? 66 : 56) + panel.offsetHeight + 12
      : 96);
    const attempt = (last) => {
      if (cancelled || destroyed) return;
      const heading = $$(doc, '[data-auto-story-heading]')
        .find((el) => Number(el.dataset.autoStoryHeading) === target)
        || headings[target - 1];
      if (!heading || !heading.isConnected) return;
      syncOffset();
      suppressUntil = performance.now() + 900;
      setActive(target, { instant: true });
      const offset = offsetFor();
      const top = heading.getBoundingClientRect().top;
      if (Math.abs(top - offset) > 10) {
        window.scrollTo({
          top: Math.max(0, Math.round(top + window.scrollY - offset)),
          behavior: 'instant',
        });
      }
      if (last) {
        window.removeEventListener('wheel', onGesture);
        window.removeEventListener('touchmove', onGesture);
        suppressUntil = performance.now() + 250;
        queueSweep();
      }
    };
    [0, 120, 300, 650, 1100, 1800, 2600].forEach((delay, i, all) => {
      deeplinkTimers.push(setTimeout(() => attempt(i === all.length - 1), delay));
    });
  };
  const onHashChange = () => {
    const target = parseChapterTarget();
    if (target == null) return;
    if (new URLSearchParams(window.location.search).get('diagram') === '1') {
      toggleDiagram(true, target, true);
    } else runDeeplink(target);
  };
  window.addEventListener('hashchange', onHashChange);
  // Diagram deeplink lands the diagram, not the chapter heading
  // (heading landing left diagram off-screen above).
  if (initialTarget != null && params.get('mode') !== 'read'
    && params.get('diagram') !== '1') runDeeplink(initialTarget);
  // &diagram=1 is orthogonal to mode: opens in Read or Story alike,
  // camera on the deeplink chapter. Early tap (pre-engine bootstrap
  // flag) opens the same way.
  if (params.get('diagram') === '1' || window.__dehDiagramWanted) {
    window.__dehDiagramWanted = false; // consumed: never leaks across SPA routes
    toggleDiagram(true, initialTarget || undefined, params.get('diagram') === '1');
  }

  return () => {
    destroyed = true;
    deeplinkCancel?.();
    deeplinkTimers.forEach((t) => clearTimeout(t));
    clearTimeout(toastTimer);
    io?.disconnect();
    window.removeEventListener('scroll', queueSweep);
    window.removeEventListener('resize', queueSweep);
    panel.removeEventListener('click', onPanelClick);
    doc.removeEventListener('click', onModeClick);
    doc.removeEventListener('click', onDiagramClick);
    diagramMod?.destroyLivingDiagram();
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('hashchange', onHashChange);
    stageIO?.disconnect();
    for (const bar of inlineBars) bar.remove();
    for (const stage of inlineStages) stage.classList.remove('inline-stage', 'stage-armed', 'is-inview');
    closeZoom();
    doc.body.classList.remove('deh-story-mode');
    doc.documentElement.classList.remove('deh-boot-story');
    panel.classList.remove('is-story-open');
    clearTimeout(morphTimer);
    panel.classList.remove('is-enhanced', 'is-collapsed', 'is-hidden');
    delete panel.dataset.autoStoryInit;
    doc.documentElement.style.removeProperty('--auto-story-scroll-offset');
    panel.style.removeProperty('--as-top');
    // Restore the shell to chapter 1's layer if we morphed away.
    if (current !== 1) {
      current = 1;
      const layer = buildLayer(1);
      layer.classList.add('is-active');
      stageBox.replaceChildren(layer);
      syncChrome(1);
    }
  };
}

export default initArticleStoryPanel;
