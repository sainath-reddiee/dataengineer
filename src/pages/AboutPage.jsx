// src/pages/AboutPage.jsx — author page, crisp and de-duplicated.
// One statement per fact: no employer timeline, no certification sections,
// no repeated pitch/FAQ/credentials (owner direction, 26 Dec 2026).
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Linkedin, Mail } from 'lucide-react';
import MetaTags from '@/components/SEO/MetaTags';
import { getPersonSchema, getBreadcrumbSchema, getFAQSchema, SITE_CONFIG } from '@/lib/seoConfig';
import { OWNER_AVATAR_URL } from '@/lib/contributorIdentity';

const PRACTICE = [
  { title: 'In production now', items: 'Snowflake (Cortex, Iceberg, SCD-2), dbt, Apache Airflow, SQL and SodaCL data-quality checks.' },
  { title: 'Earlier production', items: 'Oracle PL/SQL, Informatica, Talend, Autosys and Snowflake Snowpipe, Streams and Tasks.' },
  { title: 'Building in', items: 'Python, Snowpark, custom data tools and agent tooling for data platforms.' },
  { title: 'Adjacent — decision-level', items: 'AWS (S3, Glue, Athena), Spark, Kafka, Databricks and BigQuery. Familiar enough to choose between them — not production ownership.' },
];

const AGENTS = [
  ['Agentos', 'A knowledge base per source — canonical model, source-to-target mapping, business definitions, critical data elements — that build-time and runtime agents read and write back to.'],
  ['Canonical modeler + dbt generator', 'Drafts the Silver model and column mapping from a landing schema, then turns the mapping into the dbt project, tests and structure.'],
  ['Data quality accelerator', 'Maps each critical data element to a SodaCL check at the Bronze-to-Silver gate and drafts the business definition it enforces.'],
  ['Model validator', 'Reviews the model against the industry standard and the rows that actually landed; returns a compliance checklist.'],
  ['Runtime agent', 'Monitors Airflow task logs after go-live, acts on failure, and records the action so the next run starts from what happened.'],
];

const FAQS = [
  {
    question: 'Who is Sainath Reddy?',
    answer: 'A data engineer and founder of DataEngineer Hub, writing from production work with Snowflake, dbt, SQL and Airflow.',
  },
  {
    question: 'What is DataEngineer Hub?',
    answer: 'Guides, tools, concepts and practice across Snowflake, dbt, Airflow, Spark, Kafka, AWS and the modern data stack — explained the way they behave on a real pipeline, not in vendor documentation. Plus Data Stack Weekly, a free Friday digest.',
  },
  {
    question: 'How do I cite an article?',
    answer: 'Name the author, link the canonical URL, and use the formats on the how-to-cite page — every article also carries a cite box filled in.',
  },
];

const BREADCRUMBS = [
  { name: 'Home', url: `${SITE_CONFIG.url}/` },
  { name: 'About', url: `${SITE_CONFIG.url}/about/` },
];

const Section = ({ id, title, children }) => (
  <section aria-labelledby={id} className="border-t-2 border-ink pt-4">
    <h2 id={id} className="mb-6 scroll-mt-24 font-serif text-2xl font-semibold text-ink">{title}</h2>
    {children}
  </section>
);

const linkClass = 'text-rust-600 underline decoration-rust-200 underline-offset-2 hover:decoration-rust-500';

