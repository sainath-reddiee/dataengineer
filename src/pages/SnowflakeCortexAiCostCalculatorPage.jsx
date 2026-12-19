// E3 — Snowflake Cortex AI Cost Calculator. Every rate editable;
// defaults are labelled placeholders from the site pricing table
// (snowflakePricing.js, updated April 2026) — verify before budgeting.
// 100% client-side; URL params prefill.
import { useMemo } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { Zap } from 'lucide-react';
import ToolPageShell, { ToolWorkbench, ToolOutputPanel, CopyTextButton } from '@/components/tools/ToolPageShell';
import { NumberField, SelectField, Messages, StatGrid, usePrefilledState } from '@/components/tools/DbtAirflowCostToolBits';
import { computeCortexCost, CORTEX_FUNCTIONS, CORTEX_RATE_DEFAULTS } from '@/lib/tools/cortexCost';

const DEFAULTS = {
  fn: 'complete', rowsPerRun: '10000', inputTokensPerRow: '500', outputTokensPerRow: '100',
  runsPerMonth: '30',
  creditsPerMillionTokens: String(CORTEX_RATE_DEFAULTS.creditsPerMillionTokens),
  creditPriceUsd: String(CORTEX_RATE_DEFAULTS.creditPriceUsd),
  warehouseCreditsPerHour: '4', rowWiseRuntimeMinutes: '120', batchRuntimeMinutes: '30',
};
const PRESETS = [
  { id: 'classify', label: 'Classify 10k rows daily', values: { ...DEFAULTS, fn: 'classify', outputTokensPerRow: '5' } },
  { id: 'embed', label: 'Embed 1M docs once', values: { ...DEFAULTS, fn: 'embed', rowsPerRun: '1000000', inputTokensPerRow: '800', outputTokensPerRow: '0', runsPerMonth: '1', warehouseCreditsPerHour: '0', rowWiseRuntimeMinutes: '0', batchRuntimeMinutes: '0' } },
  { id: 'support', label: 'Summarize tickets hourly', values: { ...DEFAULTS, fn: 'summarize', rowsPerRun: '2000', inputTokensPerRow: '1500', outputTokensPerRow: '150', runsPerMonth: '720' } },
];
const FAQ = [
  { q: 'How is Cortex AI actually billed?', a: 'Cortex AI functions consume credits based on tokens processed, at a rate that varies by function and model, on top of the warehouse compute running your query. That is why this calculator has two separate lines: token credits (rows × tokens × rate) and warehouse runtime. A single blended "credits per million tokens" default is a placeholder — copy your function and model rate from Snowflake current pricing into the editable field.' },
  { q: 'Why is per-row AI so much more expensive than the notebook test?', a: 'Because cost scales linearly with rows and the notebook test has ten of them. A 600-token prompt at the default rate costs fractions of a cent per row and over a thousand dollars a month at 10k rows daily. The sensitivity table (rows ÷10, rows ×10) exists to make that slope impossible to miss before production does.' },
  { q: 'Does batching change the token cost?', a: 'No — the same tokens cost the same credits whether sent row-by-row or in larger calls. What batching changes is warehouse runtime spent waiting on the function, which is the comparison modelled here. Filtering rows before the function, caching results for unchanged rows, and choosing a smaller model change the token line itself.' },
  { q: 'How do I estimate tokens per row without a tokenizer?', a: 'Divide average character count by four for English text; code and non-English text tokenize denser. Measure on a sample: length(prompt) in SQL over a few thousand rows gives a defensible average. Output tokens are the ones you control least — cap them in the function call where the model allows it.' },
  { q: 'Which credit price should I enter?', a: 'Your contracted per-credit price if you have one; otherwise the list price for your edition and region. The default $2.00 is Standard edition, AWS US East list from this site pricing table (April 2026). Enterprise and other regions cost more per credit, and the calculator multiplies honestly either way.' },
  { q: 'How do I keep Cortex spend under control in production?', a: 'Filter and pre-aggregate before the AI function, cache by content hash so unchanged rows are never re-scored, pick the smallest model that passes an eval set, cap output tokens, and monitor token usage per query tag so a runaway backfill is visible the same day. Set a resource monitor on the warehouse as the hard stop.' },
];

