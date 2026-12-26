// scripts/generateArticlesCatalog.js — public/articles.json
// Article-level citation catalog (the articles.json surface): every
// indexable article from the same seed enumeration behind llms/sitemap
// (excluded slugs dropped), with dates, categories/tags, the article's
// own explicit TL;DR/Key Takeaways when it has one (never synthesised),
// and ready-to-paste citations. Counts are derived, never hand-written.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadSeedPosts, stripText, capText } from './lib/siteCatalog.js';
import { analyzeKeyTakeaways } from '../src/utils/articleTakeaways.js';
import { citationFormats, articleUrl, HOW_TO_CITE_URL, CITATION_RULES } from '../src/lib/citation.js';
import { AUTHOR_ENTITY } from '../src/lib/authorEntity.js';
import { canonicalTagName } from '../src/data/tagMerges.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const readJson = (...p) => JSON.parse(fs.readFileSync(path.join(root, ...p), 'utf8'));

function main() {
  const announcementCategoryIds = new Set(
    readJson('src', 'data', 'wp-seed', 'categories.json').categories
      .filter((c) => String(c.slug || '').toLowerCase() === 'announcements')
      .map((c) => c.id)
  );
  const posts = loadSeedPosts().filter(
    (p) => !(p.categories || []).some((id) => announcementCategoryIds.has(id))
  );
  const catById = new Map(readJson('src', 'data', 'wp-seed', 'categories.json').categories.map((c) => [c.id, c.name]));
  const tagById = new Map(readJson('src', 'data', 'wp-seed', 'tags.json').tags.map((t) => [t.id, canonicalTagName(t.slug, t.name)])); // tag merges 24 Dec

  let withTakeaways = 0;
  const articles = posts.map((post) => {
    const title = stripText(post.title?.rendered || post.slug);
    const url = articleUrl(post.slug);
    const analysis = analyzeKeyTakeaways(post.content?.rendered || '');
    const explicit = ['comment', 'heading', 'paragraph'].includes(analysis.source) ? analysis.items : [];
    if (explicit.length) withTakeaways += 1;
    const guest = post.guest_author_details?.name || post._embedded?.author?.[0]?.name;
    const authorName = guest && guest !== AUTHOR_ENTITY.name ? guest : AUTHOR_ENTITY.name;
    return {
      slug: post.slug,
      title,
      url,
      author: authorName,
      authorUrl: authorName === AUTHOR_ENTITY.name ? AUTHOR_ENTITY.url : null,
      datePublished: post.date ? post.date.split('T')[0] : null,
      dateModified: post.modified ? post.modified.split('T')[0] : null,
      summary: capText(post.excerpt?.rendered || stripText(post.content?.rendered || '').slice(0, 220)),
      categories: (post.categories || []).map((id) => catById.get(id)).filter(Boolean),
      tags: [...new Set((post.tags || []).map((id) => tagById.get(id)).filter(Boolean))],
      ...(explicit.length ? { takeaways: explicit } : {}),
      citation: citationFormats({ title, slug: post.slug, url, author: authorName, date: post.date }),
    };
  }).sort((a, b) => String(b.datePublished).localeCompare(String(a.datePublished)));

  const catalog = {
    site: 'dataengineerhub.blog',
    description: 'Citation catalog for DataEngineer Hub articles: canonical URL, author, dates, summary, explicit takeaways where the article has them, and ready-to-paste citations.',
    lastUpdated: new Date().toISOString().split('T')[0],
    totalArticles: articles.length,
    articlesWithExplicitTakeaways: withTakeaways,
    author: {
      name: AUTHOR_ENTITY.name,
      role: AUTHOR_ENTITY.role,
      url: AUTHOR_ENTITY.url,
      sameAs: AUTHOR_ENTITY.sameAs,
      timeline: AUTHOR_ENTITY.timeline,
      certifications: AUTHOR_ENTITY.certifications,
    },
    howToCite: HOW_TO_CITE_URL,
    citationRules: CITATION_RULES,
    fullCatalog: 'https://dataengineerhub.blog/llm-sitemap.json',
    articles,
  };

  fs.writeFileSync(path.join(root, 'public', 'articles.json'), `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
  console.log(`articles.json generated: ${articles.length} articles, ${withTakeaways} with explicit takeaways`);
}

main();
