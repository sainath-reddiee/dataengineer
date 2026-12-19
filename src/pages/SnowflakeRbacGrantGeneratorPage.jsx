// src/pages/SnowflakeRbacGrantGeneratorPage.jsx
// B5: role x preset/custom matrix -> GRANT SQL + future grants + audit.
import { useMemo, useState } from 'react';
import { KeyRound } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import useToolExample from '@/hooks/useToolExample';
import { buildRbacGrants, RBAC_PRESETS } from '@/lib/tools/sqlSnowflakeT2';
import {
  CheckField, Field, Messages, RelatedLinks, SqlOutput,
  inputCls, monoInputCls, panelCls,
} from '@/components/tools/SqlSnowflakeT2ToolUi';

const BASE = {
  database: 'ANALYTICS', schema: 'MARTS', warehouse: 'BI_WH',
  futureGrants: true, grantOption: false, createRole: true, parentRole: 'SYSADMIN',
};
const PRESETS = [
  { id: 'reader', label: 'Reader (BI)', form: { ...BASE, role: 'ANALYST_RO', preset: 'reader' } },
  { id: 'transformer', label: 'Transformer (dbt)', form: { ...BASE, role: 'DBT_TRANSFORMER', preset: 'transformer', schema: 'STAGING', warehouse: 'TRANSFORM_WH' } },
  { id: 'loader', label: 'Loader (ingestion)', form: { ...BASE, role: 'LOADER_SVC', preset: 'loader', schema: 'RAW', warehouse: 'LOAD_WH' } },
];

const FAQ = [
  {
    q: 'Why future grants and ALL TABLES grants both?',
    a: 'Future grants apply to objects created after the grant; they do nothing for tables that already exist. ALL TABLES covers the existing objects. Generating only one of the two is the classic reason a new analyst can see some tables and not others.',
  },
  {
    q: 'Ownership vs usage — what is the difference?',
    a: 'The owning role controls the object: alter, drop, and grant privileges on it. USAGE/SELECT-style privileges only allow using it. Keep ownership with a controlled admin or deployment role, and give functional roles usage-level privileges — this generator deliberately does not emit OWNERSHIP transfers.',
  },
  {
    q: 'Should the dbt role own the tables it creates?',
    a: 'Objects created by a role are owned by that role, which is normal for dbt-built models. The trap is humans running ad-hoc DDL as themselves, scattering ownership across personal roles. Run deployments as the transformer role, and grant reader roles SELECT on current and future tables so new models are visible immediately.',
  },
  {
    q: 'What is WITH GRANT OPTION and why is it off?',
    a: 'It lets the role re-grant its privileges to anyone, which quietly dissolves least-privilege design. Reserve it for admin roles. Functional roles (reader/transformer/loader) should never carry it.',
  },
  {
    q: 'How do I audit what a role can actually do?',
    a: 'SHOW GRANTS TO ROLE for the direct grants, SHOW GRANTS OF ROLE for who can assume it, and SNOWFLAKE.ACCOUNT_USAGE.GRANTS_TO_ROLES for the account-wide picture (it can lag up to about two hours). The generator emits all three. Remember privileges also arrive via role hierarchy — a role inherits from roles granted to it.',
  },
  {
    q: 'Which role should run the generated SQL?',
    a: 'Role creation and grants belong to SECURITYADMIN or a delegated role with CREATE ROLE and MANAGE GRANTS. Do not run access administration as ACCOUNTADMIN day-to-day; reserve it for break-glass.',
  },
];

