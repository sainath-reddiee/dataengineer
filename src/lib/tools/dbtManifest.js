// dbt manifest.json lineage engine. Pure functions, no I/O, no upload.
// Paste-based by design: the file never leaves the browser. Size-capped so a
// 200 MB manifest cannot freeze the tab.
export const MANIFEST_MAX_CHARS = 5 * 1024 * 1024; // ~5 MB of JSON text

function nodeLabel(id, node) {
  return node?.name || id.split('.').pop() || id;
}

export function parseManifest(text) {
  const raw = String(text ?? '');
  if (!raw.trim()) return { errors: ['Paste manifest.json contents, or load the sample.'] };
  if (raw.length > MANIFEST_MAX_CHARS) {
    return { errors: [`Manifest is ${(raw.length / 1048576).toFixed(1)} MB of text — over the 5 MB in-browser cap. Trim it first (jq to keep nodes/sources/parent_map/child_map), or use dbt docs locally for very large projects.`] };
  }
  let data;
  try { data = JSON.parse(raw); } catch (e) {
    return { errors: [`Not valid JSON: ${e.message}. Copy the whole target/manifest.json file, not a console excerpt.`] };
  }
  const nodesRaw = data.nodes || {};
  const sourcesRaw = data.sources || {};
  const exposuresRaw = data.exposures || {};
  const all = { ...sourcesRaw, ...nodesRaw, ...exposuresRaw };
  const ids = Object.keys(all);
  if (!ids.length) return { errors: ['No nodes/sources found — is this really a dbt manifest.json (target/manifest.json after dbt compile)?'] };

  const nodes = ids.map((id) => {
    const n = all[id] || {};
    return {
      id,
      name: nodeLabel(id, n),
      resourceType: n.resource_type || id.split('.')[0] || 'unknown',
      packageName: n.package_name || '',
      path: n.original_file_path || n.path || '',
      materialized: n.config?.materialized || '',
      tags: n.config?.tags || n.tags || [],
      description: n.description || '',
      columns: n.columns ? Object.keys(n.columns) : [],
    };
  });
  const idSet = new Set(ids);

  // Edges: prefer parent_map/child_map, fall back to depends_on.nodes.
  const edgeSet = new Set();
  const addEdge = (from, to) => { if (idSet.has(from) && idSet.has(to) && from !== to) edgeSet.add(`${from}->${to}`); };
  if (data.parent_map && typeof data.parent_map === 'object') {
    for (const [child, parents] of Object.entries(data.parent_map)) (parents || []).forEach((p) => addEdge(p, child));
  }
  if (!edgeSet.size) {
    for (const id of ids) (all[id]?.depends_on?.nodes || []).forEach((p) => addEdge(p, id));
  }
  const edges = [...edgeSet].map((e) => { const [from, to] = e.split('->'); return { from, to }; });

  const parents = new Map(ids.map((id) => [id, []]));
  const children = new Map(ids.map((id) => [id, []]));
  edges.forEach(({ from, to }) => { children.get(from).push(to); parents.get(to).push(from); });

  const byType = {};
  nodes.forEach((n) => { byType[n.resourceType] = (byType[n.resourceType] || 0) + 1; });
  const roots = ids.filter((id) => parents.get(id).length === 0);
  const leaves = ids.filter((id) => children.get(id).length === 0);
  const orphans = ids.filter((id) => parents.get(id).length === 0 && children.get(id).length === 0
    && !['source', 'seed'].includes(all[id]?.resource_type));

  // Cycle check (iterative DFS colouring) — a real manifest should be a DAG.
  const state = new Map(); const cycles = [];
  for (const start of ids) {
    if (state.has(start)) continue;
    const stack = [[start, 0]];
    while (stack.length) {
      const [id, idx] = stack[stack.length - 1];
      if (idx === 0) {
        if (state.get(id) === 'done') { stack.pop(); continue; }
        state.set(id, 'open');
      }
      const kids = children.get(id) || [];
      if (idx < kids.length) {
        stack[stack.length - 1][1] += 1;
        const kid = kids[idx];
        if (state.get(kid) === 'open') cycles.push([id, kid]);
        else if (!state.has(kid)) stack.push([kid, 0]);
      } else { state.set(id, 'done'); stack.pop(); }
    }
  }

  return {
    errors: [], nodes, edges, parents, children, byType, roots, leaves, orphans, cycles,
    projectName: data.metadata?.project_name || '',
    dbtVersion: data.metadata?.dbt_version || '',
    stats: { nodes: nodes.length, edges: edges.length, roots: roots.length, leaves: leaves.length, orphans: orphans.length },
  };
}

