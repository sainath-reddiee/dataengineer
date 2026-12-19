// src/pages/ErdGeneratorPage.jsx
// G1 (Batch T1): paste CREATE TABLE DDL -> ER diagram (SVG) + Mermaid /
// DBML export. Declared foreign keys are solid lines; relationships
// guessed from column naming are dashed and labelled "inferred" — in
// warehouse DDL most FKs are never declared, and pretending otherwise
// would make the diagram a lie.
import React, { useMemo, useState } from 'react';
import { Network } from 'lucide-react';
import ToolShell, {
  CopyButton, DownloadButton, ErrorBox, WarningList,
  inputCls, panelCls, sectionCls, btnCls,
} from './toolPageShared';
import { parseDDL, relationships, toMermaid, toDBML, MAX_DDL_CHARS } from '../lib/ddlParse';
import useToolExample from '@/hooks/useToolExample';

const PRESETS = {
  'Star schema (Snowflake)': `CREATE TABLE dim_customer (
  customer_id NUMBER(38,0) NOT NULL PRIMARY KEY,
  email VARCHAR(255),
  segment VARCHAR(50),
  signup_date DATE
);
CREATE TABLE dim_product (
  product_id NUMBER(38,0) PRIMARY KEY,
  sku VARCHAR(64) NOT NULL,
  category VARCHAR(100)
);
CREATE TABLE fct_orders (
  order_id NUMBER(38,0) PRIMARY KEY,
  customer_id NUMBER(38,0) NOT NULL REFERENCES dim_customer(customer_id),
  product_id NUMBER(38,0),
  amount NUMBER(12,2),
  ordered_at TIMESTAMP_NTZ
) CLUSTER BY (ordered_at);`,
  'OLTP (PostgreSQL)': `CREATE TABLE users (
  id BIGINT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE posts (
  id BIGINT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  title TEXT,
  body TEXT
);
CREATE TABLE comments (
  id BIGINT PRIMARY KEY,
  post_id BIGINT REFERENCES posts(id),
  user_id BIGINT REFERENCES users(id),
  body TEXT
);`,
  'No FKs declared (typical warehouse)': `CREATE TABLE orders (
  order_id BIGINT,
  customer_id BIGINT,
  total DECIMAL(12,2)
);
CREATE TABLE customers (
  customer_id BIGINT,
  name VARCHAR(200)
);
CREATE TABLE order_items (
  order_id BIGINT,
  product_id BIGINT,
  qty INT
);
CREATE TABLE products (
  product_id BIGINT,
  name VARCHAR(200)
);`,
};

const FAQ = [
  { q: 'Which DDL dialects can I paste?', a: 'Snowflake, PostgreSQL, BigQuery and Databricks/Spark CREATE TABLE statements, including quoted identifiers, schema-qualified names, ARRAY<...> and STRUCT<...> types, inline and table-level PRIMARY KEY / FOREIGN KEY / UNIQUE. Vendor table options (CLUSTER BY, PARTITION BY, USING DELTA) are noted, not modelled. CREATE TABLE AS SELECT has no column list, so paste the explicit DDL instead.' },
  { q: 'What does "inferred" mean on a relationship?', a: 'The relationship was guessed from naming: a column like product_id in one table and a dim_product / products table with that key. Warehouse DDL rarely declares foreign keys (Snowflake, BigQuery and Delta do not enforce them), so inference is often the only signal — but it is a guess. Inferred edges are dashed in the diagram, labelled in Mermaid/DBML exports, and can be switched off.' },
  { q: 'Is my DDL uploaded anywhere?', a: `No. Parsing and drawing run entirely in your browser; nothing is sent to a server. Input is capped at ${MAX_DDL_CHARS.toLocaleString()} characters (~200 KB, 100 tables) so a pasted warehouse dump cannot freeze the tab.` },
  { q: 'How do I use the Mermaid export?', a: 'Paste it into any Mermaid renderer (GitHub/GitLab markdown, Notion, mermaid.live) inside a ```mermaid fence. It uses erDiagram syntax; inferred relationships carry an "inferred:" label so reviewers know they were not declared.' },
  { q: 'How do I use the DBML export?', a: 'Paste it into dbdiagram.io or the DBML CLI to get an editable, shareable diagram with notes and grouping. Primary keys, NOT NULL, UNIQUE and defaults are carried over; inferred refs are preceded by a comment saying so.' },
  { q: 'Why is a table missing from the diagram?', a: 'Check the error/warning panel: common causes are CREATE TABLE AS SELECT (no columns to draw), unbalanced parentheses, or a statement that is not CREATE TABLE (indexes and views are skipped with a warning). Duplicate table names are flagged because exports would shadow each other.' },
];

