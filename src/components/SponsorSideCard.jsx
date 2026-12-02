import { useMemo, useRef, useState } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import activeSponsors from '@/data/activeSponsors.json';
import { buildTrackedDestination, pickSponsor } from '@/lib/sponsorCampaign';
import { recordSponsorClick } from '@/utils/sponsorTracking';
import useSponsorImpression from '@/hooks/useSponsorImpression';

const IN_CONTENT_PLACEMENTS = ['resource_reference', 'content'];
const DISMISS_PREFIX = 'deh_side_card_dismissed_';

function readDismissed(token) {
  try {
    return window.localStorage.getItem(DISMISS_PREFIX + token) === '1';
  } catch {
    return false;
  }
}

function SideCard({ sponsor, context }) {
  const ref = useRef(null);
  const [dismissed, setDismissed] = useState(() => readDismissed(sponsor.token));
  const href = buildTrackedDestination(sponsor, `side:${context}`);

  useSponsorImpression(ref, sponsor, `side:${context}`);

  if (dismissed) return null;

  const handleClick = () => {
    recordSponsorClick({ token: sponsor.token, company: sponsor.company, placement: sponsor.placement, context: `side:${context}` });
  };
  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_PREFIX + sponsor.token, '1');
    } catch {
      // Dismissal then lasts until the page is closed.
    }
    setDismissed(true);
  };

  return (
    <aside
      ref={ref}
      aria-label={`${sponsor.disclosure || 'Sponsored'}: ${sponsor.company}`}
      className="sticky top-24 rounded-sm border border-paper-500 bg-paper-50 p-3"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-mono text-[10px] uppercase leading-snug tracking-[0.08em] text-ink-faint">
          {sponsor.disclosure || 'Sponsored'}
        </p>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss this sponsored card"
          className="-m-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-ink-faint hover:bg-paper-300 hover:text-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {sponsor.image && (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer nofollow sponsored"
          onClick={handleClick}
          onAuxClick={handleClick}
          tabIndex={-1}
          className="mt-2 block overflow-hidden rounded border border-paper-500"
        >
          <img src={sponsor.image} alt={sponsor.imageAlt || ''} width="2000" height="1000" loading="lazy" className="block h-auto w-full" />
        </a>
      )}
      <p className="mt-2 font-serif text-[15px] font-semibold leading-snug text-ink">{sponsor.headline || sponsor.company}</p>
      {sponsor.event?.label && <p className="mt-1 text-xs text-ink-muted">{sponsor.event.label}</p>}
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer nofollow sponsored"
        onClick={handleClick}
        onAuxClick={handleClick}
        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded border border-ink px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-ink hover:text-paper"
      >
        {sponsor.cta || `Visit ${sponsor.company}`}
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </a>
    </aside>
  );
}

// Sits in the empty left margin of an article on wide screens (the parent
// hides it below 1280px). Only campaigns flagged `sideRail` use it, and the
// reader can close it.
export default function SponsorSideCard({ category, tags = [], slug }) {
  const tagsKey = (Array.isArray(tags) ? tags : []).map((t) => (typeof t === 'string' ? t : t?.name || '')).filter(Boolean).join(',');
  const sponsor = useMemo(() => {
    const picked = pickSponsor(activeSponsors, {
      category,
      tags: tagsKey ? tagsKey.split(',') : [],
      slug,
      placementFilter: IN_CONTENT_PLACEMENTS,
    });
    return picked?.sideRail ? picked : null;
  }, [category, tagsKey, slug]);

  if (!sponsor) return null;
  return <SideCard sponsor={sponsor} context={category || slug || 'run-of-site'} />;
}
