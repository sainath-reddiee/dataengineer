// src/components/Hero.jsx - U2 AC3-lite ink cover (24 Dec 2026).
// Homepage is a front, so it gets the ink cover; reading pages get
// the editorial head instead. Text only, paints fast. One
// proposition, no inventory counts, Articles-first CTAs. The static
// shell in index.html renders the same cover before hydration.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PipelineFlow from '@/components/PipelineFlow';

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
    <section data-home-option-a="react" className="u2-cover deh-ambient deh-ambient--hero deh-grain">
      <div className="mx-auto max-w-6xl">
        <div className="u2-mast">
          <span className="hidden sm:inline">Snowflake · dbt · Airflow · Spark · Kafka · AWS</span>
          <span>{today || ' '}</span>
          <span className="hidden sm:inline">Written from production</span>
        </div>
        <p className="u2-kicker mt-9">For working data engineers</p>
        <h1 className="max-w-3xl">
          Data engineering, written from <em>production.</em>
        </h1>
        <p className="u2-standfirst">
          Guides, tools, concepts and practice across Snowflake, dbt, Airflow, Spark, Kafka, AWS and the modern data stack — explained the way they behave on a real pipeline, not in vendor documentation.
        </p>
        <p className="mt-7 flex flex-wrap gap-3">
          <Link to="/articles" className="u2-btn u2-btn-primary">Start with the articles →</Link>
          <Link to="/interview-prep" className="u2-btn u2-btn-plain">Interview prep tracks</Link>
        </p>
        <p className="mt-7 font-mono text-[11px] uppercase tracking-[0.14em] text-[#C4BDB0]">
          By <Link to="/about" className="font-semibold text-[#F6F1E8] underline decoration-[#5A5348] underline-offset-2 hover:text-[#E8936F]">Sainath Reddy</Link> · Data engineer
        </p>
        <PipelineFlow />
      </div>
    </section>
  );
};

export default Hero;
