// src/pages/PracticeTopicPage.jsx
// SEO page: topic link hub — stems + difficulty + link per question.
// Answers/explanations live solely on each question page so this page
// no longer cannibalises its own questions (28 Dec 2026 indexing fix).

import { Link, Navigate, useParams } from 'react-router-dom';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import { getQuizMeta, getTrackStats } from '@/data/practice';
import { findTopic, questionsForTopic } from '@/data/practice/loadTrack';
import { useLoadedQuiz } from '@/hooks/useLoadedQuiz';
import { TrackLoading, TrackLoadError } from '@/components/practice/TrackLoading';
import { topicBreadcrumbs } from '@/lib/practiceSeo';
import RelatedRail from '@/components/RelatedRail';
import { topicRelated } from '@/lib/relatedLinks';
import DarkNewsletterBlock from '@/components/hybrid/DarkNewsletterBlock';

const PracticeTopicPage = () => {
  const { slug, topicSlug } = useParams();
  const meta = getQuizMeta(slug);
  const stats = getTrackStats(slug);
  const statsTopic = stats?.topics.find((t) => t.slug === topicSlug) || null;
  // Only this track's chunk downloads; header renders instantly from the
  // manifest stats, question stems arrive with the chunk.
  const { quiz, status, retry } = useLoadedQuiz(slug);
  const topic = quiz ? findTopic(quiz, topicSlug) : null;

  if (!meta || !statsTopic) return <Navigate to="/practice" replace />;
  if (quiz && !topic) return <Navigate to={`/practice/${slug}`} replace />;

  const questions = quiz ? questionsForTopic(quiz, topicSlug) : [];
  const crumbs = topicBreadcrumbs(meta, topic || statsTopic);
  const difficultyMix = ['easy', 'medium', 'hard']
    .map((d) => [d, questions.filter((q) => q.difficulty === d).length])
    .filter(([, n]) => n > 0)
    .map(([d, n]) => `${n} ${d}`)
    .join(', ');

  return (
    <>
      <MetaTags
        title={`${statsTopic.name} - ${meta.shortTitle} Study Guide`}
        description={`${topic?.description || statsTopic.name} — ${statsTopic.questionCount} practice questions with answers and explanations for the ${meta.title}.`}
        url={`/practice/${slug}/topics/${topicSlug}`}
        breadcrumbs={crumbs}
      />

      <div className="hub-cream min-h-screen">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
          <div className="mb-6">
            <Breadcrumbs breadcrumbs={crumbs} />
          </div>

          <header className="mb-8">
            <div className="text-xs uppercase tracking-wider text-slate-400 mb-2">
              {meta.shortTitle} · Topic{topic?.weight ? ` · ${topic.weight}% of ${meta.kind === 'skill-drill' ? 'this drill' : 'the exam blueprint'}` : ''}{difficultyMix ? ` · ${difficultyMix}` : ''}
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">{statsTopic.name}</h1>
            {topic?.description && (
              <p className="text-lg text-slate-300">{topic.description}</p>
            )}
            <div className="mt-4 flex flex-wrap gap-2 text-sm">
              <Link
                to={`/practice/${slug}`}
                className="inline-flex items-center px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white"
              >
                Start quiz on {meta.shortTitle}
              </Link>
              <span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300">
                {statsTopic.questionCount} question{statsTopic.questionCount === 1 ? '' : 's'}
              </span>
            </div>
          </header>

          {topic && <div className="mb-8"><RelatedRail related={topicRelated(topic)} variant="paper" heading="Study this topic" /></div>}

          {(topic?.interviewUnits || []).length > 0 && (
            <section className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 mb-8">
              <h2 className="text-white font-semibold mb-2">Say it in the interview</h2>
              <p className="text-sm text-slate-400 mb-3">
                The interview-prep units that cover this topic, with a say-first answer and traps.
              </p>
              <ul className="space-y-2 text-sm">
                {topic.interviewUnits.map((u) => (
                  <li key={`${u.track}#${u.unit}`}>
                    <Link to={`/interview-prep/${u.track}/#${u.unit}`} className="text-blue-300 hover:text-blue-200 underline">
                      {u.title}
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm">
                <Link to={`/practice/${slug}?mode=topic&topic=${topicSlug}`} className="text-blue-300 hover:text-blue-200 underline">
                  Drill just this topic →
                </Link>
              </p>
            </section>
          )}

          <h2 className="text-xl font-bold text-white mb-4">Questions in this topic</h2>
          {!quiz && (status === 'error'
            ? <TrackLoadError onRetry={() => retry().catch(() => {})} />
            : <TrackLoading label="Loading questions in this topic…" />)}
          <ol className="space-y-3">
            {questions.map((q, i) => (
              <li
                key={q.id}
                className="bg-slate-900/80 border border-slate-800 rounded-xl px-5 py-4"
              >
                <div className="text-xs text-slate-500 mb-1">Q{i + 1} · {q.difficulty}{q.source?.startsWith('ai-') && !q.reviewedAt ? ' · AI-assisted · pending human review' : ''}</div>
                <Link
                  to={`/practice/${slug}/q/${q.slug}/`}
                  className="text-base font-semibold text-white leading-snug hover:text-blue-200 underline-offset-4 hover:underline"
                >
                  {q.stem}
                </Link>
              </li>
            ))}
          </ol>

          {quiz && questions.length === 0 && (
            <div className="text-center py-12 text-slate-400">
              No questions yet for this topic. Check back soon.
            </div>
          )}

          {/* The one newsletter block, after the topic questions.
              Layout/Footer render none, so this is the page's only one. */}
          <div className="mt-14">
            <DarkNewsletterBlock source="practice_topic" />
          </div>
        </div>
      </div>
    </>
  );
};

export default PracticeTopicPage;
