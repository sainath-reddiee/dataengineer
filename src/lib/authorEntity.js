// Single source for the author entity: React About, SSG About, Person
// schema, llms.txt and the JSON catalogs all render from this, so the
// dated/checkable form cannot drift back to generic copy on one surface.
// Facts only: roles/dates as already published on /about (Cognizant start
// tightened to Oct 2021), certifications with the year/month earned —
// no expiry or current-validity claim is made anywhere from this data.

export const AUTHOR_ENTITY = {
  name: 'Sainath Reddy',
  role: 'Data Engineer at Anblicks',
  location: 'India',
  url: 'https://dataengineerhub.blog/about/',
  id: 'https://dataengineerhub.blog/#author',
  email: 'sainath@dataengineerhub.blog',
  sameAs: ['https://www.linkedin.com/in/sainathreddypogaku/'],
  // Production vs lab honesty labels, quoted with the claim when cited.
  expertise: [
    { area: 'Snowflake, dbt, SQL, Airflow', basis: 'production' },
    { area: 'Python API ingestion, AWS', basis: 'lab-labelled where they appear' },
    { area: 'Spark, Kafka', basis: 'decision-level' },
  ],
  timeline: [
    { period: 'Oct 2025 – Present', role: 'Engineer III – Data & AI', company: 'Anblicks' },
    { period: 'Jun 2025 – Oct 2025', role: 'Senior Data Engineer', company: 'Relanto' },
    { period: 'Oct 2021 – Jun 2025', role: 'Data Engineer', company: 'Cognizant (client: The Hartford)' },
  ],
  certifications: [
    { name: 'SnowPro Core', issuer: 'Snowflake', earned: 'Sep 2024' },
    { name: 'SnowPro Specialty: Generative AI', issuer: 'Snowflake', earned: '2026' },
    { name: 'AWS Certified Solutions Architect – Associate', issuer: 'Amazon Web Services', earned: 'Sep 2023' },
    { name: 'AWS Certified Cloud Practitioner', issuer: 'Amazon Web Services', earned: 'Dec 2022' },
  ],
};

export function authorEntitySummary() {
  const roles = AUTHOR_ENTITY.timeline.map((t) => `${t.company} (${t.period})`).join('; ');
  const certs = AUTHOR_ENTITY.certifications.map((c) => `${c.name} (${c.earned})`).join('; ');
  return `${AUTHOR_ENTITY.name}, ${AUTHOR_ENTITY.role}, ${AUTHOR_ENTITY.location}. Employment: ${roles}. Certifications earned: ${certs}.`;
}
