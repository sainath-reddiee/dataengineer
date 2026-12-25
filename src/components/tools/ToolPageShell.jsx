// Shared chrome for tool detail pages — v3 content-first (19 Dec 2026,
// detail-v3 spec + tool-detail-v3-mobile.png). One breadcrumb line
// (← Tools · Domain, kicker merged in, never repeated), title + inline
// byline immediately, the tool itself above the fold (intro prose moves
// below the tool), no metadata table / trust-chip pills / sibling pills
// before the tool, no sticky or floating elements, no scroll-hint text.
// Desktop: slim plain-text right rail (TOC, then Read next — Articles,
// then 3 sibling tools + "All … tools →", then rust coffee). Mobile: rail is
// hidden; Articles first, then a collapsed "More X tools"
// disclosure after the content, then coffee. Exactly one dark Weekly
// newsletter block (shared DarkNewsletterBlock) at the very end — never
// in the rail. Backward compatible: every v1/v2 prop keeps its meaning
// (icon/trustItems/author/minutes are accepted but no longer rendered as
// chrome above the tool; the byline carries free · in-browser · updated).
//
// Gate behaviour: robots meta and FAQ/breadcrumb schema are handled by
// MetaTags (suppressed while noindexed). No SoftwareApplication schema:
// Google requires aggregateRating/review for that rich result and the
// site has no real user ratings to mark up (GSC invalid items, 23 Dec
// 2026) — do not re-add it without genuine, visible ratings.
//
// Input/output split: wrap the tool body in <ToolWorkbench> (named export)
// or compose <ToolInputPanel> + <ToolOutputPanel> directly. The dark
// output panel is the v2 signature; <CopyTextButton> covers copy-output.
import React, { Suspense, useMemo, useRef, useState } from 'react';
import { useStoryLite } from '@/hooks/useStoryLite';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import MetaTags from '@/components/SEO/MetaTags';
import { fitLongTitle } from '@/lib/pseo/pageMeta';
import SupportButton from '@/components/Support/SupportButton';
import DarkNewsletterBlock from '@/components/hybrid/DarkNewsletterBlock';
import {
  STACKPILE_LINK,
  TOOLS,
  TOOL_DOMAINS,
  getToolLineage,
  toolHref,
} from '@/data/toolsCatalog';
import { articlesForTool, examplesForTool } from '@/data/toolArticleLinks';
import { stackpileCompanion } from '@/data/stackpileCompanions';
import ToolCrossLinks from '@/components/tools/ToolCrossLinks';
import { copyTextToClipboard } from './copyText';
import { buildToolDeepLink } from '@/lib/tools/deepLink';
import { getToolFacets, toolFacetLabel } from '@/data/toolFacets';

const AdPlacement = React.lazy(() => import('@/components/AdPlacement'));

