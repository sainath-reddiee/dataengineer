// src/components/scrolly/ScrollyStory.jsx — Phase 3 scrollytelling engine.
//
// Loaded ONLY on flagship routes, only when the story is about to enter the
// viewport (gate in ArticlePage.jsx). Until this chunk arrives the SSG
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

function shortHeading(heading) {
  const words = String(heading || '')
    .replace(/^(the|a|an)\s+/i, '')
    .split(/\s+/)
    .map((word) => word.replace(/[,;:]+$/, ''))
    .filter(Boolean);
  let short = '';
  for (const word of words) {
    const next = short ? `${short} ${word}` : word;
    if (next.length > 12) break;
    short = next;
  }
  if (!short && words.length) short = `${words[0].slice(0, 14)}…`;
  short = short.replace(/\s+(the|a|an|and|or|to|of)$/i, '');
  return short ? short.charAt(0).toUpperCase() + short.slice(1) : '';
}

export default function ScrollyStory({ story }) {
  const sectionRef = useRef(null);
  const dotsRef = useRef(null);
  const chapterRefs = useRef([]);
  const stageRefs = useRef([]);
  const [enhanced, setEnhanced] = useState(false);
  const [active, setActive] = useState(0);
  const valid = isValidStory(story);
  const chapters = valid ? story.chapters : [];

  useEffect(() => {
    if (!valid || typeof window === 'undefined') return undefined;
    if (!('IntersectionObserver' in window)) return undefined;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) return undefined;
    const frame = window.requestAnimationFrame(() => setEnhanced(true));
    const onMotionChange = (event) => {
      if (event.matches) setEnhanced(false);
    };
    motion.addEventListener?.('change', onMotionChange);
    return () => {
      window.cancelAnimationFrame(frame);
      motion.removeEventListener?.('change', onMotionChange);
    };
  }, [valid]);

  useLayoutEffect(() => {
    if (!enhanced) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      let next = 0;
      if (window.matchMedia('(max-width: 899px)').matches) {
        const pinLine = dotsRef.current
          ? dotsRef.current.getBoundingClientRect().bottom
          : 0;
        stageRefs.current.forEach((node, i) => {
          if (node && node.getBoundingClientRect().top <= pinLine + 2) next = i;
        });
      } else {
        const target = window.innerHeight / 2;
        let best = Infinity;
        chapterRefs.current.forEach((node, i) => {
          if (!node) return;
          const rect = node.getBoundingClientRect();
          const distance = Math.abs(rect.top + rect.height / 2 - target);
          if (distance < best) {
            best = distance;
            next = i;
          }
        });
      }
      setActive((previous) => (previous === next ? previous : next));
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [enhanced, chapters.length]);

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
    const mobile = window.matchMedia('(max-width: 899px)').matches;
    const node = mobile ? stageRefs.current[index] : chapterRefs.current[index];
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

      <nav ref={dotsRef} className="ds-dots" aria-label="Story chapters">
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
        <span className="ds-progress-label" aria-live="off" aria-hidden="true">
          {enhanced ? (
            <>
              <span className="ds-progress-full">
                {`Chapter ${active + 1} of ${chapters.length} — ${chapters[active]?.heading || ''}`}
              </span>
              <span className="ds-progress-short">
                <span className="ds-progress-count">
                  {`Chapter ${active + 1}/${chapters.length}`}
                </span>
                <span className="ds-progress-title">
                  {shortHeading(chapters[active]?.heading)}
                </span>
              </span>
            </>
          ) : (
            `${chapters.length} chapters`
          )}
        </span>
      </nav>

      {/* DOM order stays chapter→stage (reading order for print and
          assistive tech). --ds-i lets the shared ≤899px layout — static
          and animated alike (scrolly.css) — order visually stage→chapter
          per pair, so the sheet is already pinned when its chapter
          activates and enhancement reorders nothing. */}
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
              ref={(node) => { stageRefs.current[i] = node; }}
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
