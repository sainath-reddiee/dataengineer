// ScrollyStory.jsx — flagship scrollytelling. Static SSG stack is the
// complete no-JS/SEO/print story; enhanced Story mode is ONE sticky stage
// whose layers morph in place (no per-chapter slots, no gaps/frozen panel).
// Read mode (default) is a single reading column with inline stages.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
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
  const [mode, setMode] = useState('read');
  const [mapOpen, setMapOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [shareNote, setShareNote] = useState('');
  const [active, setActive] = useState(0);
  const [diagramOpen, setDiagramOpen] = useState(false);
  const diagramHostRef = useRef(null);
  const diagramModRef = useRef(null);
  const activeRef = useRef(0);
  const jumpLockRef = useRef(null);
  const deeplinkRef = useRef(null);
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
  const setActiveBoth = (index) => {
    if (activeRef.current === index) return;
    activeRef.current = index;
    setActive(index);
  };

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
    const deeplinkChapter = hashChapter ? Number(hashChapter[1])
      : (chapterParam != null && chapterParam !== '' ? Number(chapterParam) : null);
    const restoredStory = urlMode === 'story'
      || (urlMode !== 'read' && (deeplinkChapter != null || modePref === 'story'));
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
    if (deeplinkChapter != null && Number.isFinite(deeplinkChapter) && urlMode !== 'read') {
      const idx = Math.min(chapters.length - 1, Math.max(0, Math.floor(deeplinkChapter) - 1));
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
        line = stageWrapRef.current.getBoundingClientRect().bottom + 140;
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


  const setModePersist = (next) => {
    // Anchor the toggle: mode layout shift must not move it out of
    // view (Read jump left toggle off-screen, looked broken).
    const bar = sectionRef.current?.querySelector('.ds-mode');
    modeAnchorRef.current = bar ? bar.getBoundingClientRect().top : null;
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
    const bar = sectionRef.current?.querySelector('.ds-mode');
    if (bar) {
      const delta = bar.getBoundingClientRect().top - modeAnchorRef.current;
      if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
    }
    modeAnchorRef.current = null;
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
      // A hung clipboard promise (permission prompt) must not leave
      // the previous toast up with no share feedback.
      await Promise.race([
        navigator.clipboard.writeText(url),
        new Promise((_, reject) => { window.setTimeout(reject, 900); }),
      ]);
      note('Chapter link copied');
    } catch {
      note(url);
    }
  };
  const copyStage = async () => {
    const stage = stageWrapRef.current?.querySelector(`.ds-stage-layer[data-ds-index="${activeRef.current}"]`);
    try {
      await navigator.clipboard.writeText(stage?.innerText || '');
      note('Stage copied');
    } catch { note('Copy unavailable'); }
  };

  // Living Diagram: orthogonal opt-in beside Read/Story and in
  // tools; engine lazy-imported only on toggle/&diagram=1. Esc
  // closes the diagram first (engine capture handler), then Story.
  const toggleDiagram = async (forceOpen, chapter, land = false) => {
    window.__dehDiagramWanted = false;
    try {
      diagramModRef.current = diagramModRef.current
        || await import('@/motion/livingDiagram');
      const host = diagramHostRef.current;
      if (!host) return;
      const open = forceOpen
        ? diagramModRef.current.openLivingDiagram(host, { surface: 'registry', chapter, land })
        : diagramModRef.current.toggleLivingDiagram(host, { surface: 'registry', chapter });
      setDiagramOpen(open);
    } catch (err) {
      console.warn('[living-diagram] engine failed to load, article unchanged', err);
      setDiagramOpen(false);
    }
  };
  useEffect(() => {
    const onDiagram = (e) => setDiagramOpen(!!e.detail?.open);
    document.addEventListener('deh-living-diagram', onDiagram);
    return () => {
      document.removeEventListener('deh-living-diagram', onDiagram);
      diagramModRef.current?.destroyLivingDiagram();
    };
  }, []);
  useEffect(() => {
    if (!enhanced || !LIVING_DIAGRAM_ENABLED) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('diagram') === '1' || window.__dehDiagramWanted) {
      const chapter = Number(params.get('chapter'))
        || Number((window.location.hash.match(/#chapter-(\d+)/) || [])[1]) || undefined;
      toggleDiagram(true, chapter, params.get('diagram') === '1');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enhanced]);

  // Esc exits Story (place preserved); overlays close first.
  useEffect(() => {
    if (!storyActive) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      if (zoomOpen) setZoomOpen(false);
      else if (mapOpen) setMapOpen(false);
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
    }, { threshold: 0.08 });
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
  const jumpTo = (index, { instant = false } = {}) => {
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
    setActiveBoth(index);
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
      const targetY = jumpTo(idx, { instant: true });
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
        toggleDiagram(true, idx + 1, true);
        return;
      }
      if (mode !== 'story') { setMode('story'); setPanelOpen(true); }
      deeplinkRef.current = idx;
      jumpTo(idx, { instant: true });
      [150, 500, 1100].forEach((d) => window.setTimeout(() => jumpTo(idx, { instant: true }), d));
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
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
              <button type="button" data-living-diagram-toggle aria-pressed={diagramOpen} className={diagramOpen ? 'is-on' : ''} onClick={() => toggleDiagram(false)}>◈ Diagram</button>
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
            <button type="button" className="ds-toggle" onClick={() => setMapOpen(true)}>☰ Chapters</button>
            <button type="button" className="ds-toggle" onClick={() => { setReplayKey((k) => k + 1); jumpTo(0); }}>↻ Replay</button>
            <button type="button" className="ds-toggle" onClick={() => setZoomOpen(true)}>⤢ Zoom</button>
            <button type="button" className="ds-toggle" onClick={copyStage}>Copy</button>
            {LIVING_DIAGRAM_ENABLED ? (
              <button type="button" className="ds-toggle" data-living-diagram-toggle aria-pressed={diagramOpen} onClick={() => toggleDiagram(false)}>◈ Diagram</button>
            ) : null}
            <button
              type="button"
              className="ds-toggle"
              aria-expanded={panelOpen}
              aria-label={panelOpen ? 'Hide story visual' : 'Show story visual'}
              onClick={() => {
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
                className="ds-stage"
                data-ds-index={i}
                style={{ gridRow: i + 1, zIndex: 20 + i, '--ds-i': i }}
              >
                <Stage stage={chapter.stage} />
              </figure>
            </React.Fragment>
          ))}
        </div>
      )}
      {shareNote ? <p className="ds-share-note" role="status">{shareNote}</p> : null}
      {mapOpen ? (
        <div className="ds-overlay" role="dialog" aria-modal="true" aria-label="Chapter map" onClick={() => setMapOpen(false)}>
          <div className="ds-overlay-card" onClick={(e) => e.stopPropagation()}>
            <p className="ds-overlay-title">Chapters</p>
            {chapters.map((chapter, i) => (
              <button key={chapter.id || i} type="button" className="ds-map-row" onClick={() => { setMapOpen(false); jumpTo(i); }}>
                <span>{i + 1}</span><span>{chapter.heading}</span>
                <span>{i === active ? '● reading' : i < active ? '✓ read' : ''}</span>
              </button>
            ))}
            <button type="button" className="ds-toggle" onClick={() => setMapOpen(false)}>Close (Esc)</button>
          </div>
        </div>
      ) : null}
      {zoomOpen && chapters[active] ? (
        <div className="ds-overlay" role="dialog" aria-modal="true" aria-label="Stage zoom" onClick={() => setZoomOpen(false)}>
          <div className="ds-overlay-card ds-zoom-card" onClick={(e) => e.stopPropagation()}>
            <p className="ds-overlay-title">{chapters[active].heading}</p>
            <figure className="ds-stage ds-active"><Stage stage={chapters[active].stage} /></figure>
            <button type="button" className="ds-toggle" onClick={() => setZoomOpen(false)}>Close (Esc)</button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
