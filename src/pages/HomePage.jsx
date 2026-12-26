// src/pages/HomePage.jsx - U2 AC3-lite front page (24 Dec 2026).
// Ink cover -> interactive chapters strip (scrolly registry, hidden when
// SCROLLY_ENABLED is off or the story is already lead/ledger) -> three
// doors (Start/Roadmaps/Practice daily, Articles
// first) -> start-here path -> lead article + numbered latest
// ledger (each article exactly once, Weekly issues excluded) ->
// learn-next ladder (Articles -> Concept -> Interview/Practice ->
// Tool) -> Weekly strip -> reference library -> tools -> pillars
// -> what's-free block (no paywall/Pro/pricing; labelled sponsorship
// only) -> ONE dark newsletter block. No inventory counts anywhere
// on the homepage (owner no-counts rule); the manifest still seeds
// front-page posts/Weekly/tools, and no pSEO corpus is imported.
import React, { Suspense } from 'react';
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

// Fetch 10, not 4: held-out posts are filtered after the fetch and
// Weekly issues are excluded from lead/ledger, so a small page could
// shrink below lead + 3.
const FRONT_PAGE_COUNT = 10;

const TOOL_DOMAIN_LABELS = {
  sql: 'SQL',
  snowflake: 'Snowflake',
  airflow: 'Airflow',
  dbt: 'dbt',
};

