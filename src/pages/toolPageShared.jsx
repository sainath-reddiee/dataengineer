// src/pages/toolPageShared.jsx
// Shared shell for Batch T1 tools: SEO meta + JSON-LD, cream/rust theme
// tokens (bg-background / bg-card / text-primary from index.css), copy /
// download helpers, FAQ and related-links blocks. Keeping this in one
// file means each tool page is mostly its own logic and prose.
//
// Detail v3 (19 Dec 2026): ToolShell follows the same content-first
// pattern as ToolPageShell — one breadcrumb (← Tools · Domain), title +
// inline byline (free · in-browser), tool above the fold (intro/badge
// prose below the tool, no badge pill), Articles first, desktop slim
// plain-text rail / mobile collapsed "More X tools (N tools)" disclosure
// after the content, rust coffee in rail/end, one dark Weekly newsletter
// at the end, nothing sticky or floating.
import React, { useCallback, useMemo, useState, Suspense } from 'react';
import { Helmet } from 'react-helmet-async';
import { Copy, Check, Download, AlertTriangle } from 'lucide-react';
import MetaTags from '@/components/SEO/MetaTags';
import DarkNewsletterBlock from '@/components/hybrid/DarkNewsletterBlock';
import { isAdSenseNoindexPath } from '@/data/adsenseQualityGate';
import { articlesForTool } from '@/data/toolArticleLinks';
import ToolCrossLinks from '@/components/tools/ToolCrossLinks';
import {
  ArticlesFirst,
  CoffeeBlock,
  ToolExamples,
  MoreToolsDisclosure,
  ToolBreadcrumb,
  ToolByline,
  ToolDetailRail,
  getToolSiblings,
} from '@/components/tools/ToolPageShell';

const AdPlacement = React.lazy(() => import('@/components/AdPlacement'));

export function downloadText(filename, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function CopyButton({ text, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);
  const onCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable — user can select the text */ }
  }, [text]);
  return (
    <button type="button" onClick={onCopy}
      className="inline-flex items-center gap-1 px-3 py-1 text-xs bg-secondary hover:bg-accent border border-border rounded-lg text-foreground">
      {copied ? <><Check className="w-3 h-3 text-primary" /> Copied</> : <><Copy className="w-3 h-3" /> {label}</>}
    </button>
  );
}

export function DownloadButton({ filename, text, label = 'Download', type }) {
  return (
    <button type="button" onClick={() => downloadText(filename, text, type)}
      className="inline-flex items-center gap-1 px-3 py-1 text-xs bg-secondary hover:bg-accent border border-border rounded-lg text-foreground">
      <Download className="w-3 h-3" /> {label}
    </button>
  );
}

export function ErrorBox({ errors }) {
  if (!errors?.length) return null;
  return (
    <div role="alert" className="rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-foreground space-y-1">
      {errors.map((e, i) => <p key={i} className="flex gap-2"><AlertTriangle className="w-4 h-4 shrink-0 text-destructive" />{e}</p>)}
    </div>
  );
}

export function WarningList({ warnings, title = 'Warnings — read before you ship this' }) {
  if (!warnings?.length) return null;
  return (
    <div className="rounded-2xl border border-primary/40 bg-accent/60 p-5">
      <h2 className="font-serif text-xl font-semibold text-foreground mb-3 flex items-center gap-2">
        <AlertTriangle className="w-5 h-5 text-primary" /> {title}
      </h2>
      <ul className="list-disc pl-5 space-y-1.5 text-sm text-foreground/90 leading-relaxed">
        {warnings.map((w, i) => <li key={i}>{w}</li>)}
      </ul>
    </div>
  );
}

export const inputCls = 'w-full bg-background border border-border rounded-lg text-foreground px-4 py-3 font-mono text-sm resize-y focus:outline-none focus:ring-2 focus:ring-ring';
export const panelCls = 'bg-card rounded-2xl border border-border p-4 shadow-sm';
export const sectionCls = 'bg-card rounded-2xl border border-border p-6 shadow-sm';
export const btnCls = 'px-3 py-2 text-xs bg-secondary hover:bg-accent border border-border rounded-lg text-foreground';
export const selectCls = 'bg-background border border-border rounded-lg text-foreground px-3 py-2 text-sm';

