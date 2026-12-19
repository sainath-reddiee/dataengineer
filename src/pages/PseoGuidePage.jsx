import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import { generateBreadcrumbs } from '@/lib/seoConfig';

// How-to task matrix + error-fix guides (pSEO Batch 1, 19 Dec 2026).
// Held noindex behind the AdSense gate (see adsenseQualityGate.js) until approval.
const HOWTO_FILES = ['snowflake', 'dbt', 'bigquery', 'databricks', 'airflow', 'duckdb', 'spark', 'trino'];

async function loadGuides(kind) {
  if (kind === 'errors') {
    const mod = await import('@/data/pseo/errors/errors.json');
    return mod.default;
  }
  if (kind === 'reference') {
    const mod = await import('@/data/pseo/reference/reference.json');
    return mod.default;
  }
  const chunks = await Promise.all(
    HOWTO_FILES.map((p) => import(`@/data/pseo/howto/${p}.json`).then((m) => m.default).catch(() => []))
  );
  return chunks.flat();
}

const CodeBlock = ({ example }) => (
  <figure className="my-6">
    {example.title && <figcaption className="mb-2 text-sm font-medium text-ink">{example.title}</figcaption>}
    <pre className="overflow-x-auto rounded border border-paper-500 bg-paper-300 p-4 text-[13px] leading-relaxed text-ink">
      <code>{example.code}</code>
    </pre>
    {example.explanation && <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{example.explanation}</p>}
  </figure>
);

const SectionList = ({ heading, items }) =>
  items?.length ? (
    <section className="mt-10">
      <h2 className="font-serif text-[26px] font-semibold text-ink">{heading}</h2>
      {items.map((item, i) =>
        typeof item === 'string' ? (
          <p key={i} className="mt-3 text-[16px] leading-relaxed text-ink-body">{item}</p>
        ) : (
          <div key={i} className="mt-6">
            <h3 className="font-serif text-[20px] font-semibold text-ink">{item.title}</h3>
            <p className="mt-2 whitespace-pre-line text-[16px] leading-relaxed text-ink-body">{item.body}</p>
            {item.code && <CodeBlock example={{ code: item.code }} />}
          </div>
        )
      )}
    </section>
  ) : null;

