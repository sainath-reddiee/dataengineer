// Shared widgets for Batch T1 tools (cream/rust). Client-side only.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { glossForLabel } from '@/lib/tools/labelGlosses';
import { copyTextToClipboard } from './copyText';

export const panelCls = 'rounded-[22px] border border-paper-500 bg-paper-50 p-6 sm:p-7 space-y-4 shadow-[0_10px_30px_rgba(120,90,30,0.08)]';
export const inputCls = 'mt-1 w-full rounded-xl border border-paper-600 bg-paper px-4 py-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-rust-500';
export const btnCls = 'rounded-lg border border-paper-600 bg-paper px-3 py-1.5 text-sm text-ink transition-colors hover:border-rust-400 hover:text-rust-600';
export const btnActiveCls = 'rounded-lg border border-rust-500 bg-rust-500 px-3 py-1.5 text-sm text-[#FAF8F4]';

export function Field({ label, hint, ...props }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink">{label}</span>
      <input className={inputCls} {...props} />
      {(hint || glossForLabel(label)) && <span className="mt-0.5 block text-xs text-ink-faint">{hint || glossForLabel(label)}</span>}
    </label>
  );
}

export function SelectField({ label, hint, children, ...props }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink">{label}</span>
      <select className={inputCls} {...props}>{children}</select>
      {(hint || glossForLabel(label)) && <span className="mt-0.5 block text-xs text-ink-faint">{hint || glossForLabel(label)}</span>}
    </label>
  );
}

export function Presets({ items, onPick }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Worked examples</span>
      {items.map((p) => (
        <button key={p.label} type="button" className={btnCls} onClick={() => onPick(p)}>{p.label}</button>
      ))}
    </div>
  );
}

export function ErrorBox({ errors }) {
  if (!errors?.length) return null;
  return (
    <div role="alert" className="rounded-xl border border-rust-300 bg-rust-50 p-4 text-sm text-rust-700">
      <ul className="list-disc space-y-1 pl-5">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
    </div>
  );
}

export function CopyButton({ text, label = 'Copy' }) {
  const [status, setStatus] = useState(null); // 'copied' | 'failed' | null
  return (
    <button
      type="button"
      aria-live="polite"
      className={`${btnCls} qm-copy-btn${status === 'copied' ? ' is-copied' : ''}`}
      onClick={async () => {
        const ok = await copyTextToClipboard(text);
        setStatus(ok ? 'copied' : 'failed');
        setTimeout(() => setStatus(null), ok ? 1600 : 3200);
      }}
    >
      {status === 'copied' ? 'Copied ✓' : status === 'failed' ? 'Copy failed — select the text and copy manually' : label}
    </button>
  );
}

export function downloadText(filename, text, type = 'text/plain') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export function CodeBlock({ code, filename }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <CopyButton text={code} label="Copy" />
        {filename && (
          <button type="button" className={btnCls} onClick={() => downloadText(filename, code)}>
            Download {filename}
          </button>
        )}
      </div>
      <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-paper-600 bg-paper p-4 font-mono text-xs leading-relaxed text-ink [overflow-wrap:anywhere]">{code}</pre>
    </div>
  );
}

export function RelatedLinks({ links }) {
  // Detail v3: plain text links, Articles/guides before sibling tools.
  const sorted = [...links].sort((a, b) => {
    const rank = (x) => ((x.href).startsWith('/tools/') ? 1 : 0);
    return rank(a) - rank(b);
  });
  const hasArticles = sorted.some((l) => !(l.href).startsWith('/tools/'));
  return (
    <section aria-label="Read next" className="border-t border-paper-400 pt-6">
      <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-rust-500">
        {hasArticles ? 'Read next — Articles' : 'Related tools'}
      </p>
      <ul className="mt-3 space-y-3">
        {sorted.map((l) => (
          <li key={l.href}>
            <Link
              to={l.href}
              className="font-serif text-[17px] font-semibold leading-snug text-ink hover:text-rust-600"
            >
              {l.label}
            </Link>
            {l.why && <span className="block text-[13px] text-ink-faint">{l.why}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PrivacyNote({ children }) {
  return (
    <p className="rounded-xl border border-paper-500 bg-paper px-4 py-3 text-sm text-ink-muted">
      <strong className="text-ink">Private by design:</strong>{' '}
      {children || 'everything runs in your browser. Nothing you paste or type is sent to a server.'}
    </p>
  );
}
