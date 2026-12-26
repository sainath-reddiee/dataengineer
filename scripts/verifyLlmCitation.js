// scripts/verifyLlmCitation.js — LLM citation layer consistency.
// llms.txt total == llms-full total == llm-sitemap totalPages == sitemap
// URL total (single-source catalog + sitemap static list, both carrying
// /how-to-cite); articles.json count == catalog article detail count and
// every article URL is in the sitemap; citation surfaces cross-linked;
// author line concise practitioner statement, no employer/cert dump.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadSiteCatalog } from './lib/siteCatalog.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = (...p) => fs.readFileSync(path.join(root, 'public', ...p), 'utf8');
let failures = 0;
const check = (ok, label) => { console.log(`${ok ? '✓' : '✗ FAIL'} ${label}`); if (!ok) failures += 1; };

const catalog = loadSiteCatalog().filter((e) => !e.path.endsWith('/mock-exam'));
const total = catalog.length;
const articleDetail = catalog.filter((e) => e.section === 'articles').length - 1;

const llms = pub('llms.txt');
check(llms.includes(`${total.toLocaleString('en-US')} indexable pages`), `llms.txt total == catalog (${total})`);
for (const needle of ['/how-to-cite/', '/articles.json', 'Do not invent paths', 'founder of DataEngineer Hub']) {
  check(llms.includes(needle), `llms.txt contains ${needle}`);
}

const full = pub('llms-full.txt');
check(full.includes(`Total pages: ${total} `), `llms-full.txt total == catalog (${total})`);
check(full.includes('/how-to-cite/') && full.includes('/articles.json'), 'llms-full.txt citation footer links how-to-cite + articles.json');

const llmSitemap = JSON.parse(pub('llm-sitemap.json'));
check(llmSitemap.totalPages === total, `llm-sitemap totalPages == catalog (${total})`);
check(llmSitemap.pages.length === total, 'llm-sitemap pages[] length == totalPages');
check(llmSitemap.howToCite === 'https://dataengineerhub.blog/how-to-cite/', 'llm-sitemap howToCite');
check(!llmSitemap.author?.certifications && !llmSitemap.author?.timeline && /Founder/.test(llmSitemap.author?.role || ''), 'llm-sitemap author concise, no timeline/cert dump');
check(!/Anblicks|Relanto|Cognizant|Hartford/.test(llms), 'llms.txt no employer/client dump');
// Expertise labels aligned with About v82 tiers; adjacent tech never flat
// expertise, Azure in no tier (Person knowsAbout single source).
const expertise = llmSitemap.author?.expertise || [];
check(expertise.map((e) => e.basis).join('|') === 'in production now|earlier production|building in|adjacent — decision-level, not production ownership',
  'llm-sitemap expertise bases == About tiers');
check(/SodaCL/.test(expertise[0]?.area || '') && /Databricks/.test(expertise[3]?.area || '') && !/Azure/.test(JSON.stringify(expertise)),
  'expertise: SodaCL production, Databricks adjacent, Azure nowhere');
const authorSrc = fs.readFileSync(path.join(root, 'src/lib/authorEntity.js'), 'utf8');
const knowsAbout = authorSrc.match(/PERSON_KNOWS_ABOUT = \[([\s\S]*?)\]/)?.[1] || '';
check(!/Azure|Databricks|BigQuery|Kafka|Spark|'AWS'/.test(knowsAbout) && /SodaCL/.test(knowsAbout),
  'Person knowsAbout: production/earlier/building only, no Azure/adjacent');
const ssgSrc = fs.readFileSync(path.join(root, 'scripts/generateStaticPagesIncremental.js'), 'utf8');
check(!/"knowsAbout": \[[^\]]*Azure/.test(ssgSrc) && (ssgSrc.match(/authorPersonSchema\(\)/g) || []).length === 2,
  'SSG Person blocks render single-source schema, no Azure knowsAbout');
check(llms.includes('adjacent, decision-level') && llms.includes('Azure is site coverage only'),
  'llms.txt adjacent/Azure labels honest');
check(llmSitemap.pages.some((p) => p.url === 'https://dataengineerhub.blog/how-to-cite/'), 'llm-sitemap lists /how-to-cite/');

// Sitemap children total + membership
const index = pub('sitemap-index.xml');
const children = [...index.matchAll(/<loc>https:\/\/dataengineerhub\.blog\/(sitemap-[a-z-]+\.xml)<\/loc>/g)].map((m) => m[1]);
const sitemapUrls = new Set();
for (const child of children) {
  for (const m of pub(child).matchAll(/<loc>([^<]+)<\/loc>/g)) sitemapUrls.add(m[1]);
}
check(sitemapUrls.size === total, `sitemap total == llms/catalog total (${sitemapUrls.size} vs ${total})`);
check(sitemapUrls.has('https://dataengineerhub.blog/how-to-cite/'), 'sitemap lists /how-to-cite/');

// articles.json
const articles = JSON.parse(pub('articles.json'));
check(articles.totalArticles === articleDetail, `articles.json total == catalog article detail (${articles.totalArticles} vs ${articleDetail})`);
check(articles.articles.length === articles.totalArticles, 'articles.json articles[] length == totalArticles');
check(articles.articles.every((a) => sitemapUrls.has(a.url)), 'every articles.json URL is in the sitemap');
check(articles.articles.every((a) => a.citation?.apa?.includes(a.url) && a.citation?.bibtex?.includes(a.url) && a.author && a.datePublished),
  'every article carries author, datePublished and URL-bearing APA+BibTeX citations');
const takeawayCount = articles.articles.filter((a) => a.takeaways?.length).length;
check(articles.articlesWithExplicitTakeaways === takeawayCount, `takeaways count honest (${takeawayCount}/${articles.totalArticles} explicit)`);
check(articles.howToCite === 'https://dataengineerhub.blog/how-to-cite/', 'articles.json howToCite');

// Cross-links on discovery surfaces
for (const [file, needles] of [
  ['robots.txt', ['Allow: /articles.json', 'Allow: /how-to-cite/']],
  ['auth.md', ['/articles.json', '/how-to-cite/']],
  ['index.md', ['/articles.json', '/how-to-cite/']],
  ['openapi.json', ['"/articles.json"', '"/how-to-cite/"']],
  ['well-known/api-catalog', ['articles.json', 'how-to-cite']],
  ['well-known/ai-catalog.json', ['articles.json']],
  ['well-known/agent-skills/cite-dataengineer-hub/SKILL.md', ['how-to-cite', 'articles.json', 'Do not invent paths']],
  ['well-known/agent-skills/use-article-catalog/SKILL.md', ['articles.json', 'takeaways']],
]) {
  const text = pub(file);
  for (const n of needles) check(text.includes(n), `${file} contains ${n}`);
  check(!text.includes('keyFacts'), `${file} makes no keyFacts claim`);
}

if (failures) { console.error(`\n${failures} LLM-citation check(s) failed`); process.exit(1); }
console.log(`\n✅ LLM citation layer: llms/sitemap/catalog all ${total}, articles.json ${articles.totalArticles} (${takeawayCount} explicit takeaways), how-to-cite everywhere`);
