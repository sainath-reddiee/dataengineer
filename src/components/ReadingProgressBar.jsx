// Reading run-bar (layer D): fixed directly under the sticky header
// (z below header, see motion.css .deh-runbar), gradient fill + checkpoint
// nodes at 25/50/75/100%, driven by progress through the ARTICLE element
// (.article-content, else <article>) — not the whole document — and visible
// only while the article is on screen. No Run pill.
// readTime prop kept for caller compatibility; no longer rendered.
// NO haptics here, ever: scrolling/reading is not a tap outcome.
import { useState, useEffect, useRef } from 'react';

const TICKS = [0.25, 0.5, 0.75, 1];

const ReadingProgressBar = () => {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const barRef = useRef(null);
  const articleRef = useRef(null);

  useEffect(() => {
    let rafId = null;
    // Derive top from the header's single published visibility state
    // (<html data-header-hidden> + --deh-header-h, see Header.jsx) —
    // never sample the header rect on scroll: that read one flip
    // behind and jumped the bar 57px the wrong way on every reversal
    // (shaking fix, 25 Dec 2026). Header publishes synchronously on
    // flip and re-publishes after its 180ms slide settles; the CSS
    // top transition (motion.css) glides the bar in step. +1px keeps
    // the bar below the header's bottom border, as the old rect
    // sampling did (57/67px visible, 0 hidden).
    const syncTop = () => {
      if (!barRef.current) return;
      const root = document.documentElement;
      const hidden = root.dataset.headerHidden === 'true';
      const published = parseFloat(
        root.style.getPropertyValue('--deh-header-h'),
      );
      const height = Number.isFinite(published) && published > 0
        ? published
        : (window.innerWidth >= 1024 ? 66 : 56);
      barRef.current.style.top = hidden ? '0px' : `${height + 1}px`;
    };
    const update = () => {
      rafId = null;
      if (!articleRef.current || !articleRef.current.isConnected) {
        articleRef.current = document.querySelector('.article-content')
          || document.querySelector('article');
      }
      const article = articleRef.current;
      if (!article) {
        setVisible(false);
        return;
      }
      syncTop();
      const rect = article.getBoundingClientRect();
      const mid = window.innerHeight / 2;
      // 0 = article top at mid-viewport, 1 = article end at mid-viewport.
      const total = rect.height;
      const ratio = total > 0
        ? Math.min(1, Math.max(0, (mid - rect.top) / total))
        : 0;
      setProgress(ratio);
      setVisible(rect.bottom > 0 && rect.top < window.innerHeight && ratio > 0);
    };
    const onScroll = () => {
      if (rafId === null) rafId = window.requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    document.addEventListener('deh-header-visibility', syncTop);
    update();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      document.removeEventListener('deh-header-visibility', syncTop);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={barRef}
      className={`deh-runbar${visible ? ' is-visible' : ''}`}
      aria-hidden="true"
    >
      <div className="deh-runbar-fill" style={{ transform: `scaleX(${progress})` }} />
      {TICKS.map((t) => (
        <span
          key={t}
          className={`deh-runbar-tick${progress >= t - 0.005 ? ' is-passed' : ''}`}
          style={{ left: `min(${t * 100}%, calc(100% - 6px))` }}
        />
      ))}
    </div>
  );
};

export default ReadingProgressBar;