export const PseoGuideHubPage = ({ kind }) => {
  const [guides, setGuides] = useState([]);
  useEffect(() => { loadGuides(kind).then(setGuides); }, [kind]);
  const isHowTo = kind === 'how-to';
  const title = isHowTo ? 'Data Engineering How-To Guides' : kind === 'reference' ? 'Data Engineering Reference' : 'Data Engineering Error Fixes';
  const breadcrumbs = generateBreadcrumbs(`/${kind}`, title);
  return (
    <>
      <MetaTags title={title} description={isHowTo
        ? 'Step-by-step data engineering task guides for Snowflake, dbt, BigQuery, Databricks, Airflow, DuckDB, Spark and Trino, with real code and pitfalls.'
        : kind === 'reference'
          ? 'SQL function, dbt and Airflow command, and warehouse cost-model reference pages with examples and pitfalls.'
          : 'Causes and fixes for common Snowflake, dbt, Airflow, BigQuery, Spark and Kafka errors, with code.'}
        type="website" breadcrumbs={breadcrumbs} />
      <div className="px-4 pb-16 pt-10 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <Breadcrumbs breadcrumbs={breadcrumbs} />
          <h1 className="mt-4 font-serif text-[36px] font-semibold text-ink">{title}</h1>
          <p className="mt-2 max-w-3xl text-[17px] text-ink-muted">
            {guides.length} guides. Written from production practice — what breaks, what I check first, and the code I actually run.
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {guides.map((g) => (
              <Link key={g.slug} to={`/${kind}/${g.slug}`} className="group border-t-2 border-rust-500 pt-4">
                <p className="font-mono text-[11px] uppercase tracking-wide text-rust-600">{g.platform}</p>
                <h2 className="mt-1 font-serif text-lg font-semibold leading-snug text-ink group-hover:text-rust-600">{g.title}</h2>
                <p className="mt-2 line-clamp-3 text-[15px] leading-relaxed text-ink-muted">{g.shortAnswer}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
};

export const PseoGuidePage = ({ kind }) => {
  const { slug } = useParams();
  const [guide, setGuide] = useState(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    loadGuides(kind).then((all) => {
      const found = all.find((g) => g.slug === slug);
      if (found) setGuide(found); else setMissing(true);
    });
  }, [kind, slug]);

  if (missing) {
    return (
      <div className="px-4 py-16 sm:px-6"><div className="mx-auto max-w-3xl">
        <h1 className="font-serif text-3xl font-semibold text-ink">Guide not found</h1>
        <p className="mt-3 text-ink-muted">Browse the <Link className="text-rust-600 underline" to={`/${kind}`}>full list</Link>.</p>
      </div></div>
    );
  }
  if (!guide) return <div className="px-4 py-16 text-ink-muted">Loading…</div>;

  const breadcrumbs = generateBreadcrumbs(`/${kind}/${slug}`, guide.title);
  const faqSchema = guide.faqs?.length ? {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: guide.faqs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
  } : null;

  return (
    <>
      <MetaTags title={guide.title} description={guide.shortAnswer} keywords={(guide.keywords || []).join(', ')}
        type="article" breadcrumbs={breadcrumbs} faqSchema={faqSchema} />
      <div className="px-4 pb-16 pt-10 sm:px-6">
        <article className="mx-auto max-w-3xl">
          <Breadcrumbs breadcrumbs={breadcrumbs} />
          <p className="kicker mt-4">{guide.platform} · {kind === 'how-to' ? 'How-to' : kind === 'reference' ? 'Reference' : 'Error fix'}</p>
          <h1 className="mt-2 font-serif text-[34px] font-semibold leading-tight text-ink sm:text-[42px]">{guide.title}</h1>
          <p className="mt-4 border-l-2 border-rust-500 pl-4 text-[17px] leading-relaxed text-ink-body">{guide.shortAnswer}</p>
          {guide.errorMessage && (
            <pre className="mt-6 overflow-x-auto rounded border border-paper-500 bg-paper-300 p-4 text-[13px] text-ink"><code>{guide.errorMessage}</code></pre>
          )}
          <p className="mt-6 whitespace-pre-line text-[17px] leading-relaxed text-ink-body">{guide.intro}</p>

          <SectionList heading="Causes" items={guide.causes} />
          <SectionList heading="Steps" items={guide.steps} />
          <SectionList heading="Fixes" items={guide.fixes} />

          {guide.codeExamples?.map((ex, i) => <CodeBlock key={i} example={ex} />)}

          {guide.pitfalls?.length > 0 && (
            <section className="mt-10">
              <h2 className="font-serif text-[26px] font-semibold text-ink">What breaks</h2>
              <ul className="mt-3 list-disc space-y-2 pl-6 text-[16px] leading-relaxed text-ink-body">
                {guide.pitfalls.map((p, i) => <li key={i}>{p}</li>)}
              </ul>
            </section>
          )}
          {guide.prevention?.length > 0 && (
            <section className="mt-10">
              <h2 className="font-serif text-[26px] font-semibold text-ink">Prevention</h2>
              <ul className="mt-3 list-disc space-y-2 pl-6 text-[16px] leading-relaxed text-ink-body">
                {guide.prevention.map((p, i) => <li key={i}>{p}</li>)}
              </ul>
            </section>
          )}

          {guide.faqs?.length > 0 && (
            <section className="mt-10">
              <h2 className="font-serif text-[26px] font-semibold text-ink">Frequently asked questions</h2>
              {guide.faqs.map((f, i) => (
                <div key={i} className="mt-5">
                  <h3 className="font-serif text-[19px] font-semibold text-ink">{f.question}</h3>
                  <p className="mt-1 text-[16px] leading-relaxed text-ink-body">{f.answer}</p>
                </div>
              ))}
            </section>
          )}

          {[
            ['Go deeper', guide.relatedArticles, '/articles/'],
            ['Related concepts', guide.relatedGlossary, '/glossary/'],
            ['Related comparisons', guide.relatedComparisons, '/compare/'],
            ['Related how-to guides', guide.relatedHowto, '/how-to/'],
            ['Related error fixes', guide.relatedErrors, '/errors/'],
            ['Related cheat sheets', guide.relatedCheatsheets, '/cheatsheets/'],
            ['Related reference', guide.relatedReference, '/reference/'],
          ].filter(([, items]) => items?.length > 0).map(([heading, items, prefix]) => (
            <section key={heading} className="mt-10 border-t border-paper-500 pt-6">
              <h2 className="font-serif text-[22px] font-semibold text-ink">{heading}</h2>
              <ul className="mt-3 space-y-2">
                {items.map((s) => (
                  <li key={s}><Link className="text-rust-600 underline" to={`${prefix}${s}`}>{s.replace(/-/g, ' ')}</Link></li>
                ))}
              </ul>
            </section>
          ))}
        </article>
      </div>
    </>
  );
};
