// src/components/practice/TrackLoading.jsx
// Loading / error states while a track's question chunk downloads.
// The SSG shell already rendered the full page for crawlers; this is the
// brief client-side state before React has the bank, and the honest
// failure state (with retry) if the chunk fetch fails.

export const TrackLoading = ({ label = 'Loading questions…' }) => (
  <div
    role="status"
    aria-live="polite"
    className="bg-slate-900/80 border border-slate-800 rounded-xl p-8 text-center"
  >
    <div
      aria-hidden="true"
      className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-blue-400"
    />
    <p className="text-slate-300">{label}</p>
    <p className="text-sm text-slate-500 mt-1">Only this track downloads — not the whole bank.</p>
  </div>
);

export const TrackLoadError = ({ onRetry }) => (
  <div
    role="alert"
    className="bg-slate-900/80 border border-rose-800/60 rounded-xl p-8 text-center"
  >
    <p className="text-white font-semibold mb-2">Questions could not be loaded</p>
    <p className="text-sm text-slate-400 leading-relaxed max-w-md mx-auto">
      The download for this track failed — usually a dropped connection.
      Your saved progress is untouched.
    </p>
    <button
      type="button"
      onClick={onRetry}
      className="mt-4 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium"
    >
      Retry download
    </button>
  </div>
);
