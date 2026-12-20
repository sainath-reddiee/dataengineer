// src/pages/SqlPivotGeneratorPage.jsx (Batch T3/T4 · g1-sql-snowflake, staging)
import { useMemo, useState } from 'react';
import { Table } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CopyButton, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { generatePivot } from '@/lib/tools/sqlPivot';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  {
    "q": "How do I pivot rows to columns in Snowflake?",
    "a": "SELECT ... FROM t PIVOT (SUM(revenue) FOR quarter IN ('Q1','Q2','Q3','Q4')) \u2014 the values become columns. The generator emits this plus an explicit column-alias list so output names are stable."
  },
  {
    "q": "Can PIVOT discover values dynamically?",
    "a": "No \u2014 in Snowflake, BigQuery and Postgres the value list is fixed query text. For dynamic lists, generate the SQL: dbt_utils.pivot with get_column_values does it at compile time, which is why the dbt variant is included."
  },
  {
    "q": "PIVOT or CASE WHEN aggregation \u2014 which should I ship?",
    "a": "CASE aggregation is portable, reviewable and handles expression conditions; native PIVOT is shorter. In dbt models the CASE/macro form usually wins because it survives dialect changes and shows up clearly in diffs."
  },
  {
    "q": "Why are some pivoted cells NULL instead of 0?",
    "a": "No source rows matched that row-key/value combination, so the aggregate is over an empty set. COALESCE to 0 only if \"no rows\" truly means zero for your metric."
  },
  {
    "q": "Does UNPIVOT keep NULL values?",
    "a": "Snowflake UNPIVOT drops NULLs; BigQuery drops them unless you add INCLUDE NULLS. The Postgres UNION ALL form generated here filters NULLs explicitly \u2014 remove the WHERE if you need them kept."
  },
  {
    "q": "How many pivot columns is too many?",
    "a": "Once you pass a few dozen, consumers struggle and schema churn bites. Keep the data long and pivot in the BI layer, or pivot only the top-N categories plus an \"other\" bucket."
  }
];
const PRESETS = [
  {
    "label": "Quarterly revenue (Snowflake)",
    "v": {
      "mode": "pivot",
      "dialect": "snowflake",
      "table": "fct_orders",
      "rowKeys": "region",
      "pivotColumn": "quarter",
      "values": "Q1, Q2, Q3, Q4",
      "valueColumn": "revenue",
      "agg": "SUM",
      "valueColumns": "q1, q2, q3, q4",
      "nameColumn": "quarter",
      "valueName": "revenue"
    }
  },
  {
    "label": "Status counts (Postgres)",
    "v": {
      "mode": "pivot",
      "dialect": "postgres",
      "table": "tickets",
      "rowKeys": "team",
      "pivotColumn": "status",
      "values": "open, pending, closed",
      "valueColumn": "",
      "agg": "COUNT",
      "valueColumns": "open, pending, closed",
      "nameColumn": "status",
      "valueName": "tickets"
    }
  },
  {
    "label": "Unpivot monthly columns",
    "v": {
      "mode": "unpivot",
      "dialect": "bigquery",
      "table": "monthly_revenue",
      "rowKeys": "region, year",
      "pivotColumn": "month",
      "values": "jan, feb, mar",
      "valueColumn": "revenue",
      "agg": "SUM",
      "valueColumns": "jan, feb, mar, apr, may, jun",
      "nameColumn": "month",
      "valueName": "revenue"
    }
  }
];

