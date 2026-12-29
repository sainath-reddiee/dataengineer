// src/pages/PracticeQuestionPage.jsx
// Deep-linkable single question page - optimized for SEO and LinkedIn shares.
//
// Sole-home rule (28 Dec 2026 indexing fix): this page is the only carrier
// of its answer/explanation/references. The answer block is always in the
// DOM inside a closed native <details> (Check/Reveal opens it) — never
// conditional-rendered away, which is what deleted the explanation from
// the rendered page Google indexes. Topic/track pages link here and do
// not republish the question. SSG shell renders identical content.

import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import BookmarkButton from '@/components/practice/BookmarkButton';
import InlineBold from '@/components/practice/InlineBold';
import { getQuizMeta } from '@/data/practice';
import { findQuestion, findTopic, questionsForTopic } from '@/data/practice/loadTrack';
import { useLoadedQuiz } from '@/hooks/useLoadedQuiz';
import { TrackLoading, TrackLoadError } from '@/components/practice/TrackLoading';
import RelatedRail from '@/components/RelatedRail';
import { topicRelated } from '@/lib/relatedLinks';
import { questionBreadcrumbs, getQuestionLearningResourceSchema } from '@/lib/practiceSeo';
import { practiceQuestionTitle, humanizeQuestionSlug } from '@/lib/practice/questionTitle';
import { questionNeighbours } from '@/lib/practice/relatedQuestions';
import {
  GLOSSARY_COLLISION_SLUGS,
  questionPosition,
  questionContextLine,
  questionMetaDescription,
  explanationSegments,
  referenceLabel,
} from '@/lib/practice/questionPageData';

