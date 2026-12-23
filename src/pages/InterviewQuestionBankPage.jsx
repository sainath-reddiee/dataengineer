// src/pages/InterviewQuestionBankPage.jsx
// Filterable interview question bank with hidden answers and spaced-
// repetition status, built from the Q&A in the cheat sheets.
// Filter Rail (Hub A): multi-select stack/topic/level/type/status, sort,
// question-only search by default, all state in the URL and carried into
// drill. Owner draft questions stay excluded by buildBank (approved only).
import { useEffect, useMemo } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import InterviewFilters from '@/components/interview/InterviewFilters';
import Newsletter from '@/components/Newsletter';
import { ActiveFilterChips } from '@/components/hybrid/FilterRail';
import { chipsFor, labelize, parseList, toggleValue, withList, withValue } from '@/lib/sectionsRevamp/facetState';
import { cheatsheets } from '@/data/cheatsheetData';
import ownerQuestions from '@/data/interview/questions.json';
import questionTypes from '@/data/sectionsRevamp/interviewQuestionTypes.json';
import { buildBank, filterBank, srsStatus, stackForSheet, STACKS } from '@/lib/interview/bank';
import { TRACKS_DATA } from '@/data/interview/tracks';
import relatedBySheet from '@/data/interview/relatedBySheet.json';
import RelatedRail from '@/components/RelatedRail';
import { SRS_NAMESPACE } from '@/hooks/useInterviewDrill';
import { useQuizStore } from '@/hooks/useQuizStore';
import { getCanonicalUrl } from '@/lib/seoConfig';

const LIST_KEYS = ['stack', 'sheet', 'level', 'type', 'status'];
const CHIP = {
  new: 'border-paper-500 text-ink-muted',
  due: 'border-rust-500 text-rust-600',
  learning: 'border-paper-500 text-ink-body',
};
const CHIP_LABEL = { new: 'New', due: 'Due for review', learning: 'Learning' };
const STACK_LABEL = Object.fromEntries(STACKS.map((s) => [s.id, s.label]));

