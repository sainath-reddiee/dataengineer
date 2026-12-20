// dbt exposures + semantic model (MetricFlow) YAML generator. Pure, no I/O.
// Emits a skeleton you review — owner, maturity and depends_on wiring are the
// parts people forget, so they are required inputs here, not afterthoughts.

const SNAKE = /^[a-z][a-z0-9_]*$/;
export const EXPOSURE_TYPES = ['dashboard', 'application', 'analysis', 'ml', 'notebook'];
export const MATURITIES = ['high', 'medium', 'low'];
export const AGGREGATIONS = ['sum', 'count', 'count_distinct', 'average', 'min', 'max', 'median', 'percentile'];
export const DIMENSION_TYPES = ['categorical', 'time'];

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const lines = (s) => String(s || '').split('\n').map((l) => l.trim()).filter(Boolean);

export function parseDependsOn(text) {
  // One per line: ref(model) | source(src, table) | bare model name -> ref()
  return lines(text).map((l) => {
    if (/^(ref|source)\s*\(/.test(l)) return l.replace(/\s+/g, ' ');
    return `ref('${l.replace(/^['"]|['"]$/g, '')}')`;
  });
}

export function generateExposuresSemantic(input = {}) {
  const errors = []; const warnings = [];
  const name = String(input.exposureName || '').trim();
  const type = EXPOSURE_TYPES.includes(input.exposureType) ? input.exposureType : 'dashboard';
  const maturity = MATURITIES.includes(input.maturity) ? input.maturity : 'medium';
  const ownerName = String(input.ownerName || '').trim();
  const ownerEmail = String(input.ownerEmail || '').trim();
  const url = String(input.url || '').trim();
  const dependsOn = parseDependsOn(input.dependsOn);
  if (!SNAKE.test(name)) errors.push('Exposure name must be snake_case (e.g. revenue_dashboard).');
  if (!ownerName && !ownerEmail) errors.push('Owner is required — an exposure nobody owns is a dashboard nobody fixes.');
  if (ownerEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ownerEmail)) errors.push('Owner email does not look like an email address.');
  if (!dependsOn.length) errors.push('depends_on needs at least one ref() or source() — otherwise the exposure floats outside the DAG.');
  if (url && !/^https?:\/\//.test(url)) warnings.push('URL should start with https:// — dbt docs renders it as a link.');

  const semanticName = String(input.semanticName || '').trim();
  const semanticModel = String(input.semanticModel || '').trim();
  const wantSemantic = Boolean(semanticName || semanticModel || lines(input.measures).length);
  const entities = lines(input.entities).map((l) => {
    const [n, t] = l.split(':').map((s) => (s || '').trim());
    return { name: n, type: ['primary', 'unique', 'foreign', 'natural'].includes(t) ? t : 'primary', expr: n };
  });
  const dimensions = lines(input.dimensions).map((l) => {
    const parts = l.split(':').map((s) => (s || '').trim());
    return { name: parts[0], type: DIMENSION_TYPES.includes(parts[1]) ? parts[1] : 'categorical', expr: parts[2] || parts[0], grain: parts[3] || '' };
  });
  const measures = lines(input.measures).map((l) => {
    const parts = l.split(':').map((s) => (s || '').trim());
    return { name: parts[0], agg: AGGREGATIONS.includes(parts[1]) ? parts[1] : 'sum', expr: parts[2] || parts[0] };
  });
  if (wantSemantic) {
    if (!SNAKE.test(semanticName)) errors.push('Semantic model name must be snake_case (e.g. orders).');
    if (!semanticModel) errors.push('Semantic model needs the dbt model it sits on (e.g. fct_orders).');
    if (!entities.length) warnings.push('No entities declared — MetricFlow needs a primary entity to join on.');
    if (!measures.length) errors.push('Add at least one measure (name: agg: expr, e.g. revenue: sum: amount).');
    [...entities, ...dimensions, ...measures].forEach((x) => {
      if (!SNAKE.test(x.name || '')) errors.push(`"${x.name}" is not snake_case — MetricFlow names must be.`);
    });
    dimensions.filter((d) => d.type === 'time' && !d.grain).forEach((d) => {
      warnings.push(`Time dimension "${d.name}" has no grain — add one (name: time: expr: day) or MetricFlow defaults may surprise you.`);
    });
  }
  if (errors.length) return { errors, warnings };

  const exposureYaml = [
    'version: 2',
    '',
    'exposures:',
    `  - name: ${name}`,
    `    type: ${type}`,
    `    maturity: ${maturity}`,
    ...(url ? [`    url: ${url}`] : []),
    ...(input.description ? [`    description: ${q(input.description.trim())}`] : []),
    '    owner:',
    ...(ownerName ? [`      name: ${ownerName}`] : []),
    ...(ownerEmail ? [`      email: ${ownerEmail}`] : []),
    '    depends_on:',
    ...dependsOn.map((d) => `      - ${d}`),
  ].join('\n');

  let semanticYaml = '';
  if (wantSemantic) {
    const out = [
      'version: 2',
      '',
      'semantic_models:',
      `  - name: ${semanticName}`,
      `    model: ref('${semanticModel.replace(/^ref\(['"]?|['"]?\)$/g, '')}')`,
      ...(input.semanticDescription ? [`    description: ${q(input.semanticDescription.trim())}`] : []),
    ];
    if (entities.length) {
      out.push('    entities:');
      entities.forEach((e) => out.push(`      - name: ${e.name}`, `        type: ${e.type}`, `        expr: ${e.expr}`));
    }
    if (dimensions.length) {
      out.push('    dimensions:');
      dimensions.forEach((d) => {
        out.push(`      - name: ${d.name}`, `        type: ${d.type}`, `        expr: ${d.expr}`);
        if (d.type === 'time') out.push('        type_params:', `          time_granularity: ${d.grain || 'day'}`);
      });
    }
    out.push('    measures:');
    measures.forEach((m) => out.push(`      - name: ${m.name}`, `        agg: ${m.agg}`, `        expr: ${m.expr}`));
    out.push('', 'metrics:');
    measures.forEach((m) => out.push(
      `  - name: ${m.name}`,
      '    type: simple',
      '    type_params:',
      `      measure: ${m.name}`,
    ));
    semanticYaml = out.join('\n');
  }

  return {
    errors: [], warnings, exposureYaml, semanticYaml,
    combinedYaml: semanticYaml ? `${exposureYaml}\n\n${semanticYaml.split('\n').slice(2).join('\n')}` : exposureYaml,
    notes: [
      'Save exposures in models/exposures.yml (or beside the mart) and semantic models in models/semantic_models.yml — dbt merges every .yml under model-paths.',
      'Run dbt parse after adding: a typo in depends_on fails parse, which is exactly the protection exposures exist for.',
      'Semantic layer metrics here are simple-type skeletons; ratio/cumulative/derived metrics are hand-written on top.',
    ],
  };
}
