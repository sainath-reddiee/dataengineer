// src/pages/SurrogateHashKeyGeneratorPage.jsx (Batch T3/T4 · g1-sql-snowflake, staging)
import { useMemo, useState } from 'react';
import { KeyRound } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CopyButton, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { generateSurrogateKey } from '@/lib/tools/surrogateKey';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  {
    "q": "MD5 or SHA-256 for surrogate keys?",
    "a": "MD5 is standard (dbt_utils uses it) and collision risk at warehouse scale is negligible. SHA-256 gives a wider margin at slightly more compute/storage. Consistency across pipelines matters more than the choice."
  },
  {
    "q": "How do I make the key NULL-safe?",
    "a": "COALESCE each part to a sentinel before concatenation, as generated here. Choose a sentinel the source cannot produce, or filter NULL natural keys upstream and fail loudly."
  },
  {
    "q": "Why the separator between columns?",
    "a": "Without it, ('ab','c') and ('a','bc') hash identically. A separator fixes ordinary cases; length-prefixing fixes separator-in-value cases too."
  },
  {
    "q": "Is a hash key the same as dbt_utils.generate_surrogate_key?",
    "a": "Same idea: dbt_utils casts to string, coalesces NULLs to a sentinel, joins with '-' and MD5s, per dialect. The generated dbt variant is included for comparison."
  },
  {
    "q": "Can I use this to mask PII?",
    "a": "No. Unsalted fast hashes of low-entropy values (emails, phone numbers) are trivially reversible by dictionary attack. Use proper tokenisation/masking for PII."
  },
  {
    "q": "What happens if I change the recipe later?",
    "a": "Every key changes, breaking joins to historical facts. Treat the recipe as versioned schema: add a new key column, backfill, then cut over."
  }
];
const PRESETS = [
  {
    "label": "Customer key (Snowflake)",
    "v": {
      "dialect": "snowflake",
      "algorithm": "md5",
      "columns": "source_system, customer_id",
      "separator": "|",
      "sentinel": "<NULL>",
      "alias": "customer_key",
      "lengthPrefix": false,
      "trimLower": true
    }
  },
  {
    "label": "Event key (BigQuery, SHA-256)",
    "v": {
      "dialect": "bigquery",
      "algorithm": "sha256",
      "columns": "user_id, event_name, event_timestamp",
      "separator": "|",
      "sentinel": "<NULL>",
      "alias": "event_key",
      "lengthPrefix": true,
      "trimLower": false
    }
  },
  {
    "label": "Order line (Postgres)",
    "v": {
      "dialect": "postgres",
      "algorithm": "md5",
      "columns": "order_id, line_number",
      "separator": "-",
      "sentinel": "<NULL>",
      "alias": "order_line_key",
      "lengthPrefix": false,
      "trimLower": false
    }
  }
];

