// src/pages/PiiScannerPage.jsx (Batch T1 · J2)
import { useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Presets, ErrorBox, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls, btnCls, btnActiveCls } from '@/components/tools/ToolWidgets';
import { scanData } from '@/lib/tools/piiScanner';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  { q: 'Is it safe to paste real customer data here?', a: 'The scan runs entirely in your browser — no upload, no server, no logging. That is the whole point: a PII scanner you have to send PII to would be a contradiction. Still, follow your own data-handling policy; paste the smallest sample that answers the question, and prefer a few hundred rows over a full extract.' },
  { q: 'How does it avoid flagging random numbers as Aadhaar or cards?', a: 'Checksums. Aadhaar numbers must pass the Verhoeff checksum and card numbers the Luhn checksum to count as confirmed hits. Twelve-digit lookalikes that fail Verhoeff are reported separately as low-confidence "aadhaar-like", so order IDs and timestamps do not inflate your risk report.' },
  { q: 'Which identifiers are detected?', a: 'Email, Indian and international phone numbers, Aadhaar (Verhoeff-validated), PAN (with holder-type decoding from the fourth character), payment cards (Luhn-validated, with brand), and IFSC bank codes. Column names are also checked: a column called date_of_birth or salary is flagged for review even when values match no pattern.' },
  { q: 'What input formats work?', a: 'CSV with a header row (quoted fields handled), JSON arrays or objects, and SQL text such as INSERT statements. Format is auto-detected and can be forced. For CSV/JSON you get a per-column risk report; for SQL you get hits across the statement text.' },
  { q: 'What do I do with a high-risk column?', a: 'Use the generated masking SQL as a starting projection, then graduate to a proper masking policy (Snowflake masking policies, BigQuery policy tags, Postgres row/column security) so protection follows the data. Also ask why the column is in this dataset at all — minimisation beats masking.' },
  { q: 'Does a clean scan mean the data is anonymous?', a: 'No. Pattern scanning finds direct identifiers, not quasi-identifiers: a PIN code plus date of birth plus gender can re-identify people without any single column matching a pattern. Treat a clean result as "no obvious direct identifiers", and get a proper review before sharing data externally.' },
];

const PRESETS = [
  { label: 'Customer CSV (sample)', format: 'csv', text: `customer_id,full_name,email,phone,pan,city
1,Aarav Sharma,aarav.sharma@example.com,9876543210,ABCPE1234F,Hyderabad
2,Priya Reddy,priya.reddy@example.com,+91 87654 32109,XYZPK5678L,Bengaluru
3,Rohan Iyer,rohan.iyer@example.com,7654321098,LMNPS9012Q,Chennai` },
  { label: 'JSON payload', format: 'json', text: `[
  {"user_id": 101, "email": "meera@example.com", "aadhaar": "2345 6789 0124", "plan": "pro"},
  {"user_id": 102, "email": "kiran@example.com", "aadhaar": "2345 6789 0123", "plan": "free"}
]` },
  { label: 'SQL insert', format: 'sql', text: `INSERT INTO staging.payments (email, card_number, ifsc)
VALUES ('a@example.com', '4111 1111 1111 1111', 'HDFC0001234');` },
];

const RISK_CLS = { high: 'text-rust-700 font-semibold', medium: 'text-rust-600 font-semibold', review: 'text-ink font-semibold', low: 'text-ink-faint' };

