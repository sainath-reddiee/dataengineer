// src/pages/AccessMatrixAuditorPage.jsx (Batch T3 · J5)
import { useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { auditAccessMatrix } from '@/lib/tools/accessMatrix';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'What CSV shape does the auditor accept?', a: 'Either role,privilege,object_type,object_name (optionally grant_option and last_used_days), or raw Snowflake SHOW GRANTS output with grantee_name, privilege, granted_on and name columns. Export grants, paste, and read the findings — nothing leaves your browser.' },
  { q: 'How do I export grants from Snowflake?', a: 'SHOW GRANTS TO ROLE <role> per role, or query SNOWFLAKE.ACCOUNT_USAGE.GRANTS_TO_ROLES for the whole account. Join ACCESS_HISTORY if you want a last_used_days column, which unlocks the unused-grant check.' },
  { q: 'Why is GRANT OPTION flagged so highly?', a: 'A role with grant option can hand its privileges to other roles, so the access matrix you audited can change without you. Outside SECURITYADMIN/ACCOUNTADMIN it almost always means a convenience grant nobody revisited.' },
  { q: 'Does it know which grants are unused?', a: 'Only if you supply last_used_days. Without usage data the auditor will not guess — it flags structural risks (ALL PRIVILEGES, PUBLIC, ownership sprawl, write access to PROD from non-writer roles) and leaves usage claims to data you provide.' },
  { q: 'Can I run the REVOKE draft as-is?', a: 'No — it is commented out on purpose. Each line needs the role owner\'s confirmation, because a quarterly finance job or a break-glass procedure may depend on a grant that looks excessive in a spreadsheet. Review, uncomment line by line, and keep the audit output with the change ticket.' },
  { q: 'What is ownership sprawl?', a: 'OWNERSHIP is the strongest object privilege: the owner can drop the object and re-grant access to it. When a working role owns dozens of objects instead of a dedicated owner role, every member of that role effectively administers those objects.' },
];

const PRESETS = [
  { label: 'Messy warehouse', v: { text: ['role,privilege,object_type,object_name,grant_option,last_used_days',
    'ANALYST,SELECT,TABLE,PROD.MART.ORDERS,false,2',
    'ANALYST,INSERT,TABLE,PROD.MART.ORDERS,false,400',
    'ANALYST,ALL PRIVILEGES,TABLE,PROD.MART.CUSTOMERS,true,10',
    'PUBLIC,SELECT,TABLE,PROD.MART.ORDERS,false,',
    'ETL_LOADER,INSERT,TABLE,PROD.RAW.ORDERS,false,1',
    'ETL_LOADER,OWNERSHIP,TABLE,PROD.RAW.ORDERS,false,1',
    'REPORTING,SELECT,VIEW,PROD.MART.V_SALES,false,5',
    'REPORTING,SELECT,VIEW,PROD.MART.V_SALES,false,5',
    'ACCOUNTADMIN,OWNERSHIP,DATABASE,PROD,false,'].join('\n') } },
  { label: 'Snowflake SHOW GRANTS shape', v: { text: ['created_on,privilege,granted_on,name,granted_to,grantee_name,grant_option,granted_by',
    '2026-01-05,SELECT,TABLE,PROD.MART.ORDERS,ROLE,ANALYST,false,SECURITYADMIN',
    '2026-01-05,DELETE,TABLE,PROD.MART.ORDERS,ROLE,ANALYST,false,SECURITYADMIN',
    '2026-01-05,USAGE,DATABASE,PROD,ROLE,ANALYST,false,SECURITYADMIN'].join('\n') } },
  { label: 'Clean matrix', v: { text: ['role,privilege,object_type,object_name',
    'ANALYST,SELECT,TABLE,PROD.MART.ORDERS',
    'ANALYST,USAGE,DATABASE,PROD',
    'ETL_LOADER,INSERT,TABLE,PROD.RAW.ORDERS'].join('\n') } },
];

