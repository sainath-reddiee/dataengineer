// Browser-local interview progress for the AC3 ledger: manual unit ticks
// plus drill SRS (a unit rated knew/partly in drill counts as done).
// First render is always the neutral Start state (matching the SSG shell);
// stored progress hydrates in an effect so example progress is never shown
// as real and the shell never claims a Continue it cannot know about.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuizStore } from '@/hooks/useQuizStore';
import { SRS_NAMESPACE } from '@/hooks/useInterviewDrill';

export const INTERVIEW_PROGRESS_KEY = 'deh-interview-progress-v1';

function readTicks() {
  try {
    const raw = JSON.parse(localStorage.getItem(INTERVIEW_PROGRESS_KEY) || '{}');
    return raw && typeof raw.done === 'object' && raw.done ? raw.done : {};
  } catch {
    return {};
  }
}

export function useInterviewProgress() {
  const { getSRS, storeVersion } = useQuizStore();
  const [ticks, setTicks] = useState({});
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setTicks(readTicks());
    setHydrated(true);
  }, []);

  // SRS is only consulted after hydration, for the same neutral-first-paint
  // reason; storeVersion re-reads it when a drill rating lands.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const srs = useMemo(() => (hydrated ? getSRS(SRS_NAMESPACE) || {} : {}), [hydrated, getSRS, storeVersion]);

  const isTicked = useCallback((id) => !!ticks[id], [ticks]);
  const isDrilled = useCallback((id) => (srs[id]?.reps || 0) > 0, [srs]);
  const isDone = useCallback((id) => !!ticks[id] || (srs[id]?.reps || 0) > 0, [ticks, srs]);

  const toggle = useCallback((id) => {
    setTicks((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = Date.now();
      try {
        localStorage.setItem(INTERVIEW_PROGRESS_KEY, JSON.stringify({ done: next }));
      } catch { /* private mode */ }
      return next;
    });
  }, []);

  const lastTouched = useCallback((ids) => {
    let latest = 0;
    for (const id of ids) {
      if (ticks[id]) latest = Math.max(latest, ticks[id]);
      const reviewed = srs[id]?.lastReviewedAt ? Date.parse(srs[id].lastReviewedAt) : 0;
      if (reviewed) latest = Math.max(latest, reviewed);
    }
    return latest;
  }, [ticks, srs]);

  return { hydrated, isDone, isTicked, isDrilled, toggle, lastTouched };
}

/** Ordered progress items for a track: units, scenarios, or India sections. */
export function trackItems(track) {
  const blocks = (track.blocks || []).map((block) => ({
    id: block.id,
    title: block.title,
    intro: block.intro || '',
    items: block.units.map((u) => ({ id: u.id, title: u.concept || u.question, unit: u })),
  }));
  if (blocks.length) {
    // System design carries typed blocks beside its worked scenarios;
    // both count toward progress (bank denominator = units + scenarios).
    if ((track.scenarios || []).length) {
      blocks.push({
        id: 'scenarios', title: 'Worked scenarios', intro: '',
        items: track.scenarios.map((s) => ({ id: s.id, title: s.title, scenario: s })),
      });
    }
    return blocks;
  }
  if ((track.scenarios || []).length) {
    return [{
      id: 'scenarios',
      title: 'Worked scenarios',
      intro: '',
      items: track.scenarios.map((s) => ({ id: s.id, title: s.title, scenario: s })),
    }];
  }
  return [{
    id: 'sections',
    title: track.title,
    intro: '',
    items: (track.sections || []).map((s) => ({ id: s.id, title: s.title, section: s })),
  }];
}

export function trackProgress(track, isDone) {
  const groups = trackItems(track);
  const perGroup = groups.map((g) => ({
    ...g,
    done: g.items.filter((i) => isDone(i.id)).length,
    total: g.items.length,
  }));
  const total = perGroup.reduce((n, g) => n + g.total, 0);
  const done = perGroup.reduce((n, g) => n + g.done, 0);
  const flat = perGroup.flatMap((g) => g.items);
  const currentIndex = flat.findIndex((i) => !isDone(i.id));
  return {
    groups: perGroup,
    total,
    done,
    current: currentIndex === -1 ? null : { ...flat[currentIndex], index: currentIndex },
    ids: flat.map((i) => i.id),
  };
}
