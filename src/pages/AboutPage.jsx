// src/pages/AboutPage.jsx — the author page, set like a writer's profile
import { Link } from 'react-router-dom';
import { Linkedin, Mail } from 'lucide-react';
import MetaTags from '@/components/SEO/MetaTags';
import { getPersonSchema, getBreadcrumbSchema, getFAQSchema, SITE_CONFIG } from '@/lib/seoConfig';
import { OWNER_AVATAR_URL } from '@/lib/contributorIdentity';
import { AUTHOR_ENTITY } from '@/lib/authorEntity';

const YOE = Math.max(5, new Date().getFullYear() - 2021);

// ── Content ───────────────────────────────────────────────────
const AGENTS = [
  {
    id: 'agentos',
    title: 'Agentos',
    for: 'Knowledge base, build time, and runtime',
    value: 'Manual source onboarding dropped 60–70%. Modeling that took days, and pipeline setup that took weeks, comes back in minutes. A failed Airflow run is acted on without waiting for someone to read the log. The knowledge base holds the canonical model, the source-to-target mapping, the business definitions, the critical data elements, and every action an agent has already taken. Build-time agents read that base and draft the Silver model, the dbt project, the data-quality rules, and the standards review before a pipeline is scheduled. The runtime agent stays on after the DAG is live.',
  },
  {
    id: 'runtime-agent',
    title: 'Runtime agent',
    for: 'Airflow logs, after the pipeline is live',
    value: 'Build-time agents finish before the schedule starts. This one does not. It monitors Airflow task logs, acts when a run fails, and writes that action into the Agentos knowledge base. The next run, and the next source, start from what already happened instead of a log nobody kept.',
  },
  {
    id: 'canonical-modeler',
    title: 'Canonical modeler',
    for: 'Silver model from a landing schema',
    value: 'The landing table is not the model the platform publishes. This agent reads the raw schema and the knowledge base and drafts the Silver canonical model and the column mapping. A pass that took days comes back in minutes.',
  },
  {
    id: 'dbt-generator',
    title: 'dbt generator',
    for: 'A mapping that still has to become a pipeline',
    value: 'A finished source-to-target mapping was still rewritten by hand as dbt models, tests, and project structure, once per source. This agent turns the mapping into that project. Across 27 sources, that was weeks of SQL.',
  },
  {
    id: 'dq-accelerator',
    title: 'Data quality accelerator',
    for: 'A critical data element with no check',
    value: 'Collibra already names the elements that matter. SODA is what checks them at the Bronze-to-Silver gate. This agent maps each element to a rule, at better than 60% accuracy, and drafts the business definition that rule is enforcing.',
  },
  {
    id: 'model-validator',
    title: 'Model validator',
    for: 'A model that looks done and is still wrong',
    value: 'An ERD can satisfy the diagram and still miss the industry standard, or disagree with the rows that actually landed. This agent reviews the model against OSCRE, profiles the source, and returns a compliance checklist.',
  },
  {
    id: 'remediation',
    title: 'Root cause and remediation',
    for: 'A failed check with no next step',
    value: 'A quality failure says something is wrong. It does not say where, or what to change, across Staging, Refined, and Reporting. This agent writes that diagnosis and the remediation.',
  },
  {
    id: 'self-service-skills',
    title: 'Self-service skills',
    for: 'The same work, for someone who did not build the agent',
    value: 'Drafting a mapping, generating dbt, or reading a codebase you did not write should not depend on one person. These skills run on the same knowledge base, so a teammate starts from the source instead of a blank page.',
  },
];

