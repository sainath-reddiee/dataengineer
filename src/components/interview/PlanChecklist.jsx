// 7-day / 30-day plan tables. Progress is browser-local (same pattern as
// roadmaps); plans are navigation over existing track blocks + drills.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

function buildPlans(track) {
  const blocks = track.blocks || [];
  const blockLink = (b) => ({ label: b.title, href: `#block-${b.id}` });
  const seven = [
    { day: 'Day 1', focus: 'Say-first lines, first blocks', items: blocks.slice(0, 2).map(blockLink) },
    { day: 'Day 2', focus: 'Middle blocks, aloud', items: blocks.slice(2, 4).map(blockLink) },
    { day: 'Day 3', focus: 'Remaining blocks + traps', items: blocks.slice(4).map(blockLink) },
    { day: 'Day 4', focus: 'Timed drills, closed book', items: [{ label: 'Drill this track', href: `/interview-prep/drill?stack=${track.track}` }, { label: 'Question bank, this stack', href: `/interview-prep/questions?stack=${track.track}` }] },
    { day: 'Day 5', focus: 'Scenarios + wrong answers review', items: [{ label: 'System-design scenarios', href: '/interview-prep/system-design/' }, { label: 'Behavioural / STAR', href: '/interview-prep/behavioural/' }] },
    { day: 'Day 6', focus: 'Mock: 10 questions aloud, record, fix weakest block', items: [{ label: 'Drill mode', href: `/interview-prep/drill?stack=${track.track}` }] },
    { day: 'Day 7', focus: 'Light: say-first lines only + offer maths', items: [{ label: 'India hiring layer', href: '/interview-prep/india/' }] },
  ];
  const thirty = [
    { day: 'Week 1', focus: 'Core blocks untimed, one block per sitting', items: blocks.map(blockLink) },
    { day: 'Week 2', focus: 'Question-bank depth + cheat-sheet deep dives', items: [{ label: 'Question bank', href: `/interview-prep/questions?stack=${track.track}` }, { label: 'Interview cheat sheets', href: '/cheatsheets/category/interview/' }] },
    { day: 'Week 3', focus: 'Scenarios + STAR stories from your own projects', items: [{ label: 'System-design scenarios', href: '/interview-prep/system-design/' }, { label: 'Behavioural / STAR', href: '/interview-prep/behavioural/' }] },
    { day: 'Week 4', focus: 'Timed mocks, weak-block repair, negotiation prep', items: [{ label: 'Drill mode', href: `/interview-prep/drill?stack=${track.track}` }, { label: 'India hiring layer', href: '/interview-prep/india/' }] },
  ];
  return { seven, thirty };
}

function PlanTable({ title, rows, storageKey }) {
  const [done, setDone] = useState({});
  useEffect(() => {
    try { setDone(JSON.parse(localStorage.getItem(storageKey) || '{}')); } catch { setDone({}); }
  }, [storageKey]);
  const toggle = (key) => {
    setDone((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* private mode */ }
      return next;
    });
  };
  return (
    <div className="rounded-xl border border-paper-500 bg-paper-50 p-5">
      <h3 className="font-serif text-lg font-semibold text-ink">{title}</h3>
      <ul className="mt-3 space-y-3">
        {rows.map((row) => (
          <li key={row.day} className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={!!done[row.day]}
              onChange={() => toggle(row.day)}
              aria-label={`${title} ${row.day} done`}
              className="mt-1 h-4 w-4 shrink-0 accent-[#B4441F]"
            />
            <div className="text-[15px] leading-relaxed">
              <span className="font-semibold text-ink">{row.day} — {row.focus}.</span>{' '}
              {row.items.map((it, i) => (
                <span key={it.href + it.label}>
                  {i > 0 && ' · '}
                  {it.href.startsWith('#')
                    ? <a href={it.href} className="text-rust-600 underline">{it.label}</a>
                    : <Link to={it.href} className="text-rust-600 underline">{it.label}</Link>}
                </span>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function PlanChecklist({ track }) {
  const { seven, thirty } = buildPlans(track);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <PlanTable title="7-day plan — interview in a week (~90 min/day)" rows={seven} storageKey={`deh-plan7-${track.track}`} />
      <PlanTable title="30-day plan — building the base (~45–60 min/day)" rows={thirty} storageKey={`deh-plan30-${track.track}`} />
    </div>
  );
}
