// src/pages/JoinVisualiserPage.jsx
// A5: two sample tables -> computed INNER/LEFT/RIGHT/FULL/ANTI/SEMI rows + SQL.
import { useMemo, useState } from 'react';
import { Split } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import useToolExample from '@/hooks/useToolExample';
import {
  parseCsvTable, computeJoin, buildJoinSql, recommendJoin, JOIN_TYPES,
} from '@/lib/tools/sqlSnowflakeT2';
import {
  Field, Messages, RelatedLinks, SqlOutput, Stat,
  inputCls, monoInputCls, panelCls,
} from '@/components/tools/SqlSnowflakeT2ToolUi';

const LEFT = 'customer_id,name\nC-1,Asha\nC-2,Bala\nC-3,Chitra\n,NoKey';
const RIGHT = 'customer_id,order_id,amount\nC-1,O-1,499\nC-1,O-2,1299\nC-4,O-3,250\n,O-4,99';

const PRESETS = [
  { id: 'customers', label: 'Customers x orders', form: { leftCsv: LEFT, rightCsv: RIGHT, leftKey: 'customer_id', rightKey: 'customer_id', type: 'left', goal: 'enrich', leftTable: 'customers', rightTable: 'orders', dialect: 'snowflake' } },
  {
    id: 'missing', label: 'Who has no orders?',
    form: { leftCsv: LEFT, rightCsv: RIGHT, leftKey: 'customer_id', rightKey: 'customer_id', type: 'anti', goal: 'missing', leftTable: 'customers', rightTable: 'orders', dialect: 'snowflake' },
  },
  {
    id: 'reconcile', label: 'Reconcile two extracts',
    form: {
      leftCsv: 'id,amount\nA,100\nB,200\nC,300',
      rightCsv: 'id,amount\nB,200\nC,301\nD,400',
      leftKey: 'id', rightKey: 'id', type: 'full', goal: 'reconcile',
      leftTable: 'extract_a', rightTable: 'extract_b', dialect: 'bigquery',
    },
  },
];

const FAQ = [
  {
    q: 'LEFT ANTI JOIN vs NOT EXISTS vs NOT IN — which should I write?',
    a: 'NOT EXISTS. It expresses the anti-join directly, is NULL-safe, and every major warehouse optimises it as an anti-join. NOT IN returns nothing at all if the subquery contains one NULL. The LEFT JOIN ... IS NULL form works too, but only when the tested right column cannot be NULL in a real match — use the join key.',
  },
  {
    q: 'Why did my INNER JOIN duplicate rows?',
    a: 'Duplicate keys on the matching side fan out: a left row with two right matches becomes two result rows. That is correct join semantics, but it silently inflates SUMs over left columns. Check key uniqueness on both sides, or use EXISTS (semi-join) when you only need to know a match exists.',
  },
  {
    q: 'What happens to NULL keys?',
    a: 'NULL never equals NULL, so NULL-key rows match nothing in any join type. They survive LEFT/FULL (from the left), RIGHT/FULL (from the right) and ANTI joins, and disappear from INNER and SEMI. The visualiser includes NULL keys in the sample data so you can watch this happen.',
  },
  {
    q: 'Why does filtering a LEFT JOIN in WHERE change the result?',
    a: 'WHERE runs after the join, and NULL-extended rows fail ordinary predicates on right-table columns, so the LEFT JOIN collapses to INNER. Put right-side filters in the ON clause, or explicitly allow NULL in the predicate.',
  },
  {
    q: 'SEMI and ANTI joins in Snowflake/BigQuery syntax?',
    a: 'Neither exposes SEMI/ANTI as join keywords in standard SQL surface syntax; EXISTS and NOT EXISTS are the portable spellings and the optimiser recognises them. The generated SQL uses those forms.',
  },
  {
    q: 'Can I paste my own tables?',
    a: 'Yes — CSV with a header row, up to 200 rows per side, empty cells and the word NULL read as SQL NULL. Everything computes in your browser; nothing is uploaded.',
  },
];

