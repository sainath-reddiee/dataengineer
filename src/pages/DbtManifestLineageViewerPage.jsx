// src/pages/DbtManifestLineageViewerPage.jsx (Batch T3 · C7)
// Paste-only by design: no file upload control, 5 MB cap, all client-side.
import { useMemo, useState } from 'react';
import { GitBranch } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CopyButton, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { parseManifest, impactOf, manifestToMermaid, SAMPLE_MANIFEST, MANIFEST_MAX_CHARS } from '@/lib/tools/dbtManifest';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Where do I get manifest.json?', a: 'Run dbt compile (or dbt build / dbt docs generate) and take target/manifest.json from your project. It is the full graph dbt itself uses: nodes, sources, exposures, parent_map and child_map. This viewer reads parent_map first and falls back to depends_on.' },
  { q: 'Is my manifest uploaded?', a: 'No — there is deliberately no upload button. You paste the text, it is parsed in this tab, and nothing is sent anywhere. Manifests can reveal table names, schemas and project structure, so they should not travel to random servers. Pastes over ~5 MB are refused so the tab cannot freeze; trim with jq to nodes/sources/parent_map for very large projects.' },
  { q: 'How is this different from dbt docs?', a: 'dbt docs needs a generated site (or dbt Cloud) and shows one node at a time. This gives you the whole graph as a list, orphan and cycle checks, and a downstream impact list for any node — the answer to "what breaks if I change this model?" without standing up docs.' },
  { q: 'What counts as an orphan here?', a: 'A node with no parents and no children that is not a source or seed. Sometimes that is a deliberate standalone export; often it is a model nobody references any more, still burning warehouse credits every run.' },
  { q: 'Does it show column-level lineage?', a: 'No, and it will not pretend to. The manifest records columns per node but not column-to-column edges (that needs SQL parsing of compiled code). Node columns are listed in the graph data; edges are model/source/test/exposure level.' },
  { q: 'Why paste instead of drag-and-drop?', a: 'Paste keeps the privacy story absolute: no file handle, no upload, nothing to intercept. For a 5 MB cap, copy-paste from your editor is also faster than a file picker.' },
];

const PRESETS = [
  { label: 'Sample shop project', v: { text: SAMPLE_MANIFEST, focus: 'model.shop_analytics.stg_orders', direction: 'downstream', depth: '10', filter: '' } },
  { label: 'Impact of dim_customers', v: { text: SAMPLE_MANIFEST, focus: 'model.shop_analytics.dim_customers', direction: 'downstream', depth: '10', filter: '' } },
  { label: 'Upstream of the dashboard', v: { text: SAMPLE_MANIFEST, focus: 'exposure.shop_analytics.revenue_dashboard', direction: 'upstream', depth: '10', filter: '' } },
];

export default function DbtManifestLineageViewerPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('dbt-manifest-lineage-viewer', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const g = useMemo(() => parseManifest(v.text), [v.text]);
  const focus = !g.errors?.length && g.nodes.some((n) => n.id === v.focus) ? v.focus : (!g.errors?.length ? g.nodes[0]?.id : '');
  const impact = useMemo(
    () => (focus ? impactOf(g, focus, { direction: v.direction, maxDepth: Math.max(1, Number(v.depth) || 10) }) : null),
    [g, focus, v.direction, v.depth],
  );
  const shownNodes = !g.errors?.length
    ? g.nodes.filter((n) => !v.filter || `${n.name} ${n.resourceType} ${n.id}`.toLowerCase().includes(v.filter.toLowerCase()))
    : [];
  const mermaid = !g.errors?.length ? manifestToMermaid(g, { focusId: focus }) : '';
  const summary = g.errors?.length ? '' : `dbt manifest${g.projectName ? ` (${g.projectName})` : ''}: ${g.stats.nodes} nodes, ${g.stats.edges} edges, ${g.stats.orphans} orphans. ${focus} ${v.direction} impact: ${impact?.count ?? 0} node(s).`;

  return (
    <ToolPageShell
      slug="dbt-manifest-lineage-viewer"
      name="dbt Manifest Lineage Viewer"
      seoTitle="dbt Manifest Lineage Viewer — Impact Analysis Without dbt Cloud"
      seoDescription="Paste target/manifest.json (no upload, 5 MB cap) to list the full dbt graph, find orphans and cycles, and get upstream/downstream impact for any model, source or exposure."
      keywords="dbt manifest lineage viewer, dbt lineage without dbt cloud, manifest.json impact analysis, dbt downstream models"
      icon={GitBranch}
      intro="What breaks if you change this model? The answer is already in target/manifest.json — you just need something to read it. Paste it here (no upload, ever) for the full graph list, orphan and cycle checks, and upstream/downstream impact for any node."
      guide={[
        { h: 'The manifest is the graph', p: [
          'Every dbt compile writes target/manifest.json: every model, source, seed, snapshot, test and exposure, plus parent_map and child_map edges between them. dbt docs renders it one node at a time; dbt Cloud sells you the explorer. But the raw graph answers the operational questions directly — blast radius of a change, models nothing references, tests attached to a mart, exposures downstream of a source you are about to rename.',
          'This viewer parses that file in your browser. Pick a focus node and a direction: downstream is impact analysis before a change, upstream is provenance when a number looks wrong. Depth caps the walk so a hub model does not list the entire project when you only care about direct neighbours.',
        ] },
        { h: 'Privacy and size, stated plainly', p: [
          'There is no file-upload control on this page, on purpose. A manifest names your tables, schemas and project layout; pasting into a client-side parser keeps it on your machine. The 5 MB cap exists because a 200 MB manifest would freeze the tab — for projects that large, trim first with jq (keep nodes, sources, exposures, parent_map) or use dbt docs locally.',
        ], list: [
          'Orphan model: no parents, no children — candidate for deletion.',
          'Cycle reported: a real manifest is a DAG; a cycle means a hand-edited or corrupted file.',
          'Exposure downstream of your change: someone\'s dashboard is in the blast radius.',
          'Column lineage is not in the manifest — anyone claiming it from this file alone is guessing.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Paste manifest.json</h2>
            <label className="block">
              <span className="text-sm font-medium text-ink">target/manifest.json contents (paste only — no upload)</span>
              <textarea className={`${inputCls} font-mono`} rows={14} value={v.text} onChange={set('text')} spellCheck={false} />
              <span className="mt-0.5 block text-xs text-ink-faint">{v.text.length.toLocaleString()} / {MANIFEST_MAX_CHARS.toLocaleString()} chars</span>
            </label>
            {!g.errors?.length && (
              <div className="grid grid-cols-2 gap-3">
                <SelectField label="Focus node" value={focus} onChange={set('focus')}>
                  {g.nodes.map((n) => <option key={n.id} value={n.id}>{n.name} ({n.resourceType})</option>)}
                </SelectField>
                <SelectField label="Direction" value={v.direction} onChange={set('direction')}>
                  <option value="downstream">Downstream (impact)</option>
                  <option value="upstream">Upstream (provenance)</option>
                </SelectField>
                <Field label="Max depth" type="number" min="1" max="50" value={v.depth} onChange={set('depth')} />
                <Field label="Filter graph list" value={v.filter} onChange={set('filter')} placeholder="fct, source, test…" />
              </div>
            )}
            <PrivacyNote>Parsed in this tab only. No upload control exists on this page — your manifest never leaves the browser.</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Graph &amp; impact</h2>
            <ErrorBox errors={g.errors} />
            {!g.errors?.length && (
              <>
                <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                  <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">{g.projectName || 'dbt project'}{g.dbtVersion ? ` · dbt ${g.dbtVersion}` : ''}</div>
                  <div className="font-serif text-4xl font-semibold text-ink">{g.stats.nodes} nodes · {g.stats.edges} edges</div>
                  <p className="mt-1 text-sm text-ink-muted">
                    {Object.entries(g.byType).map(([t, n]) => `${n} ${t}`).join(' · ')} · {g.stats.roots} roots · {g.stats.leaves} leaves
                    {g.orphans.length ? ` · orphans: ${g.orphans.map((id) => id.split('.').pop()).join(', ')}` : ' · no orphans'}
                    {g.cycles.length ? ` · ${g.cycles.length} cycle edge(s)!` : ''}
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-ink">{v.direction === 'downstream' ? 'Downstream impact' : 'Upstream provenance'} of {focus.split('.').pop()} ({impact?.count ?? 0})</h3>
                  <ul className="mt-1 max-h-56 space-y-1 overflow-auto text-sm text-ink-muted">
                    {impact?.impacted.map((n) => (
                      <li key={n.id} className="font-mono text-xs">{'  '.repeat(Math.min(n.depth - 1, 6))}↳ {n.name} <span className="text-ink-faint">({n.resourceType}, depth {n.depth})</span></li>
                    ))}
                    {!impact?.count && <li>Nothing {v.direction} within depth {v.depth}.</li>}
                  </ul>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-ink">Graph list ({shownNodes.length} shown)</h3>
                  <ul className="mt-1 max-h-64 space-y-1 overflow-auto text-sm text-ink-muted">
                    {shownNodes.slice(0, 200).map((n) => (
                      <li key={n.id} className="font-mono text-xs">
                        {n.name} <span className="text-ink-faint">[{n.resourceType}{n.materialized ? ` · ${n.materialized}` : ''}] ← {(g.parents.get(n.id) || []).map((p) => p.split('.').pop()).join(', ') || '—'}</span>
                      </li>
                    ))}
                    {shownNodes.length > 200 && <li>…and {shownNodes.length - 200} more (filter to narrow).</li>}
                  </ul>
                </div>
                <CodeBlock code={mermaid} filename="lineage.mmd" />
                <CopyButton text={summary} label="Copy impact summary" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/tools/sql-lineage-extractor', label: 'SQL Lineage Extractor', why: 'column-level lineage from raw SQL, where the manifest stops' },
          { href: '/tools/dbt-selection-syntax-builder', label: 'dbt Selection Syntax Builder', why: 'turn this impact list into a --select expression' },
          { href: '/glossary/data-lineage', label: 'Data lineage (glossary)', why: 'the concept behind the graph' },
          { href: '/how-to/how-to-generate-and-host-dbt-docs', label: 'Generate and host dbt docs', why: 'when you do want the full docs site' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