const TIMELINE = [
  {
    year: 'Oct 2025 – Present',
    role: 'Engineer III - Data & AI',
    company: 'Anblicks',
    location: 'India',
    highlights: [
      'Global Data Platform: Delivered Phase 1 of a Snowflake medallion platform — Landing, Bronze, Silver, Gold, and Platinum — on managed Apache Iceberg, with Reltio MDM. Brought 27 source systems in within six months. Bronze is the system of record, with full history through SCD-2 and soft deletes. Silver is the domain canonical model, before and after MDM. Gold publishes the data products and KPI aggregates. dbt runs those layers through Airflow, and SODA checks the Bronze-to-Silver gate.',
    ],
  },
  {
    year: 'Jun 2025 – Oct 2025',
    role: 'Senior Data Engineer',
    company: 'Relanto',
    location: 'India',
    highlights: [
      'Architected real-time and batch ingestion pipelines using Snowflake Streams, Tasks, and Snowpipe, improving data freshness by 30%.',
      'Optimized query execution time for large datasets by 50% utilizing advanced Snowflake features like clustering keys and zero-copy cloning.',
      'Automated complex ETL workflows across Informatica and Talend using Autosys to seamlessly load data from S3 to Snowflake.',
    ],
  },
  {
    year: 'Oct 2021 – Jun 2025',
    role: 'Data Engineer',
    company: 'Cognizant (Client: The Hartford)',
    location: 'India',
    highlights: [
      'Engineered and optimized complex Oracle database structures (normalized tables, indexed views), accelerating data retrieval by 30%.',
      'Implemented rigorous SQL-based end-to-end data validation frameworks between Oracle and Snowflake to guarantee 100% data accuracy.',
      'Reduced system downtime by 40% through proactive monitoring, log analysis, and robust cross-environment synchronization.',
    ],
  },
];

// Honest split, same labelling as the interview tracks: production stack
// first, adjacent tools labelled as what they are — never dressed up.
const TECH_GROUPS = [
  { title: 'Production, daily', items: ['Snowflake (incl. Cortex, Iceberg, SCD-2)', 'dbt', 'Apache Airflow', 'SQL', 'SodaCL data quality'] },
  { title: 'Production, earlier roles', items: ['Oracle PL/SQL', 'Informatica', 'Talend', 'Autosys', 'Snowpipe / Streams / Tasks'] },
  { title: 'Building in', items: ['Python', 'Snowpark', 'agent tooling on the Global Data Platform'] },
  { title: 'Adjacent — decision-level, labelled', items: ['AWS (S3, Glue, Athena)', 'Spark / Kafka', 'Databricks', 'BigQuery'] },
  { title: 'Practices', items: ['Medallion modelling', 'Data contracts & governance', 'CI/CD', 'Cost engineering'] },
];

const CREDENTIALS = [
  { name: 'SnowPro Specialty: Generative AI', issuer: 'Snowflake', when: '2026' },
  { name: 'SnowPro Core', issuer: 'Snowflake', when: 'Sep 2024' },
  { name: 'AWS Certified Solutions Architect – Associate', issuer: 'Amazon Web Services', when: 'Sep 2023' },
  { name: 'AWS Certified Cloud Practitioner', issuer: 'Amazon Web Services', when: 'Dec 2022' },
];

const SKILLS = [
  { title: 'AI in DataOps', desc: 'Snowflake Cortex for JSON analytics and LLM-driven executive summaries' },
  { title: 'Pipeline automation', desc: 'ETL/ELT orchestration with Airflow, dbt and Snowpark Python' },
  { title: 'Data quality and governance', desc: 'End-to-end DQ pipelines, CDE-to-rule mapping and automated lineage' },
  { title: 'Advanced SQL', desc: 'Dynamic SQL, LATERAL FLATTEN, RESULT_SCAN and performance tuning' },
  { title: 'Data architecture', desc: 'Scalable cloud-native models across Snowflake and Oracle' },
  { title: 'Scorecards', desc: 'Parameterized procedures for aggregated KPI and remediation reporting' },
];

const WHAT_I_WRITE = [
  'Snowflake deep dives',
  'AWS and Azure tutorials',
  'Python for data pipelines',
  'Airflow and dbt workflows',
  'Real-time and streaming',
  'Data modeling patterns',
];

const SOCIAL_LINKS = [
  { icon: Linkedin, label: 'LinkedIn', href: SITE_CONFIG.social.linkedin },
  { icon: Mail, label: 'sainath@dataengineerhub.blog', href: 'mailto:sainath@dataengineerhub.blog' },
];

