// Access-matrix / least-privilege auditor. Pure functions, no I/O.
// Accepts a grants CSV in either shape:
//   role,privilege,object_type,object_name[,grant_option,last_used_days]
//   Snowflake SHOW GRANTS: created_on,privilege,granted_on,name,granted_to,
//     grantee_name,grant_option,granted_by
// Rules are heuristics for an access review, labelled as such in the UI —
// "unused" is only claimed when a last_used_days column is supplied.

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  const s = String(text || '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const ADMIN_ROLES = ['ACCOUNTADMIN', 'ORGADMIN', 'SECURITYADMIN'];
const WRITE_PRIVS = ['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'CREATE', 'DROP', 'ALTER', 'OWNERSHIP', 'ALL', 'ALL PRIVILEGES'];

export function auditAccessMatrix(text, opts = {}) {
  const rows = parseCsv(text);
  if (rows.length < 2) return { errors: ['Paste a grants CSV with a header row and at least one grant row.'] };
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, '_'));
  const col = (...names) => header.findIndex((h) => names.includes(h));
  const iRole = col('role', 'grantee_name', 'grantee');
  const iPriv = col('privilege', 'privileges');
  const iType = col('object_type', 'granted_on', 'objecttype');
  const iName = col('object_name', 'name', 'object');
  const iGrantOpt = col('grant_option');
  const iUsed = col('last_used_days', 'days_since_use');
  if (iRole < 0 || iPriv < 0) return { errors: ['Header must include a role (or grantee_name) column and a privilege column.'] };

  const grants = rows.slice(1).map((r) => ({
    role: (r[iRole] || '').trim().toUpperCase(),
    privilege: (r[iPriv] || '').trim().toUpperCase(),
    objectType: iType >= 0 ? (r[iType] || '').trim().toUpperCase() : '',
    objectName: iName >= 0 ? (r[iName] || '').trim() : '',
    grantOption: iGrantOpt >= 0 && /^(true|yes|y)$/i.test((r[iGrantOpt] || '').trim()),
    lastUsedDays: iUsed >= 0 && r[iUsed]?.trim() !== '' ? Number(r[iUsed]) : null,
  })).filter((g) => g.role && g.privilege);
  if (!grants.length) return { errors: ['No usable grant rows found under that header.'] };

  const findings = [];
  const add = (severity, rule, detail, grantsHit) => findings.push({ severity, rule, detail, count: grantsHit.length, sample: grantsHit.slice(0, 5) });
  const byRole = new Map();
  for (const g of grants) { if (!byRole.has(g.role)) byRole.set(g.role, []); byRole.get(g.role).push(g); }

  for (const role of ADMIN_ROLES) {
    if (byRole.has(role)) add('high', 'Admin role in the grant set',
      `${role} appears with ${byRole.get(role).length} grant(s). Confirm every holder is a named break-glass account, not a day-to-day role.`, byRole.get(role));
  }
  const allPriv = grants.filter((g) => g.privilege === 'ALL' || g.privilege === 'ALL PRIVILEGES');
  if (allPriv.length) add('high', 'ALL PRIVILEGES grants',
    'ALL bundles future privileges too. Replace with the named privileges the role actually uses.', allPriv);
  const grantOpt = grants.filter((g) => g.grantOption && !ADMIN_ROLES.includes(g.role));
  if (grantOpt.length) add('high', 'GRANT OPTION outside admin roles',
    'These roles can re-grant what they hold, so the matrix you audited is not the matrix that can exist tomorrow.', grantOpt);
  const pub = grants.filter((g) => g.role === 'PUBLIC');
  if (pub.length) add('high', 'Grants to PUBLIC',
    'PUBLIC means every current and future user. Almost never intended for warehouse objects.', pub);
  const prodWrite = grants.filter((g) => WRITE_PRIVS.includes(g.privilege)
    && /(^|[._-])PROD(UCTION)?([._-]|$)/i.test(g.objectName)
    && !/(_RW|_WRITE|_LOADER|_ETL|_TRANSFORM|SYSADMIN|ACCOUNTADMIN)/.test(g.role));
  if (prodWrite.length) add('medium', 'Write privilege on a PROD object from a non-writer role',
    'Role name does not look like a loader/transform role, yet it can write to production. Verify or revoke.', prodWrite);
  for (const [role, list] of byRole) {
    const owned = list.filter((g) => g.privilege === 'OWNERSHIP');
    if (owned.length >= 10 && !/OWNER|SYSADMIN|ACCOUNTADMIN/.test(role)) {
      add('medium', 'Ownership sprawl',
        `${role} owns ${owned.length} objects. Ownership can drop and re-grant; consolidate under an owner role.`, owned);
    }
    const privs = new Set(list.map((g) => g.privilege));
    if (privs.size >= 8 && !ADMIN_ROLES.includes(role)) {
      add('low', 'Very wide privilege set',
        `${role} holds ${privs.size} distinct privileges — check it is not a catch-all role everyone inherits.`, list);
    }
  }
  const seen = new Map(); const dupes = [];
  for (const g of grants) {
    const k = [g.role, g.privilege, g.objectType, g.objectName].join('|');
    if (seen.has(k)) dupes.push(g); else seen.set(k, g);
  }
  if (dupes.length) add('low', 'Duplicate grant rows', 'Same role/privilege/object listed more than once — usually a join artefact in the export, worth cleaning before sign-off.', dupes);
  if (iUsed >= 0) {
    const stale = grants.filter((g) => g.lastUsedDays != null && g.lastUsedDays > (opts.staleDays || 90));
    if (stale.length) add('medium', `Unused for over ${opts.staleDays || 90} days`,
      'Per your last_used_days column. Revoke candidates — confirm with the role owner first, quarterly jobs exist.', stale);
  }

  const sevRank = { high: 0, medium: 1, low: 2 };
  findings.sort((a, b) => sevRank[a.severity] - sevRank[b.severity]);
  const roles = [...byRole.entries()].map(([role, list]) => ({
    role, grants: list.length,
    privileges: [...new Set(list.map((g) => g.privilege))].sort(),
    objects: new Set(list.map((g) => g.objectName).filter(Boolean)).size,
  })).sort((a, b) => b.grants - a.grants);

  // Commented REVOKE draft for the high/medium hits — a starting point for a
  // human-reviewed change, never something to run blind.
  const revokeSet = new Set();
  for (const f of findings.filter((x) => x.severity !== 'low')) {
    for (const g of f.sample) {
      if (g.objectName) revokeSet.add(`-- REVOKE ${g.privilege} ON ${g.objectType || 'TABLE'} ${g.objectName} FROM ROLE ${g.role};  -- ${f.rule}`);
    }
  }
  const revokeDraft = revokeSet.size
    ? ['-- Draft only: review each line with the role owner before running.', ...revokeSet].join('\n')
    : '-- No high/medium findings with named objects, so no REVOKE draft.';
  return { errors: [], grants, roles, findings, revokeDraft,
    summary: { grantRows: grants.length, roleCount: roles.length,
      high: findings.filter((f) => f.severity === 'high').length,
      medium: findings.filter((f) => f.severity === 'medium').length,
      low: findings.filter((f) => f.severity === 'low').length,
      hasUsageData: iUsed >= 0 } };
}
