// src/pages/S3StorageCostPage.jsx
// Amazon S3 monthly cost calculator. us-east-1 list prices, all editable.
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Cloud } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import useToolExample from '@/hooks/useToolExample';

// US East (N. Virginia) list prices in USD. Verify at https://aws.amazon.com/s3/pricing/
const CLASSES = [
  { id: 'standard', label: 'S3 Standard', price: 0.023, retrieval: 0, minDays: 0, minKb: 0 },
  { id: 'ia', label: 'Standard-IA', price: 0.0125, retrieval: 0.01, minDays: 30, minKb: 128 },
  { id: 'oneza', label: 'One Zone-IA', price: 0.01, retrieval: 0.01, minDays: 30, minKb: 128 },
  { id: 'gir', label: 'Glacier Instant Retrieval', price: 0.004, retrieval: 0.03, minDays: 90, minKb: 128 },
  { id: 'gfr', label: 'Glacier Flexible Retrieval', price: 0.0036, retrieval: 0.01, minDays: 90, minKb: 0 },
  { id: 'deep', label: 'Glacier Deep Archive', price: 0.00099, retrieval: 0.02, minDays: 180, minKb: 0 },
];

// Standard storage is tiered: first 50 TB, next 450 TB, then everything above 500 TB.
const STANDARD_TIERS = [
  { upToGb: 50 * 1024, price: 0.023 },
  { upToGb: 500 * 1024, price: 0.022 },
  { upToGb: Infinity, price: 0.021 },
];
// Internet egress: first 100 GB per month is free, then tiered.
const EGRESS_TIERS = [
  { upToGb: 100, price: 0 },
  { upToGb: 10 * 1024 + 100, price: 0.09 },
  { upToGb: 50 * 1024 + 100, price: 0.085 },
  { upToGb: 150 * 1024 + 100, price: 0.07 },
  { upToGb: Infinity, price: 0.05 },
];

function tiered(gb, tiers) {
  let remaining = gb;
  let prev = 0;
  let cost = 0;
  for (const t of tiers) {
    const span = Math.min(remaining, t.upToGb - prev);
    if (span <= 0) break;
    cost += span * t.price;
    remaining -= span;
    prev = t.upToGb;
  }
  return cost;
}

const FAQ = [
  {
    q: 'How much does S3 cost per TB per month?',
    a: 'In US East (N. Virginia), S3 Standard is $0.023 per GB for the first 50 TB, which is about $23.55 per TB per month (1 TB = 1,024 GB). Standard-IA is $0.0125 per GB, Glacier Instant Retrieval $0.004, Glacier Flexible Retrieval $0.0036 and Deep Archive $0.00099. Other regions differ by a few percent, so edit the prices in the calculator for yours.',
  },
  {
    q: 'What costs more than storage on S3?',
    a: 'For data lakes the surprises are usually requests and data transfer. Millions of small Parquet files drive PUT, GET and LIST charges; reading data out to the internet or another region is billed per GB; and retrieval fees on infrequent-access and Glacier classes apply every time you read. Data moving between S3 and compute in the same region is free.',
  },
  {
    q: 'Are there minimum storage durations?',
    a: 'Yes. Standard-IA and One Zone-IA bill a minimum of 30 days, Glacier Instant and Flexible Retrieval 90 days, and Deep Archive 180 days per object. Deleting or overwriting earlier still charges the remaining days. IA and Glacier Instant Retrieval also bill a minimum object size of 128 KB, which is why tiny files are expensive in those classes.',
  },
  {
    q: 'Should I use S3 Intelligent-Tiering?',
    a: 'Intelligent-Tiering moves objects between access tiers automatically for a small per-object monitoring fee, with no retrieval charges. It suits data with unknown or changing access patterns and objects larger than 128 KB. For predictable cold data, lifecycle rules into Standard-IA or Glacier are cheaper. This calculator does not model Intelligent-Tiering; use the AWS pricing page for it.',
  },
  {
    q: 'Does this calculator include every S3 charge?',
    a: 'No. It covers storage, Standard-class PUT and GET requests, retrieval, and internet and inter-region transfer. It leaves out lifecycle transition requests, S3 Inventory and analytics, Object Lock, replication, S3 Select, Express One Zone, and taxes. Treat the result as a planning number and confirm with the AWS Pricing Calculator for a quote.',
  },
];