const InterviewQuestionBankPage = () => {
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();
  const { getSRS, storeVersion } = useQuizStore();
  const bank = useMemo(
    () => buildBank(cheatsheets, ownerQuestions, TRACKS_DATA).map((item) => ({
      ...item,
      questionType: questionTypes[item.id] || null,
    })),
    [],
  );
  const sheets = useMemo(() => cheatsheets
    .filter((s) => stackForSheet(s.slug) && (s.sections || []).some((x) => x.type === 'qna'))
    .map((s) => ({ slug: s.slug, title: s.title, stack: stackForSheet(s.slug) })), []);
  const types = useMemo(
    () => [...new Set(bank.map((i) => i.questionType).filter(Boolean))].sort(),
    [bank],
  );
  const selections = Object.fromEntries(LIST_KEYS.map((k) => [k, parseList(params, k)]));
  const query = params.get('q') || '';
  const sort = params.get('sort') || 'recommended';
  const answers = params.get('answers') === '1';
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const srs = useMemo(() => getSRS(SRS_NAMESPACE), [getSRS, storeVersion]);
  const items = filterBank(bank, {
    stack: selections.stack, sheet: selections.sheet, level: selections.level,
    type: selections.type, q: query, answers: answers ? '1' : undefined, sort,
  }).filter((item) => !selections.status.length || selections.status.includes(srsStatus(srs[item.id])));
  const drillQuery = params.toString();

  // Deep link: /interview-prep/questions#<question-id> opens that row.
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!el) return;
    const details = el.querySelector('details');
    if (details) details.open = true;
    el.scrollIntoView({ block: 'start' });
  }, [hash, items.length]);

  const copyQuestionLink = (id) => {
    const url = `${window.location.origin}/interview-prep/questions#${id}`;
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).catch(() => {});
    window.history.replaceState(null, '', `#${id}`);
  };

  const onToggle = (groupId, value) => {
    let next = withList(params, groupId, toggleValue(selections[groupId], value));
    // Topic options depend on stack; drop topics outside the chosen stacks.
    if (groupId === 'stack') {
      const stacks = parseList(next, 'stack');
      const allowed = new Set(sheets.filter((s) => !stacks.length || stacks.includes(s.stack)).map((s) => s.slug));
      next = withList(next, 'sheet', selections.sheet.filter((slug) => allowed.has(slug)));
    }
    setParams(next, { replace: true });
  };
  const clearAll = () => setParams(new URLSearchParams(), { replace: true });
  const chipGroups = [
    { id: 'stack', label: 'Stack', options: STACKS.map((s) => ({ value: s.id, label: s.label })) },
    { id: 'sheet', label: 'Topic', options: sheets.map((s) => ({ value: s.slug, label: s.title })) },
    { id: 'level', label: 'Level', options: ['Beginner', 'Intermediate', 'Advanced'].map((v) => ({ value: v, label: v })) },
    { id: 'type', label: 'Question type', options: types.map((v) => ({ value: v, label: labelize(v) })) },
    { id: 'status', label: 'Your status', options: ['due', 'new', 'learning'].map((v) => ({ value: v, label: labelize(v) })) },
  ];
  const chips = chipsFor(chipGroups, selections, onToggle);

  const crumbs = [
    { name: 'Home', url: getCanonicalUrl('/') },
    { name: 'Interview Prep', url: getCanonicalUrl('/interview-prep') },
    { name: 'Question bank', url: getCanonicalUrl('/interview-prep/questions') },
  ];

  return (
    <>
      <MetaTags
        title="Data Engineering Interview Question Bank"
        description="Filter data engineering interview questions by stack, topic and level, reveal answers when you are ready, and drill the ones you miss with spaced repetition."
        url="/interview-prep/questions"
        breadcrumbs={crumbs}
      />
      <div className="px-4 pb-16 pt-10 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs breadcrumbs={crumbs} />
          <header className="mt-4 mb-8">
            <p className="kicker mb-3">Interview prep</p>
            <h1 className="font-serif text-[34px] font-semibold leading-tight text-ink sm:text-[44px]">Interview question bank</h1>
            <p className="mt-2 max-w-3xl text-[17px] leading-relaxed text-ink-muted">
              Core questions from every interview track plus the interview cheat sheets. Answers stay hidden until you open them. Drill mode
              shows one at a time and schedules the ones you miss for review.
            </p>
          </header>

          <div className="lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
            <InterviewFilters
              selections={selections}
              sheets={sheets}
              types={types}
              search={query}
              sort={sort}
              answers={answers}
              onToggle={onToggle}
              onSearch={(v) => setParams(withValue(params, 'q', v), { replace: true })}
              onSort={(v) => setParams(withValue(params, 'sort', v === 'recommended' ? '' : v), { replace: true })}
              onAnswers={(on) => setParams(withValue(params, 'answers', on ? '1' : ''), { replace: true })}
              chips={chips}
              onClearAll={clearAll}
            />
            <div>
              <ActiveFilterChips chips={chips} onClearAll={clearAll} />
              <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
                {items.length > 0 && (
                  <Link
                    to={`/interview-prep/drill${drillQuery ? `?${drillQuery}` : ''}`}
                    className="inline-flex min-h-11 items-center rounded-lg bg-rust-600 px-5 text-sm font-medium text-paper-50 hover:bg-rust-500"
                  >
                    Drill these &rarr;
                  </Link>
                )}
              </div>

              <ol className="space-y-2">
                {items.map((item) => {
                  const status = srsStatus(srs[item.id]);
                  return (
                    <li key={item.id} id={item.id} className="scroll-mt-24">
                      <details className="group rounded-lg border border-paper-500 bg-paper-50">
                        <summary className="flex min-h-11 cursor-pointer list-none items-start justify-between gap-3 p-4">
                          <span>
                            <span className="font-medium text-ink">{item.question}</span>
                            <span className="mt-1.5 flex flex-wrap gap-1.5 text-xs text-ink-muted">
                              <span className="rounded-full border border-paper-500 px-2 py-0.5">{STACK_LABEL[item.stack] || item.stack}</span>
                              {item.sheetTitle && <span className="rounded-full border border-paper-500 px-2 py-0.5">{item.sheetTitle}</span>}
                              <span className="rounded-full border border-paper-500 px-2 py-0.5">{item.difficulty}</span>
                              {item.questionType && <span className="rounded-full border border-paper-500 px-2 py-0.5">{labelize(item.questionType)}</span>}
                            </span>
                          </span>
                          <span className={`shrink-0 rounded border px-2 py-0.5 text-xs ${CHIP[status]}`}>{CHIP_LABEL[status]}</span>
                        </summary>
                        <div className="whitespace-pre-wrap border-t border-paper-500 px-4 pb-4 pt-3 leading-relaxed text-ink-body">
                          {item.tip && <p className="mb-3 text-sm text-ink-muted whitespace-normal">Hint: {item.tip}</p>}
                          {item.answer}
                          {item.source && (
                            <p className="mt-3 text-sm text-ink-muted whitespace-normal">
                              From <Link to={item.source} className="text-rust-600 underline">{item.sheetTitle}</Link>
                              {' · '}
                              <button type="button" onClick={() => copyQuestionLink(item.id)} className="text-rust-600 underline">
                                Copy link to this question
                              </button>
                            </p>
                          )}
                          <RelatedRail related={relatedBySheet[item.sheetSlug]} />
                        </div>
                      </details>
                    </li>
                  );
                })}
              </ol>
              {items.length === 0 && (
                <p className="text-ink-muted">
                  No questions match these filters.{' '}
                  <button type="button" onClick={clearAll} className="text-rust-600 underline">Clear filters</button>
                  {' '}or drop the level and keep the stack.
                </p>
              )}
            </div>
          </div>

          <div className="mt-16">
            <Newsletter />
          </div>
        </div>
      </div>
    </>
  );
};

export default InterviewQuestionBankPage;
