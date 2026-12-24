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
      // Tuck under the smart sticky header: it slides away on scroll down
      // (rect.bottom -> 0) and returns on scroll up; follow its bottom edge
      // so the bar never floats with a gap or paints over the header.
      const header = document.querySelector('header');
      if (barRef.current && header) {
        barRef.current.style.top = `${Math.max(0, header.getBoundingClientRect().bottom)}px`;
      }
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
    update();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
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
          style={{ left: `${t * 100}%` }}
        />
      ))}
    </div>
  );
};

export default ReadingProgressBar;
