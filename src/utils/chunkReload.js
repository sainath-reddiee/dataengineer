// After a deploy the hashed lazy chunks of the previous build are gone. A tab
// (or cached HTML) from before the deploy then fails to import them. One
// reload fetches the new HTML and its new chunk names.
const KEY = 'chunk_reload_at';
const MIN_GAP_MS = 60 * 1000;

const CHUNK_ERROR =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk|Loading CSS chunk|ChunkLoadError/i;

export function isChunkLoadError(error) {
  if (!error) return false;
  return error.name === 'ChunkLoadError' || CHUNK_ERROR.test(String(error.message || error));
}

// Returns true when a reload was started. The one-minute gap stops a loop if
// the chunk is missing for a reason a reload cannot fix.
export function reloadForStaleChunk() {
  if (typeof window === 'undefined') return false;
  try {
    const last = Number(window.sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < MIN_GAP_MS) return false;
    window.sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}
