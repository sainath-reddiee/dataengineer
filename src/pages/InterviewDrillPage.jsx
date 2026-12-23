// src/pages/InterviewDrillPage.jsx
// Drill mode: one question at a time, reveal, rate yourself, and the rating
// schedules the next review (SM-2). Keyboard-first.
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import MetaTags from '@/components/SEO/MetaTags';
import DrillCard from '@/components/interview/DrillCard';
import ShortcutHelp from '@/components/interview/ShortcutHelp';
import { cheatsheets } from '@/data/cheatsheetData';
import ownerQuestions from '@/data/interview/questions.json';
import { buildBank, filterBank, srsStatus } from '@/lib/interview/bank';
import { TRACKS_DATA } from '@/data/interview/tracks';
import questionTypes from '@/data/sectionsRevamp/interviewQuestionTypes.json';
import { SRS_NAMESPACE, useInterviewDrill } from '@/hooks/useInterviewDrill';
import { useQuizStore } from '@/hooks/useQuizStore';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { Mast, Segs, Stats } from '@/components/interview/Ac3Bits';

const FILTER_KEYS = ['stack', 'sheet', 'level', 'type', 'status', 'q', 'answers'];

const Drill = ({ items, includeLearning, bankQuery }) => {
  const d = useInterviewDrill(items, { includeLearning });
  const [help, setHelp] = useState(false);

  useKeyboardShortcuts({
    Space: () => d.current && !d.revealed && d.reveal(),
    Enter: () => d.current && !d.revealed && d.reveal(),
    1: () => d.revealed && d.rate('knew'),
    2: () => d.revealed && d.rate('partial'),
    3: () => d.revealed && d.rate('missed'),
    j: () => d.next(),
    ArrowRight: () => d.next(),
    k: () => d.prev(),
    ArrowLeft: () => d.prev(),
    '?': () => setHelp((h) => !h),
  });

  if (d.queue.length === 0) {
    return (
      <div className="ac-drillcard">
        <p className="ac-kicker">Checkpoint clear</p>
        <h2>Nothing due right now</h2>
        <p className="ac-drill-tip">Every question in this set is scheduled for later. Come back when reviews are due, or go through all of them again.</p>
        <div className="ac-ctas">
          <Link to={`/interview-prep/drill?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(bankQuery)), all: '1' })}`} className="ac-btn ac-btn-primary">
            Drill all of them
          </Link>
          <Link to={`/interview-prep/questions${bankQuery ? `?${bankQuery}` : ''}`} className="ac-btn ac-btn-plain">
            Back to the question bank
          </Link>
        </div>
      </div>
    );
  }

  if (d.finished) {
    return (
      <div className="ac-drillcard">
        <p className="ac-kicker">Checkpoint clear</p>
        <h2>Session done</h2>
        <p className="ac-drill-tip">
          Knew {d.summary.knew}, partly {d.summary.partial}, missed {d.summary.missed}. Missed questions come back tomorrow;
          the ones you knew come back later and later.
        </p>
        <div className="ac-ctas">
          <Link to={`/interview-prep/questions${bankQuery ? `?${bankQuery}` : ''}`} className="ac-btn ac-btn-primary">
            Back to the question bank
          </Link>
          <Link to="/roadmaps" className="ac-btn ac-btn-plain">Role roadmaps</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="ac-progressline">
        <span className="ac-pcount">Question <b>{d.idx + 1}</b> of {d.queue.length}</span>
        <Segs fractions={Array.from({ length: Math.min(d.queue.length, 24) }, (_, i) => (
          i < Math.ceil(((d.idx + 1) / d.queue.length) * Math.min(d.queue.length, 24)) ? 1 : 0
        ))} />
        <button type="button" onClick={() => setHelp((h) => !h)} aria-expanded={help}>
          Keyboard shortcuts (?)
        </button>
      </div>
      {help && <div className="mb-4"><ShortcutHelp /></div>}
      <DrillCard item={d.current} revealed={d.revealed} onReveal={d.reveal} onRate={d.rate} />
      <div className="ac-drill-nav">
        <button type="button" onClick={d.prev} disabled={d.idx === 0}>&larr; Previous</button>
        <button type="button" onClick={d.next}>Skip &rarr;</button>
      </div>
    </>
  );
};

const InterviewDrillPage = () => {
  const [params] = useSearchParams();
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || undefined]));
  const bankQuery = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
  const includeLearning = params.get('all') === '1';
  const { getSRS } = useQuizStore();
  const items = useMemo(() => {
    const bank = buildBank(cheatsheets, ownerQuestions, TRACKS_DATA)
      .map((item) => ({ ...item, questionType: questionTypes[item.id] || null }));
    const matched = filterBank(bank, filters);
    const statuses = (filters.status || '').split(',').filter(Boolean);
    if (!statuses.length) return matched;
    const srs = getSRS(SRS_NAMESPACE);
    return matched.filter((item) => statuses.includes(srsStatus(srs[item.id])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bankQuery]);

  return (
    <>
      <MetaTags
        title="Interview Drill"
        description="Drill data engineering interview questions one at a time with self-rating and spaced repetition."
        url="/interview-prep/drill"
      />
      <div className="px-4 pb-16 pt-6 sm:px-6">
        <div className="mx-auto max-w-4xl">
          <div className="ac-page">
            <section className="ac-hero">
              <Mast left="Interview prep · Drill" right="Spaced repetition · SM-2" />
              <div className="ac-hero-main">
                <h1>Interview drill, <em>closed-book</em></h1>
                <p className="ac-stand">
                  Answer in your head (or out loud), reveal, then rate yourself honestly.
                  Due reviews come first, then new questions.
                </p>
                <div className="ac-ctas">
                  <Link to={`/interview-prep/questions${bankQuery ? `?${bankQuery}` : ''}`} className="ac-btn ac-btn-plain">
                    &larr; Question bank
                  </Link>
                  <Link to="/interview-prep" className="ac-btn ac-btn-plain">All tracks</Link>
                </div>
              </div>
              <Stats items={[
                { value: items.length, label: 'questions in this set' },
                { value: 'Due', label: 'reviews first' },
                { value: '1 / 2 / 3', label: 'knew · partly · missed' },
                { value: 'Local', label: 'schedule in your browser' },
              ]} />
            </section>
            <Drill key={`${bankQuery}|${includeLearning}`} items={items} includeLearning={includeLearning} bankQuery={bankQuery} />
          </div>
        </div>
      </div>
    </>
  );
};

export default InterviewDrillPage;
