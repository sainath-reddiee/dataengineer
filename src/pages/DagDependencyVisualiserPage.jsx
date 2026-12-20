// src/pages/DagDependencyVisualiserPage.jsx (Batch T4 · D7)
// Static text parse only — the pasted Python is never executed or imported.
import { useMemo, useState } from 'react';
import { Workflow } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Presets, ErrorBox, CopyButton, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { parseDagDependencies, SAMPLE_DAG } from '@/lib/tools/dagVisualiser';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Does this run my DAG code?', a: 'Never. It is a static text parser: it recognises task_id="..." assignments, @task functions, >> and << chains, [a, b] >> c lists, set_upstream/set_downstream and chain(). Your Python is not executed, imported or sent anywhere — which is also why dynamic construction is reported as unseen rather than guessed.' },
  { q: 'What will it miss?', a: 'Tasks built in loops, dynamic task mapping (.expand()), task IDs computed from variables or config, and dependencies wired through helper functions in other files. The parser warns when it sees .expand() or loop-built operators. For those DAGs, airflow dags show / the UI graph view is the authority.' },
  { q: 'What is an orphan task?', a: 'A task with no upstream and no downstream in a multi-task DAG. Sometimes deliberate (an independent cleanup), often a forgotten >> that means the task runs whenever, racing the pipeline it was meant to follow. The sample preset has one on purpose.' },
  { q: 'How are layers computed?', a: 'Longest-path layering from the roots: layer 0 has no dependencies, and each task sits one layer below its deepest parent. It is the same mental model as the Airflow graph view columns — tasks in one layer can run in parallel, subject to pools and worker slots.' },
  { q: 'Can I export the graph?', a: 'Yes — Mermaid graph LR code is generated for docs, PRs and design reviews. Paste it into any Mermaid renderer (GitHub markdown supports it natively).' },
  { q: 'Why paste code into a web page at all — is that safe?', a: 'Here, yes: parsing is client-side string matching, nothing leaves the tab, and nothing executes. As a habit, still check for hardcoded secrets in DAG code before pasting it anywhere — that is a code-review finding in its own right.' },
];

const PRESETS = [
  { label: 'TaskFlow pipeline (1 orphan)', v: { code: SAMPLE_DAG } },
  { label: 'Classic operators + set_downstream', v: { code: `from airflow import DAG\nfrom airflow.operators.bash import BashOperator\n\nwith DAG("etl", schedule="@hourly") as dag:\n    extract = BashOperator(task_id="extract", bash_command="run_extract.sh")\n    load_a = BashOperator(task_id="load_a", bash_command="load_a.sh")\n    load_b = BashOperator(task_id="load_b", bash_command="load_b.sh")\n    check = BashOperator(task_id="check", bash_command="check.sh")\n\n    extract.set_downstream([load_a, load_b])\n    [load_a, load_b] >> check\n` } },
  { label: 'Cycle (broken DAG)', v: { code: `a = EmptyOperator(task_id="a")\nb = EmptyOperator(task_id="b")\nc = EmptyOperator(task_id="c")\n\na >> b >> c >> a\n` } },
];

