// src/pages/RecursiveCteGeneratorPage.jsx (Batch T3/T4 · g1-sql-snowflake, staging)
import { useMemo, useState } from 'react';
import { GitBranch } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CopyButton, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { generateRecursiveCte } from '@/lib/tools/recursiveCte';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  {
    "q": "Why does my recursive CTE run forever?",
    "a": "Almost always a cycle in the parent pointers, or no depth cap. Add the path-based cycle guard and a depth limit, then run the cycle-check query to find the offending rows at the source."
  },
  {
    "q": "Snowflake: recursive CTE or CONNECT BY?",
    "a": "Both work. CONNECT BY is shorter and gives LEVEL/SYS_CONNECT_BY_PATH; recursive CTEs are portable across warehouses and easier to extend. Snowflake recursive CTEs do not use the RECURSIVE keyword."
  },
  {
    "q": "How do I get all descendants of one node?",
    "a": "Change the anchor root condition to that node (id = X) instead of parent IS NULL. The step and guards stay identical."
  },
  {
    "q": "What about nodes whose parent is missing?",
    "a": "They never appear \u2014 the anchor only starts at roots and the step only follows existing parents. The orphan-check query finds them; decide whether they become roots or data-quality failures."
  },
  {
    "q": "How deep can recursion go?",
    "a": "Dialect limits vary (Snowflake caps iterations; Postgres relies on your guards). Real org/BOM trees are rarely deeper than 20\u201330; a cap well above that is a safety net, not a constraint."
  },
  {
    "q": "Should I flatten the hierarchy in dbt instead?",
    "a": "For repeated BI queries, yes: a bridge/closure table (ancestor, descendant, depth) makes subtree filters a join. Keep the recursive CTE in the model that builds the bridge, not in every dashboard query."
  }
];
const PRESETS = [
  {
    "label": "Org chart (Snowflake)",
    "v": {
      "dialect": "snowflake",
      "table": "employees",
      "idCol": "employee_id",
      "parentCol": "manager_id",
      "labelCol": "full_name",
      "rootCondition": "manager_id IS NULL",
      "maxDepth": "20",
      "extraCols": "department, title"
    }
  },
  {
    "label": "Category tree (Postgres)",
    "v": {
      "dialect": "postgres",
      "table": "categories",
      "idCol": "id",
      "parentCol": "parent_id",
      "labelCol": "name",
      "rootCondition": "parent_id IS NULL",
      "maxDepth": "10",
      "extraCols": ""
    }
  },
  {
    "label": "Bill of materials (BigQuery)",
    "v": {
      "dialect": "bigquery",
      "table": "bom",
      "idCol": "component_id",
      "parentCol": "parent_component_id",
      "labelCol": "component_name",
      "rootCondition": "parent_component_id IS NULL",
      "maxDepth": "30",
      "extraCols": "quantity"
    }
  }
];

