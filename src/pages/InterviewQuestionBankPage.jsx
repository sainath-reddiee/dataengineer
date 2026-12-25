// src/pages/InterviewQuestionBankPage.jsx
// Filterable interview question bank with hidden answers and spaced-
// repetition status, built from the Q&A in the cheat sheets.
// Filter Rail (Hub A): multi-select stack/topic/level/type/status, sort,
// question-only search by default, all state in the URL and carried into
// drill. Owner draft questions stay excluded by buildBank (approved only).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import InterviewFilters from '@/components/interview/InterviewFilters';
import Newsletter from '@/components/Newsletter';
import { ActiveFilterChips } from '@/components/hybrid/FilterRail';
import { chipsFor, labelize, parseList, railSearchInputClass, railSearchLabelClass, toggleValue, withList, withValue } from '@/lib/sectionsRevamp/facetState';
import { cheatsheets } from '@/data/cheatsheetData';
import ownerQuestions from '@/data/interview/questions.json';
import questionTypes from '@/data/sectionsRevamp/interviewQuestionTypes.json';
import { buildBank, filterBank, srsStatus, stackForSheet, STACKS, difficultyClass, answerTimeLabel } from '@/lib/interview/bank';
import { TRACKS_DATA } from '@/data/interview/tracks';
import relatedBySheet from '@/data/interview/relatedBySheet.json';
import RelatedRail from '@/components/RelatedRail';
import { SRS_NAMESPACE } from '@/hooks/useInterviewDrill';
import { useQuizStore } from '@/hooks/useQuizStore';
import { getCanonicalUrl } from '@/lib/seoConfig';
import { Mast, Stats, pad2 } from '@/components/interview/Ac3Bits';
import InlineBold from '@/components/practice/InlineBold';

