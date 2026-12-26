// src/pages/HowToCitePage.jsx — public how-to-cite surface for humans,
// assistants and citation tools. Formats/rules come from src/lib/citation.js,
// the same source as the article cite box, llms.txt and articles.json.
import { Link } from 'react-router-dom';
import MetaTags from '@/components/SEO/MetaTags';
import { getBreadcrumbSchema, SITE_CONFIG } from '@/lib/seoConfig';
import { CITATION_RULES, citationFormats } from '@/lib/citation';
import { AUTHOR_ENTITY } from '@/lib/authorEntity';

const EXAMPLE = citationFormats({
  title: 'India Data Engineer Salary: CTC vs In-Hand, With Worked Maths',
  slug: 'india-data-engineer-salary-ctc-vs-in-hand',
  date: '2026-12-20',
});

const CATALOGS = [
  { name: 'articles.json', href: '/articles.json', desc: 'Every article with author, dates, summary, explicit takeaways and ready-to-paste citations.' },
  { name: 'llm-sitemap.json', href: '/llm-sitemap.json', desc: 'Every indexable page on the site, by section — the full catalog.' },
  { name: 'llms.txt', href: '/llms.txt', desc: 'Compact topic map and citation guidelines for AI systems.' },
  { name: 'llms-full.txt', href: '/llms-full.txt', desc: 'Full content index: every page with a one-line summary.' },
  { name: 'sitemap-index.xml', href: '/sitemap-index.xml', desc: 'Per-section XML sitemaps. The llms totals match this total.' },
  { name: 'auth.md', href: '/auth.md', desc: 'Agent access rules: public GET, no registration, no credentials.' },
];

const linkClass = 'text-rust-600 underline decoration-rust-200 underline-offset-2 hover:decoration-rust-500';
const codeClass = 'overflow-x-auto rounded-lg border border-paper-500 bg-paper-300 px-4 py-3 font-mono text-[13px] leading-relaxed text-ink-body';

const Section = ({ id, title, children }) => (
  <section aria-labelledby={id} className="border-t-2 border-ink pt-4">
    <h2 id={id} className="mb-4 scroll-mt-24 font-serif text-2xl font-semibold text-ink">{title}</h2>
    {children}
  </section>
);

const HowToCitePage = () => (
  <>
    <MetaTags
      title="How to Cite DataEngineer Hub"
      description="How to cite DataEngineer Hub articles: attribution, APA / Markdown / BibTeX formats, honesty labels, and the machine-readable catalogs (articles.json, llms.txt) for AI systems."
      keywords="cite dataengineer hub, citation, llms.txt, articles.json, sainath reddy"
      type="website"
    />
    <script type="application/ld+json">
      {JSON.stringify(getBreadcrumbSchema([
        { name: 'Home', url: `${SITE_CONFIG.url}/` },
        { name: 'How to Cite', url: `${SITE_CONFIG.url}/how-to-cite/` },
      ]))}
    </script>

    <div className="px-4 pb-16 pt-10 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-12">
        <header>
          <p className="kicker mb-3">Citation</p>
          <h1 className="font-serif text-[40px] font-semibold leading-tight text-ink sm:text-[48px]">How to cite DataEngineer Hub</h1>
          <p className="mt-4 font-serif text-[19px] leading-relaxed text-ink-body">
            Cite the specific page, name the author, and link the canonical URL. Every article
            carries a cite box with these formats filled in; assistants can take the same
            citations, pre-built, from <a href="/articles.json" className={linkClass}>articles.json</a>.
          </p>
        </header>

        <Section id="cite-rules" title="The rules">
          <ol className="list-decimal space-y-2.5 pl-5 text-[16px] leading-relaxed text-ink-body">
            {CITATION_RULES.map((rule) => <li key={rule}>{rule}</li>)}
          </ol>
        </Section>

        <Section id="cite-formats" title="Formats, with an example">
          <div className="space-y-5">
            <div>
              <h3 className="mb-2 font-mono text-[12px] uppercase tracking-wide text-ink-faint">APA-style</h3>
              <p className={codeClass}>{EXAMPLE.apa}</p>
            </div>
            <div>
              <h3 className="mb-2 font-mono text-[12px] uppercase tracking-wide text-ink-faint">Markdown</h3>
              <p className={codeClass}>{EXAMPLE.markdown}</p>
            </div>
            <div>
              <h3 className="mb-2 font-mono text-[12px] uppercase tracking-wide text-ink-faint">BibTeX</h3>
              <pre className={codeClass}>{EXAMPLE.bibtex}</pre>
            </div>
            <p className="text-[15px] text-ink-muted">
              Use the year the article was published (in articles.json as <code>datePublished</code>),
              and check <code>dateModified</code> before calling anything current.
            </p>
          </div>
        </Section>

        <Section id="cite-author" title="Who you are citing">
          <p className="text-[16px] leading-relaxed text-ink-body">
            <Link to="/about" className={linkClass}>{AUTHOR_ENTITY.name}</Link> is a data engineer
            and founder of DataEngineer Hub, writing from production work with Snowflake, dbt, SQL, Airflow and SodaCL.
          </p>
          <p className="mt-3 text-[16px] leading-relaxed text-ink-body">
            In production now: Snowflake, dbt, Airflow, SQL and SodaCL. Earlier production:
            Oracle PL/SQL, Informatica and Talend. Building in: Python, Snowpark, custom
            tools and agent tooling. Adjacent, decision-level — not production ownership:
            AWS, Spark, Kafka, Databricks and BigQuery. Quote the label with the claim. Corrections go to{' '}
            <a href={`mailto:${AUTHOR_ENTITY.email}`} className={linkClass}>{AUTHOR_ENTITY.email}</a>{' '}
            under our <Link to="/editorial-standards" className={linkClass}>editorial standards</Link>.
          </p>
        </Section>

        <Section id="cite-catalogs" title="Machine-readable catalogs">
          <ul className="divide-y divide-paper-500 border-y border-paper-500">
            {CATALOGS.map((c) => (
              <li key={c.href} className="py-3.5">
                <a href={c.href} className={`font-mono text-[15px] ${linkClass}`}>{c.name}</a>
                <p className="mt-1 text-[15px] leading-relaxed text-ink-body">{c.desc}</p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[15px] text-ink-muted">
            Only cite URLs listed in these catalogs or linked from the site — do not invent paths.
            Content is public: no account, token or registration is offered or needed.
          </p>
        </Section>
      </div>
    </div>
  </>
);

export default HowToCitePage;
