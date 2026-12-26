// Regular-article controller: Read + Living Diagram only. There is
// no Story mode/companion here — the shell (articleAutoStory) is the
// Read/Diagram bar + diagram host, chapters are the tagged H2 spine,
// and inline stages keep their replay/zoom. This controller owns:
//   - diagram toggle queue parity (rapid taps, pre-engine taps),
//   - Read / Esc closing the diagram (zoom modal is topmost),
//   - nearest-chapter tracking while closed (initial-open chapter
//     only; prose scroll never moves an open diagram's explicit
//     selection, diagram selections never scroll the page),
//   - legacy degradation: ?mode=story lands in Read preserving any
//     diagram/chapter, a chapter-only link lands on that chapter in
//     Read, and the saved Story preference is ignored and cleared.
// Canonical URLs carry no mode: diagram open/select is
// ?diagram=1&chapter=N#chapter-N; close removes diagram/chapter/hash
// (chapter preserved; a clean URL stays clean until a chapter is
// actually in play).
import { motionOff } from './haptics.js';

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
        || name.startsWith('data-qm') || name.startsWith('data-auto-story')
        || name.startsWith('data-inline')) {
        el.removeAttribute(attr.name);
      }
    }
    if (el.tagName === 'IMG') el.removeAttribute('loading');
    el.classList?.remove('story-armed', 'story-unit-member', 'story-unit-kicker',
      'story-unit-head', 'story-unit-artifact', 'story-enter', 'is-in', 'story-in',
      'stage-armed', 'is-inview', 'inline-stage', 'qm-armed', 'qm-seq', 'qm-host', 'is-wrap');
  };
  strip(clone);
  for (const el of $$(clone, '*')) strip(el);
  for (const el of $$(clone, 'script,style,iframe,object,embed,form,button,input,select,textarea,noscript,template,.qm-type,.qm-pill')) {
    el.remove();
  }
  for (const a of $$(clone, 'a')) a.replaceWith(...a.childNodes);
  return clone;
}

