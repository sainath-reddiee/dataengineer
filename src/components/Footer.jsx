import { Link } from 'react-router-dom';
import { openPrivacySettings, revokeConsent } from './CookieConsent';
import { ADSENSE_REVIEW_MODE, isReviewAllowlistedTool } from '@/data/adsenseQualityGate';
import { TOOLS } from '@/data/toolsCatalog';
import SupportButton from '@/components/Support/SupportButton';
import { Github, Linkedin, Mail } from 'lucide-react';

const toolCount = TOOLS.filter(
  (t) => !t.external && (!ADSENSE_REVIEW_MODE || isReviewAllowlistedTool(t.slug))
).length;

const Footer = () => {

  const footerLinks = {
    content: [
      { name: 'Latest Articles', href: '/articles' },
      { name: 'Cheat Sheets', href: '/cheatsheets' },
      { name: 'Tools', href: '/tools' },
      { name: 'Certification prep', href: '/certification' },
      ...(!ADSENSE_REVIEW_MODE ? [
        { name: 'AWS Tutorials', href: '/category/aws' },
        { name: 'Snowflake Guides', href: '/category/snowflake' },
        { name: 'Azure Resources', href: '/category/azure' },
        { name: 'SQL Tips', href: '/category/sql' },
        { name: 'Interview Prep', href: '/interview-prep' },
        { name: 'Glossary', href: '/glossary' },
        { name: 'Comparisons', href: '/compare' },
      ] : []),
    ],
    // Counts come from the catalog so the label never drifts from the hub.
    tools: [
      { name: `All ${toolCount} free tools`, href: '/tools' },
      { name: 'SQL Playground', href: '/tools/sql-playground' },
      { name: 'Snowflake Cost Calculator', href: '/tools/snowflake-cost-calculator' },
      { name: 'Warehouse comparison', href: '/tools/cloud-data-warehouse-cost-comparison' },
      ...(!ADSENSE_REVIEW_MODE ? [
        { name: 'Kafka partition calculator', href: '/tools/kafka-partition-calculator' },
        { name: 'Spark executor sizing', href: '/tools/spark-executor-sizing-calculator' },
        { name: 'Parquet size estimator', href: '/tools/parquet-storage-estimator' },
        { name: 'S3 cost calculator', href: '/tools/s3-storage-cost-calculator' },
        { name: 'Cron builder', href: '/tools/cron-expression-builder' },
        { name: 'SQL Formatter', href: '/tools/sql-formatter' },
        { name: 'dbt schema.yml', href: '/tools/dbt-schema-generator' },
      ] : [
        { name: 'Databricks Cost Calculator', href: '/tools/databricks-cost-calculator' },
        { name: 'BigQuery Cost Calculator', href: '/tools/bigquery-cost-calculator' },
      ]),
    ],
    company: [
      { name: 'About', href: '/about' },
      { name: 'Editorial Standards', href: '/editorial-standards' },
      { name: 'Contact', href: '/contact' },
      ...(!ADSENSE_REVIEW_MODE ? [
        { name: 'Reading List', href: '/reading-list' },
        { name: 'Write for Us', href: '/contribute' },
      ] : []),
      { name: 'Advertise', href: '/advertise' },
      { name: 'Sponsored announcements', href: '/announcements' },
    ]
  };

  // Legal and feed links sit in the bottom bar so no column is taller than the rest.
  const legalLinks = [
    { name: 'Privacy Policy', href: '/privacy-policy' },
    { name: 'Cookie Policy', href: '/privacy-policy#cookies' },
    { name: 'Terms of Service', href: '/terms-of-service' },
    { name: 'Disclaimer', href: '/disclaimer' },
    { name: 'Refund Policy', href: '/refund-policy' },
    { name: 'Sitemap', href: '/sitemap-index.xml', external: true },
    { name: 'RSS Feed', href: '/rss.xml', external: true },
  ];
  const barLinkClass = 'text-paper-600 underline-offset-2 hover:text-paper hover:underline';

  const socialLinks = [
    { name: 'GitHub', icon: Github, href: 'https://github.com/sainath-reddiee' },
    { name: 'LinkedIn', icon: Linkedin, href: 'https://www.linkedin.com/in/sainathreddypogaku/' },
    { name: 'Email', icon: Mail, href: 'mailto:sainath@dataengineerhub.blog' }
  ];

  const linkClass = 'inline-flex min-h-9 items-center text-[15px] text-paper-600 transition-colors hover:text-paper hover:underline';

  // Dark ink band closes the page like a newspaper colophon. Uses the
  // explicit paper/ink tokens because legacy white/gray classes are inverted.
  return (
    <footer className="mt-16 bg-ink text-paper">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="sm:col-span-2 lg:col-span-1">
            <Link to="/" className="font-serif text-2xl font-semibold text-paper">
              DataEngineer Hub
            </Link>
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-paper-600">
              Practical data engineering, from pipelines and SQL to cloud platforms and AI, written
              and maintained by Sainath Reddy.
            </p>
            <div className="mt-5 flex gap-1">
              {socialLinks.map((social) => {
                const IconComponent = social.icon;
                return (
                  <a
                    key={social.name}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 w-11 items-center justify-center rounded text-paper-600 transition-colors hover:text-rust-300"
                    aria-label={`Visit ${social.name}`}
                  >
                    <IconComponent className="h-5 w-5" />
                  </a>
                );
              })}
            </div>
            <div className="mt-6">
              <SupportButton variant="footerCta" label="Buy me a coffee" source="footer" />
            </div>
          </div>

          {[
            { title: 'Read', links: footerLinks.content },
            { title: 'Free tools', links: footerLinks.tools },
            { title: 'About the site', links: footerLinks.company }
          ].map((section) => (
            <div key={section.title}>
              <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.08em] text-rust-300">{section.title}</p>
              <ul className="space-y-0.5">
                {section.links.map((link) => (
                  <li key={link.name}>
                    {link.action ? (
                      <button onClick={link.action} className={linkClass}>
                        {link.name}
                      </button>
                    ) : link.external ? (
                      <a href={link.href} className={linkClass}>
                        {link.name}
                      </a>
                    ) : (
                      <Link to={link.href} className={linkClass}>
                        {link.name}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-8 border-t border-ink-muted/40 pt-5 text-xs text-paper-600">
          <nav aria-label="Legal and feeds" className="flex flex-wrap gap-x-5 gap-y-1">
            {legalLinks.map((link) => (
              link.external ? (
                <a key={link.name} href={link.href} className={`${barLinkClass} inline-flex min-h-8 items-center`}>{link.name}</a>
              ) : (
                <Link key={link.name} to={link.href} className={`${barLinkClass} inline-flex min-h-8 items-center`}>{link.name}</Link>
              )
            ))}
            <button onClick={() => { openPrivacySettings(); }} className={`${barLinkClass} inline-flex min-h-8 items-center`}>
              Privacy settings
            </button>
            <button
              onClick={() => { revokeConsent(); window.location.reload(); }}
              className={`${barLinkClass} inline-flex min-h-8 items-center`}
            >
              Do not sell or share my personal information
            </button>
          </nav>
          <p className="mt-3">
            © {new Date().getFullYear()} DataEngineer Hub. Written in Hyderabad. Information from your device can be used to personalize your ad experience.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