export default function SqlPivotGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('sql-pivot-generator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const setCheck = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.checked }));
  const r = useMemo(() => generatePivot(v), [v]);
  return (
    <ToolPageShell
      slug="sql-pivot-generator"
      name="SQL Pivot / Unpivot Generator"
      seoTitle="SQL Pivot Generator \u2014 PIVOT, UNPIVOT & CASE Fallback"
      seoDescription="Generate PIVOT and UNPIVOT SQL for Snowflake, BigQuery and Postgres from your row keys, pivot column and values, plus the portable CASE-aggregation fallback and dbt_utils variant."
      keywords="pivot sql generator, unpivot sql, snowflake pivot, bigquery pivot, conditional aggregation"
      icon={Table}
      intro="Rows to columns (or back) without hand-writing forty CASE expressions. Pick a dialect and get native PIVOT/UNPIVOT, the portable conditional-aggregation version that survives a warehouse migration, and the dbt_utils macro form."
      guide={[
  {
    "h": "Pivot is a presentation shape, not a storage shape",
    "p": [
      "Long (tidy) tables are what pipelines should store: one row per observation, new categories arrive as rows, and every BI tool can pivot at render time. Wide tables earn their keep at the last mile \u2014 a finance sheet with a column per quarter, a feature table with a column per event type, a report whose column list is a contract. The cost of pivoting early is that the column list becomes schema: a new status value next quarter is a DDL change and a downstream breakage, not just new data.",
      "That is also why every dialect makes you list pivot values explicitly. There is no dynamic PIVOT in Snowflake or BigQuery; the values are part of the query text. If your value list changes often, generate the SQL (this tool, or dbt_utils.get_column_values at compile time) rather than pretending it is static."
    ],
    "list": [
      "Stable, small value list + human consumer: pivot in SQL.",
      "Volatile value list: keep long, pivot in BI or generate SQL in dbt.",
      "Machine consumer: long almost always wins."
    ]
  },
  {
    "h": "NULLs, zeros and the CASE fallback",
    "p": [
      "A pivoted cell with no matching rows is NULL, not zero. For revenue that distinction matters: NULL means \"no orders\", zero means \"orders summing to zero\", and averaging a column of NULLs silently drops regions. Wrap with COALESCE(...,0) only when zero is the honest value. UNPIVOT has the mirror trap: Snowflake and BigQuery drop NULL cells by default, so unpivoting then re-aggregating can lose rows you expected to keep.",
      "The conditional-aggregation fallback below the native SQL is not a consolation prize. SUM(CASE WHEN ...) is portable, diffs well in code review, and lets you pivot on expressions PIVOT cannot express. Many production dbt models ship exactly that shape."
    ]
  }
]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Shape</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Mode" value={v.mode} onChange={set('mode')}><option value="pivot">Pivot (rows → columns)</option><option value="unpivot">Unpivot (columns → rows)</option></SelectField>
              <SelectField label="Dialect" value={v.dialect} onChange={set('dialect')}><option value="snowflake">Snowflake</option><option value="bigquery">BigQuery</option><option value="postgres">Postgres</option></SelectField>
              <Field label="Source table" value={v.table} onChange={set('table')} />
              <Field label="Row keys (comma separated)" value={v.rowKeys} onChange={set('rowKeys')} hint="Columns that stay as rows" />
              {v.mode === 'pivot' ? (<>
                <Field label="Pivot column" value={v.pivotColumn} onChange={set('pivotColumn')} />
                <Field label="Pivot values" value={v.values} onChange={set('values')} hint="Each becomes a column" />
                <SelectField label="Aggregate" value={v.agg} onChange={set('agg')}>{['SUM','COUNT','AVG','MIN','MAX'].map((a) => <option key={a} value={a}>{a}</option>)}</SelectField>
                <Field label="Value column" value={v.valueColumn} onChange={set('valueColumn')} hint="Not needed for COUNT" />
              </>) : (<>
                <Field label="Value columns" value={v.valueColumns} onChange={set('valueColumns')} hint="Wide columns to melt" />
                <Field label="Name column" value={v.nameColumn} onChange={set('nameColumn')} />
                <Field label="Value column name" value={v.valueName} onChange={set('valueName')} />
              </>)}
            </div>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Generated SQL</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (<>
              {r.warnings?.length > 0 && (<div className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted"><p className="font-semibold text-ink">Worth knowing</p><ul className="mt-1 list-disc space-y-1 pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>)}
              <p className="text-sm text-ink-muted">Output columns: <span className="font-mono text-ink">{r.outputColumns.join(', ')}</span></p>
              <CodeBlock code={r.sql} filename="pivot.sql" />
              {r.caseSql && (<><h3 className="font-serif text-lg font-semibold text-ink">Portable CASE fallback</h3><CodeBlock code={r.caseSql} /></>)}
              <h3 className="font-serif text-lg font-semibold text-ink">dbt variant</h3>
              <CodeBlock code={r.dbtSql} />
            </>)}
          </div>
        </div>
        <RelatedLinks links={[
  {
    "href": "/tools/window-function-builder",
    "label": "Window Function Builder",
    "why": "rank and dedupe before you reshape"
  },
  {
    "href": "/tools/sql-merge-generator",
    "label": "SQL MERGE Generator",
    "why": "upsert the wide table once it exists"
  },
  {
    "href": "/tools/dbt-schema-generator",
    "label": "dbt Schema Generator",
    "why": "document the pivoted model"
  },
  {
    "href": "/tools/sql-formatter",
    "label": "SQL Formatter",
    "why": "tidy the generated SQL"
  }
]} />
      </div>
    </ToolPageShell>
  );
}