export default function RecursiveCteGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('recursive-cte-generator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const setCheck = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.checked }));
  const r = useMemo(() => generateRecursiveCte(v), [v]);
  return (
    <ToolPageShell
      slug="recursive-cte-generator"
      name="Recursive CTE Generator"
      seoTitle="Recursive CTE Generator \u2014 Hierarchy SQL with Cycle Guard"
      seoDescription="Generate recursive CTE SQL for org charts, BOMs and category trees with depth, path and a cycle guard for Snowflake, Postgres, BigQuery and DuckDB, plus orphan and cycle checks."
      keywords="recursive cte generator, hierarchy sql, org chart sql, connect by snowflake, bill of materials sql"
      icon={GitBranch}
      intro="Parent-child table in, flattened hierarchy out \u2014 with depth, a sortable path, and the cycle guard hand-written recursive CTEs usually forget until production data contains a loop."
      guide={[
  {
    "h": "Anchor, recursive step, and the two guards",
    "p": [
      "Every recursive CTE is an anchor query (the roots) UNION ALL a step that joins the table back to the CTE (children of the previous level). The engine iterates until a level adds no rows. Two guards keep that safe on real data: a depth cap, because hierarchies are shallow until a data bug makes them infinite; and a path check that refuses to revisit a node already on the current branch, because one cyclic parent pointer otherwise hangs the query or blows the recursion limit.",
      "Both guards hide bad data quietly, which is why the generator also emits a cycle-check and an orphan-check query. Run those against the source once: orphans (parent_id pointing nowhere) vanish from the hierarchy entirely, and cycles mean the source system allowed a manager to report to their own report."
    ],
    "list": [
      "Depth 0 at roots; LEVEL in CONNECT BY starts at 1.",
      "Path of IDs sorts a tree into display order; path of labels is for humans.",
      "UNION (distinct) in the step changes semantics and cost \u2014 keep UNION ALL."
    ]
  },
  {
    "h": "Recursive CTE vs CONNECT BY vs flattening in the model",
    "p": [
      "Snowflake supports Oracle-style CONNECT BY with LEVEL and SYS_CONNECT_BY_PATH; it is compact and the generator emits it for comparison. Recursive CTEs win on portability \u2014 the same shape runs in Postgres, BigQuery, DuckDB and Snowflake \u2014 and on flexibility when the step needs aggregation or extra joins.",
      "For BI consumption, consider materialising the flattened hierarchy in dbt (employee \u2192 manager \u2192 skip-level columns, or a bridge table of ancestor/descendant pairs). Recursive queries at dashboard time re-walk the tree on every refresh; a bridge table turns \"all reports under X\" into a plain join."
    ]
  }
]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Hierarchy table</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Dialect" value={v.dialect} onChange={set('dialect')}><option value="snowflake">Snowflake</option><option value="postgres">Postgres</option><option value="bigquery">BigQuery</option><option value="duckdb">DuckDB</option></SelectField>
              <Field label="Table" value={v.table} onChange={set('table')} />
              <Field label="ID column" value={v.idCol} onChange={set('idCol')} />
              <Field label="Parent column" value={v.parentCol} onChange={set('parentCol')} />
              <Field label="Label column" value={v.labelCol} onChange={set('labelCol')} />
              <Field label="Max depth" type="number" min="1" value={v.maxDepth} onChange={set('maxDepth')} />
              <Field label="Root condition" value={v.rootCondition} onChange={set('rootCondition')} />
              <Field label="Extra columns" value={v.extraCols} onChange={set('extraCols')} hint="Carried through each level" />
            </div>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Recursive CTE</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (<>
              {r.warnings?.length > 0 && (<div className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted"><p className="font-semibold text-ink">Worth knowing</p><ul className="mt-1 list-disc space-y-1 pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>)}
              <CodeBlock code={r.sql} filename="hierarchy.sql" />
              {r.connectBy && (<><h3 className="font-serif text-lg font-semibold text-ink">CONNECT BY equivalent</h3><CodeBlock code={r.connectBy} /></>)}
              <h3 className="font-serif text-lg font-semibold text-ink">Data checks</h3>
              <CodeBlock code={r.cycleSql + '\n\n' + r.orphanSql} />
            </>)}
          </div>
        </div>
        <RelatedLinks links={[
  {
    "href": "/tools/erd-generator",
    "label": "ERD Generator",
    "why": "see the self-referencing table shape"
  },
  {
    "href": "/tools/join-visualiser",
    "label": "Join Visualiser",
    "why": "the self-join at the heart of the step"
  },
  {
    "href": "/tools/dbt-incremental-model-generator",
    "label": "dbt Incremental Generator",
    "why": "materialise the flattened tree"
  },
  {
    "href": "/tools/sql-lineage-extractor",
    "label": "SQL Lineage Extractor",
    "why": "trace the hierarchy model"
  }
]} />
      </div>
    </ToolPageShell>
  );
}