export default function DagDependencyVisualiserPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('dag-dependency-visualiser', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const r = useMemo(() => parseDagDependencies(v.code), [v.code]);
  const summary = r.errors?.length ? '' : `DAG graph: ${r.stats.tasks} tasks, ${r.stats.edges} dependencies, ${r.stats.layers} layers. Roots: ${r.roots.join(', ')}.${r.orphans.length ? ` Orphans: ${r.orphans.join(', ')}.` : ''}`;

  return (
    <ToolPageShell
      slug="dag-dependency-visualiser"
      name="DAG Dependency Visualiser"
      seoTitle="Airflow DAG Dependency Visualiser — Static Parse, Never Executed"
      seoDescription="Paste Airflow DAG Python to list tasks, dependencies, layers, orphans and cycles, with Mermaid export. Static text parse only — your code is never executed or uploaded."
      keywords="visualise airflow dag dependencies, airflow dag graph from code, dag orphan tasks, mermaid airflow dag"
      icon={Workflow}
      intro="Reviewing a DAG in a PR, or inheriting one with no docs? Paste the Python and get the task graph — layers, roots, orphans, cycles — from a static parse that never executes a line of it."
      guide={[
        { h: 'Static parse, stated as a feature', p: [
          'Tools that import your DAG to draw it execute arbitrary code with your credentials in scope. This one reads text: task_id assignments, @task functions, >> / << chains including list operands, set_upstream/set_downstream and chain(). That covers the overwhelming majority of hand-written DAGs, runs instantly, and is safe to point at code you do not trust yet.',
          'The trade-off is honesty about dynamics. Loop-built tasks, .expand() mapping and computed task IDs are invisible to static parsing — the tool warns when it sees those patterns instead of drawing a confident, incomplete graph. When it warns, believe the Airflow UI graph view over this page.',
        ] },
        { h: 'Reading the output', p: [
          'Layers are longest-path columns from the roots: everything in one layer can run in parallel. Roots with no dependencies start immediately — check that is intended. Orphans deserve a direct question in review. A cycle means Airflow will refuse to load the DAG at all, and finding it here beats finding it in scheduler logs.',
        ], list: [
          'Orphan: independent branch, or a forgotten >> ? Ask in review.',
          'Wide layer + small pool = queueing, not parallelism. Check pool slots.',
          'Deep chain of tiny tasks: scheduler overhead may dominate runtime.',
          'Mermaid export drops straight into GitHub PR descriptions.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">DAG Python</h2>
            <label className="block">
              <span className="text-sm font-medium text-ink">Paste DAG code (static parse only — never executed)</span>
              <textarea className={`${inputCls} font-mono`} rows={22} value={v.code} onChange={(e) => setV({ code: e.target.value })} spellCheck={false} />
            </label>
            <PrivacyNote>Parsed as text in this tab. Not executed, not imported, not uploaded.</PrivacyNote>
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">Dependency graph</h2>
            <ErrorBox errors={r.errors} />
            {r.warnings?.length > 0 && (
              <ul className="list-disc space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-4 pl-8 text-sm text-amber-800">
                {r.warnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
            )}
            {!r.errors?.length && (
              <>
                <div className="rounded-xl border border-rust-200 bg-rust-50 p-4">
                  <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Graph</div>
                  <div className="font-serif text-4xl font-semibold text-ink">{r.stats.tasks} tasks · {r.stats.edges} edges</div>
                  <p className="mt-1 text-sm text-ink-muted">{r.verdict}</p>
                </div>
                <div className="space-y-2">
                  {r.layers.map((layer, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Layer {i}</span>
                      {layer.map((n) => (
                        <span key={n} className={`rounded-lg border px-2 py-1 font-mono text-xs ${r.orphans.includes(n) ? 'border-rust-400 bg-rust-50 text-rust-700' : 'border-paper-600 bg-paper text-ink'}`}>{n}</span>
                      ))}
                    </div>
                  ))}
                </div>
                <ul className="max-h-48 space-y-1 overflow-auto text-sm text-ink-muted">
                  {r.edges.map((e) => <li key={`${e.from}-${e.to}`} className="font-mono text-xs">{e.from} → {e.to}</li>)}
                  {!r.edges.length && <li>No dependencies found — every task is independent.</li>}
                </ul>
                <CodeBlock code={r.mermaid} filename="dag.mmd" />
                <CopyButton text={summary} label="Copy graph summary" />
              </>
            )}
          </div>
        </div>
        <RelatedLinks links={[
          { href: '/tools/airflow-dag-generator', label: 'Airflow DAG Generator', why: 'generate a DAG, then visualise what you generated' },
          { href: '/glossary/dag', label: 'DAG (glossary)', why: 'the directed acyclic graph idea itself' },
          { href: '/errors/airflow-dag-cycle-detected', label: 'Airflow DAG cycle detected error', why: 'when the cycle reaches the scheduler' },
          { href: '/how-to/how-to-organise-tasks-with-task-groups-in-airflow', label: 'Organise tasks with TaskGroups', why: 'when the flat graph gets unreadable' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
