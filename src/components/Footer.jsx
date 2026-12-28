// Stackpile-style rich footer adapted to DataEngineer Hub cream/rust identity:
// cream link field -> Ask-AI/agents strip -> legal bar. Links only — NO
// newsletter band (19 Dec 2026): each page carries exactly one dark Weekly
// block (components/hybrid/DarkNewsletterBlock.jsx) in its own slot.
// Footer C (28 Dec 2026, owner-approved): brand + 4 grouped nav columns
// (Learn / Practice & tools / Read & write / Site, 26 links) from the
// shared schema in src/data/navDestinations.js — replaces the old
// Sections 15 + Company 9 single columns; tallest column 15 -> 10 rows.
// Mobile: accordion groups, Learn open by default, every link always in
// the DOM (collapse is CSS only). Desktop (lg+): static expanded columns.
// Brand byline -> /about and the coffee button intentionally coexist with
// the Site About/Support text links (distinct affordances, 26 approved).
// Popular reading column
// removed at owner request (24 Dec 2026) — SSG shell footer never had it.
// Interview tracks strip removed at owner request (28 Dec 2026): it
// duplicated the Interview prep hub, which links every track; the
// Practice & tools keeps the single Interview Prep entry. Do not restore.
// No counts in footer copy (owner rule). Articles first in Learn.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Linkedin, Mail, ArrowUpRight, ChevronDown } from 'lucide-react';
import { getNavGroups } from '../data/navDestinations.js';
import { openPrivacySettings, revokeConsent } from './CookieConsent';
import SupportButton from '@/components/Support/SupportButton';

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

const kicker = 'font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-rust-500 dark:text-rust-300';
const colLink =
  'group flex min-h-11 items-center justify-between gap-3 rounded text-[14.5px] text-ink-body transition-colors hover:text-rust-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500 lg:text-[15px]';
// mailto: must not open a blank tab; only http(s) gets _blank.
const extProps = (href) =>
  href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {};