const slugifyHeading = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Copy-to-clipboard button for tool output. `getText` may be a string or fn. */
export function CopyTextButton({ getText, label = 'Copy', className = '' }) {
  const [status, setStatus] = useState(null); // 'copied' | 'failed' | null
  const copied = status === 'copied';
  const onCopy = async () => {
    const text = typeof getText === 'function' ? getText() : getText;
    const ok = await copyTextToClipboard(String(text ?? ''));
    setStatus(ok ? 'copied' : 'failed');
    setTimeout(() => setStatus(null), ok ? 2000 : 3200);
  };
  return (
    <button
      type="button"
      aria-live="polite"
      onClick={onCopy}
      className={`${className ||
        'inline-flex items-center gap-2 rounded-xl bg-rust-500 px-5 py-2.5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-rust-600'} qm-copy-btn${copied ? ' is-copied' : ''}`}
    >
      {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
      {copied ? 'Copied' : status === 'failed' ? 'Copy failed — select manually' : label}
    </button>
  );
}

/** Light input half of the v2 input/output split. */
export function ToolInputPanel({ title = 'Your input', children }) {
  return (
    <div className="rounded-[20px] border border-paper-500 bg-paper-50 p-6 sm:p-7">
      {title && (
        <h2 className="mb-5 font-serif text-xl font-semibold text-ink">
          <span className="mr-2 italic text-rust-500" aria-hidden="true">1</span>
          {title}
        </h2>
      )}
      <div className="space-y-5">{children}</div>
    </div>
  );
}

/**
 * Dark output half of the split. `headline` is the big result, `subline`
 * the supporting math, `stats` an optional [{value, label}] grid, and
 * children render above the actions (split bars, code output, warnings).
 */
export function ToolOutputPanel({
  title = 'Result, explained',
  headlineLabel,
  headline,
  subline,
  verdict,
  stats = [],
  actions,
  children,
}) {
  // U2 T4: plain-English verdict before the raw number/code. An explicit
  // verdict wins; otherwise the subline (the supporting math in words) is
  // promoted above the headline instead of trailing it.
  const verdictText = verdict || subline;
  return (
    <div data-story="pop" className="rounded-[20px] bg-[#1B1A17] p-6 text-[#FAF8F4] sm:p-7">
      <h2 className="font-serif text-xl font-semibold">
        <span className="mr-2 italic text-rust-300" aria-hidden="true">2</span>
        {title}
      </h2>
      {verdictText && (
        <div className="u2-tool-verdict u2-tool-verdict--dark mt-5">
          <span className="u2-tool-verdict-k">In plain English</span>
          <p>{verdictText}</p>
        </div>
      )}
      {headline != null && (
        <div className="mt-5">
          {headlineLabel && (
            <div className="text-xs font-extrabold uppercase tracking-[0.1em] text-rust-300">
              {headlineLabel}
            </div>
          )}
          <div className="mt-1 break-words font-serif text-4xl font-semibold leading-tight sm:text-[2.6rem]">
            {headline}
          </div>
          {verdict && subline && <p className="mt-1.5 text-sm text-[#B8B0A0]">{subline}</p>}
        </div>
      )}
      {children && <div className="mt-5 space-y-4">{children}</div>}
      {stats.length > 0 && (
        <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-[#3D382F] pt-5">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dd className="font-serif text-xl font-semibold">{stat.value}</dd>
              <dt className="mt-0.5 text-xs text-[#B8B0A0]">{stat.label}</dt>
            </div>
          ))}
        </dl>
      )}
      {actions && <div className="mt-6 flex flex-wrap gap-3">{actions}</div>}
    </div>
  );
}

/** Input/output split card. Stacks on mobile, tool first above the fold. */
export function ToolWorkbench({ inputs, output, inputTitle }) {
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <ToolInputPanel title={inputTitle}>{inputs}</ToolInputPanel>
      {output}
    </div>
  );
}

/** Plain-English verdict pull-quote — render before raw output/code. */
export function ToolVerdict({ children, dark = false }) {
  if (!children) return null;
  return (
    <div className={`u2-tool-verdict${dark ? ' u2-tool-verdict--dark' : ''}`} aria-live="polite">
      <span className="u2-tool-verdict-k">In plain English</span>
      <p>{children}</p>
    </div>
  );
}

/**
 * U2 T4 task frame, directly under the byline and above the tool:
 * input -> output in user language ("I have ... / I want ..."), the
 * prefilled worked example labelled as an example (registry example or
 * page presets), and the 1-2-3-4 sequence so learning is a path.
 * Compact by design — the tool itself stays above the fold.
 */
