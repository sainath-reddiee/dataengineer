// ScrollyStory.jsx — flagship scrollytelling. Static SSG stack is the
// complete no-JS/SEO/print story; enhanced Story mode is ONE sticky stage
// whose layers morph in place (no per-chapter slots, no gaps/frozen panel).
// Read mode (default) is a single reading column with inline stages.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './scrolly.css';
import { LIVING_DIAGRAM_ENABLED } from '@/utils/articleAutoStory';

const STAGE_TYPES = new Set(['table', 'kpi', 'bars']);
// Hung clipboard promise (permission prompt) must not swallow feedback.
const clipboardWrite = (text) => Promise.race([
  navigator.clipboard?.writeText(text) || Promise.reject(new Error('no clipboard')),
  new Promise((_, reject) => { setTimeout(() => reject(new Error('clipboard timeout')), 900); }),
]);

function isValidStory(story) {
  return Boolean(
    story &&
    Array.isArray(story.chapters) &&
    story.chapters.length >= 2 &&
    story.chapters.every(
      (chapter) =>
        chapter &&
        typeof chapter.heading === 'string' &&
        Array.isArray(chapter.body) &&
        chapter.stage &&
        STAGE_TYPES.has(chapter.stage.type)
    )
  );
}

function StageTable({ stage }) {
  const columns = Array.isArray(stage.columns) ? stage.columns : [];
  const rows = Array.isArray(stage.rows) ? stage.rows : [];
  return (
    <>
      <table className="ds-table">
        <thead>
          <tr>
            {columns.map((column, i) => (
              <th key={i} scope="col">{String(column)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={i}
              className={row.flag ? `ds-row-${row.flag}` : undefined}
              style={{ '--i': i }}
            >
              {(Array.isArray(row.cells) ? row.cells : []).map((cell, j) => (
                <td key={j}>
                  {String(cell)}
                  {j === 0 && row.flag && row.note ? (
                    <span className={`ds-flag ds-flag-${row.flag}`}>{String(row.note)}</span>
                  ) : null}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {stage.footer ? <p className="ds-stage-footer">{String(stage.footer)}</p> : null}
    </>
  );
}

function StageKpi({ stage }) {
  const items = Array.isArray(stage.items) ? stage.items : [];
  return (
    <div className="ds-kpis">
      {items.map((item, i) => (
        <div key={i} className={`ds-kpi ds-kpi-${item.verdict || 'neutral'}`} style={{ '--i': i }}>
          <p className="ds-kpi-label">{String(item.label)}</p>
          <p
            className="ds-kpi-value"
            data-ds-count={typeof item.value === 'number' ? item.value : undefined}
            data-ds-display={item.display ? String(item.display) : undefined}
          >
            {String(item.display ?? item.value ?? '')}
          </p>
          {item.truth != null ? (
            <p className="ds-kpi-truth">
              {item.verdict === 'wrong' ? <>truth: {String(item.truth)}</> : <>truth: {String(item.truth)} ✓</>}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function StageBars({ stage }) {
  const items = Array.isArray(stage.items) ? stage.items : [];
  const max = typeof stage.max === 'number' && stage.max > 0
    ? stage.max
    : Math.max(...items.map((item) => Number(item.value) || 0), 1);
  return (
    <div className="ds-bars">
      {items.map((item, i) => {
        const pct = Math.max(0, Math.min(100, ((Number(item.value) || 0) / max) * 100));
        return (
          <div key={i} className={`ds-bar-row ds-bar-${item.verdict || 'neutral'}`}>
            <div className="ds-bar-head">
              <span>{String(item.label)}</span>
              <span className="ds-bar-value">{String(item.display ?? item.value ?? '')}</span>
            </div>
            <div className="ds-bar-track" aria-hidden="true">
              <div className="ds-bar-fill" style={{ width: `${pct}%`, '--i': i }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Stage({ stage }) {
  return (
    <>
      {stage.title ? <p className="ds-stage-title">{String(stage.title)}</p> : null}
      {stage.type === 'table' ? <StageTable stage={stage} /> : null}
      {stage.type === 'kpi' ? <StageKpi stage={stage} /> : null}
      {stage.type === 'bars' ? <StageBars stage={stage} /> : null}
      {stage.caption ? <figcaption className="ds-stage-caption">{String(stage.caption)}</figcaption> : null}
    </>
  );
}

// First-render mode/diagram state from the boot paint (html
// deh-boot-* classes set pre-paint from URL/pref) so aria-pressed
// and the diagram host never flip Read->Story / closed->open when
// the lazy engine mounts. Explicit ?mode= wins over a stale class.
function bootStoryMode() {
  if (typeof window === 'undefined') return 'read';
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'read') return 'read';
    if (params.get('mode') === 'story') return 'story';
    if (/^[1-9]\d*$/.test(params.get('chapter') || '')
      || /^#chapter-[1-9]\d*$/.test(window.location.hash)) return 'story';
    if (document.documentElement.classList.contains('deh-boot-story')) return 'story';
    if (window.localStorage.getItem('deh-story-mode') === 'story') return 'story';
  } catch { /* private mode / file:// */ }
  return 'read';
}
function bootDiagramOpen() {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('diagram') === '1'
      || document.documentElement.classList.contains('deh-boot-diagram')
      || Boolean(window.__dehDiagramWanted);
  } catch { return false; }
}

function formatCount(value, display) {
  const decimals = display && display.includes('.') ? display.split('.')[1].length : 0;
  return value.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export default function ScrollyStory({ story }) {
  const sectionRef = useRef(null);
  const dotsRef = useRef(null);
  const stageWrapRef = useRef(null);
  const chapterRefs = useRef([]);
  const [enhanced, setEnhanced] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  // Reading-first: panel never blocks prose; choice remembered.
  const [panelOpen, setPanelOpen] = useState(true);
  // B+C: Read default inline; Story opt-in sticky morph.
  const [mode, setMode] = useState(bootStoryMode);
  const [mapOpen, setMapOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomChapter, setZoomChapter] = useState(null);
  const [replayKey, setReplayKey] = useState(0);
  const [shareNote, setShareNote] = useState('');
  const [active, setActive] = useState(0);
  const [diagramOpen, setDiagramOpen] = useState(bootDiagramOpen);
  // Pressed (fill/aria) flips synchronously on tap like Read/Story;
  // diagramOpen (host hidden) follows the engine so its close can
  // compensate reader place. They reconverge on every settle.
  const [diagramPressed, setDiagramPressed] = useState(bootDiagramOpen);
  const diagramDesiredRef = useRef(bootDiagramOpen());
  const diagramSeqRef = useRef(0);
  const diagramPendingRef = useRef(0);
  const diagramQueueRef = useRef(Promise.resolve());
  const diagramHostRef = useRef(null);
  const diagramModRef = useRef(null);
  const activeRef = useRef(0);
  const jumpLockRef = useRef(null);
  const deeplinkRef = useRef(null);
  const hashTimersRef = useRef([]);
  const suppressUntilRef = useRef(0);
  const stageRefs = useRef([]);
  const mapInvokerRef = useRef(null);
  const zoomInvokerRef = useRef(null);
  const mapCloseRef = useRef(null);
  const zoomCloseRef = useRef(null);
  const valid = isValidStory(story);
  const chapters = valid ? story.chapters : [];
  const storyActive = enhanced && mode === 'story';

  const noteTimer = useRef(0);
  const modeAnchorRef = useRef(null);
  const note = (msg) => {
    setShareNote(msg);
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setShareNote(''), 3200);
  };
  // Toast must never outlive the component / stay stuck on screen.
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);
  const setActiveBoth = (index, { silent = false, explicit = false } = {}) => {
    if (activeRef.current === index) return;
    activeRef.current = index;
    setActive(index);
    // Companion -> diagram sync; silent applies never re-dispatch.
    if (!silent && typeof document !== 'undefined') {
      document.dispatchEvent(new CustomEvent('deh-chapter-change', {
        detail: { chapter: index + 1, source: 'scrolly', explicit },
      }));
    }
  };
  // Diagram -> companion: apply silently, no page scroll.
  useEffect(() => {
    const onChapterChange = (e) => {
      if (e.detail?.source === 'scrolly') return;
      const ch = Number(e.detail?.chapter);
      if (!Number.isFinite(ch) || ch < 1 || !chapters.length) return;
      setActiveBoth(Math.min(chapters.length - 1, Math.floor(ch) - 1), { silent: true });
    };
    document.addEventListener('deh-chapter-change', onChapterChange);
    return () => document.removeEventListener('deh-chapter-change', onChapterChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapters.length]);

  // Enhance before paint (gate loads ~1200px early: geometry change is
  // offscreen). Reduced motion enhances too, instant swaps via ds-reduced.
  useLayoutEffect(() => {
    if (!valid || typeof window === 'undefined') return undefined;
    if (!('IntersectionObserver' in window)) return undefined;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(motion.matches);
    let pref = null;
    try { pref = window.localStorage.getItem('deh-story-panel'); } catch { /* private mode */ }
    setPanelOpen(pref ? pref === 'open' : !window.matchMedia('(max-width: 899px)').matches);
    const params = new URLSearchParams(window.location.search);
    let modePref = null;
    try { modePref = window.localStorage.getItem('deh-story-mode'); } catch { /* private mode */ }
    const urlMode = params.get('mode');
    const chapterParam = params.get('chapter');
    const hashChapter = window.location.hash.match(/#(?:chapter-|ds-[^#]*-ch-)(\d+)/);
    const rawChapter = hashChapter ? Number(hashChapter[1])
      : (chapterParam != null && chapterParam !== '' ? Number(chapterParam) : null);
    const deeplinkChapter = rawChapter != null && Number.isFinite(rawChapter) && rawChapter >= 1
      ? Math.floor(rawChapter) : null;
    const restoredStory = urlMode === 'story'
      || (urlMode !== 'read' && (deeplinkChapter != null || modePref === 'story'));
    document.documentElement.classList.toggle('deh-boot-story', restoredStory);
    if (restoredStory || params.get('diagram') === '1') {
      suppressUntilRef.current = Date.now() + 2500;
    }
    if (restoredStory) {
      setMode('story');
      // Restore must open the visual too: mobile defaults panelOpen
      // false, so a restored Story rendered ds-anim+ds-closed with
      // the stagewrap display:none (preference-reopen failure).
      setPanelOpen(true);
      note('✦ Story restored — Esc exits · place kept');
    }
    // Tools row is collapsible via its toggle; session-only, never
    // persisted (preferences write only on explicit reader action).
    if (deeplinkChapter != null && urlMode !== 'read') {
      const idx = Math.min(chapters.length - 1, Math.max(0, Math.floor(deeplinkChapter) - 1));
      if (deeplinkChapter > chapters.length) {
        try {
          const url = new URL(window.location.href);
          url.searchParams.set('chapter', String(idx + 1));
          url.hash = `chapter-${idx + 1}`;
          window.history.replaceState(null, '', url);
        } catch { /* file:// */ }
      }
      activeRef.current = idx;
      setActive(idx);
      // Scroll is owned by the deeplink effect below, after the
      // Story layout (sticky sheet + tools row) has mounted — a
      // one-shot scrollIntoView here used the static scroll-margin
      // (no tools row) and lost to layout settling / sweep.
      deeplinkRef.current = idx;
    }
    setEnhanced(true);
    const onMotionChange = (event) => {
      setReducedMotion(event.matches);
    };
    motion.addEventListener?.('change', onMotionChange);
    return () => motion.removeEventListener?.('change', onMotionChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valid]);

  // Header-hide sync: publish --ds-top (live header offset) and
  // --ds-dots-live (measured bar height) so the pinned stack masks prose
  // cleanly and dots+sheet stay within the mobile budget.
  useEffect(() => {
    if (!storyActive || !sectionRef.current) return undefined;
    const section = sectionRef.current;
    const header = [...document.querySelectorAll('header')].find(
      (el) => !section.contains(el) && /(^|\s)sticky(\s|$)/.test(el.className || '')
    );
    let frame = 0;
    const update = () => {
      frame = 0;
      if (header) {
        const hidden =
          header.classList.contains('-translate-y-full') ||
          header.getBoundingClientRect().bottom <= 1;
        section.style.setProperty('--ds-top', hidden ? '0px' : `${header.offsetHeight}px`);
      }
      if (dotsRef.current) {
        section.style.setProperty('--ds-dots-live', `${dotsRef.current.offsetHeight}px`);
      }
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    const mutation = header ? new MutationObserver(schedule) : null;
    mutation?.observe(header, { attributes: true, attributeFilter: ['class'] });
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    if (dotsRef.current) resize?.observe(dotsRef.current);
    if (header) resize?.observe(header);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      mutation?.disconnect();
      resize?.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      section.style.removeProperty('--ds-top');
      section.style.removeProperty('--ds-dots-live');
    };
  }, [storyActive]);

  // Active chapter from positions (IO + rAF sweep, early activation line)
  // so fast flicks/jumps cannot leave the panel a chapter late.
  useLayoutEffect(() => {
    if (!valid || typeof window === 'undefined') return undefined;
    let frame = 0;
    const compute = () => {
      frame = 0;
      if (Date.now() < suppressUntilRef.current || deeplinkRef.current != null) {
        // Retry after the hold: a scroll during it must still land.
        if (deeplinkRef.current == null) {
          window.setTimeout(schedule, suppressUntilRef.current - Date.now() + 30);
        }
        return;
      }
      // Diagram in view = surface being read; its chapter is
      // authoritative (host sits above chapter 1, sweep would
      // reset deeplink/node taps to chapter 1).
      const dHost = document.querySelector('[data-living-diagram-host].is-open');
      if (dHost) {
        const hr = dHost.getBoundingClientRect();
        if (hr.bottom > 0 && hr.top < window.innerHeight) return;
      }
      const lock = jumpLockRef.current;
      if (lock) {
        if (Date.now() < lock.until && Math.abs(window.scrollY - lock.targetY) > 6) {
          setActiveBoth(lock.index);
          return;
        }
        jumpLockRef.current = null;
      }
      const mobile = window.matchMedia('(max-width: 899px)').matches;
      let line = window.innerHeight * 0.52;
      if (storyActive && panelOpen && mobile && stageWrapRef.current) {
        const sheetBottom = stageWrapRef.current.getBoundingClientRect().bottom;
        // Sheet unpinned/offscreen (diagram open pauses sticky):
        // fall back to the viewport line or activation sticks at 1.
        if (sheetBottom > 0 && sheetBottom < window.innerHeight) {
          line = sheetBottom + 24;
        }
      }
      let next = 0;
      chapterRefs.current.forEach((node, i) => {
        if (node && node.getBoundingClientRect().top <= line) next = i;
      });
      setActiveBoth(next);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(compute);
    };
    const cancelLock = () => {
      jumpLockRef.current = null;
      suppressUntilRef.current = 0;
      deeplinkRef.current = null;
      schedule();
    };
    compute();
    let observer = null;
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(schedule, {
        rootMargin: '-40% 0px -55% 0px',
        threshold: [0, 0.25, 0.5, 0.75, 1],
      });
      chapterRefs.current.forEach((node) => {
        if (node) observer.observe(node);
      });
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('wheel', cancelLock, { passive: true });
    window.addEventListener('touchmove', cancelLock, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('wheel', cancelLock);
      window.removeEventListener('touchmove', cancelLock);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valid, storyActive, panelOpen, chapters.length]);

  // KPI count-up, active layer only; final value is the rendered text.
  useEffect(() => {
    if (!storyActive || reducedMotion || !sectionRef.current) return undefined;
    const stage = sectionRef.current.querySelector(
      `.ds-stage-layer[data-ds-index="${active}"]`
    );
    if (!stage) return undefined;
    const counters = [...stage.querySelectorAll('[data-ds-count]')];
    if (!counters.length) return undefined;
    let raf = 0;
    let cancelled = false;
    const finish = () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      counters.forEach((node) => {
        node.textContent = node.getAttribute('data-ds-display') || node.textContent;
      });
    };
    const onVisibility = () => {
      if (document.hidden) finish();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const started = performance.now();
    const duration = 700;
    const tick = (now) => {
      if (cancelled) return;
      const t = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      counters.forEach((node) => {
        const target = Number(node.getAttribute('data-ds-count')) || 0;
        node.textContent = formatCount(target * eased, node.getAttribute('data-ds-display'));
      });
      if (t < 1) raf = window.requestAnimationFrame(tick);
      else finish();
    };
    raf = window.requestAnimationFrame(tick);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      finish();
    };
  }, [storyActive, reducedMotion, active, replayKey]);


  const captureModeAnchor = () => {
    // Anchor the active chapter heading: mode/Hide/Show layout
    // shift must keep the reader at their chapter, sweep held.
    const chapter = chapterRefs.current[activeRef.current];
    modeAnchorRef.current = chapter ? chapter.getBoundingClientRect().top : null;
    suppressUntilRef.current = Date.now() + 800;
  };
  const setModePersist = (next) => {
    captureModeAnchor();
    setMode(next);
    if (next === 'story') {
      setPanelOpen(true);
      if (mode !== 'story') note('✦ Story — Esc exits · place kept');
    }
    try { window.localStorage.setItem('deh-story-mode', next); } catch { /* private mode */ }
    // URL is state: mode writes sync ?mode= (diagram/chapter kept).
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('mode', next);
      window.history.replaceState(null, '', url);
    } catch { /* file:// */ }
    document.documentElement.classList.toggle('deh-boot-story', next === 'story');
  };
  useLayoutEffect(() => {
    if (modeAnchorRef.current == null) return;
    const chapter = chapterRefs.current[activeRef.current];
    if (chapter) {
      const delta = chapter.getBoundingClientRect().top - modeAnchorRef.current;
      if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
    }
    modeAnchorRef.current = null;
    suppressUntilRef.current = Date.now() + 800;
  }, [mode, panelOpen]);

  const exitStory = () => {
    const idx = activeRef.current;
    setModePersist('read');
    setMapOpen(false);
    setZoomOpen(false);
    note('Read mode — place kept');
  };
  const shareChapter = async () => {
    // Anchor target is the chapter element itself (id ds-<slug>-ch-N).
    const n = activeRef.current + 1;
    const url = `${window.location.origin}${window.location.pathname}?mode=story&chapter=${n}#chapter-${n}`;
    try {
      await clipboardWrite(url);
      note('Chapter link copied');
    } catch {
      note(url);
    }
  };
  const copyStage = async () => {
    const stage = stageWrapRef.current?.querySelector(`.ds-stage-layer[data-ds-index="${activeRef.current}"]`);
    try {
      await clipboardWrite(stage?.innerText || '');
      note('Stage copied');
    } catch { note('Copy unavailable'); }
  };

  // Living Diagram: orthogonal opt-in beside Read/Story and in
  // tools; engine lazy-imported only on toggle/&diagram=1. Esc
  // closes the diagram first (engine capture handler), then Story.
  // Boot paint may have unhidden an empty host (is-open + reserve
  // height, outside React's className/hidden diff). Failure or a
  // closed outcome must collapse it or a blank box stays reserved.
  const collapseDiagramHost = () => {
    const host = diagramHostRef.current;
    if (host && !host.querySelector('.ld')) {
      host.hidden = true;
      host.classList.remove('is-open');
    }
    document.body.classList.remove('deh-diagram-open');
    document.documentElement.classList.remove('deh-boot-diagram');
  };
  // Toggle parity: desired state tracked, ops serialised/superseded
  // (N taps land on tap-N parity), close via closeLivingDiagram —
  // never toggle, which would reopen after Close/Esc. Chapter
  // resolves at execution (companion active), not click time.
  const toggleDiagram = (forceOpen, chapter, land = false, invoker = null) => {
    window.__dehDiagramWanted = false;
    const desired = forceOpen ? true : !diagramDesiredRef.current;
    diagramDesiredRef.current = desired;
    const chapterAtTap = Math.min(chapters.length,
      Math.max(1, Math.floor(chapter ?? activeRef.current + 1) || 1));
    suppressUntilRef.current = Date.now() + 1600;
    const seq = ++diagramSeqRef.current;
    diagramPendingRef.current += 1;
    setDiagramPressed(desired);
    document.documentElement.classList.toggle('deh-boot-diagram', desired);
    try {
      const url = new URL(window.location.href);
      if (desired) url.searchParams.set('diagram', '1');
      else url.searchParams.delete('diagram');
      window.history.replaceState(null, '', url);
    } catch { /* file:// */ }
    const run = async () => {
      try {
        if (seq !== diagramSeqRef.current) return; // superseded tap
        diagramModRef.current = diagramModRef.current
          || await import('@/motion/livingDiagram');
        if (seq !== diagramSeqRef.current) return;
        const host = diagramHostRef.current;
        if (!host) throw new Error('no diagram host');
        const open = desired
          ? diagramModRef.current.openLivingDiagram(host, {
            surface: 'registry', chapter: chapterAtTap, land, invoker,
          })
          : (diagramModRef.current.closeLivingDiagram(), false);
        if (seq === diagramSeqRef.current) {
          diagramDesiredRef.current = open;
          setDiagramOpen(open);
          setDiagramPressed(open);
          document.documentElement.classList.toggle('deh-boot-diagram', open);
          if (!open) {
            collapseDiagramHost();
            try {
              const url = new URL(window.location.href);
              url.searchParams.delete('diagram');
              window.history.replaceState(null, '', url);
            } catch { /* file:// */ }
          }
        }
      } catch (err) {
        console.warn('[living-diagram] engine failed to load, article unchanged', err);
        if (seq === diagramSeqRef.current) {
          diagramDesiredRef.current = false;
          setDiagramOpen(false);
          setDiagramPressed(false);
          collapseDiagramHost();
          try {
            const url = new URL(window.location.href);
            url.searchParams.delete('diagram');
            window.history.replaceState(null, '', url);
          } catch { /* file:// */ }
        }
      } finally { diagramPendingRef.current -= 1; }
    };
    diagramQueueRef.current = diagramQueueRef.current.then(run, run);
    return diagramQueueRef.current;
  };
  useEffect(() => {
    // Engine -> React: Close/Esc resets desired/pressed/open so the
    // next tap opens. Queued own ops already painted desired; their
    // intermediate events must not flip it back.
    const onDiagram = (e) => {
      if (diagramPendingRef.current > 0) return;
      if (e.detail?.host && diagramHostRef.current
        && e.detail.host !== diagramHostRef.current) return;
      const open = !!e.detail?.open;
      diagramDesiredRef.current = open;
      setDiagramOpen(open);
      setDiagramPressed(open);
      document.documentElement.classList.toggle('deh-boot-diagram', open);
      if (!open) collapseDiagramHost();
    };
    document.addEventListener('deh-living-diagram', onDiagram);
    return () => {
      document.removeEventListener('deh-living-diagram', onDiagram);
      diagramSeqRef.current += 1; // queued toggle must not reopen
      diagramModRef.current?.destroyLivingDiagram();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!enhanced || !LIVING_DIAGRAM_ENABLED) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('diagram') === '1' || window.__dehDiagramWanted) {
      const raw = params.get('chapter') != null && params.get('chapter') !== ''
        ? Number(params.get('chapter'))
        : Number((window.location.hash.match(/#chapter-(\d+)/) || [])[1]);
      const chapter = Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : null;
      // Deeplink diagram syncs the companion chapter too.
      if (chapter != null) setActiveBoth(Math.min(chapters.length - 1, chapter - 1), { silent: true });
      toggleDiagram(true, chapter ?? activeRef.current + 1, params.get('diagram') === '1');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enhanced]);

  const closeMap = () => {
    setMapOpen(false);
    mapInvokerRef.current?.focus?.({ preventScroll: true });
  };
  const closeZoom = () => {
    setZoomOpen(false);
    zoomInvokerRef.current?.focus?.({ preventScroll: true });
  };
  useEffect(() => {
    if (mapOpen) mapCloseRef.current?.focus({ preventScroll: true });
  }, [mapOpen]);
  useEffect(() => {
    if (zoomOpen) zoomCloseRef.current?.focus({ preventScroll: true });
  }, [zoomOpen]);
  const trapTab = (event) => {
    if (event.key !== 'Tab') return;
    const focusables = [...event.currentTarget.querySelectorAll(
      'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.getClientRects().length);
    if (!focusables.length) { event.preventDefault(); return; }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  };
  // Esc exits Story (place preserved); overlays close first.
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      const diagramPendingOpen = diagramDesiredRef.current
        && diagramPendingRef.current > 0;
      if (!zoomOpen && !mapOpen && !storyActive && !diagramPendingOpen) return;
      if (zoomOpen) closeZoom();
      else if (mapOpen) closeMap();
      // Diagram opening (import in flight): Esc cancels it first.
      else if (diagramPendingOpen) toggleDiagram(false, undefined);
      else exitStory();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storyActive, zoomOpen, mapOpen]);

  // Read stages are visible by default (final state first). Only a
  // below-fold stage is pre-hidden, and only with JS + IO + motion, so a
  // failed observer can never leave a stage at opacity 0.
  useEffect(() => {
    if (!enhanced || mode !== 'read' || reducedMotion || !sectionRef.current) return undefined;
    if (!('IntersectionObserver' in window)) return undefined;
    const stages = [...sectionRef.current.querySelectorAll('.ds-grid .ds-stage')]
      .filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.92);
    if (!stages.length) return undefined;
    stages.forEach((el) => el.classList.add('ds-pre'));
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.remove('ds-pre');
          entry.target.classList.add('is-inview');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0, rootMargin: '0px 0px -10% 0px' });
    stages.forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      stages.forEach((el) => el.classList.remove('ds-pre'));
    };
  }, [enhanced, mode, reducedMotion]);

  // Dot nav activates immediately and scrolls the CHAPTER under the
  // pinned stack (never a sticky stage); sweep locked until arrival.
  // instant: deeplink landing (CSS smooth-scroll would drift through
  // sweep territory and layout shifts move the target mid-flight).
  const jumpTo = (index, { instant = false, writeUrl = true } = {}) => {
    const node = chapterRefs.current[index];
    if (!node || typeof window === 'undefined') return null;
    const mobile = window.matchMedia('(max-width: 899px)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const headerH = window.innerWidth >= 1024 ? 66 : 56;
    const chapterTop = node.getBoundingClientRect().top + window.scrollY;
    let targetY;
    if (storyActive) {
      const dotsH = dotsRef.current ? dotsRef.current.offsetHeight : 56;
      const sheetH = mobile && panelOpen && stageWrapRef.current ? stageWrapRef.current.offsetHeight : 0;
      // Scrolling down hides the site header; scrolling up reveals it.
      // Aim for the offset that will actually be in force on arrival.
      const headerOffset = chapterTop > window.scrollY + 80 ? 0 : headerH;
      targetY = chapterTop - headerOffset - dotsH - sheetH - (mobile ? 10 : 20);
    } else {
      targetY = chapterTop - headerH - 12;
    }
    targetY = Math.max(0, Math.round(targetY));
    setActiveBoth(index, { explicit: true });
    if (writeUrl) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('mode', 'story');
        url.searchParams.set('chapter', String(index + 1));
        url.hash = `chapter-${index + 1}`;
        window.history.replaceState(null, '', url);
      } catch { /* file:// */ }
    }
    jumpLockRef.current = { index, targetY, until: Date.now() + 1600 };
    window.scrollTo({ top: targetY, behavior: instant || reduced ? 'instant' : 'smooth' });
    return targetY;
  };

  // Deeplink landing, after engine mount: retry instant jumps until
  // the chapter sits under the pinned stack (layout/fonts/hero can
  // move it for ~1s after mount). Each attempt re-locks sweep to
  // the deeplink chapter; a reader gesture cancels the retries.
  useEffect(() => {
    if (!enhanced || deeplinkRef.current == null) return undefined;
    // Diagram deeplink lands the diagram in view, not the chapter
    // heading (heading landing left it off-screen above).
    if (new URLSearchParams(window.location.search).get('diagram') === '1') {
      deeplinkRef.current = null;
      return undefined;
    }
    const idx = deeplinkRef.current;
    let cancelled = false;
    const onGesture = () => { cancelled = true; deeplinkRef.current = null; };
    window.addEventListener('wheel', onGesture, { passive: true, once: true });
    window.addEventListener('touchmove', onGesture, { passive: true, once: true });
    const timers = [0, 150, 400, 900, 1600, 2400].map((delay, i, all) => window.setTimeout(() => {
      if (cancelled) return;
      const node = chapterRefs.current[idx];
      if (!node) return;
      const targetY = jumpTo(idx, { instant: true, writeUrl: false });
      const landed = targetY != null && Math.abs(window.scrollY - targetY) <= 8;
      if (landed && i >= 2) deeplinkRef.current = null;
      if (i === all.length - 1) deeplinkRef.current = null;
    }, delay));
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener('wheel', onGesture);
      window.removeEventListener('touchmove', onGesture);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enhanced, storyActive, panelOpen]);

  // Same-page share-link navigation: hash changes after mount must
  // land + activate too (init-only deeplink left readers on ch1).
  useEffect(() => {
    if (!enhanced) return undefined;
    const onHash = () => {
      const m = window.location.hash.match(/#(?:chapter-|ds-[^#]*-ch-)(\d+)/);
      if (!m) return;
      const idx = Math.min(chapters.length - 1, Math.max(0, Number(m[1]) - 1));
      if (new URLSearchParams(window.location.search).get('diagram') === '1') {
        setActiveBoth(idx, { silent: true });
        toggleDiagram(true, idx + 1, true);
        return;
      }
      if (mode !== 'story') { setMode('story'); setPanelOpen(true); }
      deeplinkRef.current = idx;
      jumpTo(idx, { instant: true, writeUrl: false });
      hashTimersRef.current.forEach((t) => window.clearTimeout(t));
      hashTimersRef.current = [150, 500, 1100].map(
        (d, i, all) => window.setTimeout(() => {
          jumpTo(idx, { instant: true, writeUrl: false });
          if (i === all.length - 1) deeplinkRef.current = null;
        }, d));
    };
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      hashTimersRef.current.forEach((t) => window.clearTimeout(t));
      hashTimersRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enhanced, mode, chapters.length]);

  if (!valid) return null;

  const renderChapter = (chapter, i, extraStyle) => (
    <div
      key={chapter.id || i}
      ref={(node) => { chapterRefs.current[i] = node; }}
      className={`ds-chapter${active === i ? ' ds-active' : ''}`}
      id={`ds-${story.slug}-ch-${i + 1}`}
      data-ds-index={i}
      style={{ '--ds-i': i, ...extraStyle }}
    >
      <span id={`chapter-${i + 1}`} className="ds-anchor" aria-hidden="true" />
      <p className="ds-chapter-kicker">Chapter {i + 1} of {chapters.length}</p>
      <p className="ds-chapter-heading">{String(chapter.heading)}</p>
      {chapter.body.map((paragraph, j) => (
        <p key={j} className="ds-body">{String(paragraph)}</p>
      ))}
    </div>
  );

  return (
    <section
      ref={sectionRef}
      className={`deh-scrolly${storyActive ? ' ds-anim' : ''}${enhanced && mode === 'read' ? ' ds-read' : ''}${reducedMotion ? ' ds-reduced' : ''}${storyActive && !panelOpen ? ' ds-closed' : ''}`}
      data-scrolly-story={story.slug}
      aria-label={story.title ? String(story.title) : 'Scrollytelling story'}
    >
      <header className="ds-head">
        {story.kicker ? <p className="ds-kicker">{String(story.kicker)}</p> : null}
        {story.title ? <p className="ds-title">{String(story.title)}</p> : null}
        {story.standfirst ? <p className="ds-standfirst">{String(story.standfirst)}</p> : null}
        {enhanced ? (
          <div className="ds-mode" role="group" aria-label="Reading mode">
            <button type="button" aria-pressed={mode === 'read'} className={mode === 'read' ? 'is-on' : ''} onClick={() => setModePersist('read')}>▤ Read</button>
            <button type="button" aria-pressed={mode === 'story'} className={mode === 'story' ? 'is-on' : ''} onClick={() => setModePersist('story')}>✦ Story</button>
            {LIVING_DIAGRAM_ENABLED ? (
              <button type="button" data-living-diagram-toggle aria-pressed={diagramPressed} className={diagramPressed ? 'is-on' : ''} onClick={(e) => toggleDiagram(false, undefined, false, e.currentTarget)}>◈ Diagram</button>
            ) : null}
            <span className="ds-mode-hint">{mode === 'story' ? 'Esc exits · place kept' : 'Inline stages · nothing pinned'}</span>
          </div>
        ) : null}
      </header>
      {LIVING_DIAGRAM_ENABLED ? (
        <section ref={diagramHostRef} className="living-diagram-host" data-living-diagram-host hidden={!diagramOpen} aria-label="Living diagram" />
      ) : null}

      <nav
        ref={dotsRef}
        className="ds-dots"
        aria-label="Story chapters"
        style={{ '--ds-progress': `${((active + 1) / chapters.length) * 100}%` }}
      >
        <span className="ds-dot-group">
          {chapters.map((chapter, i) => (
            <button
              key={chapter.id || i}
              type="button"
              className={`ds-dot${i < active ? ' ds-dot-done' : ''}`}
              aria-current={active === i ? 'true' : undefined}
              aria-label={`Chapter ${i + 1}: ${chapter.heading}`}
              onClick={() => jumpTo(i)}
            >
              <span className="ds-dot-num" aria-hidden="true">{i + 1}</span>
            </button>
          ))}
        </span>
        <span className="ds-progress-label" aria-live="off">
          <span className="ds-progress-count">
            {`Chapter ${active + 1} of ${chapters.length}`}
          </span>
          <span className="ds-progress-title">
            {chapters[active]?.heading || ''}
          </span>
        </span>
        {storyActive ? (
          <>
            <button
              type="button"
              className="ds-toggle ds-tools-btn"
              aria-expanded={toolsOpen}
              aria-controls={`ds-${story.slug}-tools`}
              onClick={() => setToolsOpen((open) => !open)}
            >
              {toolsOpen ? 'Tools ▴' : 'Tools ▾'}
            </button>
            <span className="ds-esc-hint" aria-hidden="true">Esc exits</span>
          </>
        ) : null}
        {storyActive && toolsOpen ? (
          <span id={`ds-${story.slug}-tools`} className="ds-tools" role="group" aria-label="Story tools">
            <button type="button" className="ds-toggle" onClick={() => jumpTo(Math.max(0, active - 1))} aria-label="Previous chapter">← Prev</button>
            <button type="button" className="ds-toggle" onClick={() => jumpTo(Math.min(chapters.length - 1, active + 1))} aria-label="Next chapter">Next →</button>
            {/* Share early in the scroll row: at 390px it was ~600px
                in, offscreen/clipped — mobile taps missed it and the
                previous toast stayed up with no share feedback. */}
            <button type="button" className="ds-toggle" onClick={shareChapter} aria-label="Share chapter">⧉ Share</button>
            <button type="button" className="ds-toggle" onClick={(e) => { mapInvokerRef.current = e.currentTarget; setMapOpen(true); }}>☰ Chapters</button>
            <button type="button" className="ds-toggle" onClick={() => { setReplayKey((k) => k + 1); jumpTo(0); }}>↻ Replay</button>
            <button type="button" className="ds-toggle" onClick={(e) => { zoomInvokerRef.current = e.currentTarget; setZoomChapter(activeRef.current); setZoomOpen(true); }}>⤢ Zoom</button>
            <button type="button" className="ds-toggle" onClick={copyStage}>Copy</button>
            {LIVING_DIAGRAM_ENABLED ? (
              <button type="button" className={`ds-toggle${diagramPressed ? ' is-on' : ''}`} data-living-diagram-toggle aria-pressed={diagramPressed} onClick={(e) => toggleDiagram(false, undefined, false, e.currentTarget)}>◈ Diagram</button>
            ) : null}
            <button
              type="button"
              className="ds-toggle"
              aria-expanded={panelOpen}
              aria-label={panelOpen ? 'Hide story visual' : 'Show story visual'}
              onClick={() => {
                captureModeAnchor();
                const next = !panelOpen;
                setPanelOpen(next);
                try {
                  window.localStorage.setItem('deh-story-panel', next ? 'open' : 'closed');
                } catch { /* private mode */ }
              }}
            >
              {panelOpen ? 'Hide' : 'Show'}
            </button>
            <button type="button" className="ds-toggle" onClick={exitStory} aria-label="Exit story">✕ Exit</button>
          </span>
        ) : null}
        <span className="ds-progress-track" aria-hidden="true">
          <span className="ds-progress-fill" />
        </span>
      </nav>

      {storyActive ? (
        /* Single sticky stage; chapters are the only pacing column. */
        <div className="ds-layout">
          <div className="ds-chapters">
            {chapters.map((chapter, i) => renderChapter(chapter, i))}
          </div>
          <div key={replayKey} ref={stageWrapRef} className="ds-stagewrap">
            {chapters.map((chapter, i) => (
              <figure
                key={chapter.id || i}
                className={`ds-stage ds-stage-layer${active === i ? ' ds-active' : ''}${
                  i < active ? ' ds-was' : ''
                }${i > active ? ' ds-next' : ''}`}
                data-ds-index={i}
                style={{ '--ds-i': i }}
                aria-hidden={active !== i ? 'true' : undefined}
              >
                <Stage stage={chapter.stage} />
              </figure>
            ))}
          </div>
        </div>
      ) : (
        /* Static/Read stack: chapter→stage pairs in reading order. */
        <div className="ds-grid">
          {chapters.map((chapter, i) => (
            <React.Fragment key={chapter.id || i}>
              {renderChapter(chapter, i, { gridRow: i + 1 })}
              <figure
                ref={(node) => { stageRefs.current[i] = node; }}
                className="ds-stage"
                data-ds-index={i}
                style={{ gridRow: i + 1, zIndex: 20 + i, '--ds-i': i }}
              >
                {enhanced ? (
                  <span className="ds-tools ds-stage-tools" role="group" aria-label={`Chapter ${i + 1} stage tools`}>
                    <button
                      type="button"
                      className="ds-toggle"
                      onClick={() => {
                        const el = stageRefs.current[i];
                        if (!el) return;
                        el.classList.remove('is-inview');
                        el.classList.add('ds-pre');
                        void el.offsetHeight;
                        window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
                          el.classList.remove('ds-pre');
                          el.classList.add('is-inview');
                        }));
                      }}
                    >
                      ↻ Replay
                    </button>
                    <button
                      type="button"
                      className="ds-toggle"
                      onClick={(e) => {
                        zoomInvokerRef.current = e.currentTarget;
                        setZoomChapter(i);
                        setZoomOpen(true);
                      }}
                    >
                      ⤢ Zoom
                    </button>
                  </span>
                ) : null}
                <Stage stage={chapter.stage} />
              </figure>
            </React.Fragment>
          ))}
        </div>
      )}
      {shareNote ? <p className="ds-share-note" role="status">{shareNote}</p> : null}
      {mapOpen && typeof document !== 'undefined' ? createPortal(
        <div className="deh-scrolly ds-overlay" role="dialog" aria-modal="true" aria-label="Chapter map" onClick={closeMap} onKeyDown={trapTab}>
          <div className="ds-overlay-card" onClick={(e) => e.stopPropagation()}>
            <div className="ds-overlay-head">
              <p className="ds-overlay-title">Chapters</p>
              <button ref={mapCloseRef} type="button" className="ds-toggle ds-overlay-close" onClick={closeMap} aria-label="Close chapter map (Esc)">✕ Close</button>
            </div>
            <div className="ds-overlay-body">
              {chapters.map((chapter, i) => (
                <button key={chapter.id || i} type="button" className="ds-map-row" onClick={() => { closeMap(); jumpTo(i); }}>
                  <span>{i + 1}</span><span>{chapter.heading}</span>
                  <span>{i === active ? '● reading' : i < active ? '✓ read' : ''}</span>
                </button>
              ))}
            </div>
          </div>
        </div>, document.body) : null}
      {zoomOpen && chapters[zoomChapter ?? active] && typeof document !== 'undefined' ? createPortal(
        <div className="deh-scrolly ds-overlay" role="dialog" aria-modal="true" aria-label="Stage zoom" onClick={closeZoom} onKeyDown={trapTab}>
          <div className="ds-overlay-card ds-zoom-card" onClick={(e) => e.stopPropagation()}>
            <div className="ds-overlay-head">
              <p className="ds-overlay-title">{chapters[zoomChapter ?? active].heading}</p>
              <button ref={zoomCloseRef} type="button" className="ds-toggle ds-overlay-close" onClick={closeZoom} aria-label="Close zoom (Esc)">✕ Close</button>
            </div>
            <div className="ds-overlay-body">
              <figure className="ds-stage ds-active"><Stage stage={chapters[zoomChapter ?? active].stage} /></figure>
            </div>
          </div>
        </div>, document.body) : null}
    </section>
  );
}
