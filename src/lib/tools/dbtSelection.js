// C5 — dbt Selection Syntax Builder.
// Builds `dbt <command> --select ...` from method/value/graph-operator
// parts and reads it back in plain English. Pure logic, no React/DOM.
//
// Syntax facts encoded here (dbt node selection):
//  - space = union, comma (no space) = intersection
//  - +model upstream, model+ downstream, +model+ both, 2+model depth cap
//  - @model = model + descendants + ancestors of those descendants
//  - methods: tag: path: config.<k>: source: exposure: state: result:
//    group: package: fqn: test_name: version:
//  - state: needs --state <dir with manifest.json>; --defer pairs with it

export const SELECTION_METHODS = [
  ['model', 'Model / resource name'],
  ['tag', 'tag:'],
  ['path', 'path: (directory)'],
  ['config.materialized', 'config.materialized:'],
  ['source', 'source:'],
  ['exposure', 'exposure:'],
  ['state', 'state: (modified/new/…)'],
  ['result', 'result: (error/fail/…)'],
  ['group', 'group:'],
  ['package', 'package:'],
  ['fqn', 'fqn:'],
];
const STATE_VALUES = ['modified', 'new', 'modified.body', 'modified.configs', 'modified.macros', 'modified.persisted_descriptions', 'modified.relation', 'modified.contract'];
const RESULT_VALUES = ['error', 'fail', 'pass', 'skipped', 'warn'];
const NAME = /^[A-Za-z0-9_][A-Za-z0-9_.\-/*+]*$/;

function selectorToken({ method, value, upstream, downstream, upstreamDepth, downstreamDepth, atOperator }) {
  const base = method === 'model' ? value : `${method}:${value}`;
  if (atOperator) return `@${base}`;
  const up = upstream ? `${upstreamDepth ? upstreamDepth : ''}+` : '';
  const down = downstream ? `+${downstreamDepth ? downstreamDepth : ''}` : '';
  return `${up}${base}${down}`;
}

function describe({ method, value, upstream, downstream, upstreamDepth, downstreamDepth, atOperator }) {
  const what = {
    model: `\`${value}\``, tag: `everything tagged \`${value}\``,
    path: `everything under \`${value}\``, 'config.materialized': `models materialized as \`${value}\``,
    source: `the source \`${value}\``, exposure: `the exposure \`${value}\``,
    state: `nodes that are ${value} versus the saved manifest`,
    result: `nodes whose last run result was ${value}`,
    group: `everything in group \`${value}\``, package: `everything in package \`${value}\``,
    fqn: `nodes matching fqn \`${value}\``,
  }[method] || `\`${value}\``;
  if (atOperator) return `${what}, plus its descendants, plus every ancestor of those descendants (the @ operator — the full buildable subgraph)`;
  const parts = [what];
  if (upstream) parts.push(`its ancestors${upstreamDepth ? ` up to ${upstreamDepth} level${upstreamDepth > 1 ? 's' : ''} up` : ' all the way to the sources'}`);
  if (downstream) parts.push(`its descendants${downstreamDepth ? ` up to ${downstreamDepth} level${downstreamDepth > 1 ? 's' : ''} down` : ' all the way to the leaves'}`);
  return parts.join(', plus ');
}

export function buildDbtSelection(input = {}) {
  const errors = [], warnings = [];
  const command = ['build', 'run', 'test', 'compile', 'list', 'seed', 'snapshot'].includes(input.command)
    ? input.command : 'build';
  const primary = {
    method: input.method || 'model', value: String(input.value || '').trim(),
    upstream: !!input.upstream, downstream: !!input.downstream,
    upstreamDepth: Number(input.upstreamDepth) || 0,
    downstreamDepth: Number(input.downstreamDepth) || 0,
    atOperator: !!input.atOperator,
  };
  const combine = ['none', 'union', 'intersection'].includes(input.combine) ? input.combine : 'none';
  const secondary = {
    method: input.method2 || 'tag', value: String(input.value2 || '').trim(),
    upstream: !!input.upstream2, downstream: !!input.downstream2,
    upstreamDepth: 0, downstreamDepth: 0, atOperator: false,
  };
  const excludeValue = String(input.exclude || '').trim();
  const statePath = String(input.statePath || '').trim();
  const defer = !!input.defer;
  const indirect = ['eager', 'cautious', 'buildable', 'empty'].includes(input.indirectSelection)
    ? input.indirectSelection : '';

  const checkSelector = (sel, label) => {
    if (!sel.value) { errors.push(`${label} needs a value (a model name, tag, path, …).`); return; }
    if (/\s/.test(sel.value)) errors.push(`${label} value "${sel.value}" contains a space — in dbt selection a space means union, so this would silently select more than you meant.`);
    if (!NAME.test(sel.value)) errors.push(`${label} value "${sel.value}" has characters dbt selection does not accept.`);
    if (sel.method === 'state' && !STATE_VALUES.includes(sel.value)) {
      warnings.push(`state:${sel.value} is not a documented state selector (${STATE_VALUES.join(', ')}). dbt will error or match nothing.`);
    }
    if (sel.method === 'result' && !RESULT_VALUES.includes(sel.value)) {
      warnings.push(`result:${sel.value} is not a documented result selector (${RESULT_VALUES.join(', ')}).`);
    }
    if ((sel.upstreamDepth && !sel.upstream) || (sel.downstreamDepth && !sel.downstream)) {
      warnings.push('A depth number only applies with its graph operator (+model / model+) switched on.');
    }
  };
  checkSelector(primary, 'Primary selector');
  if (combine !== 'none') checkSelector(secondary, 'Second selector');
  if (excludeValue && /\s/.test(excludeValue)) errors.push('Exclude value contains a space — pass one selector here; add more --exclude flags by hand if needed.');

  const usesState = primary.method === 'state' || (combine !== 'none' && secondary.method === 'state');
  if (usesState && !statePath) {
    errors.push('state: selection compares against a previous manifest — set the --state directory (the folder holding the production manifest.json), or dbt errors out.');
  }
  if (defer && !statePath) errors.push('--defer needs --state too: it resolves unselected refs to the relations in that manifest.');
  if (primary.atOperator && (primary.upstream || primary.downstream)) {
    warnings.push('@ already includes descendants and their ancestors; the + operators are ignored while @ is on.');
  }
  if (command === 'test' && primary.method === 'state') {
    warnings.push('Testing state:modified nodes tests only what changed — changed models whose tests did not change are still covered because the model node is selected, but downstream models are not. Add model+ downstream if you want the blast radius tested.');
  }
  if (errors.length) return { errors, warnings, command: '', reading: '', tokens: [] };

  const t1 = selectorToken(primary);
  let select = t1;
  let reading = `Select ${describe(primary)}`;
  if (combine === 'union') {
    select = `${t1} ${selectorToken(secondary)}`;
    reading += `, together with ${describe(secondary)} (space = union)`;
  } else if (combine === 'intersection') {
    select = `${t1},${selectorToken(secondary)}`;
    reading += `, but only where that overlaps ${describe(secondary)} (comma, no space = intersection)`;
  }
  const parts = [`dbt ${command}`, `--select "${select}"`];
  if (excludeValue) { parts.push(`--exclude "${excludeValue}"`); reading += `, excluding \`${excludeValue}\``; }
  if (statePath) parts.push(`--state ${statePath}`);
  if (defer) { parts.push('--defer'); reading += '; unselected refs defer to the production relations in the state manifest'; }
  if (indirect) parts.push(`--indirect-selection ${indirect}`);
  reading += '.';

  return { errors, warnings, command: parts.join(' '), reading, tokens: select.split(/[\s,]+/) };
}
