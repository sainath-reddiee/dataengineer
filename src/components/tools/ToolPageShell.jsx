// Shared chrome for tool detail pages — v2 (Tools Design V2, 19 Dec 2026).
//
// Backward compatible: every v1 prop (slug, name, seoTitle, seoDescription,
// keywords, icon, intro, updated, guide, faq, children) keeps its meaning,
// so the 8 existing shell pages render unchanged in behaviour with the new
// presentation. New optional props add the v2 template slots from Catalog
// Plan §7: example presets, formula block, assumptions table, worked
// examples, sticky rail (TOC / coffee / keep-calculating / mini Weekly),
// related tools + reading, and a Stackpile reciprocal-link slot.
//
// Gate behaviour: robots meta and FAQ/breadcrumb schema are handled by
// MetaTags (suppressed while noindexed). The SoftwareApplication schema
// below is likewise emitted ONLY when the page is indexable — while
// ADSENSE_REVIEW_MODE is on, non-allowlisted tools emit no schema at all.
// Nothing here flips the gate or adds allowlist entries.
//
// Input/output split: wrap the tool body in <ToolWorkbench> (named export)
// or compose <ToolInputPanel> + <ToolOutputPanel> directly. The dark
// output panel is the v2 signature; <CopyTextButton> covers copy-output.
import React, { Suspense, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Copy,
  Loader2,
  Wrench,
} from 'lucide-react';
import MetaTags from '@/components/SEO/MetaTags';
import SupportButton from '@/components/Support/SupportButton';
import { isAdSenseNoindexPath } from '@/data/adsenseQualityGate';
import {
  STACKPILE_LINK,
  TOOLS,
  TOOL_DOMAINS,
  getDomainLabel,
  getToolLineage,
  toolHref,
} from '@/data/toolsCatalog';
import { TOOL_ICONS } from '@/data/toolIcons';
import { useNewsletter } from '@/hooks/useWordPress';
import { useFormSpamGuard } from '@/hooks/useFormSpamGuard';
import { trackNewsletterSignup } from '@/utils/analytics';

const AdPlacement = React.lazy(() => import('@/components/AdPlacement'));

