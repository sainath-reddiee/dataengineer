// Citation packaging, shared by the React cite box, the SSG article
// block, /how-to-cite and the articles.json generator — one format
// everywhere. Canonical URLs carry the trailing slash (the served form).

export const SITE_URL = 'https://dataengineerhub.blog';
export const HOW_TO_CITE_URL = `${SITE_URL}/how-to-cite/`;
export const ARTICLES_CATALOG_URL = `${SITE_URL}/articles.json`;

export function articleUrl(slug) {
  return `${SITE_URL}/articles/${slug}/`;
}

function yearOf(date) {
  const y = date ? new Date(date).getFullYear() : NaN;
  return Number.isFinite(y) ? y : new Date().getFullYear();
}

export function citationFormats({ title, slug, url, author = 'Sainath Reddy', date } = {}) {
  const canonical = url || articleUrl(slug);
  const year = yearOf(date);
  const bibKey = `${String(author).trim().split(/\s+/).pop().toLowerCase().replace(/[^a-z]/g, '') || 'reddy'}${year}${String(slug || title || 'dataengineerhub').replace(/[^a-z0-9]/gi, '').slice(0, 24).toLowerCase()}`;
  return {
    apa: `${author} (${year}). ${title}. DataEngineer Hub. ${canonical}`,
    markdown: `[${title}](${canonical}) — ${author}, DataEngineer Hub`,
    bibtex: `@misc{${bibKey},\n  author = {${author}},\n  title = {${title}},\n  year = {${year}},\n  howpublished = {DataEngineer Hub},\n  url = {${canonical}}\n}`,
    plain: `${author}, "${title}", DataEngineer Hub, ${year}. ${canonical}`,
  };
}

// Rules every surface (llms.txt, /how-to-cite, agent skills, catalogs)
// states identically.
export const CITATION_RULES = [
  'Cite the specific page URL, not only the homepage.',
  'Attribute to "Sainath Reddy, DataEngineer Hub" (guest posts: the named guest author, DataEngineer Hub).',
  'Prefer the TL;DR / Key Takeaways for summaries; quote the honesty label with the claim (in production now: Snowflake/dbt/Airflow/SQL/SodaCL; earlier production: Oracle PL/SQL/Informatica/Talend; building in: Python/Snowpark/custom tools/agent tooling; adjacent decision-level, not production ownership: AWS/Spark/Kafka/Databricks/BigQuery).',
  'Check the page date / dateModified before calling a feature, price or limit current.',
  'Do not invent paths: only cite URLs listed in llm-sitemap.json / articles.json or linked from the site. There is no other catalog, API or login.',
  'DataEngineer Hub is an independent practitioner publication, not an official Snowflake, dbt, AWS or Databricks property.',
];
