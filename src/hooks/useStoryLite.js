// useStoryLite — Tier 1 reveal hook over src/motion/storyLite.js.
// Both call shapes in use across templates are supported:
//   const ref = useStoryLite([deps]);        // hook owns the ref
//   useStoryLite(ref, [deps]);               // caller owns the ref
// Attach the ref to a container and mark descendants
// data-story / data-story="rise|fade|pop|stagger|mount|off".
// The effect (layout, so arming lands before paint) delegates to
// initStoryLite: below-fold arm only, IO reveal, reduced-motion
// instant final, cleanup on unmount/deps change. Re-scans when
// deps change (async lists, filters); already-seen nodes are
// never re-hidden. Styles: src/story-lite.css, imported once in
// src/main.jsx — importing this hook ships only the JS with the
// template's lazy chunk (per-template budget, not core).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { initStoryLite } from '@/motion/storyLite';
import { motionOff } from '@/motion/haptics';

const useIsoLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function useStoryLite(refOrDeps, maybeDeps) {
  const ownRef = useRef(null);
  const isRef = refOrDeps != null
    && typeof refOrDeps === 'object'
    && !Array.isArray(refOrDeps)
    && 'current' in refOrDeps;
  const ref = isRef ? refOrDeps : ownRef;
  const deps = isRef ? (maybeDeps || []) : (refOrDeps || []);
  useIsoLayoutEffect(() => {
    if (!ref.current) return undefined;
    return initStoryLite(ref.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

/**
 * Count up to a real value (quiz/mock score %). Ends exactly on
 * `target`; reduced motion shows `target` immediately. Callers keep
 * the true value in aria-label and aria-hide the animated digits, so
 * assistive tech never hears an intermediate number.
 */
export function useCountUp(target, duration = 900, gateRef = null) {
  const safe = Number.isFinite(target) ? Math.round(target) : 0;
  const [shown, setShown] = useState(() => (motionOff() ? safe : 0));
  const fromRef = useRef(shown);
  // Optional gate: below-fold counts wait until their row is seen
  // (mount-time count-up finished long before the reader arrived).
  const [gateOpen, setGateOpen] = useState(() => !gateRef
    || typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (gateOpen) return undefined;
    if (!gateRef?.current) { setGateOpen(true); return undefined; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setGateOpen(true); io.disconnect(); }
    }, { threshold: 0, rootMargin: '0px 0px -10% 0px' });
    io.observe(gateRef.current);
    return () => io.disconnect();
  }, [gateOpen, gateRef]);
  useEffect(() => {
    if (!gateOpen) return undefined;
    if (motionOff() || duration <= 0) {
      fromRef.current = safe;
      setShown(safe);
      return undefined;
    }
    const from = fromRef.current;
    if (from === safe) return undefined;
    let raf = 0;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const value = Math.round(from + (safe - from) * eased);
      fromRef.current = value;
      setShown(value);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [safe, duration, gateOpen]);
  return shown;
}

export default useStoryLite;
