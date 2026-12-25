// src/components/scrolly/ScrollyStory.jsx — Phase 3 scrollytelling engine.
//
// Loaded ONLY on flagship routes, only when the story is about to enter the
// viewport (gate in ArticlePage.jsx). Until this chunk arrives the SSG
// static stack is the complete story (no-JS / SEO / print / reduced
// motion), and this component's first render reproduces that same static
// stack, so mounting shifts nothing.
//
// Enhanced mode (JS + motion welcome) is ONE sticky stage container whose
// layers crossfade/morph in place — there are no per-chapter in-flow stage
// slots, so there are no transparent gaps to scroll through and the panel
// cannot freeze on chapter 1 while the text moves on (the device-verified
// defect of the per-row sticky design: on mobile a stage only activated
// once its own slot reached the pin line, a full chapter late, and dot
// taps scrollIntoView'd an already-stuck sticky element, which went
// nowhere). The active chapter is derived from chapter positions (IO
// trigger + rAF scroll sweep, early activation line), and dot nav scrolls
// the chapter itself under the pinned stack and activates it immediately.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import './scrolly.css';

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
  // Reading-first (owner, 25 Dec): the visual panel never blocks prose.
  // Mobile starts as a slim peek bar (dots + chapter + Show visual);
  // desktop side panel starts open. The reader's choice is remembered.
  const [panelOpen, setPanelOpen] = useState(true);
  // B+C: Read default inline; Story opt-in sticky morph.
  const [mode, setMode] = useState('read');
  const [mapOpen, setMapOpen] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [shareNote, setShareNote] = useState('');
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const jumpLockRef = useRef(null);
  const valid = isValidStory(story);
  const chapters = valid ? story.chapters : [];
  const storyActive = enhanced && mode === 'story';

  const setActiveBoth = (index) => {
    if (activeRef.current === index) return;
    activeRef.current = index;
    setActive(index);
  };

  // Enhance before paint (layout effect) so the static stack never flashes
  // in view; the gate loads this chunk ~1200px before the viewport, so the
  // geometry change to the single-stage layout happens offscreen (CLS 0).
  // Reduced motion enhances too — one sticky panel, instant swaps, no
  // transitions/count-up/smooth scroll (CSS + ds-reduced) — mirroring the
  // regular-article companion. Only no-IntersectionObserver stays static.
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
    if (urlMode === 'story' || (urlMode !== 'read' && modePref === 'story')) setMode('story');
    const hashMatch = window.location.hash.match(/#(?:chapter-|ds-[^#]*-ch-)(\d+)/);
    if (hashMatch) {
      const idx = Math.min(chapters.length - 1, Math.max(0, Number(hashMatch[1]) - 1));
      activeRef.current = idx;
      setActive(idx);
      if (urlMode === 'story') {
        window.setTimeout(() => chapterRefs.current[idx]?.scrollIntoView({ block: 'start' }), 350);
      }
    }
    setEnhanced(true);
    const onMotionChange = (event) => {
      setReducedMotion(event.matches);
    };
    motion.addEventListener?.('change', onMotionChange);
    return () => motion.removeEventListener?.('change', onMotionChange);
  }, [valid]);

  // Header-hide sync + live dots-bar height.
  // The site header is sticky and slides away on scroll down / back on
  // scroll up. If the pinned dots+sheet kept a fixed header-sized top
  // offset, a sliced band of prose would show in the gap the header
  // vacated. Track the header's hidden state (class mutation + scroll
  // sweep) and publish --ds-top (0 when hidden, header height when shown);
  // CSS transitions the sticky tops over the same 180ms as the header, so
  // the opaque pinned stack rides up/down with it and masks prose cleanly.
  // --ds-dots-live is the measured dots-bar height: the mobile sheet is
  // sized as 42svh minus it, so dots+sheet always total ~42svh however
  // the full chapter title wraps.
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

  // Active chapter from chapter positions. An IntersectionObserver on the
  // chapters plus an rAF-throttled scroll/resize sweep both run the same
  // computation, so activation cannot be missed by a fast flick, a jump,
  // or an IO quirk. Early activation: a chapter becomes active when its
  // top crosses a line well before its text is centred — on mobile 140px
  // below the pinned sheet (heading visible in the prose area), on
  // desktop at 52% of the viewport — never a chapter late.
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

  // KPI count-up on the active layer only (never under reduced motion:
  // the final value is already the rendered text).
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
    setMode(next);
    if (next === 'story') setPanelOpen(true);
    try { window.localStorage.setItem('deh-story-mode', next); } catch { /* private mode */ }
  };
  const exitStory = () => {
    const idx = activeRef.current;
    setModePersist('read');
    setMapOpen(false);
    setZoomOpen(false);
    window.requestAnimationFrame(() => {
      chapterRefs.current[idx]?.scrollIntoView({ block: 'start' });
    });
  };
  const shareChapter = async () => {
    const url = `${window.location.origin}${window.location.pathname}?mode=story#chapter-${activeRef.current + 1}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareNote('Link copied');
    } catch {
      setShareNote(url);
    }
    window.setTimeout(() => setShareNote(''), 2600);
  };
  const copyStage = async () => {
    const stage = stageWrapRef.current?.querySelector(`.ds-stage-layer[data-ds-index="${activeRef.current}"]`);
    try {
      await navigator.clipboard.writeText(stage?.innerText || '');
      setShareNote('Stage copied');
    } catch { setShareNote('Copy unavailable'); }
    window.setTimeout(() => setShareNote(''), 2600);
  };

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

  // Read mode inline stages animate once on enter (B system).
  useEffect(() => {
    if (!enhanced || mode !== 'read' || !sectionRef.current) return undefined;
    const stages = [...sectionRef.current.querySelectorAll('.ds-grid .ds-stage')];
    if (!('IntersectionObserver' in window) || reducedMotion) {
      stages.forEach((el) => el.classList.add('is-inview'));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-inview');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.18 });
    stages.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [enhanced, mode, reducedMotion]);

  if (!valid) return null;

  // Dot nav: activate immediately, then scroll the CHAPTER (never a sticky
  // stage — scrollIntoView on a stuck element is a no-op, the old bug) to
  // just under the pinned stack. The sweep is locked to the target chapter
  // until arrival so the panel morphs straight there instead of flickering
  // through intermediates; wheel/touch cancels the lock.
  const jumpTo = (index) => {
    const node = chapterRefs.current[index];
    if (!node || typeof window === 'undefined') return;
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
    window.scrollTo({ top: targetY, behavior: reduced ? 'auto' : 'smooth' });
  };

  const renderChapter = (chapter, i, extraStyle) => (
    <div
      key={chapter.id || i}
      ref={(node) => { chapterRefs.current[i] = node; }}
      className={`ds-chapter${active === i ? ' ds-active' : ''}`}
      id={`ds-${story.slug}-ch-${i + 1}`}
      data-ds-index={i}
      style={{ '--ds-i': i, ...extraStyle }}
    >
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
            <span className="ds-mode-hint">{mode === 'story' ? 'Esc exits · place kept' : 'Inline stages · nothing pinned'}</span>
          </div>
        ) : null}
      </header>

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
        {/* Full chapter title, wrapping — never truncated to a short form. */}
        <span className="ds-progress-label" aria-live="off">
          <span className="ds-progress-count">
            {`Chapter ${active + 1} of ${chapters.length}`}
          </span>
          <span className="ds-progress-title">
            {chapters[active]?.heading || ''}
          </span>
        </span>
        {storyActive ? (
          <span className="ds-tools">
            <button type="button" className="ds-toggle" onClick={() => jumpTo(Math.max(0, active - 1))} aria-label="Previous chapter">← Prev</button>
            <button type="button" className="ds-toggle" onClick={() => jumpTo(Math.min(chapters.length - 1, active + 1))} aria-label="Next chapter">Next →</button>
            <button type="button" className="ds-toggle" onClick={() => setMapOpen(true)}>☰ Chapters</button>
            <button type="button" className="ds-toggle" onClick={() => { setReplayKey((k) => k + 1); jumpTo(0); }}>↻ Replay</button>
            <button type="button" className="ds-toggle" onClick={() => setZoomOpen(true)}>⤢ Zoom</button>
            <button type="button" className="ds-toggle" onClick={copyStage}>Copy</button>
            <button type="button" className="ds-toggle" onClick={() => setReplayKey((k) => k + 1)}>▶ Run</button>
            <button type="button" className="ds-toggle" onClick={shareChapter}>⧉ Share chapter</button>
            <button type="button" className="ds-toggle" onClick={exitStory}>✕ Exit story</button>
          </span>
        ) : null}
        {storyActive ? (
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
            {panelOpen ? 'Hide visual' : 'Show visual'}
          </button>
        ) : null}
        <span className="ds-progress-track" aria-hidden="true">
          <span className="ds-progress-fill" />
        </span>
      </nav>

      {storyActive ? (
        /* Single sticky stage container: every stage is a layer stacked
           inside it, only the active layer visible. Chapters are the only
           in-flow pacing column, so killing the old per-chapter stage
           slots kills the transparent gaps with them. DOM order stays
           chapters-then-stage; CSS places the stage beside (desktop) or
           above (mobile) the chapters. */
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
        /* Static stack, identical geometry to the SSG markup: chapter→stage
           pairs in DOM order (reading order for print and assistive tech),
           --ds-i lets the shared ≤899px layout order visually
           stage→chapter per pair. This is the reduced-motion / no-JS /
           pre-enhancement experience and it is complete on its own. */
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
