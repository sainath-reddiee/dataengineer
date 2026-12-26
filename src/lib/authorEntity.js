// Single source for the public author line and expertise labels:
// React About/how-to-cite, SSG mirrors, Person schema, llms.txt and JSON
// catalogs render from this. Labels match About "What I work with" (v82):
// production now / earlier production / building in / adjacent
// decision-level. Adjacent tech is never listed as flat expertise, and
// Azure appears in no tier (owner direction, 26 Dec 2026). No employer
// history, client names or certification dump on public surfaces.

export const AUTHOR_ENTITY = {
  name: 'Sainath Reddy',
  role: 'Data engineer · Founder, DataEngineer Hub',
  location: 'India',
  url: 'https://dataengineerhub.blog/about/',
  id: 'https://dataengineerhub.blog/#author',
  email: 'sainath@dataengineerhub.blog',
  sameAs: ['https://www.linkedin.com/in/sainathreddypogaku/'],
  expertise: [
    {
      area: 'Snowflake (Cortex, Iceberg, SCD-2), dbt, Apache Airflow, SQL, SodaCL data quality',
      basis: 'in production now',
    },
    {
      area: 'Oracle PL/SQL, Informatica, Talend, Autosys, Snowflake Snowpipe/Streams/Tasks',
      basis: 'earlier production',
    },
    {
      area: 'Python, Snowpark, custom data tools, agent tooling for data platforms',
      basis: 'building in',
    },
    {
      area: 'AWS (S3, Glue, Athena), Spark, Kafka, Databricks, BigQuery',
      basis: 'adjacent — decision-level, not production ownership',
    },
  ],
};

// Person knowsAbout has no basis qualifier, so it lists only production
// (now + earlier) and building tech. Adjacent decision-level tech
// (AWS/Spark/Kafka/Databricks/BigQuery) stays out — flat-listing it beside
// production overclaims; Azure is in no tier and never appears.
export const PERSON_KNOWS_ABOUT = [
  'Data Engineering',
  'Snowflake',
  'Snowflake Cortex',
  'dbt',
  'Apache Airflow',
  'SQL',
  'SodaCL',
  'Data Quality',
  'Oracle PL/SQL',
  'Informatica',
  'Talend',
  'Python',
  'Snowpark',
  'Custom data tools',
  'Agent tooling for data platforms',
  'ETL/ELT Pipelines',
  'Data Warehousing',
];

export function authorEntitySummary() {
  return `${AUTHOR_ENTITY.name} is a data engineer and founder of DataEngineer Hub, writing from production work with Snowflake, dbt, SQL, Airflow and SodaCL.`;
}

// The one Person definition for @id #author. Every emitter (React About,
// SSG About, SSG article standalone) renders this object; nested author
// nodes elsewhere are @id references, not second definitions.
export function authorPersonSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': AUTHOR_ENTITY.id,
    name: AUTHOR_ENTITY.name,
    url: AUTHOR_ENTITY.url,
    image: 'https://dataengineerhub.blog/logo.png',
    jobTitle: 'Data Engineer',
    // No worksFor/hasCredential/alumniOf: public author line is a concise
    // practitioner statement, not an employer/certification dump.
    sameAs: AUTHOR_ENTITY.sameAs,
    hasOccupation: {
      '@type': 'Occupation',
      name: 'Data Engineer',
      occupationLocation: { '@type': 'Country', name: AUTHOR_ENTITY.location },
      skills: 'Snowflake, dbt, Apache Airflow, SQL, SodaCL data quality, ETL/ELT pipelines',
    },
    knowsAbout: PERSON_KNOWS_ABOUT,
    description: 'Data engineer and founder of DataEngineer Hub, writing from production work with Snowflake, dbt, SQL, Airflow and SodaCL.',
  };
}
