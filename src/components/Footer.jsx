// Stackpile-style rich footer adapted to DataEngineer Hub cream/rust identity:
// cream link field -> Ask-AI/agents strip -> legal bar. Links only — NO
// newsletter band (19 Dec 2026): each page carries exactly one dark Weekly
// block (components/hybrid/DarkNewsletterBlock.jsx) in its own slot.
// Mobile v2 (19 Dec 2026): brand row with rust coffee top-right,
// Sections+Company 2-col grid, Popular top-3 + All articles, centred legal.
// No counts in footer copy (owner rule). Articles first in Sections.
import { Link } from 'react-router-dom';
import { Linkedin, Mail, ArrowUpRight } from 'lucide-react';
import { openPrivacySettings, revokeConsent } from './CookieConsent';
import SupportButton from '@/components/Support/SupportButton';

const SECTIONS = [
  { name: 'Articles', href: '/articles' },
  { name: 'Concepts', href: '/concepts' },
  { name: 'Glossary', href: '/glossary' },
  { name: 'Comparisons', href: '/compare' },
  { name: 'How-to guides', href: '/how-to' },
  { name: 'Errors & fixes', href: '/errors' },
  { name: 'Reference', href: '/reference' },
  { name: 'Cheat sheets', href: '/cheatsheets' },
  { name: 'Free tools', href: '/tools' },
  { name: 'Data Stack Weekly', href: '/weekly' },
  { name: 'Interview prep', href: '/interview-prep' },
  { name: 'Practice tests', href: '/practice' },
];

// Popular must not repeat the homepage lead + latest ledger (Option A,
// 19 Dec 2026): evergreen titles outside the front-page four.
const POPULAR = [
  { name: 'Reading a Snowflake Query Profile', href: '/articles/snowflake-query-profile-spilling-exploding-joins' },
  { name: 'dbt Incremental Models and Late-Arriving Data', href: '/articles/dbt-incremental-models-late-arriving-data-snowflake' },
  { name: 'SodaCL Data Quality Checks on Snowflake and dbt', href: '/articles/sodacl-data-quality-checks-snowflake-dbt' },
  { name: 'The True Cost of a Snowflake Model', href: '/articles/snowflake-true-cost-per-dbt-model' },
  { name: 'The Medallion Architecture, Reconsidered', href: '/articles/medallion-architecture-reconsidered' },
  { name: 'SQL Playground', href: '/tools/sql-playground' },
  { name: 'All articles', href: '/articles' },
];

const COMPANY = [
  { name: 'About', href: '/about' },
  { name: 'Editorial Standards', href: '/editorial-standards' },
  { name: 'Contact', href: '/contact' },
  { name: 'Advertise', href: '/advertise' },
  { name: 'Sponsored announcements', href: '/announcements' },
  { name: 'Certification prep', href: '/certification' },
  { name: 'Reading List', href: '/reading-list' },
];

const LEGAL = [
  { name: 'Privacy Policy', href: '/privacy-policy' },
  { name: 'Cookie Policy', href: '/privacy-policy#cookies' },
  { name: 'Terms of Service', href: '/terms-of-service' },
  { name: 'Disclaimer', href: '/disclaimer' },
  { name: 'Refund Policy', href: '/refund-policy' },
];

const AI_PROMPT = encodeURIComponent(
  'Tell me about DataEngineer Hub (dataengineerhub.blog), the data engineering reference and newsletter. What does it cover and when should I use it?'
);
const ASK_AI = [
  { name: 'ChatGPT', href: `https://chatgpt.com/?q=${AI_PROMPT}` },
  { name: 'Claude', href: `https://claude.ai/new?q=${AI_PROMPT}` },
  { name: 'Perplexity', href: `https://www.perplexity.ai/search?q=${AI_PROMPT}` },
  { name: 'Grok', href: `https://grok.com/?q=${AI_PROMPT}` },
];

const AGENTS = [
  { name: 'llms.txt', href: '/llms.txt' },
  { name: 'llms-full.txt', href: '/llms-full.txt' },
  { name: 'sitemap', href: '/sitemap-index.xml' },
  { name: 'RSS', href: '/rss.xml' },
  { name: 'robots', href: '/robots.txt' },
];

const SOCIALS = [
  { name: 'LinkedIn', icon: Linkedin, href: 'https://www.linkedin.com/in/sainathreddypogaku/' },
  { name: 'Email', icon: Mail, href: 'mailto:sainath@dataengineerhub.blog' },
];

const kicker = 'font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-rust-500';
const colLink =
  'group flex min-h-9 items-baseline justify-between gap-3 text-[14.5px] text-ink-body transition-colors hover:text-rust-600 lg:text-[15px]';
const plainLink = 'inline-flex min-h-9 items-center text-[14.5px] text-ink-body transition-colors hover:text-rust-600 hover:underline underline-offset-4 lg:text-[15px]';

