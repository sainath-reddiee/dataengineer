// Newspaper-style dateline under the masthead: today's date, when the last
// article went out, and a section index that jumps down the front page.
// The height is reserved up front so late data never shifts the layout.
import { useEffect, useState } from 'react';

const SECTIONS = [
  ['Latest', '#latest'],
  ['Start here', '#start-here'],
  ['Topics', '#topics'],
  ['Archive', '#archive'],
  ['Weekly letter', '#letter'],
];

function formatLong(date) {
  return date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function sinceLabel(iso) {
  if (!iso) return '';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

const Dateline = ({ latestDate, articleCount }) => {
  const [today, setToday] = useState('');
  useEffect(() => { setToday(formatLong(new Date())); }, []);

  return (
    <div className="-mt-6 border-y border-ink/20 py-2 sm:-mt-10" style={{ minHeight: '2.5rem' }}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 font-mono text-[11px] uppercase tracking-wider text-ink-faint">
        <span>
          <span className="text-ink">{today || ' '}</span>
          {latestDate && <span className="hidden sm:inline"> · Last article {sinceLabel(latestDate)}</span>}
          {articleCount > 0 && <span className="hidden md:inline"> · {articleCount}+ articles in the archive</span>}
        </span>
        <nav aria-label="Front page sections" className="hidden sm:block">
          <ul className="flex flex-wrap gap-x-4">
            {SECTIONS.map(([label, href]) => (
              <li key={href}>
                <a href={href} className="py-1 hover:text-rust-600 hover:underline">{label}</a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
};

export default Dateline;