const AboutPage = () => {
  // SSG shell already carries the one Person definition for crawlers;
  // React renders the identical object, so drop the SSG copy on mount —
  // mounted DOM keeps exactly one Person block. SPA arrival from a page
  // without the SSG block still gets the React one.
  useEffect(() => {
    document.querySelectorAll('script[data-deh-person-ssg]').forEach((el) => el.remove());
  }, []);
  return (
  <>
    <MetaTags
      title="About Sainath Reddy — Data Engineer & DataEngineer Hub Founder"
      description="Sainath Reddy is a data engineer and founder of DataEngineer Hub, writing from production work with Snowflake, dbt, SQL and Airflow."
      keywords="sainath reddy, data engineer, snowflake, dbt, apache airflow, dataengineer hub"
      type="website"
    />
    <script type="application/ld+json">{JSON.stringify(getPersonSchema())}</script>
    <script type="application/ld+json">{JSON.stringify(getBreadcrumbSchema(BREADCRUMBS))}</script>
    <script type="application/ld+json">{JSON.stringify(getFAQSchema(FAQS))}</script>

    <div className="px-4 pb-16 pt-10 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-14">
        <header className="flex flex-col-reverse gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="kicker mb-3">About the author</p>
            <h1 className="font-serif text-[40px] font-semibold leading-tight text-ink sm:text-[48px]">Sainath Reddy</h1>
            <p className="mt-2 font-mono text-[13px] text-ink-faint">
              Data engineer · Founder, DataEngineer Hub · India
            </p>
          </div>
          <img
            src={OWNER_AVATAR_URL}
            alt="Sainath Reddy"
            width={128}
            height={128}
            className="h-28 w-28 shrink-0 rounded-full object-cover sm:h-32 sm:w-32"
          />
        </header>

        <div className="space-y-5 font-serif text-[19px] leading-relaxed text-ink-body">
          <p>
            I write from production work with Snowflake, dbt, SQL and Airflow. DataEngineer Hub is
            the resource I wish I had while learning: practical, focused, and kept current with
            the modern data stack — patterns that hold up on a real pipeline, not theory.
          </p>
          <p>
            Every guide follows the <Link to="/editorial-standards" className={linkClass}>editorial standards</Link>:
            checked against vendor docs, honest about what is production, lab or decision-level,
            and corrected in the open when a reader catches an error.
          </p>
        </div>

        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
          <li>
            <a href={SITE_CONFIG.social.linkedin} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-2 ${linkClass}`}>
              <Linkedin className="h-4 w-4" aria-hidden="true" /> LinkedIn
            </a>
          </li>
          <li>
            <a href="mailto:sainath@dataengineerhub.blog" className={`inline-flex items-center gap-2 ${linkClass}`}>
              <Mail className="h-4 w-4" aria-hidden="true" /> sainath@dataengineerhub.blog
            </a>
          </li>
        </ul>

        <Section id="about-practice-title" title="What I work with">
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {PRACTICE.map(({ title, items }) => (
              <div key={title}>
                <dt className="font-mono text-[11px] uppercase tracking-wide text-ink-faint">{title}</dt>
                <dd className="mt-1 text-[15px] leading-relaxed text-ink-body">{items}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-[15px] leading-relaxed text-ink-muted">
            I write Snowflake deep dives, practical dbt and Airflow workflows, data modeling,
            and Python pipeline patterns I’m building and testing.{' '}
            <Link to="/articles" className={linkClass}>Browse all articles →</Link>
          </p>
          <a
            href="https://stackpile.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 block rounded-2xl border-2 border-ink bg-paper-100 p-5 transition hover:bg-paper-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500 focus-visible:ring-offset-2"
          >
            <span className="font-mono text-[11px] uppercase tracking-wide text-rust-600">Also building</span>
            <span className="mt-1 block font-serif text-xl font-semibold text-ink">Stackpile ↗</span>
            <span className="mt-1 block text-[15px] leading-relaxed text-ink-body">
              Custom tools for data work — data-engineering utilities and pipelines that run
              on-device in your browser, without uploading your files.
            </span>
            <span className="mt-3 block text-[15px] font-semibold text-rust-600">Visit stackpile.dev →</span>
          </a>
        </Section>

        <Section id="agents-built" title="Agents built">
          <ul className="divide-y divide-paper-500 border-y border-paper-500">
            {AGENTS.map(([title, value]) => (
              <li key={title} className="py-5">
                <h3 className="font-serif text-lg font-semibold text-ink">{title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-ink-body">{value}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="about-how-run-title" title="How this site is run">
          <ul className="list-disc space-y-2.5 pl-5 text-[15px] leading-relaxed text-ink-body marker:text-paper-600">
            <li><strong className="text-ink">Practitioner-written.</strong> The one labelled exception is practice questions marked “AI-assisted · pending human review”.</li>
            <li><strong className="text-ink">Corrections in the open.</strong> Email the URL and the wrong sentence; material fixes are noted on the page.</li>
            <li><strong className="text-ink">Paid placements are labelled</strong> with rel=&quot;sponsored nofollow&quot; — visibility only, no ranking credit. See <Link to="/advertise" className={linkClass}>Advertise</Link>.</li>
            <li><strong className="text-ink">Contributions by invitation</strong> after editorial review; no paid guest posts. See <Link to="/contribute" className={linkClass}>Write for Us</Link>.</li>
            <li><strong className="text-ink">One email a week.</strong> <Link to="/weekly" className={linkClass}>Data Stack Weekly</Link>, every Friday, free.</li>
          </ul>
        </Section>

        <Section id="about-faq-title" title="Questions people ask">
          <dl className="space-y-5">
            {FAQS.map(({ question, answer }) => (
              <div key={question}>
                <dt className="font-serif text-lg font-semibold text-ink">{question}</dt>
                <dd className="mt-1 text-[15px] leading-relaxed text-ink-body">{answer}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-[15px] text-ink-muted">
            Citing something from here? <Link to="/how-to-cite" className={linkClass}>How to cite DataEngineer Hub</Link>.
          </p>
        </Section>
      </div>
    </div>
  </>
  );
};

export default AboutPage;
