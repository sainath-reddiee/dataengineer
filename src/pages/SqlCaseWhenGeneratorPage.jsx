// src/pages/SqlCaseWhenGeneratorPage.jsx (Batch T3/T4 · g1-sql-snowflake, staging)
import { useMemo, useState } from 'react';
import { Split } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CopyButton, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { generateCaseWhen } from '@/lib/tools/caseWhen';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  {
    "q": "Searched vs simple CASE \u2014 which one?",
    "a": "Simple CASE compares one expression for equality (code mappings); searched CASE evaluates full boolean conditions (ranges, multiple columns, IS NULL). If any rule is not plain equality, use searched."
  },
  {
    "q": "Why half-open ranges instead of BETWEEN?",
    "a": "BETWEEN includes both ends, so adjacent bands overlap at the boundary and rule order decides. >= lower AND < upper gives every value exactly one home and chains cleanly."
  },
  {
    "q": "What happens without ELSE?",
    "a": "Unmatched rows return NULL. Fine if NULL is meaningful and tested; risky if it quietly drops categories. An explicit ELSE label plus a count check is the safer default."
  },
  {
    "q": "Can CASE match NULL in simple form?",
    "a": "No \u2014 CASE x WHEN NULL compares x = NULL, which is never true. Use searched CASE with WHEN x IS NULL."
  },
  {
    "q": "How do I test bucketing logic?",
    "a": "Evaluate boundary values: just below, exactly at, and just above every threshold. The generator evaluates numeric test values and emits a runnable VALUES query for the same check in your warehouse."
  },
  {
    "q": "Where should bucketing live \u2014 SQL or BI?",
    "a": "In the model, once, with tests. Bucketing re-implemented in every dashboard drifts; a single CASE in dbt with an accepted_values test keeps definitions identical everywhere."
  }
];
const PRESETS = [
  {
    "label": "Age bands",
    "v": {
      "mode": "searched",
      "subject": "age",
      "rules": "age < 18 => minor\nage >= 18 AND age < 35 => young_adult\nage >= 35 AND age < 65 => adult",
      "elseLabel": "senior",
      "alias": "age_band",
      "testValues": "10, 18, 34, 35, 80"
    }
  },
  {
    "label": "SLA tiers",
    "v": {
      "mode": "searched",
      "subject": "response_hours",
      "rules": "response_hours < 4 => within_sla\nresponse_hours >= 4 AND response_hours < 24 => at_risk",
      "elseLabel": "breached",
      "alias": "sla_tier",
      "testValues": "1, 4, 12, 30"
    }
  },
  {
    "label": "Status mapping (simple)",
    "v": {
      "mode": "simple",
      "subject": "status",
      "rules": "'A' => active\n'P' => pending\n'C' => closed",
      "elseLabel": "unknown",
      "alias": "status_label",
      "testValues": ""
    }
  }
];

export default function SqlCaseWhenGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('sql-case-when-generator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const setCheck = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.checked }));
  const r = useMemo(() => generateCaseWhen(v), [v]);
  return (
    <ToolPageShell
      slug="sql-case-when-generator"
      name="CASE WHEN Generator"
      seoTitle="CASE WHEN Generator \u2014 Bucketing Rules to SQL"
      seoDescription="Turn condition \u2192 label rules into searched or simple CASE SQL with ELSE handling, numeric band overlap/gap checks and test rows you can run."
      keywords="case when generator, sql bucketing, age bands sql, sla tiers case"
      icon={Split}
      intro="Bucketing logic is where off-by-one errors live. Write rules as condition \u2192 label, get clean CASE SQL, a heuristic overlap/gap check on numeric bands, and test rows evaluated before the SQL ever runs."
      guide={[
  {
    "h": "First match wins \u2014 order is logic",
    "p": [
      "CASE evaluates WHENs top to bottom and stops at the first true one. That makes rule order part of the specification: a broad condition placed early swallows every narrower rule below it, silently. When bands are involved, write them as half-open ranges (age >= 18 AND age < 35) so boundaries belong to exactly one band; BETWEEN is inclusive at both ends and is the classic source of double-counted 35-year-olds.",
      "The overlap/gap check here is heuristic text analysis on numeric bands \u2014 it catches the common shapes, it does not evaluate arbitrary predicates. Treat a clean result as \"no obvious band mistake\", then run the generated test rows against real boundary values."
    ]
  },
  {
    "h": "ELSE is a decision, not a default",
    "p": [
      "Without ELSE, unmatched rows return NULL. Sometimes that is exactly right: unknown stays visibly unknown and fails a not_null test downstream. Sometimes it is silent data loss that surfaces months later as a missing category in a dashboard. Decide which, write it down, and consider an ELSE label like 'unclassified' paired with a data-quality check that counts it \u2014 a growing unclassified bucket is an early-warning system for upstream change.",
      "Simple CASE (CASE status WHEN 'A' ...) is tidier for code mappings but cannot express ranges or NULL matching: WHEN NULL never matches, because the comparison is equality. For NULL handling you need searched CASE with IS NULL."
    ]
  }
]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Rules</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Form" value={v.mode} onChange={set('mode')}><option value="searched">Searched (conditions)</option><option value="simple">Simple (one subject)</option></SelectField>
              <Field label="Subject column" value={v.subject} onChange={set('subject')} hint="Used by simple CASE and test rows" />
              <Field label="ELSE label (optional)" value={v.elseLabel} onChange={set('elseLabel')} />
              <Field label="Output alias" value={v.alias} onChange={set('alias')} />
            </div>
            <label className="block"><span className="text-sm font-medium text-ink">Rules, one per line: condition =&gt; label</span>
              <textarea className={inputCls + ' font-mono'} rows={6} value={v.rules} onChange={set('rules')} spellCheck={false} /></label>
            <Field label="Numeric test values" value={v.testValues} onChange={set('testValues')} hint="Boundary values, comma separated" />
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">CASE expression</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (<>
              {r.warnings?.length > 0 && (<div className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted"><p className="font-semibold text-ink">Worth knowing</p><ul className="mt-1 list-disc space-y-1 pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>)}
              <CodeBlock code={r.sql} filename="case_when.sql" />
              {r.testRows.length > 0 && (<ul className="space-y-1 text-sm text-ink-muted">{r.testRows.map((t) => <li key={t.value}><span className="font-mono text-ink">{t.value}</span> → <span className="font-mono text-ink">{t.result ?? '?'}</span> <span className="text-ink-faint">({t.note})</span></li>)}</ul>)}
              {r.testSql && (<><h3 className="font-serif text-lg font-semibold text-ink">Runnable test query</h3><CodeBlock code={r.testSql} /></>)}
            </>)}
          </div>
        </div>
        <RelatedLinks links={[
  {
    "href": "/tools/window-function-builder",
    "label": "Window Function Builder",
    "why": "the other expression people hand-write wrong"
  },
  {
    "href": "/tools/dbt-tests-generator",
    "label": "dbt Tests Generator",
    "why": "accepted_values test for the labels"
  },
  {
    "href": "/tools/sql-formatter",
    "label": "SQL Formatter",
    "why": "format the model it lands in"
  },
  {
    "href": "/tools/data-quality-rule-sql-generator",
    "label": "Data Quality Rule SQL",
    "why": "count the unclassified bucket"
  }
]} />
      </div>
    </ToolPageShell>
  );
}
