// Shared small UI pieces for the Batch T1 Cost + Data Quality tools.
// Cream/rust tokens match ToolPageShell (paper / ink / rust).
import { useState } from 'react';
import { Link } from 'react-router-dom';

export const inputClass =
  'mt-1 w-full rounded-lg border border-paper-600 bg-paper px-3 py-2 text-sm text-ink tabular-nums focus:border-rust-400 focus:outline-none';
export const cardClass = 'rounded-2xl border border-paper-500 bg-paper-50 p-5';
export const labelClass = 'block text-sm font-medium text-ink';

export function Field({ label, hint, ...props }) {
  return (
    <label className={labelClass}>
      {label}
      <input {...props} className={inputClass} />
      {hint && <span className="mt-1 block text-xs font-normal text-ink-muted">{hint}</span>}
    </label>
  );
}

export function PresetBar({ presets, onPick }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Presets</span>
      {presets.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onPick(p)}
          className="rounded-full border border-paper-600 bg-paper px-3 py-1 text-xs font-medium text-ink transition-colors hover:border-rust-400 hover:text-rust-600"
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

export function ErrorBox({ errors }) {
  if (!errors?.length) return null;
  return (
    <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800">
      <p className="font-semibold">Fix these before the result means anything:</p>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {errors.map((e) => <li key={e}>{e}</li>)}
      </ul>
    </div>
  );
}

export function CopyButton({ text, label = 'Copy' }) {
  const [state, setState] = useState('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('done');
    } catch {
      setState('failed');
    }
    setTimeout(() => setState('idle'), 2000);
  };
  return (
    <button
      type="button"
      onClick={copy}
      disabled={!text}
      className="rounded-lg bg-rust-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rust-600 disabled:opacity-40"
    >
      {state === 'done' ? 'Copied' : state === 'failed' ? 'Copy failed — select manually' : label}
    </button>
  );
}

export function DownloadButton({ text, filename, label = 'Download' }) {
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <button
      type="button"
      onClick={download}
      disabled={!text}
      className="rounded-lg border border-paper-600 bg-paper px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-rust-400 disabled:opacity-40"
    >
      {label}
    </button>
  );
}

export function OutputBlock({ title, text, filename }) {
  return (
    <section className={cardClass} aria-label={title}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-lg font-semibold text-ink">{title}</h2>
        <div className="flex gap-2">
          <CopyButton text={text} />
          {filename && <DownloadButton text={text} filename={filename} />}
        </div>
      </div>
      <pre className="max-h-96 overflow-auto rounded-xl bg-ink p-4 font-mono text-xs leading-relaxed text-paper">{text || '—'}</pre>
    </section>
  );
}

export function RelatedLinks({ links }) {
  // Detail v3: plain text links, Articles/guides before sibling tools.
  const sorted = [...links].sort((a, b) => {
    const rank = (x) => ((x.to).startsWith('/tools/') ? 1 : 0);
    return rank(a) - rank(b);
  });
  const hasArticles = sorted.some((l) => !(l.to).startsWith('/tools/'));
  return (
    <section aria-label="Read next" className="border-t border-paper-400 pt-6">
      <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-rust-500">
        {hasArticles ? 'Read next — Articles' : 'Related tools'}
      </p>
      <ul className="mt-3 space-y-3">
        {sorted.map((l) => (
          <li key={l.to}>
            <Link
              to={l.to}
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

export const usd = (n, digits = 2) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits });
