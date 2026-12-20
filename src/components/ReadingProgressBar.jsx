// src/components/ReadingProgressBar.jsx - Lightweight CSS-driven progress bar (no framer-motion)
import { useState, useEffect } from 'react';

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
      setIsVisible(ratio > 0.02 && ratio < 0.98);
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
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

  return (
    <>
      <div
        className="fixed left-0 right-0 top-0 z-[9998] h-0.5 bg-paper-400"
        aria-hidden="true"
      >
        <div
          className="h-full origin-left bg-rust-600 transition-transform duration-75 ease-out"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>

      {totalMinutes > 0 && isVisible && (
        <div
          className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-[9997] rounded-full border border-paper-500 bg-paper-50/95 px-3 py-1.5 font-mono text-[11px] text-ink-muted shadow-[0_6px_20px_rgba(80,55,20,0.16)]"
          aria-live="off"
        >
          {progress >= 0.95 ? 'Done reading' : `${minutesLeft} min left`}
        </div>
      )}
    </>
  );
};

export default ReadingProgressBar;
