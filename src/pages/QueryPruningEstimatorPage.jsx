// src/pages/QueryPruningEstimatorPage.jsx
// B3: partitions scanned/total from a query profile -> pruning %,
// wasted-scan cost at editable rates, and a clustering verdict.
import useToolExample from '@/hooks/useToolExample';
import { useMemo, useState } from 'react';
import { Gauge } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { estimatePruning } from '@/lib/tools/sqlSnowflake';
import {
  Field, Messages, RelatedLinks,
  inputCls, panelCls, presetBtnCls,
} from '@/components/tools/SqlSnowflakeToolUi';

const PRESETS = [
  {
    label: 'Healthy date filter',
    state: { scanned: 180, total: 12000, bytesGB: 42, tableGB: 2800, seconds: 38, creditsPerHour: 4, runs: 720 },
  },
  {
    label: 'Clustering candidate',
    state: { scanned: 8200, total: 12000, bytesGB: 1900, tableGB: 2800, seconds: 420, creditsPerHour: 8, runs: 720 },
  },
  {
    label: 'No pruning at all',
    state: { scanned: 12000, total: 12000, bytesGB: 2800, tableGB: 2800, seconds: 610, creditsPerHour: 8, runs: 30 },
  },
];

const FAQ = [
  {
    q: 'Where do I find partitions scanned and partitions total?',
    a: 'In the Snowflake query profile: select the TableScan operator and read "Partitions scanned" and "Partitions total" in its statistics, alongside bytes scanned. The same numbers are in QUERY_HISTORY-adjacent views and the profile JSON. Use the scan of the table you suspect, not the whole query: a join can have several scans, and the expensive one is the one to fix.',
  },
  {
    q: 'What is a good pruning percentage?',
    a: 'It depends on table size and filter selectivity, but as a rule of thumb: scanning under 5% of partitions is excellent, 5-20% is healthy, 20-50% means the predicate only partially matches how data is laid out, and above 50% the filter is barely eliminating anything. On small tables (under roughly 100 micro-partitions) percentages are noisy and clustering rarely pays; Snowflake micro-partitions hold about 50-500 MB compressed, so small tables prune coarsely by nature.',
  },
  {
    q: 'When does a clustering key actually pay for itself?',
    a: 'When three things hold: the table is large, the same filter column is used repeatedly, and the wasted scan cost exceeds reclustering cost. Automatic clustering consumes credits continuously as data changes, so a table loaded once and queried twice a month should not be clustered no matter how bad the pruning looks. This estimator puts a monthly number on the waste at your editable rates so you can compare it against reclustering credits from SYSTEM$CLUSTERING_INFORMATION and your clustering history.',
  },
  {
    q: 'Why is pruning poor even though I have a WHERE clause?',
    a: 'Common causes: the filter column is wrapped in a function (WHERE DATE(ts) = ... instead of a range on ts), the column has no min/max separation between partitions because data was loaded in an unrelated order, the filter is on a high-cardinality ID scattered across every partition, or implicit type conversion defeats the metadata comparison. Check the predicate shape first; clustering cannot fix a missing or function-wrapped filter.',
  },
  {
    q: 'How accurate is the wasted-cost estimate?',
    a: 'It is an upper bound built on stated assumptions: the query is scan-bound, runtime scales with partitions scanned, and the credit price is the editable example rate you set (verify it against your Snowflake contract; list prices vary by edition, region and agreement). Joins, spills, result size and warehouse resume minimums all bend the real number. Use it to rank fixes and justify a clustering trial, then measure the actual profile after the change.',
  },
  {
    q: 'Does this work for BigQuery or Databricks partition pruning?',
    a: 'The arithmetic is the same — scanned share, pruning percentage, wasted scan — but the inputs come from different places: BigQuery job statistics report bytes processed against table size, and Databricks/Delta expose files scanned versus total. The clustering verdict language is Snowflake-specific (micro-partitions, clustering keys); on BigQuery the equivalent lever is partition and cluster column choice, on Delta it is Z-ORDER or liquid clustering.',
  },
];

function Stat({ label, value, note }) {
  return (
    <div className="rounded-xl border border-paper-500 bg-paper p-4">
      <div className="text-xs font-semibold uppercase tracking-wider text-ink-faint">{label}</div>
      <div className="mt-1 font-serif text-2xl font-semibold text-ink">{value}</div>
      {note && <div className="mt-1 text-xs text-ink-muted">{note}</div>}
    </div>
  );
}

