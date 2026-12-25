// Drill card in the AC3 ledger system: checkpoint-rule panel, serif
// question, reveal, honest self-rating (rust/outline/ink — one accent).
import { Link } from 'react-router-dom';
import { RATINGS } from '@/lib/interview/bank';
import relatedBySheet from '@/data/interview/relatedBySheet.json';
import RelatedRail from '@/components/RelatedRail';
import InlineBold from '@/components/practice/InlineBold';

const RATING_CLASS = {
  knew: 'ac-rate ac-rate-knew',
  partial: 'ac-rate ac-rate-partial',
  missed: 'ac-rate ac-rate-missed',
};

const DrillCard = ({ item, revealed, onReveal, onRate }) => (
  <article className="ac-drillcard" aria-live="polite">
    <div className="ac-drill-meta">
      <span className="ac-chip">{item.difficulty}</span>
      {item.section && <span className="ac-chip">{item.section}</span>}
      {item.provenance === 'ai-muse-pending-review' && <span className="ac-chip">AI-assisted · pending human review</span>}
      {item.sheetTitle && <span className="ac-chip">{item.sheetTitle}</span>}
    </div>
    <h2>{item.question}</h2>

    {!revealed ? (
      <div className="ac-ctas">
        <button type="button" onClick={onReveal} className="ac-btn ac-btn-primary">
          Show answer <span aria-hidden="true">(Space)</span>
        </button>
      </div>
    ) : (
      <div data-story="mount">
        <div className="ac-drill-answer"><InlineBold text={item.answer} /></div>
        {item.tip && <p className="ac-drill-tip">Tip: <InlineBold text={item.tip} /></p>}
        {item.source && (
          <p className="ac-drill-tip">
            From <Link to={item.source}>{item.sheetTitle}</Link>
          </p>
        )}
        <RelatedRail related={relatedBySheet[item.sheetSlug]} />
        <div className="ac-sec">
          <span className="ac-lab">How well did you know it?</span>
          <div className="ac-ratings">
            {RATINGS.map((r, i) => (
              <button key={r.id} data-story-child style={{ '--story-i': i }} type="button" onClick={() => onRate(r.id)} className={RATING_CLASS[r.id]}>
                {r.label} <span className="ac-key">({r.key})</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    )}
  </article>
);

export default DrillCard;
