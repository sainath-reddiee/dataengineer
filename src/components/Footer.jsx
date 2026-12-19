// Drop-in replacement for src/components/Footer.jsx
// Stackpile-style rich footer adapted to DataEngineer Hub cream/rust identity:
// dark newsletter band -> cream link field -> Ask-AI/agents strip -> legal bar.
// No new dependencies. Reuses useNewsletter + spam guard, SupportButton,
// CookieConsent actions, toolsCatalog. See INTEGRATION.md.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Github, Linkedin, Mail, ArrowUpRight, CheckCircle, Loader2 } from 'lucide-react';
import { openPrivacySettings, revokeConsent } from './CookieConsent';
import SupportButton from '@/components/Support/SupportButton';
import { useNewsletter } from '@/hooks/useWordPress';
import { useFormSpamGuard } from '@/hooks/useFormSpamGuard';
import { trackNewsletterSignup } from '@/utils/analytics';

const SECTIONS = [
  { name: 'Glossary', href: '/glossary' },
  { name: 'Comparisons', href: '/compare' },
  { name: 'How-to guides', href: '/how-to' },
  { name: 'Errors & fixes', href: '/errors' },
  { name: 'Reference', href: '/reference' },
  { name: 'Cheat sheets', href: '/cheatsheets' },
  { name: 'Free tools', href: '/tools' },
  { name: 'Data Stack Weekly', href: '/weekly' },
];

const POPULAR = [
  { name: 'The Offset Is the Contract: Snowflake Streams', href: '/articles/snowflake-streams-offset-how-they-work' },
  { name: 'Dynamic Tables vs dbt Incremental Models', href: '/articles/snowflake-dynamic-tables-vs-dbt-incremental-models' },
  { name: 'dbt Snapshots for SCD Type 2: The Pitfalls', href: '/articles/dbt-snapshots-scd-type-2-snowflake-pitfalls' },
  { name: 'Reading a Snowflake Query Profile', href: '/articles/snowflake-query-profile-spilling-exploding-joins' },
  { name: 'Data Freshness SLAs That People Trust', href: '/articles/data-freshness-sla-alert-design' },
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
  { name: 'GitHub', icon: Github, href: 'https://github.com/sainath-reddiee' },
  { name: 'LinkedIn', icon: Linkedin, href: 'https://www.linkedin.com/in/sainathreddypogaku/' },
  { name: 'Email', icon: Mail, href: 'mailto:sainath@dataengineerhub.blog' },
];

const kicker = 'font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-rust-500';
const colLink =
  'group flex min-h-9 items-baseline justify-between gap-3 text-[15px] text-ink-body transition-colors hover:text-rust-600';
const plainLink = 'inline-flex min-h-9 items-center text-[15px] text-ink-body transition-colors hover:text-rust-600 hover:underline underline-offset-4';

function Column({ title, children }) {
  return (
    <nav aria-label={title}>
      <p className={`${kicker} mb-4`}>{title}</p>
      <ul className="space-y-0.5">{children}</ul>
    </nav>
  );
}

function NewsletterBand() {
  const [email, setEmail] = useState('');
  const { subscribe, loading, success } = useNewsletter();
  const { checkSpam, recordSuccess, honeypotProps } = useFormSpamGuard('newsletter');

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || loading) return;
    if (checkSpam({ email: email.trim().toLowerCase() }).blocked) return;
    const result = await subscribe(email);
    if (result.success) {
      trackNewsletterSignup('footer');
      recordSuccess({ email: email.trim().toLowerCase() });
      setEmail('');
    }
  };

  return (
    <section aria-label="Data Stack Weekly newsletter" className="bg-ink text-paper">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:py-16">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-rust-300">
            Data Stack Weekly · Every Friday
          </p>
          <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight sm:text-4xl">
            One sharp data engineering brief, <em className="text-rust-300">not vendor hype.</em>
          </h2>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-paper-600">
            8–9 production write-ups reviewed each week — what changed, who should care, and what it
            costs or breaks. Read in five minutes, use all week.
          </p>
        </div>
        <div>
          {success ? (
            <p className="inline-flex items-center gap-2 text-[15px] text-paper">
              <CheckCircle className="h-5 w-5 text-rust-300" /> You’re in — check your inbox to confirm.
            </p>
          ) : (
            <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
              <label className="sr-only" htmlFor="footer-newsletter-email">Email address</label>
              <input
                id="footer-newsletter-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="min-h-12 flex-1 rounded-xl border border-paper-600/40 bg-white/5 px-4 text-[15px] text-paper placeholder:text-paper-600 focus:border-rust-300 focus:outline-none"
              />
              <input {...honeypotProps} />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-rust-500 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-rust-600 disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Subscribe free
              </button>
            </form>
          )}
          <p className="mt-3 text-xs text-paper-600">Free forever · No spam · Unsubscribe anytime · <Link to="/weekly" className="underline underline-offset-4 hover:text-paper">Read past issues</Link></p>
        </div>
      </div>
    </section>
  );
}

