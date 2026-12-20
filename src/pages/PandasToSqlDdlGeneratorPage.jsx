// src/pages/PandasToSqlDdlGeneratorPage.jsx (Batch T3 · K6)
import { useMemo, useState } from 'react';
import { Table2 } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { generatePandasDdl } from '@/lib/tools/pandasDdl';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'What can I paste?', a: 'df.info() output, df.dtypes output, simple "column: dtype" lines, or a CSV head with a header row. The first three carry real pandas dtypes; CSV types are inferred from the sample rows and labelled as inferred, because a later row can always break them.' },
  { q: 'Why is my object column mapped to VARCHAR/TEXT with a warning?', a: 'pandas object is not a type — it is "anything Python", usually strings but sometimes mixed types, lists or decimals. Mapping it to text is the safe default, but check the actual values: an object column of dates or numbers should be cast in pandas first so the DDL gets a real type.' },
  { q: 'How are nullable dtypes handled?', a: 'Int64, boolean and string (the capitalised, NA-aware dtypes) map to the same warehouse types as their NumPy cousins. Nullability itself is not encoded in the DDL — columns are nullable unless you name one as the primary key.' },
  { q: 'What happens to timezone-aware datetimes?', a: 'datetime64[ns, tz] maps to TIMESTAMP_TZ on Snowflake, TIMESTAMPTZ on Postgres/DuckDB and TIMESTAMP on BigQuery, with a warning to confirm offset behaviour. Naive datetime64[ns] maps to the NTZ/plain timestamp type — mixing the two up is a classic silent-shift bug.' },
  { q: 'Should I use to_sql if_exists="replace"?', a: 'Almost never in production: replace drops and recreates the table with pandas-inferred types, losing your DDL, grants and clustering. Create the table from reviewed DDL, then append with index=False unless the index is a genuine column.' },
  { q: 'Why does Snowflake get NUMBER(38,0) for int64?', a: 'Snowflake has no BIGINT storage type distinct from NUMBER; NUMBER(38,0) is the full int64 range. int32 narrows to NUMBER(10,0). If you know the real range is smaller, tightening precision helps pruning and documents intent.' },
];

const PRESETS = [
  { label: 'df.dtypes → Snowflake', v: { dialect: 'snowflake', table: 'ANALYTICS.STAGING.ORDERS', primaryKey: 'order_id', ifNotExists: true, text: 'order_id            int64\ncustomer_id         Int64\norder_total         float64\nis_paid             boolean\nordered_at          datetime64[ns, Asia/Kolkata]\nstatus              object\ndtype: object' } },
  { label: 'df.info() → Postgres', v: { dialect: 'postgres', table: 'staging.events', primaryKey: '', ifNotExists: false, text: "<class 'pandas.core.frame.DataFrame'>\nRangeIndex: 1000 entries, 0 to 999\nData columns (total 4 columns):\n #   Column      Non-Null Count  Dtype\n---  ------      --------------  -----\n 0   event_id    1000 non-null   int64\n 1   user_id     980 non-null    float64\n 2   event_name  1000 non-null   object\n 3   created_at  1000 non-null   datetime64[ns]\ndtypes: datetime64[ns](1), float64(1), int64(1), object(1)" } },
  { label: 'CSV head → BigQuery', v: { dialect: 'bigquery', table: 'analytics.orders', primaryKey: 'order_id', ifNotExists: true, text: 'order_id,customer_code,order_total,is_paid,order_date\n1001,C-0042,1299.50,true,2026-12-20\n1002,C-0117,499.00,false,2026-12-20' } },
];

