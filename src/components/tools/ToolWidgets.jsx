// Shared widgets for Batch T1 tools (cream/rust). Client-side only.
import { useState } from 'react';
import { Link } from 'react-router-dom';

export const panelCls = 'rounded-2xl border border-paper-500 bg-paper-50 p-5 space-y-4';
export const inputCls = 'mt-1 w-full rounded-lg border border-paper-600 bg-paper px-3 py-2 text-sm text-ink';
export const btnCls = 'rounded-lg border border-paper-600 bg-paper px-3 py-1.5 text-sm text-ink transition-colors hover:border-rust-400 hover:text-rust-600';
export const btnActiveCls = 'rounded-lg border border-rust-500 bg-rust-500 px-3 py-1.5 text-sm text-white';

export function Field({ label, hint, ...props }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink">{label}</span>
      <input className={inputCls} {...props} />
      {hint && <span className="mt-0.5 block text-xs text-ink-faint">{hint}</span>}
    </label>
  );
}

export function SelectField({ label, hint, children, ...props }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink">{label}</span>
      <select className={inputCls} {...props}>{children}</select>
      {hint && <span className="mt-0.5 block text-xs text-ink-faint">{hint}</span>}
    </label>
  );
}

export function Presets({ items, onPick }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Presets</span>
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
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={btnCls}
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1600); }
        catch { setDone(false); }
      }}
    >
      {done ? 'Copied ✓' : label}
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
      <pre className="max-h-[480px] overflow-auto rounded-xl border border-paper-600 bg-paper p-4 text-xs leading-relaxed text-ink">{code}</pre>
    </div>
  );
}

export function RelatedLinks({ links }) {
  return (
    <nav aria-label="Related reading" className={panelCls}>
      <h2 className="font-serif text-xl font-semibold text-ink">Keep going</h2>
      <ul className="space-y-2 text-sm">
        {links.map((l) => (
          <li key={l.href}>
            <Link to={l.href} className="font-medium text-rust-600 underline-offset-2 hover:underline">{l.label}</Link>
            {l.why && <span className="text-ink-muted"> — {l.why}</span>}
          </li>
        ))}
      </ul>
    </nav>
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
