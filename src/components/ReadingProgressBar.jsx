// Drop-in replacement for src/components/ReadingProgressBar.jsx (Agent A).
// Same props ({ readTime }), same rAF scroll loop, same fixed 2px bar —
// pipeline variant: gradient run fill, checkpoint ticks 25/50/75/100%,
// pill reads "Run: N% · queued|running|checkpoint ✓ · M min left".
// NO haptics here, ever: scrolling/reading is not a tap outcome.
// Requires motion.css (.deh-runbar*). Tailwind classes removed from this
// component so the SSG shell can render identical markup without Tailwind.
import { useState, useEffect } from 'react';

const TICKS = [0.25, 0.5, 0.75, 1];

const ReadingProgressBar = ({ readTime }) => {
  const [progress, setProgress] = useState(0);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    let rafId = null;
    const updateProgress = () => {
      rafId = null;
      const doc = document.documentElement;
      const total = doc.scrollHeight - window.innerHeight;
      const ratio = total > 0 ? Math.min(1, Math.max(0, window.scrollY / total)) : 0;
      setProgress(ratio);
      setIsVisible(ratio > 0.02 && ratio < 0.995);
    };
    const onScroll = () => {
      if (rafId === null) rafId = window.requestAnimationFrame(updateProgress);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    updateProgress();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const totalMinutes = readTime ? parseInt(readTime, 10) || 0 : 0;
  const minutesLeft = Math.max(1, Math.ceil(totalMinutes * (1 - progress)));
  const pct = Math.round(progress * 100);
  const stage = pct >= 98 ? 'checkpoint ✓' : 'running';

  return (
    <>
      <div className="deh-runbar" aria-hidden="true">
        <div className="deh-runbar-fill" style={{ transform: `scaleX(${progress})` }} />
        {TICKS.map((t) => (
          <span key={t}
            className={`deh-runbar-tick${progress >= t - 0.005 ? ' is-passed' : ''}`}
            style={{ left: `${t * 100}%` }} />
        ))}
      </div>
      {totalMinutes > 0 && isVisible && (
        <div className="deh-runbar-pill" aria-live="off">
          Run: <b>{pct}%</b> · {stage}
          {pct < 98 ? ` · ${minutesLeft} min left` : ''}
        </div>
      )}
    </>
  );
};

export default ReadingProgressBar;
