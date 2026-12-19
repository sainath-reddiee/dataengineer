// src/pages/DbtSnapshotGeneratorPage.jsx
// Generate a dbt snapshot (SCD Type 2): timestamp vs check strategy,
// hard-delete invalidation, YAML (dbt 1.9+) or legacy SQL block.
import { useMemo, useState } from 'react';
import { Database } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import {
  PANEL, TextField, SelectField, CheckField,
  PresetButtons, Messages, OutputPanel, RelatedLinks,
} from '@/components/tools/DbtAirflowToolBits';
import { generateDbtSnapshot } from '@/lib/tools/dbtAirflowTools';
import useToolExample from '@/hooks/useToolExample';

const PRESETS = [
  {
    label: 'Customers dimension (timestamp)',
    values: { snapshotName: 'customers_snapshot', relationKind: 'source', relationA: 'raw', relationB: 'customers', uniqueKey: 'customer_id', strategy: 'timestamp', updatedAt: 'updated_at', checkCols: '', targetSchema: 'snapshots', targetDatabase: '', invalidateHardDeletes: true, format: 'yaml' },
  },
  {
    label: 'Product catalogue (check columns)',
    values: { snapshotName: 'products_snapshot', relationKind: 'ref', relationA: 'stg_products', relationB: '', uniqueKey: 'product_id', strategy: 'check', updatedAt: '', checkCols: 'price, category, is_active', targetSchema: 'snapshots', targetDatabase: '', invalidateHardDeletes: false, format: 'yaml' },
  },
  {
    label: 'Legacy SQL block (dbt < 1.9)',
    values: { snapshotName: 'accounts_snapshot', relationKind: 'source', relationA: 'crm', relationB: 'accounts', uniqueKey: 'account_id', strategy: 'timestamp', updatedAt: 'modified_at', checkCols: '', targetSchema: 'snapshots', targetDatabase: '', invalidateHardDeletes: true, format: 'sql' },
  },
];

const FAQ = [
  {
    q: 'timestamp or check strategy: which snapshot strategy should I pick?',
    a: 'Use timestamp when the source has a reliable updated_at that moves on every change: dbt closes the previous version at that timestamp, so history is as precise as the source clock. Use check when there is no trustworthy updated_at: dbt compares the named check_cols on each snapshot run and versions the row when they differ, stamping validity with the run time. Check-strategy history is therefore only as granular as your snapshot schedule; run it daily and you cannot see two changes in one day.',
  },
  {
    q: 'What do dbt_valid_from and dbt_valid_to mean?',
    a: 'dbt adds four columns: dbt_scd_id (a hash identifying one version of one key), dbt_updated_at, dbt_valid_from (when this version became true) and dbt_valid_to (when it stopped being true, null for the current version). The current row per key is where dbt_valid_to is null. An as-of query for a date D is dbt_valid_from <= D and (dbt_valid_to is null or dbt_valid_to > D).',
  },
  {
    q: 'What happens to rows deleted from the source?',
    a: 'By default, nothing: the snapshot keeps the last version marked current forever, which quietly corrupts every "current state" query. With invalidate_hard_deletes=true, dbt closes the version (sets dbt_valid_to to the snapshot time) when the key disappears from the source. Turn it on whenever the source hard-deletes; leave it off only when disappearance means something else, like a partial extract.',
  },
  {
    q: 'Should check_cols be "all"?',
    a: 'Almost never. check_cols=all versions a row when any column changes, including load timestamps, sync metadata and other noise, so the snapshot fills with versions nobody can interpret. Name the attributes whose history the business actually asks about: status, plan, price, address. If you cannot name them, that is a modelling conversation to have before snapshotting, not after.',
  },
  {
    q: 'YAML or SQL snapshot definition?',
    a: 'dbt 1.9 introduced YAML snapshot definitions (snapshots: in a .yml file with a relation), which is what this generator emits by default. The legacy {% snapshot %} SQL block still works in 1.9+ and is required on older versions. The generated config is identical either way; pick the format your dbt version and project conventions expect.',
  },
  {
    q: 'How often should a snapshot run?',
    a: 'At least as often as the source changes in ways you need to remember. A timestamp-strategy snapshot can run less frequently and still reconstruct versions from updated_at, but changes that are overwritten between runs are lost forever: if a customer changes plan twice between weekly snapshots, the intermediate version never existed as far as your warehouse knows. Daily is the usual floor for dimensions that matter.',
  },
];

