// Design A (Dictionary cream shelves) visual identity — pure data, no imports.
// Imported by React hubs and the SSG generator so both render identical tiles.
export const TOOL_DOMAIN_VISUALS = {
  sql: { glyph: '{ }', accent: '#b45309', tint: '#fde8d7' },
  snowflake: { glyph: '❄', accent: '#0369a1', tint: '#dcecfb' },
  dbt: { glyph: '⬡', accent: '#c2410c', tint: '#ffe3c2' },
  airflow: { glyph: '◷', accent: '#15803d', tint: '#d9efe8' },
  cost: { glyph: '₹', accent: '#a16207', tint: '#fef3c7' },
  quality: { glyph: '✓', accent: '#0f766e', tint: '#d9efe8' },
  schema: { glyph: '▦', accent: '#7c3aed', tint: '#e6def7' },
  formats: { glyph: '⇄', accent: '#be185d', tint: '#ffe9ec' },
  streaming: { glyph: '≋', accent: '#334155', tint: '#e2e8f0' },
  lineage: { glyph: '⌘', accent: '#9a3412', tint: '#ffedd5' },
  'python-apis': { glyph: 'λ', accent: '#1d4ed8', tint: '#dbeafe' },
  'regex-time': { glyph: '.*', accent: '#a21caf', tint: '#fae8ff' },
};
export const PRACTICE_TRACK_VISUALS = {
  'snowpro-core': { glyph: '❄', accent: '#0369a1', tint: '#dcecfb' },
  'snowpro-genai': { glyph: '✦', accent: '#7c3aed', tint: '#e6def7' },
  'databricks-de': { glyph: '◆', accent: '#c2410c', tint: '#ffe3c2' },
  'aws-de-associate': { glyph: '☁', accent: '#b45309', tint: '#fde8d7' },
  'fabric-de': { glyph: '▤', accent: '#1d4ed8', tint: '#dbeafe' },
  'gcp-pde': { glyph: '◉', accent: '#0f766e', tint: '#d9efe8' },
  'dbt-analytics-engineer': { glyph: '⬡', accent: '#c2410c', tint: '#ffe3c2' },
  'airflow-fundamentals': { glyph: '◷', accent: '#0e7490', tint: '#cffafe' },
  'pyspark-de': { glyph: '✺', accent: '#be123c', tint: '#ffe9ec' },
  'kafka-fundamentals': { glyph: '≋', accent: '#334155', tint: '#e2e8f0' },
  'python-de': { glyph: 'λ', accent: '#a16207', tint: '#fef3c7' },
  'sql-de': { glyph: '{ }', accent: '#6d28d9', tint: '#e6def7' },
  'dimensional-modeling': { glyph: '▦', accent: '#be185d', tint: '#ffe9ec' },
  'behavioural-situational': { glyph: '◎', accent: '#be185d', tint: '#ffe9ec' },
  'system-design-decisions': { glyph: '⬢', accent: '#4338ca', tint: '#e0e7ff' },
};
// Featured pair: popularityRank 1+2 in toolsCatalog (guard-checked in verify).
export const FEATURED_TOOL_SLUGS = ['snowflake-cost-calculator', 'sql-playground'];
// Start-here pair (no usage data claimed): flagship cert + broadest cloud cert.
export const FEATURED_PRACTICE_SLUGS = ['snowpro-core', 'aws-de-associate'];
export function hubVisual(kind, id) {
  const table = kind === 'practice' ? PRACTICE_TRACK_VISUALS : TOOL_DOMAIN_VISUALS;
  return table[id] || { glyph: '◆', accent: '#c4532a', tint: '#fde8d7' };
}
