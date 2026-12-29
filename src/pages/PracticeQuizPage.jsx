// src/pages/PracticeQuizPage.jsx
// Orchestrates the full quiz flow: mode selection -> question loop -> results.

import { useEffect, useMemo, useRef, useState } from 'react';
import { hubVisual } from '@/lib/hubVisuals';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { BookOpen, Cloud, Database, Flame, Sparkles } from 'lucide-react';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import QuestionCard from '@/components/practice/QuestionCard';
import QuizModeSelector from '@/components/practice/QuizModeSelector';
import ProgressBar from '@/components/practice/ProgressBar';
import Timer from '@/components/practice/Timer';
import WeaknessHeatmap from '@/components/practice/WeaknessHeatmap';
import ShareScoreCard from '@/components/practice/ShareScoreCard';
import { getQuizMeta, getTrackStats } from '@/data/practice';
import { useLoadedQuiz } from '@/hooks/useLoadedQuiz';
import { TrackLoading, TrackLoadError } from '@/components/practice/TrackLoading';
import { useQuiz } from '@/hooks/useQuiz';
import { useQuizStore } from '@/hooks/useQuizStore';
import { quizBreadcrumbs, getQuizSchema } from '@/lib/practiceSeo';
import DarkNewsletterBlock from '@/components/hybrid/DarkNewsletterBlock';
import { useCountUp } from '@/hooks/useStoryLite';

const TRACK_LINKS = {
  'snowpro-core': { interview: '/interview-prep/snowflake/', roadmap: '/roadmaps/data-engineer' },
  'snowpro-genai': { interview: '/interview-prep/snowflake/', roadmap: '/roadmaps/data-engineer' },
  'databricks-de': { interview: '/interview-prep/spark-kafka/', roadmap: '/roadmaps/data-platform-engineer' },
  'aws-de-associate': { interview: '/interview-prep/aws/', roadmap: '/roadmaps/data-platform-engineer' },
  'fabric-de': { interview: null, roadmap: '/roadmaps/data-platform-engineer' },
  'gcp-pde': { interview: null, roadmap: '/roadmaps/data-platform-engineer' },
  'dbt-analytics-engineer': { interview: '/interview-prep/dbt/', roadmap: '/roadmaps/analytics-engineer' },
  'airflow-fundamentals': { interview: '/interview-prep/airflow/', roadmap: '/roadmaps/data-engineer' },
  'pyspark-de': { interview: '/interview-prep/spark-kafka/', roadmap: '/roadmaps/data-engineer' },
  'kafka-fundamentals': { interview: '/interview-prep/spark-kafka/', roadmap: '/roadmaps/data-platform-engineer' },
  'python-de': { interview: '/interview-prep/python/', roadmap: '/roadmaps/data-engineer' },
  'sql-de': { interview: '/interview-prep/sql/', roadmap: '/roadmaps/analytics-engineer' },
  'dimensional-modeling': { interview: '/interview-prep/modelling-dq/', roadmap: '/roadmaps/analytics-engineer' },
  'behavioural-situational': { interview: '/interview-prep/behavioural/', roadmap: '/roadmaps/data-engineer' },
  'system-design-decisions': { interview: '/interview-prep/system-design/', roadmap: '/roadmaps/data-platform-engineer' },
};

const PRACTICE_ICONS = {
  BookOpen,
  Cloud,
  Database,
  Flame,
  Sparkles,
};

const Icon = ({ name, className }) => {
  const Cmp = PRACTICE_ICONS[name] || BookOpen;
  return <Cmp className={className} />;
};