export default function SnowflakeRbacGrantGeneratorPage() {
  const [form, setForm] = useState(PRESETS[0].form);
  const [presetId, setPresetId] = useState('reader');
  useToolExample('snowflake-rbac-grant-generator', {
    form: (patch) => setForm((s) => ({ ...s, ...patch })),
  });
  const set = (k) => (e) => { setPresetId(''); setForm((s) => ({ ...s, [k]: e.target.value })); };
  const setCheck = (k) => (v) => { setPresetId(''); setForm((s) => ({ ...s, [k]: v })); };
  const result = useMemo(() => buildRbacGrants(form), [form]);

  return (
    <ToolPageShell
      slug="snowflake-rbac-grant-generator"
      name="Snowflake RBAC Grant Generator — least-privilege presets"
      seoTitle="Snowflake GRANT Generator 2026 - RBAC Roles, Future Grants, Least Privilege"
      seoDescription="Generate Snowflake GRANT SQL from reader, transformer and loader presets, with future grants, role hierarchy and audit queries included."
      keywords="snowflake grant privileges script, snowflake rbac roles, future grants snowflake, least privilege snowflake, grant select all tables schema"
      icon={KeyRound}
      intro="Pick a functional role — reader, transformer or loader — and get the complete grant script: database, schema, warehouse, existing tables and future tables, plus the audit queries to prove what the role holds."
      updated="December 2026"
      presets={PRESETS.map((p) => ({
        id: p.id, label: p.label, active: presetId === p.id,
        onSelect: () => { setPresetId(p.id); setForm(p.form); },
      }))}
      guide={[
        {
          h: 'Functional roles, not people, hold privileges',
          p: [
            'Snowflake access design works when privileges attach to functional roles — ANALYST_RO, DBT_TRANSFORMER, LOADER_SVC — and people or service users are granted roles, never object privileges directly. Offboarding becomes one REVOKE ROLE, audits read as a short list of roles with known purposes, and a new analyst inherits a tested permission set instead of a copy of whoever sat next to them. The presets encode the three roles almost every account needs: readers who select, transformers who build, loaders who land raw data.',
            'The grant script is longer than most hand-written versions for a reason. USAGE on the database and schema is the path to the objects; without it, table grants are unreachable. ALL TABLES covers what exists today, FUTURE TABLES covers what dbt creates tomorrow, and omitting either half produces the classic "I can see some tables" ticket. Warehouse USAGE is separate again, because compute access and data access are different decisions with different cost consequences.',
          ],
        },
        {
          h: 'Least privilege is mostly about what you refuse',
          p: [
            'The dangerous grants are the convenient ones. WITH GRANT OPTION lets a role re-grant everything it holds, dissolving the design. DELETE and TRUNCATE on all tables turn a transformer bug into data loss. Granting to SYSADMIN or ACCOUNTADMIN directly makes every holder of that role a data owner. Ownership itself should sit with deployment/admin roles, because the owner can alter, drop and re-grant — this generator never emits ownership transfers, and warns when a preset choice crosses those lines.',
            'Generate, review, then audit. SHOW GRANTS TO ROLE proves direct grants, SHOW GRANTS OF ROLE proves who can assume the role, and ACCOUNT_USAGE.GRANTS_TO_ROLES gives the account-wide view for periodic access reviews. Remember inheritance: privileges flow through the role hierarchy, so the effective permission set is the union of the role and every role granted to it. Keep the hierarchy shallow enough to reason about — parent role SYSADMIN for manageability, functional roles beneath it, users beneath those.',
          ],
          list: [
            'USAGE on database + schema + warehouse, or table grants are unreachable.',
            'ALL TABLES for today, FUTURE TABLES for tomorrow — generate both.',
            'No GRANT OPTION, no ownership, no direct grants to system roles.',
            'Audit with SHOW GRANTS and GRANTS_TO_ROLES after every change.',
          ],
        },
      ]}
      faq={FAQ}
      relatedReading={[
        { kind: 'Article', title: 'Snowflake Dynamic Data Masking & Row Access Policies: A Production Guide', href: '/articles/snowflake-dynamic-data-masking-row-access-policies' },
        { kind: 'How-to', title: 'How to Create Row Access Policies in Snowflake', href: '/how-to/how-to-create-row-access-policies-in-snowflake' },
        { kind: 'Reference', title: 'Snowflake GRANT Reference: Roles and Privileges', href: '/reference/snowflake-grant-privileges-command-reference' },
      ]}
    >
      <div className={panelCls}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Role name">
            <input value={form.role} onChange={set('role')} className={monoInputCls} />
          </Field>
          <Field label="Preset">
            <select value={form.preset} onChange={set('preset')} className={inputCls}>
              {Object.entries(RBAC_PRESETS).map(([id, p]) => (
                <option key={id} value={id}>{p.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Database">
            <input value={form.database} onChange={set('database')} className={monoInputCls} />
          </Field>
          <Field label="Schema">
            <input value={form.schema} onChange={set('schema')} className={monoInputCls} />
          </Field>
          <Field label="Warehouse (blank = none)">
            <input value={form.warehouse} onChange={set('warehouse')} className={monoInputCls} />
          </Field>
          <Field label="Parent role (hierarchy)">
            <input value={form.parentRole} onChange={set('parentRole')} className={monoInputCls} />
          </Field>
        </div>
        <div className="flex flex-wrap gap-4">
          <CheckField label="Future grants" checked={form.futureGrants} onChange={setCheck('futureGrants')} />
          <CheckField label="Create role if not exists" checked={form.createRole} onChange={setCheck('createRole')} />
          <CheckField label="WITH GRANT OPTION (not recommended)" checked={form.grantOption} onChange={setCheck('grantOption')} />
        </div>
      </div>

      <Messages errors={result.errors} warnings={result.warnings} />
      <SqlOutput title="Grant script" sql={result.sql} />
      <SqlOutput title="Audit queries" sql={result.audit} />

      <RelatedLinks
        links={[
          { to: '/articles/snowflake-dynamic-data-masking-row-access-policies', label: 'Masking & Row Access Policies', note: 'Column and row security on top of RBAC.' },
          { to: '/reference/snowflake-grant-privileges-command-reference', label: 'GRANT Reference', note: 'Every privilege and object type, referenced.' },
          { to: '/glossary/role-based-access-control', label: 'Role-Based Access Control (glossary)', note: 'The model behind functional roles.' },
          { to: '/errors/snowflake-insufficient-privileges-error', label: 'Insufficient Privileges Error', note: 'Diagnose the grant you forgot.' },
        ]}
      />
    </ToolPageShell>
  );
}