export default function SnowflakeCortexAiCostCalculatorPage() {
  const [form, setForm] = usePrefilledState(DEFAULTS);
  useToolExample('snowflake-cortex-ai-cost-calculator', { form: (patch) => setForm((s) => ({ ...s, ...patch })) });
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const result = useMemo(() => computeCortexCost(form), [form]);
  const s = result.summary;
  const usd = (n) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return (
    <ToolPageShell
      slug="snowflake-cortex-ai-cost-calculator"
      name="Snowflake Cortex AI Cost Calculator"
      seoTitle="Snowflake Cortex AI Cost Calculator — Credits per Token, per Row"
      seoDescription="Estimate Snowflake Cortex AI cost from rows, tokens per row and editable credit rates, with batch-vs-row-wise warehouse comparison. Verify rates before budgeting."
      keywords="snowflake cortex ai pricing, cortex cost per token, ai_complete cost, cortex credits calculator, snowflake ai function cost"
      icon={Zap}
      intro="Cortex AI functions look free in a notebook and arrive as a line item in production, because cost is rows × tokens × rate. Enter your rows and tokens, edit the rates to your function and contract, and see the monthly number before finance does."
      presets={PRESETS.map((p) => ({ id: p.id, label: p.label, active: false, onSelect: () => setForm(p.values) }))}
      guide={[
        { h: 'The per-row trap, in one multiplication', p: [
          'Every Cortex cost surprise has the same shape. An engineer tests AI_COMPLETE on ten rows, it costs a fraction of a cent, and the function ships inside a model that runs over ten thousand rows a day with a 600-token prompt. Six million tokens a run, eighteen credits at the placeholder rate, thirty-six dollars a run, over a thousand a month — for a feature nobody budgeted. Nothing malfunctioned; the multiplication was simply never done out loud.',
          'This calculator does the multiplication with your numbers and editable rates, because Cortex pricing varies by function and model and changes over time. The defaults — 3.0 credits per million tokens and $2.00 per credit — are labelled placeholders from this site pricing table, not a quote. Replace them with your function rate and contracted credit price; the structure of the estimate is what stays true.',
        ] },
        { h: 'Two bills, not one', p: [
          'Token credits are only half the cost. The warehouse running your query also burns credits while it waits on the function, and row-wise calls keep it waiting far longer than batched ones. The comparison panel separates the two: token cost is identical either way, warehouse runtime is not. Teams that only model tokens routinely under-estimate by the entire warehouse line.',
        ], list: [
          'Filter, sample, or pre-aggregate before the AI function — cheapest tokens are unsent ones.',
          'Cache results by content hash; unchanged rows should never be re-scored.',
          'Cap output tokens where the model allows; output is the uncontrolled variable.',
          'Tag queries and monitor token usage daily during rollout; set a resource monitor as backstop.',
        ] },
        { h: 'When Cortex is the wrong tool', p: [
          'Deterministic problems — parsing, validation, exact classification with known rules — are cheaper and more reliable in SQL than in an LLM, at any token price. And at very high row counts with a stable task, a small fine-tuned or classical ML model usually beats per-token pricing. Cortex earns its cost on genuinely fuzzy text work at moderate volume; the sensitivity table shows where your volume stops being moderate.',
        ] },
      ]}
      formula={{ title: 'Cost formula', code: 'tokens/run  = rows × (input + output tokens per row)\ncredits/run = tokens/run ÷ 1,000,000 × credits-per-million-tokens\nUSD/month   = credits/run × credit price × runs/month\n+ warehouse: runtime hours × warehouse credits/hr × credit price', note: `Rate defaults: ${CORTEX_RATE_DEFAULTS.source} Cortex rates vary by function/model — verify against Snowflake current pricing before budgeting.` }}
      assumptions={[
        { label: 'Credits / 1M tokens', defaultValue: '3.0 (placeholder)', changeWhen: 'Always — copy your function/model rate from Snowflake pricing.' },
        { label: 'Credit price', defaultValue: '$2.00 (Standard, AWS US East list)', changeWhen: 'Your edition, region, or contracted rate differs.' },
        { label: 'Tokens per row', defaultValue: '500 in / 100 out', changeWhen: 'Measure prompt length on a sample (chars ÷ 4 ≈ tokens).' },
      ]}
      examples={[
        { tag: 'Daily classify', title: '10k rows, 505 tokens each, daily', body: 'At placeholder rates (3 cr/M tokens, $2/credit).', result: '≈ $909/month token cost', resultNote: 'Plus warehouse runtime — see comparison panel.' },
        { tag: 'One-off embed', title: '1M documents, 800 tokens, once', body: '800M tokens in a single backfill run.', result: '2,400 credits ≈ $4,800', resultNote: 'Backfills are where token budgets go to die; chunk and monitor.' },
        { tag: 'Hourly summarize', title: '2k tickets hourly, 1,650 tokens each', body: '720 runs/month at placeholder rates.', result: '≈ $14,256/month', resultNote: 'Hourly cadence multiplies like rows do.' },
      ]}
      faq={FAQ}
      relatedReading={[
        { kind: 'Article', title: 'Snowflake Cortex AI Hidden Token Costs', href: '/articles/snowflake-cortex-ai-hidden-token-costs', meta: 'Where they hide & monitoring' },
        { kind: 'How-to', title: 'How to Use Cortex AI Functions in Snowflake', href: '/how-to/how-to-use-cortex-ai-functions-in-snowflake' },
        { kind: 'Glossary', title: 'Snowflake Cortex AI', href: '/glossary/cortex-ai' },
        { kind: 'Cheat sheet', title: 'Snowflake Cortex Functions', href: '/cheatsheets/snowflake-cortex-functions' },
      ]}
    >
      <ToolWorkbench
        inputTitle="Your Cortex workload"
        inputs={<>
          <p className="rounded-xl border border-paper-600 bg-paper px-4 py-3 text-sm leading-relaxed text-ink-muted">
            Rates are editable defaults, not a price quote. {CORTEX_RATE_DEFAULTS.source} Verify your function/model rate against Snowflake current pricing before budgeting.
          </p>
          <SelectField label="Cortex function" value={form.fn} onChange={set('fn')} options={CORTEX_FUNCTIONS} />
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField label="Rows per run" value={form.rowsPerRun} onChange={set('rowsPerRun')} min="1" />
            <NumberField label="Runs per month" hint="30 ≈ daily, 720 ≈ hourly." value={form.runsPerMonth} onChange={set('runsPerMonth')} min="1" />
            <NumberField label="Input tokens per row" value={form.inputTokensPerRow} onChange={set('inputTokensPerRow')} min="0" />
            <NumberField label="Output tokens per row" value={form.outputTokensPerRow} onChange={set('outputTokensPerRow')} min="0" />
            <NumberField label="Credits per 1M tokens (editable)" value={form.creditsPerMillionTokens} onChange={set('creditsPerMillionTokens')} min="0" />
            <NumberField label="Credit price USD (editable)" value={form.creditPriceUsd} onChange={set('creditPriceUsd')} min="0" />
            <NumberField label="Warehouse credits/hour (comparison)" value={form.warehouseCreditsPerHour} onChange={set('warehouseCreditsPerHour')} min="0" />
            <NumberField label="Row-wise runtime (minutes/run)" value={form.rowWiseRuntimeMinutes} onChange={set('rowWiseRuntimeMinutes')} min="0" />
            <NumberField label="Batched runtime (minutes/run)" value={form.batchRuntimeMinutes} onChange={set('batchRuntimeMinutes')} min="0" />
          </div>
          <Messages errors={result.errors} warnings={result.warnings} />
        </>}
        output={
          <ToolOutputPanel
            title="Estimated Cortex cost"
            headline={s ? `${usd(s.monthlyUsd)} / month` : 'Fix the inputs'}
            subline={s ? `${s.monthlyCredits.toLocaleString(undefined, { maximumFractionDigits: 1 })} credits/month · ${usd(s.usdPerRun)} per run · ${usd(s.annualUsd)} per year (token credits only)` : undefined}
            actions={<CopyTextButton label="Copy estimate" getText={() => s ? `Cortex estimate: ${usd(s.monthlyUsd)}/month (${s.monthlyCredits.toFixed(1)} credits), ${usd(s.usdPerRun)}/run at ${form.creditsPerMillionTokens} credits/1M tokens and $${form.creditPriceUsd}/credit. Verify rates before budgeting.` : ''} />}
          >
            {s && <StatGrid stats={[
              { value: s.tokensPerRun.toLocaleString(), label: 'Tokens per run (rows × tokens/row)' },
              { value: usd(s.usdPerThousandRows), label: 'Token cost per 1,000 rows' },
              { value: s.rowsPerMonth.toLocaleString(), label: 'Rows processed per month' },
            ]} />}
            {s && (
              <div className="text-sm leading-relaxed text-[#B8B0A0]">
                <p className="mb-1 font-semibold text-[#EDE6D6]">Sensitivity (monthly token cost)</p>
                {s.sensitivity.map((row) => <p key={row.label} className="font-mono text-xs">{row.label}: {usd(row.monthlyUsd)}</p>)}
              </div>
            )}
            {s?.warehouse && (
              <div className="text-sm leading-relaxed text-[#B8B0A0]">
                <p className="mb-1 font-semibold text-[#EDE6D6]">Warehouse runtime comparison (monthly)</p>
                <p className="font-mono text-xs">Row-wise: {usd(s.warehouse.rowWiseMonthlyUsd)} · Batched: {usd(s.warehouse.batchMonthlyUsd)} · Saving: {usd(s.warehouse.savingMonthlyUsd)}</p>
                <p className="mt-1">Token credits are identical either way; batching only cuts warehouse waiting time.</p>
              </div>
            )}
          </ToolOutputPanel>
        }
      />
    </ToolPageShell>
  );
}