export function ToolTaskFrame({ slug, hasPresets = false }) {
  const facets = getToolFacets({ slug });
  const inputs = facets.inputTypes.map(toolFacetLabel).join(' / ');
  const outputs = facets.outputTypes.map(toolFacetLabel).join(' / ');
  const example = examplesForTool(slug)[0];
  return (
    <div className="u2-tool-frame">
      {inputs && outputs && (
        <p className="u2-tool-io">
          <span className="u2-tool-io-k">I have</span>
          <b>{inputs}</b>
          <span className="u2-tool-io-arrow" aria-hidden="true">→</span>
          <span className="u2-tool-io-k">I want</span>
          <b>{outputs}</b>
        </p>
      )}
      {(example || hasPresets) && (
        <p data-story="rise" className="u2-tool-example">
          <b>Worked example — already filled in.</b>{' '}
          {example ? (
            <>
              {example.label}
              {example.blurb ? <> — {example.blurb}</> : null}{' '}
              <Link to={buildToolDeepLink(slug, { exampleId: example.id })}>
                Reload this example
              </Link>{' '}
              or just change one thing below and watch the result move.
            </>
          ) : (
            <>Change one thing below and watch the result move; the presets load other worked examples.</>
          )}
        </p>
      )}
      <ol data-story="stagger" className="u2-tool-steps" aria-label="How this page works">
        <li><span className="u2-tool-step-n" aria-hidden="true">1</span><a href="#tool">Your input</a></li>
        <li><span className="u2-tool-step-n" aria-hidden="true">2</span><a href="#tool">Result, explained</a></li>
        <li><span className="u2-tool-step-n" aria-hidden="true">3</span><a href="#why">Why this result</a></li>
        <li><span className="u2-tool-step-n" aria-hidden="true">4</span><a href="#keep-going">Keep going</a></li>
      </ol>
    </div>
  );
}

const railKickerCls =
  'text-[11px] font-extrabold uppercase tracking-[0.16em] text-rust-500';

/** Catalog entry + domain + same-domain siblings for a tool slug. */
export function getToolSiblings(slug) {
  const catalogTool = TOOLS.find((t) => t.slug === slug);
  const domain = TOOL_DOMAINS.find((d) => d.id === catalogTool?.domain) || null;
  const siblings = catalogTool?.domain
    ? TOOLS.filter((t) => !t.external && t.domain === catalogTool.domain && t.slug !== slug)
        .sort((a, b) => (a.popularityRank ?? 999) - (b.popularityRank ?? 999))
    : [];
  return { catalogTool, domain, siblings };
}

/** The one breadcrumb line: ← Tools · Domain (kicker merged, never repeated). */
export function ToolBreadcrumb({ domain }) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="-my-3 flex flex-wrap items-center text-sm font-semibold text-rust-600 dark:text-[#E8936F]"
    >
      <Link to="/tools" className="inline-flex min-h-11 items-center hover:underline">
        ← Tools
      </Link>
      {domain && (
        <>
          <span aria-hidden="true" className="mx-1.5 text-rust-400 dark:text-rust-300">·</span>
          <Link
            to={`/tools?cat=${domain.id}`}
            className="inline-flex min-h-11 items-center hover:underline"
          >
            {domain.shortLabel}
          </Link>
        </>
      )}
    </nav>
  );
}

/** Inline byline directly under the title — replaces chips/metadata table. */
export function ToolByline({ updated, children }) {
  return (
    <p className="mt-2 text-[15px] text-ink-muted">
      By <Link to="/about" className="underline decoration-paper-600 underline-offset-2 hover:text-rust-600">Sainath Reddy</Link> · Free · runs in your browser · nothing uploaded
      {updated ? <> · Updated {updated}</> : null}
      {children}
    </p>
  );
}

/**
 * Read next — Articles. Plain text links, always before sibling tools.
 * items: [{ href, title, meta? }] (meta = kind/blurb line, optional).
 */
