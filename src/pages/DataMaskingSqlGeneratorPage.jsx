// src/pages/DataMaskingSqlGeneratorPage.jsx (Batch T2 · J3)
import { useMemo, useState } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { useSearchParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { CodeBlock, CopyButton, ErrorBox, Field, PrivacyNote, SelectField, inputCls, panelCls } from '@/components/tools/ToolWidgets';
import { MASKING_PRESETS, generateMasking } from '@/lib/tools/dataMasking';
import { prefillUrl, readPrefill } from '@/lib/tools/toolUrlPrefill';

const KEYS = ['table', 'dialect', 'unmaskRoles', 'policySchema'];

export default function DataMaskingSqlGeneratorPage() {
  const [params] = useSearchParams();
  const pre = readPrefill(params.toString(), [...KEYS, 'preset']);
  const startIdx = Math.min(Math.max(parseInt(pre.preset, 10) || 0, 0), MASKING_PRESETS.length - 1);
  const [v, setV] = useState({ ...MASKING_PRESETS[startIdx].v, ...pre });
  useToolExample('data-masking-sql-generator', { v: (patch) => setV((s) => ({ ...s, ...patch })) });
  const [active, setActive] = useState(startIdx);
  const set = (k) => (e) => { setV((s) => ({ ...s, [k]: e.target.value })); setActive(-1); };
  const r = useMemo(() => generateMasking(v), [v]);

  return (
    <ToolPageShell
      slug="data-masking-sql-generator"
      name="Data Masking SQL Generator"
      seoTitle="Data Masking SQL Generator — Snowflake Masking Policy DDL + Expressions"
      seoDescription="Pick columns and a masking strategy per column (hash, partial, redact, date-truncate, bucket) and get masking SQL plus Snowflake CREATE MASKING POLICY DDL with role-conditional unmasking."
      keywords="snowflake masking policy example, data masking sql generator, dynamic data masking, hash email sql, partial masking"
      icon={ShieldCheck}
      intro="Masking done by hand in a view drifts; masking done by policy follows the column. List the sensitive columns and a strategy for each, and get the projection SQL plus — for Snowflake — the masking policy DDL and column wiring with role-conditional unmasking."
      minutes={2}
      presets={MASKING_PRESETS.map((p, i) => ({
        id: String(i), label: p.label, active: active === i,
        onSelect: () => { setV(p.v); setActive(i); },
      }))}
      guide={[
        { h: 'Expressions vs policies: pick the layer that survives', p: [
          'A masked SELECT or view protects exactly the queries that go through it. The first analyst who queries the base table — or clones it, or reads it through a new BI connection — sees raw values. Snowflake masking policies attach to the column itself and evaluate at query time based on the querying role, so every path to the table inherits the mask. That is why this generator emits both: expressions for extracts, views and other dialects, and full CREATE MASKING POLICY plus ALTER TABLE … SET MASKING POLICY wiring for Snowflake.',
          'The policy body uses IS_ROLE_IN_SESSION rather than CURRENT_ROLE, because it checks secondary roles too — a user who activates the unmask role as a secondary role should see raw values, and CURRENT_ROLE would miss it and mask them anyway, producing a confusing support ticket. Grant the unmask role sparingly, to named humans or a break-glass process, and audit its use; a masking policy whose unmask role everyone holds is decoration.',
        ] },
        { h: 'Choosing a strategy per column', p: [
          'Hash when downstream still needs joins or dedup on the value without seeing it — and understand that an unsalted SHA-256 of a phone number or Aadhaar is a lookup table waiting to happen, because the input space is small enough to enumerate. Salt with a secret held outside the warehouse, or tokenise properly. Partial masking (a***@domain, last four digits) suits support workflows that verify identity without full exposure, but leaks structure that can re-identify people in small groups.',
        ], list: [
          'Email/phone → partial, when humans verify; hash, when systems join.',
          'Government IDs → hash with salt, or redact; never partial beyond last 4.',
          'Dates of birth → truncate to year; exact DOB plus postcode identifies.',
          'Income/salary → numeric bucket; exact values are rarely needed in aggregate.',
          'Free-text names/addresses → redact; partial names still identify.',
        ] },
        { h: 'What masking does not do', p: [
          'Masking is presentation-layer protection. The stored data is untouched: clones, Time Travel, fail-safe, underlying files and anyone with raw table access still hold real values. Pair policies with RBAC (few roles can read the base table at all), row-access policies for tenant isolation, and query audit logging. For data leaving the warehouse — extracts, vendor shares, ML training sets — mask or tokenise before export, because no policy travels with a CSV.',
        ] },
      ]}
      formula={{
        title: 'The Snowflake policy shape',
        code: 'CREATE MASKING POLICY governance.mask_email AS (val STRING) RETURNS STRING ->\n  CASE WHEN IS_ROLE_IN_SESSION(\'PII_UNMASK\') THEN val\n       ELSE LEFT(val, 1) || \'***@\' || SPLIT_PART(val, \'@\', 2)\n  END;\nALTER TABLE analytics.customers\n  ALTER COLUMN email SET MASKING POLICY governance.mask_email;',
        note: 'Policy argument and return types must match the column type exactly.',
      }}
      assumptions={[
        { label: 'Unmask role', defaultValue: 'PII_UNMASK', changeWhen: 'Your governance model names roles differently — the generator uses what you type.' },
        { label: 'Salt', defaultValue: 'Empty (warning shown)', changeWhen: 'Always, for hashed identifiers: inject from a secret store, never commit it.' },
        { label: 'Policy schema', defaultValue: 'governance', changeWhen: 'Policies live with your other governance objects; one schema, owned by a governance role.' },
      ]}
      examples={[
        { tag: 'Policy', title: 'Customer PII in Snowflake', body: 'Email partial, phone last-4, Aadhaar hashed, DOB to year, income bucketed; PII_UNMASK sees raw.', result: '5 policies + ALTER wiring', resultNote: 'Unsalted-hash warning until a salt is set.' },
        { tag: 'Extract', title: 'Shareable orders extract', body: 'Email hashed for joinability, name and address redacted, no unmask role.', result: 'Masked projection SQL', resultNote: 'Safe to export; nothing reversible by eye.' },
        { tag: 'View', title: 'Postgres masked view', body: 'No native policy layer: expressions in a view, revoke base-table SELECT.', result: 'encode(sha256(...)) expressions', resultNote: 'List columns explicitly; no * EXCLUDE.' },
      ]}
      faq={[
        { q: 'How do I create a Snowflake masking policy?', a: 'CREATE MASKING POLICY with a typed argument and matching return type, a CASE on IS_ROLE_IN_SESSION for the unmask role, then ALTER TABLE … ALTER COLUMN … SET MASKING POLICY to attach it. One policy per column type/strategy combination; the same policy can guard many columns. This generator emits the whole sequence for your column list.' },
        { q: 'Is hashing an email or phone number safe?', a: 'Not by itself. SHA-256 is deterministic and the input space for phone numbers, Aadhaar or emails from a known domain is enumerable — an attacker hashes candidates and matches. Add a secret salt held outside the warehouse (keyed hashing), or use a tokenisation vault. Hashing still beats raw values in reports and preserves joinability.' },
        { q: 'Masking policy vs masked view — which should I use?', a: 'Policy, where the platform supports it: it follows the column through every query path. Views protect only queries routed through them and silently fail open when someone queries the base table. Use view expressions for dialects without policies (Postgres, DuckDB) and for one-off extracts, and revoke base-table access to make the view real.' },
        { q: 'Who can see unmasked data?', a: 'Roles named in the policy\u2019s IS_ROLE_IN_SESSION check, plus anyone with access paths masking does not cover — table owners, clones, Time Travel, raw files. Keep the unmask role small, audited and break-glass; review it like production access, because it is.' },
        { q: 'Does masking change the stored data?', a: 'No. Dynamic masking evaluates at query time; storage, clones and backups hold raw values. That is a feature for legitimate unmasking and a risk everywhere else. For dev/test environments and external shares, produce physically masked copies instead of relying on policies.' },
        { q: 'What about BigQuery and Redshift?', a: 'BigQuery uses column-level security: policy tags on columns plus data masking policies managed through Dataplex, with predefined masking rules. Redshift has its own CREATE MASKING POLICY syntax. The expressions generated here are portable to views/exports in both; the Snowflake policy wrapper is Snowflake-specific and is only emitted for that dialect.' },
      ]}
      relatedReading={[
        { kind: 'Article', title: 'Snowflake dynamic data masking & row access policies: a production guide', href: '/articles/snowflake-dynamic-data-masking-row-access-policies', meta: 'Read first' },
        { kind: 'How-to', title: 'How to mask sensitive data in Snowflake', href: '/how-to/how-to-mask-sensitive-data-in-snowflake' },
        { kind: 'How-to', title: 'How to apply tag-based masking policies in Snowflake', href: '/how-to/how-to-apply-tag-based-masking-policies-in-snowflake' },
        { kind: 'Glossary', title: 'Data masking', href: '/glossary/data-masking' },
      ]}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className={panelCls}>
          <h2 className="font-serif text-xl font-semibold text-ink">Columns to mask</h2>
          <label className="block">
            <span className="text-sm font-medium text-ink">One per line: name, type, strategy</span>
            <textarea aria-label="Columns to mask" className={`${inputCls} font-mono`} rows={7} value={v.columnsText}
              onChange={set('columnsText')} spellCheck={false} />
            <span className="mt-0.5 block text-xs text-ink-faint">Strategies: hash, partial-email, partial-phone, partial, redact, nullify, date-year, numeric-bucket</span>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Table" value={v.table} onChange={set('table')} hint="Optionally qualified" />
            <SelectField label="Dialect" value={v.dialect} onChange={set('dialect')}>
              <option value="snowflake">Snowflake (+ policy DDL)</option>
              <option value="bigquery">BigQuery</option>
              <option value="postgres">PostgreSQL</option>
              <option value="duckdb">DuckDB</option>
              <option value="redshift">Redshift</option>
            </SelectField>
            <Field label="Unmask roles (comma-separated)" value={v.unmaskRoles} onChange={set('unmaskRoles')} hint="Snowflake policy only" />
            <Field label="Policy schema" value={v.policySchema} onChange={set('policySchema')} />
            <Field label="Hash salt (optional, secret)" value={v.salt} onChange={set('salt')} hint="Never commit real salts with DDL" />
          </div>
          <CopyButton text={`${window.location.origin}${prefillUrl(window.location.pathname, Object.fromEntries(KEYS.map((k) => [k, v[k]])))}`} label="Copy link with these settings" />
          <PrivacyNote>Generation runs locally. The share link carries table/dialect/roles only — never your column list or salt.</PrivacyNote>
        </div>
        <div className={panelCls} aria-live="polite">
          <h2 className="font-serif text-xl font-semibold text-ink">Masking SQL</h2>
          <ErrorBox errors={r.errors} />
          {!r.errors?.length && (
            <>
              <p className="text-sm text-ink-muted">{r.dialectNote}</p>
              {r.warnings.map((w, i) => (
                <p key={i} className="text-sm text-ink-muted"><span className="font-semibold text-rust-600">warning</span> — {w}</p>
              ))}
              <h3 className="text-sm font-semibold text-ink">Masked projection</h3>
              <CodeBlock code={r.selectSql} filename="masked-select.sql" />
              <p className="text-xs text-ink-muted">{r.selectNote}</p>
              {r.policyDdl && (
                <>
                  <h3 className="text-sm font-semibold text-ink">Snowflake masking policy DDL</h3>
                  <CodeBlock code={r.policyDdl} filename="masking-policies.sql" />
                </>
              )}
            </>
          )}
        </div>
      </div>
    </ToolPageShell>
  );
}