const slugifyHeading = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Copy-to-clipboard button for tool output. `getText` may be a string or fn. */
export function CopyTextButton({ getText, label = 'Copy', className = '' }) {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    try {
      const text = typeof getText === 'function' ? getText() : getText;
      await navigator.clipboard.writeText(String(text ?? ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <button
      type="button"
      onClick={onCopy}
      className={
        className ||
        'inline-flex items-center gap-2 rounded-xl bg-rust-500 px-5 py-2.5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-rust-600'
      }
    >
      {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
      {copied ? 'Copied' : label}
    </button>
  );
}

/** Light input half of the v2 input/output split. */
export function ToolInputPanel({ title = 'Your inputs', children }) {
  return (
    <div className="rounded-[20px] border border-paper-500 bg-paper-50 p-6 sm:p-7">
      {title && <h2 className="mb-5 font-serif text-xl font-semibold text-ink">{title}</h2>}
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
  title = 'Result',
  headlineLabel,
  headline,
  subline,
  stats = [],
  actions,
  children,
}) {
  return (
    <div className="rounded-[20px] bg-[#1B1A17] p-6 text-[#FAF8F4] sm:p-7">
      <h2 className="font-serif text-xl font-semibold">{title}</h2>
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
          {subline && <p className="mt-1.5 text-sm text-[#B8B0A0]">{subline}</p>}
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

function RailNewsletter() {
  const [email, setEmail] = useState('');
  const [spamBlock, setSpamBlock] = useState(null);
  const { subscribe, loading, error, success, pending, reset } = useNewsletter();
  const { checkSpam, recordSuccess, cooldownSecs, honeypotProps } = useFormSpamGuard('newsletter');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || loading) return;
    const check = checkSpam({ email: email.trim().toLowerCase() });
    if (check.blocked) {
      setSpamBlock(check.reason === 'rate_limit' ? 'rate_limit' : 'Already subscribed — check your inbox.');
      return;
    }
    setSpamBlock(null);
    const result = await subscribe(email);
    if (result.success) {
      trackNewsletterSignup('tool_detail_rail');
      recordSuccess({ email: email.trim().toLowerCase() });
      setEmail('');
      setTimeout(() => reset(), 5000);
    }
  };

  return (
    <div className="rounded-2xl bg-[#1B1A17] p-5 text-[#FAF8F4]">
      <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-rust-300">
        Data Stack Weekly
      </p>
      <h3 className="mt-2 font-serif text-lg font-semibold">One sharp brief, every Friday</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-[#CFC7B8]">
        What changed, who should care, and what it costs or breaks.
      </p>
      {success ? (
        <p className="mt-4 inline-flex items-center gap-2 text-sm font-medium" role="status">
          <Check className="h-4 w-4 text-rust-300" aria-hidden="true" />
          {pending ? 'Click the confirmation link in your inbox.' : "You're subscribed. See you on Friday."}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-2.5" noValidate>
          <input {...honeypotProps} />
          <label htmlFor="tool-rail-newsletter-email" className="sr-only">
            Email address
          </label>
          <input
            id="tool-rail-newsletter-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            autoComplete="email"
            className="w-full rounded-xl border border-[#45403A] bg-[#2A2721] px-3.5 py-2.5 text-sm text-[#FAF8F4] placeholder:text-[#8A8274] focus:border-rust-400 focus:outline-none focus:ring-2 focus:ring-rust-500/40"
          />
          <button
            type="submit"
            disabled={loading || cooldownSecs > 0}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rust-500 px-4 py-2.5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-rust-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Subscribe free
          </button>
        </form>
      )}
      {spamBlock === 'rate_limit' && cooldownSecs > 0 && (
        <p className="mt-2 text-xs text-rust-200" role="status">
          Too many attempts — please wait {cooldownSecs}s.
        </p>
      )}
      {spamBlock && spamBlock !== 'rate_limit' && (
        <p className="mt-2 text-xs text-rust-200" role="status">{spamBlock}</p>
      )}
      {error && (
        <p className="mt-2 text-xs text-rust-200" role="alert">{error}</p>
      )}
    </div>
  );
}

export default function ToolPageShell({
  // --- v1 props (unchanged) ---
  slug,
  name,
  seoTitle,
  seoDescription,
  keywords,
  icon: Icon,
  intro,
  updated = 'December 2026',
  guide = [],
  faq = [],
  children,
  // --- v2 optional props ---
  kind, // e.g. 'Calculator' — defaults to the catalog entry's kind
  minutes, // e.g. 1 → "~1 minute" trust chip
  author = 'Sainath Reddy',
  presets = [], // [{ id, label, active, onSelect }]
  trustItems = [
    'Inputs never leave your browser',
    'No account, no email gate',
    'Formula and assumptions shown below',
  ],
  formula, // { title?, code, note? }
  assumptions = [], // [{ label, defaultValue, changeWhen }]
  examples = [], // [{ tag, title, body, result, resultNote }]
  relatedReading = [], // [{ kind, title, href, meta }]
  stackpile = null, // { href?, label?, blurb? } — render only where a genuine handoff exists
  showRelated = true,
  railExtras = null,
}) {
  const url = `/tools/${slug}`;
  const catalogTool = useMemo(() => TOOLS.find((t) => t.slug === slug), [slug]);
  const domain = TOOL_DOMAINS.find((d) => d.id === catalogTool?.domain);
  const domainLabel = catalogTool ? getDomainLabel(catalogTool) : '';
  const kindLabel = kind || catalogTool?.kind || 'Tool';
  const indexable = !isAdSenseNoindexPath(url);
  const [linkCopied, setLinkCopied] = useState(false);

  const relatedTools = useMemo(() => {
    if (!showRelated) return [];
    const { upstream, downstream } = getToolLineage(slug);
    const seen = new Set([slug]);
    const picked = [];
    [...downstream, ...upstream].forEach(({ tool, why }) => {
      if (tool && !tool.external && !seen.has(tool.slug) && picked.length < 3) {
        seen.add(tool.slug);
        picked.push({ tool, why });
      }
    });
    if (picked.length < 3 && catalogTool?.domain) {
      TOOLS.filter((t) => !t.external && t.domain === catalogTool.domain && !seen.has(t.slug))
        .sort((a, b) => (a.popularityRank ?? 999) - (b.popularityRank ?? 999))
        .forEach((tool) => {
          if (picked.length < 3) {
            seen.add(tool.slug);
            picked.push({ tool, why: null });
          }
        });
    }
    return picked;
  }, [slug, catalogTool, showRelated]);

  const toc = useMemo(() => {
    const items = [{ id: 'tool', label: kindLabel === 'Calculator' ? 'Calculator' : 'The tool' }];
    guide.forEach((section) => items.push({ id: slugifyHeading(section.h), label: section.h }));
    if (formula) items.push({ id: 'formula', label: formula.title || 'Formula' });
    if (assumptions.length > 0) items.push({ id: 'assumptions', label: 'Assumptions' });
    if (examples.length > 0) items.push({ id: 'worked-examples', label: 'Worked examples' });
    if (faq.length > 0) items.push({ id: 'faq', label: 'FAQ' });
    if (relatedTools.length > 0) items.push({ id: 'related-tools', label: 'Related tools' });
    return items;
  }, [guide, formula, assumptions, examples, faq, relatedTools, kindLabel]);

  const appSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Web',
    description: seoDescription,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    url: `https://dataengineerhub.blog${url}`,
    publisher: { '@type': 'Organization', name: 'DataEngineer Hub', url: 'https://dataengineerhub.blog' },
  };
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
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      setLinkCopied(false);
    }
  };

  const trustChips = [
    'Free, no signup',
    'Runs in your browser',
    `Updated ${updated}`,
    `By ${author}`,
    ...(minutes ? [`~${minutes} minute${minutes === 1 ? '' : 's'}`] : []),
  ];

  return (
    <>
      <MetaTags
        title={seoTitle}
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
      {/* Schema only when indexable — suppressed while the AdSense gate holds
          this tool noindexed (Catalog Plan §7.8). */}
      {indexable && (
        <Helmet>
          <script type="application/ld+json">{JSON.stringify(appSchema)}</script>
        </Helmet>
      )}

      <div className="mx-auto max-w-6xl px-4 py-8 text-ink sm:px-6 sm:py-10">
        {/* Breadcrumb into category */}
        <nav className="mb-6 flex flex-wrap items-center gap-1.5 text-sm" aria-label="Breadcrumb">
          <Link to="/" className="text-ink-muted transition-colors hover:text-ink">Home</Link>
          <ChevronRight className="h-4 w-4 text-ink-faint" aria-hidden="true" />
          <Link to="/tools" className="text-ink-muted transition-colors hover:text-ink">Tools</Link>
          {domain && (
            <>
              <ChevronRight className="h-4 w-4 text-ink-faint" aria-hidden="true" />
              <Link to={`/tools?cat=${domain.id}`} className="text-ink-muted transition-colors hover:text-ink">
                {domain.shortLabel}
              </Link>
            </>
          )}
          <ChevronRight className="h-4 w-4 text-ink-faint" aria-hidden="true" />
          <span className="font-semibold text-rust-600">{name}</span>
        </nav>

        {/* Title + standfirst + copy link */}
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:flex-wrap sm:gap-5">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">
              {domainLabel ? `${domainLabel} · ${kindLabel}` : `Free tool · ${kindLabel}`}
            </p>
            <h1 className="mt-3 flex items-start gap-3 font-serif text-3xl font-semibold leading-tight text-ink sm:items-center md:text-[2.6rem] md:leading-[1.1]">
              {Icon && (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-rust-100 bg-rust-50">
                  <Icon className="h-6 w-6 text-rust-500" aria-hidden="true" />
                </span>
              )}
              <span>{name}</span>
            </h1>
            <p className="mt-3 max-w-3xl text-lg leading-relaxed text-ink-muted">{intro}</p>
          </div>
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-paper-600 bg-paper-50 px-4 py-2 text-sm font-semibold text-ink-body transition-colors hover:border-rust-400 hover:text-rust-600 sm:ml-auto"
          >
            {linkCopied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            {linkCopied ? 'Link copied' : 'Copy link'}
          </button>
        </div>

        {/* Trust chips */}
        <ul className="mt-5 flex flex-wrap gap-2" aria-label="Tool facts">
          {trustChips.map((chip, idx) => (
            <li
              key={chip}
              className="inline-flex items-center gap-1.5 rounded-full border border-paper-500 bg-paper-50 px-3 py-1 text-xs font-medium text-ink-muted"
            >
              {idx < 2 && <span className="h-1.5 w-1.5 rounded-full bg-rust-500" aria-hidden="true" />}
              {chip}
            </li>
          ))}
        </ul>

        {/* Example presets */}
        {presets.length > 0 && (
          <div className="mt-7 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            <span className="font-medium">Try an example:</span>
            {presets.map((preset) => (
              <button
                key={preset.id || preset.label}
                type="button"
                onClick={() => preset.onSelect?.(preset)}
                aria-pressed={Boolean(preset.active)}
                className={`rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold transition-colors ${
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

        {/* The tool itself */}
        <div id="tool" className="mt-6 scroll-mt-24">
          {children}
        </div>

        {/* Trust strip */}
        {trustItems.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
            {trustItems.map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 shrink-0 text-rust-500" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        )}

        <Suspense fallback={null}>
          <AdPlacement />
        </Suspense>

        {/* Content + sticky rail */}
        <div className="mt-12 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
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
                <div className="overflow-x-auto rounded-2xl border border-paper-500 bg-paper-50">
                  <table className="w-full border-collapse text-sm">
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
              </section>
            )}

            {examples.length > 0 && (
              <section id="worked-examples" className="mb-10 scroll-mt-24">
                <h2 className="mb-4 font-serif text-2xl font-semibold text-ink sm:text-[1.7rem]">
                  Worked examples
                </h2>
                <div className="grid gap-4 sm:grid-cols-3">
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
          </main>

          {/* Sticky rail */}
          <aside className="space-y-5 lg:sticky lg:top-24">
            <nav className="rounded-2xl border border-paper-500 bg-paper-50 p-5" aria-label="On this page">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-rust-500">
                On this page
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {toc.map((item) => (
                  <li key={item.id}>
                    <a href={`#${item.id}`} className="text-ink-body transition-colors hover:text-rust-600">
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="rounded-2xl border border-rust-100 bg-rust-50 p-5">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-rust-500">
                Support the shelf
              </p>
              <h3 className="mt-2 font-serif text-lg font-semibold text-ink">
                Saved you a spreadsheet?
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                Every tool here is free, with no signup and no email gate. If this one helped, a
                coffee keeps the next one coming.
              </p>
              <div className="mt-4">
                <SupportButton variant="rustBlock" source={`tool_${slug}`} />
              </div>
            </div>

            {relatedTools.length > 0 && (
              <div className="rounded-2xl border border-paper-500 bg-paper-50 p-5">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-rust-500">
                  Keep calculating
                </p>
                <ul className="mt-2">
                  {relatedTools.map(({ tool }) => (
                    <li key={tool.slug} className="border-b border-paper-400 py-2.5 last:border-b-0">
                      <Link to={toolHref(tool)} className="group block">
                        <b className="block text-sm font-semibold text-ink group-hover:text-rust-600">
                          {tool.title}
                        </b>
                        <span className="text-xs text-ink-faint">{getDomainLabel(tool)}</span>
                      </Link>
                    </li>
                  ))}
                  {domain && (
                    <li className="py-2.5">
                      <Link to={`/tools?cat=${domain.id}`} className="text-sm font-bold text-rust-600 hover:underline">
                        All {domain.shortLabel.toLowerCase()} tools →
                      </Link>
                    </li>
                  )}
                </ul>
              </div>
            )}

            {railExtras}
            <RailNewsletter />
          </aside>
        </div>

        {/* Related tools */}
        {relatedTools.length > 0 && (
          <section id="related-tools" className="mt-14 scroll-mt-24" aria-label="Related tools">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">
              Related tools
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold text-ink">
              Price the rest of the stack
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {relatedTools.map(({ tool, why }) => {
                const RelatedIcon = TOOL_ICONS[tool.icon] || Wrench;
                return (
                  <Link
                    key={tool.slug}
                    to={toolHref(tool)}
                    className="group flex h-full flex-col rounded-[18px] border border-paper-500 bg-paper-50 p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-rust-300 hover:shadow-[0_14px_34px_rgba(80,55,20,0.10)]"
                  >
                    <span className="flex h-[42px] w-[42px] items-center justify-center rounded-[11px] border border-rust-100 bg-rust-50">
                      <RelatedIcon className="h-[21px] w-[21px] text-rust-500" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 font-serif text-[1.3rem] font-semibold leading-snug text-ink group-hover:text-rust-600">
                      {tool.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{why || tool.tagline}</p>
                    <div className="mt-auto pt-5">
                      <div className="flex items-center gap-2 border-t border-paper-400 pt-4 text-[12.5px] text-ink-faint">
                        <span>{getDomainLabel(tool)}</span>
                        <span className="ml-auto inline-flex items-center gap-1 text-sm font-bold text-rust-600">
                          Open tool <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Related reading */}
        {relatedReading.length > 0 && (
          <section className="mt-12" aria-label="Related reading">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">
              Related reading
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold text-ink">
              Understand it, not just the number
            </h2>
            <div className="mt-6 overflow-hidden rounded-[18px] border border-paper-500 bg-paper-50">
              {relatedReading.map((item) => (
                <Link
                  key={item.href}
                  to={item.href}
                  className="group flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-paper-400 px-5 py-4 last:border-b-0 hover:bg-paper-100"
                >
                  <span className="w-20 shrink-0 text-[11px] font-extrabold uppercase tracking-[0.12em] text-rust-500">
                    {item.kind}
                  </span>
                  <b className="min-w-0 flex-1 font-serif text-base font-semibold text-ink group-hover:text-rust-600">
                    {item.title}
                  </b>
                  {item.meta && <span className="text-[13px] text-ink-faint">{item.meta} →</span>}
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Stackpile reciprocal-link slot — only where the page passes one,
            per Catalog Plan §6 (sparse, contextual handoffs). */}
        {stackpile && (
          <section
            className="mt-12 flex flex-col gap-4 rounded-[20px] border-[1.5px] border-dashed border-[#D8C9AE] bg-[#FDFBF7] p-6 sm:p-7 lg:flex-row lg:items-center lg:gap-7"
            aria-label="Stackpile"
          >
            <div className="font-serif text-[22px] font-bold text-ink">
              Stack<span className="text-rust-500">pile</span>
            </div>
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                {stackpile.label || STACKPILE_LINK.heading}
              </h2>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-muted">
                {stackpile.blurb || STACKPILE_LINK.attribution}
              </p>
            </div>
            <a
              href={stackpile.href || STACKPILE_LINK.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl border-[1.5px] border-[#1B1A17] bg-paper-50 px-5 py-3 text-sm font-bold text-ink transition-colors hover:border-rust-500 hover:text-rust-600 lg:ml-auto lg:self-center"
            >
              {STACKPILE_LINK.cta}
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </section>
        )}
      </div>
    </>
  );
}