export default function AccessMatrixAuditorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('access-matrix-auditor', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const r = useMemo(() => auditAccessMatrix(v.text), [v]);

  return (
    <ToolPageShell
      slug="access-matrix-auditor"
      name="Access Matrix / Least-Privilege Auditor"
      seoTitle="Access Matrix Auditor — Snowflake Grants Least-Privilege Check"
      seoDescription="Paste a grants CSV (or Snowflake SHOW GRANTS output) and get over-privileged roles, grant-option and PUBLIC flags, ownership sprawl and a commented REVOKE draft."
      keywords="snowflake grants audit, least privilege auditor, access matrix review, show grants analysis, revoke unused grants"
      icon={ShieldCheck}
      intro="Access reviews fail when they are a spreadsheet nobody reads. Paste your grants export and get the findings a reviewer actually acts on: ALL PRIVILEGES, GRANT OPTION outside admin roles, grants to PUBLIC, write access to production from roles that should only read, and ownership sprawl — each with a commented REVOKE draft for the change ticket."
      guide={[
        { h: 'Structural risk first, usage second', p: [
          'Most access matrices are not wrong because a grant went unused; they are wrong because a convenience grant bundled too much power. ALL PRIVILEGES includes privileges that did not exist when it was granted. GRANT OPTION lets a role redistribute access. PUBLIC quietly includes every future hire and service account. Those are structural findings, visible from the grant list alone, and they are what this auditor checks first.',
          'Usage-based pruning needs usage data, so the auditor only claims a grant is unused when your CSV carries a last_used_days column — from ACCESS_HISTORY or your warehouse equivalent. Even then, treat the flag as a question for the role owner: quarterly and year-end jobs are exactly the grants that look dead in a 90-day window.',
        ] },
        { h: 'Running the review without breaking production', p: [
          'Export grants for the whole account, not one role at a time — sprawl and PUBLIC grants only show up in the full matrix. Work the high-severity findings first, confirm each with the owning team, and apply revokes in a change window with the audit output attached to the ticket so the next reviewer can see why each line changed.',
        ], list: [
          'Replace ALL PRIVILEGES with the named privileges actually exercised.',
          'Move object ownership under dedicated owner roles; working roles get DML, not OWNERSHIP.',
          'Write access to PROD belongs to loader/transform roles, not analyst roles.',
          'Re-run the audit after revoking — the clean run is your evidence.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Grants CSV</h2>
            <label className="block">
              <span className="text-sm font-medium text-ink">role, privilege, object_type, object_name[, grant_option, last_used_days]</span>
              <textarea className={inputCls} rows={16} value={v.text} onChange={(e) => setV({ text: e.target.value })} spellCheck={false} />
            </label>
            <PrivacyNote>your grants export never leaves this browser tab — the audit runs entirely client-side.</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Findings</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                <p className="text-sm text-ink-muted">
                  {r.summary.grantRows} grants across {r.summary.roleCount} roles ·{' '}
                  <strong className="text-ink">{r.summary.high} high</strong>, {r.summary.medium} medium, {r.summary.low} low
                  {r.summary.hasUsageData ? '' : ' · no usage column, so no unused-grant claims'}
                </p>
                {r.findings.length === 0 && <p className="text-sm font-medium text-ink">No structural findings. Keep this export with the review sign-off.</p>}
                <ul className="space-y-3">
                  {r.findings.map((f) => (
                    <li key={f.rule + f.detail} className="rounded-xl border border-paper-600 bg-paper p-4">
                      <p className="text-sm font-semibold text-ink">
                        <span className="mr-2 rounded bg-rust-50 px-2 py-0.5 text-xs font-extrabold uppercase tracking-wide text-rust-600">{f.severity}</span>
                        {f.rule} ({f.count})
                      </p>
                      <p className="mt-1 text-sm text-ink-muted">{f.detail}</p>
                      <p className="mt-1 font-mono text-xs text-ink-faint">
                        {f.sample.map((g) => `${g.role} · ${g.privilege}${g.objectName ? ` · ${g.objectName}` : ''}`).join('  |  ')}
                      </p>
                    </li>
                  ))}
                </ul>
                <h3 className="font-serif text-lg font-semibold text-ink">Roles at a glance</h3>
                <ul className="space-y-1 text-sm text-ink-muted">
                  {r.roles.map((role) => (
                    <li key={role.role}><span className="font-mono text-ink">{role.role}</span> — {role.grants} grants, {role.objects} objects, privileges: {role.privileges.join(', ')}</li>
                  ))}
                </ul>
                <h3 className="font-serif text-lg font-semibold text-ink">REVOKE draft (review before running)</h3>
                <CodeBlock code={r.revokeDraft} filename="revoke-draft.sql" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/how-to/how-to-create-row-access-policies-in-snowflake', label: 'Create row access policies in Snowflake', why: 'the next layer after role grants' },
          { href: '/glossary/data-governance', label: 'Data governance (glossary)', why: 'why access reviews exist' },
          { href: '/tools/snowflake-rbac-grant-generator', label: 'Snowflake RBAC Grant Generator', why: 'build the replacement grants cleanly' },
          { href: '/tools/data-masking-sql-generator', label: 'Data Masking SQL Generator', why: 'protect columns the role may still read' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
