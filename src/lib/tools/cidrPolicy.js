// CIDR merge + Snowflake network policy / AWS security-group generator.
// Pure functions, no I/O. IPv4 ranges are merged exactly (overlap and
// adjacency); IPv6 entries are validated and passed through separately
// because Snowflake network policies are IPv4-only.

export function parseIpv4(s) {
  const parts = String(s).trim().split('.');
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p) || Number(p) > 255 || (p.length > 1 && p[0] === '0')) return null;
    n = n * 256 + Number(p);
  }
  return n >>> 0;
}
export const ipv4ToString = (n) => [24, 16, 8, 0].map((shift) => (n >>> shift) & 255).join('.');

export function parseCidr(entry) {
  const s = String(entry).trim();
  if (s.includes(':')) {
    // Light IPv6 validation: hex groups and :: compression only.
    const valid = /^[0-9a-fA-F:]+(\/\d{1,3})?$/.test(s) && (s.match(/::/g) || []).length <= 1;
    return valid ? { version: 6, text: s } : { error: `"${s}" is not a valid IPv6 address/CIDR.` };
  }
  const [ipPart, prefixPart, ...rest] = s.split('/');
  if (rest.length) return { error: `"${s}" has more than one "/".` };
  const ip = parseIpv4(ipPart);
  if (ip == null) return { error: `"${s}" is not a valid IPv4 address.` };
  const prefix = prefixPart == null ? 32 : Number(prefixPart);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return { error: `"${s}": prefix must be 0–32.` };
  const size = 2 ** (32 - prefix);
  const start = Math.floor(ip / size) * size;
  return { version: 4, start, end: start + size - 1, prefix, hostBitsSet: start !== ip, text: s };
}

// Merge [start,end] ranges, then decompose each into the fewest CIDRs.
export function mergeRanges(ranges) {
  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged = [];
  for (const r of sorted) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end + 1) last.end = Math.max(last.end, r.end);
    else merged.push({ start: r.start, end: r.end });
  }
  return merged;
}
export function rangeToCidrs({ start, end }) {
  const cidrs = [];
  let cur = start;
  while (cur <= end) {
    const remaining = end - cur + 1;
    let size = 1;
    while (size * 2 <= remaining && cur % (size * 2) === 0) size *= 2;
    cidrs.push(`${ipv4ToString(cur)}/${32 - Math.log2(size)}`);
    cur += size;
  }
  return cidrs;
}

const isPrivate = (start) => {
  const [a, b] = ipv4ToString(start).split('.').map(Number);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a === 127;
};

export function generateNetworkPolicy(input = {}) {
  const errors = [];
  const warnings = [];
  const entries = String(input.allowed || '').split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
  if (!entries.length) return { errors: ['Enter at least one IP address or CIDR range, one per line.'] };
  const v4 = []; const v6 = [];
  for (const e of entries) {
    const parsed = parseCidr(e);
    if (parsed.error) errors.push(parsed.error);
    else if (parsed.version === 6) v6.push(parsed.text);
    else {
      v4.push(parsed);
      if (parsed.hostBitsSet) warnings.push(`${e} has host bits set; normalised to ${ipv4ToString(parsed.start)}/${parsed.prefix}.`);
    }
  }
  const blockedEntries = String(input.blocked || '').split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
  const blocked = [];
  for (const e of blockedEntries) {
    const parsed = parseCidr(e);
    if (parsed.error) errors.push(`Blocked list: ${parsed.error}`);
    else if (parsed.version === 6) warnings.push(`Blocked IPv6 ${e} cannot go in a Snowflake network policy (IPv4 only) — handle it at the AWS/network layer.`);
    else blocked.push(parsed);
  }
  if (errors.length) return { errors, warnings };
  if (v6.length) warnings.push('Snowflake network policies accept IPv4 only; the IPv6 entries are in the AWS output but excluded from the Snowflake DDL.');

  const merged = mergeRanges(v4);
  const cidrs = merged.flatMap(rangeToCidrs);
  const blockedCidrs = mergeRanges(blocked).flatMap(rangeToCidrs);
  const totalAddresses = merged.reduce((sum, r) => sum + (r.end - r.start + 1), 0);
  if (cidrs.includes('0.0.0.0/0')) warnings.push('0.0.0.0/0 allows the entire internet. That is not an allowlist.');
  for (const c of cidrs) {
    const prefix = Number(c.split('/')[1]);
    if (prefix > 0 && prefix < 16) warnings.push(`${c} is broader than a /16 (${(2 ** (32 - prefix)).toLocaleString()} addresses) — confirm that range is really yours.`);
  }
  if (v4.some((r) => isPrivate(r.start))) {
    warnings.push('Private ranges (10/8, 172.16/12, 192.168/16) only help if traffic reaches Snowflake through PrivateLink/VPN with those source addresses; from the public internet they never match.');
  }
  if (cidrs.length < entries.filter((e) => !e.includes(':')).length) {
    warnings.push(`Merged ${entries.filter((e) => !e.includes(':')).length} entries into ${cidrs.length} CIDR(s) — overlaps/adjacency collapsed, coverage unchanged.`);
  }

  const policyName = (/^[A-Za-z_][A-Za-z0-9_]*$/.test(String(input.policyName || '').trim())
    ? String(input.policyName).trim().toUpperCase() : 'CORP_ALLOWLIST');
  const snowflake = [
    `CREATE OR REPLACE NETWORK POLICY ${policyName}`,
    `    ALLOWED_IP_LIST = (${cidrs.map((c) => `'${c}'`).join(', ')})${blockedCidrs.length ? '' : ';'}`,
    ...(blockedCidrs.length ? [`    BLOCKED_IP_LIST = (${blockedCidrs.map((c) => `'${c}'`).join(', ')});`] : []),
    '',
    '-- Apply at account level (all users) or per user. Test with one user first:',
    `-- ALTER ACCOUNT SET NETWORK_POLICY = ${policyName};`,
    `-- ALTER USER <username> SET NETWORK_POLICY = ${policyName};`,
    '-- Keep a session open as ACCOUNTADMIN while testing, so a bad list cannot lock everyone out.',
  ].join('\n');
  const aws = JSON.stringify({
    IpPermissions: [{
      IpProtocol: '-1',
      IpRanges: cidrs.map((CidrIp) => ({ CidrIp })),
      ...(v6.length ? { Ipv6Ranges: v6.map((CidrIpv6) => ({ CidrIpv6 })) } : {}),
    }],
  }, null, 2);
  return { errors: [], warnings, cidrs, blockedCidrs, ipv6: v6, totalAddresses, snowflake, aws };
}