const num = (v, d = 0) => {
  const n = parseFloat(v);
  return Number.isFinite(n) && n >= 0 ? n : d;
};
const usd = (v) => `$${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function S3StorageCostPage() {
  const [params] = useSearchParams();
  const gbParam = num(params.get('gb'), NaN);
  const [gb, setGb] = useState(() => {
    const init = {};
    CLASSES.forEach((c) => { init[c.id] = '0'; });
    init.standard = Number.isFinite(gbParam) && gbParam > 0 ? String(gbParam) : '10000';
    return init;
  });
  const [retrieved, setRetrieved] = useState({ standard: '0', ia: '0', oneza: '0', gir: '0', gfr: '0', deep: '0' });
  const [prices, setPrices] = useState(() => Object.fromEntries(CLASSES.map((c) => [c.id, String(c.price)])));
  const [avgKb, setAvgKb] = useState('131072');
  const [put, setPut] = useState('1000000');
  const [get, setGet] = useState('10000000');
  const [egress, setEgress] = useState('500');
  useToolExample('s3-storage-cost-calculator', { gb: (patch) => setGb((prev) => ({ ...prev, ...patch })), avgKb: setAvgKb, put: setPut, get: setGet, egress: setEgress });
  const [xregion, setXregion] = useState('0');

  const r = useMemo(() => {
    const avgObj = Math.max(num(avgKb, 128), 1);
    const lines = CLASSES.map((c) => {
      const stored = num(gb[c.id]);
      const unitPrice = num(prices[c.id], c.price);
      const edited = unitPrice !== c.price;
      // Minimum billable object size applies to IA and Glacier Instant Retrieval.
      const objects = (stored * 1048576) / avgObj;
      const billedGb = c.minKb && avgObj < c.minKb ? (objects * c.minKb) / 1048576 : stored;
      const storage = c.id === 'standard' && !edited ? tiered(stored, STANDARD_TIERS) : billedGb * unitPrice;
      const retrieval = num(retrieved[c.id]) * c.retrieval;
      return { ...c, stored, storage, retrieval, penalty: billedGb - stored };
    });
    const requests = (num(put) / 1000) * 0.005 + (num(get) / 1000) * 0.0004;
    const transfer = tiered(num(egress), EGRESS_TIERS) + num(xregion) * 0.02;
    const storageTotal = lines.reduce((s, l) => s + l.storage, 0);
    const retrievalTotal = lines.reduce((s, l) => s + l.retrieval, 0);
    const total = storageTotal + retrievalTotal + requests + transfer;
    const totalGb = lines.reduce((s, l) => s + l.stored, 0);
    const allStandard = tiered(totalGb, STANDARD_TIERS) + requests + transfer;
    return { lines, requests, transfer, storageTotal, retrievalTotal, total, totalGb, allStandard };
  }, [gb, retrieved, prices, avgKb, put, get, egress, xregion]);

  const smallObjects = num(avgKb, 128) < 128 && CLASSES.some((c) => c.minKb && num(gb[c.id]) > 0);

  return (
    <ToolPageShell
      slug="s3-storage-cost-calculator"
      name="S3 Storage Cost Calculator"
      seoTitle="S3 Cost Calculator 2026 - Amazon S3 Storage, Request & Transfer Pricing"
      seoDescription="Free Amazon S3 cost calculator. Model storage by class (Standard, IA, Glacier), PUT and GET requests, retrieval and data transfer. Editable us-east-1 list prices with tiered pricing and a savings comparison."
      keywords="s3 cost calculator, amazon s3 pricing calculator, s3 storage cost per tb, s3 glacier cost calculator, s3 standard vs ia cost, s3 data transfer cost"
      icon={Cloud}
      intro="Estimate a monthly Amazon S3 bill for a data lake. Split data across storage classes, add request volume, retrieval and egress, and see each line item, the annual total, and how much a tiered layout saves against keeping everything in Standard."
      guide={[
        {
          h: 'What this calculator includes',
          p: [
            'Storage uses US East (N. Virginia) list prices per GB-month, with the Standard tier breakpoints applied (first 50 TB, next 450 TB, then above 500 TB) when you leave the Standard price unedited. Requests are priced for Standard (PUT, COPY, POST and LIST at $0.005 per 1,000; GET at $0.0004 per 1,000). Retrieval fees apply to the infrequent-access and Glacier classes. Internet egress gives the first 100 GB free each month, then tiers from $0.09 down to $0.05 per GB, and inter-region transfer is $0.02 per GB.',
            'Every unit price is editable, so you can model another region, a negotiated rate or a future price change. The page reads a gb query parameter, which is how the Parquet Storage Size Estimator hands over its estimate.',
          ],
        },
        {
          h: 'Cost levers for data lakes',
          p: ['The biggest savings and the biggest surprises are rarely the per-GB price.'],
          list: [
            'Compact small files: millions of 1 MB objects multiply request charges and, in IA and Glacier Instant Retrieval, are billed as 128 KB each.',
            'Use lifecycle rules to move aging partitions to Standard-IA or Glacier, but respect the 30, 90 and 180 day minimum durations.',
            'Keep compute in the same region as the bucket; same-region transfer is free, cross-region is $0.02 per GB.',
            'Compress and convert to Parquet before storing; the Parquet estimator shows how much smaller the data becomes.',
          ],
        },
      ]}
      faq={FAQ}
    >
      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 bg-slate-800/50 rounded-2xl border border-slate-700 p-5 space-y-4">
          <h2 className="text-lg font-semibold text-white">Storage by class</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left text-gray-300">
              <thead>
                <tr className="text-gray-400 border-b border-slate-700 text-xs">
                  <th className="py-2 pr-2">Class</th><th className="py-2 pr-2">GB stored</th><th className="py-2 pr-2">GB retrieved / mo</th><th className="py-2">$ / GB-mo</th>
                </tr>
              </thead>
              <tbody>
                {CLASSES.map((c) => (
                  <tr key={c.id} className="border-b border-slate-800">
                    <td className="py-2 pr-2">
                      {c.label}
                      <div className="text-xs text-gray-500">{c.minDays ? `${c.minDays} day min` : 'No minimum'}{c.retrieval ? `, $${c.retrieval}/GB retrieval` : ''}</div>
                    </td>
                    <td className="py-2 pr-2">
                      <input aria-label={`${c.label} GB stored`} type="number" min="0" value={gb[c.id]} onChange={(e) => setGb((s) => ({ ...s, [c.id]: e.target.value }))} className="w-28 bg-slate-900 border border-slate-700 rounded-lg text-white px-2 py-1.5 text-sm font-mono" />
                    </td>
                    <td className="py-2 pr-2">
                      <input aria-label={`${c.label} GB retrieved`} type="number" min="0" disabled={!c.retrieval} value={c.retrieval ? retrieved[c.id] : ''} placeholder={c.retrieval ? '' : 'free'} onChange={(e) => setRetrieved((s) => ({ ...s, [c.id]: e.target.value }))} className="w-24 bg-slate-900 border border-slate-700 rounded-lg text-white px-2 py-1.5 text-sm font-mono disabled:opacity-40" />
                    </td>
                    <td className="py-2">
                      <input aria-label={`${c.label} price per GB`} type="number" min="0" step="0.0001" value={prices[c.id]} onChange={(e) => setPrices((s) => ({ ...s, [c.id]: e.target.value }))} className="w-24 bg-slate-900 border border-slate-700 rounded-lg text-white px-2 py-1.5 text-sm font-mono" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-500">AWS bills GB and TB in binary units (1 TB = 1,024 GB). Standard storage uses the tiered rate unless you change its price.</p>

          <h2 className="text-lg font-semibold text-white pt-2">Requests and transfer</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {[
              ['Avg object size (KB)', avgKb, setAvgKb, '131072 = 128 MB files'],
              ['PUT / LIST requests per month', put, setPut, '$0.005 per 1,000'],
              ['GET requests per month', get, setGet, '$0.0004 per 1,000'],
              ['Egress to internet (GB / mo)', egress, setEgress, 'First 100 GB free'],
              ['Inter-region transfer (GB / mo)', xregion, setXregion, '$0.02 per GB'],
            ].map(([label, val, set, hint]) => (
              <label key={label} className="block">
                <span className="text-sm text-gray-300">{label}</span>
                <input type="number" min="0" value={val} onChange={(e) => set(e.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg text-white px-3 py-2 text-sm font-mono" />
                <span className="text-xs text-gray-500">{hint}</span>
              </label>
            ))}
          </div>
          {smallObjects && (
            <p className="text-xs text-amber-300">Objects under 128 KB are billed as 128 KB in Standard-IA, One Zone-IA and Glacier Instant Retrieval. The extra billed storage is included above.</p>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-5">
            <h2 className="text-lg font-semibold text-white mb-3">Monthly estimate</h2>
            <div className="rounded-xl bg-slate-900/70 border border-cyan-700/50 p-4">
              <div className="text-xs text-gray-400 uppercase tracking-wider">Total per month</div>
              <div className="text-3xl font-bold text-cyan-300">{usd(r.total)}</div>
              <div className="text-xs text-gray-500 mt-1">{usd(r.total * 12)} per year for {Math.round(r.totalGb).toLocaleString()} GB</div>
            </div>
            <dl className="mt-3 text-sm text-gray-300 space-y-2">
              {r.lines.filter((l) => l.stored > 0).map((l) => (
                <div key={l.id} className="flex justify-between"><dt>{l.label} storage</dt><dd className="font-mono text-cyan-200">{usd(l.storage)}</dd></div>
              ))}
              <div className="flex justify-between"><dt>Retrieval</dt><dd className="font-mono text-cyan-200">{usd(r.retrievalTotal)}</dd></div>
              <div className="flex justify-between"><dt>Requests</dt><dd className="font-mono text-cyan-200">{usd(r.requests)}</dd></div>
              <div className="flex justify-between"><dt>Data transfer</dt><dd className="font-mono text-cyan-200">{usd(r.transfer)}</dd></div>
              {r.totalGb > 0 && <div className="flex justify-between border-t border-slate-700 pt-2"><dt>Effective $ per TB stored</dt><dd className="font-mono text-cyan-200">{usd((r.storageTotal / r.totalGb) * 1024)}</dd></div>}
            </dl>
          </div>

          <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-5 text-sm text-gray-300">
            <h2 className="text-lg font-semibold text-white mb-2">Versus all Standard</h2>
            <p>All {Math.round(r.totalGb).toLocaleString()} GB in S3 Standard with the same requests and transfer: <span className="font-mono text-cyan-200">{usd(r.allStandard)}</span> per month.</p>
            <p className="mt-2">
              {r.allStandard - r.total > 0.005
                ? <>Your layout saves <span className="font-mono text-green-300">{usd(r.allStandard - r.total)}</span> per month before lifecycle transition fees.</>
                : <>Your layout costs about the same as keeping everything in Standard.</>}
            </p>
          </div>
        </div>
      </div>
      <p className="text-xs text-gray-500">
        Prices are US East (N. Virginia) list prices at the time of writing and change. Confirm current rates on the AWS S3 pricing page before budgeting. Not included: lifecycle transition requests, replication, S3 Inventory, Object Lock, Intelligent-Tiering monitoring, Express One Zone and taxes.
      </p>
    </ToolPageShell>
  );
}