const PracticeQuestionPage = () => {
  const { slug, questionSlug } = useParams();
  const meta = getQuizMeta(slug);
  // Only this track's chunk downloads (25-93 KB gzip), not the full bank.
  // The SSG shell already carries the sole-home answer/explanation for
  // crawlers; this loading state is the brief client-side gap.
  const { quiz, status, retry } = useLoadedQuiz(slug);
  const question = quiz ? findQuestion(quiz, questionSlug) : null;
  // Closed-book first: the answer sits in a closed disclosure until the
  // reader checks a selection or explicitly reveals it.
  const [selectedIds, setSelectedIds] = useState([]);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    setSelectedIds([]);
    setRevealed(false);
  }, [slug, questionSlug]);

  if (!meta) return <Navigate to="/practice" replace />;
  if (quiz && !question) return <Navigate to={`/practice/${slug}`} replace />;
  if (!quiz || !question) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
          <p className="text-sm uppercase tracking-wider text-slate-400 mb-4">{meta.shortTitle} practice question</p>
          {status === 'error'
            ? <TrackLoadError onRetry={() => retry().catch(() => {})} />
            : <TrackLoading label="Loading this question…" />}
        </div>
      </div>
    );
  }

  const topic = findTopic(quiz, question.topicSlug);
  const topicQuestions = questionsForTopic(quiz, question.topicSlug);
  const { prev, next, related } = questionNeighbours(topicQuestions, question);
  const title = practiceQuestionTitle(meta, question);
  const description = questionMetaDescription(meta, topic, question);
  const crumbs = questionBreadcrumbs(meta, topic, question, humanizeQuestionSlug(question.slug));
  const qSchema = getQuestionLearningResourceSchema(meta, topic, question, title, description);
  const answerText = question.options
    .filter((o) => question.correctIds.includes(o.id))
    .map((o) => `${o.id.toUpperCase()}. ${o.text}`)
    .join('; ');

  const isMulti = question.type === 'multi';
  const toggleOption = (id) => {
    if (revealed) return;
    setSelectedIds((prevIds) => (isMulti
      ? (prevIds.includes(id) ? prevIds.filter((x) => x !== id) : [...prevIds, id])
      : [id]));
  };
  const answeredCorrectly = revealed
    && selectedIds.length === question.correctIds.length
    && question.correctIds.every((id) => selectedIds.includes(id));

  return (
    <>
      <MetaTags
        title={title}
        description={description}
        url={`/practice/${slug}/q/${questionSlug}`}
        breadcrumbs={crumbs}
      />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(qSchema)}</script>
      </Helmet>

      <div className="hub-cream min-h-screen">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
          <div className="mb-6">
            <Breadcrumbs breadcrumbs={crumbs} />
          </div>

          <p className="text-sm text-slate-400 mb-3">
            {questionContextLine(meta, topic, question, questionPosition(topicQuestions, question))}
          </p>

          <div className="flex items-center justify-between gap-3 text-xs uppercase tracking-wider text-slate-400 mb-3">
            <div className="flex gap-2">
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
                {meta.shortTitle}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
                {question.difficulty}
              </span>
              {question.source?.startsWith('ai-') && !question.reviewedAt && (
                <span className="px-2 py-0.5 rounded bg-amber-900/40 border border-amber-700/60 text-amber-200 normal-case tracking-normal" title="AI-assisted question, validator-checked against official docs; human review pending. Report errors via Contact.">
                  AI-assisted · pending human review
                </span>
              )}
              {question.reviewedAt && (
                <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 normal-case tracking-normal">
                  Human-reviewed {String(question.reviewedAt).slice(0, 10)}
                </span>
              )}
            </div>
            <BookmarkButton quizSlug={slug} questionId={question.id} />
          </div>

          <article className="bg-slate-900/80 border border-slate-800 rounded-xl p-6 md:p-8">
            <h1 className="text-xl md:text-2xl font-bold text-white leading-snug mb-6">
              {question.stem}
            </h1>

            <p className="text-sm text-slate-400 mb-3">
              {isMulti ? 'Select every option that applies, then check your answer.' : 'Pick an answer, then check it — nothing is spoiled below.'}
            </p>
            <ul
              className="space-y-2 mb-6"
              role={isMulti ? 'group' : 'radiogroup'}
              aria-label={isMulti ? 'Answer options — select all that apply' : 'Answer options — select one'}
            >
              {question.options.map((o) => {
                const correct = question.correctIds.includes(o.id);
                const selected = selectedIds.includes(o.id);
                const tone = revealed && correct
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-100'
                  : revealed && selected
                    ? 'border-rose-500 bg-rose-500/10 text-rose-100'
                    : selected
                      ? 'border-blue-500 bg-blue-500/10 text-white'
                      : 'border-slate-700 bg-slate-800/40 text-slate-300 hover:border-slate-500';
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      role={isMulti ? 'checkbox' : 'radio'}
                      aria-checked={selected}
                      disabled={revealed}
                      onClick={() => toggleOption(o.id)}
                      className={`w-full px-4 py-3 rounded-lg border text-left transition-colors ${tone} ${revealed ? 'cursor-default' : 'cursor-pointer'}`}
                    >
                      <span className="font-mono text-xs opacity-60 mr-2">{o.id.toUpperCase()}.</span>
                      {o.text}
                      {revealed && correct && <span className="ml-2 text-xs font-semibold">✓ Correct answer</span>}
                      {revealed && selected && !correct && <span className="ml-2 text-xs font-semibold">✗ Your pick</span>}
                    </button>
                  </li>
                );
              })}
            </ul>

            {!revealed ? (
              <div className="flex flex-wrap items-center gap-3 mb-8">
                <button
                  type="button"
                  disabled={selectedIds.length === 0}
                  onClick={() => setRevealed(true)}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-medium transition-colors"
                >
                  Check answer
                </button>
                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition-colors"
                >
                  Reveal answer
                </button>
                {selectedIds.length === 0 && (
                  <span className="text-sm text-slate-500">Select an option to check it, or reveal the answer directly.</span>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 mb-8" aria-live="polite">
                <span className={`text-sm font-semibold ${selectedIds.length === 0 ? 'text-slate-300' : answeredCorrectly ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {selectedIds.length === 0
                    ? 'Answer revealed.'
                    : answeredCorrectly ? 'Correct.' : 'Not quite — the correct answer is marked above.'}
                </span>
                <button
                  type="button"
                  onClick={() => { setSelectedIds([]); setRevealed(false); }}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition-colors"
                >
                  Try again
                </button>
              </div>
            )}

            {/* Always in the DOM; the disclosure only controls visibility.
                Toggling the summary syncs the revealed state. */}
            <details
              open={revealed}
              onToggle={(e) => setRevealed(e.currentTarget.open)}
              className="border-t border-slate-800 pt-4"
            >
              <summary className="cursor-pointer text-sm font-medium text-blue-300 hover:text-blue-200">
                Reveal answer &amp; explanation
              </summary>
              <section className="mt-4">
                <p className="text-slate-100 font-semibold mb-4">Answer: {answerText}</p>
                {explanationSegments(question.explanation).map((segment, i) => (
                  <div key={i} className="mb-4">
                    {segment.heading
                      ? <h3 className="text-sm uppercase tracking-wider text-slate-400 mb-2">{segment.heading}</h3>
                      : (i === 0 && <h2 className="text-sm uppercase tracking-wider text-slate-400 mb-2">Explanation</h2>)}
                    {segment.paragraphs.map((p, j) => (
                      <p key={j} className="text-slate-200 leading-relaxed mb-3">
                        <InlineBold text={p} />
                      </p>
                    ))}
                  </div>
                ))}
              </section>
            </details>

            {question.references?.length > 0 && (
              <section className="mt-6 pt-6 border-t border-slate-800">
                <h2 className="text-sm uppercase tracking-wider text-slate-400 mb-2">References</h2>
                <ul className="space-y-1 text-sm">
                  {question.references.map((r) => {
                    const { label, internal, href } = referenceLabel(r, humanizeQuestionSlug);
                    return (
                      <li key={r}>
                        {internal ? (
                          <Link to={href} className="text-blue-300 hover:text-blue-200 underline">{label}</Link>
                        ) : (
                          <a href={href} target="_blank" rel="noopener noreferrer" className="text-blue-300 hover:text-blue-200 underline">{label}</a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {GLOSSARY_COLLISION_SLUGS.has(question.slug) && (
              <p className="mt-6 text-sm text-slate-400">
                Definition:{' '}
                <Link to={`/glossary/${question.slug}/`} className="text-blue-300 hover:text-blue-200 underline">
                  {humanizeQuestionSlug(question.slug)} (glossary)
                </Link>
                {' '}— what the term means, versus this question testing it.
              </p>
            )}
          </article>

          <RelatedRail related={topicRelated(topic)} variant="paper" heading="Study this topic" />

          {related.length > 0 && (
            <nav aria-label="Related practice questions" className="mt-6">
              <h2 className="text-sm uppercase tracking-wider text-slate-400 mb-2">Related practice questions</h2>
              <ul className="space-y-1.5 text-sm">
                {related.map((q) => (
                  <li key={q.slug}>
                    <Link to={`/practice/${slug}/q/${q.slug}/`} className="text-blue-300 hover:text-blue-200 underline">
                      {humanizeQuestionSlug(q.slug)}{q.difficulty ? ` (${q.difficulty})` : ''}
                    </Link>
                  </li>
                ))}
              </ul>
              {(prev || next) && (
                <p className="mt-3 text-sm text-slate-400">
                  {prev && (
                    <>Previous:{' '}
                      <Link to={`/practice/${slug}/q/${prev.slug}/`} className="text-blue-300 hover:text-blue-200 underline">
                        {humanizeQuestionSlug(prev.slug)}{prev.difficulty ? ` (${prev.difficulty})` : ''}
                      </Link>
                    </>
                  )}
                  {prev && next && ' · '}
                  {next && (
                    <>Next:{' '}
                      <Link to={`/practice/${slug}/q/${next.slug}/`} className="text-blue-300 hover:text-blue-200 underline">
                        {humanizeQuestionSlug(next.slug)}{next.difficulty ? ` (${next.difficulty})` : ''}
                      </Link>
                    </>
                  )}
                </p>
              )}
            </nav>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to={`/practice/${slug}`}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium"
            >
              Take the full {meta.shortTitle} quiz →
            </Link>
            <Link
              to={`/practice/${slug}/topics/${question.topicSlug}`}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              More {topic?.name || question.topicSlug.replace(/-/g, ' ')} questions
            </Link>
          </div>
        </div>
      </div>
    </>
  );
};

export default PracticeQuestionPage;