const money = (n) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`;
const pct = (n) => `${n.toLocaleString('en-US', { maximumFractionDigits: 1 })}%`;

export default function QueryPruningEstimatorPage() {
  const [scanned, setScanned] = useState(8200);
  const [total, setTotal] = useState(12000);
  const [bytesGB, setBytesGB] = useState(1900);
  const [tableGB, setTableGB] = useState(2800);
  const [rowsScanned, setRowsScanned] = useState('');
  const [rowsReturned, setRowsReturned] = useState('');
  const [seconds, setSeconds] = useState(420);
  const [creditsPerHour, setCreditsPerHour] = useState(8);
  useToolExample('query-pruning-estimator', { scanned: setScanned, total: setTotal, bytesGB: setBytesGB, tableGB: setTableGB, seconds: setSeconds, creditsPerHour: setCreditsPerHour });
  const [creditPrice, setCreditPrice] = useState(2);
  const [runs, setRuns] = useState(720);
  const [targetPct, setTargetPct] = useState(10);

  const result = useMemo(
    () => estimatePruning({
      partitionsScanned: scanned, partitionsTotal: total,
      bytesScannedGB: Number(bytesGB) || 0, tableBytesGB: Number(tableGB) || 0,
      rowsScanned: Number(rowsScanned) || 0, rowsReturned: Number(rowsReturned) || 0,
      seconds: Number(seconds) || 0, creditsPerHour: Number(creditsPerHour) || 0,
      creditPrice: Number(creditPrice) || 0, runsPerMonth: Number(runs) || 0,
      targetScannedPct: Number(targetPct) || 10,
    }),
    [scanned, total, bytesGB, tableGB, rowsScanned, rowsReturned, seconds,
      creditsPerHour, creditPrice, runs, targetPct],
  );

  const applyPreset = (p) => {
    setScanned(p.state.scanned);
    setTotal(p.state.total);
    setBytesGB(p.state.bytesGB);
    setTableGB(p.state.tableGB);
    setSeconds(p.state.seconds);
    setCreditsPerHour(p.state.creditsPerHour);
    setRuns(p.state.runs);
  };

  const num = (label, value, set, hint) => (
    <Field label={label} hint={hint}>
      <input type="number" min="0" value={value} onChange={(e) => set(e.target.value)} className={inputCls} />
    </Field>
  );

  return (
    <ToolPageShell
      slug="query-pruning-estimator"
      name="Query Pruning / Partition Estimator — is clustering worth it?"
      seoTitle="Snowflake Partition Pruning Estimator 2026 - Partitions Scanned, Wasted Cost, Clustering Verdict"
      seoDescription="Enter partitions scanned and total from a Snowflake query profile to get pruning percentage, wasted-scan cost at editable credit rates, and a straight verdict on whether a clustering key will pay."
      keywords="snowflake partitions scanned pruning, micro-partition pruning percentage, snowflake clustering key worth it, query profile partitions total, wasted scan cost"
      icon={Gauge}
      intro="Take two numbers from the query profile — partitions scanned and partitions total — and turn them into a decision: how well is pruning working, what is the waste costing per month, and would a clustering key pay for itself?"
      guide={[
        {
          h: 'Reading the two numbers that matter',
          p: [
            'Every Snowflake table is stored as micro-partitions, immutable columnar chunks of roughly 50-500 MB compressed, each with min/max metadata per column. When a query filters, Snowflake compares the predicate against that metadata and skips partitions that cannot contain matching rows. The query profile reports the outcome on each TableScan operator: partitions scanned out of partitions total, plus bytes scanned. Those two numbers are the cheapest performance diagnosis in Snowflake — before warehouse sizing, before query rewrites, look at what share of the table the predicate actually eliminated.',
            'Context decides whether the share is good. A date filter on a table loaded in date order should scan a sliver. A filter on a customer ID scattered through years of loads will touch most partitions no matter how selective it is, because every partition\'s min/max range contains that ID. Small tables prune coarsely by nature: with 40 partitions, one partition is 2.5% of the table. The verdict bands on this page account for that, and the average partition size tells you whether the table is even big enough for clustering to be a conversation.',
          ],
        },
        {
          h: 'From pruning percentage to a clustering decision',
          p: [
            'Clustering reorders data so partitions have tighter min/max ranges on the clustering key, which improves pruning for filters on that key. It is not free: automatic clustering burns credits continuously as DML lands, and a badly chosen key can make other filters worse. The decision is arithmetic, not vibes — monthly wasted-scan cost versus monthly reclustering cost. That is what the estimator computes: cost per run from warehouse credits and seconds, scaled by runs per month, with the potential saving if pruning improved to your target scanned share. The credit price is an editable example rate, stamped below; replace it with your contracted rate before quoting the number to anyone.',
            'Before clustering, exhaust the free fixes. Rewrite function-wrapped predicates into ranges (ts >= \'2026-12-01\' AND ts < \'2026-12-02\', not DATE(ts) = ...). Check for implicit casts between the filter literal and the column type. Consider whether load order already clusters naturally — many tables only need COPY files sorted by date. And if selectivity is extreme (a handful of rows out of billions) with point lookups, search optimization may beat clustering. Cluster when the table is large, the filter is repeated, and the waste number on this page dwarfs the reclustering bill.',
          ],
          list: [
            'Under 5% scanned: excellent; spend effort elsewhere. 20-50%: partial; check predicate shape and load order. Over 50%: poor; clustering or re-sorting is likely to pay.',
            'Runtime scaling with partitions scanned is an assumption; joins and spills break it, so treat savings as an upper bound.',
            'Runs under 60 seconds still bill the warehouse resume minimum when the warehouse was suspended.',
            'Verify the credit rate against your contract: edition, region and agreement move it a lot.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className={panelCls}>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" onClick={() => applyPreset(p)} className={presetBtnCls}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {num('Partitions scanned', scanned, setScanned, 'From the TableScan operator in the query profile.')}
          {num('Partitions total', total, setTotal)}
          {num('Bytes scanned (GB)', bytesGB, setBytesGB)}
          {num('Table size (GB, optional)', tableGB, setTableGB, 'For average micro-partition size.')}
          {num('Rows scanned (optional)', rowsScanned, setRowsScanned)}
          {num('Rows returned (optional)', rowsReturned, setRowsReturned, 'With rows scanned, gives selectivity.')}
          {num('Query seconds', seconds, setSeconds)}
          {num('Warehouse credits / hour', creditsPerHour, setCreditsPerHour, 'XS=1, S=2, M=4, L=8, XL=16.')}
          {num('Runs per month', runs, setRuns)}
          {num('Credit price (USD, editable)', creditPrice, setCreditPrice, 'Example rate only — verify against your contract.')}
          {num('Target scanned % after fix', targetPct, setTargetPct, 'What good pruning would look like.')}
        </div>
        <p className="text-xs text-ink-faint">
          Rates are editable examples, not quoted list prices. Verify current Snowflake pricing and your
          contracted credit rate before budgeting. Assumptions checked December 2026.
        </p>
      </div>

      <Messages errors={result.errors} warnings={result.warnings} />

      {!result.errors.length && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Partitions scanned" value={pct(result.scannedPct)} note={`${Number(scanned).toLocaleString()} of ${Number(total).toLocaleString()}`} />
            <Stat label="Pruning" value={pct(result.pruningPct)} note="Share of partitions skipped" />
            <Stat label="Cost per run" value={money(result.costPerRun)} note={`${result.creditsPerRun.toFixed(3)} credits`} />
            <Stat label="Monthly cost" value={money(result.monthlyCost)} note={`${Number(runs).toLocaleString()} runs/month`} />
            <Stat
              label="Potential monthly saving"
              value={money(result.potentialMonthlySaving)}
              note={result.wastedSharePct > 0
                ? `If scanned share fell to ${targetPct}% (${pct(result.wastedSharePct)} of current scan is waste)`
                : 'Already at or under target'}
            />
            {result.avgPartitionMB != null && (
              <Stat label="Avg micro-partition" value={`${result.avgPartitionMB.toFixed(0)} MB`} note="Table size / partitions total" />
            )}
            {result.selectivity != null && (
              <Stat
                label="Selectivity"
                value={result.selectivity >= 0.01 ? pct(result.selectivity * 100) : result.selectivity.toExponential(1)}
                note="Rows returned / rows scanned"
              />
            )}
          </div>
          <div className="rounded-2xl border border-rust-200 bg-rust-50 p-5">
            <h2 className="font-serif text-xl font-semibold text-rust-700">{result.verdict}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{result.verdictDetail}</p>
          </div>
        </>
      )}

      <RelatedLinks
        links={[
          { to: '/articles/snowflake-query-profile-spilling-exploding-joins', label: 'Reading a Snowflake Query Profile', note: 'Spilling, exploding joins and pruning failures, operator by operator.' },
          { to: '/tools/snowflake-query-cost-estimator', label: 'Snowflake Query Cost Estimator', note: 'Price a query from bytes scanned and warehouse size.' },
          { to: '/glossary/micro-partition', label: 'Micro-Partition (glossary)', note: 'How Snowflake storage and metadata make pruning possible.' },
          { to: '/how-to/how-to-choose-clustering-keys-in-snowflake', label: 'How to Choose Clustering Keys', note: 'Key selection, depth metrics and when to stop clustering.' },
        ]}
      />
    </ToolPageShell>
  );
}
