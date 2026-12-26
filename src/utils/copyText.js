// Honest clipboard copy: resolves true only when the text actually
// reached the clipboard (async Clipboard API, textarea fallback for
// insecure contexts / denied permission). Callers show "Copied"
// feedback only on true.
export async function copyText(text) {
  const value = String(text ?? '');
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
    throw new Error('clipboard unavailable');
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      // iOS Safari: readonly + focus + explicit selection range, and
      // 16px font so focusing does not zoom the page (aligned with
      // src/components/tools/copyText.js).
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '0';
      textarea.style.left = '0';
      textarea.style.opacity = '0';
      textarea.style.fontSize = '16px';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      textarea.setSelectionRange(0, value.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return Boolean(ok);
    } catch {
      return false;
    }
  }
}