const SectionHead = ({ title, actionText, actionLink }) => (
  <div data-deh-reveal className="deh-sec-head mb-6 flex items-baseline justify-between gap-4 border-t-[3px] border-ink pt-3">
    <h2 className="font-serif text-[26px] font-semibold tracking-tight text-ink sm:text-[30px] lg:text-[42px]">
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

// Seed posts now carry the real excerpt/date/read time/image/author
// from the wp-seed snapshot (generate-home-counts.mjs), and live fields
// overlay per slug, so metadata renders the same before and after the
// WordPress fetch lands — no void, no swap.
const storyMetaLine = (post) => {
  const parts = [post?.category];
  if (post?.date) parts.push(formatStoryDate(post.date));
  if (post?.readTime) parts.push(post.readTime);
  return parts.filter(Boolean).join(' · ');
};

const storyExcerpt = (post) =>
  post?.excerpt ? plainExcerpt(post.excerpt, 600) : '';

// Never a stock-photo default: an Unsplash URL means "no featured
// image" (old transformPost fallback), so the lead shows no figure.
const leadImage = (post) =>
  post?.image && !post.image.includes('images.unsplash.com')
    ? post.image.replace('https://dataengineerhub.blog', '')
    : '';

// In-house diagram for the current lead essay, shown only while that
// essay is the lead so the figure can never describe a different article.
const StreamsOffsetDiagram = () => (
  <figure
    data-deh-parallax className="deh-lead-diagram mt-7 border border-paper-600 bg-paper-50 px-5 py-5 sm:px-7"
    aria-label="Diagram: a source table feeds a stream; only a consuming transaction advances the stream offset"
  >
    <svg viewBox="0 0 640 150" width="100%" role="img" className="hidden text-ink sm:block">
      <defs>
        <marker id="home-ah" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
          <path d="M0,0 L8,3 L0,6 Z" fill="#B4441F" />
        </marker>
      </defs>
      <rect x="8" y="42" width="150" height="66" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <text x="83" y="70" textAnchor="middle" fontFamily="ui-monospace,monospace" fontSize="13" fontWeight="700" fill="currentColor">SOURCE TABLE</text>
      <text x="83" y="92" textAnchor="middle" fontFamily="ui-monospace,monospace" fontSize="11" fill="currentColor" opacity="0.65">rows keep changing</text>
      <line x1="166" y1="75" x2="232" y2="75" stroke="#B4441F" strokeWidth="2" markerEnd="url(#home-ah)" />
      <rect x="242" y="42" width="160" height="66" fill="none" stroke="#B4441F" strokeWidth="1.5" />
      <text x="322" y="70" textAnchor="middle" fontFamily="ui-monospace,monospace" fontSize="13" fontWeight="700" fill="currentColor">STREAM</text>
      <text x="322" y="92" textAnchor="middle" fontFamily="ui-monospace,monospace" fontSize="11" fill="#B4441F">offset = last consumed</text>
      <line x1="410" y1="75" x2="476" y2="75" stroke="#B4441F" strokeWidth="2" markerEnd="url(#home-ah)" />
      <rect x="486" y="42" width="146" height="66" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <text x="559" y="70" textAnchor="middle" fontFamily="ui-monospace,monospace" fontSize="13" fontWeight="700" fill="currentColor">MERGE</text>
      <text x="559" y="92" textAnchor="middle" fontFamily="ui-monospace,monospace" fontSize="11" fill="currentColor" opacity="0.65">in a transaction</text>
      <text x="322" y="24" textAnchor="middle" fontFamily="ui-monospace,monospace" fontSize="11" letterSpacing="2" fill="currentColor" opacity="0.65">SELECT — READS, DOES NOT ADVANCE</text>
      <text x="322" y="138" textAnchor="middle" fontFamily="ui-monospace,monospace" fontSize="11" letterSpacing="2" fill="#B4441F">CONSUMING DML — ADVANCES THE OFFSET</text>
    </svg>
    <svg viewBox="0 0 320 300" width="100%" role="img" className="text-ink sm:hidden">
      <defs>
        <marker id="home-ah-m" markerWidth="8" markerHeight="8" refX="4" refY="7" orient="auto">
          <path d="M0,0 L8,0 L4,8 Z" fill="#B4441F" />
        </marker>
      </defs>
      <rect x="60" y="8" width="200" height="58" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <text x="160" y="34" textAnchor="middle" fontFamily="ui-monospace,monospace" fontSize="14" fontWeight="700" fill="currentColor">SOURCE TABLE</text>
      <text x="160" y="54" textAnchor="middle" fontFamily="ui-monospace,monospace" fontSize="11" fill="currentColor" opacity="0.65">rows keep changing</text>
      <line x1="160" y1="72" x2="160" y2="104" stroke="#B4441F" strokeWidth="2" markerEnd="url(#home-ah-m)" />
      <rect x="60" y="112" width="200" height="58" fill="none" stroke="#B4441F" strokeWidth="1.5" />
      <text x="160" y="138" textAnchor="middle" fontFamily="ui-monospace,monospace" fontSize="14" fontWeight="700" fill="currentColor">STREAM</text>
      <text x="160" y="158" textAnchor="middle" fontFamily="ui-monospace,monospace" fontSize="11" fill="#B4441F">offset = last consumed</text>
      <line x1="160" y1="176" x2="160" y2="208" stroke="#B4441F" strokeWidth="2" markerEnd="url(#home-ah-m)" />
      <rect x="60" y="216" width="200" height="58" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <text x="160" y="242" textAnchor="middle" fontFamily="ui-monospace,monospace" fontSize="14" fontWeight="700" fill="currentColor">MERGE</text>
      <text x="160" y="262" textAnchor="middle" fontFamily="ui-monospace,monospace" fontSize="11" fill="currentColor" opacity="0.65">in a transaction</text>
    </svg>
    <figcaption className="mt-4 font-mono text-[11px] uppercase leading-relaxed tracking-[0.12em] text-ink-faint">
      Reading a stream returns the same changes again. Only a transaction that consumes it moves
      the offset forward.
    </figcaption>
  </figure>
);

const HomePage = () => {
  const { posts } = usePosts({ per_page: FRONT_PAGE_COUNT });
  const weeklyQuery = usePostsByTag(WEEKLY_TAG_SLUG, { per_page: 1 });

  // Seed-first merge with live overlay per slug: live title/excerpt/
  // date/readTime/author win; seed image/author fill any live gap.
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
  const sections = REFERENCE_SECTION_META;
  const weekly =
    selectWeekly(weeklyQuery.posts, weeklyQuery.totalPosts) ||
    (homeCounts.latestWeekly
      ? { issue: homeCounts.latestWeekly.issue, post: homeCounts.latestWeekly }
      : null);
  const leadExcerpt = lead ? storyExcerpt(lead) : '';
  // Flagship scrolly entry point; deduped against lead/ledger so the
  // story title never appears twice on the front page.
  const story = selectHomepageStory([lead?.slug, ...ledger.map((post) => post.slug)]);

  return (
    <>
      <MetaTags
        title="DataEngineer Hub: Guides, Tools, Concepts & Practice"
        description="Guides, tools, concepts and practice for Snowflake, dbt, Airflow, Spark, Kafka and AWS — explained the way they behave on a real pipeline, not in vendor documentation."
        keywords="data engineering tutorials, snowflake tutorial, aws data engineering, azure data engineering, databricks tutorial, salesforce data cloud, sql optimization, python data engineering, apache airflow, dbt tutorial, lakehouse, delta lake"
        type="website"
      />

      {/* Organization + WebSite JSON-LD is emitted in the static index.html shell
          so Googlebot sees it without JS. Do not duplicate here. */}

      <div data-home-option-a="react" className="min-h-screen overflow-x-clip bg-paper text-ink">
        <Hero />

        <div className="mx-auto deh-frame px-4 sm:px-6">
          {/* Interactive chapters strip: Weekly-strip grammar (rust rule,
              paper-300 ground, serif title, pill CTA), single column on
              mobile. Metadata from the scrolly registry; no counts. */}
          {story && (
            <section
              data-home-option-a="react"
              id="interactive-chapters"
              aria-label="Interactive chapters"
              className="mt-10 grid items-center gap-5 border-b border-paper-600 border-t-[3px] border-t-rust-500 bg-paper-300 px-6 py-8 sm:px-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-10"
            >
              <div>
                <p className="kicker">{story.kicker}</p>
                <h2 className="mb-2.5 mt-2.5 font-serif text-[28px] font-semibold tracking-tight text-ink sm:text-[34px]">
                  {story.title}
                </h2>
                <p className="max-w-xl text-base leading-relaxed text-ink-body">
                  {story.standfirst}
                </p>
              </div>
              <div className="flex flex-col items-stretch gap-2">
                <Link
                  to={story.href}
                  className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full bg-rust-500 px-6 py-3.5 text-[15px] font-bold text-paper transition-colors hover:bg-rust-600"
                >
                  Scroll the join →
                </Link>
              </div>
            </section>
          )}

          {/* Three doors: entry by intent, Articles first. No counts,
              no pricing — everything behind each door is free. */}
          <section data-home-option-a="react" id="doors" aria-label="Three ways in" className="pt-10">
            <p data-deh-reveal className="u2-kicker deh-kick-rule">Three ways in</p>
            <h2 className="mb-6 mt-2 font-serif text-[26px] font-semibold tracking-tight text-ink sm:text-[30px] lg:text-[42px]">
              Pick a door
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              {[
                {
                  href: '/articles',
                  kicker: 'Door one · Start',
                  title: 'Start with the articles',
                  why: 'Production notes on Snowflake, dbt, Airflow and the modern stack — the failures and trade-offs, not the vendor tour.',
                  cta: 'Read the articles →',
                  altHref: '/concepts',
                  alt: 'Or browse concepts',
                },
                {
                  href: '/roadmaps',
                  kicker: 'Door two · Roadmaps',
                  title: 'Follow a roadmap by role',
                  why: 'A sequenced route through the library, stage by stage, with ticks that stay in your browser. No account, no streak guilt.',
                  cta: 'See the roadmaps →',
                  altHref: '/interview-prep',
                  alt: 'Or open interview prep',
                },
                {
                  href: '/practice',
                  kicker: 'Door three · Practice daily',
                  title: 'Practice a little, daily',
                  why: 'Timed mocks and explained questions, closed-book. Wrong answers route back to the exact article section that fixes them.',
                  cta: 'Start practising →',
                  altHref: '/tools',
                  alt: 'Or use a free tool',
                },
              ].map((door, doorIndex) => (
                <article
                  key={door.href}
                  data-magnetic
                  data-deh-stagger={doorIndex}
                  className="flex flex-col border border-paper-600 border-t-[3px] border-t-ink bg-paper-50 p-6 transition-colors hover:border-t-rust-500"
                >
                  <p className="kicker">{door.kicker}</p>
                  <h3 className="mb-2 mt-2.5 font-serif text-[23px] font-semibold leading-snug tracking-tight text-ink">
                    <Link to={door.href} className="hover:text-rust-600">{door.title}</Link>
                  </h3>
                  <p className="text-[14.5px] leading-relaxed text-ink-muted">{door.why}</p>
                  <p className="mt-auto flex flex-wrap gap-x-5 gap-y-1 pt-5">
                    <Link to={door.href} className="inline-flex min-h-11 items-center text-[15px] font-bold text-rust-600 hover:underline">
                      {door.cta}
                    </Link>
                    <Link to={door.altHref} className="inline-flex min-h-11 items-center text-[15px] font-semibold text-ink-body hover:text-rust-600 hover:underline">
                      {door.alt}
                    </Link>
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section aria-label="Start here" className="mt-10 border border-paper-600 bg-paper-50 px-6 py-8 sm:px-10">
            <p className="kicker">Learning path</p>
            <h2 className="mb-3 mt-2 font-serif text-[28px] font-semibold tracking-tight text-ink sm:text-[36px] lg:text-[44px]">
              <Link to="/articles/101-data-engineering-concepts-production-edition" reloadDocument={ADSENSE_REVIEW_MODE} className="hover:text-rust-600">
                Start here: 101 Data Engineering Concepts, Production Edition
              </Link>
            </h2>
            <p className="max-w-2xl text-base leading-relaxed text-ink-body">
              Every concept a working data engineer needs, in the order you meet them in
              production — each one linked to the glossary, the deep article, the tool and
              the error guide underneath it.
            </p>
            <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              <Link to="/articles/101-data-engineering-concepts-production-edition" reloadDocument={ADSENSE_REVIEW_MODE} className="inline-flex min-h-11 items-center text-[15px] font-bold text-rust-600 hover:underline">Read the map →</Link>
              <Link to="/concepts" reloadDocument={ADSENSE_REVIEW_MODE} className="inline-flex min-h-11 items-center text-[15px] font-bold text-rust-600 hover:underline">Browse concepts →</Link>
            </p>
          </section>

          {/* Articles first: one lead + one numbered ledger, each title once. */}
          <section
            data-home-option-a="react"
            id="articles"
            aria-label="Latest articles"
            className="grid gap-10 pb-4 pt-10 sm:pt-12 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:gap-0"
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
                  <h3 className="mb-4 font-serif text-[32px] font-semibold leading-[1.12] tracking-tight text-ink sm:text-[44px] lg:text-[48px]">
                    <Link
                      to={`/articles/${lead.slug}`}
                      reloadDocument={ADSENSE_REVIEW_MODE}
                      className="hover:text-rust-600"
                    >
                      {lead.title}
                    </Link>
                  </h3>
                  {leadExcerpt && (
                    <p className="max-w-2xl text-[17px] leading-relaxed text-ink-body lg:text-[18px]">
                      {leadExcerpt}
                    </p>
                  )}
                  {lead.slug === 'snowflake-streams-offset-how-they-work' ? (
                    <StreamsOffsetDiagram />
                  ) : leadImage(lead) ? (
                    <figure data-deh-parallax className="deh-lead-figure mt-7 hidden overflow-hidden border border-paper-600 bg-paper-300 lg:block">
                      <img
                        src={leadImage(lead)}
                        alt={lead.imageAlt || ''}
                        width={1200}
                        height={675}
                        loading="lazy"
                        decoding="async"
                      />
                    </figure>
                  ) : null}
                  <div className="mt-auto hidden flex-wrap items-center gap-x-5 gap-y-2 pt-7 lg:flex">
                    {(lead.author || lead.readTime || lead.tags?.length > 0) && (
                      <p className="font-mono text-[12px] uppercase tracking-[0.08em] text-ink-faint">
                        {[
                          lead.author ? `By ${lead.author}` : '',
                          lead.readTime || '',
                          ...(lead.tags || []).slice(0, 3).map((t) => t.name || t.slug),
                        ].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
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
                      className="deh-ledger-row grid grid-cols-[58px_minmax(0,1fr)] gap-2 border-b border-paper-500 py-5 first:pt-1 sm:grid-cols-[72px_minmax(0,1fr)]"
                    >
                      <span aria-hidden="true" className="deh-ghost font-serif italic">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div>
                        <p className="kicker">{storyMetaLine(post)}</p>
                        <h3 className="mb-2 mt-1.5 font-serif text-[22px] font-semibold leading-snug tracking-tight text-ink lg:text-[23px]">
                          <Link
                            to={`/articles/${post.slug}`}
                            reloadDocument={ADSENSE_REVIEW_MODE}
                            className="hover:text-rust-600"
                          >
                            {post.title}
                          </Link>
                        </h3>
                        {excerpt && (
                          <p className="text-[14.5px] leading-relaxed text-ink-muted lg:text-[16px]">{excerpt}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
              <Link
                to="/articles"
                className="mt-auto inline-flex min-h-11 items-center py-2 text-[15px] font-bold text-rust-600 hover:text-rust-700 hover:underline"
              >
                Browse all articles →
              </Link>
            </aside>
          </section>

          {/* Learn next, by path: the U2 ladder on the front page.
              Articles first, then Concept, Interview/Practice, Tool.
              Section fronts only — no extra article slots here. */}
          <section data-home-option-a="react" id="learn-next" aria-label="Learn next, by path" className="u2-ladder">
            <p data-deh-reveal className="u2-kicker deh-kick-rule">Where to go next</p>
            <h2>Learn next, by path</h2>
            <ol>
              {[
                { href: '/articles', kind: 'Articles', title: 'Read the production notes', why: 'Deep articles on the failures and trade-offs behind the stack — start with the lead above.' },
                { href: '/concepts', kind: 'Concepts', title: 'Pin down the concept underneath', why: 'Every concept in the order it bites in production, each opening its deepest page.' },
                { href: '/interview-prep', kind: 'Interview Prep', title: 'Say it the way interviewers ask', why: 'Tracks with say-as-is answers, traps and drills for Snowflake, dbt, SQL and more.' },
                { href: '/practice', kind: 'Practice', title: 'Drill it closed-book', why: 'Timed mocks and explained questions; wrong answers route back to the exact article section.' },
                { href: '/tools', kind: 'Tools', title: 'Do it in the browser', why: 'Free on-device tools for the small jobs — generate the SQL, build the DAG, write the tests.' },
              ].map((rung) => (
                <li key={rung.href}>
                  <Link to={rung.href}>
                    <span>
                      <span className="u2-rung-title">{rung.title}</span>
                      <span className="u2-rung-why">{rung.why}</span>
                    </span>
                    <span className="u2-chip">{rung.kind}</span>
                  </Link>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-base leading-relaxed text-ink-body">
              Prefer a sequenced route?{' '}
              <Link to="/roadmaps" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-700">
                Follow a roadmap by role
              </Link>{' '}
              — stages with browser-local ticks, no account.
            </p>
          </section>

          {/* Weekly: read the latest issue. The only subscribe form is the
              dark block at the bottom of the page. */}
          {weekly && (
            <section
              data-home-option-a="react"
              id="weekly"
              aria-label="Data Stack Weekly latest issue"
              className="mt-12 grid items-center gap-5 border-b border-paper-600 border-t-[3px] border-t-rust-500 bg-paper-300 px-6 py-8 sm:px-10 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-10"
            >
              <div className="font-serif text-[64px] font-semibold leading-none tracking-tight text-rust-500 lg:text-[88px]">
                #{weekly.issue}
              </div>
              <div>
                <p className="kicker">Data Stack Weekly · Fridays</p>
                <h2 className="mb-2.5 mt-2.5 font-serif text-[28px] font-semibold tracking-tight text-ink sm:text-[34px]">
                  What changed in the data stack this week
                </h2>
                <p className="max-w-xl text-base leading-relaxed text-ink-body">
                  A short Friday digest of what changed across Snowflake, dbt, Airflow and the AI
                  data stack — filtered for what a working data engineer should actually do about
                  it. No hype, no rewritten press releases.
                </p>
              </div>
              <div className="flex flex-col items-stretch gap-2">
                <Link
                  to={weekly.href || (weekly.post?.slug ? `/articles/${weekly.post.slug}` : '/weekly')}
                  className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full bg-rust-500 px-6 py-3.5 text-[15px] font-bold text-paper transition-colors hover:bg-rust-600"
                >
                  Read Issue #{weekly.issue} →
                </Link>
                <Link to="/weekly" className="inline-flex min-h-11 items-center justify-center text-[15px] font-bold text-rust-600 hover:underline">
                  All issues
                </Link>
              </div>
            </section>
          )}

          {/* Reference library: the six sections, each named and counted once. */}
          <section data-home-option-a="react" id="sections" aria-label="Reference library" className="pt-14">
            <SectionHead title="Reference library" />
            <p className="mb-7 max-w-2xl text-base leading-relaxed text-ink-body">
              Short reference pages for the moment you are mid-task:
              a command to get right, a term to pin down, an error to decode, or two tools to
              choose between.
            </p>
            <div className="grid gap-x-16 md:grid-cols-2">
              {sections.map((section, index) => (
                <Link
                  key={section.id}
                  to={section.path}
                  className={`group grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 border-b border-paper-500 py-5 ${
                    index < 2 ? 'md:border-t md:border-t-paper-500' : ''
                  } ${index === 0 ? 'border-t border-t-paper-500' : ''}`}
                >
                  <h3 className="font-serif text-[23px] font-semibold tracking-tight text-ink group-hover:text-rust-600">
                    {section.name}
                  </h3>
                  <span aria-hidden="true" className="font-bold text-rust-500">→</span>
                  <p className="col-span-2 mt-1.5 text-[14.5px] leading-relaxed text-ink-muted">
                    {section.blurb}
                  </p>
                </Link>
              ))}
            </div>
          </section>

          {/* Tools: one entry point, four real tools, count stated once. */}
          <section data-home-option-a="react" id="tools" aria-label="Tools" className="pt-14">
            <SectionHead title="Tools" actionText="Browse all tools" actionLink="/tools" />
            <p className="mb-7 max-w-2xl text-base leading-relaxed text-ink-body">
              Live tools for the small jobs that interrupt bigger
              ones — generate the SQL, build the DAG, write the tests, then get back to the
              pipeline.
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(homeCounts.homeTools || []).map((tool, toolIndex) => (
                <Link
                  key={tool.slug}
                  to={tool.href}
                  data-magnetic
                  data-deh-stagger={toolIndex}
                  className="group flex min-h-[168px] flex-col border border-paper-600 border-t-[3px] border-t-ink bg-paper-50 p-5 transition-colors hover:border-t-rust-500"
                >
                  <p className="kicker">
                    {TOOL_DOMAIN_LABELS[tool.domain] || tool.domain}
                  </p>
                  <h3 className="mb-2 mt-2.5 font-serif text-[20px] font-semibold leading-snug text-ink group-hover:text-rust-600">
                    {tool.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-ink-muted">{tool.tagline}</p>
                  <span className="mt-auto pt-4 text-[13.5px] font-bold text-rust-600">
                    Open tool →
                  </span>
                </Link>
              ))}
            </div>
            {/* Audit map: homepage -> the two flagship cheat sheets. */}
            <p className="mt-6 text-base leading-relaxed text-ink-body">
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

          {/* Pillars & practice: homepage equity to the money/pillar pages,
              practice and interview hubs (SEO audit 23 Dec 2026: body had
              zero such links). Articles stay first above; this is one
              compact index, not a second article list. */}
          <section data-home-option-a="react" id="pillars" aria-label="Pillars, practice and interview prep" className="pt-14">
            <SectionHead title="Pillars & practice" />
            <div className="grid gap-x-16 md:grid-cols-2">
              {[
                {
                  href: '/articles/snowflake-cost-optimization-techniques-2026',
                  name: 'Snowflake cost optimisation — warehouse sizing and guardrails',
                  blurb: 'Warehouse sizing, auto-suspend, resource monitors — the bill explained line by line.',
                },
                {
                  href: '/articles/cosmos-dbt-airflow-production-pattern',
                  name: 'dbt inside Airflow with Cosmos',
                  blurb: 'Rendering a dbt project as Airflow tasks, and where that pattern breaks in production.',
                },
                {
                  href: '/articles/sodacl-data-quality-checks-snowflake-dbt',
                  name: 'Data quality with SodaCL',
                  blurb: 'Checks on Snowflake and dbt that catch bad data before the dashboard does.',
                },
                {
                  href: '/articles/in-demand-data-engineer-ai-age-india-snowflake-cortex',
                  name: 'Data engineering in the AI age, India',
                  blurb: 'Which Snowflake and Cortex skills Indian teams are actually hiring for.',
                },
                {
                  href: '/practice',
                  name: 'Timed practice tests with explained answers',
                  blurb: 'Timed mocks and explained questions across SnowPro, AWS, Databricks and core skills.',
                },
                {
                  href: '/interview-prep',
                  name: 'Interview preparation',
                  blurb: 'Tracks for Snowflake, dbt, SQL, Airflow and more — say-as-is answers, traps, drills, scoped the way interviewers actually ask.',
                },
                {
                  href: '/interview-prep/snowflake',
                  name: 'Snowflake interview prep track — say-as-is answers with traps',
                  blurb: 'Architecture, cost and Cortex units, each with the wrong answer that sinks people.',
                },
                {
                  href: '/interview-prep/dbt',
                  name: 'dbt interview prep track — incremental, snapshots, slim CI',
                  blurb: 'The production dbt questions, answered the way you would say them in the room.',
                },
                {
                  href: '/interview-prep/sql',
                  name: 'SQL interview prep for data engineers — grain, windows, fanout',
                  blurb: 'Window frames, QUALIFY and MERGE patterns with the traps interviewers set.',
                },
                {
                  href: '/tools/snowflake-cost-calculator',
                  name: 'Snowflake cost calculator — credits to dollars by edition',
                  blurb: 'Warehouse size and hours in, monthly credit spend out — no signup.',
                },
                {
                  href: '/articles/101-data-engineering-concepts-production-edition',
                  name: '101 data engineering concepts in production order',
                  blurb: 'The concepts atlas as one path, ordered by when each idea bites on a real estate.',
                },
              ].map((item, index) => (
                <Link
                  key={item.href}
                  to={item.href}
                  className={`group grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 border-b border-paper-500 py-5 ${
                    index < 2 ? 'md:border-t md:border-t-paper-500' : ''
                  } ${index === 0 ? 'border-t border-t-paper-500' : ''}`}
                >
                  <h3 className="font-serif text-[23px] font-semibold tracking-tight text-ink group-hover:text-rust-600">
                    {item.name}
                  </h3>
                  <span aria-hidden="true" className="font-bold text-rust-500">→</span>
                  <p className="col-span-2 mt-1.5 text-[14.5px] leading-relaxed text-ink-muted">
                    {item.blurb}
                  </p>
                </Link>
              ))}
            </div>
          </section>

          {/* What's free: the honest boundary. No paywall, no Pro tier,
              no account — sponsorship and reader support are separate, labelled. */}
          <section data-home-option-a="react" id="whats-free" aria-label="What's free here" className="pt-14">
            <SectionHead title="What's free here" />
            <p className="mb-7 max-w-2xl text-base leading-relaxed text-ink-body">
              Everything you came to read, practise or run is free, with no
              account and no paywall waiting three paragraphs in. That is the
              whole deal, stated plainly so you never have to guess where the
              catch is.
            </p>
            <div className="grid gap-x-16 md:grid-cols-2">
              {[
                {
                  name: 'Reading',
                  blurb: 'Articles, concepts, comparisons, how-tos, errors, glossary and cheat sheets — open in full, nothing held back for members.',
                },
                {
                  name: 'Interview prep & practice',
                  blurb: 'Tracks, drills and timed mocks with explained answers. Your progress stays in your browser; no signup to start.',
                },
                {
                  name: 'Tools',
                  blurb: 'Browser tools that run on your device. What you paste into them stays on your device.',
                },
                {
                  name: 'Data Stack Weekly',
                  blurb: 'The Friday digest is free to read and free by email. Unsubscribe in one click, whenever you like.',
                },
              ].map((item, index) => (
                <div
                  key={item.name}
                  className={`border-b border-paper-500 py-5 ${
                    index < 2 ? 'md:border-t md:border-t-paper-500' : ''
                  } ${index === 0 ? 'border-t border-t-paper-500' : ''}`}
                >
                  <h3 className="font-serif text-[23px] font-semibold tracking-tight text-ink">
                    {item.name}
                  </h3>
                  <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-muted">
                    {item.blurb}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-6 text-base leading-relaxed text-ink-body">
              Money here is kept separate from the writing, in two distinct
              ways: labelled sponsorship for companies, and optional reader
              support.{' '}
              <Link
                to="/advertise"
                className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-700"
              >
                How advertising works here
              </Link>{' '}
              — every paid placement is labelled, links are sponsored
              nofollow. Or{' '}
              <Link
                to="/support"
                className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-700"
              >
                buy the author a coffee
              </Link>
              .
            </p>
          </section>

          {/* The ONE newsletter block on the page. */}
          <section data-home-option-a="react" id="letter" aria-label="Data Stack Weekly by email" className="pb-4 pt-16">
            <Suspense fallback={<div className="h-64 bg-paper-300" aria-hidden="true" />}>
              <DarkNewsletterBlock
                kicker="Data Stack Weekly · By email"
                title="One email on Friday. Nothing else."
                description="The week's changes in the Snowflake, dbt, Airflow and AI data stack, in your inbox before the weekend — so Monday starts with what matters, not with catching up. Unsubscribe in one click, whenever you like."
                source="homepage_option_a"
              />
            </Suspense>
          </section>
        </div>
      </div>
    </>
  );
};

export default HomePage;