const PracticeQuizPage = () => {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  // Landing renders instantly from the manifest (meta + stats); the
  // track's question chunk downloads on mode select / deep link only.
  const meta = getQuizMeta(slug);
  const stats = getTrackStats(slug);
  const { quiz, status: loadStatus, ensure: ensureQuiz, retry: retryQuiz } = useLoadedQuiz(slug, { auto: false });
  const [mode, setMode] = useState(null); // 'practice' | 'topic' | 'review' | 'retry'
  const [topicSlug, setTopicSlug] = useState(null);
  const [retryIds, setRetryIds] = useState(null);
  const [reviewFilter, setReviewFilter] = useState('wrong');
  const store = useQuizStore();
  // Count only bookmarks that still exist in this bank: a stale id must
  // not enable Review Bookmarks and then start an empty quiz.
  const bookmarkCount = stats
    ? stats.questionIds.filter((id) => (store.bookmarks[slug] || []).includes(id)).length
    : 0;

  // Deep link from mock/topic restudy rails: ?mode=topic&topic=<slug>
  const deepTopic = searchParams.get('mode') === 'topic' ? searchParams.get('topic') : null;
  const deepStarted = useRef(false);

  const selectedQuestions = useMemo(() => {
    if (!quiz) return [];
    if (mode === 'topic' && topicSlug) {
      return quiz.questions.filter((q) => q.topicSlug === topicSlug);
    }
    if (mode === 'review') {
      const ids = new Set(store.bookmarks[slug] || []);
      return quiz.questions.filter((q) => ids.has(q.id));
    }
    if (mode === 'retry' && retryIds) {
      const ids = new Set(retryIds);
      return quiz.questions.filter((q) => ids.has(q.id));
    }
    return quiz.questions;
  }, [quiz, mode, topicSlug, slug, store.bookmarks, retryIds]);

  // No timed mode here: the mock-exam page is the single timed entry point.
  const q = useQuiz({
    questions: selectedQuestions,
    mode: mode || 'practice',
    shuffleQuestions: true,
    shuffleOptions: true,
  });

  useEffect(() => {
    if (deepTopic && stats && !deepStarted.current && stats.topics.some((t) => t.slug === deepTopic)) {
      deepStarted.current = true;
      setMode('topic');
      setTopicSlug(deepTopic);
      ensureQuiz().then(() => setTimeout(() => q.start(), 0)).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deepTopic, stats]);

  // Download this track's chunk (once, cached), then start. Loading and
  // error states render below while mode is set but questions are absent.
  const startAfterLoad = () => {
    ensureQuiz().then(() => setTimeout(() => q.start(), 0)).catch(() => {});
  };

  const wrongIds = q.orderedQuestions
    .filter((qq) => q.answers[qq.id]?.submitted && !q.answers[qq.id]?.correct)
    .map((qq) => qq.id);
  const reviewList = q.orderedQuestions.filter((qq) =>
    reviewFilter === 'all' ? true : wrongIds.includes(qq.id));

  // Land at the top of each new question (mobile: timer/count visible).
  useEffect(() => {
    if (q.status === 'inProgress') window.scrollTo({ top: 0 });
  }, [q.currentIdx, q.status]);

  // Persist attempt when quiz completes
  const persistedSeed = useRef(-1);
  useEffect(() => {
    if (q.status === 'complete' && q.total > 0 && persistedSeed.current !== q.sessionSeed) {
      persistedSeed.current = q.sessionSeed;
      const attempt = q.buildAttempt(slug, topicSlug ? { topicSlug } : {});
      store.addAttempt(attempt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.status, q.sessionSeed]);

  // Ladder + the one newsletter block are landing/completion furniture:
  // visible before a mode is chosen and again with the results, hidden
  // while a quiz is being set up or answered so nothing below the
  // question invites scrolling away or navigating off mid-quiz (the
  // mock-exam page omits both for the same reason). Hidden with CSS,
  // not unmounted, so a typed email / subscribe success on the landing
  // state survives starting and finishing the quiz.
  const showNextStep = !mode || q.status === 'complete';
  // Count up to the real score only once complete (ends exactly on it).
  const shownPercent = useCountUp(q.status === 'complete' ? q.score.percent : 0);

  // The Layout-level BatchB "Keep going" rail also sits below the quiz;
  // it only knows the pathname, so flag the document while the quiz is
  // being set up/answered and let CSS hide the rail (see index.css).
  useEffect(() => {
    document.documentElement.classList.toggle('quiz-in-progress', !showNextStep);
    return () => document.documentElement.classList.remove('quiz-in-progress');
  }, [showNextStep]);

  if (!meta || !stats) return <Navigate to="/practice" replace />;
  const isSkill = meta.kind === 'skill-drill';
  const bankSmaller = !isSkill && stats.questionCount < meta.totalOfficialQuestions;
  const crumbs = quizBreadcrumbs(meta);
  const schema = getQuizSchema(meta, stats.questionCount);

  // Next-step ladder (no counts): interview track for this quiz — the
  // track link when one exists, else the first topic's mapped interview
  // unit (topic -> interview mapping), else the interview hub — then
  // concepts, cheatsheets, and the next practice track.
  const firstInterviewUnit = stats.firstInterviewUnit;
  const ladderRungs = [
    TRACK_LINKS[slug]?.interview
      ? {
          href: TRACK_LINKS[slug].interview,
          title: 'Interview prep for this track',
          why: 'Say it out loud, the way an interviewer asks it.',
          kind: 'Practise · Interview prep',
        }
      : firstInterviewUnit
        ? {
            href: `/interview-prep/${firstInterviewUnit.track}/#${firstInterviewUnit.unit}`,
            title: firstInterviewUnit.title,
            why: 'The interview unit mapped to this topic, with traps.',
            kind: 'Practise · Interview prep',
          }
        : {
            href: '/interview-prep',
            title: 'Interview prep tracks',
            why: 'Say it out loud, the way an interviewer asks it.',
            kind: 'Practise · Interview prep',
          },
    {
      href: '/concepts',
      title: 'Concepts — the production atlas',
      why: 'Each concept as the decision it forces in production.',
      kind: 'Learn · Concepts',
    },
    {
      href: '/cheatsheets',
      title: 'Cheatsheets — keep one open',
      why: 'The syntax and limits, on one page while you work.',
      kind: 'Check · Cheatsheets',
    },
    {
      href: '/practice',
      title: 'More practice tracks',
      why: 'Pick the next track and drill it closed-book.',
      kind: 'Drill · Practice',
    },
  ];

  return (
    <>
      <MetaTags
        title={`${meta.title} - ${isSkill ? 'Free Practice Drill' : 'Free Online Practice Exam'}`}
        description={meta.description}
        url={`/practice/${slug}`}
        breadcrumbs={crumbs}
        
      />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(schema)}</script>
      </Helmet>

      <div className="hub-cream min-h-screen">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
          <div className="mb-6">
            <Breadcrumbs breadcrumbs={crumbs} />
          </div>

          {/* MODE SELECTION */}
          {!mode && (
            <>
              <header className="hub-tile !h-auto p-6 md:p-8 mb-8 !justify-start" style={{ '--hub-accent': hubVisual('practice', meta.slug).accent, '--hub-tint': hubVisual('practice', meta.slug).tint }}>
                <div className="flex items-start gap-4">
                  <div className="bg-white/10 p-3 rounded-lg">
                    <Icon name={meta.icon} className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-wider text-white/80 mb-1">
                      {isSkill ? `Skill drill · ${meta.provider}` : `${meta.provider} · ${meta.examCode} · ${meta.difficulty}`}
                    </div>
                    <h1 className="text-2xl md:text-4xl font-bold text-white leading-tight mb-2">
                      {meta.title}
                    </h1>
                    <p className="text-white/90 leading-relaxed">{meta.description}</p>
                  </div>
                </div>
                <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  {isSkill ? (
                    <>
                      <Stat label="Questions in our bank" value={stats.questionCount} />
                      <Stat label="Suggested time" value={`${meta.durationMinutes} min`} />
                      <Stat label="Format" value="Skill drill" />
                      <Stat label="Level" value={meta.difficulty} />
                    </>
                  ) : (
                    <>
                      <Stat label="Exam questions" value={meta.examQuestionsLabel ?? meta.totalOfficialQuestions} />
                      <Stat label="Exam time" value={`${meta.durationMinutes} min`} />
                      <Stat
                        label={meta.passingScoreKind === 'official' ? 'Exam pass mark' : 'Study-guide line'}
                        value={`${meta.passingScore}%`}
                      />
                      <Stat label="Questions in our bank" value={stats.questionCount} />
                    </>
                  )}
                </div>
                {isSkill && (
                  <p className="mt-3 text-sm text-white/85">
                    No vendor exam behind this track — the time is our suggested pace for the drill, and there is no pass mark.
                  </p>
                )}
                {stats.aiPendingCount > 0 && (
                  <p className="mt-3 text-sm text-amber-200">
                    Some questions in this bank are AI-assisted · pending human review. Each one is labelled on the question.
                  </p>
                )}
                {bankSmaller && (
                  <p className="mt-3 text-sm text-white/85">
                    Our bank is smaller than the exam, so a timed mock here is the whole bank at exam pace — not a
                    full-length mock. The exam itself is {meta.examQuestionsLabel ?? meta.totalOfficialQuestions} questions.
                  </p>
                )}
                {meta.passingScoreKind === 'study-guide' && (
                  <p className="mt-3 text-sm text-white/85">
                    {slug === 'fabric-de'
                      ? 'Microsoft scores DP-700 on a scaled 700/1000; 70% here is our study-guide line, not a vendor pass mark.'
                      : 'Google does not publish a numeric pass mark; 70% here is our study-guide line.'}
                  </p>
                )}
              </header>

              <section className="mb-8">
                <h2 className="text-white font-semibold text-lg mb-3">Choose a mode</h2>
                <QuizModeSelector
                  bookmarkCount={bookmarkCount}
                  onSelect={(m) => {
                    setMode(m);
                    setRetryIds(null);
                    if (m !== 'topic') {
                      setTopicSlug(null);
                      startAfterLoad();
                    }
                  }}
                />
                <p className="text-sm text-slate-400 mt-3">
                  Timed practice lives in one place — the {isSkill ? 'timed drill' : 'mock exam'} below,
                  with lengths, a question navigator, flags and a full review.
                </p>
              </section>

              {mode === 'topic' && null}

              <Link
                to={`/practice/${slug}/mock-exam/`}
                className="block mb-8 bg-slate-900/80 border border-slate-700 hover:border-blue-400 rounded-xl p-5 transition-colors"
              >
                <div className="text-white font-semibold">{isSkill ? 'Timed drill' : 'Timed mock exam'} &rarr;</div>
                <div className="text-sm text-slate-400 mt-1">
                  {isSkill
                    ? 'Half or whole bank at a suggested pace, with a full answer review. No vendor exam or pass mark behind this track.'
                    : bankSmaller
                      ? `Whole-bank mock at exam pace, domain-weighted, with a full answer review. Our bank is smaller than the ${meta.totalOfficialQuestions}-question exam, so this is not a full-length mock.`
                      : 'Quick, Standard or Full length at exam pace, domain-weighted, with a full answer review at the end.'}
                </div>
              </Link>

              <section className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 mb-8">
                <h2 className="text-white font-semibold mb-3">Study by topic</h2>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                  {stats.topics.map((t) => (
                    <li key={t.slug}>
                      <Link to={`/practice/${slug}/topics/${t.slug}`} className="text-blue-300 hover:text-blue-200 underline">
                        {t.name}
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {TRACK_LINKS[slug]?.interview ? (
                    <Link to={TRACK_LINKS[slug].interview} className="text-blue-300 hover:text-blue-200 underline">Interview questions for this track</Link>
                  ) : (
                    <span className="text-slate-400">No dedicated interview track for this exam yet — topic results link to the closest interview units.</span>
                  )}
                  {TRACK_LINKS[slug]?.roadmap && (
                    <Link to={TRACK_LINKS[slug].roadmap} className="text-blue-300 hover:text-blue-200 underline">Role roadmap</Link>
                  )}
                </p>
              </section>

              <section className="bg-slate-900/60 border border-slate-800 rounded-xl p-6">
                <h2 className="text-white font-semibold mb-3">{isSkill ? 'Topics covered' : 'Exam domains'}</h2>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-slate-300">
                  {meta.officialDomains.map((d) => (
                    <li key={d} className="flex items-start gap-2">
                      <span className="text-emerald-400 mt-0.5">•</span>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
                {meta.officialUrl && (
                  <a
                    href={meta.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-4 text-sm text-blue-300 hover:text-blue-200 underline"
                  >
                    {isSkill ? 'Reference documentation' : 'Official certification page'} &rarr;
                  </a>
                )}
              </section>
            </>
          )}

          {/* BANK DOWNLOAD (mode chosen, chunk in flight / failed) */}
          {mode && mode !== 'topic' && !quiz && q.status === 'idle' && (
            loadStatus === 'error'
              ? <TrackLoadError onRetry={() => retryQuiz().then(() => setTimeout(() => q.start(), 0)).catch(() => {})} />
              : <TrackLoading label="Loading this track's questions…" />
          )}
          {mode === 'topic' && topicSlug && !quiz && q.status === 'idle' && (
            loadStatus === 'error'
              ? <TrackLoadError onRetry={() => retryQuiz().then(() => setTimeout(() => q.start(), 0)).catch(() => {})} />
              : <TrackLoading label="Loading this track's questions…" />
          )}

          {/* REVIEW BOOKMARKS with nothing to review (e.g. every bookmark
              removed): explain and offer a way back instead of a dead,
              empty quiz screen. */}
          {mode === 'review' && quiz && selectedQuestions.length === 0 && (
            <section className="bg-slate-900/80 border border-slate-800 rounded-xl p-6 text-center">
              <h2 className="text-white font-semibold mb-2">No bookmarked questions yet</h2>
              <p className="text-sm text-slate-400 leading-relaxed max-w-md mx-auto">
                Tap the bookmark icon on any question during practice and it will
                be waiting here to review. Nothing is bookmarked in this track right now.
              </p>
              <button
                type="button"
                onClick={() => { q.reset(); setMode(null); }}
                className="mt-4 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium"
              >
                Back to mode selection
              </button>
            </section>
          )}

          {/* TOPIC SELECTION (when mode=topic but not started) */}
          {mode === 'topic' && !topicSlug && q.status === 'idle' && (
            <section className="bg-slate-900/80 border border-slate-800 rounded-xl p-6">
              <h2 className="text-white font-semibold mb-4">Choose a topic</h2>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {stats.topics.map((t) => {
                  const count = t.questionCount;
                  return (
                    <li key={t.slug}>
                      <button
                        type="button"
                        disabled={count === 0}
                        onClick={() => {
                          setTopicSlug(t.slug);
                          startAfterLoad();
                        }}
                        className="w-full text-left bg-slate-800/60 hover:bg-slate-800 border border-slate-700 hover:border-slate-500 disabled:opacity-50 disabled:hover:bg-slate-800/60 rounded-lg p-4 transition-colors"
                      >
                        <div className="font-medium text-white">{t.name}</div>
                        <div className="text-xs text-slate-400 mt-1">
                          {count} question{count === 1 ? '' : 's'}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                onClick={() => setMode(null)}
                className="mt-4 text-sm text-slate-400 hover:text-slate-200"
              >
                &larr; Back to mode selection
              </button>
            </section>
          )}

          {/* IN-PROGRESS QUIZ */}
          {q.status === 'inProgress' && q.currentQuestion && (
            <>
              <div className="flex items-center justify-between gap-4 mb-4">
                <div className="flex-1">
                  <ProgressBar
                    current={q.currentIdx}
                    total={q.total}
                    answers={q.orderedQuestions.reduce((acc, qq, i) => {
                      if (q.answers[qq.id]) acc[i] = q.answers[qq.id];
                      return acc;
                    }, {})}
                  />
                </div>
                <Timer timeLeft={null} elapsedSec={q.elapsedSec} mode="elapsed" />
              </div>

              <QuestionCard
                question={q.currentQuestion}
                answerState={q.answers[q.currentQuestion.id]}
                onSelect={q.selectAnswer}
                onSubmit={q.submitAnswer}
                showFeedback
                quizSlug={slug}
              />

              <div className="mt-6 flex items-center justify-between">
                <button
                  type="button"
                  onClick={q.prev}
                  disabled={q.currentIdx === 0}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-medium"
                >
                  ← Previous
                </button>
                {q.currentIdx === q.total - 1 ? (
                  <button
                    type="button"
                    onClick={q.finish}
                    className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
                  >
                    Finish Quiz
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={q.next}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium"
                  >
                    Next →
                  </button>
                )}
              </div>
            </>
          )}

          {/* COMPLETE */}
          {q.status === 'complete' && (
            <div className="space-y-6">
              <div className="text-center py-8 rounded-xl bg-gradient-to-br from-slate-900 to-slate-800 border border-slate-700">
                <div className="text-sm uppercase tracking-wider text-slate-400 mb-2">Your Score</div>
                <div
                  aria-label={`${q.score.percent}%`}
                  className={`story-score text-6xl md:text-7xl font-bold mb-2 ${
                    isSkill ? 'text-white' : q.score.percent >= meta.passingScore ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  <span aria-hidden="true">{shownPercent}%</span>
                </div>
                <div className="text-slate-300">
                  {q.score.correct} of {q.score.total} correct
                  {!isSkill && (
                    <>
                      {' '}·{' '}
                      {meta.passingScoreKind === 'official'
                        ? q.score.percent >= meta.passingScore
                          ? `At or above the exam pass mark (${meta.passingScore}%)`
                          : `Below the exam pass mark (${meta.passingScore}%)`
                        : q.score.percent >= meta.passingScore
                          ? `At or above our ${meta.passingScore}% study-guide line`
                          : `Below our ${meta.passingScore}% study-guide line`}
                    </>
                  )}
                </div>
                <div className="text-sm text-slate-500 mt-2">
                  Time: {Math.floor(q.elapsedSec / 60)}m {q.elapsedSec % 60}s
                </div>
              </div>

              <WeaknessHeatmap
                topics={quiz?.topics || []}
                breakdown={q.topicBreakdown}
                quizSlug={slug}
                onDrillTopic={(t) => {
                  setMode('topic');
                  setTopicSlug(t);
                  setRetryIds(null);
                  startAfterLoad();
                }}
              />

              <section className="bg-slate-900/60 border border-slate-800 rounded-xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <h2 className="text-white font-semibold">Review your answers</h2>
                  <div className="flex gap-1 text-sm" role="group" aria-label="Filter review">
                    {[
                      ['wrong', `Wrong (${wrongIds.length})`],
                      ['all', `All (${q.total})`],
                    ].map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={reviewFilter === key}
                        onClick={() => setReviewFilter(key)}
                        className={`px-3 py-1.5 rounded-lg border ${reviewFilter === key ? 'border-blue-400 bg-blue-500/20 text-white' : 'border-slate-700 text-slate-300'}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                {reviewList.length === 0 && (
                  <p className="text-slate-400 text-sm">
                    {reviewFilter === 'wrong' ? 'Nothing wrong in this attempt.' : 'Nothing to show.'}
                  </p>
                )}
                <ol className="space-y-4">
                  {reviewList.map((qq) => (
                    <li key={qq.id}>
                      <QuestionCard
                        question={qq}
                        answerState={q.answers[qq.id] || { selectedIds: [], submitted: true, correct: false }}
                        onSelect={() => {}}
                        onSubmit={() => {}}
                        showFeedback
                        quizSlug={slug}
                      />
                    </li>
                  ))}
                </ol>
              </section>

              <ShareScoreCard
                quizSlug={slug}
                quizTitle={meta.shortTitle}
                score={q.score.percent}
                correct={q.score.correct}
                total={q.score.total}
              />

              <div className="flex flex-wrap gap-3 justify-center pt-4">
                {wrongIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setRetryIds(wrongIds);
                      setMode('retry');
                      setTopicSlug(null);
                      setReviewFilter('wrong');
                      startAfterLoad();
                    }}
                    className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-medium"
                  >
                    Retry the {wrongIds.length} wrong
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setReviewFilter('wrong');
                    q.start();
                  }}
                  className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium"
                >
                  Retry whole set, reshuffled
                </button>
                <button
                  type="button"
                  onClick={() => {
                    q.reset();
                    setMode(null);
                    setTopicSlug(null);
                    setRetryIds(null);
                  }}
                  className="px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium"
                >
                  Try another mode
                </button>
                <Link
                  to="/practice"
                  className="px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium"
                >
                  Back to all quizzes
                </Link>
              </div>
            </div>
          )}

          {/* Next step, in order — after the quiz/results section, and
              only on the landing/completion states (see showNextStep).
              display:none also drops it from tab order and the a11y
              tree while the quiz runs. */}
          <div className={showNextStep ? undefined : 'hidden'} aria-hidden={!showNextStep || undefined}>
          <nav className="u2t2-ladder" aria-label="Next step, in order">
            <p className="u2t2-kicker">Keep learning</p>
            <h2>Next step, in order</h2>
            <ol>
              {ladderRungs.map((rung) => (
                <li key={rung.href}>
                  <Link to={rung.href}>
                    <span>
                      <span className="u2t2-rung-title">{rung.title}</span>
                      <span className="u2t2-rung-why">{rung.why}</span>
                    </span>
                    <span className="u2t2-chip">{rung.kind}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </nav>

          {/* The one newsletter block, after the quiz/results and ladder.
              Layout/Footer render none, so this is the page's only one. */}
          <div className="mt-14">
            <DarkNewsletterBlock source="practice_detail" />
          </div>
          </div>
        </div>
      </div>
    </>
  );
};

const Stat = ({ label, value }) => (
  <div className="bg-white/10 rounded-lg px-3 py-2">
    <div className="text-xs text-white/70">{label}</div>
    <div className="text-white font-semibold">{value}</div>
  </div>
);

export default PracticeQuizPage;
