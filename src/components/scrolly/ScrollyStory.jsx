// ScrollyStory.jsx — flagship/mini interactive chapters. Always the
// ds-read grid: chapter->stage pairs in reading order, inline stages,
// nothing pinned (Story mode removed; legacy ?mode=story deeplinks
// degrade to this grid at the linked chapter). The mode bar is
// Read + Diagram only: Read is the grid (and closes the diagram),
// Diagram is the opt-in Living Diagram beside it. Static SSG stack
// is the complete no-JS/SEO/print version of the same grid.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './scrolly.css';
import { LIVING_DIAGRAM_ENABLED } from '@/utils/articleAutoStory';

const STAGE_TYPES = new Set(['table', 'kpi', 'bars']);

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
          {/* Final value is the rendered text (no count-up); the
              data-ds-* attrs stay for the Living Diagram reader. */}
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

// First-render diagram state from the boot paint (html
// deh-boot-diagram class set pre-paint from URL/pref) so
// aria-pressed and the diagram host never flip closed->open when
// the lazy engine mounts.
function bootDiagramOpen() {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('diagram') === '1'
      || document.documentElement.classList.contains('deh-boot-diagram')
      || Boolean(window.__dehDiagramWanted);
  } catch { return false; }
}

export default function ScrollyStory({ story }) {
  const sectionRef = useRef(null);
  const chapterRefs = useRef([]);
  const stageRefs = useRef([]);
  const [enhanced, setEnhanced] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomChapter, setZoomChapter] = useState(null);
  const [active, setActive] = useState(0);
  const [diagramOpen, setDiagramOpen] = useState(bootDiagramOpen);
  // Pressed (fill/aria) flips synchronously on tap; diagramOpen
  // (host hidden + is-open) paints the reserved open geometry
  // immediately on an open request (boot/wanted included, before
  // the engine chunk loads) and follows the engine on close so
  // its close can compensate reader place. They reconverge on
  // every settle. Exactly one of Read/Diagram is pressed:
  // Diagram open -> Diagram pressed, Read not (and vice versa).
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
  const sweepScheduleRef = useRef(null);
  const zoomInvokerRef = useRef(null);
  const zoomCloseRef = useRef(null);
  const valid = isValidStory(story);
  const chapters = valid ? story.chapters : [];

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

  // Enhance before paint (gate loads ~1200px early: geometry change
  // is offscreen). Reduced motion enhances too, instant swaps via
  // ds-reduced. Legacy Story deeplinks (?mode=story, saved boot
  // class, chapter/hash links) degrade to the read grid: the mode
  // param and boot class are dropped, the chapter still lands.
  useLayoutEffect(() => {
    if (!valid || typeof window === 'undefined') return undefined;
    document.documentElement.classList.remove('deh-boot-story');
    const params = new URLSearchParams(window.location.search);
    const chapterParam = params.get('chapter');
    const hashChapter = window.location.hash.match(/#(?:chapter-|ds-[^#]*-ch-)(\d+)/);
    const rawChapter = hashChapter ? Number(hashChapter[1])
      : (chapterParam != null && chapterParam !== '' ? Number(chapterParam) : null);
    const deeplinkChapter = rawChapter != null && Number.isFinite(rawChapter) && rawChapter >= 1
      ? Math.floor(rawChapter) : null;
    const deeplinkIndex = deeplinkChapter != null
      ? Math.min(chapters.length - 1, Math.max(0, deeplinkChapter - 1)) : null;
    if (params.has('mode') || (deeplinkChapter != null && deeplinkChapter > chapters.length)) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('mode');
        if (deeplinkChapter != null && deeplinkChapter > chapters.length) {
          url.searchParams.set('chapter', String(deeplinkIndex + 1));
          url.hash = `chapter-${deeplinkIndex + 1}`;
        }
        window.history.replaceState(null, '', url);
      } catch { /* file:// */ }
    }
    if (deeplinkIndex != null || params.get('diagram') === '1') {
      suppressUntilRef.current = Date.now() + 2500;
    }
    if (deeplinkIndex != null) {
      activeRef.current = deeplinkIndex;
      setActive(deeplinkIndex);
      // Scroll is owned by the deeplink effect below, after mount —
      // a one-shot scrollIntoView here loses to layout settling.
      deeplinkRef.current = deeplinkIndex;
    }
    if (!('IntersectionObserver' in window)) return undefined;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(motion.matches);
    setEnhanced(true);
    const onMotionChange = (event) => {
      setReducedMotion(event.matches);
    };
    motion.addEventListener?.('change', onMotionChange);
    return () => motion.removeEventListener?.('change', onMotionChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valid]);

  // Active chapter from positions (IO + rAF sweep, early activation
  // line) so fast flicks/jumps cannot leave the dots a chapter late.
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
      // While the diagram is open its explicit selection is
      // authoritative: prose scroll must never move it (nearest
      // chapter chooses only the initial-open chapter). Sweep
      // resumes on close (schedule exposed via sweepScheduleRef).
      if (diagramDesiredRef.current) return;
      const dHost = document.querySelector('[data-living-diagram-host].is-open');
      if (dHost && !dHost.hidden) return;
      const lock = jumpLockRef.current;
      if (lock) {
        if (Date.now() < lock.until && Math.abs(window.scrollY - lock.targetY) > 6) {
          setActiveBoth(lock.index);
          return;
        }
        jumpLockRef.current = null;
      }
      const line = window.innerHeight * 0.52;
      let next = 0;
      chapterRefs.current.forEach((node, i) => {
        if (node && node.getBoundingClientRect().top <= line) next = i;
      });
      setActiveBoth(next);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(compute);
    };
    sweepScheduleRef.current = schedule;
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
      if (sweepScheduleRef.current === schedule) sweepScheduleRef.current = null;
      observer?.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('wheel', cancelLock);
      window.removeEventListener('touchmove', cancelLock);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valid, chapters.length]);

  // Living Diagram: opt-in beside Read; engine lazy-imported only
  // on toggle/&diagram=1. Esc closes the diagram first (engine
  // capture handler). Boot paint may have unhidden an empty host
  // (is-open + reserve height, outside React's className/hidden
  // diff). Failure or a closed outcome must collapse it or a
  // blank box stays reserved.
  // Close leaves no URL residue: diagram, legacy mode, chapter
  // param and a #chapter-N hash all go.
  const cleanDiagramUrl = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('mode');
      url.searchParams.delete('diagram');
      url.searchParams.delete('chapter');
      if (/^#chapter-\d+$/.test(url.hash)) url.hash = '';
      window.history.replaceState(null, '', url);
    } catch { /* file:// */ }
  };
  const collapseDiagramHost = () => {
    const host = diagramHostRef.current;
    if (host && !host.querySelector('.ld') && !host.hidden) {
      // Collapsing the empty reserve: keep below-host content at
      // its viewport place only when the host top is above the
      // viewport (bar offscreen); with the bar in view the bar
      // is the place and must not move (same rule as engine
      // close()).
      const hr = host.getBoundingClientRect();
      let anchor = null;
      for (const el of document.querySelectorAll('.ds-chapter')) {
        const top = el.getBoundingClientRect().top;
        if (top < hr.bottom - 2) continue;
        if (hr.top < 0) anchor = { el, top };
        break;
      }
      host.hidden = true;
      host.classList.remove('is-open');
      if (anchor?.el.isConnected) {
        const delta = anchor.el.getBoundingClientRect().top - anchor.top;
        if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
      }
    }
    document.body.classList.remove('deh-diagram-open');
    document.documentElement.classList.remove('deh-boot-diagram');
  };
  // Toggle parity: desired state tracked, ops serialised/superseded
  // (N taps land on tap-N parity), close via closeLivingDiagram —
  // never the engine toggle, which would reopen after Close/Esc.
  // Chapter resolves at execution (companion active), not click
  // time. Read/Esc request the closed state explicitly through the
  // same queue, so they can never reopen a closed diagram.
  const setDiagramDesired = (desired, chapter, land = false, invoker = null) => {
    window.__dehDiagramWanted = false;
    diagramDesiredRef.current = desired;
    const chapterAtTap = Math.min(chapters.length,
      Math.max(1, Math.floor(chapter ?? activeRef.current + 1) || 1));
    suppressUntilRef.current = Date.now() + 1600;
    const seq = ++diagramSeqRef.current;
    diagramPendingRef.current += 1;
    setDiagramPressed(desired);
    // Open paints reserved geometry now (empty host, final
    // height); close leaves the host to the engine's
    // place-compensating close / collapseDiagramHost on failure.
    if (desired) {
      setDiagramOpen(true);
      document.body.classList.add('deh-diagram-open');
    }
    document.documentElement.classList.toggle('deh-boot-diagram', desired);
    if (desired) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('mode');
        url.searchParams.set('diagram', '1');
        window.history.replaceState(null, '', url);
      } catch { /* file:// */ }
    } else cleanDiagramUrl();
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
            sweepScheduleRef.current?.();
            cleanDiagramUrl();
          }
        }
      } catch (err) {
        console.warn('[living-diagram] engine failed to load, article unchanged', err);
        if (seq === diagramSeqRef.current) {
          diagramDesiredRef.current = false;
          setDiagramOpen(false);
          setDiagramPressed(false);
          collapseDiagramHost();
          cleanDiagramUrl();
        }
      } finally { diagramPendingRef.current -= 1; }
    };
    diagramQueueRef.current = diagramQueueRef.current.then(run, run);
    return diagramQueueRef.current;
  };
  const toggleDiagram = (forceOpen, chapter, land = false, invoker = null) =>
    setDiagramDesired(forceOpen ? true : !diagramDesiredRef.current, chapter, land, invoker);
  // Read = the grid: closes the diagram (queued, parity-safe);
  // a no-op when already closed with nothing in flight.
  const onRead = () => {
    if (diagramDesiredRef.current || diagramPendingRef.current > 0) {
      setDiagramDesired(false);
    }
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
      if (!open) {
        collapseDiagramHost();
        cleanDiagramUrl();
        sweepScheduleRef.current?.();
      }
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

  const closeZoom = () => {
    setZoomOpen(false);
    zoomInvokerRef.current?.focus?.({ preventScroll: true });
  };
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
  // Esc layering: zoom modal topmost (closes zoom only); else the
  // diagram closes. A built engine's capture handler closes it
  // first and stopPropagation keeps this bubble handler from
  // double-acting; this path covers pre-engine/pending opens and
  // syncs React state (Read pressed, reopen parity) either way.
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      if (zoomOpen) { closeZoom(); return; }
      if (diagramDesiredRef.current) setDiagramDesired(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomOpen, chapters.length]);

  // Read stages are visible by default (final state first). Only a
  // below-fold stage is pre-hidden, and only with JS + IO + motion, so a
  // failed observer can never leave a stage at opacity 0.
  useEffect(() => {
    if (!enhanced || reducedMotion || !sectionRef.current) return undefined;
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
  }, [enhanced, reducedMotion]);

  // Dot nav activates immediately and scrolls the CHAPTER into
  // place in the read grid; sweep locked until arrival. No mode
  // is written — the URL carries chapter + hash only (diagram
  // state untouched, so an open diagram follows the chapter).
  // instant: deeplink landing (CSS smooth-scroll would drift through
  // sweep territory and layout shifts move the target mid-flight).
  const jumpTo = (index, { instant = false, writeUrl = true } = {}) => {
    const node = chapterRefs.current[index];
    if (!node || typeof window === 'undefined') return null;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const headerH = window.innerWidth >= 1024 ? 66 : 56;
    const chapterTop = node.getBoundingClientRect().top + window.scrollY;
    const targetY = Math.max(0, Math.round(chapterTop - headerH - 12));
    setActiveBoth(index, { explicit: true });
    if (writeUrl) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('mode');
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
  // the chapter sits in place (layout/fonts/hero can move it for
  // ~1s after mount). Each attempt re-locks sweep to the deeplink
  // chapter; a reader gesture cancels the retries. Legacy
  // ?mode=story links land here too — same grid, same chapter.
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
  }, [enhanced]);

  // Same-page chapter-link navigation: hash changes after mount
  // must land + activate too (init-only deeplink left readers on
  // ch1). A legacy ?mode=story riding along is dropped, not obeyed.
  useEffect(() => {
    if (!enhanced) return undefined;
    const onHash = () => {
      const m = window.location.hash.match(/#(?:chapter-|ds-[^#]*-ch-)(\d+)/);
      if (!m) return;
      const idx = Math.min(chapters.length - 1, Math.max(0, Number(m[1]) - 1));
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has('mode')) {
          url.searchParams.delete('mode');
          window.history.replaceState(null, '', url);
        }
      } catch { /* file:// */ }
      if (new URLSearchParams(window.location.search).get('diagram') === '1') {
        setActiveBoth(idx, { silent: true });
        toggleDiagram(true, idx + 1, true);
        return;
      }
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
  }, [enhanced, chapters.length]);

  if (!valid) return null;

  // Kicker label is Interactive chapters whatever the story data
  // calls it (legacy story prefixes).
  const kicker = story.kicker
    ? String(story.kicker).replace(/^(?:Interactive|Mini) story(?=\s|·|:|$)/, 'Interactive chapters')
    : null;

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
      className={`deh-scrolly ds-read${reducedMotion ? ' ds-reduced' : ''}`}
      data-scrolly-story={story.slug}
      aria-label={story.title ? String(story.title) : 'Interactive chapters'}
    >
      <header className="ds-head">
        {kicker ? <p className="ds-kicker">{kicker}</p> : null}
        {story.title ? <p className="ds-title">{String(story.title)}</p> : null}
        {story.standfirst ? <p className="ds-standfirst">{String(story.standfirst)}</p> : null}
        {enhanced ? (
          <div className="ds-mode" data-ds-mode-init="1" role="group" aria-label="Reading mode">
            {/* Exactly one pressed: Read when diagram closed,
                Diagram when open; tapping Read closes the diagram.
                data-ds-mode-init marks the React-owned bar so the
                pre-engine bootstrap tap handler never double-toggles. */}
            <button type="button" data-auto-mode="read" aria-pressed={!diagramPressed} className={!diagramPressed ? 'is-on' : ''} onClick={onRead}>▤ Read</button>
            {LIVING_DIAGRAM_ENABLED ? (
              <button type="button" data-living-diagram-toggle aria-pressed={diagramPressed} className={diagramPressed ? 'is-on' : ''} onClick={(e) => toggleDiagram(false, undefined, false, e.currentTarget)}>◈ Diagram</button>
            ) : null}
            <span className="ds-mode-hint">{diagramPressed ? 'Esc closes diagram · place kept' : 'Inline stages · nothing pinned'}</span>
          </div>
        ) : null}
      </header>
      {LIVING_DIAGRAM_ENABLED ? (
        <section ref={diagramHostRef} className={`living-diagram-host${diagramOpen ? ' is-open' : ''}`} data-living-diagram-host hidden={!diagramOpen} aria-label="Living diagram" />
      ) : null}

      <nav
        className="ds-dots"
        aria-label="Interactive chapters"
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
        <span className="ds-progress-track" aria-hidden="true">
          <span className="ds-progress-fill" />
        </span>
      </nav>

      {/* Always the read grid: chapter->stage pairs in reading order. */}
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
