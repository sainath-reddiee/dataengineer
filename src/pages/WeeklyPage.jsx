import { Link } from 'react-router-dom';
import { CalendarDays, Clock3, ListChecks, ShieldCheck } from 'lucide-react';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import { generateBreadcrumbs } from '@/lib/seoConfig';
import Newsletter from '@/components/Newsletter';
import PostCard from '@/components/PostCard';
import PostCardSkeleton from '@/components/PostCardSkeleton';
import { usePostsByTag } from '@/hooks/useWordPress';

const PERKS = [
  {
    icon: CalendarDays,
    title: 'Every Friday',
    text: 'One issue a week. No daily noise, no rewritten press releases.',
  },
  {
    icon: ListChecks,
    title: '5–7 items that matter',
    text: 'Snowflake, dbt, Airflow, Databricks, BigQuery and AI in the data stack — filtered for working data engineers.',
  },
  {
    icon: Clock3,
    title: 'Five-minute read',
    text: 'What changed, who should care, and what I would actually do about it.',
  },
  {
    icon: ShieldCheck,
    title: 'Practitioner take',
    text: 'Written from production experience, with sources linked and honest cost and breakage notes.',
  },
];

const WeeklyPage = () => {
  const { posts, loading, error, totalPosts } = usePostsByTag('data-stack-weekly', {
    per_page: 24,
  });
  const breadcrumbs = generateBreadcrumbs('/weekly', 'Data Stack Weekly');
  const [latest, ...archive] = posts || [];

  return (
    <>
      <MetaTags
        title="Data Stack Weekly: Snowflake, dbt, Airflow & AI Data News"
        description="Data Stack Weekly is a free Friday digest of what changed in Snowflake, dbt, Airflow, Databricks, BigQuery and AI for data engineers — 5-7 items, a practitioner take on each, five-minute read."
        keywords="data engineering weekly, data engineering newsletter, Snowflake news, dbt updates, Airflow releases, data stack digest"
        type="website"
        breadcrumbs={breadcrumbs}
      />
      <div className="px-4 pb-16 pt-10 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <Breadcrumbs breadcrumbs={breadcrumbs} />

          <header className="mx-auto mt-6 max-w-3xl text-center">
            <p className="kicker mb-3">The weekly digest</p>
            <h1 className="font-serif text-[38px] font-semibold leading-tight text-ink sm:text-[52px]">
              Data Stack Weekly
            </h1>
            <p className="mt-4 text-[18px] leading-relaxed text-ink-muted">
              What changed in Snowflake, dbt, Airflow and the AI data stack this week —
              filtered for what a working data engineer should actually do about it.
              No hype. Sources linked. My take on every item.
            </p>
          </header>

          <div className="mt-8">
            <Newsletter />
            <p className="mt-3 text-center text-sm text-ink-muted">
              Free. One email a week. Unsubscribe in one click.
            </p>
          </div>

          <section className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PERKS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="border-t-2 border-rust-500 pt-4">
                <Icon className="h-5 w-5 text-rust-600" aria-hidden="true" />
                <h2 className="mt-2 font-serif text-lg font-semibold text-ink">{title}</h2>
                <p className="mt-1 text-[15px] leading-relaxed text-ink-muted">{text}</p>
              </div>
            ))}
          </section>

          <section className="mt-16">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-serif text-[28px] font-semibold text-ink">Latest issue</h2>
              {totalPosts > 0 && (
                <p className="text-sm text-ink-muted">
                  {totalPosts} {totalPosts === 1 ? 'issue' : 'issues'} so far
                </p>
              )}
            </div>

            {loading && !latest && (
              <div className="mt-6 grid gap-8 md:grid-cols-2">
                <PostCardSkeleton />
                <PostCardSkeleton />
              </div>
            )}

            {!loading && error && !latest && (
              <p className="mt-6 text-[16px] text-ink-muted">
                Issues could not load just now. Start with{' '}
                <Link to="/articles/data-stack-weekly-1-airflow-snowflake-dbt" className="text-rust-600 underline">
                  Issue #1: Airflow security fixes, Snowflake DQ dashboard and dbt Wizard models
                </Link>
                .
              </p>
            )}

            {latest && (
              <div className="mt-6 grid gap-8 md:grid-cols-2">
                <PostCard post={latest} />
                <div className="flex flex-col justify-center border-y border-paper-500 py-6">
                  <p className="kicker mb-2">Start here</p>
                  <p className="text-[17px] leading-relaxed text-ink-body">
                    New here? Read the latest issue first, then subscribe above so the next
                    one lands in your inbox on Friday. Every issue links into the deeper{' '}
                    <Link to="/articles" className="text-rust-600 underline">articles</Link>,{' '}
                    <Link to="/cheatsheets" className="text-rust-600 underline">cheat sheets</Link>{' '}
                    and <Link to="/tools" className="text-rust-600 underline">tools</Link> on this site.
                  </p>
                </div>
              </div>
            )}
          </section>

          {archive.length > 0 && (
            <section className="mt-16">
              <h2 className="font-serif text-[28px] font-semibold text-ink">Past issues</h2>
              <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                {archive.map((post) => (
                  <PostCard key={post.id || post.slug} post={post} />
                ))}
              </div>
            </section>
          )}

          <section className="mx-auto mt-16 max-w-3xl border-y border-paper-500 py-8">
            <h2 className="font-serif text-[24px] font-semibold text-ink">How issues are written</h2>
            <p className="mt-3 text-[16px] leading-relaxed text-ink-body">
              I read the release notes and advisories across Snowflake, dbt, Airflow,
              Databricks, BigQuery and the AI tooling around them, then keep only what
              changes a decision: an upgrade you should not skip, a feature worth
              evaluating, a pricing change that moves your bill. Each item says what
              changed, links the source, and gives my take — including when the take is
              “wait”. Vendor launch spam that changes nothing does not make the issue.
            </p>
            <p className="mt-3 text-[16px] leading-relaxed text-ink-body">
              Written by Sainath, a data engineer working in Snowflake, dbt, SQL, Airflow
              and SodaCL. More about the site on the{' '}
              <Link to="/about" className="text-rust-600 underline">About page</Link>.
            </p>
          </section>
        </div>
      </div>
    </>
  );
};

export default WeeklyPage;