// One nav group: static column on desktop (lg+), accordion below lg.
// The panel is never unmounted — collapse is the `hidden` class only, so
// every link stays in the DOM for crawlers and find-in-page. `lg:block`
// forces it open on desktop whatever the mobile toggle state is.
function NavGroup({ group, open, onToggle }) {
  const panelId = `footer-nav-${group.id}`;
  return (
    <nav aria-label={group.label} className="border-t border-paper-500 lg:border-t-0">
      <p className={`${kicker} mb-3 hidden lg:block`}>{group.label}</p>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500 lg:hidden"
      >
        <span className={kicker}>{group.label}</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-rust-500 motion-safe:transition-transform dark:text-rust-300 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <div id={panelId} className={`${open ? 'block' : 'hidden'} lg:block`}>
        <ul className="grid grid-cols-2 gap-x-5 pb-3 lg:grid-cols-1 lg:gap-x-0 lg:pb-0">
          {group.items.map((item) => (
            <li key={item.id}>
              {item.external ? (
                <a href={item.path} target="_blank" rel="noopener noreferrer" className={colLink}>
                  <span className="group-hover:underline underline-offset-4">{item.label}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                </a>
              ) : (
                <Link to={item.path} className={colLink}>
                  <span className="group-hover:underline underline-offset-4">{item.label}</span>
                </Link>
              )}
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

const Footer = () => {
  const navGroups = getNavGroups('footer');
  // Learn (first group) open by default on mobile — Articles visible, no tap.
  const [openGroups, setOpenGroups] = useState(() => new Set(navGroups.slice(0, 1).map((g) => g.id)));
  const toggleGroup = (id) =>
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  return (
  <footer className="mt-16 lg:mt-8">
    <div className="border-t border-paper-500 bg-paper-300 text-ink">
      <div className="mx-auto deh-frame px-4 py-4 sm:px-6 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr_0.95fr_0.75fr_1fr] lg:gap-6 xl:gap-10">
          {/* Brand — mobile: logo left, rust coffee top-right; desktop as before */}
          <div className="pb-4 lg:pb-0">
            <div className="flex items-start justify-between gap-3">
              <Link to="/" className="inline-flex min-h-11 items-center gap-2.5 rounded text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-rust-500" aria-label="DataEngineer Hub home">
                <svg viewBox="0 0 32 32" width="28" height="28" fill="none" aria-hidden="true" className="hidden lg:block">
                  <rect x="3.5" y="22" width="25" height="6" rx="3" fill="currentColor" />
                  <rect x="6" y="14.5" width="20" height="6" rx="3" fill="#B4441F" />
                  <rect x="8.5" y="7" width="15" height="6" rx="3" fill="#D0714A" />
                  <circle cx="25.4" cy="10" r="2.2" fill="currentColor" />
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
                    <a href={href} {...extProps(href)} className="font-medium text-ink-body underline-offset-4 hover:text-rust-600 hover:underline">
                      {name}
                    </a>
                  </span>
                ))}
              </span>
            </p>
            <div className="mt-5 hidden items-center gap-1 lg:flex">
              {SOCIALS.map(({ name, icon: Icon, href }) => (
                <a key={name} href={href} {...extProps(href)} aria-label={name}
                   className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-paper hover:text-rust-600">
                  <Icon className="h-5 w-5" />
                </a>
              ))}
              <span className="ml-2"><SupportButton variant="footerCta" label="Buy me a coffee" source="footer" /></span>
            </div>
          </div>

          {navGroups.map((group) => (
            <NavGroup
              key={group.id}
              group={group}
              open={openGroups.has(group.id)}
              onToggle={() => toggleGroup(group.id)}
            />
          ))}
        </div>

        {/* Ask-AI + agents strip — adapted from Stackpile footer */}
        <div className="mt-4 grid gap-4 border-t border-paper-500 pt-4 lg:mt-10 lg:grid-cols-[1.5fr_1fr] lg:gap-8 lg:pt-8">
          <div>
            <p className={`${kicker} mb-1.5 lg:mb-3`}>Ask AI about DataEngineer Hub</p>
            <div className="flex flex-wrap gap-2">
              {ASK_AI.map((l) => (
                <a key={l.name} href={l.href} target="_blank" rel="noopener noreferrer"
                   className="inline-flex min-h-11 items-center gap-1 rounded-full border border-paper-500 bg-paper px-4 text-sm font-semibold text-ink-body transition-colors hover:border-rust-300 hover:text-rust-600">
                  {l.name}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
          <div>
            <p className={`${kicker} mb-1.5 lg:mb-3`}>For agents &amp; feeds</p>
            <p className="flex flex-wrap gap-x-4 gap-y-0 font-mono text-[12.5px] lg:gap-x-5 lg:text-[13px]">
              {AGENTS.map((l) => (
                <a key={l.href} href={l.href} className="inline-flex min-h-11 items-center text-ink-muted underline-offset-4 hover:text-rust-600 hover:underline">{l.name}</a>
              ))}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom bar — centred wrap on mobile, split row on desktop */}
      <div className="border-t border-paper-500">
        <div className="mx-auto flex deh-frame flex-col items-center gap-1 px-4 py-3 text-center text-xs text-ink-muted sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-3 lg:py-4 lg:text-left">
          <nav aria-label="Legal" className="order-1 flex flex-wrap justify-center gap-x-5 gap-y-0 lg:order-2 lg:justify-start">
            {LEGAL.map((l) => (
              <Link key={l.href} to={l.href} className="inline-flex min-h-11 items-center underline-offset-4 hover:text-rust-600 hover:underline">{l.name}</Link>
            ))}
            <button onClick={() => openPrivacySettings()} className="inline-flex min-h-11 items-center underline-offset-4 hover:text-rust-600 hover:underline">Privacy settings</button>
            <button onClick={() => { revokeConsent(); window.location.reload(); }} className="inline-flex min-h-11 items-center underline-offset-4 hover:text-rust-600 hover:underline">
              Do not sell or share my personal information
            </button>
          </nav>
          <p className="order-2 text-[11.5px] leading-relaxed lg:order-1 lg:text-xs">©{' '}{new Date().getFullYear()}{' '}DataEngineer Hub · dataengineerhub.blog is the only official site. Information from your device can be used to personalize your ad experience.</p>
        </div>
      </div>
    </div>
  </footer>
  );
};

export default Footer;
