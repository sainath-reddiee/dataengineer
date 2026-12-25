// src/components/practice/QuestionCard.jsx
import { useEffect, useRef } from 'react';
import { Check, X, Circle, CheckSquare, Square } from 'lucide-react';
import { answerFeedback } from '@/motion/feedback';
import BookmarkButton from './BookmarkButton';
import InlineBold from './InlineBold';

/**
 * Renders a single question with radio/checkbox options.
 * Shows correct/incorrect feedback after submit (in practice mode).
 */
const QuestionCard = ({
  question,
  answerState, // { selectedIds: [], submitted: bool, correct: bool } | null
  onSelect,
  onSubmit,
  showFeedback = true, // false in exam mode
  quizSlug,
  hideSubmit = false, // mock exams submit once at the end
}) => {
  const listRef = useRef(null);
  const bannerRef = useRef(null);
  const prevSubmitted = useRef(!!answerState?.submitted);
  const submittedNow = !!answerState?.submitted;
  useEffect(() => {
    // Animate only the submitted false->true transition: review list and
    // mock exams (showFeedback=false) never pop/shake/buzz.
    if (submittedNow && !prevSubmitted.current && showFeedback && question) {
      const btns = listRef.current?.querySelectorAll('button') || [];
      let buzzed = false; // one haptic per answer, however many options
      question.options.forEach((opt, i) => {
        const isSel = (answerState?.selectedIds || []).includes(opt.id);
        const isCorr = question.correctIds.includes(opt.id);
        if (isSel && !isCorr) { answerFeedback(btns[i], false, buzzed); buzzed = true; }
        else if (isCorr) {
          answerFeedback(btns[i], true, buzzed || !answerState.correct);
          if (answerState.correct) buzzed = true;
        }
      });
      bannerRef.current?.classList.add('qm-feedback');
    }
    prevSubmitted.current = submittedNow;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submittedNow]);
  if (!question) return null;

  const isMulti = question.type === 'multi';
  const selectedIds = new Set(answerState?.selectedIds || []);
  const submitted = !!answerState?.submitted;
  const correctSet = new Set(question.correctIds);

  const getOptionState = (opt) => {
    if (!submitted || !showFeedback) {
      return selectedIds.has(opt.id) ? 'selected' : 'idle';
    }
    const isSelected = selectedIds.has(opt.id);
    const isCorrect = correctSet.has(opt.id);
    if (isCorrect) return 'correct';
    if (isSelected && !isCorrect) return 'incorrect';
    return 'idle';
  };

  const optionClasses = (state) => {
    switch (state) {
      case 'correct':
        return 'border-emerald-500 bg-emerald-500/10 text-emerald-100';
      case 'incorrect':
        return 'border-rose-500 bg-rose-500/10 text-rose-100';
      case 'selected':
        return 'border-blue-500 bg-blue-500/10 text-white';
      default:
        return 'border-slate-700 bg-slate-800/40 text-slate-200 hover:border-slate-500 hover:bg-slate-800';
    }
  };

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-6 md:p-8">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-400">
          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
            {question.difficulty}
          </span>
          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
            {isMulti ? 'Multi-select' : question.type === 'truefalse' ? 'True/False' : 'Single answer'}
          </span>
          {question.source?.startsWith('ai-') && !question.reviewedAt && (
            <span className="px-2 py-0.5 rounded bg-amber-900/40 border border-amber-700/60 text-amber-200 normal-case tracking-normal" title="AI-assisted question, validator-checked against official docs; human review pending. Report errors via Contact.">
              AI-assisted · pending human review
            </span>
          )}
        </div>
        {quizSlug && <BookmarkButton quizSlug={quizSlug} questionId={question.id} />}
      </div>

      <h2 className="text-lg md:text-xl font-semibold text-white mb-6 leading-snug whitespace-pre-wrap">
        {question.stem}
      </h2>

      <ul
        ref={listRef}
        className="space-y-3"
        role={isMulti ? 'group' : 'radiogroup'}
        aria-label={isMulti ? 'Answer options — select all that apply' : 'Answer options — select one'}
        onKeyDown={(e) => {
          if (!['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
          const btns = [...(listRef.current?.querySelectorAll('button:not(:disabled)') || [])];
          const i = btns.indexOf(document.activeElement);
          if (i < 0 || !btns.length) return;
          e.preventDefault();
          const next = e.key === 'Home' ? 0
            : e.key === 'End' ? btns.length - 1
            : (i + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1) + btns.length) % btns.length;
          btns[next].focus();
        }}
      >
        {question.options.map((opt) => {
          const state = getOptionState(opt);
          const Icon =
            state === 'correct' ? Check : state === 'incorrect' ? X : isMulti ? (selectedIds.has(opt.id) ? CheckSquare : Square) : Circle;
          return (
            <li key={opt.id}>
              <button
                type="button"
                role={isMulti ? 'checkbox' : 'radio'}
                aria-checked={selectedIds.has(opt.id)}
                onClick={() => !submitted && onSelect(question.id, opt.id, isMulti)}
                disabled={submitted}
                className={`w-full text-left flex items-start gap-3 border rounded-lg px-4 py-3 transition-colors ${optionClasses(state)} ${submitted ? 'cursor-default' : 'cursor-pointer'}`}
              >
                <Icon className="w-5 h-5 mt-0.5 shrink-0" aria-hidden />
                <span className="flex-1 whitespace-pre-wrap">{opt.text}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {!hideSubmit && (
        <div className="mt-6 flex min-h-10 justify-end">
          {!submitted && (
            <button
              type="button"
              onClick={() => onSubmit(question.id)}
              disabled={selectedIds.size === 0}
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-400 text-white font-medium transition-colors"
            >
              Submit
            </button>
          )}
        </div>
      )}

      {/* Reserved feedback space: answering rises into geometry that is
          already on the page, so the explanation never shifts layout.
          The placeholder carries no answer content (nothing to leak). */}
      {showFeedback && !hideSubmit && !submitted && (
        <div
          aria-hidden="true"
          className="mt-6 flex min-h-[8.5rem] items-center justify-center rounded-lg border border-dashed border-slate-700/70 p-4 md:min-h-[7rem]"
        >
          <span className="text-sm text-slate-500">Explanation appears here after you answer.</span>
        </div>
      )}

      {submitted && showFeedback && (
        <div
          ref={bannerRef}
          className={`mt-6 min-h-[8.5rem] rounded-lg border p-4 md:min-h-[7rem] ${answerState.correct ? 'border-emerald-600/50 bg-emerald-900/20' : 'border-rose-600/50 bg-rose-900/20'}`}
        >
          <div className={`text-sm font-semibold mb-2 ${answerState.correct ? 'text-emerald-300' : 'text-rose-300'}`}>
            {answerState.correct ? 'Correct' : 'Incorrect'}
          </div>
          <div className="text-slate-200 leading-relaxed whitespace-pre-wrap"><InlineBold text={question.explanation} /></div>
          {question.references?.length > 0 && (
            <div className="mt-3 text-sm">
              <div className="text-slate-400 mb-1">References:</div>
              <ul className="list-disc list-inside space-y-1">
                {question.references.map((r) => (
                  <li key={r}>
                    <a
                      href={r}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-300 hover:text-blue-200 underline break-all"
                    >
                      {r}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default QuestionCard;
