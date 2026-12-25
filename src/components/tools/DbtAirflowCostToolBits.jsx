// Shared form/output chrome for the dbt + Airflow tool batch (T2 C4-C5, D3-D4, E3).
// Cream/rust hybrid surfaces: paper panels, ink text, rust accent.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BookOpen, Check, Copy } from 'lucide-react';
import { glossForLabel } from '@/lib/tools/labelGlosses';
import { copyTextToClipboard } from './copyText';

export const PANEL = 'rounded-2xl border border-paper-500 bg-paper-50 p-5 space-y-4';
export const INPUT =
  'mt-1 w-full rounded-lg border border-paper-600 bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-rust-500 focus:outline-none focus:ring-2 focus:ring-rust-100';
export const MONO_INPUT = `${INPUT} font-mono`;

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink">{label}</span>
      {children}
      {(hint || glossForLabel(label)) && <span className="mt-1 block text-xs leading-relaxed text-ink-muted">{hint || glossForLabel(label)}</span>}
    </label>
  );
}

export function TextField({ label, hint, value, onChange, mono = false, placeholder }) {
  return (
    <Field label={label} hint={hint}>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        spellCheck={false}
        className={mono ? MONO_INPUT : INPUT}
      />
    </Field>
  );
}

export function NumberField({ label, hint, value, onChange, min, step = 'any' }) {
  return (
    <Field label={label} hint={hint}>
      <input
        type="number"
        value={value}
        min={min}
        step={step}
        onChange={(e) => onChange(e.target.value)}
        className={INPUT}
      />
    </Field>
  );
}

export function SelectField({ label, hint, value, onChange, options }) {
  return (
    <Field label={label} hint={hint}>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={INPUT}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </Field>
  );
}

export function CheckField({ label, hint, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-rust-500"
      />
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        {(hint || glossForLabel(label)) && <span className="block text-xs leading-relaxed text-ink-muted">{hint || glossForLabel(label)}</span>}
      </span>
    </label>
  );
}

export function PresetButtons({ presets, onPick }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-rust-500">Worked examples</span>
      {presets.map((p) => (
        <button
          key={p.label}
          type="button"
          onClick={() => onPick(p.values)}
          className="rounded-full border border-paper-600 bg-paper px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-rust-500 hover:text-rust-600"
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

export function Messages({ errors = [], warnings = [] }) {
  if (!errors.length && !warnings.length) return null;
  return (
    <div className="space-y-2" role={errors.length ? 'alert' : undefined}>
      {errors.map((e) => (
        <p key={e} className="flex gap-2 rounded-xl border border-rust-300 bg-rust-50 px-4 py-3 text-sm leading-relaxed text-rust-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{e}</span>
        </p>
      ))}
      {warnings.map((w) => (
        <p key={w} className="flex gap-2 rounded-xl border border-paper-600 bg-paper px-4 py-3 text-sm leading-relaxed text-ink-muted">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rust-500" aria-hidden="true" />
          <span>{w}</span>
        </p>
      ))}
    </div>
  );
}

export function OutputPanel({ title, code, filename }) {
  const [status, setStatus] = useState(null); // 'copied' | 'failed' | null
  const copied = status === 'copied';
  const copy = async () => {
    const ok = await copyTextToClipboard(code);
    setStatus(ok ? 'copied' : 'failed');
    setTimeout(() => setStatus(null), ok ? 1800 : 3200);
  };
  return (
    <div className="overflow-hidden rounded-2xl border border-paper-500 bg-paper-50">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-500 px-4 py-2.5">
        <h2 className="font-mono text-sm font-semibold text-ink">{filename || title}</h2>
        <button
          type="button"
          onClick={copy}
          aria-live="polite"
          disabled={!code}
          className={`inline-flex items-center gap-1.5 rounded-lg bg-rust-500 px-3 py-1.5 text-xs font-semibold text-paper-50 transition-colors hover:bg-rust-600 disabled:cursor-not-allowed disabled:opacity-40 qm-copy-btn${copied ? ' is-copied' : ''}`}
        >
          {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied ? 'Copied' : status === 'failed' ? 'Copy failed — select manually' : 'Copy'}
        </button>
      </div>
      <pre className="max-h-[36rem] overflow-auto whitespace-pre bg-ink px-4 py-4 font-mono text-xs leading-relaxed text-paper-50">
        {code || '# Fix the errors above and the generated output will appear here.'}
      </pre>
    </div>
  );
}

export function RelatedLinks({ links }) {
  return (
    <div className="rounded-2xl border border-paper-500 bg-paper-50 p-6">
      <h2 className="mb-4 font-serif text-2xl font-semibold text-ink">Related tools &amp; guides</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {links.map((l) => (
          <Link
            key={l.to}
            to={l.to}
            className="block rounded-xl border border-paper-500 bg-paper p-4 transition-colors hover:border-rust-500"
          >
            <span className="mb-1 flex items-center gap-2 font-medium text-rust-600">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              {l.label}
            </span>
            <span className="block text-sm leading-relaxed text-ink-muted">{l.blurb}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/**
 * Form state with URL-param prefill: initial values come from the query
 * string when present (shareable links), and edits sync back with
 * history.replace so a copied URL reproduces the exact tool state.
 * Only scalar fields in `defaults` are synced.
 */
export function usePrefilledState(defaults) {
  const [form, setForm] = useState(() => {
    if (typeof window === 'undefined') return defaults;
    const params = new URLSearchParams(window.location.search);
    const merged = { ...defaults };
    for (const key of Object.keys(defaults)) {
      if (params.has(key)) {
        const raw = params.get(key);
        merged[key] = typeof defaults[key] === 'boolean' ? raw === '1' || raw === 'true' : raw;
      }
    }
    return merged;
  });
  const setFormAndSync = (updater) => {
    setForm((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        for (const key of Object.keys(defaults)) {
          const v = next[key];
          if (v === defaults[key] || v === '' || v == null) params.delete(key);
          else params.set(key, typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
        }
        const qs = params.toString();
        window.history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
      }
      return next;
    });
  };
  return [form, setFormAndSync];
}

export function StatGrid({ stats }) {
  return (
    <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {stats.map((s) => (
        <div key={s.label} className="rounded-xl border border-paper-500 bg-paper p-4">
          <dd className="font-serif text-xl font-semibold text-ink">{s.value}</dd>
          <dt className="mt-0.5 text-xs leading-relaxed text-ink-muted">{s.label}</dt>
        </div>
      ))}
    </dl>
  );
}
