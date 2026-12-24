// U2 T4 (24 Dec 2026): plain-English glosses for syntax-name control
// labels. Shared Field components render the gloss under the label when
// the page passes no hint of its own, so a learner who does not yet know
// PARTITION BY can still use the tool that teaches it. Exact label match
// first, then a small set of prefix rules; unknown labels get no gloss
// (never invent an explanation for a control we have not read).
export const LABEL_GLOSSES = {
  'PARTITION BY': 'Restart the calculation for each group — one numbering per customer, device, account…',
  'ORDER BY (inside OVER)': 'The sequence inside each group — what “previous”, “next” and “rank” mean.',
  'ORDER BY': 'Sort order — which row counts as first, latest or largest.',
  Function: 'What to compute for each row: number it, rank it, or look at a neighbouring row.',
  'Value column': 'The column whose value is carried from the neighbouring row.',
  'Offset (rows)': 'How many rows back (LAG) or forward (LEAD) to look.',
  'Default when no such row': 'What to show at the edge of a group, where no neighbouring row exists. Blank = NULL.',
  Dialect: 'Which SQL flavour the generated code should speak.',
  'Join type': 'Which rows survive when the two sides do not match.',
  'Unique columns': 'Columns that together identify one row — the grain of the table.',
  'Not-null columns': 'Columns that must never be empty; the check fails if one is.',
  'Order column (latest wins)': 'When duplicates collide, the row with the largest value here survives.',
  'Timestamp column': 'The column that says when each row happened.',
  'Aggregate column': 'The numeric column being summed, averaged or counted.',
  Aggregate: 'How rows in a group collapse into one number.',
  'Replication factor': 'How many copies of each partition exist — survives that many broker losses minus one.',
  'Timezone (IANA)': 'The clock the schedule runs on, e.g. Asia/Kolkata — not UTC unless you mean UTC.',
  'Time zone': 'The clock the schedule runs on, e.g. Asia/Kolkata — not UTC unless you mean UTC.',
  Schedule: 'When it runs, in cron syntax: minute hour day-of-month month day-of-week.',
  max_active_runs: 'How many runs of this DAG may execute at the same time.',
  'Z threshold': 'Standard deviations from the mean before a value counts as anomalous.',
  'IQR multiplier': 'How far past the quartiles a value must sit to count as an outlier.',
  Warehouse: 'The compute size that runs the query — bigger finishes faster, billed per second.',
  Edition: 'Your Snowflake contract tier; it sets the price per credit.',
  Mode: 'Which rule set the check or conversion follows.',
  Format: 'The shape of the data going in or coming out.',
  'Output format': 'The shape you want the result in.',
  'Source table': 'The table the data is read from.',
  'Target table': 'The table the result is written to.',
  'Table name': 'Name for the table being created or referenced.',
  'Model name': 'Name for the dbt model being generated.',
  'Parent key column': 'The column that points at the parent row (the foreign key).',
  'Task duration (minutes)': 'How long one run takes — drives overlap and timeout math.',
  'Start date': 'First day the schedule is allowed to run.',
};

const PREFIX_GLOSSES = [
  [/^partition by/i, LABEL_GLOSSES['PARTITION BY']],
  [/^order by/i, LABEL_GLOSSES['ORDER BY (inside OVER)']],
  [/^qualify/i, 'Filter on a window result without a subquery (Snowflake / BigQuery / DuckDB).'],
  [/^cron/i, 'Five fields: minute hour day-of-month month day-of-week.'],
  [/^credits?\b/i, 'Snowflake compute units; cost = credits × price per credit.'],
];

/** Gloss for a control label, or null when we have no honest one. */
export function glossForLabel(label) {
  if (!label || typeof label !== 'string') return null;
  const clean = label.trim();
  if (LABEL_GLOSSES[clean]) return LABEL_GLOSSES[clean];
  for (const [pattern, gloss] of PREFIX_GLOSSES) {
    if (pattern.test(clean)) return gloss;
  }
  return null;
}
