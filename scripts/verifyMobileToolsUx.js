import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { looksLikeSql, playgroundSqlHref } from '../src/utils/looksLikeSql.js';
import { searchIndex } from '../src/lib/siteSearch.js';
import { NAV_DESTINATIONS } from '../src/data/navDestinations.js';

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
// Search was redesigned onto a prebuilt index (src/lib/siteSearch.js):
// no WordPress fetch, tools are indexed from the catalog, Articles lead
// grouped results (owner priority) but an exact tool title must still win
// its own query over a passing article mention.
assert(search.includes('searchIndex') && search.includes("from '@/lib/siteSearch'"), 'Search modal must use the prebuilt site-search index');
assert(readFileSync(join(root, 'scripts/generate-site-search-index.js'), 'utf8').includes('toolsCatalog'), 'Search index generator must index the tools catalog');
const toolVsArticle = searchIndex({ counts: {}, docs: [
  ['article', 'cost-notes', 'Warehouse notes', 'snowflake cost calculator mentioned in passing', '', '', ''],
  ['tool', 'snowflake-cost-calculator', 'Snowflake Cost Calculator', 'Estimate credits', '', 'snowflake pricing', ''],
] }, 'snowflake cost calculator');
assert(toolVsArticle.flat[0]?.href === '/tools/snowflake-cost-calculator', 'Exact tool title must outrank a passing article mention in search');
const toolsDest = NAV_DESTINATIONS.find((d) => d.id === 'tools');
assert(toolsDest && toolsDest.label === 'Tools' && toolsDest.path === '/tools'
  && toolsDest.surfaces.desktop && toolsDest.surfaces.mobile && /navDestinations/.test(header),
  'Mobile header should expose the Tools destination (label Tools, 28 Dec 2026)');
assert(!home.includes('FeaturedToolsRail'), 'Home stays quiet; tools live in the header, footer, and /tools');
assert(toolsDest.surfaces.footer && footer.includes("getNavGroups('footer')"),
  "Footer should list Tools via getNavGroups('footer'), not only categories");
// Owner 24 Dec 2026: Popular reading column removed from footer (it carried
// the SQL Playground deep link); guard against it creeping back.
assert(!footer.includes('title="Popular reading"'), 'Footer must not restore the Popular reading column (owner, 24 Dec 2026)');
// Owner 28 Dec 2026: Interview tracks strip removed (duplicated the
// Interview prep hub); guard against it creeping back.
assert(!footer.includes('aria-label="Interview tracks"'), 'Footer must not restore the Interview tracks strip (owner, 28 Dec 2026)');
const interviewDest = NAV_DESTINATIONS.find((d) => d.path === '/interview-prep');
assert(interviewDest && interviewDest.surfaces.footer,
  'Footer Practice group must keep the Interview Prep entry');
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
// Residuals A: SSG tool-detail back-link ("← Tools") was inline-styled with
// no min-height (~20px tap target) and rust-500 (3.32:1 dark); React
// ToolBreadcrumb had no min-height either. Both must stay 44px + dark rust.
const toolShell = readFileSync(join(root, 'src/components/tools/ToolPageShell.jsx'), 'utf8');
assert((toolShell.match(/inline-flex min-h-11 items-center hover:underline/g) || []).length >= 2,
  'React ToolBreadcrumb links must keep >=44px tap targets');
assert(toolShell.includes('dark:text-[#E8936F]'), 'React ToolBreadcrumb needs dark rust (rust-600 is 2.66:1 on dark paper)');
assert(ssgGenerator.includes('html.dark .hybrid-breadcrumb a { color: #E8936F; }'),
  'SSG tools back-link needs the dark rust override');
assert(ssgGenerator.includes('<a href="https://dataengineerhub.blog/tools/">&larr; Tools</a>'),
  'SSG tools back-link arrow must be inside the 44px anchor, not bare text beside it');
assert(!ssgGenerator.includes('style="color:#B4441F;text-decoration:none;">Tools</a>'),
  'SSG tools back-link must not regress to the inline-styled sub-44px anchor');
// Residuals A: DocsShell breadcrumb prop mismatch — DocsShell took singular
// `breadcrumb` [{label,href}] while the site-wide shape is `breadcrumbs`
// [{name,url}]; the wrong shape rendered nothing. Both must normalize.
const docsShell = readFileSync(join(root, 'src/components/hybrid/DocsShell.jsx'), 'utf8');
const primitives = readFileSync(join(root, 'src/lib/breadcrumbs.js'), 'utf8');
assert(docsShell.includes('normalizeBreadcrumbItems(breadcrumb ?? breadcrumbs)'),
  'DocsShell must accept breadcrumb and breadcrumbs props, normalized');
assert(primitives.includes('item.label ?? item.name ?? item.title')
  && primitives.includes('item.href ?? item.url ?? item.to'),
  'Breadcrumb normalizer must accept {label,href} and SEO {name,url} items');
assert(widget.includes('/tools/snowflake-cost-calculator'), 'Article widgets should open a real calculator');
assert(!widget.includes("to: '/compare'"), 'Article widgets should not dump people on Compare');
assert(articleMap.includes('calculators:'), 'Related tools map should include calculators');
assert(!article.includes('<InlineToolWidget'), 'Articles should not end with a tool promo');
assert(playground.includes("searchParams.get('sql')"), 'Playground should accept ?sql= deep links');
assert(playground.includes("pane === 'editor'"), 'Playground should tab Editor/Results on phones');
assert(cta.includes("to: '/tools'"), 'In-article explore rail should keep Free Tools');
assert(header.includes('<span>Tools</span>') || header.includes('{item.name}'), 'Mobile header Tools shortcut must be labeled, not icon-only');
assert(toolsDest.surfaces.mobile && /(getNavGroups|NAV_DESTINATIONS|NAV_GROUPS)/.test(header),
  'Mobile menu should list the Tools destination from navDestinations.js');
assert(/px-4 py-8 sm:px-6 sm:py-1[46]/.test(hub), 'Tools hub hero should stay short on phones (py-8 mobile)');
assert(readFileSync(join(root, 'src/hooks/useCopyCodeButtons.js'), 'utf8').includes('playgroundSqlHref'), 'Article SQL blocks should deep-link the playground');
// Tool shell v3 (19 Dec 2026) bans sticky/floating elements, so the old
// fixed mobile StickyToolTotal bar was removed deliberately; each cost
// calculator must still render its monthly total in the results panel.
for (const [page, label] of [['CostCalculatorPage.jsx', 'Snowflake'], ['DatabricksCostPage.jsx', 'Databricks'], ['BigQueryCostPage.jsx', 'BigQuery']]) {
  const src = readFileSync(join(root, 'src/pages', page), 'utf8');
  assert(/(?:formatUSD|fmt)\((?:result|calc)\.total/.test(src), `${label} calculator should render its monthly total`);
  assert(!src.includes('StickyToolTotal'), `${label} calculator must not restore the fixed sticky total bar (shell v3)`);
}
assert(looksLikeSql('SELECT department, COUNT(*) FROM employees GROUP BY department', 'language-sql'), 'SQL highlighter class should count as SQL');
assert(looksLikeSql('{"name":"Alice"}', 'language-json') === false, 'JSON samples must not get a Run button');
assert(playgroundSqlHref('SELECT 1').includes('/tools/sql-playground?sql='), 'Playground deep links must encode SQL');

console.log('✅ Mobile tools discovery and unique playground/stage hooks are wired');
