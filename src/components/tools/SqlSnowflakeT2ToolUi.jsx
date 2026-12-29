// src/components/tools/SqlSnowflakeT2ToolUi.jsx
// Shared form/output chrome for the Batch T2 SQL + Snowflake tools.
// Cream paper panels, ink text, rust (#B4441F via rust-500) accent,
// matching ToolPageShell and the hybrid design.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Check, AlertTriangle, BookOpen } from 'lucide-react';
import { glossForLabel } from '@/lib/tools/labelGlosses';
import { copyTextToClipboard } from './copyText';

export const inputCls =
  'mt-1 w-full rounded-lg border border-paper-600 bg-paper px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-rust-500';
export const monoInputCls = `${inputCls} font-mono`;
export const panelCls = 'rounded-[22px] border border-paper-500 bg-paper-50 p-6 sm:p-7 space-y-4 shadow-[0_10px_30px_rgba(120,90,30,0.08)]';
export const presetBtnCls =
  'px-3 py-1.5 text-xs rounded-full border border-paper-600 bg-paper text-ink-muted hover:border-rust-500 hover:text-rust-600 transition-colors';

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink">{label}</span>
      {children}
      {(hint || glossForLabel(label)) && <span className="mt-1 block text-xs text-ink-faint">{hint || glossForLabel(label)}</span>}
    </label>
  );
}

export function CheckField({ label, checked, onChange }) {
  return (
    <label className="flex items-center gap-2 text-sm text-ink-muted">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-[#B4441F]"
      />
      {label}
    </label>
  );
}

export function CopyButton({ text, label = 'Copy' }) {
  const [status, setStatus] = useState(null); // 'copied' | 'failed' | null
  const copied = status === 'copied';
  const copy = async () => {
    const ok = await copyTextToClipboard(text);
    setStatus(ok ? 'copied' : 'failed');
    setTimeout(() => setStatus(null), ok ? 1800 : 3200);
  };
  return (
    <button
      type="button"
      onClick={copy}
      aria-live="polite"
      disabled={!text}
      className={`inline-flex items-center gap-1.5 rounded-lg bg-rust-500 px-3 py-1.5 text-xs font-semibold text-[#FFF8F2] transition-colors hover:bg-rust-600 disabled:cursor-not-allowed disabled:opacity-40 qm-copy-btn${copied ? ' is-copied' : ''}`}
    >
      {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
      {copied ? 'Copied' : status === 'failed' ? 'Copy failed — select manually' : label}
    </button>
  );
}

export function SqlOutput({ title, sql }) {
  if (!sql) return null;
  return (
    <div className="rounded-2xl border border-paper-500 bg-paper-50 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-ink">{title}</h2>
        <CopyButton text={sql} />
      </div>
      <pre className="overflow-auto whitespace-pre rounded-lg bg-[#1B1A17] px-4 py-3 font-mono text-[13px] leading-relaxed text-[#F6F2EB]">
        {sql}
      </pre>
    </div>
  );
}

export function Messages({ errors = [], warnings = [] }) {
  if (!errors.length && !warnings.length) return null;
  return (
    <div className="space-y-2" role="status">
      {errors.map((e) => (
        <p key={e} className="flex gap-2 rounded-lg border border-red-400/50 bg-paper px-3 py-2 text-sm text-red-400">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{e}</span>
        </p>
      ))}
      {warnings.map((w) => (
        <p key={w} className="flex gap-2 rounded-lg border border-paper-600 bg-paper px-3 py-2 text-sm text-ink-muted">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rust-500" aria-hidden="true" />
          <span>{w}</span>
        </p>
      ))}
    </div>
  );
}

// Internal links verified against the repo catalog/pSEO data at build time.
export function RelatedLinks({ links }) {
  return (
    <div className="rounded-2xl border border-paper-500 bg-paper-50 p-5">
      <h2 className="mb-3 font-serif text-xl font-semibold text-ink">Related guides &amp; tools</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {links.map((l) => (
          <Link
            key={l.to}
            to={l.to}
            className="block rounded-xl border border-paper-500 bg-paper p-4 transition-colors hover:border-rust-500"
          >
            <span className="mb-1 flex items-center gap-2 font-medium text-rust-600">
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              {l.label}
            </span>
            <span className="text-sm text-ink-muted">{l.note}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function Stat({ label, value, note }) {
  return (
    <div className="rounded-xl border border-paper-500 bg-paper p-4">
      <div className="text-xs font-semibold uppercase tracking-wider text-ink-faint">{label}</div>
      <div className="mt-1 font-serif text-2xl font-semibold text-ink">{value}</div>
      {note && <div className="mt-1 text-xs text-ink-muted">{note}</div>}
    </div>
  );
}
