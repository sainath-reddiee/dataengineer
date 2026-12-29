// src/components/practice/WeaknessHeatmap.jsx
// Per-topic results with small-sample honesty: a topic with fewer than 4
// answered questions in this attempt is not coloured or percentaged as a
// diagnosis — 0/1 rendered red is noise, not a weak domain. Restudy links
// fire only on a judged topic below 70%, or when the user missed 2+ in a
// topic regardless of sample size (labelled as such).
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useStoryLite } from '@/hooks/useStoryLite';
import RelatedRail from '@/components/RelatedRail';
import { topicRelated } from '@/lib/relatedLinks';
import { MIN_JUDGED, heatmapRows, showRestudy } from '@/lib/practice/heatmap';

const WeaknessHeatmap = ({ topics, breakdown, quizSlug, onDrillTopic }) => {
  const storyRef = useRef(null);
  useStoryLite(storyRef, [topics, breakdown]);
  if (!topics || topics.length === 0) return null;
  const rows = heatmapRows(topics, breakdown);
  return (
    <div ref={storyRef} className="bg-slate-900/80 border border-slate-800 rounded-xl p-6">
      <h3 className="text-white font-semibold mb-1">Performance by Topic</h3>
      <p className="text-xs text-slate-500 mb-4">
        Weakest first. Topics with fewer than {MIN_JUDGED} answered questions are shown as a
        small sample, not a verdict.
      </p>
      <ul data-story="stagger" className="space-y-3">
        {rows.map(({ topic: t, state, correct, total, pct, missed }) => {
          if (state === 'none') {
            return (
              <li key={t.slug} className="flex items-center justify-between text-sm">
                <span className="text-slate-400">{t.name}</span>
                <span className="text-slate-600">No questions answered</span>
              </li>
            );
          }
          const judged = state === 'judged';
          const color = !judged ? 'bg-slate-500' : pct >= 80 ? 'bg-emerald-500' : pct >= 60 ? 'bg-amber-500' : 'bg-rose-500';
          const textColor = !judged ? 'text-slate-400' : pct >= 80 ? 'text-emerald-300' : pct >= 60 ? 'text-amber-300' : 'text-rose-300';
          const restudy = showRestudy({ state, pct, missed });
          return (
            <li key={t.slug}>
              <div className="flex items-center justify-between mb-1.5 text-sm gap-3">
                <Link
                  to={`/practice/${quizSlug}/topics/${t.slug}`}
                  className="text-slate-200 hover:text-blue-300 font-medium"
                >
                  {t.name}
                </Link>
                <span className={`font-mono text-right ${textColor}`}>
                  {correct}/{total}
                  {judged ? ` · ${pct}%` : ' · small sample — too few to judge'}
                </span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                <div className={`h-full ${color} transition-[width] duration-700 ease-out`} style={{ width: `${pct}%` }} />
              </div>
              {!judged && missed < 2 && (
                <p className="text-xs text-slate-500 mt-1">
                  Drill this topic for a clearer read.
                </p>
              )}
              {restudy && (
                <div className="mt-2 space-y-1.5 text-sm">
                  <p className="text-xs uppercase tracking-wider text-slate-500">
                    Restudy{!judged && missed >= 2 ? ` — you missed ${missed} here` : ''}
                  </p>
                  <p className="flex flex-wrap gap-x-4 gap-y-1">
                    {onDrillTopic ? (
                      <button
                        type="button"
                        onClick={() => onDrillTopic(t.slug)}
                        className="text-blue-300 hover:text-blue-200 underline"
                      >
                        Drill this topic
                      </button>
                    ) : (
                      <Link
                        to={`/practice/${quizSlug}?mode=topic&topic=${t.slug}`}
                        className="text-blue-300 hover:text-blue-200 underline"
                      >
                        Drill this topic
                      </Link>
                    )}
                    {(t.interviewUnits || []).map((u) => (
                      <Link
                        key={`${u.track}#${u.unit}`}
                        to={`/interview-prep/${u.track}/#${u.unit}`}
                        className="text-blue-300 hover:text-blue-200 underline"
                      >
                        Interview: {u.title}
                      </Link>
                    ))}
                  </p>
                  <RelatedRail related={topicRelated(t)} variant="paper" heading="Read" />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-4 pt-4 border-t border-slate-800 text-xs text-slate-500">
        Click any topic to study its questions and explanations.
      </div>
    </div>
  );
};

export default WeaknessHeatmap;
