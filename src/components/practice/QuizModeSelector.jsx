// src/components/practice/QuizModeSelector.jsx
// Instant-feedback modes only. The one timed entry point is the mock-exam
// page (lengths, navigator, flags, review, resume) — there is no second
// "Exam Mode" here; two timed modes with different names was the confusion
// the Batch A honesty pass removed.
import { GraduationCap, Target, Bookmark } from 'lucide-react';

const MODES = [
  {
    key: 'practice',
    label: 'Practice Mode',
    icon: GraduationCap,
    description: 'Instant feedback after each question with detailed explanations. No timer. Best for learning.',
    color: 'from-blue-500 to-indigo-600',
  },
  {
    key: 'topic',
    label: 'Topic Drill',
    icon: Target,
    description: 'Focus on one topic. Great for weak areas identified in previous attempts.',
    color: 'from-emerald-500 to-teal-600',
  },
  {
    key: 'review',
    label: 'Review Bookmarks',
    icon: Bookmark,
    description: 'Review questions you bookmarked to study later.',
    color: 'from-amber-500 to-orange-600',
  },
];

const QuizModeSelector = ({ onSelect, availableModes = ['practice', 'topic', 'review'], bookmarkCount = 0 }) => {
  const modes = MODES.filter((m) => availableModes.includes(m.key));
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {modes.map((m) => {
        const Icon = m.icon;
        const isReview = m.key === 'review';
        const disabled = isReview && bookmarkCount === 0;
        const description = isReview
          ? disabled
            ? 'No bookmarks yet — tap the bookmark icon on any question during practice, then come back here to review it.'
            : `${bookmarkCount} bookmarked question${bookmarkCount === 1 ? '' : 's'} to review.`
          : m.description;
        const descriptionId = `quiz-mode-${m.key}-description`;
        return (
          <button
            key={m.key}
            type="button"
            disabled={disabled}
            aria-describedby={descriptionId}
            title={disabled ? 'No bookmarked questions yet' : undefined}
            onClick={() => onSelect(m.key)}
            className="group text-left bg-slate-900/80 border border-slate-800 hover:border-slate-600 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-slate-800 rounded-xl p-5 transition-all hover:-translate-y-0.5 disabled:hover:translate-y-0"
          >
            <div className={`inline-flex p-2.5 rounded-lg bg-gradient-to-br ${m.color} text-white mb-3`}>
              <Icon className="w-5 h-5" />
            </div>
            <h3 className="text-white font-semibold mb-1 group-hover:text-blue-300 transition-colors">
              {m.label}
            </h3>
            <p id={descriptionId} className="text-sm text-slate-400 leading-relaxed">{description}</p>
            {disabled && (
              <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-amber-300/80">
                0 bookmarked · unavailable until you bookmark a question
              </p>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default QuizModeSelector;
