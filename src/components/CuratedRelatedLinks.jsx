// Curated cross-section related block (glossary / concepts / articles
// audit, 2026-12-20). Lazy-loaded with its data chunk so article pages
// do not pay for the full link map up front; the SSG script bakes the
// identical block into prerendered HTML for crawlers.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { curatedLinksFor, groupCuratedLinks } from '@/lib/internalLinks';

export default function CuratedRelatedLinks({ sourcePath, excludeHrefs = [] }) {
  const [groups, setGroups] = useState(null);

  useEffect(() => {
    let live = true;
    import('@/data/internalLinks.json')
      .then((mod) => {
        if (!live) return;
        const excluded = new Set(
          excludeHrefs.map((h) => (String(h).endsWith('/') ? String(h) : `${h}/`))
        );
        const links = curatedLinksFor(mod.default, sourcePath)
          .filter((l) => !excluded.has(l.href));
        setGroups(groupCuratedLinks(links));
      })
      .catch(() => { if (live) setGroups([]); });
    return () => { live = false; };
    // excludeHrefs is a small literal list from the parent template.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourcePath]);

  if (!groups || groups.length === 0) return null;

  return (
    <section aria-label="Keep exploring" className="mx-auto mt-12 max-w-2xl lg:max-w-[784px]">
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">
        Keep exploring
      </p>
      <div className="mt-4 space-y-6">
        {groups.map((group) => (
          <nav key={group.section} aria-label={group.heading}>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-ink-muted">
              {group.heading}
            </p>
            <ul className="mt-2 list-none space-y-2 pl-0">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link
                    to={link.href}
                    className="font-serif text-[17px] font-semibold leading-snug text-ink [overflow-wrap:anywhere] hover:text-rust-600"
                  >
                    {link.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
    </section>
  );
}