export default function PandasToSqlDdlGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('pandas-to-sql-ddl-generator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => generatePandasDdl(v), [v]);

  return (
    <ToolPageShell
      slug="pandas-to-sql-ddl-generator"
      name="pandas DataFrame to SQL DDL Generator"
      seoTitle="pandas DataFrame to SQL DDL — CREATE TABLE from df.dtypes"
      seoDescription="Paste df.info(), df.dtypes or a CSV head and get CREATE TABLE DDL for Snowflake, Postgres, BigQuery, DuckDB or MySQL, with dtype-loss warnings and a to_sql snippet."
      keywords="pandas dataframe to sql create table, df.dtypes to ddl, pandas to snowflake table, to_sql append example"
      icon={Table2}
      intro="Letting to_sql invent your table is how object columns become VARCHAR and timezones quietly shift. Paste df.dtypes (or df.info(), or a CSV head) and get reviewed CREATE TABLE DDL for your warehouse, every lossy mapping called out, plus the append-mode to_sql call to load into it."
      guide={[
        { h: 'dtype is a promise the warehouse cannot keep', p: [
          'pandas types and warehouse types overlap but do not match. object means "Python objects", not text. float64 user IDs appear the moment a NaN shows up in an integer column. datetime64[ns, Asia/Kolkata] carries a timezone that TIMESTAMP_NTZ will silently discard. The mapping table in this tool makes each of those decisions explicitly and warns where information is lost, so the DDL you commit is a decision rather than an accident.',
          'The fix for most warnings belongs in pandas, before the DDL: cast object dates with pd.to_datetime, use the nullable Int64 for IDs with missing values, and decide whether timestamps are instants (timezone-aware) or wall-clock readings (naive). Ten minutes there saves a migration later.',
        ] },
        { h: 'Create first, append second', p: [
          'The production pattern is boring on purpose: reviewed DDL in version control creates the table with the right types, keys and grants; the loader appends with to_sql if_exists="append" and index=False. if_exists="replace" drops all of that and recreates the table from whatever dtypes that day\'s file happened to produce — convenient in a notebook, expensive in a pipeline.',
        ], list: [
          'CSV-head inference is a draft: leading-zero codes and mixed rows break it.',
          'Name a primary key here and it lands in the DDL as NOT NULL + PRIMARY KEY.',
          'Snowflake int64 → NUMBER(38,0); tighten precision if the range is known.',
          'Category dtype becomes text — the category list is not preserved.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">DataFrame shape</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Warehouse dialect" value={v.dialect} onChange={set('dialect')}>
                <option value="snowflake">Snowflake</option>
                <option value="postgres">Postgres</option>
                <option value="bigquery">BigQuery</option>
                <option value="duckdb">DuckDB</option>
                <option value="mysql">MySQL</option>
              </SelectField>
              <Field label="Table name" value={v.table} onChange={set('table')} hint="db.schema.table works" />
              <Field label="Primary key column (optional)" value={v.primaryKey} onChange={set('primaryKey')} />
              <label className="flex items-end gap-2 pb-2 text-sm text-ink">
                <input type="checkbox" checked={!!v.ifNotExists} onChange={(e) => setV((s) => ({ ...s, ifNotExists: e.target.checked }))} />
                IF NOT EXISTS
              </label>
            </div>
            <label className="block">
              <span className="text-sm font-medium text-ink">df.info() / df.dtypes / CSV head</span>
              <textarea className={inputCls} rows={12} value={v.text} onChange={set('text')} spellCheck={false} />
            </label>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">CREATE TABLE</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                <p className="text-sm text-ink-muted">Parsed as {r.format} · {r.columns.length} columns</p>
                {r.warnings?.length > 0 && (
                  <div className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted">
                    <ul className="list-disc space-y-1 pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
                  </div>
                )}
                <CodeBlock code={r.ddl} filename="create_table.sql" />
                <h3 className="font-serif text-lg font-semibold text-ink">Load into it</h3>
                <CodeBlock code={r.toSql} filename="load.py" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/cheatsheets/python-for-data-engineers', label: 'Python for data engineers (cheatsheet)', why: 'dtype hygiene before the load' },
          { href: '/tools/csv-to-sql', label: 'CSV to SQL', why: 'DDL plus inserts straight from a file' },
          { href: '/tools/ddl-dialect-converter', label: 'DDL Dialect Converter', why: 'move this DDL to another warehouse' },
          { href: '/tools/sql-to-pandas-polars-pyspark-converter', label: 'SQL to pandas / Polars / PySpark', why: 'the reverse direction, pattern by pattern' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
