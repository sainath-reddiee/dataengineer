// src/components/scrolly/ScrollyStory.jsx — Phase 3 scrollytelling engine.
//
// Loaded ONLY on flagship routes, only when the story is about to enter the
// viewport (gate in ArticlePage.jsx). Until this chunk arrives the SSG
// static stacked story is on screen; this component renders the same
// chapters/stages and, when motion is welcome, upgrades to the sticky
// morphing panel (.ds-anim). Reduced motion, no IntersectionObserver, or a
// malformed story all leave the static stacked version — reading is never
// gated, scroll is never jacked/snapped/locked, text stays selectable.
//
// Stage vocabulary is closed: table | kpi | bars. All story fields render
// as React text (escaped by construction); arithmetic lives in the story's
// checks[] and is recomputed by scripts/verifyScrolly.mjs.
import React, { useEffect, useRef, useState } from 'react';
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
  const chapterRefs = useRef([]);
  const [enhanced, setEnhanced] = useState(false);
  const [active, setActive] = useState(0);
  const valid = isValidStory(story);
  const chapters = valid ? story.chapters : [];

  // Enhance only when motion is welcome; tear down live if the OS setting
  // flips to reduced-motion mid-session. Static stacked is the default.
  useEffect(() => {
    if (!valid || typeof window === 'undefined') return undefined;
    if (!('IntersectionObserver' in window)) return undefined;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) return undefined;
    // Mobile animated layout reorders stage/chapter (scrolly.css). If a
    // fast scroll or anchor jump lands the reader inside the story
    // before the gated engine arrives, applying that reorder in view
    // shifts the chapter by a full stage height (measured CLS ~0.27).
    // Defer enhancement until the story is fully out of the viewport;
    // a reader already inside it keeps the complete static story, and
    // scrolling away and back gets the animated one. Desktop geometry
    // is shared static/animated, so it enhances immediately as before.
    let frame = 0;
    let deferObserver = null;
    const enhance = () => setEnhanced(true);
    const section = sectionRef.current;
    const rect = section?.getBoundingClientRect();
    const inView = rect && rect.top < window.innerHeight && rect.bottom > 0;
    if (window.matchMedia('(max-width: 899px)').matches && inView && section) {
      deferObserver = new IntersectionObserver((entries) => {
        if (entries.some((entry) => !entry.isIntersecting)) {
          deferObserver.disconnect();
          deferObserver = null;
          enhance();
        }
      });
      deferObserver.observe(section);
    } else {
      frame = window.requestAnimationFrame(enhance);
    }
    const onMotionChange = (event) => {
      if (event.matches) setEnhanced(false);
    };
    motion.addEventListener?.('change', onMotionChange);
    return () => {
      window.cancelAnimationFrame(frame);
      deferObserver?.disconnect();
      motion.removeEventListener?.('change', onMotionChange);
    };
  }, [valid]);

  // Active chapter = the one crossing the viewport band. Native scroll is
  // untouched; scrolling up rewinds because the band works both ways.
  useEffect(() => {
    if (!enhanced) return undefined;
    const mobile = window.matchMedia('(max-width: 899px)').matches;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActive(Number(entry.target.getAttribute('data-ds-index')) || 0);
          }
        }
      },
      { rootMargin: mobile ? '-55% 0px -30% 0px' : '-42% 0px -42% 0px' }
    );
    chapterRefs.current.forEach((node) => node && observer.observe(node));
    return () => observer.disconnect();
  }, [enhanced, chapters.length]);

  // KPI count-up on activation. Pauses (finishes instantly) when the tab
  // hides or the story leaves the viewport; nothing loops.
  useEffect(() => {
    if (!enhanced || !sectionRef.current) return undefined;
    const stage = sectionRef.current.querySelector(
      `.ds-stage[data-ds-index="${active}"]`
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
  }, [enhanced, active]);

  if (!valid) return null;

  const jumpTo = (index) => {
    const node = chapterRefs.current[index];
    if (!node) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <section
      ref={sectionRef}
      className={`deh-scrolly${enhanced ? ' ds-anim' : ''}`}
      data-scrolly-story={story.slug}
      aria-label={story.title ? String(story.title) : 'Scrollytelling story'}
    >
      <header className="ds-head">
        {story.kicker ? <p className="ds-kicker">{String(story.kicker)}</p> : null}
        {story.title ? <p className="ds-title">{String(story.title)}</p> : null}
        {story.standfirst ? <p className="ds-standfirst">{String(story.standfirst)}</p> : null}
      </header>

      <nav className="ds-dots" aria-label="Story chapters">
        {chapters.map((chapter, i) => (
          <button
            key={chapter.id || i}
            type="button"
            className="ds-dot"
            aria-current={enhanced && active === i ? 'true' : undefined}
            aria-label={`Chapter ${i + 1}: ${chapter.heading}`}
            onClick={() => jumpTo(i)}
          >
            <i aria-hidden="true" />
          </button>
        ))}
        <span className="ds-progress-label" aria-live="off">
          {enhanced
            ? `Chapter ${active + 1} of ${chapters.length} — ${chapters[active]?.heading || ''}`
            : `${chapters.length} chapters`}
        </span>
      </nav>

      {/* DOM order stays chapter→stage (reading order for static, print
          and assistive tech). --ds-i lets the ≤899px animated layout
          reorder visually to stage→chapter per pair (scrolly.css), so
          the sticky sheet is already pinned when its chapter activates
          instead of fading in below the fold after it. */}
      <div className="ds-grid">
        {chapters.map((chapter, i) => (
          <React.Fragment key={chapter.id || i}>
            <div
              ref={(node) => { chapterRefs.current[i] = node; }}
              className={`ds-chapter${enhanced && active === i ? ' ds-active' : ''}`}
              id={`ds-${story.slug}-ch-${i + 1}`}
              data-ds-index={i}
              style={{ gridRow: i + 1, '--ds-i': i }}
            >
              <p className="ds-chapter-kicker">Chapter {i + 1} of {chapters.length}</p>
              <p className="ds-chapter-heading">{String(chapter.heading)}</p>
              {chapter.body.map((paragraph, j) => (
                <p key={j} className="ds-body">{String(paragraph)}</p>
              ))}
            </div>
            <figure
              className={`ds-stage${enhanced && active === i ? ' ds-active' : ''}${
                enhanced && i < active ? ' ds-was' : ''
              }${enhanced && i > active ? ' ds-next' : ''}`}
              data-ds-index={i}
              style={{ gridRow: i + 1, zIndex: 20 + i, '--ds-i': i }}
              aria-hidden={enhanced && active !== i ? 'true' : undefined}
            >
              <Stage stage={chapter.stage} />
            </figure>
          </React.Fragment>
        ))}
      </div>
    </section>
  );
}
