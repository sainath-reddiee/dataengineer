// src/pages/DbtIncrementalGeneratorPage.jsx
// Generate a dbt incremental model: merge / delete+insert / append,
// unique_key, watermark filter with late-arriving-data lookback,
// is_incremental() guard, optional dedupe-latest. 100% client-side.
import { useMemo, useState } from 'react';
import { Code2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import {
  PANEL, MONO_INPUT, TextField, NumberField, SelectField, CheckField,
  PresetButtons, Messages, OutputPanel, RelatedLinks,
} from '@/components/tools/DbtAirflowToolBits';
import { generateDbtIncremental } from '@/lib/tools/dbtAirflowTools';
import useToolExample from '@/hooks/useToolExample';

const PRESETS = [
  {
    label: 'Orders fact (merge, 3-day lookback)',
    values: { modelName: 'fct_orders', relationKind: 'ref', relationA: 'stg_orders', relationB: '', strategy: 'merge', uniqueKey: 'order_id', watermarkColumn: 'updated_at', lookbackValue: '3', lookbackUnit: 'day', onSchemaChange: 'append_new_columns', partitionBy: '', clusterBy: '', mergeUpdateColumns: '', dedupeLatest: true },
  },
  {
    label: 'Event stream (append)',
    values: { modelName: 'fct_events', relationKind: 'source', relationA: 'raw', relationB: 'events', strategy: 'append', uniqueKey: '', watermarkColumn: 'event_at', lookbackValue: '0', lookbackUnit: 'hour', onSchemaChange: 'append_new_columns', partitionBy: '', clusterBy: '', mergeUpdateColumns: '', dedupeLatest: false },
  },
  {
    label: 'Order lines (delete+insert, composite key)',
    values: { modelName: 'fct_order_lines', relationKind: 'ref', relationA: 'stg_order_lines', relationB: '', strategy: 'delete+insert', uniqueKey: 'order_id, line_no', watermarkColumn: 'updated_at', lookbackValue: '12', lookbackUnit: 'hour', onSchemaChange: 'sync_all_columns', partitionBy: '', clusterBy: '', mergeUpdateColumns: '', dedupeLatest: true },
  },
];

const FAQ = [
  {
    q: 'merge, delete+insert or append: which incremental strategy should I use?',
    a: 'Use merge when rows are updated in place and you have a stable unique_key: dbt generates a MERGE that updates matched rows and inserts new ones. delete+insert deletes target rows whose key appears in the batch, then inserts the batch; it is often cheaper than merge on BigQuery and handles full-row replacement cleanly. append only inserts, never updates: right for immutable event streams, wrong for anything that can be corrected, because re-running a batch duplicates it.',
  },
  {
    q: 'What does the lookback window actually do?',
    a: 'Without a lookback, the filter is watermark >= max(watermark) already in the target, so a row that arrives late with an older updated_at is skipped forever. Subtracting a lookback (for example 3 days) re-processes a slice of already-loaded data on every run; merge or delete+insert makes that re-processing idempotent. Size the lookback to your real late-arrival distribution, not to a round number: too small misses corrections, too large re-merges half the table every run.',
  },
  {
    q: 'Why is the watermark filter wrapped in is_incremental()?',
    a: 'is_incremental() is true only when the target table already exists and the run is not a --full-refresh. On the first run there is no target to read max(watermark) from, so the filter must not apply; the model builds the whole table once and then switches to incremental batches. Forgetting the guard is the classic reason a new incremental model fails on its first run or silently loads nothing.',
  },
  {
    q: 'My merge fails with a duplicate-row error. Why?',
    a: 'MERGE cannot match one target row against two source rows with the same unique_key, so a batch containing the same key twice errors out on Snowflake and BigQuery. The dedupe-latest option in this generator keeps only the newest row per key (row_number over partition by key, order by watermark desc) before the merge. If duplicates mean something else in your source, fix them upstream instead of hiding them here.',
  },
  {
    q: 'What should on_schema_change be set to?',
    a: 'append_new_columns adds new upstream columns to the target and is the safe default for most teams. sync_all_columns also drops removed columns, which can break downstream models without warning. fail stops the run so a human reviews the schema change first: good for regulated marts, noisy for staging. ignore leaves the target schema untouched, which quietly drops new data.',
  },
  {
    q: 'When should I not use an incremental model at all?',
    a: 'When the table is small enough that a full table rebuild takes seconds, when the source restates history beyond any reasonable lookback, or when deletes in the source must propagate (incremental models never delete rows that vanish upstream; that needs a snapshot or a periodic full refresh). Incremental is an optimisation with correctness costs; earn it with table size or run time.',
  },
];

export default function DbtIncrementalGeneratorPage() {
  const [form, setForm] = useState(PRESETS[0].values);
  useToolExample('dbt-incremental-model-generator', { form: (patch) => setForm((prev) => ({ ...prev, ...patch })) });
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const result = useMemo(
    () => generateDbtIncremental({ ...form, lookbackValue: Number(form.lookbackValue) }),
    [form],
  );

  return (
    <ToolPageShell
      slug="dbt-incremental-model-generator"
      name="dbt Incremental Model Generator"
      seoTitle="dbt Incremental Model Generator - merge, delete+insert, append with lookback"
      seoDescription="Free dbt incremental model generator. Pick merge, delete+insert or append, set unique_key, watermark and a late-arriving-data lookback, and get a runnable model with the is_incremental() guard. 100% client-side."
      keywords="dbt incremental model example, dbt incremental merge unique_key, dbt delete+insert, dbt is_incremental, dbt late arriving data lookback, dbt incremental_strategy"
      icon={Code2}
      intro="Generate a production-shaped dbt incremental model instead of copying one from a blog post and hoping the details fit. Choose the strategy, name the unique_key and the watermark column, set a lookback window for late-arriving updates, and copy a model whose first run builds the table and whose later runs only merge what changed."
      guide={[
        {
          h: 'The three decisions that make or break an incremental model',
          p: [
            'Every incremental model stands on three choices. The strategy decides what happens when a row you already loaded shows up again: merge updates it, delete+insert replaces it, append duplicates it. The unique_key defines what "the same row" means, and it must be unique in the source batch, not just in the target, or MERGE will refuse to run. The watermark column decides what counts as new, and it must move every time a row changes: an updated_at that the source only sets on insert makes updates invisible forever.',
            'The generator wires those choices together with the two pieces people most often get wrong by hand: the is_incremental() guard, so the first run and --full-refresh build the full table instead of filtering against a table that does not exist yet, and a lookback window subtracted from the target maximum watermark, so rows that arrive late are re-merged instead of being silently skipped.',
          ],
        },
        {
          h: 'Sizing the lookback from evidence, not vibes',
          p: [
            'A lookback is a bet about how late your source can be. Measure it: compare each row\u2019s updated_at against when it actually landed for a few weeks, and set the window a little beyond the worst realistic delay. Three days is a common starting point for operational sources with weekend batch corrections; event pipelines with mobile clients syncing late may need more. Remember the cost side too: every run re-reads and re-merges the whole window, so a 30-day lookback on a high-volume fact table can cost more than the full refresh you were avoiding.',
            'Two failure modes no lookback fixes: hard deletes in the source (the row simply never appears again, so the target keeps it) and restatements older than the window. If either matters, pair the incremental model with a periodic full refresh, a reconciliation test on row counts, or a dbt snapshot for history.',
          ],
        },
        {
          h: 'Before you ship it',
          p: ['Run the model twice in dev: once to build it, once to prove the second run is incremental and idempotent. Then check the compiled SQL in target/compiled to see the exact MERGE or delete+insert your adapter generates.'],
          list: [
            'Add unique + not_null tests on the unique_key with the dbt Tests Generator.',
            'Confirm the watermark column is indexed or clustered on very large targets; max(watermark) runs on every build.',
            'Decide on_schema_change deliberately instead of inheriting the default.',
            'Document the lookback and the late-arrival assumption in the model description.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className={PANEL}>
        <PresetButtons presets={PRESETS} onPick={setForm} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Model name" value={form.modelName} onChange={set('modelName')} mono hint="File becomes models/<name>.sql" />
          <SelectField
            label="Incremental strategy"
            value={form.strategy}
            onChange={set('strategy')}
            options={[['merge', 'merge - update matched, insert new'], ['delete+insert', 'delete+insert - replace matched rows'], ['append', 'append - insert only (immutable events)']]}
          />
          <SelectField
            label="Upstream relation"
            value={form.relationKind}
            onChange={set('relationKind')}
            options={[['ref', "ref() - another dbt model"], ['source', "source() - declared raw source"], ['raw', 'Raw table name']]}
          />
          {form.relationKind === 'source' ? (
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Source name" value={form.relationA} onChange={set('relationA')} mono />
              <TextField label="Source table" value={form.relationB} onChange={set('relationB')} mono />
            </div>
          ) : (
            <TextField
              label={form.relationKind === 'raw' ? 'Raw table (db.schema.table)' : 'Upstream model'}
              value={form.relationA}
              onChange={set('relationA')}
              mono
            />
          )}
          <TextField label="unique_key (comma-separated for composite)" value={form.uniqueKey} onChange={set('uniqueKey')} mono hint="Required for merge and delete+insert; ignored by append." />
          <TextField label="Watermark column" value={form.watermarkColumn} onChange={set('watermarkColumn')} mono hint="Must change whenever a row changes, e.g. updated_at." />
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="Lookback" value={form.lookbackValue} onChange={set('lookbackValue')} min="0" step="1" />
            <SelectField label="Lookback unit" value={form.lookbackUnit} onChange={set('lookbackUnit')} options={[['minute', 'minutes'], ['hour', 'hours'], ['day', 'days']]} />
          </div>
          <SelectField
            label="on_schema_change"
            value={form.onSchemaChange}
            onChange={set('onSchemaChange')}
            options={[['append_new_columns', 'append_new_columns (safe default)'], ['sync_all_columns', 'sync_all_columns (also drops)'], ['fail', 'fail (human reviews first)'], ['ignore', 'ignore (drop new columns)']]}
          />
          <TextField label="partition_by column (optional, BigQuery)" value={form.partitionBy} onChange={set('partitionBy')} mono />
          <TextField label="cluster_by columns (optional)" value={form.clusterBy} onChange={set('clusterBy')} mono />
          <TextField label="merge_update_columns (optional, merge only)" value={form.mergeUpdateColumns} onChange={set('mergeUpdateColumns')} mono hint="Restrict which columns MERGE updates; empty updates all." />
          <CheckField
            label="Dedupe latest per unique_key"
            hint="Keeps the newest row per key in the batch so MERGE never sees duplicate keys."
            checked={form.dedupeLatest}
            onChange={set('dedupeLatest')}
          />
        </div>
        <Messages errors={result.errors} warnings={result.warnings} />
      </div>

      <OutputPanel title="Incremental model" filename={`models/${form.modelName || 'model'}.sql`} code={result.output} />

      <RelatedLinks
        links={[
          { to: '/articles/dbt-incremental-models-late-arriving-data-snowflake', label: 'dbt Incremental Models & Late-Arriving Data', blurb: 'The practitioner walkthrough behind the lookback pattern this generator emits.' },
          { to: '/how-to/how-to-incremental-load-in-dbt', label: 'How to do an incremental load in dbt', blurb: 'Step-by-step incremental loading, strategy by strategy.' },
          { to: '/cheatsheets/dbt-commands', label: 'dbt Commands Cheat Sheet', blurb: 'dbt build, --full-refresh, selection syntax and the rest of the CLI.' },
          { to: '/tools/dbt-tests-generator', label: 'dbt Tests Generator', blurb: 'Pin the grain of this model with unique and not_null tests.' },
          { to: '/tools/dbt-schema-generator', label: 'dbt Schema.yml Generator', blurb: 'Turn a CREATE TABLE into schema.yml, staging SQL and sources.yml.' },
          { to: '/tools/dbt-snapshot-scd2-generator', label: 'dbt Snapshot (SCD2) Generator', blurb: 'When you need history, not just the latest state: snapshot the dimension.' },
        ]}
      />
    </ToolPageShell>
  );
}