export default function DbtSnapshotGeneratorPage() {
  const [form, setForm] = useState(PRESETS[0].values);
  useToolExample('dbt-snapshot-scd2-generator', { form: (patch) => setForm((prev) => ({ ...prev, ...patch })) });
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const result = useMemo(() => generateDbtSnapshot(form), [form]);

  return (
    <ToolPageShell
      slug="dbt-snapshot-scd2-generator"
      name="dbt Snapshot (SCD2) Generator"
      seoTitle="dbt Snapshot Generator - SCD Type 2 with timestamp/check strategy & hard deletes"
      seoDescription="Free dbt snapshot generator for SCD Type 2 history. Timestamp or check strategy, check_cols, invalidate_hard_deletes, YAML (dbt 1.9+) or legacy SQL block output. 100% client-side."
      keywords="dbt snapshot example, dbt snapshot scd type 2, dbt snapshot timestamp strategy, dbt snapshot check_cols, invalidate_hard_deletes, dbt_valid_from dbt_valid_to"
      icon={Database}
      intro="Keep the history your source system overwrites. Generate a dbt snapshot that tracks every version of a dimension row as SCD Type 2, with the strategy decision, hard-delete handling and validity columns explained instead of left as copy-paste folklore."
      guide={[
        {
          h: 'A snapshot is a promise about history',
          p: [
            'Most operational systems store only the current state: a customer upgrades their plan and yesterday\u2019s plan is gone. A dbt snapshot polls that source on a schedule and stitches the polls into versions, closing the previous row (dbt_valid_to) and opening a new one (dbt_valid_from) whenever a tracked attribute changes. Done well, it answers the questions finance and support actually ask: what plan was this customer on when they churned, what price did this product have last quarter, which address did we ship to in March.',
            'The two strategies differ in what counts as evidence of change. The timestamp strategy trusts an updated_at column, so validity boundaries carry source precision. The check strategy compares named columns between runs, so boundaries carry your schedule\u2019s precision. Choosing wrong is not a syntax error, it is a silent history error, which is why this generator asks the question explicitly and warns about the consequences of each answer.',
          ],
        },
        {
          h: 'The three ways snapshots quietly go wrong',
          p: ['Snapshots rarely fail loudly. They fail by keeping history that looks plausible and is not.'],
          list: [
            'Hard deletes ignored: deleted source rows stay "current" forever unless invalidate_hard_deletes is on.',
            'check_cols=all: every sync timestamp and metadata column creates a new version, burying real changes in noise.',
            'Snapshot runs too rarely: changes overwritten between runs are unrecoverable, whatever the strategy.',
          ],
        },
        {
          h: 'Querying the result',
          p: [
            'Current state is where dbt_valid_to is null; point-in-time state adds dbt_valid_from <= as_of and (dbt_valid_to is null or dbt_valid_to > as_of). Build those two access patterns into downstream models or a semantic layer instead of letting every analyst reinvent them, because the boundary conditions (inclusive from, exclusive to) are exactly where off-by-one history bugs breed. Test the grain too: dbt_scd_id should be unique, and one key should have exactly one current row.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className={PANEL}>
        <PresetButtons presets={PRESETS} onPick={setForm} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Snapshot name" value={form.snapshotName} onChange={set('snapshotName')} mono />
          <SelectField
            label="Output format"
            value={form.format}
            onChange={set('format')}
            options={[['yaml', 'YAML definition (dbt 1.9+)'], ['sql', 'Legacy SQL snapshot block']]}
          />
          <SelectField
            label="Source relation"
            value={form.relationKind}
            onChange={set('relationKind')}
            options={[['source', "source() - declared raw source"], ['ref', "ref() - staging model"], ['raw', 'Raw table name']]}
          />
          {form.relationKind === 'source' ? (
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Source name" value={form.relationA} onChange={set('relationA')} mono />
              <TextField label="Source table" value={form.relationB} onChange={set('relationB')} mono />
            </div>
          ) : (
            <TextField label={form.relationKind === 'raw' ? 'Raw table (db.schema.table)' : 'Upstream model'} value={form.relationA} onChange={set('relationA')} mono />
          )}
          <TextField label="unique_key (business key)" value={form.uniqueKey} onChange={set('uniqueKey')} mono hint="One row per key per version. Comma-separate for composite keys." />
          <SelectField
            label="Strategy"
            value={form.strategy}
            onChange={set('strategy')}
            options={[['timestamp', 'timestamp - trust an updated_at column'], ['check', 'check - compare named columns each run']]}
          />
          {form.strategy === 'timestamp' ? (
            <TextField label="updated_at column" value={form.updatedAt} onChange={set('updatedAt')} mono hint="Must move on every source change." />
          ) : (
            <TextField label="check_cols (or all)" value={form.checkCols} onChange={set('checkCols')} mono hint="Columns whose change creates a new version." />
          )}
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Target schema" value={form.targetSchema} onChange={set('targetSchema')} mono />
            <TextField label="Target database (optional)" value={form.targetDatabase} onChange={set('targetDatabase')} mono />
          </div>
          <CheckField
            label="Invalidate hard deletes"
            hint="Close the current version when a key disappears from the source."
            checked={form.invalidateHardDeletes}
            onChange={set('invalidateHardDeletes')}
          />
        </div>
        <Messages errors={result.errors} warnings={result.warnings} />
      </div>

      <OutputPanel
        title="Snapshot definition"
        filename={form.format === 'yaml' ? `snapshots/${form.snapshotName || 'snapshot'}.yml` : `snapshots/${form.snapshotName || 'snapshot'}.sql`}
        code={result.output}
      />

      <RelatedLinks
        links={[
          { to: '/articles/dbt-snapshots-scd-type-2-snowflake-pitfalls', label: 'dbt Snapshots SCD2 Pitfalls', blurb: 'The failure modes behind the warnings on this page, with Snowflake examples.' },
          { to: '/how-to/how-to-choose-snapshot-strategy-in-dbt', label: 'How to choose a snapshot strategy in dbt', blurb: 'Timestamp vs check, decided from your source\u2019s guarantees.' },
          { to: '/how-to/how-to-handle-hard-deletes-in-dbt-snapshots', label: 'How to handle hard deletes in dbt snapshots', blurb: 'invalidate_hard_deletes and what to do when extracts are partial.' },
          { to: '/glossary/scd', label: 'Glossary: SCD (Slowly Changing Dimension)', blurb: 'Type 1, 2 and 3 dimensions and when each one is the right answer.' },
          { to: '/how-to/how-to-scd-type-2-in-dbt', label: 'How to do SCD Type 2 in dbt', blurb: 'The full SCD2 build, from snapshot to current-state model.' },
          { to: '/tools/dbt-incremental-model-generator', label: 'dbt Incremental Model Generator', blurb: 'Latest-state fact tables to join against your snapshot history.' },
        ]}
      />
    </ToolPageShell>
  );
}