const RELATED = [
  { to: '/cheatsheets/data-modeling', label: 'Data Modeling Cheat Sheet', blurb: 'Star vs snowflake schema, grain, SCD types — the design decisions behind the diagram.' },
  { to: '/glossary/star-schema', label: 'Glossary: Star Schema', blurb: 'Facts, dimensions and why the fact table sits in the middle.' },
  { to: '/tools/ddl-dialect-converter', label: 'DDL Dialect Converter', blurb: 'Move this schema between Snowflake, Postgres, BigQuery and Databricks — with loss warnings.' },
  { to: '/tools/json-to-sql-ddl', label: 'JSON → SQL DDL Generator', blurb: 'No DDL yet? Infer a CREATE TABLE from sample JSON first, then diagram it.' },
];

function Diagram({ tables, rels }) {
  const BOX_W = 250;
  const HEADER = 30;
  const ROW = 19;
  const MAX_ROWS = 14;
  const cols = Math.max(1, Math.ceil(Math.sqrt(tables.length)));
  const heights = tables.map((t) => HEADER + Math.min(t.columns.length, MAX_ROWS) * ROW + (t.columns.length > MAX_ROWS ? ROW : 8));
  const rowHeights = [];
  tables.forEach((t, i) => {
    const r = Math.floor(i / cols);
    rowHeights[r] = Math.max(rowHeights[r] || 0, heights[i]);
  });
  const pos = tables.map((t, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const y = rowHeights.slice(0, row).reduce((s, h) => s + h + 56, 16);
    return { x: 16 + col * (BOX_W + 90), y, h: heights[i] };
  });
  const width = 16 + cols * (BOX_W + 90);
  const height = rowHeights.reduce((s, h) => s + h + 56, 16);
  const indexByName = new Map(tables.map((t, i) => [t.name.toLowerCase(), i]));
  return (
    <div className="overflow-auto rounded-xl border border-border bg-background">
      <svg width={width} height={height} role="img" aria-label={`Entity relationship diagram with ${tables.length} tables`}>
        {rels.map((r, i) => {
          const a = indexByName.get(r.fromTable.toLowerCase());
          const b = indexByName.get(r.toTable.toLowerCase());
          if (a == null || b == null || a === b) return null;
          const p1 = pos[a]; const p2 = pos[b];
          const x1 = p1.x + BOX_W / 2; const y1 = p1.y + p1.h / 2;
          const x2 = p2.x + BOX_W / 2; const y2 = p2.y + p2.h / 2;
          return (
            <g key={i}>
              <line x1={x1} y1={y1} x2={x2} y2={y2}
                stroke="var(--deh-rust, #B4441F)" strokeWidth={r.inferred ? 1.2 : 2}
                strokeDasharray={r.inferred ? '5 4' : undefined} opacity={0.75} />
              <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 4} textAnchor="middle" fontSize="11"
                fill="currentColor" className="text-muted-foreground">
                {r.inferred ? `inferred: ${r.fromColumn}` : r.fromColumn}
              </text>
            </g>
          );
        })}
        {tables.map((t, i) => {
          const p = pos[i];
          const shown = t.columns.slice(0, MAX_ROWS);
          return (
            <g key={t.name + i}>
              <rect x={p.x} y={p.y} width={BOX_W} height={p.h} rx="8"
                fill="hsl(var(--card))" stroke="hsl(var(--border))" />
              <rect x={p.x} y={p.y} width={BOX_W} height={HEADER} rx="8" fill="hsl(var(--accent))" />
              <text x={p.x + 10} y={p.y + 20} fontSize="13" fontWeight="700" fill="currentColor" className="text-foreground">
                {t.schema ? `${t.schema}.` : ''}{t.name}
              </text>
              {shown.map((c, j) => (
                <text key={c.name} x={p.x + 10} y={p.y + HEADER + 15 + j * ROW} fontSize="11.5"
                  fontFamily="ui-monospace, monospace" fill="currentColor" className="text-foreground">
                  {c.primaryKey ? '🔑 ' : ''}{c.name} : {c.type}{c.nullable ? '' : ' NOT NULL'}
                </text>
              ))}
              {t.columns.length > MAX_ROWS ? (
                <text x={p.x + 10} y={p.y + HEADER + 15 + MAX_ROWS * ROW} fontSize="11.5" fill="currentColor" className="text-muted-foreground">
                  +{t.columns.length - MAX_ROWS} more columns…
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function ErdGeneratorPage() {
  const [input, setInput] = useState(PRESETS['Star schema (Snowflake)']);
  const [includeInferred, setIncludeInferred] = useState(true);
  const [tab, setTab] = useState('mermaid');
  useToolExample('erd-generator', { input: setInput, includeInferred: setIncludeInferred, tab: setTab });
  const { tables, errors, warnings } = useMemo(() => parseDDL(input), [input]);
  const rels = useMemo(() => relationships(tables, includeInferred), [tables, includeInferred]);
  const exportText = tab === 'mermaid' ? toMermaid(tables, includeInferred) : toDBML(tables, includeInferred);
  const inferredCount = rels.filter((r) => r.inferred).length;

  return (
    <ToolShell
      slug="erd-generator"
      title="ERD Generator from DDL"
      metaTitle="ERD Generator from DDL — Paste CREATE TABLE, Get a Diagram + Mermaid/DBML"
      description="Paste CREATE TABLE DDL (Snowflake, Postgres, BigQuery, Databricks) and get an entity-relationship diagram with Mermaid and DBML export. Inferred foreign keys are labelled, never hidden. Free, client-side."
      keywords="ddl to erd, erd generator online, create table to diagram, mermaid erdiagram generator, dbml generator, schema diagram from sql"
      icon={Network}
      badge="Client-side only · DDL never leaves your browser"
      intro={(
        <>
          <p>Paste your <code>CREATE TABLE</code> statements and get an entity-relationship diagram you can export as Mermaid or DBML for docs, PRs and design reviews.</p>
          <p>One honest detail generic generators skip: in warehouse DDL, foreign keys are usually <em>not declared</em> — Snowflake, BigQuery and Delta treat them as informational at best. So relationships guessed from column naming (<code>product_id</code> → <code>dim_product</code>) are drawn dashed and labelled <strong>inferred</strong>, in the diagram and in both exports. Declared keys are solid. You always know which is which.</p>
        </>
      )}
      faq={FAQ}
      related={RELATED}
    >
      <div className="flex flex-wrap gap-2 items-center">
        {Object.keys(PRESETS).map((name) => (
          <button key={name} type="button" className={btnCls} onClick={() => setInput(PRESETS[name])}>{name}</button>
        ))}
        <button type="button" className={btnCls} onClick={() => setInput('')}>Clear</button>
        <label className="inline-flex items-center gap-2 text-sm text-foreground ml-2">
          <input type="checkbox" checked={includeInferred} onChange={(e) => setIncludeInferred(e.target.checked)} />
          Show inferred relationships{inferredCount ? ` (${inferredCount})` : ''}
        </label>
      </div>

      <div className={panelCls}>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">CREATE TABLE DDL</h2>
          <span className="text-xs text-muted-foreground">{tables.length} table(s) · cap {MAX_DDL_CHARS.toLocaleString()} chars</span>
        </div>
        <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={14}
          className={inputCls} spellCheck={false}
          placeholder="CREATE TABLE orders (order_id BIGINT PRIMARY KEY, customer_id BIGINT, ...);" />
      </div>

      <ErrorBox errors={errors} />
      <WarningList warnings={warnings} title="Parse notes" />

      {tables.length ? (
        <>
          <div className={panelCls}>
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-1">Diagram</h2>
            <p className="text-xs text-muted-foreground mb-3">Solid line = declared FOREIGN KEY. Dashed line labelled “inferred” = guessed from column naming, not a constraint.</p>
            <Diagram tables={tables} rels={rels} />
          </div>

          <div className={panelCls}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex gap-2">
                {['mermaid', 'dbml'].map((t) => (
                  <button key={t} type="button" onClick={() => setTab(t)}
                    className={`${btnCls} ${tab === t ? 'border-primary text-primary font-semibold' : ''}`}>
                    {t === 'mermaid' ? 'Mermaid' : 'DBML'}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <CopyButton text={exportText} />
                <DownloadButton filename={tab === 'mermaid' ? 'erd.mmd' : 'erd.dbml'} text={exportText} />
              </div>
            </div>
            <pre className="w-full max-h-96 bg-background border border-border rounded-lg text-foreground px-4 py-3 font-mono text-sm overflow-auto whitespace-pre">{exportText}</pre>
          </div>

          <div className={sectionCls}>
            <h2 className="font-serif text-2xl font-semibold text-foreground mb-3">Reading the diagram like a data engineer</h2>
            <div className="text-sm text-muted-foreground space-y-3 leading-relaxed">
              <p><strong className="text-foreground">Check the grain first.</strong> Every fact table should declare (or at least imply) one row per what — order, order line, day. If the diagram shows a fact joining two dimensions at different grains, the model will double-count before any SQL is written.</p>
              <p><strong className="text-foreground">Treat inferred edges as review questions.</strong> Each dashed line is the tool asking “did you mean this join?” If the answer is yes, write it down in your dbt <code>relationships</code> tests or schema docs — the warehouse will not enforce it for you.</p>
              <p><strong className="text-foreground">Missing keys are information too.</strong> A dimension with no primary key, or a fact whose foreign keys are all nullable, usually means late-arriving dimensions or orphan rows are being absorbed silently. That is sometimes the right call; it should never be an accident.</p>
            </div>
          </div>
        </>
      ) : null}
    </ToolShell>
  );
}
