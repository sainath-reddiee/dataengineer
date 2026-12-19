// G3: SCD Type 2 MERGE generator (warehouse SQL).
import { useMemo } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { History } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { generateScd2, SCD2_DIALECTS, SCD2_EXAMPLE } from '@/lib/tools/scd2Merge';
import { Field, SelectField, ErrorBox, WarningList, OutputBlock, RelatedLinks, cardClass, inputClass, labelClass, usePrefill } from './dqSchemaShared';

const FAQ = [
  { q: 'Why two statements instead of one MERGE?', a: 'Because a single MERGE cannot both expire the current row and insert its successor for the same key — the matched row can be updated or deleted, not also spawned. The reliable pattern is expire-then-insert inside one transaction: step 1 closes current rows whose tracked attributes changed, step 2 inserts new versions for changed keys and first versions for new keys, guarded by NOT EXISTS so re-running the batch is a no-op.' },
  { q: 'How are changes detected — column comparison or hash?', a: 'Either. The default compares each tracked column with IS DISTINCT FROM, which is NULL-safe (a change from NULL to a value counts). The hash-diff option stores an MD5 of the tracked attributes on each version and compares one column instead — shorter SQL and faster on wide dimensions, at the cost of a hash column to maintain and a theoretical separator-collision caveat the generator spells out.' },
  { q: 'valid_to NULL or 9999-12-31 for the current row?', a: 'Both conventions work; pick one and be consistent. NULL is cleaner semantically ("not ended yet") and pairs with is_current for point-in-time joins. The high-date sentinel makes range predicates simpler (BETWEEN valid_from AND valid_to without COALESCE) and some BI tools prefer it. The toggle here switches the generated insert; your query patterns should decide.' },
  { q: 'What about hard deletes from the source?', a: 'Not handled by the two generated steps, deliberately: entities that vanish from staging stay current forever. If disappearance genuinely means deletion, add a third step expiring current rows with no staging match — but confirm with the business first, because "missing from today\'s extract" more often means a partial load than a deleted customer.' },
  { q: 'SCD2 in SQL or dbt snapshots?', a: 'dbt snapshots if the dimension is dbt-managed — you get the bookkeeping columns and strategy handling for free. Hand-written SQL like this when the dimension lives outside dbt (a warehouse-native pipeline, an Airflow SQL task, a migration), or when you need control dbt does not expose, such as a custom hash-diff or surrogate-key expression. The dbt Snapshot Generator on this site is the twin tool.' },
  { q: 'What must staging guarantee?', a: 'Exactly one row per natural key, representing the latest known state. Duplicates in staging expire the current row once and then insert multiple "current" versions. Dedupe staging first — the Dedupe Key Analyser generates that keep-latest SQL — and put a unique test on the staging grain so a duplicate fails the run instead of corrupting history.' },
];

