// Shared small UI pieces for the Batch T2 Data Quality + Schema tools.
// Cream/rust tokens match ToolPageShell (paper / ink / rust), following the
// T1 costDqShared pattern. Unique filename so batches never clash.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

export const inputClass =
  'mt-1 w-full rounded-lg border border-paper-600 bg-paper px-3 py-2 text-sm text-ink tabular-nums focus:border-rust-400 focus:outline-none';
export const cardClass = 'rounded-2xl border border-paper-500 bg-paper-50 p-5';
export const labelClass = 'block text-sm font-medium text-ink';

// URL prefill for scalar settings only (dialect, table, cadence…) so a
// configured tool can be linked from an article or a teammate. File/paste
// contents are never read from or written to the URL.
export function usePrefill(defaults) {
  const [params] = useSearchParams();
  const initial = { ...defaults };
  for (const key of Object.keys(defaults)) {
    const v = params.get(key);
    if (v === null) continue;
    if (typeof defaults[key] === 'boolean') initial[key] = v === '1' || v === 'true';
    else if (typeof defaults[key] === 'number') initial[key] = Number.isFinite(Number(v)) ? Number(v) : defaults[key];
    else initial[key] = v;
  }
  return useState(initial);
}

export function Field({ label, hint, ...props }) {
  return (
    <label className={labelClass}>
      {label}
      <input {...props} className={inputClass} />
      {hint && <span className="mt-1 block text-xs font-normal text-ink-muted">{hint}</span>}
    </label>
  );
}

export function SelectField({ label, hint, options, ...props }) {
  return (
    <label className={labelClass}>
      {label}
      <select {...props} className={inputClass}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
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

export function WarningList({ warnings, title = 'Read before you ship this' }) {
  if (!warnings?.length) return null;
  return (
    <div className="rounded-xl border border-rust-300 bg-paper p-4 text-sm text-ink">
      <p className="font-semibold">{title}</p>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-ink-muted">
        {warnings.map((w) => <li key={w}>{w}</li>)}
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

export function Stat({ label, value, sub }) {
  return (
    <div className="rounded-xl border border-paper-500 bg-paper p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</p>
      <p className="mt-1 font-serif text-2xl font-semibold text-ink tabular-nums">{value}</p>
      {sub && <p className="text-xs text-ink-muted">{sub}</p>}
    </div>
  );
}

// Articles first (detail-v3 related order), then how-to/glossary, then tools.
export function RelatedLinks({ links }) {
  return (
    <section className={cardClass} aria-label="Related reading and tools">
      <h2 className="mb-3 font-serif text-lg font-semibold text-ink">Keep going</h2>
      <ul className="space-y-2 text-sm">
        {links.map((l) => (
          <li key={l.to}>
            <Link to={l.to} className="font-medium text-rust-600 underline-offset-2 hover:underline">{l.label}</Link>
            <span className="text-ink-muted"> — {l.why}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