export default function SurrogateHashKeyGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('surrogate-hash-key-generator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const setCheck = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.checked }));
  const r = useMemo(() => generateSurrogateKey(v), [v]);
  return (
    <ToolPageShell
      slug="surrogate-hash-key-generator"
      name="Surrogate / Hash Key Generator"
      seoTitle="Surrogate Key Hash SQL Generator \u2014 MD5/SHA2, NULL-Safe"
      seoDescription="Generate NULL-safe MD5/SHA-256 surrogate key expressions for Snowflake, BigQuery, Postgres, DuckDB and Spark, with separator/length-prefix options and the dbt_utils variant."
      keywords="surrogate key hash sql, snowflake md5 surrogate key, dbt_utils generate_surrogate_key, hash key generator"
      icon={KeyRound}
      intro="Deterministic keys from natural-key columns, with the two failure modes handled explicitly: NULLs (sentinel, collision risk stated) and concatenation ambiguity (separator or length-prefixing)."
      guide={[
  {
    "h": "Why hash keys, and what breaks them",
    "p": [
      "A hash of the natural key is deterministic: every pipeline, load and backfill mints the same surrogate key for the same entity without a sequence service or a lookup table. That makes incremental models and cross-system joins dramatically simpler. The fragility is formatting \u2014 the hash is only stable if inputs are normalised identically everywhere. Trailing spaces, case differences and timestamp string formats must be canonicalised the same way in every model that mints the key, or the same customer gets two keys and joins silently miss.",
      "NULL handling is the other classic break: concatenating a NULL yields NULL in most dialects, so keys vanish. COALESCE to a sentinel fixes that, at the price of a theoretical collision if a real value equals the sentinel. Pick a sentinel your source cannot produce and the risk is negligible \u2014 but know that you picked it."
    ]
  },
  {
    "h": "Concatenation ambiguity and algorithm choice",
    "p": [
      "Hashing 'ab'||'c' and 'a'||'bc' gives the same input. A separator between parts prevents most collisions; length-prefixing each part (len:value) prevents all of them, including values containing the separator. For keys built from IDs and codes, a separator is plenty; for free-text parts, length-prefix.",
      "MD5 (128-bit) is the warehouse workhorse \u2014 dbt_utils defaults to it \u2014 and accidental collisions are negligible at any realistic row count. SHA-256 costs a little more compute and storage for a wider margin. Neither is a security control: never hash passwords or mask PII with an unsalted fast hash."
    ],
    "list": [
      "Normalise case/whitespace before hashing, everywhere, forever.",
      "Version your key recipe; changing it re-keys the warehouse.",
      "Test uniqueness of the minted key in dbt, not just plausibility."
    ]
  }
]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Natural key</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Dialect" value={v.dialect} onChange={set('dialect')}><option value="snowflake">Snowflake</option><option value="bigquery">BigQuery</option><option value="postgres">Postgres</option><option value="duckdb">DuckDB</option><option value="spark">Spark / Databricks</option></SelectField>
              <SelectField label="Algorithm" value={v.algorithm} onChange={set('algorithm')}><option value="md5">MD5</option><option value="sha256">SHA-256</option></SelectField>
              <Field label="Separator" value={v.separator} onChange={set('separator')} />
              <Field label="NULL sentinel" value={v.sentinel} onChange={set('sentinel')} />
              <Field label="Alias" value={v.alias} onChange={set('alias')} />
            </div>
            <Field label="Natural-key columns (comma separated)" value={v.columns} onChange={set('columns')} />
            <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={v.lengthPrefix} onChange={setCheck('lengthPrefix')} /> Length-prefix each part (bulletproof boundaries)</label>
            <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={v.trimLower} onChange={setCheck('trimLower')} /> TRIM + LOWER each part before hashing</label>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Key expression</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (<>
              {r.warnings?.length > 0 && (<div className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted"><p className="font-semibold text-ink">Worth knowing</p><ul className="mt-1 list-disc space-y-1 pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>)}
              <CodeBlock code={r.expression} filename="surrogate_key.sql" />
              <h3 className="font-serif text-lg font-semibold text-ink">dbt_utils variant</h3>
              <CodeBlock code={r.dbtSql} />
              <h3 className="font-serif text-lg font-semibold text-ink">Collision check</h3>
              <CodeBlock code={r.testSql} />
            </>)}
          </div>
        </div>
        <RelatedLinks links={[
  {
    "href": "/tools/dbt-snapshot-scd2-generator",
    "label": "dbt Snapshot (SCD2) Generator",
    "why": "keys for dimension history"
  },
  {
    "href": "/tools/scd-type-2-merge-generator",
    "label": "SCD Type 2 MERGE Generator",
    "why": "merge on the minted key"
  },
  {
    "href": "/tools/dedupe-key-analyser",
    "label": "Dedupe Key Analyser",
    "why": "check the natural key is unique first"
  },
  {
    "href": "/tools/data-masking-sql-generator",
    "label": "Data Masking SQL Generator",
    "why": "when the goal is privacy, not keys"
  }
]} />
      </div>
    </ToolPageShell>
  );
}