export default function JoinVisualiserPage() {
  const [form, setForm] = useState(PRESETS[0].form);
  const [presetId, setPresetId] = useState('customers');
  useToolExample('join-visualiser', {
    form: (patch) => setForm((s) => ({ ...s, ...patch })),
  });
  const set = (k) => (e) => { setPresetId(''); setForm((s) => ({ ...s, [k]: e.target.value })); };

  const left = useMemo(() => parseCsvTable(form.leftCsv), [form.leftCsv]);
  const right = useMemo(() => parseCsvTable(form.rightCsv), [form.rightCsv]);
  const joined = useMemo(
    () => computeJoin({ left, right, leftKey: form.leftKey, rightKey: form.rightKey, type: form.type }),
    [left, right, form.leftKey, form.rightKey, form.type],
  );
  const sql = useMemo(() => buildJoinSql(form), [form]);
  const rec = recommendJoin({ goal: form.goal });

  return (
    <ToolPageShell
      slug="join-visualiser"
      name="JOIN Visualiser & Type Picker — INNER, LEFT, FULL, ANTI, SEMI"
      seoTitle="JOIN Visualiser 2026 - INNER LEFT FULL ANTI SEMI Join Results with NULL Keys"
      seoDescription="Paste two sample tables and see exact join result rows for every join type, including NULL-key and duplicate-key fan-out behaviour, plus generated SQL."
      keywords="left anti join vs not exists, semi join exists, join visualiser, null key join, join fan out duplicate keys"
      icon={Split}
      intro="Two sample tables in, exact result rows out — for INNER, LEFT, RIGHT, FULL, ANTI, SEMI and CROSS joins, with the NULL-key and duplicate-key behaviour engineers actually get wrong made visible."
      updated="December 2026"
      presets={PRESETS.map((p) => ({
        id: p.id, label: p.label, active: presetId === p.id,
        onSelect: () => { setPresetId(p.id); setForm(p.form); },
      }))}
      guide={[
        {
          h: 'Pick the join from the question, not from habit',
          p: [
            'Most join bugs are question bugs. "Enrich orders with customer attributes, keep every order" is a LEFT JOIN. "Customers who have never ordered" is an anti-join. "Orders from customers who have ever returned an item, each order once" is a semi-join — and writing it as INNER JOIN duplicates orders per return, inflating every aggregate downstream. The type picker above starts from the question and names the join; the visualiser then proves the semantics on rows you can count.',
            'Two behaviours deserve the sample data. First, NULL keys: NULL never equals NULL, so a row with a missing key matches nothing, survives only the joins that preserve its side, and is counted as "no match" by an anti-join. Second, duplicate keys: matches multiply. One customer with two orders is two result rows, which is correct for order-grain analysis and a silent double-count for customer-grain revenue. The fan-out warning fires whenever result rows exceed left rows.',
          ],
        },
        {
          h: 'ANTI and SEMI are EXISTS, spelled honestly',
          p: [
            'Snowflake, BigQuery and PostgreSQL do not offer ANTI/SEMI as join keywords in everyday SQL; EXISTS and NOT EXISTS are the spellings, and optimisers recognise both as semi/anti joins. The generated SQL uses them deliberately, because the alternatives carry traps: NOT IN collapses to zero rows if the subquery yields one NULL, and LEFT JOIN ... IS NULL only works when the tested column is non-nullable in real matches. EXISTS also stops at the first match per row, which is exactly the semi-join contract.',
            'The other classic trap sits in the WHERE clause. Filtering a LEFT JOIN on a right-table column after the join discards the NULL-extended rows you asked to keep, quietly converting it to INNER. Right-side conditions belong in ON. When a result count surprises you, reproduce it here with a handful of rows — including a NULL key and a duplicated key — before touching the production query.',
          ],
          list: [
            'Anti-join (missing matches): NOT EXISTS. Semi-join (has a match, once): EXISTS.',
            'NULL keys match nothing, ever — clean or quarantine them before joining.',
            'Duplicate keys multiply rows; assert key uniqueness before aggregating.',
            'Right-table filters go in ON for LEFT/FULL joins, not WHERE.',
          ],
        },
      ]}
      faq={FAQ}
      relatedReading={[
        { kind: 'Article', title: 'Reading a Snowflake Query Profile: Spilling, Exploding Joins and Pruning Failures', href: '/articles/snowflake-query-profile-spilling-exploding-joins' },
        { kind: 'How-to', title: 'How to Handle NULL Values in Snowflake', href: '/how-to/how-to-handle-null-values-in-snowflake' },
        { kind: 'Cheat sheet', title: 'SQL Window Functions', href: '/cheatsheets/sql-window-functions' },
      ]}
    >
      <div className={panelCls}>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Left table (CSV, header row)" hint="Empty cell or NULL = SQL NULL. Max 200 rows.">
            <textarea rows={6} value={form.leftCsv} onChange={set('leftCsv')} className={monoInputCls} spellCheck={false} />
          </Field>
          <Field label="Right table (CSV, header row)">
            <textarea rows={6} value={form.rightCsv} onChange={set('rightCsv')} className={monoInputCls} spellCheck={false} />
          </Field>
          <Field label="Left key column">
            <input value={form.leftKey} onChange={set('leftKey')} className={monoInputCls} />
          </Field>
          <Field label="Right key column">
            <input value={form.rightKey} onChange={set('rightKey')} className={monoInputCls} />
          </Field>
          <Field label="What are you trying to do?">
            <select value={form.goal} onChange={set('goal')} className={inputCls}>
              <option value="enrich">Enrich left rows, keep them all</option>
              <option value="matched">Only rows present on both sides</option>
              <option value="missing">Left rows with no match</option>
              <option value="exists">Left rows that have a match (once)</option>
              <option value="reconcile">Reconcile — see orphans both ways</option>
              <option value="grid">Every combination (grid)</option>
            </select>
          </Field>
          <Field label="Join type">
            <select value={form.type} onChange={set('type')} className={inputCls}>
              {JOIN_TYPES.map((t) => <option key={t} value={t}>{t.toUpperCase()}</option>)}
            </select>
          </Field>
          <Field label="Left table name (for SQL)">
            <input value={form.leftTable} onChange={set('leftTable')} className={monoInputCls} />
          </Field>
          <Field label="Right table name (for SQL)">
            <input value={form.rightTable} onChange={set('rightTable')} className={monoInputCls} />
          </Field>
        </div>
        <p className="text-sm leading-relaxed text-ink-muted">
          <strong className="text-ink">Picker:</strong> use a {rec.type.toUpperCase()} join. {rec.why}
          {rec.type !== form.type && ' (You are viewing a different type — compare the row counts.)'}
        </p>
      </div>

      <Messages
        errors={[...left.errors, ...right.errors, ...joined.errors, ...sql.errors]}
        warnings={[...(left.warnings || []), ...(right.warnings || []), ...joined.warnings, ...sql.warnings]}
      />

      {!joined.errors.length && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Left rows" value={joined.stats.leftRows} />
            <Stat label="Right rows" value={joined.stats.rightRows} />
            <Stat label="Result rows" value={joined.stats.resultRows} note={joined.stats.fanOut ? 'Fan-out: duplicates multiplied rows' : form.type.toUpperCase()} />
          </div>
          <div className="overflow-auto rounded-2xl border border-paper-500 bg-paper-50 p-4">
            <table className="w-full text-left font-mono text-[13px] text-ink">
              <thead>
                <tr>{joined.columns.map((c) => <th key={c} className="border-b border-paper-500 px-2 py-1">{c}</th>)}</tr>
              </thead>
              <tbody>
                {joined.rows.map((row, i) => (
                  <tr key={i}>
                    {joined.columns.map((c) => (
                      <td key={c} className="border-b border-paper-500/50 px-2 py-1">
                        {row[c] === null ? <span className="italic text-ink-faint">NULL</span> : row[c]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {joined.rows.length === 0 && <p className="py-3 text-sm text-ink-muted">Zero result rows for this join type on this data.</p>}
          </div>
        </>
      )}

      <SqlOutput title={`${form.type.toUpperCase()} join SQL`} sql={sql.sql} />
      {sql.alternative && <SqlOutput title="Equivalent form / notes" sql={sql.alternative} />}

      <RelatedLinks
        links={[
          { to: '/articles/snowflake-query-profile-spilling-exploding-joins', label: 'Reading a Snowflake Query Profile', note: 'Exploding joins in production, operator by operator.' },
          { to: '/tools/sql-anti-pattern-linter', label: 'SQL Anti-Pattern Linter', note: 'Flag OR joins, DISTINCT-masked fan-out and NOT IN traps.' },
          { to: '/cheatsheets/sql-window-functions', label: 'SQL Window Functions cheat sheet', note: 'Dedupe to latest row per key before joining.' },
          { to: '/tools/sql-playground', label: 'SQL Playground', note: 'Run the generated join on bigger sample tables.' },
        ]}
      />
    </ToolPageShell>
  );
}