const LIST_KEYS = ['stack', 'sheet', 'level', 'type', 'status'];
const CHIP_LABEL = { new: 'New', due: 'Due for review', learning: 'Learning' };
const STACK_LABEL = Object.fromEntries(STACKS.map((s) => [s.id, s.label]));
const PAGE_SIZE = 100;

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
  // Render cap: the full match count above stays honest (Stats + the
  // "Showing X of Y" line), but only PAGE_SIZE rows mount at a time so a
  // 1,500-question bank doesn't build 1,500 <details> on first paint.
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [drillQuery]);
  const visibleItems = items.slice(0, visibleCount);
  const hashId = hash ? decodeURIComponent(hash.slice(1)) : '';
  const hashIndex = hashId ? items.findIndex((item) => item.id === hashId) : -1;

  // Deep link: /interview-prep/questions#<question-id> opens that row,
  // expanding the render cap first when the row sits beyond it.
  const scrolledToHash = useRef('');
  useEffect(() => {
    if (!hashId || scrolledToHash.current === hashId) return;
    if (hashIndex >= visibleCount) {
      setVisibleCount(Math.ceil((hashIndex + 1) / PAGE_SIZE) * PAGE_SIZE);
      return;
    }
    const el = document.getElementById(hashId);
    if (!el) return;
    const details = el.querySelector('details');
    if (details) details.open = true;
    scrolledToHash.current = hashId;
    el.scrollIntoView({ block: 'start' });
  }, [hashId, hashIndex, visibleCount]);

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
      <div className="px-4 pb-16 pt-6 sm:px-6 lg:px-0">
        <div className="mx-auto deh-frame">
          <Breadcrumbs breadcrumbs={crumbs} />
          <div className="ac-page">
            <section className="ac-hero">
              <Mast left="Interview prep · Question bank" right={`${STACKS.length} stacks · one ledger`} />
              <div className="ac-hero-main">
                <h1>Interview question bank, <em>answers hidden</em></h1>
                <p className="ac-stand">
                  Core questions from every interview track plus the interview cheat sheets. Answers stay
                  hidden until you open them. Drill mode shows one at a time and schedules the ones you
                  miss for review.
                </p>
                <div className="ac-ctas">
                  <Link to={`/interview-prep/drill${drillQuery ? `?${drillQuery}` : ''}`} className="ac-btn ac-btn-primary">
                    Drill these →
                  </Link>
                  <Link to="/interview-prep" className="ac-btn ac-btn-plain">All tracks</Link>
                </div>
              </div>
              <Stats items={[
                { value: bank.length, label: 'questions in the bank' },
                { value: STACKS.length, label: 'stacks' },
                { value: items.length, label: 'matching your filters' },
                { value: 'SM-2', label: 'spaced repetition' },
              ]} />
            </section>
          </div>
          <div className="mt-10">

          {/* Mobile: search sits above Filters, never buried inside the
              disclosure. The rail keeps its own copy on desktop only
              (InterviewFilters hides it below lg), so exactly one search
              is visible at any width and both write the same ?q=. */}
          <div className="ac-page mb-4 lg:hidden">
            <label className={railSearchLabelClass}>
              Search questions
              <input type="search" value={query} onChange={(e) => setParams(withValue(params, 'q', e.target.value), { replace: true })} placeholder="e.g. clustering" aria-label="Search questions" className={`${railSearchInputClass} mt-2`} />
            </label>
          </div>
          <div className="ac-page lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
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
                    className="ac-btn ac-btn-primary"
                  >
                    Drill these &rarr;
                  </Link>
                )}
              </div>

              <div className="ac-bank-legend" aria-label="How to read each question card">
                <span><b>Difficulty first</b> — green Beginner, amber Intermediate, rust Advanced.</span>
                <span><b>Dashed chip</b> = question type.</span>
                <span><b>≈ time</b> = spoken length of the hidden answer.</span>
                <span><b>Right pill</b> = your spaced-repetition status.</span>
                <span className="ac-legend-note">
                  No company tags: we do not claim a question was asked at a company we cannot verify.
                  Difficulty, type and answer length are things we can stand behind.
                </span>
              </div>
              <ol className="ac-banklist">
                {visibleItems.map((item, idx) => {
                  const status = srsStatus(srs[item.id]);
                  return (
                    <li key={item.id} id={item.id} className="ac-bankrow">
                      <details data-story-details>
                        <summary>
                          <span className="ac-bnum">{pad2(idx + 1)}</span>
                          <span>
                            <span className="ac-bq">{item.question}</span>
                            <span className="ac-bmeta">
                              <span className={`ac-chip ac-chip-diff ${difficultyClass(item.difficulty)}`}>{item.difficulty}</span>
                              {item.provenance === 'ai-muse-pending-review' && <span className="ac-chip">AI-assisted · pending human review</span>}
                              {item.questionType && <span className="ac-chip ac-chip-type">{labelize(item.questionType)}</span>}
                              <span className="ac-chip">{STACK_LABEL[item.stack] || item.stack}</span>
                              {answerTimeLabel(item.answer) && (
                                <span className="ac-chip ac-chip-time">{answerTimeLabel(item.answer)}</span>
                              )}
                              {item.sheetTitle && <span className="ac-bsheet">from {item.sheetTitle}</span>}
                            </span>
                          </span>
                          <span className="ac-bside">
                            <span className={`ac-bstatus${status === 'due' ? ' ac-due' : ''}`}>{CHIP_LABEL[status]}</span>
                            <span className="ac-breveal">Answer</span>
                          </span>
                        </summary>
                        <div className="ac-banswer">
                          {item.tip && <p className="ac-bhint">Hint: <InlineBold text={item.tip} /></p>}
                          <div className="ac-answer-text"><InlineBold text={item.answer} /></div>
                          {item.source && (
                            <p className="ac-bfoot">
                              <span>From <Link to={item.source}>{item.sheetTitle}</Link></span>
                              <button type="button" onClick={() => copyQuestionLink(item.id)}>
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
              {items.length > 0 && (
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <p className="text-sm text-ink-muted" aria-live="polite">
                    Showing {visibleItems.length} of {items.length} matching question{items.length === 1 ? '' : 's'}
                    {visibleItems.length < items.length ? ' — the rest load on demand so the page stays fast.' : '.'}
                  </p>
                  {visibleItems.length < items.length && (
                    <button
                      type="button"
                      onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                      className="ac-btn ac-btn-plain"
                    >
                      Show {Math.min(PAGE_SIZE, items.length - visibleItems.length)} more
                    </button>
                  )}
                </div>
              )}
              {items.length === 0 && (
                <p className="text-ink-muted">
                  No questions match these filters.{' '}
                  <button type="button" onClick={clearAll} className="text-rust-600 underline">Clear filters</button>
                  {' '}or drop the level and keep the stack.
                </p>
              )}
            </div>
          </div>

          </div>
          <div className="ac-page">
            <section className="ac-weekly-strip" aria-label="Data Stack Weekly">
              <div>
                <p className="ac-kicker">Stay current while you prep</p>
                <h2>Data Stack Weekly, every Friday</h2>
                <p>
                  The stack changes interviewers ask about — releases, pricing moves and breakages —
                  curated with a practitioner take. Free, unsubscribe in one click.
                </p>
              </div>
              <Link to="/weekly" className="ac-btn ac-btn-primary">Read the latest issue →</Link>
            </section>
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