export default function ScdType2MergePage() {
  const [form, setForm] = usePrefill({ ...SCD2_EXAMPLE });
  useToolExample('scd-type-2-merge-generator', { form: (patch) => setForm((s) => ({ ...s, ...patch })) });
  const set = (k) => (e) => setForm((s) => ({ ...s, [k]: e.target.value }));
  const setCheck = (k) => (e) => setForm((s) => ({ ...s, [k]: e.target.checked }));
  const result = useMemo(() => generateScd2(form), [form]);

  return (
    <ToolPageShell
      slug="scd-type-2-merge-generator"
      name="SCD Type 2 MERGE Generator — Effective-Dated Dimension SQL"
      seoTitle="SCD Type 2 MERGE SQL Generator — Snowflake, BigQuery, PostgreSQL, Databricks"
      seoDescription="Generate the expire-then-insert SCD Type 2 pattern for your dimension: natural keys, tracked columns, NULL-safe change detection or hash-diff, is_current bookkeeping, per-dialect SQL."
      keywords="scd type 2 merge sql example, slowly changing dimension type 2 snowflake, scd2 expire insert, hash diff scd2"
      icon={History}
      intro="The warehouse-SQL twin of dbt snapshots: describe the dimension and its staging snapshot, get the two-statement expire-then-insert pattern with NULL-safe change detection (or hash-diff), is_current bookkeeping and an idempotent re-run guard."
      guide={[
        {
          h: 'History is a modelling decision, not a join trick',
          p: [
            'SCD Type 2 answers "what was true when?" — the customer\'s segment when the order shipped, the account manager who owned the renewal. The mechanics are simple (expire the old version, insert the new one, flag current), and every production bug comes from the details around them: change detection that misses NULL transitions, staging duplicates spawning parallel current rows, a batch re-run inserting a second copy of history, or a reader querying between expire and insert and watching entities vanish.',
            'The generated script is built around those four failure modes. IS DISTINCT FROM makes NULL-to-value a change. The NOT EXISTS guard makes re-runs no-ops. The warnings insist on one transaction and a deduped staging grain, because no SQL pattern survives violating either.',
          ],
        },
        {
          h: 'Choosing what to track',
          p: [
            'Track attributes that analysis slices by historically — segment, region, status, owner. Do not track volatile measures (last_login_at, current_balance) or every version churns daily and the dimension becomes a log. And keep the natural key sacred: if a column can change value for the same entity, it is a tracked attribute; if it identifies the entity, it is the key. A column that is both is a modelling error the generator rejects.',
            'For wide dimensions, switch on hash-diff: one stored MD5 replaces a forty-column OR predicate, and the expire step compares a single column. The trade-off is a hash to maintain on every insert path — if some other job writes the dimension without computing it, change detection silently breaks.',
          ],
        },
        {
          h: 'Point-in-time joins, briefly',
          p: ['Facts join the version whose validity window contains the fact timestamp: ON fact.customer_id = dim.customer_id AND fact.ordered_at >= dim.valid_from AND (dim.valid_to IS NULL OR fact.ordered_at < dim.valid_to). Current-state reporting adds AND dim.is_current. If your facts carry the surrogate key of the version at load time, you skip the range join entirely — that is what the optional surrogate column is for.'],
        },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <ErrorBox errors={result.errors} />
        <section className={`${cardClass} space-y-4`} aria-label="SCD2 inputs">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <SelectField label="Dialect" value={form.dialect} onChange={set('dialect')} options={Object.entries(SCD2_DIALECTS).map(([value, d]) => ({ value, label: d.label }))} />
            <Field label="Target dimension table" value={form.targetTable} onChange={set('targetTable')} />
            <Field label="Staging snapshot table" value={form.stagingTable} onChange={set('stagingTable')} />
            <Field label="Natural key columns" hint="Comma-separated" value={form.naturalKeys} onChange={set('naturalKeys')} />
            <Field label="Valid-from column" value={form.validFromColumn} onChange={set('validFromColumn')} />
            <Field label="Valid-to column" value={form.validToColumn} onChange={set('validToColumn')} />
            <Field label="Is-current column" value={form.isCurrentColumn} onChange={set('isCurrentColumn')} />
            <Field label="Surrogate key column (optional)" hint="Blank = warehouse identity/autoincrement" value={form.surrogateKeyColumn} onChange={set('surrogateKeyColumn')} />
            <Field label="Hash-diff column" hint="Used when hash-diff is on" value={form.hashColumn} onChange={set('hashColumn')} />
          </div>
          <label className={labelClass}>
            Tracked columns (changes here create a new version)
            <textarea rows={2} value={form.trackedColumns} onChange={set('trackedColumns')} className={`${inputClass} font-mono`} spellCheck={false} />
          </label>
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={Boolean(form.useHashDiff)} onChange={setCheck('useHashDiff')} />
              Hash-diff change detection
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={Boolean(form.highDate)} onChange={setCheck('highDate')} />
              High-date sentinel (9999-12-31) instead of NULL valid_to
            </label>
          </div>
        </section>

        {!result.errors.length && (
          <>
            <WarningList warnings={result.warnings} />
            <OutputBlock title="SCD2 script (run both steps in one transaction)" text={result.combined} filename="scd2-merge.sql" />
          </>
        )}

        <RelatedLinks links={[
          { to: '/articles/snowflake-merge-optimization-techniques', label: 'Snowflake MERGE optimization techniques', why: 'making the expire/insert pattern fast at scale' },
          { to: '/how-to/how-to-scd-type-2-in-snowflake', label: 'How to implement SCD Type 2 in Snowflake', why: 'the walkthrough version of this generator' },
          { to: '/glossary/scd', label: 'SCD (glossary)', why: 'Type 1 vs 2 vs 3, and when each is right' },
          { to: '/tools/dbt-snapshot-scd2-generator', label: 'dbt Snapshot (SCD2) Generator', why: 'the dbt-managed twin of this tool' },
          { to: '/tools/sql-merge-generator', label: 'SQL MERGE / Upsert Generator', why: 'plain upserts when history is not needed' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
