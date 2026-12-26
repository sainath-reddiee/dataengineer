import { Link, useLocation } from 'react-router-dom';
import { batchBLinksFor } from '@/data/batchBInboundLinks';

// Batch B (WS3 §9) underneath-layer links for hub/detail sources that do
// not render them in-body. Homepage rows live in the Pillars section and
// article rows in the article body injector, so both are skipped here to
// avoid duplicates. SSG renders the same block from the same data map.
const SKIP = new Set(['/']);

export default function BatchBRelatedLinks() {
  const { pathname } = useLocation();
  // Tool/cheatsheet detail pages own a Keep-going block and consume
  // these rows as an extra rung there — rendering here too duplicated
  // the heading (audit 26 Dec 2026).
  if (SKIP.has(pathname) || pathname.startsWith('/articles/')
    || /^\/(tools|cheatsheets)\/[^/]+\/?$/.test(pathname)) return null;
  const seen = new Set();
  const links = batchBLinksFor(pathname).filter((l) => {
    if (l.inPlace || seen.has(l.href)) return false;
    seen.add(l.href);
    return true;
  });
  if (!links.length) return null;
  return (
    <aside
      data-batch-b-links
      aria-label="Keep going"
      className="mx-auto w-full deh-frame px-4 pb-14 pt-2 sm:px-6"
    >
      <h2 className="font-serif text-[22px] font-semibold tracking-tight text-ink">
        Keep going
      </h2>
      <ul className="mt-3 list-none space-y-2 pl-0">
        {links.map((link) => (
          <li key={link.row}>
            <Link
              to={link.href.replace(/\/$/, '')}
              className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-700"
            >
              {link.anchor}
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
