// src/pages/HomePage.jsx - editorial front page
import React, { Suspense } from 'react';
import { Link } from 'react-router-dom';
import Hero from '../components/Hero';
import MetaTags from '../components/SEO/MetaTags';
import LeadStories from '../components/editorial/LeadStories';
import ArticleLedger from '../components/editorial/ArticleLedger';
import StackShelf from '../components/editorial/StackShelf';
import StartHere from '../components/editorial/StartHere';
import Dateline from '../components/editorial/Dateline';
import ContinueReading from '@/components/ContinueReading';
import UpcomingEvents from '@/components/UpcomingEvents';
import { usePosts } from '@/hooks/useWordPress';
import { FALLBACK_ARTICLE_COUNT } from '@/data/siteStats';

const Newsletter = React.lazy(() => import('../components/Newsletter'));

// Lead story + "Also new" column take the first four; the ledger lists the next six.
const LEAD_COUNT = 4;
const FRONT_PAGE_COUNT = 10;

// Reserve height so lazy sections do not shift layout while they load.
const SectionSkeleton = ({ height = 'h-32' }) => (
  <div className={`${height} rounded bg-paper-300`} aria-hidden="true" />
);

const SectionHeader = ({ title, note, actionText, actionLink }) => (
  <div className="mb-8 flex items-end justify-between gap-4 border-t-2 border-ink pt-4">
    <div>
      <h2 className="font-serif text-2xl font-semibold text-ink">{title}</h2>
      {note && <p className="mt-1 text-sm text-ink-faint">{note}</p>}
    </div>
    {actionText && actionLink && (
      <Link to={actionLink} className="inline-flex min-h-11 items-center whitespace-nowrap rounded px-1 text-sm font-medium text-rust-600 hover:text-rust-700 hover:underline">
        {actionText} →
      </Link>
    )}
  </div>
);

const HomePage = () => {
  const { posts, loading, error } = usePosts({ per_page: FRONT_PAGE_COUNT });
  const ledgerPosts = posts.slice(LEAD_COUNT);
  // Static hero sits above the React root; with a static (non-floating)
  // header it would render above the header, so React renders its own Hero
  // and index.html hides the static shell once react-loaded.
  const keepStaticHero = false;

  return (
    <>
      <MetaTags
        title="Data Engineer Blog: Snowflake, dbt, SQL & Pipelines"
        description="DataEngineer Hub is a data engineer blog on Snowflake, dbt, SQL, Airflow and pipelines, written by Sainath Reddy from real production work, not vendor docs."
        keywords="data engineering tutorials, snowflake tutorial, aws data engineering, azure data engineering, databricks tutorial, salesforce data cloud, sql optimization, python data engineering, apache airflow, dbt tutorial, lakehouse, delta lake"
        type="website"
      />

      {/* Organization + WebSite JSON-LD is emitted in the static index.html shell
          so Googlebot sees it without JS. Do not duplicate here. */}

      <div className="min-h-screen overflow-x-clip bg-paper text-ink">
        {!keepStaticHero && <Hero />}

        <div className="mx-auto max-w-6xl space-y-14 px-4 py-12 sm:space-y-20 sm:px-6 sm:py-16">
          <Dateline latestDate={posts[0]?.date} articleCount={FALLBACK_ARTICLE_COUNT} />
          <ContinueReading />
          <UpcomingEvents />
          <div id="latest" className="scroll-mt-24">
            <LeadStories posts={posts} loading={loading} error={error} />
          </div>
          <div id="start-here" className="scroll-mt-24">
            <StartHere />
          </div>
          <div id="topics" className="scroll-mt-24">
            <StackShelf
              categories={posts.map((post) => post.category)}
              omitSlugs={posts.map((post) => post.slug)}
            />
          </div>

          {ledgerPosts.length > 0 && (
            <section id="archive" className="scroll-mt-24">
              <SectionHeader title="More from the notebook" actionText="Full archive" actionLink="/articles" />
              <ArticleLedger posts={ledgerPosts} />
            </section>
          )}

          <section id="letter" className="scroll-mt-24">
            <SectionHeader title="The weekly letter" note="New articles and one practical tip, once a week. No spam." />
            <Suspense fallback={<SectionSkeleton height="h-20" />}>
              <Newsletter />
            </Suspense>
          </section>
        </div>
      </div>
    </>
  );
};

export default HomePage;