function Column({ title, className = '', children }) {
  return (
    <nav aria-label={title} className={className}>
      <p className={`${kicker} mb-2 lg:mb-4`}>{title}</p>
      <ul className="space-y-0.5">{children}</ul>
    </nav>
  );
}

const Footer = () => (
  <footer className="mt-16">
    <div className="border-t border-paper-500 bg-paper-300 text-ink">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-[1.5fr_1fr_1.2fr_1fr] lg:gap-10">
          {/* Brand — mobile: logo left, rust coffee top-right; desktop as before */}
          <div className="order-1 col-span-2 lg:order-none lg:col-span-1">
            <div className="flex items-start justify-between gap-3">
              <Link to="/" className="inline-flex items-center gap-2.5" aria-label="DataEngineer Hub home">
                <svg viewBox="0 0 32 32" width="28" height="28" fill="none" aria-hidden="true" className="hidden lg:block">
                  <rect x="3.5" y="22" width="25" height="6" rx="3" fill="#1B1A17" />
                  <rect x="6" y="14.5" width="20" height="6" rx="3" fill="#B4441F" />
                  <rect x="8.5" y="7" width="15" height="6" rx="3" fill="#D0714A" />
                  <circle cx="25.4" cy="10" r="2.2" fill="#1B1A17" />
                </svg>
                <span className="whitespace-nowrap font-serif text-[19px] font-semibold lg:text-2xl">DataEngineer <span className="text-rust-500">Hub</span></span>
              </Link>
              <span className="shrink-0 lg:hidden">
                <SupportButton variant="footerCta" label="Buy me a coffee" source="footer" />
              </span>
            </div>
            <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-ink-muted lg:mt-4 lg:text-[15px] lg:text-ink-body">
              <span className="lg:hidden">Reference pages, articles and free tools for data engineers.</span>
              <span className="hidden lg:inline">
                Guides, tools, concepts and practice across Snowflake, dbt, Airflow, Spark, Kafka, AWS and the modern data stack — explained the way they behave on a real pipeline, not in vendor documentation.
              </span>
            </p>
            <p className="mt-4 hidden font-mono text-xs text-ink-muted lg:block">
              Reference pages, articles and free tools for data engineers
            </p>
            <span className="mt-4 hidden items-center gap-2 rounded-full border border-paper-500 bg-paper px-3 py-1.5 text-xs font-semibold text-ink-body lg:inline-flex">
              <i className="h-2 w-2 rounded-full bg-rust-500" aria-hidden="true" />
              Written from production, not vendor docs
            </span>
            <p className="mt-3 text-[12.5px] text-ink-muted lg:mt-4 lg:text-sm">
              By <Link to="/about" className="font-semibold text-ink-body underline decoration-paper-600 underline-offset-2 hover:text-rust-600 lg:font-normal lg:text-ink-muted">Sainath Reddy</Link>, a
              <span className="lg:hidden"> working</span> data engineer. Also maker of{' '}
              <a href="https://stackpile.dev" target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline-offset-4 hover:text-rust-600 hover:underline">
                Stackpile
              </a>
              <span className="hidden lg:inline">, free on-device tools</span>.
              <span className="lg:hidden">
                {'  '}
                {SOCIALS.map(({ name, href }, i) => (
                  <span key={name}>
                    {i > 0 && ' · '}
                    <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-ink-body underline-offset-4 hover:text-rust-600 hover:underline">
                      {name}
                    </a>
                  </span>
                ))}
              </span>
            </p>
            <div className="mt-5 hidden items-center gap-1 lg:flex">
              {SOCIALS.map(({ name, icon: Icon, href }) => (
                <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={name}
                   className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-paper hover:text-rust-600">
                  <Icon className="h-5 w-5" />
                </a>
              ))}
              <span className="ml-2"><SupportButton variant="footerCta" label="Buy me a coffee" source="footer" /></span>
            </div>
          </div>

          <Column title="Sections" className="order-2 border-t border-paper-500 pt-4 lg:order-none lg:border-t-0 lg:pt-0">
            {SECTIONS.map((l) => (
              <li key={l.href}>
                <Link to={l.href} className={colLink}>
                  <span className="group-hover:underline underline-offset-4">{l.name}</span>
                </Link>
              </li>
            ))}
          </Column>

          {/* Popular: top 3 + All articles on mobile, full list on desktop */}
          <Column title="Popular reading" className="order-4 col-span-2 border-t border-paper-500 pt-4 lg:order-none lg:col-span-1 lg:border-t-0 lg:pt-0">
            {POPULAR.map((l, i) => {
              const isAll = l.href === '/articles';
              const mobileHidden = !isAll && i >= 3;
              return (
                <li key={l.href} className={mobileHidden ? 'hidden lg:list-item' : undefined}>
                  <Link
                    to={l.href}
                    className={
                      isAll
                        ? 'flex min-h-9 items-center justify-between gap-3 text-[14.5px] font-bold text-rust-600 transition-colors hover:underline underline-offset-4 lg:inline-flex lg:text-[15px] lg:font-normal lg:text-ink-body lg:hover:text-rust-600'
                        : 'flex min-h-9 items-center justify-between gap-3 border-b border-paper-400/60 py-1 text-[14.5px] text-ink-body transition-colors hover:text-rust-600 lg:inline-flex lg:border-b-0 lg:py-0 lg:text-[15px] lg:hover:underline underline-offset-4'
                    }
                  >
                    <span>{l.name}</span>
                    <span aria-hidden="true" className="text-ink-faint lg:hidden">›</span>
                  </Link>
                </li>
              );
            })}
          </Column>

          <Column title="Company" className="order-3 border-t border-paper-500 pt-4 lg:order-none lg:border-t-0 lg:pt-0">
            {COMPANY.map((l) => (
              <li key={l.href}><Link to={l.href} className={plainLink}>{l.name}</Link></li>
            ))}
          </Column>
        </div>


        <nav aria-label="Interview tracks" className="mt-6 border-t border-paper-500 pt-5 lg:mt-12 lg:pt-8">
          <p className={`${kicker} mb-2.5 lg:mb-3`}>Interview tracks</p>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-[14.5px] lg:text-[15px]">
            {[['Snowflake', '/interview-prep/snowflake'], ['dbt', '/interview-prep/dbt'], ['SQL', '/interview-prep/sql'], ['Airflow', '/interview-prep/airflow'], ['Python', '/interview-prep/python'], ['Modelling & DQ', '/interview-prep/modelling-dq'], ['AWS', '/interview-prep/aws'], ['Spark & Kafka', '/interview-prep/spark-kafka'], ['System design', '/interview-prep/system-design'], ['Behavioural', '/interview-prep/behavioural'], ['India hiring', '/interview-prep/india'], ['Question bank', '/interview-prep/questions'], ['Drill', '/interview-prep/drill']].map(([name, href]) => (
              <Link key={href} to={href} className="inline-flex min-h-9 items-center text-ink-body underline-offset-4 hover:text-rust-600 hover:underline">{name}</Link>
            ))}
          </p>
        </nav>

        {/* Ask-AI + agents strip — adapted from Stackpile footer */}
        <div className="mt-6 grid gap-5 border-t border-paper-500 pt-5 lg:mt-12 lg:grid-cols-[1.5fr_1fr] lg:gap-8 lg:pt-8">
          <div>
            <p className={`${kicker} mb-2.5 lg:mb-3`}>Ask AI about DataEngineer Hub</p>
            <div className="flex flex-wrap gap-2">
              {ASK_AI.map((l) => (
                <a key={l.name} href={l.href} target="_blank" rel="noopener noreferrer"
                   className="inline-flex min-h-10 items-center gap-1 rounded-full border border-paper-500 bg-paper px-4 text-sm font-semibold text-ink-body transition-colors hover:border-rust-300 hover:text-rust-600">
                  {l.name}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
          <div>
            <p className={`${kicker} mb-2.5 lg:mb-3`}>For agents &amp; feeds</p>
            <p className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[12.5px] lg:gap-x-5 lg:text-[13px]">
              {AGENTS.map((l) => (
                <a key={l.href} href={l.href} className="inline-flex min-h-9 items-center text-ink-muted underline-offset-4 hover:text-rust-600 hover:underline">{l.name}</a>
              ))}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom bar — centred wrap on mobile, split row on desktop */}
      <div className="border-t border-paper-500">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-4 py-5 text-center text-xs text-ink-muted sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-3 lg:py-6 lg:text-left">
          <p className="order-2 text-[11.5px] leading-relaxed lg:order-1 lg:text-xs">©{' '}{new Date().getFullYear()}{' '}DataEngineer Hub · dataengineerhub.blog is the only official site. Information from your device can be used to personalize your ad experience.</p>
          <nav aria-label="Legal" className="order-1 flex flex-wrap justify-center gap-x-5 gap-y-1 lg:order-2 lg:justify-start">
            {LEGAL.map((l) => (
              <Link key={l.href} to={l.href} className="inline-flex min-h-8 items-center underline-offset-4 hover:text-rust-600 hover:underline">{l.name}</Link>
            ))}
            <button onClick={() => openPrivacySettings()} className="inline-flex min-h-8 items-center underline-offset-4 hover:text-rust-600 hover:underline">Privacy settings</button>
            <button onClick={() => { revokeConsent(); window.location.reload(); }} className="inline-flex min-h-8 items-center underline-offset-4 hover:text-rust-600 hover:underline">
              Do not sell or share my personal information
            </button>
          </nav>
        </div>
      </div>
    </div>
  </footer>
);

export default Footer;
