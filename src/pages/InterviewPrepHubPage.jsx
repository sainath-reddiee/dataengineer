// Interview Prep Hub — track chooser for the full interview system:
// per-stack tracks (say-as-is core, traps, worked proof, drills), question
// bank, spaced-repetition drill, system-design scenarios, behavioural/STAR
// and the India hiring layer. Cream/rust editorial system.
import { Link } from 'react-router-dom';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import Newsletter from '@/components/Newsletter';
import { TRACKS_DATA, unitCount } from '@/data/interview/tracks';
import { getCanonicalUrl } from '@/lib/seoConfig';

const GROUPS = ['Wedge — own these', 'Core stack', 'Adjacent — JD depth', 'Rounds that decide seniority'];

const FAQ = [
  {
    q: 'How do I use these interview tracks?',
    a: 'Pick the stack your target JD names. Each track is scoped the way interviewers actually ask: a say-first line, a 60-second expansion ending in a number, config or failure mode, worked proof, the wrong answer, and the follow-ups that get chained next. Work the blocks aloud, then drill the same questions closed-book.',
  },
  {
    q: 'What is the difference between tracks, cheat sheets, the question bank and drills?',
    a: 'Track = the prep system for one stack. Cheat sheet = the scan-ready answer sheet underneath it. Question bank = every stem in one filterable place with hidden answers. Drill = spaced repetition, one question at a time, scheduled by how honestly you rate yourself. Articles go deepest on single topics.',
  },
  {
    q: 'I have an interview in a week. Where do I start?',
    a: 'SQL track first — every loop has a SQL round — then your warehouse track (Snowflake for most roles here), then the 7-day plan on each track page. Finish with two system-design scenarios and your STAR stories out loud, and skim the India hiring layer before any offer conversation.',
  },
  {
    q: 'Are the Python, AWS and Spark/Kafka tracks production claims?',
    a: 'No, and they say so on the page. Snowflake, dbt, SQL, Airflow and data-quality tracks are written from production work. Python API ingestion and AWS are lab-labelled; Spark, Kafka and Databricks are decision-level — enough to reason out loud and not fail a screen, never dressed up as ownership.',
  },
  {
    q: 'How should I handle offers and notice periods in India?',
    a: 'Compare guaranteed monthly in-hand, not CTC: fixed vs variable payout cycle and prorating, benefits, joining-bonus clawback, notice buyout. The India hiring layer walks the component maths with clearly hypothetical numbers, GCC vs services vs product role shapes, and why you never resign on a verbal.',
  },
];