export default function PiiScannerPage() {
  const [text, setText] = useState(PRESETS[0].text);
  const [format, setFormat] = useState('auto');
  useToolExample('pii-scanner', { text: setText, format: setFormat });
  const r = useMemo(() => scanData(text, format), [text, format]);

  return (
    <ToolPageShell
      slug="pii-scanner"
      name="PII Scanner for CSV, JSON & SQL"
      seoTitle="PII Scanner Online — Detect Email, Aadhaar, PAN, Cards in CSV/JSON"
      seoDescription="Scan CSV, JSON or SQL for PII in your browser: email, phone, Aadhaar (Verhoeff), PAN, cards (Luhn), IFSC. Per-column risk report + masking SQL. Nothing is uploaded."
      keywords="pii scanner online, detect pii in csv, aadhaar detector, pan card detector, masking sql generator, data privacy scan"
      icon={ShieldCheck}
      intro="Before that extract goes to a vendor, a notebook or a wider-access schema, check what is actually in it. Paste CSV, JSON or SQL and get a per-column risk report — with checksum-validated Aadhaar and card detection, so lookalike numbers do not cry wolf — plus masking SQL to hand off."
      guide={[
        { h: 'Why checksums separate a scanner from a regex demo', p: [
          'Any twelve-digit number matches an Aadhaar-shaped regex, and production data is full of twelve-digit order IDs, timestamps and reference numbers. A scanner that flags all of them trains its users to ignore it. Aadhaar numbers carry a Verhoeff check digit and payment cards a Luhn check digit, so this tool only confirms hits that pass the checksum and reports failures separately at low confidence. PAN has no checksum, so it validates structure instead, including the holder-type character that distinguishes an individual from a company or trust.',
          'Column names are the second signal. Values in a column called salary or date_of_birth are personal data even when no pattern fires, so header hints raise a review flag on their own. Risk combines both: confirmed identifiers in most rows is high, confirmed but sparse is medium, header-only is review.',
        ] },
        { h: 'From scan to governance', p: [
          'A scan is a snapshot; governance is what happens next. The masking SQL below is a projection you can apply immediately in a view, but the durable fix is a masking policy attached to the column so every query inherits it, plus access control on the raw table. And keep the honest limit in mind: this finds direct identifiers. Combinations of harmless-looking columns can still re-identify people, which is why external sharing deserves a human review even after a clean scan.',
        ], list: [
          'Scan the extract, not the source table — joins and exports are where PII leaks sideways.',
          'High risk in a column nobody uses: drop it from the pipeline, do not just mask it.',
          'Re-scan after masking to prove the projection actually removed the identifiers.',
          'Sample small: a few hundred rows answer the question with far less exposure.',
        ] },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => { setText(p.text); setFormat(p.format); }} />
        <div className={panelCls}>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Input format">
            {['auto', 'csv', 'json', 'sql'].map((f) => (
              <button key={f} type="button" className={format === f ? btnActiveCls : btnCls} onClick={() => setFormat(f)}>
                {f === 'auto' ? 'Auto-detect' : f.toUpperCase()}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="text-sm font-medium text-ink">Data to scan</span>
            <textarea rows={10} className={`${inputCls} font-mono`} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
          </label>
          <PrivacyNote>
            <strong>nothing you paste leaves this browser tab.</strong> There is no upload endpoint behind this tool;
            scanning, checksum validation and masking-SQL generation all happen locally, and sample values in the
            report are redacted. Close the tab and the data is gone.
          </PrivacyNote>
        </div>
        <ErrorBox errors={r.errors} />
        {!r.errors?.length && (
          <>
            <div className={panelCls} aria-live="polite">
              <h2 className="font-serif text-xl font-semibold text-ink">Column risk report <span className="text-sm font-normal text-ink-faint">({r.format.toUpperCase()} detected)</span></h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead><tr className="border-b border-paper-600 text-ink-muted"><th className="py-1 pr-3">Column</th><th className="py-1 pr-3">Risk</th><th className="py-1 pr-3">Hits</th><th className="py-1 pr-3">Types</th><th className="py-1">Redacted samples</th></tr></thead>
                  <tbody>
                    {r.columns.map((c) => (
                      <tr key={c.name} className="border-b border-paper-500 align-top">
                        <td className="py-1.5 pr-3 font-mono text-ink">{c.name}{c.hint ? <span className="block text-xs text-ink-faint">header hints: {c.hint}</span> : null}</td>
                        <td className={`py-1.5 pr-3 ${RISK_CLS[c.risk]}`}>{c.risk}</td>
                        <td className="py-1.5 pr-3">{c.hitRows}/{c.rows} rows</td>
                        <td className="py-1.5 pr-3">{Object.entries(c.byType).map(([t, v]) => `${t} x${v.count} (${v.confidence})`).join(', ') || '—'}</td>
                        <td className="py-1.5 font-mono text-xs">{c.samples.join(', ') || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className={panelCls}>
              <h2 className="font-serif text-xl font-semibold text-ink">Masking SQL handoff</h2>
              <CodeBlock code={r.maskingSql} filename="masking.sql" />
            </div>
          </>
        )}
        <RelatedLinks links={[
          { href: '/glossary/data-masking', label: 'Data masking (glossary)', why: 'masking vs tokenisation vs encryption' },
          { href: '/glossary/data-governance', label: 'Data governance (glossary)', why: 'the programme this scan feeds' },
          { href: '/how-to/how-to-mask-sensitive-data-in-snowflake', label: 'Mask sensitive data in Snowflake', why: 'turn the projection into a policy' },
          { href: '/tools/sql-lineage-extractor', label: 'SQL Lineage Extractor', why: 'trace where the risky column flows next' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
