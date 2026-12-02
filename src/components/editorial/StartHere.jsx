import { Link } from 'react-router-dom';
import { ADSENSE_REVIEW_MODE } from '@/data/adsenseQualityGate';

/**
 * Hand-picked evergreen reading for first-time visitors, one per topic.
 * Edit this list to change the picks. Each post should be long, first-hand
 * and not tied to a release year.
 */
const START_HERE = [
  {
    slug: 'what-actually-works-building-ai-agents',
    topic: 'AI',
    title: 'Building AI Agents: What Actually Works in Production',
  },
  {
    slug: 'why-i-stopped-using-snowflake-tasks-orchestration',
    topic: 'Warehouses',
    title: 'Why I Stopped Using Snowflake Tasks for Orchestration',
  },
  {
    slug: 'airflow-vs-prefect',
    topic: 'Orchestration',
    title: 'Airflow vs Prefect: Comparison Guide',
  },
  {
    slug: 'delta-lake-vs-iceberg',
    topic: 'Lakehouse',
    title: 'Delta Lake vs Apache Iceberg: Why I Chose Iceberg for Our Data Lakehouse',
  },
];

const StartHere = () => (
  <section aria-labelledby="start-here-heading">
    <div className="mb-6 border-t-2 border-ink pt-4">
      <h2 id="start-here-heading" className="font-serif text-2xl font-semibold text-ink">Start here</h2>
      <p className="mt-1 text-sm text-ink-faint">New to the site? Four long reads, one from each corner of the work.</p>
    </div>
    <ul className="grid gap-x-8 sm:grid-cols-2">
      {START_HERE.map((item) => (
        <li key={item.slug} className="border-t border-paper-500 py-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-rust-600">{item.topic}</p>
          <Link
            to={`/articles/${item.slug}`}
            reloadDocument={ADSENSE_REVIEW_MODE}
            className="mt-1 block font-serif text-[19px] font-semibold leading-snug text-ink hover:text-rust-600"
          >
            {item.title}
          </Link>
        </li>
      ))}
    </ul>
  </section>
);

export default StartHere;
