// src/pages/CidrNetworkPolicyGeneratorPage.jsx (Batch T3 · L3)
import { useMemo, useState } from 'react';
import { Network } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { generateNetworkPolicy } from '@/lib/tools/cidrPolicy';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'What does merging CIDRs actually do?', a: 'It collapses overlapping and adjacent ranges into the fewest CIDR blocks covering exactly the same addresses — two /25s that sit side by side become one /24. Coverage is unchanged; the policy just gets shorter and reviewable. The tool reports when a merge happened.' },
  { q: 'Snowflake network policy or AWS security group?', a: 'Both, at different layers. The Snowflake network policy controls which source IPs may authenticate to your account; the security group controls network reachability to AWS resources. This generator emits both from one list so they cannot drift apart.' },
  { q: 'Why are IPv6 entries excluded from the Snowflake DDL?', a: 'Snowflake network policies accept IPv4 addresses and CIDRs only. IPv6 entries are validated and included in the AWS output, with a warning, rather than producing DDL Snowflake would reject.' },
  { q: 'Will private ranges (10.x, 192.168.x) work?', a: 'Only if traffic reaches Snowflake with those source addresses — via PrivateLink or a VPN egress that preserves them. From the public internet, Snowflake sees your NAT gateway\'s public IP, so allowlist that instead. The tool warns when private ranges appear.' },
  { q: 'How do I avoid locking everyone out?', a: 'Apply the policy to one test user first, keep an ACCOUNTADMIN session open while testing, and only then set it at account level. The generated DDL keeps the ALTER statements commented for exactly this reason.' },
  { q: 'What about 0.0.0.0/0?', a: 'That is the entire internet — the opposite of an allowlist. The tool flags it, and anything broader than a /16, because broad ranges usually mean someone pasted a cloud provider\'s whole region instead of their own egress IPs.' },
];

const PRESETS = [
  { label: 'Office + VPN egress', v: { policyName: 'CORP_ALLOWLIST', allowed: '203.0.113.0/25\n203.0.113.128/25\n198.51.100.9\n192.0.2.44/32', blocked: '' } },
  { label: 'With a blocked range', v: { policyName: 'PROD_ALLOWLIST', allowed: '203.0.113.0/24\n198.51.100.0/24', blocked: '198.51.100.200/32' } },
  { label: 'Too broad (see warnings)', v: { policyName: 'CORP_ALLOWLIST', allowed: '10.0.0.0/8\n0.0.0.0/0', blocked: '' } },
];

export default function CidrNetworkPolicyGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('cidr-network-policy-generator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const r = useMemo(() => generateNetworkPolicy(v), [v]);

  return (
    <ToolPageShell
      slug="cidr-network-policy-generator"
      name="CIDR / Network Policy Allowlist Generator"
      seoTitle="CIDR Calculator + Snowflake Network Policy Generator"
      seoDescription="Merge IP ranges into the fewest CIDRs and generate Snowflake CREATE NETWORK POLICY DDL plus AWS security-group rules, with broad-range and private-IP warnings."
      keywords="cidr calculator, snowflake network policy example, allowed_ip_list, aws security group cidr merge"
      icon={Network}
      intro="Allowlists rot: ranges get pasted in overlapping pieces until nobody can tell what is actually permitted. Paste your IPs and CIDRs and get the merged minimal set, the Snowflake network-policy DDL and the matching AWS security-group rules — with warnings when a range is broader than you probably meant."
      guide={[
        { h: 'Merging is exact, not approximate', p: [
          'CIDR merging here is interval arithmetic: every entry becomes an address range, overlapping and adjacent ranges fuse, and each fused range decomposes into the fewest CIDR blocks. The covered addresses are identical before and after — a /25 plus its neighbouring /25 is exactly a /24, never a superset. That exactness is what makes the output safe to apply: shorter policy, same access.',
          'The warnings cover the ranges that are technically valid and operationally wrong. 0.0.0.0/0 disables the allowlist. Anything broader than a /16 usually means a provider range was pasted instead of an egress IP. Private ranges only match when traffic arrives via PrivateLink or VPN with those source addresses; from the internet Snowflake sees your NAT public IP.',
        ] },
        { h: 'Apply it like you mean it', p: [
          'A network policy is an account-level lock, so rollout order matters more than the DDL. Create the policy, attach it to a single test user, verify login from an allowed and a disallowed network, keep an ACCOUNTADMIN session open throughout, and only then set it on the account. Blocked lists carve exceptions out of allowed ranges — useful for a compromised host inside an otherwise trusted block.',
        ], list: [
          'Allowlist egress IPs (NAT/VPN), not laptop addresses.',
          'IPv6 goes to AWS rules only; Snowflake policies are IPv4.',
          'Host bits set (203.0.113.9/24) are normalised with a warning.',
          'Re-merge after every edit — the minimal set is the reviewable set.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Address ranges</h2>
            <Field label="Policy name" value={v.policyName} onChange={set('policyName')} />
            <label className="block">
              <span className="text-sm font-medium text-ink">Allowed IPs / CIDRs — one per line</span>
              <textarea className={inputCls} rows={8} value={v.allowed} onChange={set('allowed')} spellCheck={false} />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-ink">Blocked IPs / CIDRs (optional)</span>
              <textarea className={inputCls} rows={3} value={v.blocked} onChange={set('blocked')} spellCheck={false} />
            </label>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Merged allowlist</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (
              <>
                <p className="text-sm text-ink-muted">
                  {r.cidrs.length} CIDR(s) covering {r.totalAddresses.toLocaleString()} addresses
                  {r.ipv6.length ? ` · ${r.ipv6.length} IPv6 entr${r.ipv6.length === 1 ? 'y' : 'ies'} (AWS only)` : ''}
                </p>
                <p className="font-mono text-sm text-ink">{r.cidrs.join('  ·  ')}</p>
                {r.warnings?.length > 0 && (
                  <div className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted">
                    <ul className="list-disc space-y-1 pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
                  </div>
                )}
                <h3 className="font-serif text-lg font-semibold text-ink">Snowflake network policy</h3>
                <CodeBlock code={r.snowflake} filename="network_policy.sql" />
                <h3 className="font-serif text-lg font-semibold text-ink">AWS security group (IpPermissions)</h3>
                <CodeBlock code={r.aws} filename="security-group.json" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/tools/access-matrix-auditor', label: 'Access Matrix Auditor', why: 'who can log in is only half the review' },
          { href: '/tools/snowflake-rbac-grant-generator', label: 'Snowflake RBAC Grant Generator', why: 'role grants to pair with the network policy' },
          { href: '/glossary/data-governance', label: 'Data governance (glossary)', why: 'where network controls sit in the stack' },
          { href: '/how-to/how-to-create-row-access-policies-in-snowflake', label: 'Create row access policies in Snowflake', why: 'row-level control after network + role checks' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
