import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { looksLikeSql, playgroundSqlHref } from '../src/utils/looksLikeSql.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ ${message}`);
    process.exit(1);
  }
}

const catalog = readFileSync(join(root, 'src/data/toolsCatalog.js'), 'utf8');
const hub = readFileSync(join(root, 'src/pages/ToolsHubPage.jsx'), 'utf8');
const search = readFileSync(join(root, 'src/components/SearchModal.jsx'), 'utf8');
const header = readFileSync(join(root, 'src/components/Header.jsx'), 'utf8');
const home = readFileSync(join(root, 'src/pages/HomePage.jsx'), 'utf8');
const footer = readFileSync(join(root, 'src/components/Footer.jsx'), 'utf8');
const widget = readFileSync(join(root, 'src/components/InlineToolWidget.jsx'), 'utf8');
const articleMap = readFileSync(join(root, 'src/data/articleToolMap.js'), 'utf8');
const article = readFileSync(join(root, 'src/pages/ArticlePage.jsx'), 'utf8');
const playground = readFileSync(join(root, 'src/pages/SqlPlaygroundPage.jsx'), 'utf8');
const cta = readFileSync(join(root, 'src/components/InArticleCTA.jsx'), 'utf8');

assert(catalog.includes("slug: 'sql-playground'"), 'Catalog must include the playground');
assert(catalog.includes("slug: 'snowflake-cost-calculator'"), 'Catalog must include Snowflake cost');
assert(catalog.includes('Epoch ↔ date'), 'Unix converter tagline must not be mojibake');
assert(hub.includes('from \'@/data/toolsCatalog\''), 'Tools hub should use the shared catalog');
assert(hub.includes('TOOL_CATEGORIES'), 'Tools hub should filter by category on mobile');
assert(hub.includes("params.get('stack')"), 'Tools hub should honor pipeline-stage deep links');
assert(search.includes('searchTools'), 'Search must rank local tools before WP articles');
assert(header.includes('aria-label="Free tools"') || header.includes("'Free tools'"), 'Mobile header should expose a tools shortcut');
assert(!home.includes('FeaturedToolsRail'), 'Home stays quiet; tools live in the header, footer, and /tools');
assert(footer.includes('Free tools'), 'Footer should list calculators, not only categories');
// Owner 24 Dec 2026: Popular reading column removed from footer (it carried
// the SQL Playground deep link); guard against it creeping back.
assert(!footer.includes('title="Popular reading"'), 'Footer must not restore the Popular reading column (owner, 24 Dec 2026)');
// UX fix C (24 Dec 2026): footer + breadcrumb tap targets >=44px, breadcrumb
// separator and dark footer kicker contrast >=4.5:1; SSG shell mirrors it.
const breadcrumbs = readFileSync(join(root, 'src/components/SEO/Breadcrumbs.jsx'), 'utf8');
const ssgGenerator = readFileSync(join(root, 'scripts/generateStaticPagesIncremental.js'), 'utf8');
assert(!/min-h-(8|9|10)\b/.test(footer), 'Footer links must keep >=44px tap targets (no min-h-8/9/10)');
assert(footer.includes('dark:text-rust-300'), 'Footer kicker must lighten in dark mode (rust-500 on dark paper is <4.5:1)');
assert(breadcrumbs.includes('inline-flex min-h-11'), 'Breadcrumb links must keep >=44px tap targets');
assert(breadcrumbs.includes('text-ink-faint') && !breadcrumbs.includes('text-paper-600'), 'Breadcrumb separator must not regress to text-paper-600 (1.58:1)');
assert((ssgGenerator.match(/\.breadcrumb-link \{[^}]*min-height: 44px/g) || []).length >= 10, 'SSG shell breadcrumb links must mirror the 44px tap target');
assert(ssgGenerator.includes('.hybrid-breadcrumb a { display: inline-flex; align-items: center; min-height: 44px;'), 'SSG hybrid breadcrumb link must mirror the 44px tap target');
assert(widget.includes('/tools/snowflake-cost-calculator'), 'Article widgets should open a real calculator');
assert(!widget.includes("to: '/compare'"), 'Article widgets should not dump people on Compare');
assert(articleMap.includes('calculators:'), 'Related tools map should include calculators');
assert(!article.includes('<InlineToolWidget'), 'Articles should not end with a tool promo');
assert(playground.includes("searchParams.get('sql')"), 'Playground should accept ?sql= deep links');
assert(playground.includes("pane === 'editor'"), 'Playground should tab Editor/Results on phones');
assert(cta.includes("to: '/tools'"), 'In-article explore rail should keep Free Tools');
assert(header.includes('<span>Tools</span>') || header.includes('{item.name}'), 'Mobile header Tools shortcut must be labeled, not icon-only');
assert(header.includes('FEATURED_TOOLS_NAV'), 'Mobile menu should list featured tools');
assert(hub.includes('py-8 sm:py-16'), 'Tools hub hero should stay short on phones');
assert(readFileSync(join(root, 'src/hooks/useCopyCodeButtons.js'), 'utf8').includes('playgroundSqlHref'), 'Article SQL blocks should deep-link the playground');
assert(readFileSync(join(root, 'src/pages/CostCalculatorPage.jsx'), 'utf8').includes('StickyToolTotal'), 'Snowflake calculator should keep the monthly total on screen');
assert(readFileSync(join(root, 'src/pages/DatabricksCostPage.jsx'), 'utf8').includes('StickyToolTotal'), 'Databricks calculator should keep the monthly total on screen');
assert(readFileSync(join(root, 'src/pages/BigQueryCostPage.jsx'), 'utf8').includes('StickyToolTotal'), 'BigQuery calculator should keep the monthly total on screen');
assert(looksLikeSql('SELECT department, COUNT(*) FROM employees GROUP BY department', 'language-sql'), 'SQL highlighter class should count as SQL');
assert(looksLikeSql('{"name":"Alice"}', 'language-json') === false, 'JSON samples must not get a Run button');
assert(playgroundSqlHref('SELECT 1').includes('/tools/sql-playground?sql='), 'Playground deep links must encode SQL');

console.log('✅ Mobile tools discovery and unique playground/stage hooks are wired');
