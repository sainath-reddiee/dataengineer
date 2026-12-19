// src/pages/toolPageShared.jsx
// Shared shell for Batch T1 tools: SEO meta + JSON-LD, cream/rust theme
// tokens (bg-background / bg-card / text-primary from index.css), copy /
// download helpers, FAQ and related-links blocks. Keeping this in one
// file means each tool page is mostly its own logic and prose.
import React, { useCallback, useState, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Copy, Check, Download, AlertTriangle } from 'lucide-react';
import MetaTags from '@/components/SEO/MetaTags';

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
  slug, title, metaTitle, description, keywords, icon: Icon, badge, intro,
  faq, related, children,
}) {
  const url = `/tools/${slug}`;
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
          { name: title, url },
        ]}
        faqSchema={faqSchema}
      />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(softwareAppSchema)}</script>
      </Helmet>
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
        <div>
          <div className="inline-block px-3 py-1 mb-3 text-xs font-medium text-primary bg-accent border border-primary/30 rounded-full">
            {badge}
          </div>
          <h1 className="font-serif text-3xl md:text-4xl font-bold text-foreground mb-3 flex items-center gap-3">
            {Icon ? <Icon className="w-8 h-8 text-primary" /> : null}
            {title}
          </h1>
          <div className="text-muted-foreground text-lg max-w-3xl space-y-3">{intro}</div>
        </div>

        {children}

        <Suspense fallback={null}>
          <AdPlacement />
        </Suspense>

        {related?.length ? (
          <div className={sectionCls}>
            <h2 className="font-serif text-2xl font-semibold text-foreground mb-4">Related tools &amp; guides</h2>
            <div className="grid md:grid-cols-2 gap-4">
              {related.map((r) => (
                <Link key={r.to} to={r.to}
                  className="block p-4 bg-background hover:bg-accent/50 border border-border hover:border-primary rounded-xl">
                  <div className="text-primary font-medium mb-1">{r.label} →</div>
                  <div className="text-muted-foreground text-sm">{r.blurb}</div>
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        <div className={sectionCls}>
          <h2 className="font-serif text-2xl font-semibold text-foreground mb-4">Frequently asked questions</h2>
          <div className="space-y-4">
            {faq.map((f, i) => (
              <details key={i} className="group border border-border rounded-xl px-4 py-3 open:bg-accent/40">
                <summary className="cursor-pointer text-foreground font-medium list-none flex items-center justify-between">
                  {f.q}
                  <span className="text-primary group-open:rotate-45 transition-transform text-xl">+</span>
                </summary>
                <p className="mt-3 text-muted-foreground text-sm leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
