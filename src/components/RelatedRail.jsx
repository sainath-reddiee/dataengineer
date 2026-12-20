import { Link } from 'react-router-dom';
import { relatedLinkList } from '@/lib/relatedLinks';

// Related-reading rail (internal linking, Dec 2026 audit). variant="dark"
// for the slate practice/drill pages, "paper" for the editorial bank page.
const RelatedRail = ({ related, variant = 'paper', heading = 'Keep going' }) => {
  const links = relatedLinkList(related);
  if (!links.length) return null;
  const dark = variant === 'dark';
  return (
    <nav aria-label={heading} className={dark ? 'mt-4 border-t border-slate-800 pt-3' : 'mt-3 border-t border-paper-500 pt-3'}>
      <p className={dark ? 'text-xs uppercase tracking-wider text-slate-400' : 'text-xs uppercase tracking-wider text-ink-muted'}>{heading}</p>
      <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
        {links.map((link) => (
          <li key={`${link.type}:${link.href}`}>
            <span className={dark ? 'mr-1 text-xs uppercase tracking-wide text-slate-500' : 'mr-1 text-xs uppercase tracking-wide text-ink-faint'}>{link.typeLabel}</span>
            <Link to={link.href} className={dark ? 'text-blue-300 underline hover:text-blue-200' : 'text-rust-600 underline'}>
              {link.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default RelatedRail;
