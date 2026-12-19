// src/pages/SyntheticTestDataGeneratorPage.jsx (Batch T1 · K2)
import { useMemo, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { PRESETS, generateTables, toCsv, toSqlInserts } from '@/lib/tools/syntheticData';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Why does the seed matter?', a: 'The same seed and schema always produce the same rows. When a test fails on generated data, anyone can regenerate the exact dataset from the seed in the test name or fixture file instead of chasing a one-off random failure. Change the seed to get a fresh dataset with the same shape.' },
  { q: 'How does foreign-key consistency work?', a: 'Declare a field as fk(customers.customer_id) and every generated value is drawn from the already-generated parent rows, so joins never orphan. Generate parent tables before children — the presets show the pattern with customers and orders. Referencing a table that has not been generated yet is an explicit error, not silent nulls.' },
  { q: 'What schema types are supported?', a: 'seq, int(min,max), decimal(min,max,places), bool(probability), name, email, city, product, string(prefix), choice(a|b|c), uuid, date(start,end), timestamp(start,end) and fk(table.column). One field per line as name:type. Emails use example.com so generated data can never mail a real person.' },
  { q: 'What are the SCD2 and late-arriving presets for?', a: 'They generate the shapes that break pipelines. The SCD2 preset chains dimension versions per customer with effective_from/effective_to and exactly one current row, to test snapshot and merge logic. The late-arriving preset adds ingest_ts after event_ts — a quarter of rows more than a day late — to test watermark and incremental-model behaviour.' },
  { q: 'CSV or SQL output?', a: 'CSV for dbt seeds, fixtures and spreadsheet inspection; SQL INSERTs (ANSI, Postgres/Snowflake quoting, or MySQL) for seeding a database directly, chunked at 100 rows per statement. Both download or copy from the same generated rows, so they never disagree.' },
  { q: 'How many rows can I generate?', a: 'Up to 10,000 per table in the browser, which covers unit and integration fixtures comfortably. For load testing at millions of rows, generate a seed file here and scale it with your warehouse generator functions so the shape stays identical.' },
];

const PRESET_ITEMS = Object.entries(PRESETS).map(([key, p]) => ({ label: p.label, key }));

