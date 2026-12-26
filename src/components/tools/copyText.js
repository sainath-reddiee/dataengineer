// Shared copy helper for tool pages: async Clipboard API first, legacy
// execCommand fallback for browsers/contexts where it is unavailable or
// denied (non-secure origin, iframe permissions, older Safari). Returns
// true only when the copy actually succeeded so callers can show honest
// Copied / copy-failed feedback instead of failing silently.
export async function copyTextToClipboard(text) {
  const value = String(text ?? '');
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
    throw new Error('Clipboard API unavailable');
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '0';
      ta.style.opacity = '0';
      ta.style.fontSize = '16px'; // iOS: no focus zoom
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, value.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch {
      return false;
    }
  }
}
