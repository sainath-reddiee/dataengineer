// src/pages/DdlDialectConverterPage.jsx
// G2 (Batch T1): CREATE TABLE conversion between Snowflake, PostgreSQL,
// BigQuery and Databricks, with per-column loss warnings. Generic
// converters map types and stay silent about VARIANT, clustering,
// identity columns and unenforced keys; this one says it out loud.
import React, { useMemo, useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import ToolShell, {
  CopyButton, DownloadButton, ErrorBox, WarningList,
  inputCls, panelCls, sectionCls, btnCls, selectCls,
} from './toolPageShared';
import { parseDDL, MAX_DDL_CHARS } from '../lib/ddlParse';
import { convertDDL, DIALECTS } from '../lib/ddlConvert';
import useToolExample from '@/hooks/useToolExample';

const PRESETS = {
  'Snowflake → BigQuery': {
    from: 'snowflake', to: 'bigquery',
    ddl: `CREATE TABLE fct_orders (
  order_id NUMBER(38,0) NOT NULL PRIMARY KEY,
  customer_id NUMBER(38,0) REFERENCES dim_customer(customer_id),
  email VARCHAR(255),
  amount NUMBER(12,2),
  payload VARIANT,
  tags ARRAY,
  ordered_at TIMESTAMP_NTZ,
  created_at TIMESTAMP_TZ DEFAULT CURRENT_TIMESTAMP()
) CLUSTER BY (ordered_at);`,
  },
  'Postgres → Snowflake': {
    from: 'postgres', to: 'snowflake',
    ddl: `CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  profile JSONB,
  flags TEXT[],
  external_id UUID,
  created_at TIMESTAMPTZ DEFAULT now()
);`,
  },
  'BigQuery → Databricks': {
    from: 'bigquery', to: 'databricks',
    ddl: `CREATE TABLE events (
  event_id STRING NOT NULL,
  user_id INT64,
  props STRUCT<plan STRING, seats INT64>,
  tags ARRAY<STRING>,
  amount NUMERIC(12,2),
  event_ts TIMESTAMP
) PARTITION BY DATE(event_ts) CLUSTER BY user_id;`,
  },
};

const FAQ = [
  { q: 'Which conversions are lossy?', a: 'The big ones: Snowflake VARIANT/OBJECT/ARRAY are untyped, so targets get JSON/JSONB or a typed ARRAY with a guessed element type; VARCHAR(n) length enforcement disappears in BigQuery and Databricks STRING; TIMESTAMP_NTZ vs timezone-aware types change meaning if you pick the wrong target; UUID, TIME and INTERVAL have no native home in some engines; and PRIMARY KEY / FOREIGN KEY are only enforced in PostgreSQL — everywhere else they are documentation. Every one of these produces a warning naming the column.' },
  { q: 'Does it convert partitioning and clustering?', a: 'No — deliberately. CLUSTER BY (Snowflake), PARTITION BY + CLUSTER BY (BigQuery) and liquid clustering / PARTITIONED BY (Databricks) encode different physical designs and cost models; a mechanical translation would be wrong. Source options are preserved as a comment and flagged so you redesign them for the target.' },
  { q: 'What about identity / autoincrement columns?', a: 'SERIAL and AUTOINCREMENT map to identity clauses where the target supports them (Snowflake, PostgreSQL, Databricks). BigQuery has no identity columns at all, so you get a warning to generate keys upstream instead of silently broken DDL.' },
  { q: 'Can I convert several tables at once?', a: `Yes — paste up to 100 CREATE TABLE statements (${MAX_DDL_CHARS.toLocaleString()} characters). Foreign keys between them are carried over, with the enforcement warning where the target does not enforce them.` },
  { q: 'Is the output production-ready DDL?', a: 'It is a reviewed starting point, not a migration. Types, nullability, defaults and keys are converted and every approximation is listed, but you still own partitioning/clustering design, default-expression equivalents, and testing the DDL against the target engine before it touches a pipeline.' },
  { q: 'Is my schema uploaded?', a: 'No. Parsing and conversion run entirely in your browser; the DDL never leaves your machine.' },
];

const RELATED = [
  { to: '/tools/sql-dialect-translator', label: 'SQL Dialect Translator', blurb: 'Convert queries, not just DDL — functions, date math and quoting across dialects.' },
  { to: '/tools/erd-generator', label: 'ERD Generator from DDL', blurb: 'Diagram the schema before and after migration; inferred FKs labelled.' },
  { to: '/compare/snowflake-vs-bigquery', label: 'Snowflake vs BigQuery', blurb: 'The platform comparison behind most DDL migrations between these two.' },
  { to: '/tools/json-to-sql-ddl', label: 'JSON → SQL DDL Generator', blurb: 'Infer the source CREATE TABLE from sample JSON when no DDL exists yet.' },
];

export default function DdlDialectConverterPage() {
  const [preset, setPreset] = useState('Snowflake → BigQuery');
  const [input, setInput] = useState(PRESETS[preset].ddl);
  const [from, setFrom] = useState(PRESETS[preset].from);
  const [to, setTo] = useState(PRESETS[preset].to);
  useToolExample('ddl-dialect-converter', { input: setInput, from: setFrom, to: setTo });
  const { tables, errors, warnings: parseWarnings } = useMemo(() => parseDDL(input), [input]);
  const converted = useMemo(
    () => (tables.length ? convertDDL(tables, from, to) : { ddl: '', warnings: [] }),
    [tables, from, to],
  );
  const applyPreset = (name) => {
    setPreset(name);
    setInput(PRESETS[name].ddl);
    setFrom(PRESETS[name].from);
    setTo(PRESETS[name].to);
  };

  return (
    <ToolShell
      slug="ddl-dialect-converter"
      title="DDL Dialect Converter"
      metaTitle="DDL Dialect Converter — Snowflake, Postgres, BigQuery, Databricks CREATE TABLE"
      description="Convert CREATE TABLE DDL between Snowflake, PostgreSQL, BigQuery and Databricks with explicit loss warnings: VARIANT, ARRAY/STRUCT, clustering, identity columns and unenforced keys. Free, client-side."
      keywords="convert ddl snowflake to bigquery, postgres to snowflake ddl, bigquery to databricks schema, create table converter, sql dialect ddl migration"
      icon={ArrowRightLeft}
      badge="Client-side only · Every lossy mapping is warned, not hidden"
      intro={(
        <>
          <p>Paste a <code>CREATE TABLE</code> in one warehouse dialect and get the equivalent in another — Snowflake, PostgreSQL, BigQuery or Databricks.</p>
          <p>The conversion is the easy part; the warnings are the product. A <code>VARIANT</code> becoming <code>JSONB</code>, a <code>VARCHAR(255)</code> losing its length check in BigQuery, a primary key that stops being enforced, clustering that must be redesigned rather than translated — each is listed against the exact column, because those are the differences that break migrations quietly.</p>
        </>
      )}
      faq={FAQ}
      related={RELATED}
    >
      <div className="flex flex-wrap gap-3 items-end">
        {Object.keys(PRESETS).map((name) => (
          <button key={name} type="button" className={`${btnCls} ${preset === name ? 'border-primary text-primary font-semibold' : ''}`}
            onClick={() => applyPreset(name)}>{name}</button>
        ))}
        <div>
          <label className="block text-xs text-muted-foreground mb-1" htmlFor="ddl-from">From</label>
          <select id="ddl-from" className={selectCls} value={from} onChange={(e) => setFrom(e.target.value)}>
            {DIALECTS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs text-muted-foreground mb-1" htmlFor="ddl-to">To</label>
          <select id="ddl-to" className={selectCls} value={to} onChange={(e) => setTo(e.target.value)}>
            {DIALECTS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        </div>
        <button type="button" className={btnCls} onClick={() => { setFrom(to); setTo(from); }}>Swap</button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className={panelCls}>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">Source DDL</h2>
            <span className="text-xs text-muted-foreground">{tables.length} table(s)</span>
          </div>
          <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={16}
            className={inputCls} spellCheck={false} placeholder="CREATE TABLE ..." />
        </div>
        <div className={panelCls}>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
              {DIALECTS.find((d) => d.id === to)?.label} DDL
            </h2>
            <div className="flex gap-2">
              <CopyButton text={converted.ddl} />
              <DownloadButton filename={`converted-${to}.sql`} text={converted.ddl} />
            </div>
          </div>
          <pre className="w-full h-[26rem] bg-background border border-border rounded-lg text-foreground px-4 py-3 font-mono text-sm overflow-auto whitespace-pre">
            {converted.ddl || '-- Paste CREATE TABLE DDL on the left.'}
          </pre>
        </div>
      </div>

      <ErrorBox errors={errors} />
      <WarningList warnings={[...parseWarnings, ...converted.warnings]} />

      <div className={sectionCls}>
        <h2 className="font-serif text-2xl font-semibold text-foreground mb-3">The type mappings that bite</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted-foreground border-b border-border">
                <th className="py-2 pr-4">Concept</th><th className="py-2 pr-4">Snowflake</th>
                <th className="py-2 pr-4">PostgreSQL</th><th className="py-2 pr-4">BigQuery</th><th className="py-2">Databricks</th>
              </tr>
            </thead>
            <tbody className="[&_td]:py-2 [&_td]:pr-4 [&_td]:border-b [&_td]:border-border text-foreground font-mono text-xs">
              <tr><td>semi-structured</td><td>VARIANT</td><td>JSONB</td><td>JSON</td><td>STRING (JSON text)</td></tr>
              <tr><td>array</td><td>ARRAY (untyped)</td><td>type[]</td><td>ARRAY&lt;type&gt;</td><td>ARRAY&lt;type&gt;</td></tr>
              <tr><td>struct</td><td>OBJECT (untyped)</td><td>JSONB / composite</td><td>STRUCT&lt;…&gt;</td><td>STRUCT&lt;…&gt;</td></tr>
              <tr><td>string</td><td>VARCHAR(n)</td><td>VARCHAR(n) / TEXT</td><td>STRING (no limit)</td><td>STRING (no limit)</td></tr>
              <tr><td>naive timestamp</td><td>TIMESTAMP_NTZ</td><td>TIMESTAMP</td><td>DATETIME</td><td>TIMESTAMP_NTZ</td></tr>
              <tr><td>instant</td><td>TIMESTAMP_TZ</td><td>TIMESTAMPTZ</td><td>TIMESTAMP</td><td>TIMESTAMP</td></tr>
              <tr><td>keys enforced?</td><td>NOT NULL only</td><td>PK/FK/UNIQUE</td><td>informational</td><td>informational</td></tr>
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground mt-4 leading-relaxed">
          The pattern to internalise: PostgreSQL is the only engine in this list that enforces keys, and Snowflake is the only one whose semi-structured types are fully untyped. Moving in either direction changes what the schema <em>guarantees</em>, not just what it is called — which is why this converter warns instead of just translating.
        </p>
      </div>
    </ToolShell>
  );
}
