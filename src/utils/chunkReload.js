// After a deploy the hashed lazy chunks of the previous build are gone. A tab
// (or cached HTML) from before the deploy then fails to import them. One
// reload fetches the new HTML and its new chunk names.
const KEY = 'chunk_reload_at';

const CHUNK_ERROR =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk|Loading CSS chunk|ChunkLoadError/i;

export function isChunkLoadError(error) {
  if (!error) return false;
  return error.name === 'ChunkLoadError' || CHUNK_ERROR.test(String(error.message || error));
}

// Returns true when a reload was started. One reload per 60s window: the
// timestamp survives the reload, so a chunk that still 404s on the fresh
// build surfaces normally instead of looping — but a SECOND deploy in the
// same long-lived tab (owner hit this 26 Dec after repeat pushes) recovers
// again once the window passes, instead of landing on the error boundary.
const RELOAD_WINDOW_MS = 60_000;

export function reloadForStaleChunk() {
  if (typeof window === 'undefined') return false;
  try {
    const last = Number(window.sessionStorage.getItem(KEY) || 0);
    if (last && Date.now() - last < RELOAD_WINDOW_MS) return false;
    window.sessionStorage.setItem(KEY, String(Date.now()));
    // Legacy second flag from App.jsx boundary — one system only now.
    window.sessionStorage.removeItem?.('chunk_reload_attempted');
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}
