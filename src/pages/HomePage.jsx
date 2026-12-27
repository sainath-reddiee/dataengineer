// src/pages/HomePage.jsx - Crisp SaaS front page (26 Dec 2026, design A
// "Front page, not sitemap"). Hero (terminal + ticker) -> Lead + Latest
// immediately -> interactive worked example one-liner -> Weekly +
// newsletter merged band (ONE subscribe form) -> Tools -> ONE chip
// directory (Read/Learn/Practice/Reference, all lists in DOM) absorbing
// the old Pick-a-door / Learn-next / 101 banner / Reference / Pillars
// blocks -> What's-free trust strip. No inventory counts anywhere
// (owner no-counts rule); every previous destination stays linked.
import React, { Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import Hero from '../components/Hero';
import MetaTags from '../components/SEO/MetaTags';
import { usePosts, usePostsByTag } from '@/hooks/useWordPress';
import { ADSENSE_REVIEW_MODE } from '@/data/adsenseQualityGate';
import homeCounts from '@/data/homeCounts.json';
import { HOME_LEAD_PIN } from '@/data/homeLeadPin';
import { hubCrossLinks } from '@/data/hubCrossLinks';
import {
  REFERENCE_SECTION_META,
  WEEKLY_TAG_SLUG,
  selectFrontPage,
  selectWeekly,
} from '@/data/homeData';
import { formatStoryDate, plainExcerpt } from '../components/editorial/storyMeta';
import { selectHomepageStory } from '@/data/scrolly';

const DarkNewsletterBlock = React.lazy(
  () => import('@/components/hybrid/DarkNewsletterBlock')
);

const FRONT_PAGE_COUNT = 10;

const TOOL_DOMAIN_LABELS = {
  sql: 'SQL',
  snowflake: 'Snowflake',
  airflow: 'Airflow',
  dbt: 'dbt',
};

const SectionHead = ({ title, actionText, actionLink }) => (
  <div data-deh-reveal className="deh-sec-head mb-5 flex items-baseline justify-between gap-4 border-t-[3px] border-ink pt-3">
    <h2 className="font-serif text-[26px] font-semibold tracking-tight text-ink sm:text-[30px] lg:text-[36px]">
      {title}
    </h2>
    {actionText && actionLink && (
      <Link
        to={actionLink}
        className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap text-sm font-bold text-rust-600 hover:text-rust-700 hover:underline"
      >
        {actionText} →
      </Link>
    )}
  </div>
);

const storyMetaLine = (post) => {
  const parts = [post?.category];
  if (post?.date) parts.push(formatStoryDate(post.date));
  if (post?.readTime) parts.push(post.readTime);
  return parts.filter(Boolean).join(' · ');
};

const storyExcerpt = (post) =>
  post?.excerpt ? plainExcerpt(post.excerpt, 600) : '';

const leadImage = (post) =>
  post?.image && !post.image.includes('images.unsplash.com')
    ? post.image.replace('https://dataengineerhub.blog', '')
    : '';

// One chip directory absorbing five old directory blocks. Every
// destination the homepage linked before is still here exactly once
// in its natural group (pillar articles under Learn, interview
// tracks under Practice, reference sections under Reference).
const DIRECTORY = [
  {
    id: 'read',
    label: 'Read',
    rows: [
      { href: '/articles', name: 'Articles', blurb: 'Production notes on Snowflake, dbt, Airflow and the modern stack' },
      { href: '/articles/101-data-engineering-concepts-production-edition', name: '101 Concepts', blurb: '101 data engineering concepts in production order', article: true },
      { href: '/compare', name: 'Comparisons', blurb: 'Two tools, one decision — with the trade-offs stated' },
      { href: '/how-to', name: 'How-to guides', blurb: 'Step-by-step for the task in front of you' },
      { href: '/errors', name: 'Error guides', blurb: 'Decode the error, fix the cause' },
      { href: '/weekly', name: 'Data Stack Weekly', blurb: 'What changed this week, every Friday' },
    ],
  },
  {
    id: 'learn',
    label: 'Learn',
    rows: [
      { href: '/concepts', name: 'Concepts', blurb: 'Every concept in the order it bites in production' },
      { href: '/roadmaps', name: 'Roadmaps', blurb: 'A sequenced route by role, ticks stay in your browser' },
      { href: '/interview-prep', name: 'Interview prep', blurb: 'Say-as-is answers, traps and drills, scoped how interviewers ask' },
      { href: '/articles/snowflake-cost-optimization-techniques-2026', name: 'Snowflake cost optimisation', blurb: 'Warehouse sizing, auto-suspend, resource monitors — the bill line by line', article: true },
      { href: '/articles/cosmos-dbt-airflow-production-pattern', name: 'dbt inside Airflow with Cosmos', blurb: 'Rendering a dbt project as Airflow tasks, and where it breaks', article: true },
      { href: '/articles/sodacl-data-quality-checks-snowflake-dbt', name: 'Data quality with SodaCL', blurb: 'Checks that catch bad data before the dashboard does', article: true },
      { href: '/articles/in-demand-data-engineer-ai-age-india-snowflake-cortex', name: 'Data engineering in the AI age, India', blurb: 'Which Snowflake and Cortex skills Indian teams are hiring for', article: true },
    ],
  },
  {
    id: 'practice',
    label: 'Practice',
    rows: [
      { href: '/practice', name: 'Timed practice', blurb: 'Mocks and explained questions, closed-book' },
      { href: '/interview-prep/snowflake', name: 'Snowflake track', blurb: 'Architecture, cost and Cortex — say-as-is, with traps' },
      { href: '/interview-prep/dbt', name: 'dbt track', blurb: 'Incremental, snapshots, slim CI, answered out loud' },
      { href: '/interview-prep/sql', name: 'SQL track', blurb: 'Grain, windows, fanout — the traps interviewers set' },
      { href: '/tools', name: 'Free tools', blurb: 'Run in your browser; what you paste stays on your device' },
      { href: '/tools/snowflake-cost-calculator', name: 'Snowflake cost calculator', blurb: 'Credits to dollars by edition, no signup' },
    ],
  },
  {
    id: 'reference',
    label: 'Reference',
    rows: REFERENCE_SECTION_META.map((section) => ({
      href: section.path,
      name: section.name,
      blurb: section.blurb,
    })),
  },
];

const HomePage = () => {
  const { posts } = usePosts({ per_page: FRONT_PAGE_COUNT });
  const weeklyQuery = usePostsByTag(WEEKLY_TAG_SLUG, { per_page: 1 });
  const [directoryTab, setDirectoryTab] = useState('read');

  const bySlug = new Map();
  for (const seed of homeCounts.frontPagePosts || []) {
    if (seed?.slug) bySlug.set(seed.slug, { ...seed });
  }
  for (const live of posts || []) {
    if (!live?.slug) continue;
    const seed = bySlug.get(live.slug) || {};
    bySlug.set(live.slug, {
      ...seed,
      ...live,
      image: leadImage(live) || seed.image || '',
      imageAlt: live.imageAlt || seed.imageAlt || '',
      author: live.author || seed.author || '',
      excerpt: live.excerpt || seed.excerpt || '',
      readTime: live.readTime || seed.readTime || '',
      tags: live.tags?.length ? live.tags : seed.tags || [],
    });
  }
  const mergedPosts = [...bySlug.values()]
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const { lead, ledger } = selectFrontPage(mergedPosts, { ledgerCount: 3, pin: HOME_LEAD_PIN });
  const weekly =
    selectWeekly(weeklyQuery.posts, weeklyQuery.totalPosts) ||
    (homeCounts.latestWeekly
      ? { issue: homeCounts.latestWeekly.issue, post: homeCounts.latestWeekly }
      : null);
  const leadExcerpt = lead ? storyExcerpt(lead) : '';
  const story = selectHomepageStory([lead?.slug, ...ledger.map((post) => post.slug)]);

  return (
    <>
      <MetaTags
        title="DataEngineer Hub: Guides, Tools, Concepts & Practice"
        description="Guides, tools, concepts and practice for Snowflake, dbt, Airflow, Spark, Kafka and AWS — explained the way they behave on a real pipeline, not in vendor documentation."
        keywords="data engineering tutorials, snowflake tutorial, aws data engineering, azure data engineering, databricks tutorial, salesforce data cloud, sql optimization, python data engineering, apache airflow, dbt tutorial, lakehouse, delta lake"
        type="website"
      />

      <div data-home-option-a="react" className="min-h-screen overflow-x-clip bg-paper text-ink">
        <Hero />

        <div className="mx-auto deh-frame px-4 sm:px-6">
          {/* Lead + Latest immediately — the content first. */}
          <section
            data-home-option-a="react"
            id="articles"
            aria-label="Latest articles"
            className="grid gap-8 pb-2 pt-8 sm:pt-10 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:gap-0"
          >
            <article className="deh-lead lg:pr-11">
              <SectionHead title="Lead article" actionText="All articles" actionLink="/articles" />
              {lead ? (
                <>
                  <p className="kicker mb-3">
                    {storyMetaLine(lead)}
                    {lead.slug === HOME_LEAD_PIN.slug && HOME_LEAD_PIN.leadLabel
                      ? ` · ${HOME_LEAD_PIN.leadLabel}`
                      : ''}
                  </p>
                  <h3 className="mb-3 font-serif text-[30px] font-semibold leading-[1.12] tracking-tight text-ink sm:text-[40px] lg:text-[44px]">
                    <Link
                      to={`/articles/${lead.slug}`}
                      reloadDocument={ADSENSE_REVIEW_MODE}
                      className="hover:text-rust-600"
                    >
                      {lead.title}
                    </Link>
                  </h3>
                  {leadExcerpt && (
                    <p className="line-clamp-4 max-w-2xl text-[16.5px] leading-relaxed text-ink-body lg:text-[17.5px]">
                      {leadExcerpt}
                    </p>
                  )}
                  {leadImage(lead) ? (
                    <figure data-deh-parallax className="deh-lead-figure mt-6 hidden overflow-hidden rounded-2xl border border-paper-600 bg-paper-300 lg:block">
                      <img
                        src={leadImage(lead)}
                        alt={lead.imageAlt || ''}
                        width={1200}
                        height={675}
                        loading="lazy"
                        decoding="async"
                        className="aspect-[16/7] w-full object-cover"
                      />
                    </figure>
                  ) : null}
                  {(lead.author || lead.readTime || lead.tags?.length > 0) && (
                    <p className="pt-5 font-mono text-[12px] uppercase tracking-[0.08em] text-ink-faint">
                      {[
                        lead.author ? `By ${lead.author}` : '',
                        lead.readTime || '',
                        ...(lead.tags || []).slice(0, 3).map((t) => t.name || t.slug),
                      ].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </>
              ) : (
                <div className="space-y-4" aria-hidden="true">
                  <div className="h-3 w-40 bg-paper-400" />
                  <div className="h-9 w-full bg-paper-400" />
                  <div className="h-9 w-3/4 bg-paper-400" />
                </div>
              )}
            </article>

            <aside aria-label="Latest articles" className="deh-latest lg:border-l lg:border-paper-600 lg:pl-10">
              <SectionHead title="Latest articles" />
              <ol className="list-none">
                {ledger.map((post, index) => {
                  const excerpt = storyExcerpt(post);
                  return (
                    <li
                      key={post.slug}
                      className="deh-ledger-row grid grid-cols-[52px_minmax(0,1fr)] gap-2 border-b border-paper-500 py-4 first:pt-1 sm:grid-cols-[64px_minmax(0,1fr)]"
                    >
                      <span aria-hidden="true" className="deh-ghost font-serif italic">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <p className="kicker">{storyMetaLine(post)}</p>
                        <h3 className="mb-1.5 mt-1.5 font-serif text-[21px] font-semibold leading-snug tracking-tight text-ink lg:text-[22px]">
                          <Link
                            to={`/articles/${post.slug}`}
                            reloadDocument={ADSENSE_REVIEW_MODE}
                            className="hover:text-rust-600"
                          >
                            {post.title}
                          </Link>
                        </h3>
                        {excerpt && (
                          <p className="line-clamp-2 text-[14.5px] leading-relaxed text-ink-muted">{excerpt}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
              <Link
                to="/articles"
                className="inline-flex min-h-11 items-center py-2 text-[15px] font-bold text-rust-600 hover:text-rust-700 hover:underline"
              >
                Browse all articles →
              </Link>
            </aside>
          </section>

          {/* Interactive worked example: one line, not a promo block. */}
          {story && (
            <p className="mt-4 rounded-2xl border border-paper-600 bg-paper-50 px-5 py-4 text-[15px] leading-relaxed text-ink-body">
              <span className="font-bold text-ink">Interactive chapters</span>
              {' · '}{story.title} — {story.standfirst}{' '}
              <Link to={story.href} className="whitespace-nowrap font-bold text-rust-600 hover:underline">
                Open the worked example →
              </Link>
            </p>
          )}

          {/* Weekly + newsletter merged band: read the issue, or get it
              by email. The ONE subscribe form on the page lives here. */}
          <section
            data-home-option-a="react"
            id="weekly"
            aria-label="Data Stack Weekly"
            className="mt-10 grid gap-4 lg:grid-cols-2"
          >
            {weekly && (
              <div className="flex flex-col rounded-[20px] border border-paper-600 bg-paper-300 p-6 sm:p-8">
                <p className="kicker">Data Stack Weekly #{weekly.issue} · Fridays</p>
                <h2 className="mb-2.5 mt-2.5 font-serif text-[26px] font-semibold tracking-tight text-ink sm:text-[30px]">
                  What changed in the data stack this week
                </h2>
                <p className="line-clamp-3 text-[15.5px] leading-relaxed text-ink-body">
                  A short Friday digest of what changed across Snowflake, dbt, Airflow and the AI
                  data stack — filtered for what a working data engineer should actually do about
                  it. No hype, no rewritten press releases.
                </p>
                <p className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-1 pt-5">
                  <Link
                    to={weekly.href || (weekly.post?.slug ? `/articles/${weekly.post.slug}` : '/weekly')}
                    className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full bg-rust-500 px-6 py-3 text-[15px] font-bold text-paper transition-colors hover:bg-rust-600"
                  >
                    Read Issue #{weekly.issue} →
                  </Link>
                  <Link to="/weekly" className="inline-flex min-h-11 items-center text-[15px] font-bold text-rust-600 hover:underline">
                    All issues
                  </Link>
                </p>
              </div>
            )}
            <div id="letter" aria-label="Data Stack Weekly by email" className={weekly ? '' : 'lg:col-span-2'}>
              <Suspense fallback={<div className="h-full min-h-64 rounded-[20px] bg-paper-300" aria-hidden="true" />}>
                <DarkNewsletterBlock
                  kicker="Data Stack Weekly · By email"
                  title="One email on Friday. Nothing else."
                  description="The week's changes in the Snowflake, dbt, Airflow and AI data stack, in your inbox before the weekend. Unsubscribe in one click, whenever you like."
                  source="homepage_option_a"
                  className="h-full"
                />
              </Suspense>
            </div>
          </section>

          {/* Tools: four real tools, 2x2 on mobile. */}
          <section data-home-option-a="react" id="tools" aria-label="Tools" className="pt-12">
            <SectionHead title="Tools" actionText="Browse all tools" actionLink="/tools" />
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {(homeCounts.homeTools || []).map((tool, toolIndex) => (
                <Link
                  key={tool.slug}
                  to={tool.href}
                  data-magnetic
                  data-deh-stagger={toolIndex}
                  className="group flex min-h-[132px] flex-col rounded-2xl border border-paper-600 bg-paper-50 p-4 transition-colors hover:border-rust-500 sm:p-5"
                >
                  <p className="kicker">
                    {TOOL_DOMAIN_LABELS[tool.domain] || tool.domain}
                  </p>
                  <h3 className="mb-1.5 mt-2 font-serif text-[18px] font-semibold leading-snug text-ink group-hover:text-rust-600 sm:text-[20px]">
                    {tool.title}
                  </h3>
                  <p className="line-clamp-2 text-[13.5px] leading-relaxed text-ink-muted">{tool.tagline}</p>
                  <span className="mt-auto pt-3 text-[13px] font-bold text-rust-600">
                    Open tool →
                  </span>
                </Link>
              ))}
            </div>
            {/* DE agent skills cross-link (W3, 27 Dec 2026): full-width
                pill under the 4-tool grid so the 2x2 mobile / 4-col
                desktop symmetry and Articles-first order stay untouched.
                First Stackpile mention on the homepage — no duplication.
                Copy is honest: SKILL.md files to copy into an agent;
                no tested-install claim for any specific agent. */}
            <a
              href="https://stackpile.dev/skills"
              target="_blank"
              rel="noopener noreferrer"
              data-deh-reveal
              className="group mt-4 flex min-h-11 flex-col gap-1.5 rounded-2xl border border-dashed border-rust-300 bg-paper-50 p-4 transition-colors hover:border-rust-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500 sm:flex-row sm:items-center sm:gap-5 sm:p-5"
            >
              <span className="kicker shrink-0">Agent skills · Stackpile</span>
              <span className="min-w-0">
                <span className="block font-serif text-[18px] font-semibold leading-snug text-ink group-hover:text-rust-600 sm:text-[20px]">
                  60 DE agent skills, installable SKILL.md
                </span>
                <span className="mt-0.5 block text-[13.5px] leading-relaxed text-ink-muted">
                  Data-engineering workflows as SKILL.md files — copy one into your agent and let it run the playbook.
                </span>
              </span>
              <span className="shrink-0 text-[13px] font-bold text-rust-600 sm:ml-auto">
                Browse skills →
              </span>
            </a>
            <p className="mt-4 text-[15px] leading-relaxed text-ink-body">
              Keep the reference open:{' '}
              {hubCrossLinks().home.map((sheet, i, arr) => (
                <span key={sheet.href}>
                  <Link
                    to={sheet.href.replace(/\/$/, '')}
                    className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-700"
                  >
                    {sheet.anchor}
                  </Link>
                  {i < arr.length - 1 ? ' and the ' : '.'}
                </span>
              ))}
            </p>
          </section>

          {/* ONE chip directory. All four lists stay in the DOM. */}
          <section data-home-option-a="react" id="sections" aria-label="Find your way in" className="pt-12">
            <SectionHead title="Find your way in" />
            <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="Directory groups">
              {DIRECTORY.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  aria-pressed={directoryTab === group.id}
                  onClick={() => setDirectoryTab(group.id)}
                  className={`inline-flex min-h-11 items-center rounded-full border px-5 text-[14.5px] font-bold transition-colors ${
                    directoryTab === group.id
                      ? 'border-ink bg-ink text-paper'
                      : 'border-paper-600 bg-paper-50 text-ink-body hover:border-rust-500 hover:text-rust-600'
                  }`}
                >
                  {group.label}
                </button>
              ))}
            </div>
            {DIRECTORY.map((group) => (
              <div key={group.id} hidden={directoryTab !== group.id}>
                <h3 className="sr-only">{group.label}</h3>
                <ul className="list-none">
                  {group.rows.map((row) => (
                    <li key={row.href} className="border-b border-paper-500">
                      <Link
                        to={row.href}
                        reloadDocument={row.article ? ADSENSE_REVIEW_MODE : undefined}
                        dir="ltr"
                        className="group grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 py-3.5 text-left sm:grid-cols-[minmax(0,320px)_minmax(0,1fr)_auto]"
                      >
                        <span className="col-start-1 row-start-1 justify-self-start text-left font-serif text-[19px] font-semibold tracking-tight text-ink group-hover:text-rust-600 sm:text-[21px]">
                          {row.name}
                        </span>
                        <span className="col-span-2 col-start-1 row-start-2 mt-0.5 text-left text-[14px] leading-relaxed text-ink-muted sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:mt-0">
                          {row.blurb}
                        </span>
                        <span aria-hidden="true" className="col-start-2 row-start-1 justify-self-end font-bold text-rust-500 sm:col-start-3">→</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>

          {/* What's free: two-line trust strip, honest boundary. */}
          <section data-home-option-a="react" id="whats-free" aria-label="What's free here" className="pb-2 pt-10">
            <h2 className="sr-only">What's free here</h2>
            <p className="rounded-2xl border border-paper-600 bg-paper-50 px-5 py-4 text-[15px] leading-relaxed text-ink-body">
              <span className="font-bold text-ink">Everything here is free</span> — reading,
              interview prep, practice, tools and the Weekly, with no account and no paywall.
              Paid placements are labelled sponsorship, links are sponsored nofollow (
              <Link to="/advertise" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-700">
                how advertising works here
              </Link>
              ); reader support is separate —{' '}
              <Link to="/support" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-700">
                buy the author a coffee
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </>
  );
};

export default HomePage;
