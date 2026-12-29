// src/components/practice/MockLengthPicker.jsx
// Length cards computed from the bank (getMockLengths dedupes collapsed
// plans), showing delivered question count and time.
import { getMockLengths, getMockPlan } from '@/lib/practice/mockExam';

const minutes = (sec) => `${Math.round(sec / 60)} min`;

const MockLengthPicker = ({ meta, poolSize, onPick, disabled = false }) => (
  <ul className="grid grid-cols-1 md:grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
    {getMockLengths(meta, poolSize).map((len) => {
      const plan = getMockPlan(meta, poolSize, len.id);
      return (
        <li key={len.id}>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onPick(len.id)}
            className="w-full h-full text-left bg-slate-800/60 hover:bg-slate-800 border border-slate-700 hover:border-blue-400 disabled:opacity-50 disabled:cursor-wait rounded-lg p-4 transition-colors"
          >
            <div className="text-white font-semibold">{len.label}</div>
            <div className="text-sm text-slate-400 mt-1">{len.blurb}</div>
            <div className="mt-3 font-mono text-sm text-blue-200">
              {plan.count} questions · {minutes(plan.timeLimitSec)}
            </div>
          </button>
        </li>
      );
    })}
  </ul>
);

export default MockLengthPicker;
