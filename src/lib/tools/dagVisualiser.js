// Airflow DAG dependency visualiser — STATIC TEXT PARSE ONLY.
// This never executes, imports or evaluates the pasted Python. It recognises
// task_id=..., @task functions, >> / << chains, set_upstream/set_downstream,
// chain() and [a, b] >> c lists. Anything dynamic (loops building tasks,
// .expand(), variables computed at runtime) is reported as unseen, not guessed.
export const DAG_MAX_CHARS = 200000;

function stripCommentsAndStrings(src) {
  // Replace string contents with '' but keep task_id values separately.
  let out = ''; let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '#') { while (i < src.length && src[i] !== '\n') i += 1; continue; }
    if (c === '"' || c === "'") {
      const triple = src.startsWith(c.repeat(3), i);
      const quote = triple ? c.repeat(3) : c;
      let j = i + quote.length;
      while (j < src.length && !src.startsWith(quote, j)) { if (src[j] === '\\') j += 1; j += 1; }
      out += "''"; i = j + quote.length; continue;
    }
    out += c; i += 1;
  }
  return out;
}

export function parseDagDependencies(code) {
  const raw = String(code ?? '');
  if (!raw.trim()) return { errors: ['Paste DAG Python code, or load a preset. Static parse only — nothing is executed.'] };
  if (raw.length > DAG_MAX_CHARS) return { errors: [`Input is ${raw.length.toLocaleString()} chars — over the ${DAG_MAX_CHARS.toLocaleString()} static-parse cap. Paste one DAG file at a time.`] };
  const warnings = [];

  // 1) var -> task_id from assignments:  extract = PythonOperator(task_id="extract", ...)
  const varToTask = new Map();
  const taskIds = new Set();
  const assignRe = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*[A-Za-z_][\w.]*\s*\(([^)]*?)task_id\s*=\s*['"]([^'"]+)['"]/gms;
  let m;
  while ((m = assignRe.exec(raw))) { varToTask.set(m[1], m[3]); taskIds.add(m[3]); }
  // task_id without assignment (inside TaskGroup / list)
  const anyTaskRe = /task_id\s*=\s*['"]([^'"]+)['"]/g;
  while ((m = anyTaskRe.exec(raw))) taskIds.add(m[1]);
  // 2) TaskFlow: @task ... def name(  and  name = task_fn()
  const taskFnRe = /@task(?:\([^)]*\))?\s*\n\s*def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/g;
  const taskFns = new Set();
  while ((m = taskFnRe.exec(raw))) { taskFns.add(m[1]); taskIds.add(m[1]); varToTask.set(m[1], m[1]); }
  const callAssignRe = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([A-Za-z_][A-Za-z0-9_]*)\s*\(/gm;
  while ((m = callAssignRe.exec(raw))) {
    if (taskFns.has(m[2]) && !varToTask.has(m[1])) { varToTask.set(m[1], m[2]); }
  }
  if (/\.expand\s*\(/.test(raw)) warnings.push('Dynamic task mapping (.expand) detected — mapped task instances are created at runtime; this static graph shows the unmapped task only.');
  if (/for\s+.+\s+in\s+.+:\s*\n(?:\s+.+\n)*?\s+.*Operator\s*\(/m.test(raw)) warnings.push('Tasks appear to be built in a loop — loop-generated tasks cannot be enumerated statically and may be missing below.');

  const clean = stripCommentsAndStrings(raw);
  const resolve = (name) => varToTask.get(name) || (taskIds.has(name) ? name : null);
  const edgeSet = new Set(); const unknown = new Set();
  const addEdge = (a, b) => { if (a && b && a !== b) edgeSet.add(`${a}->${b}`); };

  // 3) >> and << chains, incl. [a, b] >> c and a >> [b, c]
  const operand = String.raw`(?:\[[^\]]*\]|[A-Za-z_][A-Za-z0-9_]*)`;
  const chainRe = new RegExp(`${operand}(?:\\s*(?:>>|<<)\\s*${operand})+`, 'g');
  const namesIn = (s) => s.replace(/[\[\]]/g, ' ').split(',').map((x) => x.trim()).filter(Boolean);
  while ((m = chainRe.exec(clean))) {
    const parts = m[0].split(/\s*(>>|<<)\s*/);
    // parts: operand, op, operand, op, operand...
    for (let i = 0; i + 2 < parts.length; i += 2) {
      const left = namesIn(parts[i]).map((n) => { const r = resolve(n); if (!r) unknown.add(n); return r; }).filter(Boolean);
      const right = namesIn(parts[i + 2]).map((n) => { const r = resolve(n); if (!r) unknown.add(n); return r; }).filter(Boolean);
      const op = parts[i + 1];
      left.forEach((a) => right.forEach((b) => (op === '>>' ? addEdge(a, b) : addEdge(b, a))));
    }
  }
  // 4) set_upstream / set_downstream
  const setRe = /([A-Za-z_][A-Za-z0-9_]*)\.(set_upstream|set_downstream)\s*\(\s*(\[[^\]]*\]|[A-Za-z_][A-Za-z0-9_]*)\s*\)/g;
  while ((m = setRe.exec(clean))) {
    const self = resolve(m[1]); if (!self) { unknown.add(m[1]); continue; }
    namesIn(m[3]).forEach((n) => {
      const other = resolve(n); if (!other) { unknown.add(n); return; }
      if (m[2] === 'set_downstream') addEdge(self, other); else addEdge(other, self);
    });
  }
  // 5) chain(a, b, c)
  const chainFnRe = /\bchain\s*\(([^)]*)\)/g;
  while ((m = chainFnRe.exec(clean))) {
    const names = namesIn(m[1]).map(resolve).filter(Boolean);
    for (let i = 0; i + 1 < names.length; i += 1) addEdge(names[i], names[i + 1]);
  }

  if (!taskIds.size) {
    return { errors: ['No tasks found. This parser looks for task_id="..." and @task functions — dynamic construction is invisible to static parsing, by design.'], warnings };
  }
  const nodes = [...taskIds].sort();
  const edges = [...edgeSet].map((e) => { const [from, to] = e.split('->'); return { from, to }; })
    .sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
  const parents = new Map(nodes.map((n) => [n, []]));
  const children = new Map(nodes.map((n) => [n, []]));
  edges.forEach(({ from, to }) => { children.get(from)?.push(to); parents.get(to)?.push(from); });
  const roots = nodes.filter((n) => !parents.get(n).length);
  const leaves = nodes.filter((n) => !children.get(n).length);
  const orphans = nodes.filter((n) => !parents.get(n).length && !children.get(n).length && nodes.length > 1);

  // Topological layers + cycle detection (Kahn)
  const indeg = new Map(nodes.map((n) => [n, parents.get(n).length]));
  const layerOf = new Map(roots.map((n) => [n, 0]));
  const queue = [...roots]; const seenOrder = [];
  while (queue.length) {
    const n = queue.shift(); seenOrder.push(n);
    for (const kid of children.get(n)) {
      layerOf.set(kid, Math.max(layerOf.get(kid) ?? 0, (layerOf.get(n) ?? 0) + 1));
      indeg.set(kid, indeg.get(kid) - 1);
      if (indeg.get(kid) === 0) queue.push(kid);
    }
  }
  const cyclic = nodes.filter((n) => !seenOrder.includes(n));
  const maxLayer = Math.max(0, ...layerOf.values());
  const layers = Array.from({ length: maxLayer + 1 }, (_, i) => nodes.filter((n) => layerOf.get(n) === i));
  if (cyclic.length) warnings.push(`Cycle detected involving: ${cyclic.join(', ')} — Airflow refuses to load a cyclic DAG.`);
  if (orphans.length) warnings.push(`Orphan task(s) with no dependencies: ${orphans.join(', ')} — intentional (independent branch) or a forgotten >> ?`);
  if (unknown.size) warnings.push(`Names in dependency expressions that are not known tasks (ignored): ${[...unknown].join(', ')}.`);

  const safe = (id) => id.replace(/[^A-Za-z0-9_]/g, '_');
  const mermaid = ['graph LR', ...edges.map(({ from, to }) => `  ${safe(from)}["${from}"] --> ${safe(to)}["${to}"]`),
    ...orphans.map((n) => `  ${safe(n)}["${n}"]`)].join('\n');

  return {
    errors: [], warnings, nodes, edges, roots, leaves, orphans, cyclic, layers, mermaid,
    stats: { tasks: nodes.length, edges: edges.length, layers: layers.length },
    verdict: cyclic.length
      ? 'Cycle found — fix it before Airflow does it for you at parse time.'
      : `${nodes.length} tasks, ${edges.length} dependencies, ${layers.length} layer(s) deep. Roots: ${roots.join(', ') || 'none'}.`,
  };
}

export const SAMPLE_DAG = `from airflow.decorators import dag, task
from airflow.operators.python import PythonOperator
from airflow.operators.empty import EmptyOperator
import pendulum

@dag(schedule="@daily", start_date=pendulum.datetime(2026, 12, 1), catchup=False)
def shop_pipeline():
    start = EmptyOperator(task_id="start")

    @task
    def extract_orders():
        ...

    @task
    def extract_customers():
        ...

    transform = PythonOperator(task_id="transform", python_callable=run_transform)
    quality = PythonOperator(task_id="quality_checks", python_callable=run_checks)
    publish = PythonOperator(task_id="publish_marts", python_callable=publish)
    notify = PythonOperator(task_id="notify_slack", python_callable=notify)
    legacy_cleanup = PythonOperator(task_id="legacy_cleanup", python_callable=cleanup)

    orders = extract_orders()
    customers = extract_customers()

    start >> [orders, customers] >> transform >> quality >> publish >> notify

shop_pipeline()
`;
