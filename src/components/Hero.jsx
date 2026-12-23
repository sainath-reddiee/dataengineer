// src/components/Hero.jsx - Option A editorial masthead (19 Dec 2026).
// Text only, so it paints fast. One proposition, stated once: no stats
// line, no article/technology counts, no CTAs competing with the lead
// article below. Counts live exactly once each in their own sections.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const Hero = () => {
  // Client-side date only: prerendered HTML must not bake in a stale
  // dateline that then mismatches on hydration.
  const [today, setToday] = useState('');
  useEffect(() => {
    setToday(
      new Date().toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    );
  }, []);

  return (
    <section data-home-option-a="react" className="border-b border-ink px-4 pb-8 pt-8 sm:px-6 sm:pb-10 sm:pt-12">
      <div className="mx-auto max-w-6xl text-center">
        <div className="mb-7 flex items-center justify-between gap-4 border-b border-paper-500 pb-3 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-faint sm:mb-9">
          <span className="hidden sm:inline">Snowflake · dbt · Airflow · Spark · Kafka · AWS</span>
          <span className="mx-auto sm:mx-0">{today || ' '}</span>
          <span className="hidden sm:inline">Written from production</span>
        </div>
        <p className="kicker mb-4">For working data engineers</p>
        <h1 className="mx-auto mb-5 max-w-3xl font-serif text-[38px] font-semibold leading-[1.05] tracking-tight text-ink sm:text-6xl lg:text-[72px]">
          Data engineering, written from <em className="italic text-rust-500">production.</em>
        </h1>
        <p className="mx-auto max-w-2xl font-serif text-[17px] leading-relaxed text-ink-body sm:text-[19px]">
          304 guides, 120 tools, 101 concepts and 584 practice questions across Snowflake, dbt,
          Airflow, Spark, Kafka, AWS and the modern data stack — explained the way they behave
          on a real pipeline, not in vendor documentation.
        </p>
        <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-faint">
          By <Link to="/about" className="font-semibold text-ink underline decoration-paper-600 underline-offset-2 hover:text-rust-600">Sainath Reddy</Link> · Data engineer
        </p>
      </div>
    </section>
  );
};

export default Hero;