export function ArticlesFirst({ items = [], className = '' }) {
  if (!items.length) return null;
  return (
    <section aria-label="Read next — Articles" className={className}>
      <p className={railKickerCls}>Read next — Articles</p>
      <ul className="mt-3 space-y-3">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              to={item.href}
              className="font-serif text-[17px] font-semibold leading-snug text-ink hover:text-rust-600"
            >
              {item.title}
            </Link>
            {item.meta && <span className="block text-[13px] text-ink-faint">{item.meta}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Rust coffee block — rail on desktop, end of page on mobile, never floating. */
/**
 * Prefilled-example deep links for this tool (?ex=<id>). Plain text,
 * same rail treatment as Articles; rendered after Articles so reading
 * stays first. Links are shareable — opening one prefills the tool.
 */
export function ToolExamples({ slug, className = '' }) {
  const examples = examplesForTool(slug);
  if (!examples.length) return null;
  return (
    <section aria-label="Try a prefilled example" className={className}>
      <p className={railKickerCls}>Try a prefilled example</p>
      <ul className="mt-3 space-y-3">
        {examples.map((example) => (
          <li key={example.id}>
            <Link
              to={buildToolDeepLink(slug, { exampleId: example.id })}
              className="font-serif text-[17px] font-semibold leading-snug text-ink hover:text-rust-600"
            >
              {example.label}
            </Link>
            {example.blurb && (
              <span className="block text-[13px] text-ink-faint">{example.blurb}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CoffeeBlock({ slug, className = '' }) {
  return (
    <section aria-label="Support DataEngineer Hub" className={className}>
      <p className={railKickerCls}>Support the shelf</p>
      <h3 className="mt-2 font-serif text-lg font-semibold text-ink">
        Saved you a spreadsheet?
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
        Every tool here is free, with no signup and no email gate. If this one
        helped, a coffee keeps the next one coming.
      </p>
      <div className="mt-4">
        <SupportButton variant="rustBlock" source={`tool_${slug}`} />
      </div>
    </section>
  );
}

/**
 * Mobile-only collapsed sibling index, after the content:
 * "More SQL & query tools (5 tools)" expanding to plain text links.
 */
export function MoreToolsDisclosure({ domain, siblings = [], allCount, className = '' }) {
  if (!siblings.length) return null;
  const label = domain ? `More ${domain.shortLabel} tools` : 'More tools';
  return (
    <details
      className={`group rounded-2xl border border-paper-500 bg-paper-50 px-5 py-4 ${className}`}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-serif text-[17px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
        {label}
        <span
          className="shrink-0 text-rust-500 transition-transform group-open:rotate-180"
          aria-hidden="true"
        >
          ▾
        </span>
      </summary>
      <ul className="mt-3 space-y-2.5 border-t border-paper-400 pt-3 text-[15px]">
        {siblings.map((tool) => (
          <li key={tool.slug}>
            <Link to={toolHref(tool)} className="text-ink-body hover:text-rust-600">
              {tool.title}
            </Link>
          </li>
        ))}
        {domain && (
          <li>
            <Link
              to={`/tools?cat=${domain.id}`}
              className="font-bold text-rust-600 hover:underline"
            >
              All {domain.shortLabel} tools →
            </Link>
          </li>
        )}
      </ul>
    </details>
  );
}

/**
 * Desktop slim rail: plain text, no cards, not sticky/floating.
 * Order per v3 mock: On this page → Read next — Articles → More tools
 * (3 siblings + All N →) → coffee. Hidden below lg (mobile gets
 * ArticlesFirst + MoreToolsDisclosure + CoffeeBlock in flow instead).
 */
export function ToolDetailRail({
  slug,
  toc = [],
  articles = [],
  domain,
  siblings = [],
  allCount,
  railExtras = null,
}) {
  const railSiblings = siblings.slice(0, 3);
  return (
    <aside className="hidden lg:block" aria-label="Tool sidebar">
      {toc.length > 0 && (
        <nav aria-label="On this page">
          <p className={railKickerCls}>On this page</p>
          <ul className="mt-3 space-y-2 text-sm">
            {toc.map((item) => (
              <li key={item.id}>
                <a href={`#${item.id}`} className="text-ink-body hover:text-rust-600">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {articles.length > 0 && (
        <ArticlesFirst
          items={articles}
          className={toc.length > 0 ? 'mt-7 border-t border-paper-400 pt-6' : ''}
        />
      )}

      <ToolExamples slug={slug} className="mt-7 border-t border-paper-400 pt-6" />

      {railSiblings.length > 0 && (
        <section
          aria-label={domain ? `More ${domain.shortLabel} tools` : 'More tools'}
          className="mt-7 border-t border-paper-400 pt-6"
        >
          <p className={railKickerCls}>
            {domain ? `More in ${domain.shortLabel}` : 'More tools'}
          </p>
          <ul className="mt-3 space-y-2.5 text-[15px]">
            {railSiblings.map((tool) => (
              <li key={tool.slug}>
                <Link to={toolHref(tool)} className="text-ink-body hover:text-rust-600">
                  {tool.title}
                </Link>
              </li>
            ))}
            {domain && (
              <li>
                <Link
                  to={`/tools?cat=${domain.id}`}
                  className="font-bold text-rust-600 hover:underline"
                >
                  All {domain.shortLabel} tools →
                </Link>
              </li>
            )}
          </ul>
        </section>
      )}

      {railExtras}
      <CoffeeBlock slug={slug} className="mt-7 border-t border-paper-400 pt-6" />
    </aside>
  );
}

export default function ToolPageShell({
  // --- v1 props (unchanged) ---
  slug,
  name,
  seoTitle,
  seoDescription,
  keywords,
  icon: _icon, // accepted for compatibility; v3 title carries no icon box
  intro,
  updated = 'December 2026',
  guide = [],
  faq = [],
  children,
  // --- v2 optional props ---
  kind, // e.g. 'Calculator' — defaults to the catalog entry's kind
  minutes: _minutes, // accepted; byline replaces the trust chips
  author: _author = 'Sainath Reddy', // accepted; byline is free · in-browser
  presets = [], // [{ id, label, active, onSelect }] — tool controls, stay with the tool
  trustItems: _trustItems, // accepted; byline replaces the trust strip
  formula, // { title?, code, note? }
  assumptions = [], // [{ label, defaultValue, changeWhen }]
  examples = [], // [{ tag, title, body, result, resultNote }]
  relatedReading = [], // [{ kind, title, href, meta }] — Articles, rendered first
  stackpile = null, // { href?, label?, blurb? } — only where a genuine handoff exists
  showRelated = true,
  railExtras = null,
}) {
  const url = `/tools/${slug}`;
  // 44 ported tools get the reciprocal Stackpile companion link by default;
  // an explicit stackpile prop still wins.
  const stackpileLink = stackpile || stackpileCompanion(slug);
  const { catalogTool, domain, siblings } = useMemo(() => getToolSiblings(slug), [slug]);
  const kindLabel = kind || catalogTool?.kind || 'Tool';
  const [linkStatus, setLinkStatus] = useState(null); // 'copied' | 'failed' | null
  const linkCopied = linkStatus === 'copied';
  const storyRef = useRef(null);
  useStoryLite(storyRef, [slug]);

  // Sibling tools for rail/disclosure: same-domain siblings only, so the
  // disclosure stays same-domain;
  // lineage neighbours within the domain sort first. No domain in the
  // catalog → fall back to lineage neighbours under a plain "More tools".
  const relatedTools = useMemo(() => {
    if (!showRelated) return [];
    const { upstream, downstream } = getToolLineage(slug);
    const lineageSlugs = [...downstream, ...upstream]
      .map(({ tool }) => tool?.slug)
      .filter(Boolean);
    if (siblings.length) {
      const rank = (tool) => {
        const i = lineageSlugs.indexOf(tool.slug);
        return i === -1 ? lineageSlugs.length : i;
      };
      return [...siblings].sort((a, b) => rank(a) - rank(b));
    }
    const seen = new Set([slug]);
    return [...downstream, ...upstream]
      .map(({ tool }) => tool)
      .filter((tool) => {
        if (!tool || tool.external || seen.has(tool.slug)) return false;
        seen.add(tool.slug);
        return true;
      });
  }, [slug, siblings, showRelated]);

  const articles = useMemo(() => {
    const supplied = relatedReading.map((item) => ({
      href: item.href,
      title: item.title,
      meta: [item.kind, item.meta].filter(Boolean).join(' · ') || undefined,
    }));
    const seen = new Set(supplied.map((item) => item.href));
    // Registry Articles (toolArticleLinks) fill the rail for every tool;
    // anything the page curates explicitly stays first.
    const rail = [...supplied, ...articlesForTool(slug).filter((item) => !seen.has(item.href))];
    // Matched tools link their interview track (sparse, contextual).
    const track = /snowflake|cortex|warehouse|credit/.test(slug) ? ['snowflake', 'Snowflake interview track: cost & performance blocks']
      : /dbt/.test(slug) ? ['dbt', 'dbt interview track: tests, contracts & slim CI']
      : /airflow|cron|dag/.test(slug) ? ['airflow', 'Airflow interview track: backfill & idempotency']
      : /sql|join|window/.test(slug) ? ['sql', 'SQL interview track: grain, windows & traps']
      : /kafka|spark|parquet|avro|iceberg|delta/.test(slug) ? ['spark-kafka', 'Spark & Kafka interview track']
      : /s3|aws|glue|athena/.test(slug) ? ['aws', 'AWS interview track']
      : null;
    if (track) rail.push({ href: `/interview-prep/${track[0]}/`, title: track[1], meta: 'Interview prep' });
    return rail;
  }, [relatedReading, slug]);

  const toc = useMemo(() => {
    const items = [{ id: 'tool', label: kindLabel === 'Calculator' ? 'Calculator' : 'The tool' }];
    guide.forEach((section) => items.push({ id: slugifyHeading(section.h), label: section.h }));
    if (formula) items.push({ id: 'formula', label: formula.title || 'Formula' });
    if (assumptions.length > 0) items.push({ id: 'assumptions', label: 'Assumptions' });
    if (examples.length > 0) items.push({ id: 'worked-examples', label: 'Worked examples' });
    if (faq.length > 0) items.push({ id: 'faq', label: 'FAQ' });
    return items;
  }, [guide, formula, assumptions, examples, faq, kindLabel]);

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  const copyLink = async () => {
    const ok = await copyTextToClipboard(window.location.href);
    setLinkStatus(ok ? 'copied' : 'failed');
    setTimeout(() => setLinkStatus(null), ok ? 2000 : 3200);
  };

  return (
    <>
      <MetaTags
        title={fitLongTitle(seoTitle)}
        description={seoDescription}
        keywords={keywords}
        url={url}
        type="website"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'Tools', url: '/tools' },
          ...(domain ? [{ name: domain.shortLabel, url: `/tools?cat=${domain.id}` }] : []),
          { name, url },
        ]}
        faqSchema={faqSchema}
      />
      <div ref={storyRef} className="mx-auto deh-frame px-4 py-5 text-ink sm:px-6 sm:py-8">
        <ToolBreadcrumb domain={domain} />

        <h1 className="mt-3 font-serif text-3xl font-semibold leading-tight text-ink md:text-[2.6rem] md:leading-[1.1]">
          {name}
        </h1>
        <ToolByline updated={updated}>
          {' · '}
          <button
            type="button"
            aria-live="polite"
            onClick={copyLink}
            className={`inline-block font-medium text-rust-600 hover:underline qm-copy-btn${linkCopied ? ' is-copied' : ''}`}
          >
            {linkCopied ? 'Link copied' : linkStatus === 'failed' ? 'Copy failed — copy the address bar URL' : 'Copy link'}
          </button>
        </ToolByline>

        <ToolTaskFrame slug={slug} hasPresets={presets.length > 0} />

        {/* Example presets are tool controls — they stay with the tool. */}
        {presets.length > 0 && (
          <div data-story="stagger" className="mt-5 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            <span className="font-medium">Worked examples:</span>
            {presets.map((preset) => (
              <button
                key={preset.id || preset.label}
                type="button"
                onClick={() => preset.onSelect?.(preset)}
                aria-pressed={Boolean(preset.active)}
                className={`max-w-full whitespace-normal break-words rounded-full px-3.5 py-1.5 text-left text-[13.5px] font-semibold leading-snug transition-colors ${
                  preset.active
                    ? 'border border-rust-500 bg-rust-50 text-rust-700'
                    : 'border border-paper-600 bg-paper-50 text-ink-body hover:border-rust-400 hover:text-rust-600'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}

        {/* The tool itself, above the fold — prose never pushes it down. */}
        <div id="tool" className="mt-5 scroll-mt-24">
          {children}
        </div>

        {/* Intro prose follows the tool (v3: content first, explanation after).
            Step 3 anchor: why this result. */}
        {intro && (
          <p id="why" className="mt-8 max-w-3xl scroll-mt-24 text-lg leading-relaxed text-ink-muted">{intro}</p>
        )}
        {!intro && <span id="why" className="block scroll-mt-24" aria-hidden="true" />}

        <Suspense fallback={null}>
          <AdPlacement />
        </Suspense>

        {/* Content + slim plain-text rail (desktop). Rail is not sticky. */}
        <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_260px]">
          <main className="min-w-0">
            {guide.map((section) => (
              <section key={section.h} id={slugifyHeading(section.h)} className="mb-10 scroll-mt-24">
                <h2 className="mb-3 font-serif text-2xl font-semibold text-ink sm:text-[1.7rem]">
                  {section.h}
                </h2>
                {(section.p || []).map((para, i) => (
                  <p key={i} className="mb-3 leading-relaxed text-ink-muted">
                    {para}
                  </p>
                ))}
                {section.list && (
                  <ul className="mb-3 list-disc space-y-1.5 pl-5 leading-relaxed text-ink-muted">
                    {section.list.map((li) => (
                      <li key={li}>{li}</li>
                    ))}
                  </ul>
                )}
                {section.code && (
                  <pre className="mb-3 overflow-x-auto rounded-2xl bg-[#1B1A17] p-5 font-mono text-sm leading-relaxed text-[#EDE6D6]">
                    {section.code}
                  </pre>
                )}
              </section>
            ))}

            {formula && (
              <section id="formula" className="mb-10 scroll-mt-24">
                <h2 className="mb-3 font-serif text-2xl font-semibold text-ink sm:text-[1.7rem]">
                  {formula.title || 'The formula'}
                </h2>
                <pre className="overflow-x-auto rounded-2xl bg-[#1B1A17] p-5 font-mono text-sm leading-relaxed text-[#EDE6D6]">
                  {formula.code}
                </pre>
                {formula.note && <p className="mt-3 leading-relaxed text-ink-muted">{formula.note}</p>}
              </section>
            )}

            {assumptions.length > 0 && (
              <section id="assumptions" className="mb-10 scroll-mt-24">
                <h2 className="mb-3 font-serif text-2xl font-semibold text-ink sm:text-[1.7rem]">
                  Assumptions
                </h2>
                {/* Table scrolls in its own box with an edge fade — no scroll-hint text. */}
                <div className="relative">
                  <div className="overflow-x-auto rounded-2xl border border-paper-500 bg-paper-50">
                    <table className="w-full min-w-[560px] border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-paper-500 bg-paper-300 text-left">
                          <th scope="col" className="px-5 py-3 text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-ink-faint">Assumption</th>
                          <th scope="col" className="px-5 py-3 text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-ink-faint">Default</th>
                          <th scope="col" className="px-5 py-3 text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-ink-faint">Change it when</th>
                        </tr>
                      </thead>
                      <tbody>
                        {assumptions.map((row) => (
                          <tr key={row.label} className="border-b border-paper-400 last:border-b-0">
                            <td className="px-5 py-3.5 font-semibold text-ink">{row.label}</td>
                            <td className="px-5 py-3.5 text-ink-muted">{row.defaultValue}</td>
                            <td className="px-5 py-3.5 text-ink-muted">{row.changeWhen}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-10 rounded-r-2xl bg-gradient-to-l from-paper-50 to-transparent lg:hidden"
                  />
                </div>
              </section>
            )}

            {examples.length > 0 && (
              <section id="worked-examples" className="mb-10 scroll-mt-24">
                <h2 className="mb-4 font-serif text-2xl font-semibold text-ink sm:text-[1.7rem]">
                  Worked examples
                </h2>
                <div data-story="stagger" className="grid gap-4 sm:grid-cols-3">
                  {examples.map((example) => (
                    <article key={example.title} className="flex flex-col rounded-2xl border border-paper-500 bg-paper-50 p-5">
                      {example.tag && (
                        <p className="text-[11px] font-extrabold uppercase tracking-[0.13em] text-rust-500">
                          {example.tag}
                        </p>
                      )}
                      <h3 className="mt-2 font-serif text-lg font-semibold leading-snug text-ink">
                        {example.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{example.body}</p>
                      {example.result && (
                        <p className="mt-auto pt-4">
                          <b className="font-serif text-2xl font-semibold text-ink">{example.result}</b>
                          {example.resultNote && (
                            <small className="block text-xs text-ink-faint">{example.resultNote}</small>
                          )}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            )}

            {faq.length > 0 && (
              <section id="faq" className="scroll-mt-24">
                <h2 className="mb-4 font-serif text-2xl font-semibold text-ink sm:text-[1.7rem]">
                  Questions engineers ask
                </h2>
                <div className="space-y-3">
                  {faq.map((f, idx) => (
                    <details
                      key={f.q}
                      data-story-details
                      open={idx === 0}
                      className="group rounded-2xl border border-paper-500 bg-paper-50 px-5 py-4"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-serif text-[17px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                        {f.q}
                        <span className="shrink-0 text-xl leading-none text-rust-500 transition-transform group-open:rotate-45" aria-hidden="true">
                          +
                        </span>
                      </summary>
                      <p className="mt-3 text-sm leading-relaxed text-ink-muted">{f.a}</p>
                    </details>
                  ))}
                </div>
              </section>
            )}

            {/* Audit cross-links: related tools, cheat sheet, go-deeper
                article, deep reference (phase-filtered by the gate). */}
            <ToolCrossLinks slug={slug} className="mb-10" />
          </main>

          <ToolDetailRail
            slug={slug}
            toc={toc}
            articles={articles}
            domain={siblings.length ? domain : null}
            siblings={relatedTools}
            allCount={siblings.length + 1}
            railExtras={railExtras}
          />
        </div>

        {/* Mobile related order: Articles first, then collapsed sibling
            tools, then coffee. Desktop gets these in the rail instead. */}
        <ArticlesFirst
          items={articles}
          className="mt-12 border-t border-paper-400 pt-8 lg:hidden"
        />
        <ToolExamples slug={slug} className="mt-10 lg:hidden" />
        <MoreToolsDisclosure
          domain={siblings.length ? domain : null}
          siblings={relatedTools}
          allCount={siblings.length + 1}
          className="mt-8 lg:hidden"
        />
        <CoffeeBlock
          slug={slug}
          className="mt-10 border-t border-paper-400 pt-8 lg:hidden"
        />

        {/* Stackpile reciprocal-link slot — only where the page passes one,
            per Catalog Plan §6 (sparse, contextual handoffs). */}
        {stackpileLink && (
          <section
            className="mt-12 flex flex-col gap-4 rounded-[20px] border-[1.5px] border-dashed border-paper-600 bg-paper-50 p-6 sm:p-7 lg:flex-row lg:items-center lg:gap-7"
            aria-label="Stackpile"
          >
            <div className="font-serif text-[22px] font-bold text-ink">
              Stack<span className="text-rust-500">pile</span>
            </div>
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                {stackpileLink.label || STACKPILE_LINK.heading}
              </h2>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-muted">
                {stackpileLink.blurb || STACKPILE_LINK.attribution}
              </p>
            </div>
            <a
              href={stackpileLink.href || STACKPILE_LINK.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl border-[1.5px] border-ink bg-paper-50 px-5 py-3 text-sm font-bold text-ink transition-colors hover:border-rust-500 hover:text-rust-600 lg:ml-auto lg:self-center"
            >
              {stackpileLink.href ? 'Open on Stackpile' : STACKPILE_LINK.cta}
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </section>
        )}

        {/* One dark Weekly block, at the end. Footer carries none. */}
        <DarkNewsletterBlock source="tool_detail" className="mt-12" />
      </div>
    </>
  );
}
