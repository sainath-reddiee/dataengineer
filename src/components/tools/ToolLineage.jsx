// "Where this tool fits" panel for bespoke tool pages that do not yet use
// a v3 shell. Driven by the lineage graph in toolsCatalog so every such
// tool page links to what usually comes before and after it.
//
// Detail v3 (19 Dec 2026): pages on ToolPageShell / toolPageShared render
// their own Articles-first related order, sibling rail/disclosure and the
// single end newsletter inside the shell — this panel must not render
// after that newsletter or duplicate the sibling links, so shell slugs
// are suppressed here. When a bespoke tool migrates to a shell, add its
// slug to V3_SHELL_SLUGS (or delete this component once all 50 migrate).
import { Link, useLocation } from 'react-router-dom';
import { TOOLS, TOOL_STAGES, getToolLineage } from '@/data/toolsCatalog';

const V3_SHELL_SLUGS = new Set([
  // ToolPageShell (29)
  'kafka-partition-calculator', 'spark-executor-sizing-calculator',
  'regex-tester', 'parquet-storage-estimator', 's3-storage-cost-calculator',
  'cron-schedule-converter', 'sql-dialect-translator', 'jwt-base64-decoder',
  'sql-in-list-builder', 'window-function-builder', 'sql-merge-generator',
  'snowflake-copy-into-generator', 'snowflake-task-generator',
  'query-pruning-estimator', 'dbt-incremental-model-generator',
  'dbt-snapshot-scd2-generator', 'dbt-tests-generator',
  'airflow-dag-generator', 'airflow-data-interval-calculator',
  'pipeline-cost-per-run-calculator', 'redshift-cost-calculator',
  'sodacl-checks-generator', 'data-quality-rule-sql-generator',
  'schema-drift-diff', 'kafka-consumer-lag-calculator',
  'sql-lineage-extractor', 'pii-scanner', 'api-ingestion-code-generator',
  'synthetic-test-data-generator',
  // toolPageShared ToolShell (4)
  'erd-generator', 'ddl-dialect-converter', 'json-flattener',
  'parquet-file-inspector',
  // toolPageShared ToolShell, bespoke group B
  'sql-formatter', 'cron-expression-builder', 'json-to-sql-ddl',
  'csv-to-sql', 'dbt-schema-generator', 'unix-timestamp-converter',
  'sql-playground', 'json-parquet-avro-converter',
  // ToolPageShell, bespoke group A (cost tools)
  'snowflake-cost-calculator', 'snowflake-credit-cost',
  'snowflake-query-cost-estimator', 'snowflake-warehouse-sizing',
  'databricks-cost-calculator', 'dbt-cloud-cost-calculator',
  'bigquery-cost-calculator', 'cloud-data-warehouse-cost-comparison',
  'warehouse-cost-estimator',
]);

function LinkList({ title, items }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-rust-500">
        {title}
      </h3>
      <ul className="mt-3 space-y-3">
        {items.map(({ tool, why }) => (
          <li key={tool.slug}>
            <Link
              to={`/tools/${tool.slug}`}
              className="font-serif text-[17px] font-semibold leading-snug text-ink hover:text-rust-600"
            >
              {tool.title}
            </Link>
            <span className="block text-[13px] text-ink-faint">{why}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ToolLineage() {
  const { pathname } = useLocation();
  const match = pathname.match(/^\/tools\/([^/]+)\/?$/);
  if (!match) return null;
  const slug = match[1];
  if (V3_SHELL_SLUGS.has(slug)) return null;
  const current = TOOLS.find((t) => t.slug === slug && !t.external);
  if (!current) return null;

  const { upstream: up, downstream: down } = getToolLineage(slug);
  if (!up.length && !down.length) return null;

  const stages = (current.stages || [])
    .map((id) => TOOL_STAGES.find((s) => s.id === id)?.label)
    .filter(Boolean);

  return (
    <aside
      aria-label="Where this tool fits in the data pipeline"
      className="mx-auto deh-frame px-4 pb-10 sm:px-6"
    >
      <div className="border-t border-paper-400 pt-8">
        <h2 className="font-serif text-2xl font-semibold text-ink">
          Where this fits in your pipeline
        </h2>
        <p className="mb-6 mt-2 max-w-3xl text-sm leading-relaxed text-ink-muted">
          {stages.length > 0 && <>Stage: {stages.join(', ')}. </>}
          {up.length > 0 && down.length > 0
            ? 'Tools on the left usually come before this one; tools on the right use its output.'
            : up.length > 0
              ? 'These tools usually come before this one.'
              : 'These tools use its output.'}{' '}
          <Link to="/tools" className="font-semibold text-rust-600 hover:underline">
            See the full tool map
          </Link>
          .
        </p>
        <div className="grid gap-8 md:grid-cols-2">
          <LinkList title="Upstream: feeds this tool" items={up} />
          <LinkList title="Downstream: uses its output" items={down} />
        </div>
      </div>
    </aside>
  );
}
