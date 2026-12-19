// Shared chrome for the simple client-side tools: SEO tags, schema, heading,
// ad slot, guide text, related links and FAQ. Keeps each tool page focused on
// its own calculator logic.
// D "Card Gallery" hybrid presentation: cream paper, ink, rust accent,
// editorial serif headings. Props, meta, schema and children are unchanged.
import React, { Suspense } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ChevronRight } from 'lucide-react';
import MetaTags from '@/components/SEO/MetaTags';

const AdPlacement = React.lazy(() => import('@/components/AdPlacement'));

export default function ToolPageShell({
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
}) {
  const url = `/tools/${slug}`;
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
    mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };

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
          { name, url },
        ]}
        faqSchema={faqSchema}
      />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(appSchema)}</script>
      </Helmet>

      <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 text-ink sm:px-6">
        <div>
          <nav className="mb-5 flex flex-wrap items-center gap-1.5 text-sm" aria-label="Breadcrumb">
            <Link to="/" className="text-ink-muted transition-colors hover:text-ink">Home</Link>
            <ChevronRight className="h-4 w-4 text-ink-faint" aria-hidden="true" />
            <Link to="/tools" className="text-ink-muted transition-colors hover:text-ink">Tools</Link>
            <ChevronRight className="h-4 w-4 text-ink-faint" aria-hidden="true" />
            <span className="font-medium text-rust-600">{name}</span>
          </nav>

          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rust-500">
            Free tool · No signup
          </p>
          <h1 className="mb-3 mt-3 flex items-start gap-3 font-serif text-3xl font-semibold leading-tight text-ink sm:items-center md:text-4xl">
            {Icon && (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-rust-100 bg-rust-50">
                <Icon className="h-6 w-6 text-rust-500" aria-hidden="true" />
              </span>
            )}
            <span>{name}</span>
          </h1>
          <p className="max-w-3xl text-lg leading-relaxed text-ink-muted">{intro}</p>
          <p className="mt-4 inline-block rounded-full border border-paper-600 bg-paper-50 px-3 py-1 text-xs font-medium text-ink-muted">
            Last updated: {updated} &middot; Runs entirely in your browser
          </p>
        </div>

        {children}

        <Suspense fallback={null}>
          <AdPlacement />
        </Suspense>

        {guide.length > 0 && (
          <div className="space-y-6 rounded-2xl border border-paper-500 bg-paper-50 p-6 sm:p-8">
            {guide.map((g) => (
              <section key={g.h}>
                <h2 className="mb-3 font-serif text-2xl font-semibold text-ink">{g.h}</h2>
                {g.p.map((para, i) => (
                  <p key={i} className="mb-3 text-sm leading-relaxed text-ink-muted">{para}</p>
                ))}
                {g.list && (
                  <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink-muted">
                    {g.list.map((li) => <li key={li}>{li}</li>)}
                  </ul>
                )}
              </section>
            ))}
          </div>
        )}

        {faq.length > 0 && (
          <div className="rounded-2xl border border-paper-500 bg-paper-50 p-6 sm:p-8">
            <h2 className="mb-4 font-serif text-2xl font-semibold text-ink">Frequently asked questions</h2>
            <div className="space-y-3">
              {faq.map((f) => (
                <details key={f.q} className="group rounded-xl border border-paper-500 bg-paper px-4 py-3 open:bg-paper-50">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium text-ink">
                    {f.q}
                    <span className="shrink-0 text-xl leading-none text-rust-500 transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-ink-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