export default function InterviewPrepHubPage() {
  const crumbs = [
    { name: 'Home', url: getCanonicalUrl('/') },
    { name: 'Interview Prep', url: getCanonicalUrl('/interview-prep') },
  ];
  const faqSchema = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
  const itemListSchema = {
    '@context': 'https://schema.org', '@type': 'ItemList', name: 'Data Engineering Interview Tracks',
    itemListElement: TRACKS_DATA.map((t, i) => ({
      '@type': 'ListItem', position: i + 1,
      url: getCanonicalUrl(`/interview-prep/${t.track}`), name: `${t.title} interview prep track`,
    })),
  };

  return (
    <>
      <MetaTags
        title="Data Engineering Interview Prep — Tracks for Snowflake, dbt, SQL, Airflow & More"
        description="Interview prep tracks scoped the way JDs actually ask: say-as-is answers, traps, worked proof and drills across Snowflake, dbt, SQL, Airflow, Python, modelling, AWS, Spark/Kafka, system design, behavioural and India hiring."
        url="/interview-prep"
        breadcrumbs={crumbs}
        faqSchema={faqSchema}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }} />
      <div className="px-4 pb-16 pt-10 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs breadcrumbs={crumbs} />
          <header className="mt-4 max-w-3xl">
            <p className="kicker mb-3">Interview prep system</p>
            <h1 className="font-serif text-[34px] font-semibold leading-tight text-ink sm:text-[44px]">Data engineering interview prep, track by track</h1>
            <p className="mt-3 text-[17px] leading-relaxed text-ink-muted">
              Not a question dump. Each track is built from what working data-engineer JDs actually ask:
              the line you say first, the 60-second expansion that ends in a number or a failure mode,
              worked proof, the wrong answer that sinks people, and the follow-ups chained next —
              wired to drills so the answers survive a live round.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/interview-prep/questions" className="inline-flex min-h-11 items-center rounded-lg bg-rust-600 px-5 text-sm font-medium text-paper-50 hover:bg-rust-500">Question bank →</Link>
              <Link to="/interview-prep/drill" className="inline-flex min-h-11 items-center rounded-lg border border-rust-500 px-5 text-sm font-medium text-rust-600 hover:bg-paper-100">Drill with spaced repetition →</Link>
              <Link to="/practice" className="inline-flex min-h-11 items-center rounded-lg border border-paper-500 px-5 text-sm font-medium text-ink hover:bg-paper-100">Practice tests</Link>
            </div>
          </header>

          {GROUPS.map((group) => (
            <section key={group} className="mt-14">
              <div className="border-t-2 border-rust-500 pt-5">
                <h2 className="font-serif text-[28px] font-semibold text-ink">{group}</h2>
              </div>
              <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {TRACKS_DATA.filter((t) => t.meta.group === group).map((t) => (
                  <article key={t.track} className="flex flex-col rounded-xl border border-paper-500 bg-paper-50 p-5 hover:border-rust-500">
                    <p className="kicker">{unitCount(t) > 0 ? `${unitCount(t)} core questions & scenarios` : 'Hiring layer'}</p>
                    <h3 className="mt-2 font-serif text-[22px] font-semibold leading-snug text-ink">
                      <Link to={`/interview-prep/${t.track}/`} className="hover:text-rust-600">{t.title} track</Link>
                    </h3>
                    <p className="mt-2 flex-1 text-[15px] leading-relaxed text-ink-muted">{t.tagline}</p>
                    {(t.blocks || []).length > 0 && (
                      <p className="mt-3 text-sm leading-relaxed text-ink-body">{t.blocks.map((b) => b.title).join(' · ')}</p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
                      <Link to={`/interview-prep/${t.track}/`} className="text-rust-600 underline">Open track →</Link>
                      {unitCount(t) > 0 && <Link to={`/interview-prep/drill?stack=${t.track}`} className="text-rust-600 underline">Drill</Link>}
                      {(t.meta.practice || []).slice(0, 1).map((p) => (
                        <Link key={p.slug} to={`/practice/${p.slug}`} className="text-rust-600 underline">{p.label}</Link>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}

          <section className="mt-16 grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-paper-500 bg-paper-50 p-6">
              <h2 className="font-serif text-[24px] font-semibold text-ink">The combined loop, in order</h2>
              <p className="mt-3 leading-relaxed text-ink-body">
                Most Snowflake + dbt + Airflow loops run SQL first, then stack depth, then system design,
                then behavioural. Sequence it the same way: <Link to="/interview-prep/sql/" className="text-rust-600 underline">SQL patterns</Link>,{' '}
                <Link to="/interview-prep/dbt/" className="text-rust-600 underline">dbt production questions</Link>,{' '}
                <Link to="/interview-prep/snowflake/" className="text-rust-600 underline">Snowflake cost, CDC and governance blocks</Link>,{' '}
                <Link to="/interview-prep/system-design/" className="text-rust-600 underline">two worked scenarios</Link>,{' '}
                <Link to="/interview-prep/behavioural/" className="text-rust-600 underline">STAR stories with numbers</Link>.
                Each track page carries a 7-day and a 30-day plan that sequences its own blocks and drills.
              </p>
            </div>
            <div className="rounded-xl border border-paper-500 bg-paper-50 p-6">
              <h2 className="font-serif text-[24px] font-semibold text-ink">Honest depth, labelled</h2>
              <p className="mt-3 leading-relaxed text-ink-body">
                Snowflake, dbt, SQL, Airflow and data-quality answers come from production pipelines.
                Python API ingestion and AWS are lab-labelled; Spark, Kafka and Databricks are decision-level.
                Counts on this page are the real core units in each track — no padded question counts,
                and every answer names a failure mode, a config, or a number.
              </p>
              <p className="mt-3 leading-relaxed text-ink-body">
                Underneath the tracks: <Link to="/cheatsheets/category/interview/" className="text-rust-600 underline">interview cheat sheets</Link> for
                scan-ready revision, <Link to="/articles" className="text-rust-600 underline">articles</Link> for deep dives,{' '}
                <Link to="/concepts" className="text-rust-600 underline">concepts</Link> for production decisions, and{' '}
                <Link to="/tools" className="text-rust-600 underline">tools</Link> you can run during prep.
              </p>
            </div>
          </section>

          <section className="mt-16 max-w-3xl">
            <h2 className="font-serif text-[28px] font-semibold text-ink">Questions about this system</h2>
            <div className="mt-6 space-y-3">
              {FAQ.map((f) => (
                <details key={f.q} className="group rounded-lg border border-paper-500 bg-paper-50">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-3 font-medium text-ink">
                    {f.q}
                    <span aria-hidden="true" className="text-rust-600 transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="border-t border-paper-500 px-4 py-4 leading-relaxed text-ink-body">{f.a}</p>
                </details>
              ))}
            </div>
          </section>

          <div className="mt-16"><Newsletter /></div>
        </div>
      </div>
    </>
  );
}
