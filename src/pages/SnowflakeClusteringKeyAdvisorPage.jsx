// src/pages/SnowflakeClusteringKeyAdvisorPage.jsx (Batch T3/T4 · g1-sql-snowflake, staging)
import { useMemo, useState } from 'react';
import { Layers } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CopyButton, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { adviseClustering } from '@/lib/tools/clusteringAdvisor';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  {
    "q": "How big should a table be before clustering?",
    "a": "Snowflake guidance targets multi-TB tables with selective filters. Under ~50 GB clustering almost never pays; between there and ~500 GB, let partitions-scanned data decide. This tool labels its thresholds as heuristics."
  },
  {
    "q": "What does reclustering cost?",
    "a": "Automatic clustering consumes serverless credits proportional to churn and key difficulty. Enter your observed credits/day to see the monthly figure; check ACCOUNT_USAGE.AUTOMATIC_CLUSTERING_HISTORY for the real number."
  },
  {
    "q": "Which column should lead the key?",
    "a": "The one most queries filter on, usually the date. Pruning follows the leading column; a perfect second column cannot rescue queries that never filter on the first."
  },
  {
    "q": "Can I cluster on a timestamp?",
    "a": "Yes, but DATE_TRUNC('day', ts) usually prunes as well for date-range filters and reclusters far more cheaply. The generator applies that truncation automatically."
  },
  {
    "q": "How do I know clustering worked?",
    "a": "Compare SYSTEM$CLUSTERING_INFORMATION depth/overlap and partitions scanned in the query profile before and after, over representative queries \u2014 not one hand-picked example."
  },
  {
    "q": "What if queries filter on many different columns?",
    "a": "Clustering serves one dominant access pattern. For genuinely multi-pattern access, consider search optimization for point lookups or separate clustered copies for the top patterns, priced honestly."
  }
];
const PRESETS = [
  {
    "label": "Large events table",
    "v": {
      "table": "analytics.events",
      "sizeGB": "4200",
      "rowCount": "9000000000",
      "dailyQueries": "300",
      "churnPctPerDay": "1",
      "creditPrice": "3",
      "reclusterCreditsPerDay": "6",
      "columns": "event_date, date, 730, 85\ncountry, string, 180, 40\nuser_id, string, 45000000, 25\nstatus, string, 6, 60"
    }
  },
  {
    "label": "Small dimension",
    "v": {
      "table": "dim_customer",
      "sizeGB": "8",
      "rowCount": "2000000",
      "dailyQueries": "500",
      "churnPctPerDay": "2",
      "creditPrice": "3",
      "reclusterCreditsPerDay": "0",
      "columns": "country, string, 180, 50\nsegment, string, 12, 70"
    }
  },
  {
    "label": "Mid-size fact, high churn",
    "v": {
      "table": "fct_orders",
      "sizeGB": "650",
      "rowCount": "800000000",
      "dailyQueries": "120",
      "churnPctPerDay": "8",
      "creditPrice": "3",
      "reclusterCreditsPerDay": "4",
      "columns": "order_date, date, 1095, 90\nregion, string, 40, 30"
    }
  }
];

export default function SnowflakeClusteringKeyAdvisorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('snowflake-clustering-key-advisor', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const setCheck = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.checked }));
  const r = useMemo(() => adviseClustering(v), [v]);
  return (
    <ToolPageShell
      slug="snowflake-clustering-key-advisor"
      name="Snowflake Clustering Key Advisor"
      seoTitle="Snowflake Clustering Key Advisor \u2014 Should You Cluster?"
      seoDescription="Heuristic clustering-key advice from table size, column cardinality and filter share: candidate key order, when not to cluster, and reclustering cost warnings."
      keywords="snowflake clustering key best practice, cluster by snowflake, micro-partition pruning, reclustering cost"
      icon={Layers}
      intro="Clustering is a recurring bill, not a one-time fix. Enter table size and candidate columns and get a labelled heuristic verdict \u2014 including the honest &quot;do not cluster&quot; for small tables \u2014 plus key order and the DDL if it does pay."
      guide={[
  {
    "h": "When clustering pays \u2014 and when it is a tax",
    "p": [
      "Snowflake micro-partitions already prune on natural ingestion order, which for append-by-date tables is often the order queries want. Clustering earns its reclustering credits when a large table (Snowflake guidance points at multi-TB) is filtered selectively on columns that do not match ingestion order, and the partitions-scanned ratio in the query profile stays high. Below a few hundred GB, full scans are cheap and the advisor says so: the most valuable output here is frequently \"do not cluster\".",
      "This is a heuristic over numbers you supply, not a measurement. Ground truth is SYSTEM$CLUSTERING_INFORMATION (depth, overlap) plus partitions scanned vs total in QUERY_HISTORY. Run those before and after any change, and watch automatic-clustering credits for the first weeks \u2014 a key that fights high churn bills you daily for depth you never use."
    ]
  },
  {
    "h": "Choosing and ordering key columns",
    "p": [
      "Order by filter frequency first: queries that do not filter on the leading column get little pruning, however good the rest of the key is. Prefer low-to-medium cardinality (dates, regions, statuses after a stronger key); near-unique columns like user_id make reclustering chase its tail, and a truncated expression \u2014 DATE_TRUNC on a timestamp, LEFT on a long string \u2014 often prunes nearly as well at a fraction of the maintenance cost.",
      "Keep keys short. Each added column dilutes the pruning of the ones before it and raises reclustering work. One to three columns, led by the date or the dominant equality filter, covers most real tables."
    ],
    "list": [
      "Check partitions scanned before buying clustering.",
      "Suspend recluster on cold tables instead of paying to maintain depth.",
      "Revisit the key when query patterns change \u2014 keys are not forever."
    ]
  }
]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Table &amp; candidates</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Table" value={v.table} onChange={set('table')} />
              <Field label="Table size (GB)" type="number" min="0" value={v.sizeGB} onChange={set('sizeGB')} />
              <Field label="Row count" type="number" min="0" value={v.rowCount} onChange={set('rowCount')} />
              <Field label="Queries / day" type="number" min="0" value={v.dailyQueries} onChange={set('dailyQueries')} />
              <Field label="Churn % / day" type="number" min="0" step="any" value={v.churnPctPerDay} onChange={set('churnPctPerDay')} hint="Rows updated/deleted daily" />
              <Field label="Reclustering credits / day" type="number" min="0" step="any" value={v.reclusterCreditsPerDay} onChange={set('reclusterCreditsPerDay')} hint="From AUTOMATIC_CLUSTERING_HISTORY" />
              <Field label="Credit price (USD, editable)" type="number" min="0" step="any" value={v.creditPrice} onChange={set('creditPrice')} hint="List-price estimate — verify your contract rate" />
            </div>
            <label className="block"><span className="text-sm font-medium text-ink">Candidate columns: name, type, distinct_count, filter_share_%</span>
              <textarea className={inputCls + ' font-mono'} rows={5} value={v.columns} onChange={set('columns')} spellCheck={false} /></label>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Verdict (heuristic)</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (<>
              <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                <div className="font-serif text-2xl font-semibold text-ink">{r.verdict}</div>
                <p className="mt-1 text-sm text-ink-muted">{r.recommendation}</p>
                {r.monthlyReclusterCost > 0 && <p className="mt-1 text-sm text-ink-muted">Reclustering at the supplied rate ≈ <span className="font-mono text-ink">${r.monthlyReclusterCost.toFixed(0)}/month</span> (editable credit price, list-price estimate — verify).</p>}
              </div>
              {r.warnings?.length > 0 && (<div className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted"><p className="font-semibold text-ink">Worth knowing</p><ul className="mt-1 list-disc space-y-1 pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>)}
              <ul className="space-y-2 text-sm text-ink-muted">
                {r.scored.map((c) => <li key={c.name}><span className="font-mono text-ink">{c.expr}</span> · score {c.score} · filtered in {c.filterShare}% of queries{c.notes.length ? ' — ' + c.notes.join('; ') : ''}</li>)}
              </ul>
              {r.ddl && <CodeBlock code={r.ddl} filename="cluster.sql" />}
            </>)}
          </div>
        </div>
        <RelatedLinks links={[
  {
    "href": "/tools/query-pruning-estimator",
    "label": "Query Pruning Estimator",
    "why": "partitions scanned \u2192 verdict"
  },
  {
    "href": "/tools/partitioning-clustering-ddl-generator",
    "label": "Partitioning / Clustering DDL",
    "why": "DDL across warehouses"
  },
  {
    "href": "/tools/snowflake-warehouse-sizing",
    "label": "Warehouse Sizing Estimator",
    "why": "the cheaper lever, often"
  },
  {
    "href": "/tools/snowflake-cost-calculator",
    "label": "Snowflake Cost Calculator",
    "why": "full monthly picture"
  }
]} />
      </div>
    </ToolPageShell>
  );
}