export function initArticleStoryPanel(root, opts = {}) {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope?.querySelector || typeof window === 'undefined') return () => {};
  const doc = scope.ownerDocument || document;

  // Legacy Story state never restores on a regular article: clear
  // the saved preference and any boot/body Story classes outright.
  try { window.localStorage.removeItem('deh-story-mode'); } catch { /* private mode */ }
  try { window.localStorage.removeItem('deh-story-panel'); } catch { /* private mode */ }
  doc.body?.classList.remove('deh-story-mode');
  doc.documentElement.classList.remove('deh-boot-story');
  // An old baked shell (pre-removal SSG) degrades in place: drop the
  // companion aside and Story button, keep Read/Diagram/host.
  for (const el of $$(doc, '[data-auto-story], [data-auto-mode="story"]')) el.remove();

  const bar = scope.matches?.('[data-auto-mode-bar]')
    ? scope
    : scope.querySelector('[data-auto-mode-bar]') || doc.querySelector('[data-auto-mode-bar]');
  const headings = $$(doc, '[data-auto-story-heading]')
    .sort((a, b) => Number(a.dataset.autoStoryHeading) - Number(b.dataset.autoStoryHeading));
  if (!bar || headings.length < 3) return () => {};
  if (opts.enabled === false) {
    bar.hidden = true;
    const host = doc.querySelector('[data-living-diagram-host]');
    if (host) { host.hidden = true; host.classList.remove('is-open'); }
    return () => { bar.hidden = false; };
  }
  if (bar.dataset.autoStoryInit) return () => {};
  bar.dataset.autoStoryInit = '1';

  const total = headings.length;
  const headingText = (n) => (headings[n - 1]?.textContent || '').replace(/\s+/g, ' ').trim();
  const hint = bar.querySelector('.auto-mode-hint');
  if (hint && /story/i.test(hint.textContent || '')) {
    hint.textContent = 'Inline stages · Diagram maps the chapters';
  }
  // Exactly one pressed: Read iff diagram closed.
  const syncRead = (diagramOn) => {
    const on = diagramOn ?? Boolean(
      doc.querySelector('[data-living-diagram-host].is-open:not([hidden])')
      || doc.documentElement.classList.contains('deh-boot-diagram'));
    for (const btn of $$(doc, '[data-auto-mode="read"]')) {
      btn.classList.toggle('is-on', !on);
      btn.setAttribute('aria-pressed', String(!on));
    }
  };
  syncRead();
  doc.documentElement.style.setProperty('--auto-story-scroll-offset', '96px');

  let current = 1;
  let suppressUntil = 0;
  let destroyed = false;

  // Nearest chapter = last heading above the reading line (38% of
  // the viewport, the old sweep line). Before the first heading the
  // reader is in chapter 1's approach.
  function nearestChapter() {
    const line = Math.max(120, window.innerHeight * 0.38);
    let active = 1;
    for (let i = 0; i < headings.length; i += 1) {
      if (headings[i].getBoundingClientRect().top <= line) active = i + 1;
      else break;
    }
    return active;
  }
  function setCurrent(n, { dispatch = false, explicit = false } = {}) {
    const next = Math.min(total, Math.max(1, Math.floor(n) || 1));
    const changed = next !== current;
    current = next;
    if (dispatch && changed && !destroyed) {
      doc.dispatchEvent(new CustomEvent('deh-chapter-change', {
        detail: { chapter: current, source: 'panel', explicit },
      }));
    }
    return current;
  }

  // Nearest-chapter tracking runs only while the diagram is
  // CLOSED, to choose the chapter at initial open. While it is
  // open, prose scroll must never move the explicit selection
  // (node/minimap/arrows/replay/Read-chapter only) — the old
  // sweep dispatched into the open diagram and prose scrolling
  // dragged selection 2 -> 1. Suppression covers explicit
  // landings/selections while layout settles.
  let sweepQueued = false;
  let sweepRetryTimer = 0;
  function sweep() {
    if (destroyed) return;
    if (performance.now() < suppressUntil) {
      clearTimeout(sweepRetryTimer);
      sweepRetryTimer = setTimeout(queueSweep, suppressUntil - performance.now() + 30);
      return;
    }
    const host = doc.querySelector('[data-living-diagram-host].is-open');
    if (host && !host.hidden) return;
    setCurrent(nearestChapter());
  }
  function queueSweep() {
    if (sweepQueued) return;
    sweepQueued = true;
    requestAnimationFrame(() => { sweepQueued = false; sweep(); });
  }
  const io = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver(queueSweep, { rootMargin: '-38% 0px -55% 0px', threshold: 0 })
    : null;
  headings.forEach((h) => io?.observe(h));
  window.addEventListener('scroll', queueSweep, { passive: true });
  window.addEventListener('resize', queueSweep, { passive: true });

  // ---- Inline stage zoom (kept; the only modal on regular pages) ----
  let zoomEl = null;
  let zoomInvoker = null;
  function openZoom(node, invoker, titleText) {
    closeZoom(false);
    zoomInvoker = invoker || doc.activeElement;
    zoomEl = doc.createElement('div');
    zoomEl.className = 'auto-story-zoom';
    zoomEl.setAttribute('role', 'dialog');
    zoomEl.setAttribute('aria-modal', 'true');
    const card = doc.createElement('div');
    card.className = 'auto-story-zoom-card';
    const head = doc.createElement('div');
    head.className = 'auto-story-zoom-head';
    head.innerHTML = '<p class="auto-story-zoom-title"></p>';
    const title = head.firstChild;
    title.textContent = titleText
      || KIND_LABEL[node?.dataset?.autoStoryKind] || 'Stage';
    zoomEl.setAttribute('aria-label', `${title.textContent} — zoom`);
    const body = doc.createElement('div');
    body.className = 'auto-story-zoom-body';
    if (node) body.append(sanitizeClone(node));
    const mkBtn = (label, aria, fn) => {
      const b = doc.createElement('button');
      b.type = 'button'; b.textContent = label;
      b.setAttribute('aria-label', aria);
      b.addEventListener('click', fn);
      head.append(b);
      return b;
    };
    if (body.querySelector('pre')) {
      const copy = mkBtn('Copy', 'Copy code', async () => {
        const lines = $$(body, '.article-code-src');
        const text = (lines.length ? lines.map((el) => el.textContent).join('\n')
          : body.querySelector('pre')?.innerText || '').replace(/\n$/, '');
        let ok = false;
        try { await navigator.clipboard.writeText(text); ok = true; } catch {
          const ta = document.createElement('textarea');
          ta.value = text; ta.readOnly = true;
          ta.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px';
          document.body.append(ta); ta.focus(); ta.select();
          ta.setSelectionRange(0, text.length);
          try { ok = document.execCommand('copy'); } catch { ok = false; }
          ta.remove();
        }
        copy.textContent = ok ? 'Copied' : 'Copy failed';
        setTimeout(() => { copy.textContent = 'Copy'; }, ok ? 1600 : 3200);
      });
      copy.dataset.autoStoryZoomCopy = '1';
      const wrap = mkBtn('Wrap', 'Wrap long code lines', () => {
        const on = card.classList.toggle('is-wrap');
        wrap.setAttribute('aria-pressed', String(on));
        // Label names the action available now; pressed = wrapped.
        wrap.textContent = on ? 'Scroll' : 'Wrap';
        wrap.setAttribute('aria-label', on ? 'Scroll long code lines sideways' : 'Wrap long code lines');
      });
      // Distinct hook: article code bars also carry a "Wrap" button
      // (.wrap-code-btn) behind the overlay, so text alone cannot
      // identify this control (probe tapped the covered one).
      wrap.className = 'auto-story-zoom-wrap';
      wrap.dataset.autoStoryZoomWrap = '1';
      wrap.setAttribute('aria-pressed', 'false');
    }
    const close = mkBtn('✕ Close', 'Close zoom (Esc)', () => closeZoom());
    close.className = 'auto-story-zoom-close';
    card.append(head, body);
    zoomEl.append(card);
    zoomEl.addEventListener('click', (e) => { if (e.target === zoomEl) closeZoom(); });
    zoomEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const focusables = $$(zoomEl, 'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')
        .filter((el) => el.getClientRects().length);
      if (!focusables.length) { e.preventDefault(); return; }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    doc.body.append(zoomEl);
    close.focus({ preventScroll: true });
  }
  function closeZoom(returnFocus = true) {
    if (!zoomEl) return;
    zoomEl.remove(); zoomEl = null;
    if (returnFocus && zoomInvoker?.isConnected) zoomInvoker.focus({ preventScroll: true });
    zoomInvoker = null;
  }

  // Legacy cached beat cards duplicate heading+prose: remove, never enhance.
  $$(doc, '[data-inline-beat], .inline-beat').forEach((n) => n.remove());
  // Inline stages: ONE delegated document handler, never per-button
  // listeners. React/WP hydration can replace the article body
  // after this engine inits; per-button handlers died with the old
  // nodes and Replay/Zoom went dead on the owner's phone (26 Dec).
  // Delegation resolves bar->stage at tap time, so swapped-in
  // stages work with no re-init. Legacy list/numbers stages (old
  // cached HTML) lose their generic bar in place.
  const stageIO = typeof IntersectionObserver !== 'undefined' && !motionOff()
    ? new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-inview');
            stageIO.unobserve(entry.target);
          }
        });
      }, { threshold: 0, rootMargin: '0px 0px -10% 0px' })
    : null;
  const inlineBars = [];
  const INLINE_KINDS = new Set(['code', 'table', 'figure']);
  function armStage(stage) {
    if (!INLINE_KINDS.has(stage.dataset.autoStoryKind)) {
      const prev = stage.previousElementSibling;
      if (prev?.hasAttribute('data-inline-bar')) prev.remove();
      stage.removeAttribute('data-inline-stage');
      stage.classList.remove('inline-stage', 'stage-armed');
      return;
    }
    stage.classList.add('inline-stage');
    let barEl = stage.previousElementSibling;
    if (!barEl?.hasAttribute('data-inline-bar')) {
      // A wrapper/hydration swap may have moved the stage away
      // from its baked bar: reuse that bar (move it flush)
      // instead of minting a duplicate and orphaning the old one.
      const existing = doc.querySelector(
        `[data-inline-bar="${stage.dataset.inlineStage}"]`);
      if (existing) {
        stage.before(existing);
        barEl = existing;
      }
    }
    if (!barEl?.hasAttribute('data-inline-bar')) {
      barEl = doc.createElement('span');
      barEl.className = 'inline-stage-bar';
      barEl.dataset.inlineBar = stage.dataset.inlineStage || '';
      barEl.innerHTML = `<span class="inline-stage-label">${KIND_LABEL[stage.dataset.autoStoryKind] || 'Stage'} · ${pad2(Number(stage.dataset.inlineStage) || 0)}</span>`
        + '<button type="button" data-inline-replay aria-label="Replay stage animation">↻ Replay</button>'
        + '<button type="button" data-inline-zoom aria-label="Zoom stage">⤢ Zoom</button>';
      stage.before(barEl);
      inlineBars.push(barEl); // only engine-created bars are cleaned up
    }
    if (!stage.dataset.stageArmed) {
      stage.dataset.stageArmed = '1';
      if (stageIO && !stage.classList.contains('is-inview')) {
        stage.classList.add('stage-armed');
        stageIO.observe(stage);
      } else stage.classList.add('is-inview');
    }
  }
  function scanStages() {
    $$(doc, '[data-inline-stage]').forEach(armStage);
    // Dedupe: one bar per stage sequence; orphans (not flush
    // before a stage) are dead chrome — remove them.
    const seen = new Set();
    for (const barEl of $$(doc, '[data-inline-bar]')) {
      const key = barEl.dataset.inlineBar;
      const flush = barEl.nextElementSibling?.hasAttribute('data-inline-stage');
      if (!flush || seen.has(key)) { barEl.remove(); continue; }
      seen.add(key);
    }
  }
  scanStages();
  // Body swaps (hydration, SPA hops) bring fresh stages: arm them.
  let scanQueued = false;
  const stageMO = typeof MutationObserver !== 'undefined'
    ? new MutationObserver(() => {
        if (scanQueued || destroyed) return;
        scanQueued = true;
        requestAnimationFrame(() => { scanQueued = false; if (!destroyed) scanStages(); });
      })
    : null;
  stageMO?.observe(doc.body, { childList: true, subtree: true });

  function replayStage(stage, btn) {
    // Visible restart for every kind: drop final state, force
    // reflow, re-add next frame; button shows progress so a tap
    // never looks dead even under reduced motion.
    stage.classList.add('inline-stage', 'stage-armed');
    stage.classList.remove('is-inview');
    stage.classList.add('is-replaying');
    if (btn) {
      btn.disabled = true;
      btn.dataset.replayLabel = btn.textContent;
      btn.textContent = '↻ Replaying…';
    }
    void stage.offsetHeight;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      stage.classList.add('is-inview');
      setTimeout(() => {
        stage.classList.remove('is-replaying');
        if (btn?.isConnected) {
          btn.disabled = false;
          btn.textContent = btn.dataset.replayLabel || '↻ Replay';
        }
      }, motionOff() ? 60 : 750);
    }));
  }
  function stageForButton(btn) {
    const barEl = btn.closest('[data-inline-bar]');
    let stage = barEl?.nextElementSibling;
    if (stage && !stage.hasAttribute('data-inline-stage')) {
      stage = barEl.parentElement?.querySelector(
        `[data-inline-stage="${barEl.dataset.inlineBar}"]`);
    }
    return stage || null;
  }
  function onStageTap(e) {
    const t = e.target?.closest ? e.target : null;
    if (!t || destroyed) return;
    const replayBtn = t.closest('[data-inline-replay]');
    const zoomBtn = replayBtn ? null : t.closest('[data-inline-zoom]');
    if (!replayBtn && !zoomBtn) return;
    const stage = stageForButton(replayBtn || zoomBtn);
    if (!stage) return;
    e.preventDefault();
    if (replayBtn) replayStage(stage, replayBtn);
    else {
      const n = Number(stage.dataset.inlineChapter
        || stage.dataset.autoStoryStage) || current;
      openZoom(stage, zoomBtn, headingText(n));
    }
  }
  doc.addEventListener('click', onStageTap);
  // Pre-engine tap queued by the head bootstrap (SSG shell buttons
  // are visible before this lazy chunk loads): honour it now.
  try {
    const queued = window.__dehStageTap;
    if (queued) {
      window.__dehStageTap = null;
      const btn = $$(doc, queued.action === 'zoom'
        ? '[data-inline-zoom]' : '[data-inline-replay]')[queued.index || 0];
      if (btn) btn.click();
    }
  } catch { /* queue is best-effort */ }

  // ---- Living Diagram toggle: queue + parity ----
  // Rapid taps flip `diagramDesired` synchronously and paint
  // immediately; only the latest queued run touches the lazy
  // engine, so an even number of taps always ends closed and an
  // odd number open, however slow the chunk load is.
  let diagramMod = null;
  const diagramHost = () => doc.querySelector('[data-living-diagram-host]');
  const setDiagramPressed = (on) => {
    doc.querySelectorAll('[data-living-diagram-toggle]')
      .forEach((b) => { b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    doc.documentElement.classList.toggle('deh-boot-diagram', on);
    syncRead(on);
  };
  const collapseDiagramHost = () => {
    const host = diagramHost();
    if (host && !host.querySelector('.ld')) {
      host.hidden = true;
      host.classList.remove('is-open');
    }
    doc.body.classList.remove('deh-diagram-open');
    setDiagramPressed(false);
  };
  let diagramDesired = null;
  let diagramSeq = 0;
  let diagramQueue = Promise.resolve();
  const diagramIsOn = () => diagramDesired
    ?? Boolean(diagramHost()?.classList.contains('is-open') && !diagramHost()?.hidden);
  const paintDiagram = (on, chapter) => {
    setDiagramPressed(on);
    syncRead(on);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('mode');
      if (on) {
        url.searchParams.set('diagram', '1');
        url.searchParams.set('chapter', String(chapter));
        url.hash = `chapter-${chapter}`;
      } else {
        // Close leaves no residue: diagram, chapter param and a
        // #chapter-N hash all go (a chapter deeplink landing
        // re-canonicalises its own target after this paint).
        url.searchParams.delete('diagram');
        url.searchParams.delete('chapter');
        if (/^#chapter-\d+$/.test(url.hash)) url.hash = '';
      }
      window.history.replaceState(null, '', url);
    } catch { /* file:// */ }
    const host = diagramHost();
    if (host && !host.querySelector('.ld')) {
      host.hidden = !on;
      host.classList.toggle('is-open', on);
      doc.body.classList.toggle('deh-diagram-open', on);
    }
  };
  // Place preservation for a close that collapses the EMPTY host
  // reserve synchronously in paintDiagram (engine not built yet;
  // a built diagram compensates in its own close()). Anchor =
  // first heading below the host, compensated only when the host
  // top is above the viewport (mode bar offscreen, deep prose);
  // with the bar in view the bar is the place and must not move
  // — same rule as livingDiagram captureCloseAnchor.
  const captureCloseAnchor = (host) => {
    if (!host || host.hidden) return null;
    const hr = host.getBoundingClientRect();
    for (const el of headings) {
      const top = el.getBoundingClientRect().top;
      if (top < hr.bottom - 2) continue;
      return hr.top < 0 ? { el, top } : null;
    }
    return null;
  };
  const restoreAnchor = (anchor) => {
    if (!anchor?.el.isConnected) return;
    const delta = anchor.el.getBoundingClientRect().top - anchor.top;
    if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
  };
  // desiredOverride: true = open, false = close, null = toggle.
  function toggleDiagram(desiredOverride = null, chapter, land = false, invoker = null) {
    const host0 = diagramHost();
    if (!host0) {
      diagramDesired = false;
      paintDiagram(false, chapter ?? current);
      collapseDiagramHost();
      return Promise.resolve(false);
    }
    const desired = desiredOverride == null ? !diagramIsOn() : desiredOverride;
    diagramDesired = desired;
    const chapterAtTap = Math.min(total,
      Math.max(1, Math.floor(chapter ?? current) || 1));
    if (desired) setCurrent(chapterAtTap);
    const anchor = desired && !land && host0.getBoundingClientRect().top < 0
      ? headings[current - 1] : null;
    const anchorTop = anchor ? anchor.getBoundingClientRect().top : null;
    // Close of an unbuilt (empty-reserve) host collapses in
    // paintDiagram below; a built host collapses later in the
    // engine's close(), which compensates itself.
    const closeAnchor = !desired && !host0.querySelector('.ld')
      ? captureCloseAnchor(host0) : null;
    suppressUntil = performance.now() + 1600;
    const seq = ++diagramSeq;
    paintDiagram(desired, chapterAtTap);
    restoreAnchor(closeAnchor);
    if (anchor && anchorTop != null) {
      const delta = anchor.getBoundingClientRect().top - anchorTop;
      if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
    }
    const run = async () => {
      try {
        if (seq !== diagramSeq || destroyed) return; // superseded tap
        diagramMod = diagramMod || await import('./livingDiagram.js');
        if (seq !== diagramSeq || destroyed) return;
        const host = diagramHost();
        if (!host) throw new Error('no diagram host');
        const open = desired
          ? diagramMod.openLivingDiagram(host, {
            surface: 'regular', chapter: chapterAtTap, land, invoker,
          })
          : (diagramMod.closeLivingDiagram(), false);
        if (seq === diagramSeq && open !== desired) {
          diagramDesired = open;
          const failAnchor = !open ? captureCloseAnchor(diagramHost()) : null;
          paintDiagram(open, chapterAtTap);
          if (!open) { collapseDiagramHost(); restoreAnchor(failAnchor); }
        }
      } catch (err) {
        console.warn('[living-diagram] engine failed to load, article unchanged', err);
        if (seq === diagramSeq && !destroyed) {
          diagramDesired = false;
          const failAnchor = captureCloseAnchor(diagramHost());
          paintDiagram(false, chapterAtTap);
          collapseDiagramHost();
          restoreAnchor(failAnchor);
        }
      }
    };
    diagramQueue = diagramQueue.then(run, run);
    return diagramQueue;
  }
  const closeDiagram = () => {
    if (diagramIsOn()) return toggleDiagram(false);
    // Already closed: Read/Esc still canonicalises a legacy URL.
    paintDiagram(false, current);
    return Promise.resolve(false);
  };
  const onDiagramClick = (event) => {
    const btn = event.target.closest?.('[data-living-diagram-toggle]');
    if (btn) { window.__dehDiagramWanted = false; toggleDiagram(null, undefined, false, btn); }
  };
  doc.addEventListener('click', onDiagramClick);
  // Engine-side Close/Esc: adopt its state even mid-queue so the
  // next tap's parity is based on what is actually on screen.
  const onDiagramState = (e) => {
    if (destroyed) return;
    if (e.detail?.host && diagramHost() && e.detail.host !== diagramHost()) return;
    diagramDesired = !!e.detail?.open;
    if (diagramDesired) setDiagramPressed(true);
    else {
      collapseDiagramHost();
      queueSweep(); // resync nearest chapter for the next initial open
    }
  };
  doc.addEventListener('deh-living-diagram', onDiagramState);
  // Diagram selection -> controller: adopt silently, never dispatch
  // back and never scroll the page (loop-free sync).
  const onChapterChange = (e) => {
    if (destroyed || e.detail?.source === 'panel') return;
    const ch = Number(e.detail?.chapter);
    if (!Number.isFinite(ch) || ch < 1) return;
    suppressUntil = performance.now() + 1200;
    setCurrent(ch);
  };
  doc.addEventListener('deh-chapter-change', onChapterChange);

  // Read is always the mode; tapping it closes the diagram.
  const onModeClick = (event) => {
    const btn = event.target.closest?.('[data-auto-mode="read"]');
    if (!btn) return;
    window.__dehDiagramWanted = false;
    syncRead();
    closeDiagram();
  };
  doc.addEventListener('click', onModeClick);
  const onKey = (event) => {
    if (event.key !== 'Escape') return;
    if (zoomEl) closeZoom();
    else if (diagramIsOn()) closeDiagram();
  };
  window.addEventListener('keydown', onKey);

  // ---- Deeplinks: legacy mode=story degrades to Read ----
  const parseChapterTarget = () => {
    const q = new URLSearchParams(window.location.search).get('chapter');
    const h = window.location.hash.match(/^#chapter-(.+)$/);
    const raw = h ? h[1] : (q != null && q !== '' ? q : null);
    if (raw == null || !/^[1-9]\d*$/.test(raw)) return null;
    return Math.min(total, Number(raw));
  };
  const canonicaliseUrl = (target, { diagram = false } = {}) => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('mode');
      const chapterParam = url.searchParams.get('chapter');
      if (chapterParam != null && !/^[1-9]\d*$/.test(chapterParam)) {
        url.searchParams.delete('chapter');
      }
      if (diagram) url.searchParams.set('diagram', '1');
      else url.searchParams.delete('diagram');
      if (target != null) {
        url.searchParams.set('chapter', String(target));
        url.hash = `chapter-${target}`;
      }
      window.history.replaceState(null, '', url);
    } catch { /* file:// */ }
  };

  const deeplinkTimers = [];
  let deeplinkCancel = null;
  // Chapter-only landing: scroll the heading into Read position
  // (header offset), retrying while layout settles; any reader
  // gesture cancels. No mode is written — the URL stays canonical.
  const runDeeplink = (target) => {
    deeplinkCancel?.();
    deeplinkTimers.forEach((t) => clearTimeout(t));
    deeplinkTimers.length = 0;
    if (target == null) return;
    canonicaliseUrl(target);
    setCurrent(target);
    let cancelled = false;
    deeplinkCancel = () => { cancelled = true; };
    const onGesture = () => { cancelled = true; };
    window.addEventListener('wheel', onGesture, { passive: true, once: true });
    window.addEventListener('touchmove', onGesture, { passive: true, once: true });
    const attempt = (last) => {
      if (cancelled || destroyed) return;
      const heading = $$(doc, '[data-auto-story-heading]')
        .find((el) => Number(el.dataset.autoStoryHeading) === target)
        || headings[target - 1];
      if (!heading || !heading.isConnected) return;
      suppressUntil = performance.now() + 900;
      setCurrent(target);
      // Re-canonicalise: a queued diagram close may have written
      // its selected chapter over this landing target meanwhile.
      canonicaliseUrl(target);
      const top = heading.getBoundingClientRect().top;
      if (Math.abs(top - 96) > 10) {
        window.scrollTo({
          top: Math.max(0, Math.round(top + window.scrollY - 96)),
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
    // A chapter hash arriving live is a Read landing (diagram
    // selections use replaceState and never fire hashchange).
    window.__dehDiagramWanted = false;
    if (diagramIsOn()) toggleDiagram(false, target);
    runDeeplink(target);
  };
  window.addEventListener('hashchange', onHashChange);

  const params = new URLSearchParams(window.location.search);
  const initialTarget = parseChapterTarget();
  setCurrent(initialTarget ?? nearestChapter());
  if (params.get('diagram') === '1' || window.__dehDiagramWanted) {
    const land = params.get('diagram') === '1';
    window.__dehDiagramWanted = false; // consumed: never leaks across SPA routes
    // Legacy mode=story + diagram + chapter: Read, diagram and
    // chapter preserved, mode stripped by paintDiagram.
    toggleDiagram(true, initialTarget ?? current, land);
  } else if (initialTarget != null) {
    // Chapter-only (with or without legacy mode=story): Read landing.
    runDeeplink(initialTarget);
  } else if (params.has('mode') || params.has('chapter')) {
    // mode=story/read alone, or an invalid chapter: plain Read.
    canonicaliseUrl(null);
  }

  return () => {
    destroyed = true;
    deeplinkCancel?.();
    deeplinkTimers.forEach((t) => clearTimeout(t));
    clearTimeout(sweepRetryTimer);
    io?.disconnect();
    window.removeEventListener('scroll', queueSweep);
    window.removeEventListener('resize', queueSweep);
    doc.removeEventListener('click', onModeClick);
    doc.removeEventListener('click', onDiagramClick);
    doc.removeEventListener('deh-living-diagram', onDiagramState);
    diagramSeq += 1; // queued toggle must not reopen after teardown
    doc.removeEventListener('deh-chapter-change', onChapterChange);
    diagramMod?.destroyLivingDiagram();
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('hashchange', onHashChange);
    stageIO?.disconnect();
    stageMO?.disconnect();
    doc.removeEventListener('click', onStageTap);
    for (const barEl of inlineBars) barEl.remove();
    for (const stage of $$(doc, '[data-inline-stage]')) {
      stage.classList.remove('inline-stage', 'stage-armed', 'is-inview', 'is-replaying');
      delete stage.dataset.stageArmed;
    }
    closeZoom(false);
    doc.body.classList.remove('deh-story-mode', 'deh-diagram-open');
    doc.documentElement.classList.remove('deh-boot-story', 'deh-boot-diagram');
    delete bar.dataset.autoStoryInit;
    doc.documentElement.style.removeProperty('--auto-story-scroll-offset');
  };
}

export default initArticleStoryPanel;
