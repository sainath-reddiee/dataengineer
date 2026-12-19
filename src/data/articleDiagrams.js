// Interactive diagram specs for flagship articles. Each spec is a small
// node chain the reader can step through (hover/tap/focus); the static
// figure in the article HTML remains the no-JS fallback.
const DIAGRAMS = {
  'snowflake-streams-offset-how-they-work': {
    title: 'A stream is an offset, not a queue',
    nodes: [
      { id: 'table', label: 'Base table', detail: 'Rows change through normal DML. The stream stores no copy of the data — only a bookmark into the table history.' },
      { id: 'offset', label: 'Stream offset', detail: 'The offset marks what has been consumed. Reading the stream does not move it; only a committing DML transaction that reads the stream advances it.' },
      { id: 'consumer', label: 'One consumer', detail: 'Two consumers racing on one stream split the changes between them. Give each consumer its own stream.' },
      { id: 'stale', label: 'Staleness', detail: 'If the offset falls behind table retention, the stream goes stale and must be recreated. Monitor stale_after with SHOW STREAMS.' },
    ],
  },
  'snowflake-dynamic-tables-vs-dbt-incremental-models': {
    title: 'Who owns the refresh?',
    nodes: [
      { id: 'source', label: 'Source tables', detail: 'Both approaches read the same sources. The choice is about who schedules, retries and observes the refresh.' },
      { id: 'dynamic', label: 'Dynamic Table', detail: 'Snowflake maintains the result against a target lag. Least code, least control over merge logic and tests.' },
      { id: 'dbt', label: 'dbt incremental', detail: 'You own the merge SQL, tests and lineage in the DAG. More moving parts, full control over late-arriving data.' },
      { id: 'choose', label: 'Decision', detail: 'Simple, lag-tolerant transforms favour Dynamic Tables; complex merges, tests and audit needs favour dbt.' },
    ],
  },
  'dbt-snapshots-scd-type-2-snowflake-pitfalls': {
    title: 'SCD Type 2 history, step by step',
    nodes: [
      { id: 'source', label: 'Source row', detail: 'A customer row changes an attribute. The snapshot strategy (timestamp or check columns) decides whether it counts as a new version.' },
      { id: 'close', label: 'Close old version', detail: 'dbt sets dbt_valid_to on the previous row. Hard deletes need invalidate_hard_deletes or history silently keeps dead rows current.' },
      { id: 'open', label: 'Open new version', detail: 'The new row gets dbt_valid_from and a null dbt_valid_to. Duplicate keys in the source corrupt this step first.' },
      { id: 'query', label: 'Point-in-time query', detail: 'Filter valid_from <= t < coalesce(valid_to, infinity). Every downstream join must carry that predicate or history double-counts.' },
    ],
  },
  'data-freshness-sla-alert-design': {
    title: 'A freshness SLA people trust',
    nodes: [
      { id: 'measure', label: 'Measure', detail: 'Freshness is max(event time) or load completion against a stated threshold — pick one definition per table and write it down.' },
      { id: 'threshold', label: 'Threshold', detail: 'Set warn and breach levels from observed pipeline behaviour, not aspiration. A threshold that fires daily teaches people to ignore it.' },
      { id: 'alert', label: 'Alert', detail: 'Alert the owner with the table, lag and last successful run. One alert per incident, not per check interval.' },
      { id: 'own', label: 'Ownership', detail: 'Every SLA needs a named owner who can act. Unowned alerts become background noise within a month.' },
    ],
  },
};

export function getArticleDiagram(slug) {
  return DIAGRAMS[slug] || null;
}

export default DIAGRAMS;
