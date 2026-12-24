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

// Returns true when a reload was started. Reload ONCE per session: the
// sessionStorage flag survives the reload, so if the chunk still 404s on
// the fresh build (missing for a reason a reload cannot fix) the error
// surfaces normally instead of looping. Trade-off: a second deploy in the
// same long-lived tab will not auto-reload again — the user sees the error
// boundary / a manual refresh fixes it, which beats a reload loop.
export function reloadForStaleChunk() {
  if (typeof window === 'undefined') return false;
  try {
    if (window.sessionStorage.getItem(KEY)) return false;
    window.sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}