export function impactOf(graph, nodeId, { direction = 'downstream', maxDepth = 10 } = {}) {
  if (!graph || graph.errors?.length) return { errors: graph?.errors || ['Parse a manifest first.'] };
  if (!graph.parents.has(nodeId)) return { errors: [`Node "${nodeId}" is not in this manifest.`] };
  const adj = direction === 'upstream' ? graph.parents : graph.children;
  const seen = new Map([[nodeId, 0]]);
  let frontier = [nodeId];
  for (let depth = 1; depth <= maxDepth && frontier.length; depth += 1) {
    const next = [];
    for (const id of frontier) {
      for (const nb of adj.get(id) || []) {
        if (!seen.has(nb)) { seen.set(nb, depth); next.push(nb); }
      }
    }
    frontier = next;
  }
  const nameOf = new Map(graph.nodes.map((n) => [n.id, n]));
  const impacted = [...seen.entries()]
    .filter(([id]) => id !== nodeId)
    .map(([id, depth]) => ({ id, depth, name: nameOf.get(id)?.name || id, resourceType: nameOf.get(id)?.resourceType || '' }))
    .sort((a, b) => a.depth - b.depth || a.name.localeCompare(b.name));
  return { errors: [], nodeId, direction, impacted, count: impacted.length, truncated: frontier.length > 0 };
}

export function manifestToMermaid(graph, { focusId = '', maxEdges = 120 } = {}) {
  if (!graph || graph.errors?.length) return '';
  const safe = (id) => id.replace(/[^A-Za-z0-9_]/g, '_');
  const nameOf = new Map(graph.nodes.map((n) => [n.id, n.name]));
  let edges = graph.edges;
  if (focusId) {
    const keep = new Set([focusId]);
    [...impactOf(graph, focusId, { direction: 'downstream' }).impacted,
     ...impactOf(graph, focusId, { direction: 'upstream' }).impacted].forEach((n) => keep.add(n.id));
    edges = edges.filter((e) => keep.has(e.from) && keep.has(e.to));
  }
  const shown = edges.slice(0, maxEdges);
  const lines = ['graph LR'];
  shown.forEach(({ from, to }) => lines.push(`  ${safe(from)}["${nameOf.get(from) || from}"] --> ${safe(to)}["${nameOf.get(to) || to}"]`));
  if (edges.length > shown.length) lines.push(`  %% ${edges.length - shown.length} more edges not shown (cap ${maxEdges})`);
  return lines.join('\n');
}

