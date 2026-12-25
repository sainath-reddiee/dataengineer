// src/components/interview/InterviewFilters.jsx
// Filter Rail adapter for the interview question bank: stack / topic /
// level / question type / your status, multi-select, URL state owned by
// the page. No tallies. Company-type and India facets stay absent until
// they are editorially tagged — never auto-attributed.
import FilterRail from '@/components/hybrid/FilterRail';
import { labelize, railGroups, railSearchInputClass, railSearchLabelClass } from '@/lib/sectionsRevamp/facetState';
import { STACKS } from '@/lib/interview/bank';

export const INTERVIEW_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
export const INTERVIEW_STATUSES = ['due', 'new', 'learning'];

const InterviewFilters = ({ selections, sheets, types, search, sort, answers, chips, onClearAll, onToggle, onSearch, onSort, onAnswers }) => {
  const visibleSheets = sheets.filter(
    (s) => !selections.stack.length || selections.stack.includes(s.stack),
  );
  const groups = [
    { id: 'stack', label: 'Stack', options: STACKS.map((s) => ({ value: s.id, label: s.label })) },
    { id: 'sheet', label: 'Topic', options: visibleSheets.map((s) => ({ value: s.slug, label: s.title })) },
    { id: 'level', label: 'Level', options: INTERVIEW_LEVELS.map((v) => ({ value: v, label: v })) },
    { id: 'type', label: 'Question type', options: types.map((v) => ({ value: v, label: labelize(v) })) },
    { id: 'status', label: 'Your status', options: INTERVIEW_STATUSES.map((v) => ({ value: v, label: labelize(v) })) },
  ];
  return (
    <FilterRail
      groups={railGroups(groups, selections, onToggle)}
      activeChips={chips}
      onClearAll={onClearAll}
      sort={{
        value: sort,
        onChange: onSort,
        options: [
          { value: 'recommended', label: 'Recommended' },
          { value: 'az', label: 'A–Z' },
          { value: 'difficulty', label: 'Difficulty' },
        ],
      }}
    >
      {/* Desktop rail copy only: on mobile the page renders search above
          the Filters disclosure so it is never buried inside it. */}
      <div className="hidden lg:block">
        <label className={railSearchLabelClass}>
          Search questions
          <input type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder="e.g. clustering" aria-label="Search questions" className={`${railSearchInputClass} mt-2`} />
        </label>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-sm text-ink-body hover:bg-paper-100">
        <input
          type="checkbox"
          checked={answers}
          onChange={(e) => onAnswers(e.target.checked)}
          className="h-5 w-5 shrink-0 accent-rust-600"
        />
        <span>Search answers too</span>
      </label>
    </FilterRail>
  );
};

export default InterviewFilters;