const FAQS = [
  {
    question: 'Who is Sainath Reddy?',
    answer: `Sainath Reddy is a Data Engineer at Anblicks with ${YOE}+ years of experience specializing in cloud-native data architectures, ETL/ELT pipelines, and modern data stack technologies.`,
  },
  {
    question: 'What technologies does Sainath specialize in?',
    answer: 'Snowflake, dbt, Apache Airflow, SQL and SodaCL data quality in production, with Oracle and Informatica/Talend from earlier roles. Python and AWS are labelled honestly where they appear: building and lab-level, not production claims.',
  },
  {
    question: 'What certifications has Sainath earned?',
    answer: 'Earned: SnowPro Specialty: Generative AI (2026) and SnowPro Core (Sep 2024) from Snowflake; AWS Certified Solutions Architect – Associate (Sep 2023) and AWS Certified Cloud Practitioner (Dec 2022). Dates are when each was earned.',
  },
  {
    question: 'What is DataEngineer Hub?',
    answer: 'Guides, tools, concepts and practice across Snowflake, dbt, Airflow, Spark, Kafka, AWS and the modern data stack — explained the way they behave on a real pipeline, not in vendor documentation. Plus Data Stack Weekly, a free Friday digest.',
  },
];

const BREADCRUMBS = [
  { name: 'Home', url: `${SITE_CONFIG.url}/` },
  { name: 'About', url: `${SITE_CONFIG.url}/about` },
];


// Ruled section heading shared by every block on the page.
const Section = ({ id, title, children }) => (
  <section aria-labelledby={id} className="border-t-2 border-ink pt-4">
    <h2 id={id} className="mb-6 scroll-mt-24 font-serif text-2xl font-semibold text-ink">{title}</h2>
    {children}
  </section>
);

const linkClass = 'text-rust-600 underline decoration-rust-200 underline-offset-2 hover:decoration-rust-500';

