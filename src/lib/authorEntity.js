// Single source for the public author line: React About/how-to-cite, SSG
// mirrors, Person schema, llms.txt and JSON catalogs render from this.
// Concise practitioner line only — no employer history, client names or
// certification dump on public surfaces (owner direction, 26 Dec 2026).

export const AUTHOR_ENTITY = {
  name: 'Sainath Reddy',
  role: 'Data engineer · Founder, DataEngineer Hub',
  location: 'India',
  url: 'https://dataengineerhub.blog/about/',
  id: 'https://dataengineerhub.blog/#author',
  email: 'sainath@dataengineerhub.blog',
  sameAs: ['https://www.linkedin.com/in/sainathreddypogaku/'],
  expertise: [
    { area: 'Snowflake, dbt, SQL, Airflow', basis: 'production' },
    { area: 'Python API ingestion, AWS', basis: 'lab-labelled where they appear' },
    { area: 'Spark, Kafka', basis: 'decision-level' },
  ],
};

export function authorEntitySummary() {
  return `${AUTHOR_ENTITY.name} is a data engineer and founder of DataEngineer Hub, writing from production work with Snowflake, dbt, SQL and Airflow.`;
}