export default function ToolShell({
  slug, title, metaTitle, description, keywords, icon: _icon, badge, intro,
  faq, related, children,
}) {
  const url = `/tools/${slug}`;
  const indexable = !isAdSenseNoindexPath(url);
  const { domain, siblings } = useMemo(() => getToolSiblings(slug), [slug]);

  // Related split (v3 order): Articles/guides first, sibling tools after.
  // Curated related-tool links lead the sibling list so no internal link
  // is dropped; catalog domain siblings fill it out.
  const { articles, siblingTools } = useMemo(() => {
    const arts = [];
    const curatedTools = [];
    (related || []).forEach((r) => {
      if (r.to.startsWith('/tools/')) {
        curatedTools.push({ slug: r.to.replace('/tools/', ''), title: r.label });
      } else {
        arts.push({ href: r.to, title: r.label, meta: r.blurb });
      }
    });
    const seenHrefs = new Set(arts.map((a) => a.href));
    articlesForTool(slug).forEach((a) => {
      if (!seenHrefs.has(a.href)) arts.push(a);
    });
    const seen = new Set(curatedTools.map((t) => t.slug));
    const merged = [
      ...curatedTools,
      ...siblings.filter((t) => !seen.has(t.slug)),
    ];
    return { articles: arts, siblingTools: merged };
  }, [related, siblings, slug]);

  const softwareAppSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: title,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Web',
    description,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    url: `https://dataengineerhub.blog${url}`,
    publisher: { '@type': 'Organization', name: 'DataEngineer Hub', url: 'https://dataengineerhub.blog' },
  };
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((f) => ({
      '@type': 'Question', name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
  return (
    <>
      <MetaTags
        title={metaTitle}
        description={description}
        keywords={keywords}
        url={url}
        type="website"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'Tools', url: '/tools' },
          ...(domain ? [{ name: domain.shortLabel, url: `/tools?cat=${domain.id}` }] : []),
          { name: title, url },
        ]}
        faqSchema={faqSchema}
      />
      {/* Schema only when indexable — suppressed while the AdSense gate
          holds this tool noindexed, matching ToolPageShell. */}
      {indexable && (
        <Helmet>
          <script type="application/ld+json">{JSON.stringify(softwareAppSchema)}</script>
        </Helmet>
      )}
      <div className="mx-auto max-w-6xl px-4 py-5 text-ink sm:px-6 sm:py-8">
        <ToolBreadcrumb domain={domain} />

        <h1 className="mt-3 font-serif text-3xl font-semibold leading-tight text-ink md:text-[2.6rem] md:leading-[1.1]">
          {title}
        </h1>
        <ToolByline />

        {/* The tool itself, above the fold — prose never pushes it down. */}
        <div id="tool" className="mt-5 scroll-mt-24 space-y-6">
          {children}
        </div>

        {/* Intro + badge prose follow the tool (no badge pill above it). */}
        {(intro || badge) && (
          <div className="mt-8 max-w-3xl space-y-3 text-lg leading-relaxed text-ink-muted">
            {intro}
            {badge && <p className="text-sm font-medium text-rust-600">{badge}</p>}
          </div>
        )}

        <Suspense fallback={null}>
          <AdPlacement />
        </Suspense>

        {/* Mobile: Articles first, before the FAQ. Desktop: rail. */}
        <ArticlesFirst
          items={articles}
          className="mt-12 border-t border-paper-400 pt-8 lg:hidden"
        />
        <ToolExamples slug={slug} className="mt-10 lg:hidden" />

        <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_260px]">
          <main className="min-w-0">
            <section id="faq" className="scroll-mt-24">
              <h2 className="mb-4 font-serif text-2xl font-semibold text-ink sm:text-[1.7rem]">
                Frequently asked questions
              </h2>
              <div className="space-y-3">
                {faq.map((f, i) => (
                  <details
                    key={i}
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

            {/* Audit cross-links (same block as ToolPageShell). */}
            <ToolCrossLinks slug={slug} className="mt-10" />
          </main>

          <ToolDetailRail
            slug={slug}
            toc={[{ id: 'tool', label: 'The tool' }, { id: 'faq', label: 'FAQ' }]}
            articles={articles}
            domain={siblings.length ? domain : null}
            siblings={siblingTools}
            allCount={siblings.length + 1}
          />
        </div>

        {/* Mobile: collapsed sibling tools, then coffee. Desktop: rail. */}
        <MoreToolsDisclosure
          domain={siblings.length ? domain : null}
          siblings={siblingTools}
          allCount={siblings.length + 1}
          className="mt-8 lg:hidden"
        />
        <CoffeeBlock
          slug={slug}
          className="mt-10 border-t border-paper-400 pt-8 lg:hidden"
        />

        {/* One dark Weekly block, at the end. Footer carries none. */}
        <DarkNewsletterBlock source="tool_detail" className="mt-12" />
      </div>
    </>
  );
}