const AboutPage = () => {
  return (
    <>
      <MetaTags
        title="About Sainath Reddy — Data Engineer & DataEngineer Hub Founder"
        description={`Sainath Reddy is a Data Engineer at Anblicks with ${YOE}+ years on Snowflake, dbt and Airflow in production. SnowPro Core earned Sep 2024 and SnowPro Specialty: Generative AI earned 2026; founder of DataEngineer Hub and Data Stack Weekly.`}
        keywords="sainath reddy, data engineer, anblicks, snowflake, snowpro core, snowpro generative ai, dbt, apache airflow, dataengineer hub"
        type="website"
      />

      <script type="application/ld+json">{JSON.stringify(getPersonSchema())}</script>
      <script type="application/ld+json">{JSON.stringify(getBreadcrumbSchema(BREADCRUMBS))}</script>
      <script type="application/ld+json">{JSON.stringify(getFAQSchema(FAQS))}</script>

      <div className="px-4 pb-16 pt-10 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-14">

          {/* Profile */}
          <header className="flex flex-col-reverse gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="kicker mb-3">About the author</p>
              <h1 className="font-serif text-[40px] font-semibold leading-tight text-ink sm:text-[48px]">Sainath Reddy</h1>
              <p className="mt-2 font-mono text-[13px] text-ink-faint">
                Data Engineer at Anblicks · India · {YOE}+ years · SnowPro Core (earned Sep 2024) &amp; Generative AI (earned 2026)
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

          {/* In his words: the original hero, mission and "why I blog" text. */}
          <div className="space-y-5 font-serif text-[19px] leading-relaxed text-ink-body">
            <p>
              DataEngineer Hub: Guides, tools, concepts and practice across Snowflake, dbt, Airflow, Spark, Kafka, AWS and the modern data stack — explained the way they behave on a real pipeline, not in vendor documentation.
            </p>
            <p>
              When I was learning data engineering, quality tutorials were scarce. This site is the resource I
              wish I had: practical, focused, and kept current with the modern data stack. I share the
              patterns I use daily, not theory, but approaches that hold up in production.
            </p>
            <p>
              Each guide follows the <Link to="/editorial-standards" className={linkClass}>editorial standards</Link>:
              written from production work, checked against vendor docs, and corrected in the open when
              a reader catches an error. If something is wrong or out of date,{' '}
              <Link to="/contact" className={linkClass}>tell me</Link> — corrections get a personal reply,
              and the page is updated when you are right.
            </p>
          </div>

          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
            {SOCIAL_LINKS.map(({ icon: Icon, label, href }) => (
              <li key={label}>
                <a
                  href={href}
                  target={href.startsWith('mailto:') ? undefined : '_blank'}
                  rel={href.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
                  className={`inline-flex items-center gap-2 ${linkClass}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </a>
              </li>
            ))}
          </ul>

          <Section id="about-experience-title" title="Experience">
            <ol className="space-y-10">
              {TIMELINE.map((item) => (
                <li key={item.year} className="grid gap-2 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6">
                  <p className="font-mono text-[12px] text-ink-faint sm:pt-1">{item.year}</p>
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-ink">{item.role}</h3>
                    <p className="text-[15px] text-ink-muted">{item.company} · {item.location}</p>
                    <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink-body marker:text-paper-600">
                      {item.highlights.map((h) => <li key={h}>{h}</li>)}
                      {item.company === 'Anblicks' && (
                        <>
                          <li>
                            Agentos, build time: a knowledge base per source — canonical model, source-to-target mapping, business definitions, and critical data elements. The{' '}
                            <a href="#agents-built" className={linkClass}>agents built</a>{' '}
                            on it draft the Silver model, the dbt project, the data-quality rules, and the standards review. Manual onboarding dropped 60–70%. Days of modeling and weeks of SQL come back in minutes.
                          </li>
                          <li>
                            Agentos, runtime: an agent monitors Airflow logs and acts when a task fails. Every action is written back into the knowledge base, so the next run starts from what already happened.
                          </li>
                        </>
                      )}
                    </ul>
                  </div>
                </li>
              ))}
            </ol>
          </Section>

          <Section id="about-certifications-title" title="Certifications">
            <dl className="space-y-4">
              {AUTHOR_ENTITY.certifications.map((c) => (
                <div key={c.name} className="grid gap-1 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6">
                  <dt className="font-mono text-[12px] text-ink-faint sm:pt-1">{c.earned}</dt>
                  <dd className="text-[15px] leading-relaxed text-ink-body">
                    <span className="font-serif text-[17px] font-semibold text-ink">{c.name}</span>
                    {' '}· {c.issuer}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-[15px] text-ink-muted">
              Citing something from here? <Link to="/how-to-cite" className={linkClass}>How to cite DataEngineer Hub</Link>.
            </p>
          </Section>

          <Section id="agents-built" title="Agents built">
            <p className="mb-2 text-[15px] leading-relaxed text-ink-body">
              Build-time agents draft the platform artifacts before a pipeline is scheduled. The runtime agent monitors Airflow after it is live, and writes what it did back into the knowledge base.
            </p>
            <ul className="divide-y divide-paper-500 border-y border-paper-500">
              {AGENTS.map((agent) => (
                <li key={agent.id} id={agent.id} className="scroll-mt-24 py-5">
                  <p className="font-mono text-[11px] uppercase tracking-wide text-rust-600">{agent.for}</p>
                  <h3 className="mt-1 font-serif text-lg font-semibold text-ink">{agent.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-ink-body">{agent.value}</p>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="about-stack-title" title="Tools I work with">
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {TECH_GROUPS.map(({ title, items }) => (
                <div key={title}>
                  <dt className="font-mono text-[11px] uppercase tracking-wide text-ink-faint">{title}</dt>
                  <dd className="mt-1 text-[15px] text-ink-body">{items.join(', ')}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section id="about-skills-title" title="What I am good at">
            <dl className="space-y-4">
              {SKILLS.map(({ title, desc }) => (
                <div key={title} className="grid gap-1 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-6">
                  <dt className="font-serif text-[17px] font-semibold text-ink">{title}</dt>
                  <dd className="text-[15px] leading-relaxed text-ink-body">{desc}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section id="about-blog-title" title="What I write about">
            <p className="mb-4 text-[17px] leading-relaxed text-ink-body">
              Every article is a practical guide based on real projects, written so you can apply it the same day.
            </p>
            <p className="text-[15px] text-ink-muted">{WHAT_I_WRITE.join(' · ')}</p>
            <p className="mt-5">
              <Link to="/articles" className={linkClass}>Browse all articles →</Link>
            </p>
          </Section>

          <blockquote className="border-l-2 border-rust-500 pl-5 font-serif text-2xl italic leading-snug text-ink">
            “Data engineering isn't just moving data. It's transforming information into insights that drive real business value.”
            <footer className="mt-3 font-sans text-sm not-italic text-ink-faint">Sainath Reddy</footer>
          </blockquote>

          <Section id="about-faq-title" title="Questions people ask">
            <dl className="space-y-5">
              {FAQS.map(({ question, answer }) => (
                <div key={question}>
                  <dt className="font-serif text-lg font-semibold text-ink">{question}</dt>
                  <dd className="mt-1 text-[15px] leading-relaxed text-ink-body">{answer}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section id="about-credentials-title" title="Credentials, dated">
            <ul className="divide-y divide-paper-500 border-y border-paper-500">
              {CREDENTIALS.map((c) => (
                <li key={c.name} className="flex flex-wrap items-baseline justify-between gap-2 py-3.5">
                  <span className="text-[15px] text-ink-body">
                    <span className="font-medium text-ink">{c.name}</span> · {c.issuer}
                  </span>
                  <span className="font-mono text-[12px] text-ink-faint">{c.when}</span>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="about-how-run-title" title="How this site is run">
            <ul className="list-disc space-y-2.5 pl-5 text-[15px] leading-relaxed text-ink-body marker:text-paper-600">
              <li>
                <strong className="text-ink">Practitioner-written.</strong> Guides come from production
                pipelines, incidents and cost surprises — the{' '}
                <Link to="/editorial-standards" className={linkClass}>editorial standards</Link> say what
                will not be published; the one labelled exception is practice questions marked "AI-assisted · pending human review".
              </li>
              <li>
                <strong className="text-ink">Corrections in the open.</strong> Email{' '}
                <a href="mailto:sainath@dataengineerhub.blog" className={linkClass}>sainath@dataengineerhub.blog</a>{' '}
                with the URL and the wrong sentence; replies are personal, and material fixes are noted on the page.
              </li>
              <li>
                <strong className="text-ink">Paid placements are labelled.</strong> Every sponsored
                placement says so and links with rel=&quot;sponsored nofollow&quot; — visibility only, no
                ranking credit, no dofollow packages. See <Link to="/advertise" className={linkClass}>Advertise</Link>.
              </li>
              <li>
                <strong className="text-ink">Contributions by invitation.</strong> Guest writing is
                invite-only after editorial review; there are no paid guest posts. See{' '}
                <Link to="/contribute" className={linkClass}>Write for Us</Link>.
              </li>
              <li>
                <strong className="text-ink">One email a week.</strong>{' '}
                <Link to="/weekly" className={linkClass}>Data Stack Weekly</Link> lands every Friday —
                the stack changes worth a working data engineer&apos;s time, with my take on each.
                Free, unsubscribe in one click.
              </li>
            </ul>
          </Section>

          <Section id="about-cta-title" title="Get in touch">
            <p className="text-[17px] leading-relaxed text-ink-body">
              Have a data engineering problem, a collaboration idea, or a correction? Email{' '}
              <a href="mailto:sainath@dataengineerhub.blog" className={linkClass}>sainath@dataengineerhub.blog</a>{' '}
              or <a href={SITE_CONFIG.social.linkedin} target="_blank" rel="noopener noreferrer" className={linkClass}>connect on LinkedIn</a>.
            </p>
          </Section>
        </div>
      </div>
    </>
  );
};

export default AboutPage;
