// src/components/roadmaps/SkillItem.jsx
import { Link } from 'react-router-dom';
import { resourceHref, resourceTypeLabel } from '@/lib/roadmaps/resourceHref';

// Resources are deduped by type+ref at render (source data repeats a few
// links under near-identical labels) and optionally narrowed to the
// resource types selected in the filter rail.
const SkillItem = ({ skill, done, onToggle, resourceTypes }) => {
  const seen = new Set();
  const resources = (skill.resources || []).filter((res) => {
    const key = `${res.type}:${res.ref}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return !resourceTypes?.length || resourceTypes.includes(res.type);
  });
  return (
    <li id={`skill-${skill.id}`} className="scroll-mt-24 rounded-lg border border-paper-500 bg-paper-50 p-4">
      <label className="flex min-h-11 cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={done}
          onChange={() => onToggle(skill.id)}
          className="mt-1 h-5 w-5 shrink-0 accent-rust-600"
        />
        <span className={`font-medium ${done ? 'text-ink-muted line-through decoration-paper-500' : 'text-ink'}`}>{skill.title}</span>
      </label>
      {skill.note && <p className="mt-2 ml-8 text-sm text-ink-muted">{skill.note}</p>}
      {resources.length > 0 && (
        <ul className="mt-3 ml-8 space-y-1.5">
          {resources.map((res) => (
            <li key={`${res.type}:${res.ref}`} className="text-sm">
              <span className="inline-block min-w-24 text-xs uppercase tracking-wider text-ink-faint">{resourceTypeLabel(res)}</span>
              <Link to={resourceHref(res)} className="text-rust-600 underline decoration-rust-500/40 hover:text-rust-500">
                {res.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

export default SkillItem;
