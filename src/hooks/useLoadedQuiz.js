// src/hooks/useLoadedQuiz.js
// React state around the lazy per-track bank loader (loadTrack.js).
// Unknown slug is known synchronously from the manifest, so pages can
// redirect immediately without waiting on a chunk; a known slug goes
// idle -> loading -> ready/error, with ensure() for start-on-click flows
// (mock exam) and retry() after a failed chunk fetch.
import { useCallback, useEffect, useRef, useState } from 'react';
import { isKnownQuiz } from '@/data/practice';
import { loadQuiz } from '@/data/practice/loadTrack';

export function useLoadedQuiz(slug, { auto = true } = {}) {
  const known = isKnownQuiz(slug);
  const [quiz, setQuiz] = useState(null);
  const [status, setStatus] = useState(known ? 'idle' : 'unknown');
  const mountedRef = useRef(true);
  const slugRef = useRef(slug);
  slugRef.current = slug;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const ensure = useCallback(() => {
    if (!isKnownQuiz(slug)) return Promise.resolve(null);
    setStatus((s) => (s === 'ready' ? s : 'loading'));
    return loadQuiz(slug).then(
      (loaded) => {
        if (mountedRef.current && slugRef.current === slug) {
          setQuiz(loaded);
          setStatus('ready');
        }
        return loaded;
      },
      (err) => {
        if (mountedRef.current && slugRef.current === slug) setStatus('error');
        throw err;
      },
    );
  }, [slug]);

  // Reset + (optionally) auto-load when the track changes.
  useEffect(() => {
    setQuiz(null);
    setStatus(isKnownQuiz(slug) ? 'idle' : 'unknown');
    if (auto && isKnownQuiz(slug)) ensure().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, auto]);

  return { quiz, status, known, ensure, retry: ensure };
}
