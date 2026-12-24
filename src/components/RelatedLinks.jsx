import { Link } from 'react-router-dom';
import { groupLinks } from '@/lib/pseo/relatedLinks';

/**
 * Relevance-resolved related links (see lib/pseo/relatedLinks.js).
 * Anchors are real page titles; groups with no relevant links render
 * nothing — fewer links over filler.
 */
export default function RelatedLinks({ links, className = '' }) {
  const groups = groupLinks(links || []);
  if (!groups.length) return null;
  return (
    <div className={className}>
      {groups.map((group) => (
        <section key={group.cluster} className="mt-10 border-t border-paper-500/40 pt-6">
          <h2 className="font-serif text-[22px] font-semibold">{group.heading}</h2>
          <ul className="mt-3 list-none space-y-2 pl-0">
            {group.links.map((link) => (
              <li key={link.href}>
                <Link className="underline" to={link.href.replace(/\/$/, '')}>
                  {link.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