export default function SyntheticTestDataGeneratorPage() {
  const [presetKey, setPresetKey] = useState('customers-orders');
  const [tables, setTables] = useState(PRESETS['customers-orders'].tables);
  const [seed, setSeed] = useState('42');
  const [format, setFormat] = useState('csv');
  const [dialect, setDialect] = useState('ansi');
  useToolExample('synthetic-test-data-generator', {
    // presetKey must also swap the table schemas, like pickPreset does.
    presetKey: (key) => { if (PRESETS[key]) { setPresetKey(key); setTables(PRESETS[key].tables.map((t) => ({ ...t }))); } },
    seed: setSeed, format: setFormat, dialect: setDialect,
  });

  const pickPreset = (p) => {
    setPresetKey(p.key);
    setTables(PRESETS[p.key].tables.map((t) => ({ ...t })));
  };
  const updateTable = (i, patch) => setTables((ts) => ts.map((t, j) => (j === i ? { ...t, ...patch } : t)));

  const r = useMemo(
    () => generateTables(tables, Number(seed) || 0, { scd2: presetKey === 'scd2', lateArriving: presetKey === 'late-arriving' }),
    [tables, seed, presetKey],
  );
  const output = useMemo(() => r.order.map((name) => {
    const rows = r.tables[name];
    return format === 'csv'
      ? `# ${name} (${rows.length} rows)\n${toCsv(rows)}`
      : toSqlInserts(name, rows, dialect);
  }).join('\n\n'), [r, format, dialect]);

  return (
    <ToolPageShell
      slug="synthetic-test-data-generator"
      name="Synthetic Test Data Generator"
      seoTitle="Synthetic Test Data Generator — FK-Consistent CSV & SQL from a Schema"
      seoDescription="Generate seeded, FK-consistent synthetic data as CSV or SQL inserts. Customers/orders, events, SCD2 history and late-arriving presets. Deterministic by seed."
      keywords="synthetic test data generator, generate fake data csv sql, fk consistent test data, scd2 test data, late arriving data test"
      icon={FileSpreadsheet}
      intro="Test data that respects your foreign keys and reproduces from a seed. Pick a preset — customers/orders, events, SCD2 history, late-arriving rows — or write a one-field-per-line schema, then export CSV for dbt seeds or SQL inserts for a database."
      guide={[
        { h: 'Fixtures should fail like production', p: [
          'Hand-written fixture rows are always clean: three customers, five orders, every join matching, every date in order. Production is none of those things. Generated data with realistic cardinality, skewed choices and FK-consistent references exercises the code paths hand-written rows never reach — the customer with forty orders, the cancelled status nobody filtered, the event that arrives two days after its event time and lands in an already-closed partition.',
          'Determinism is what makes that safe to commit. A seed turns generated data into a fixture: the same rows on every machine and every CI run, regenerable from one number in the test file. When a generated case finds a bug, the seed is the reproduction.',
        ] },
        { h: 'The two presets that earn their keep', p: [
          'SCD2 history is where merge logic quietly corrupts dimensions: overlapping validity windows, two current rows, a version closed before it opened. The preset chains versions per business key with exactly one current row so snapshot tests assert against a known-good shape. Late-arriving data is the incremental-model killer: event time says Tuesday, ingest time says Friday, and a watermark that only looks at event time drops the row forever. Generate both shapes before production generates them for you.',
        ], list: [
          'Declare fk(table.column) instead of random IDs — orphan rows hide join bugs.',
          'Keep the seed in the fixture filename or test name for reproducibility.',
          'Use choice() with realistic status mixes, including the ugly terminal states.',
          'Generated emails use example.com; never generate data that could contact real people.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESET_ITEMS} onPick={pickPreset} />
        <div className={panelCls}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Seed" type="number" step="1" value={seed} onChange={(e) => setSeed(e.target.value)} hint="Same seed, same rows" />
            <SelectField label="Output format" value={format} onChange={(e) => setFormat(e.target.value)}>
              <option value="csv">CSV</option>
              <option value="sql">SQL INSERTs</option>
            </SelectField>
            {format === 'sql' && (
              <SelectField label="SQL dialect" value={dialect} onChange={(e) => setDialect(e.target.value)}>
                <option value="ansi">ANSI / Postgres / Snowflake</option>
                <option value="mysql">MySQL</option>
              </SelectField>
            )}
          </div>
          {tables.map((t, i) => (
            <div key={i} className="space-y-2 rounded-xl border border-paper-500 bg-paper p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Table name" value={t.name} onChange={(e) => updateTable(i, { name: e.target.value })} />
                <Field label="Rows (max 10,000)" type="number" min="0" max="10000" value={t.rows} onChange={(e) => updateTable(i, { rows: e.target.value })} />
              </div>
              <label className="block">
                <span className="text-sm font-medium text-ink">Schema — one field per line, name:type</span>
                <textarea rows={Math.max(4, t.schema.split('\n').length)} className={`${inputCls} font-mono`} value={t.schema}
                  onChange={(e) => updateTable(i, { schema: e.target.value })} spellCheck={false} />
              </label>
            </div>
          ))}
          <p className="text-xs text-ink-faint">
            Types: seq · int(min,max) · decimal(min,max,places) · bool(p) · name · email · city · product ·
            string(prefix) · choice(a|b|c) · uuid · date(start,end) · timestamp(start,end) · fk(table.column)
          </p>
          <PrivacyNote />
        </div>
        <ErrorBox errors={r.errors} />
        {r.order.length > 0 && (
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">
              Generated {r.order.map((n) => `${n}: ${r.tables[n].length} rows`).join(' · ')}
            </h2>
            <CodeBlock code={output} filename={format === 'csv' ? 'synthetic-data.csv' : 'synthetic-data.sql'} />
          </div>
        )}
        <RelatedLinks links={[
          { href: '/tools/csv-to-sql', label: 'CSV to SQL Converter', why: 'turn generated CSV into DDL + inserts' },
          { href: '/how-to/how-to-use-seeds-in-dbt', label: 'Use seeds in dbt', why: 'commit generated fixtures the dbt way' },
          { href: '/tools/api-ingestion-code-generator', label: 'API Ingestion Code Generator', why: 'the pipeline this data tests' },
          { href: '/tools/pii-scanner', label: 'PII Scanner', why: 'prove your test data carries no real identifiers' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