export const SAMPLE_MANIFEST = JSON.stringify({
  metadata: { project_name: 'shop_analytics', dbt_version: '1.8.0' },
  nodes: {
    'model.shop_analytics.stg_orders': { name: 'stg_orders', resource_type: 'model', package_name: 'shop_analytics', original_file_path: 'models/staging/stg_orders.sql', config: { materialized: 'view', tags: ['staging'] }, depends_on: { nodes: ['source.shop_analytics.shopify_raw.orders'] }, columns: { order_id: {}, customer_id: {}, amount: {} } },
    'model.shop_analytics.stg_customers': { name: 'stg_customers', resource_type: 'model', package_name: 'shop_analytics', original_file_path: 'models/staging/stg_customers.sql', config: { materialized: 'view', tags: ['staging'] }, depends_on: { nodes: ['source.shop_analytics.shopify_raw.customers'] }, columns: { customer_id: {}, email: {} } },
    'model.shop_analytics.int_order_lines': { name: 'int_order_lines', resource_type: 'model', package_name: 'shop_analytics', original_file_path: 'models/intermediate/int_order_lines.sql', config: { materialized: 'ephemeral' }, depends_on: { nodes: ['model.shop_analytics.stg_orders'] }, columns: { order_id: {}, line_amount: {} } },
    'model.shop_analytics.fct_orders': { name: 'fct_orders', resource_type: 'model', package_name: 'shop_analytics', original_file_path: 'models/marts/fct_orders.sql', config: { materialized: 'incremental', tags: ['marts', 'finance'] }, description: 'One row per order line.', depends_on: { nodes: ['model.shop_analytics.int_order_lines', 'model.shop_analytics.dim_customers'] }, columns: { order_id: {}, customer_id: {}, amount: {} } },
    'model.shop_analytics.dim_customers': { name: 'dim_customers', resource_type: 'model', package_name: 'shop_analytics', original_file_path: 'models/marts/dim_customers.sql', config: { materialized: 'table', tags: ['marts'] }, depends_on: { nodes: ['model.shop_analytics.stg_customers'] }, columns: { customer_id: {}, email: {} } },
    'model.shop_analytics.rpt_daily_revenue': { name: 'rpt_daily_revenue', resource_type: 'model', package_name: 'shop_analytics', original_file_path: 'models/marts/rpt_daily_revenue.sql', config: { materialized: 'table' }, depends_on: { nodes: ['model.shop_analytics.fct_orders'] }, columns: { order_date: {}, revenue: {} } },
    'test.shop_analytics.unique_fct_orders_order_id': { name: 'unique_fct_orders_order_id', resource_type: 'test', package_name: 'shop_analytics', depends_on: { nodes: ['model.shop_analytics.fct_orders'] } },
    'model.shop_analytics.legacy_export': { name: 'legacy_export', resource_type: 'model', package_name: 'shop_analytics', original_file_path: 'models/legacy/legacy_export.sql', config: { materialized: 'table' }, depends_on: { nodes: [] } },
  },
  sources: {
    'source.shop_analytics.shopify_raw.orders': { name: 'orders', resource_type: 'source', package_name: 'shop_analytics', source_name: 'shopify_raw' },
    'source.shop_analytics.shopify_raw.customers': { name: 'customers', resource_type: 'source', package_name: 'shop_analytics', source_name: 'shopify_raw' },
  },
  exposures: {
    'exposure.shop_analytics.revenue_dashboard': { name: 'revenue_dashboard', resource_type: 'exposure', package_name: 'shop_analytics', depends_on: { nodes: ['model.shop_analytics.rpt_daily_revenue'] } },
  },
  parent_map: {
    'model.shop_analytics.stg_orders': ['source.shop_analytics.shopify_raw.orders'],
    'model.shop_analytics.stg_customers': ['source.shop_analytics.shopify_raw.customers'],
    'model.shop_analytics.int_order_lines': ['model.shop_analytics.stg_orders'],
    'model.shop_analytics.dim_customers': ['model.shop_analytics.stg_customers'],
    'model.shop_analytics.fct_orders': ['model.shop_analytics.int_order_lines', 'model.shop_analytics.dim_customers'],
    'model.shop_analytics.rpt_daily_revenue': ['model.shop_analytics.fct_orders'],
    'test.shop_analytics.unique_fct_orders_order_id': ['model.shop_analytics.fct_orders'],
    'exposure.shop_analytics.revenue_dashboard': ['model.shop_analytics.rpt_daily_revenue'],
    'model.shop_analytics.legacy_export': [],
  },
}, null, 2);
