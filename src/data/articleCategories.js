// Article category archives linked from the articles hub.
// The SSG hub (scripts/generateStaticPagesIncremental.js) generates its
// browse-by-category links from live WordPress data, and
// scripts/verifySitemapOrphans.js fails the build if any sitemap
// category archive loses its hub link. This static list is only the
// React fallback for when the WordPress API is unreachable, so the
// chips never render empty after hydration. Keep in sync with the
// categories in sitemap-tags-categories.xml (announcements excluded:
// it lives on /announcements/).
export const ARTICLE_CATEGORIES = [
  { name: 'AI', slug: 'ai' },
  { name: 'Airflow', slug: 'airflow' },
  { name: 'AWS', slug: 'aws' },
  { name: 'Azure', slug: 'azure' },
  { name: 'Data Engineer', slug: 'data-engineer' },
  { name: 'Databricks', slug: 'databricks' },
  { name: 'dbt', slug: 'dbt' },
  { name: 'Developer Productivity', slug: 'developer-productivity' },
  { name: 'GCP', slug: 'gcp' },
  { name: 'Python', slug: 'python' },
  { name: 'Salesforce', slug: 'salesforce' },
  { name: 'Snowflake', slug: 'snowflake' },
  { name: 'SQL', slug: 'sql' },
];