const Footer = () => (
  <footer className="mt-16">
    <NewsletterBand />

    <div className="border-t border-paper-500 bg-paper-300 text-ink">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1.2fr_1fr]">
          {/* Brand — Stackpile pattern: logo, tagline, stats, badge, maker */}
          <div className="sm:col-span-2 lg:col-span-1">
            <Link to="/" className="inline-flex items-center gap-2.5" aria-label="DataEngineer Hub home">
              <svg viewBox="0 0 32 32" width="28" height="28" fill="none" aria-hidden="true">
                <rect x="3.5" y="22" width="25" height="6" rx="3" fill="#1B1A17" />
                <rect x="6" y="14.5" width="20" height="6" rx="3" fill="#B4441F" />
                <rect x="8.5" y="7" width="15" height="6" rx="3" fill="#D0714A" />
                <circle cx="25.4" cy="10" r="2.2" fill="#1B1A17" />
              </svg>
              <span className="font-serif text-2xl font-semibold">DataEngineer <span className="text-rust-500">Hub</span></span>
            </Link>
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-ink-body">
              A data engineer blog written from real incidents, not vendor docs — Snowflake, dbt,
              SQL and pipelines, explained the way they behave in production.
            </p>
            <p className="mt-4 font-mono text-xs text-ink-muted">
              Reference pages, articles and free tools for data engineers
            </p>
            <span className="mt-4 inline-flex items-center gap-2 rounded-full border border-paper-500 bg-paper px-3 py-1.5 text-xs font-semibold text-ink-body">
              <i className="h-2 w-2 rounded-full bg-rust-500" aria-hidden="true" />
              Written from production, not vendor docs
            </span>
            <p className="mt-4 text-sm text-ink-muted">
              By Sainath Reddy, a data engineer. Also maker of{' '}
              <a href="https://stackpile.dev" target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline-offset-4 hover:text-rust-600 hover:underline">
                Stackpile
              </a>
              , 1,000+ free on-device tools.
            </p>
            <div className="mt-5 flex items-center gap-1">
              {SOCIALS.map(({ name, icon: Icon, href }) => (
                <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={name}
                   className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-paper hover:text-rust-600">
                  <Icon className="h-5 w-5" />
                </a>
              ))}
              <span className="ml-2"><SupportButton variant="footerCta" label="Buy me a coffee" source="footer" /></span>
            </div>
          </div>

          <Column title="Sections">
            {SECTIONS.map((l) => (
              <li key={l.href}>
                <Link to={l.href} className={colLink}>
                  <span className="group-hover:underline underline-offset-4">{l.name}</span>
                </Link>
              </li>
            ))}
          </Column>

          <Column title="Popular reading">
            {POPULAR.map((l) => (
              <li key={l.href}><Link to={l.href} className={plainLink}>{l.name}</Link></li>
            ))}
          </Column>

          <Column title="Company">
            {COMPANY.map((l) => (
              <li key={l.href}><Link to={l.href} className={plainLink}>{l.name}</Link></li>
            ))}
          </Column>
        </div>

        {/* Ask-AI + agents strip — adapted from Stackpile footer */}
        <div className="mt-12 grid gap-8 border-t border-paper-500 pt-8 lg:grid-cols-[1.5fr_1fr]">
          <div>
            <p className={`${kicker} mb-3`}>Ask AI about DataEngineer Hub</p>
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
            <p className={`${kicker} mb-3`}>For agents &amp; feeds</p>
            <p className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[13px]">
              {AGENTS.map((l) => (
                <a key={l.href} href={l.href} className="inline-flex min-h-9 items-center text-ink-muted underline-offset-4 hover:text-rust-600 hover:underline">{l.name}</a>
              ))}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-paper-500">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-ink-muted sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <p>© {new Date().getFullYear()} DataEngineer Hub · dataengineerhub.blog is the only official site. Information from your device can be used to personalize your ad experience.</p>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-1">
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
