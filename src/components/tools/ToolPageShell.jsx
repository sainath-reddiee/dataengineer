// Shared chrome for the simple client-side tools: SEO tags, schema, heading,
// ad slot, guide text, related links and FAQ. Keeps each tool page focused on
// its own calculator logic.
import React, { Suspense } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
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
  related = [],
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

      <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
        <div>
          <div className="inline-block px-3 py-1 mb-3 text-xs font-medium text-cyan-300 bg-cyan-900/30 border border-cyan-700/50 rounded-full">
            Last updated: {updated} &middot; Runs entirely in your browser
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-3 flex items-center gap-3">
            {Icon && <Icon className="w-8 h-8 text-cyan-400" />}
            {name}
          </h1>
          <p className="text-gray-300 text-lg max-w-3xl">{intro}</p>
        </div>

        {children}

        <Suspense fallback={null}>
          <AdPlacement />
        </Suspense>

        {guide.length > 0 && (
          <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-6 space-y-6">
            {guide.map((g) => (
              <section key={g.h}>
                <h2 className="text-2xl font-semibold text-white mb-3">{g.h}</h2>
                {g.p.map((para, i) => (
                  <p key={i} className="text-gray-300 text-sm leading-relaxed mb-3">{para}</p>
                ))}
                {g.list && (
                  <ul className="list-disc pl-5 text-gray-300 text-sm leading-relaxed space-y-1">
                    {g.list.map((li) => <li key={li}>{li}</li>)}
                  </ul>
                )}
              </section>
            ))}
          </div>
        )}

        {related.length > 0 && (
          <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-6">
            <h2 className="text-2xl font-semibold text-white mb-4">Related tools</h2>
            <div className="grid md:grid-cols-2 gap-4">
              {related.map((r) => (
                <Link key={r.to} to={r.to} className="block p-4 bg-slate-900/50 hover:bg-slate-900 border border-slate-700 hover:border-cyan-500 rounded-xl">
                  <div className="text-cyan-300 font-medium mb-1">{r.title} &rarr;</div>
                  <div className="text-gray-400 text-sm">{r.text}</div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {faq.length > 0 && (
          <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-6">
            <h2 className="text-2xl font-semibold text-white mb-4">Frequently asked questions</h2>
            <div className="space-y-4">
              {faq.map((f) => (
                <details key={f.q} className="group border border-slate-700 rounded-xl px-4 py-3 open:bg-slate-800/70">
                  <summary className="cursor-pointer text-white font-medium list-none flex items-center justify-between">
                    {f.q}
                    <span className="text-cyan-400 group-open:rotate-45 transition-transform text-xl">+</span>
                  </summary>
                  <p className="mt-3 text-gray-300 text-sm leading-relaxed">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
