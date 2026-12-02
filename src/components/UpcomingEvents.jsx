import { useMemo, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import activeSponsors from '@/data/activeSponsors.json';
import { buildTrackedDestination, getLiveSponsors } from '@/lib/sponsorCampaign';
import { recordSponsorClick } from '@/utils/sponsorTracking';
import useSponsorImpression from '@/hooks/useSponsorImpression';

// An event stays listed for a few hours after it starts, then drops off.
const LINGER_MS = 3 * 60 * 60 * 1000;

function getUpcoming(now = Date.now()) {
  return getLiveSponsors(activeSponsors, now)
    .filter((s) => s.event?.startsAt && Date.parse(s.event.startsAt) + LINGER_MS > now)
    .sort((a, b) => Date.parse(a.event.startsAt) - Date.parse(b.event.startsAt));
}

function localTime(startsAt) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
    }).format(new Date(startsAt));
  } catch {
    return '';
  }
}

function EventRow({ sponsor }) {
  const ref = useRef(null);
  const href = buildTrackedDestination(sponsor, 'home-events');
  const start = new Date(sponsor.event.startsAt);
  useSponsorImpression(ref, sponsor, 'home-events');

  const handleClick = () => {
    recordSponsorClick({ token: sponsor.token, company: sponsor.company, placement: sponsor.placement, context: 'home-events' });
  };

  return (
    <li ref={ref} className="flex flex-col gap-4 border-b border-paper-500 py-5 first:pt-0 last:border-b-0 sm:flex-row sm:items-center">
      <div className="flex w-16 shrink-0 flex-col items-center rounded border border-paper-500 bg-paper-50 py-2 text-center" aria-hidden="true">
        <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-rust-600">
          {start.toLocaleString('en-US', { month: 'short' })}
        </span>
        <span className="font-serif text-2xl font-semibold leading-none text-ink">{start.getDate()}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-faint">
          {sponsor.event.format || 'Event'} · {sponsor.disclosure || 'Sponsored'}
        </p>
        <p className="mt-1 font-serif text-lg font-semibold text-ink">{sponsor.headline || sponsor.company}</p>
        <p className="mt-1 text-sm text-ink-muted">
          {sponsor.event.label}
          {localTime(sponsor.event.startsAt) && <> · Your time: {localTime(sponsor.event.startsAt)}</>}
          {sponsor.event.presenter && <> · {sponsor.event.presenter}</>}
          {' · '}Presented by {sponsor.company}
        </p>
      </div>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer nofollow sponsored"
        onClick={handleClick}
        onAuxClick={handleClick}
        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded border border-ink px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-ink hover:text-paper"
      >
        {sponsor.cta || 'Details'}
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </a>
    </li>
  );
}

// Home page list of upcoming partner events. Renders nothing when there is none.
export default function UpcomingEvents() {
  const events = useMemo(() => getUpcoming(), []);
  if (events.length === 0) return null;

  return (
    <section aria-labelledby="upcoming-events-heading">
      <div className="mb-6 border-t-2 border-ink pt-4">
        <h2 id="upcoming-events-heading" className="font-serif text-2xl font-semibold text-ink">Upcoming events</h2>
        <p className="mt-1 text-sm text-ink-faint">Partner events for data and ML engineers. Links are sponsored and may earn a commission.</p>
      </div>
      <ul>
        {events.map((sponsor) => (
          <EventRow key={sponsor.token} sponsor={sponsor} />
        ))}
      </ul>
    </section>
  );
}
