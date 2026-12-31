// Phase 2 media-URL transform ONLY: Photon/app uploads -> media host.
// Variant key used only if present in R2 staging set (mediaKeys.json);
// else original if present; unknown path left untouched (never break).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const KEYS = new Set(JSON.parse(fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), 'mediaKeys.json'), 'utf8')));
const URL_RE = /(?:https?:)?\/\/(?:i[0-9]\.wp\.com\/app\.dataengineerhub\.blog|app\.dataengineerhub\.blog)\/(wp-content\/uploads\/[^\s"'<>)\\\]?#]+)(?:\?([^\s"'<>)\\\]]*))?/gi;

function bucket(w) { return w <= 400 ? 400 : w <= 768 ? 768 : w <= 1200 ? 1200 : null; }

export function transformMediaUrlsInString(str, inContent = false) {
  if (!str || typeof str !== 'string') return str;
  return str.replace(URL_RE, (raw, p, qs) => {
    let key = null;
    try { key = decodeURIComponent(p); } catch { key = p; }
    key = key.replace(/&amp;.*$/, '').replace(/[.,;]+$/, '');
    const q = new URLSearchParams((qs || '').replace(/&amp;/g, '&'));
    let candidate = null;
    if (inContent) {
      const dims = q.get('resize');
      const w = dims ? parseInt(dims.split(',')[0], 10)
        : q.get('w') ? parseInt(q.get('w'), 10) : 1200;
      const b = Number.isFinite(w) ? bucket(w) : null;
      if (b && !/\.gif$/i.test(key)) candidate = `${key}-${b}w.webp`;
    } else {
      const dims = q.get('fit') || q.get('resize');
      if (dims) {
        const [w, h] = dims.split(',').map((n) => parseInt(n, 10));
        if (Number.isFinite(w) && Number.isFinite(h)) candidate = `${key}-${w}x${h}.webp`;
      }
    }
    if (candidate && KEYS.has(candidate)) return `https://media.dataengineerhub.blog/${candidate}`;
    if (KEYS.has(key)) return `https://media.dataengineerhub.blog/${key}`;
    return raw;
  });
}

export function transformMediaUrlsDeep(node, keyName = '') {
  if (typeof node === 'string') {
    return transformMediaUrlsInString(node, keyName === 'rendered');
  }
  if (Array.isArray(node)) return node.map((v) => transformMediaUrlsDeep(v, keyName));
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) out[k] = transformMediaUrlsDeep(v, k);
    return out;
  }
  return node;
}
