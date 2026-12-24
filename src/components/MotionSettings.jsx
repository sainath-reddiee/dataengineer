// Haptics + Reduce-motion switches (footer + mobile menu; never floating,
// never the header bar). Default haptics ON; motion follows OS, manual
// off wins, OS reduce always wins. iOS: no web vibration — toggle still
// shows (gates visual fallback; applies on Android). Syncs via
// 'deh-motion-settings' (mirrors deh-theme).
import { useEffect, useState } from 'react';
import { getSettings, setSettings, haptic } from '@/motion/haptics';

function Row({ id, label, help, checked, onChange }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 py-2">
      <div>
        <p id={`${id}-label`} className="text-sm font-semibold text-ink">{label}</p>
        <p id={`${id}-help`} className="text-xs text-ink-muted">{help}</p>
      </div>
      <button type="button" role="switch" aria-checked={checked}
        aria-labelledby={`${id}-label`} aria-describedby={`${id}-help`}
        data-deh-haptics-toggle={id === 'deh-haptics' ? '' : undefined}
        data-deh-motion-toggle={id === 'deh-motion' ? '' : undefined}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rust-500 ${checked ? 'bg-rust-500' : 'bg-paper-500'}`}>
        <span aria-hidden="true" className={`absolute top-1 h-5 w-5 rounded-full bg-[#FAF8F4] transition-transform motion-reduce:transition-none ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
      </button>
    </div>
  );
}

export default function MotionSettings({ className = '' }) {
  const [s, setS] = useState(() => getSettings());
  useEffect(() => {
    const on = (e) => setS(e.detail);
    window.addEventListener('deh-motion-settings', on);
    return () => window.removeEventListener('deh-motion-settings', on);
  }, []);
  return (
    <div data-deh-motion-settings className={className}>
      <Row id="deh-haptics" label="Haptics" checked={s.haptics}
        help="Vibration on answers, copy and checkpoints. Android only — iPhone uses visual feedback."
        onChange={(v) => { setSettings({ haptics: v }); if (v) haptic('success'); }} />
      <Row id="deh-motion" label="Reduce motion" checked={s.motionOff}
        help="Follows your system setting unless turned on here."
        onChange={(v) => setSettings({ motionManual: v })} />
    </div>
  );
}
