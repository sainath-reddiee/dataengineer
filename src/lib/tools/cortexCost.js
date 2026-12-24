// E3 — Snowflake Cortex AI Cost Calculator.
// NO invented pricing: every rate is an editable input. Defaults are
// labelled placeholders seeded from this site's own pricing table
// (src/data/snowflakePricing.js, "updated April 2026"): Cortex AI_CLASSIFY at
// 1.62 AI Credits per million tokens and $2.00 per AI Credit (global). Real Cortex rates vary by function and model — the page says
// verify against Snowflake's current pricing before budgeting.
// Pure logic, no React/DOM.

export const CORTEX_FUNCTIONS = [
  ['complete', 'AI_COMPLETE / COMPLETE (LLM generation)'],
  ['embed', 'AI_EMBED / EMBED_TEXT (embeddings)'],
  ['extract', 'AI_EXTRACT / EXTRACT_ANSWER'],
  ['classify', 'AI_CLASSIFY / CLASSIFY_TEXT'],
  ['sentiment', 'AI_SENTIMENT / SENTIMENT'],
  ['summarize', 'AI_SUMMARIZE / SUMMARIZE'],
  ['translate', 'AI_TRANSLATE / TRANSLATE'],
];

export const CORTEX_RATE_DEFAULTS = {
  creditsPerMillionTokens: 1.62, // AI_CLASSIFY rate, Consumption Table eff. 18 Dec 2026
  creditPriceUsd: 2.0,          // AI Credit, global routing on demand
  source: 'Service Consumption Table effective 18 Dec 2026, checked 24 Dec 2026: AI_CLASSIFY 1.62 AI Credits/M tokens, AI Credit $2.00 global — editable defaults, set your function/model rate before budgeting.',
};

const money = (n) => Math.round(n * 100) / 100;

export function computeCortexCost(input = {}) {
  const errors = [], warnings = [];
  const fn = CORTEX_FUNCTIONS.some(([id]) => id === input.fn) ? input.fn : 'complete';
  const rows = Number(input.rowsPerRun);
  const inTok = Number(input.inputTokensPerRow);
  const outTok = Number(input.outputTokensPerRow ?? 0);
  const runs = Number(input.runsPerMonth);
  const rate = Number(input.creditsPerMillionTokens);
  const creditPrice = Number(input.creditPriceUsd);
  const whCreditsPerHour = Number(input.warehouseCreditsPerHour ?? 0);
  const rowWiseMinutes = Number(input.rowWiseRuntimeMinutes ?? 0);
  const batchMinutes = Number(input.batchRuntimeMinutes ?? 0);

  if (!Number.isFinite(rows) || rows <= 0) errors.push('Rows per run must be positive — this is the multiplier that makes per-row AI functions expensive.');
  if (!Number.isFinite(inTok) || inTok < 0) errors.push('Input tokens per row cannot be negative. Estimate from character count ÷ 4 if you have no tokenizer handy.');
  if (!Number.isFinite(outTok) || outTok < 0) errors.push('Output tokens per row cannot be negative (embeddings and classifiers return ~0 billable output tokens in this model).');
  if (inTok === 0 && outTok === 0) errors.push('Both token counts are zero, so the estimate would be $0 — enter the tokens each row actually sends and receives.');
  if (!Number.isFinite(runs) || runs <= 0) errors.push('Runs per month must be positive (30 ≈ daily, 720 ≈ hourly).');
  if (!Number.isFinite(rate) || rate <= 0) errors.push('Credits per million tokens must be positive — copy your function/model rate from Snowflake pricing; the default is a labelled placeholder.');
  if (!Number.isFinite(creditPrice) || creditPrice <= 0) errors.push('Credit price (USD) must be positive — use your contracted rate if you have one.');
  if ([whCreditsPerHour, rowWiseMinutes, batchMinutes].some((n) => !Number.isFinite(n) || n < 0)) {
    errors.push('Warehouse comparison inputs cannot be negative; leave them at 0 to skip the batch-vs-row-wise comparison.');
  }
  if (errors.length) return { errors, warnings, summary: null };

  const tokensPerRun = rows * (inTok + outTok);
  const creditsPerRun = (tokensPerRun / 1e6) * rate;
  const usdPerRun = creditsPerRun * creditPrice;
  const monthlyCredits = creditsPerRun * runs;
  const monthlyUsd = usdPerRun * runs;

  // Batch vs row-wise: token credits are identical either way; what
  // changes is warehouse runtime while the query waits on the function.
  let warehouse = null;
  if (whCreditsPerHour > 0 && (rowWiseMinutes > 0 || batchMinutes > 0)) {
    const rowWiseUsd = (rowWiseMinutes / 60) * whCreditsPerHour * creditPrice * runs;
    const batchUsd = (batchMinutes / 60) * whCreditsPerHour * creditPrice * runs;
    warehouse = {
      rowWiseMonthlyUsd: money(rowWiseUsd),
      batchMonthlyUsd: money(batchUsd),
      savingMonthlyUsd: money(rowWiseUsd - batchUsd),
    };
    if (batchMinutes >= rowWiseMinutes && rowWiseMinutes > 0) {
      warnings.push('Batch runtime is not shorter than row-wise runtime in these inputs, so batching saves no warehouse time here. The usual win is fewer, larger calls — check the runtime estimates.');
    }
  }
  if (rows >= 100000) warnings.push('At this row count the per-row trap dominates: a prompt that looks trivial in a notebook is a line item in production. Filter, sample, or pre-aggregate before the AI function, and cache results for unchanged rows.');
  if (outTok > inTok && fn !== 'complete') warnings.push('Output tokens exceed input tokens for a non-generation function — double-check; most Cortex functions bill mainly on input.');

  return {
    errors, warnings,
    summary: {
      fn, tokensPerRun, creditsPerRun, usdPerRun: money(usdPerRun),
      monthlyCredits, monthlyUsd: money(monthlyUsd),
      annualUsd: money(monthlyUsd * 12),
      usdPerThousandRows: money((usdPerRun / rows) * 1000 * 1000) / 1000,
      rowsPerMonth: rows * runs,
      sensitivity: [0.1, 1, 10].map((mult) => ({
        label: mult === 1 ? 'Your rows' : mult < 1 ? 'Rows ÷ 10' : 'Rows × 10',
        monthlyUsd: money(monthlyUsd * mult),
      })),
      warehouse,
    },
  };
}
