// Apply a tool deep link (?ex= / ?in=) to a page's state, once per
// distinct param value. See src/lib/tools/deepLink.js for the scheme.
//
// Usage — one line per tool page, keys are the page's state keys:
//   useToolExample('sql-formatter', { input: setInput, indent: setIndent });
//   useToolExample('dbt-snapshot-scd2-generator', {
//     form: (patch) => setForm((s) => ({ ...s, ...patch })),
//   });
//
// Object-valued state should pass a merge setter as above; scalar
// setters receive the sanitised value directly. Unknown example ids,
// malformed ?in= payloads and undeclared keys are ignored silently —
// the tool keeps its defaults and never crashes on a crafted link.
import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { parseDeepLink, sanitizeToolState } from '@/lib/tools/deepLink';
import { exampleForTool, examplesForTool } from '@/data/toolArticleLinks';

export default function useToolExample(slug, setters) {
  const [searchParams] = useSearchParams();
  const appliedRef = useRef(null);
  // Setters object identity changes every render; keep the latest in a
  // ref so the effect below only re-runs when the URL actually changes.
  const settersRef = useRef(setters);
  settersRef.current = setters;

  const ex = searchParams.get('ex');
  const input = searchParams.get('in');

  useEffect(() => {
    const signature = `${ex || ''}|${input || ''}`;
    if (!ex && !input) return;
    if (appliedRef.current === signature) return;
    appliedRef.current = signature;

    const { exampleId, input: decoded } = parseDeepLink(searchParams);
    const example = exampleId ? exampleForTool(slug, exampleId) : null;
    const candidate = decoded || example?.state;
    if (!candidate) return; // unknown example / malformed payload: defaults stand

    const map = settersRef.current || {};
    // Type template: the matched example, else the first curated one.
    const template = example?.state || examplesForTool(slug)[0]?.state || {};
    const clean = sanitizeToolState(candidate, Object.keys(map), template);
    for (const [key, value] of Object.entries(clean)) {
      try {
        map[key](value);
      } catch {
        // A setter rejecting a value must not break the page.
      }
    }
    // searchParams identity changes on unrelated param writes (several
    // calculators sync state back to the URL); ex/input gate re-runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, ex, input]);
}
