/**
 * Extract Key Takeaways / TL;DR from article HTML and optionally remove that
 * section from the body so the React (or SSG) Key Takeaways box is not a
 * duplicate of the same list still sitting in the prose.
 *
 * Recognised explicit forms, earliest successful marker wins (an HTML-comment
 * block, when present, still takes precedence as before):
 *   - <!-- key-takeaways --> … <!-- /key-takeaways -->   (variant: comment)
 *   - <h2>TL;DR / Key Takeaways / Summary …</h2> + list or paragraphs
 *                                                        (variant: heading)
 *   - <p><strong>TL;DR</strong></p> + list or paragraphs (variant: label)
 *   - <p><strong>TL;DR:</strong> one long wall …</p>     (variant: inline)
 *   - <p class="tldr">…</p> (label optional)             (variant: inline)
 *
 * Inline walls are split into verbatim sentences/clauses and display-capped
 * at TAKEAWAYS_MAX_ITEMS bullets / TAKEAWAYS_MAX_WORDS words, truncating at a
 * sentence boundary — or, when the next sentence alone would leave much of
 * the cap unused, at that sentence's own clause boundary. Nothing is
 * rewritten or invented: bullets are the
 * author's own sentences (adjacent short sentences may share a bullet, a
 * long sentence may split at a semicolon/dash/colon clause boundary, and a
 * clause bullet's first letter is capitalised). Text past the cap is NOT
 * silently lost from the record — it is returned as `overflowText` with
 * `truncated: true`, and callers may pass { preserveOverflow: true } to keep
 * it in the body as a plain paragraph, or render `overflowText` themselves
 * (e.g. KeyTakeaways' expandable "more" region). Do not do both.
 *
 * `source` stays 'paragraph' for the inline form so existing consumers that
 * switch on comment/heading/paragraph (SSG elevation, articles.json catalog,
 * indexable-word counting) keep working unchanged; use `variant` to tell the
 * inline wall apart from the label-only paragraph.
 *
 * Announcements: pass { isAnnouncement: true } and nothing is extracted or
 * stripped. The extractor cannot know a post is an announcement from its
 * HTML alone, so the caller that knows must say so (SSG already gates on
 * this; the live ArticlePage path should pass it too).
 */

export const TAKEAWAYS_MAX_ITEMS = 5;
export const TAKEAWAYS_MAX_WORDS = 90;

const LABEL_SRC = String.raw`(?:TL;?DR|Key\s*Takeaways|Summary|At\s*a\s*Glance)`;
const LABEL_RE = new RegExp(String.raw`^(?:[^\p{L}\p{N}]+\s*)?(${LABEL_SRC})\b\s*[:：—–-]?\s*([\s\S]*)$`, 'iu');

/** Heading that is a takeaways / TL;DR / summary label (allows emoji / suffix). */
export const TAKEAWAYS_HEADING_RE = new RegExp(
  String.raw`<h([1-3])[^>]*>\s*(?:<[^>]+>\s*)*(?:[^\w<]{1,4}\s*)?${LABEL_SRC}\b[\s\S]*?</h\1>`,
  'i',
);

/**
 * WordPress often writes TL;DR as a bold label-only paragraph, not an H2.
 * This pattern intentionally matches ONLY the label-only form; the inline
 * wall form is TAKEAWAYS_INLINE_PARAGRAPH_RE below. Code that used this as
 * "marker, then section follows" keeps its old meaning.
 */
export const TAKEAWAYS_PARAGRAPH_RE = new RegExp(
  String.raw`<p[^>]*>\s*(?:<(?:strong|b)[^>]*>)?\s*(?:[^\w<]{1,4}\s*)?${LABEL_SRC}\b\s*[:：—–-]?\s*(?:</(?:strong|b)>)?\s*[:：—–-]?\s*</p>`,
  'i',
);

/** Inline wall: label and summary text in the same paragraph. */
export const TAKEAWAYS_INLINE_PARAGRAPH_RE = new RegExp(
  String.raw`<p[^>]*>\s*(?:<(?:strong|b)[^>]*>\s*)?(?:[^\w<]{1,4}\s*)?${LABEL_SRC}\b\s*[:：—–-]?\s*(?:</(?:strong|b)>)?\s*[:：—–-]?\s*\S[\s\S]*?</p>`,
  'i',
);

const COMMENT_BLOCK_RE =
  /<!--\s*key-takeaways\s*-->([\s\S]*?)<!--\s*\/?key-takeaways\s*-->/i;

function decodeHtmlEntities(str) {
  if (!str) return '';
  let decoded = String(str);
  let prev;
  do {
    prev = decoded;
    decoded = decoded
      .replace(/&amp;/g, '&')
      .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(dec))
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
      .replace(/&nbsp;/g, ' ')
      .replace(/\u00A0/g, ' ')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&lsquo;|&rsquo;/g, '’')
      .replace(/&ldquo;|&rdquo;/g, '”')
      .replace(/&hellip;/g, '…')
      .replace(/&rarr;/g, '→')
      .replace(/&middot;/g, '·')
      .replace(/&bull;/g, '•')
      .replace(/&ndash;/g, '–')
      .replace(/&mdash;/g, '—')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
  } while (decoded !== prev);
  return decoded;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Plain text of an HTML fragment; <br> becomes a segment break when asked. */
function cleanFragment(s, { keepBreaks = false } = {}) {
  const withBreaks = String(s || '')
    .replace(/<br\s*\/?>/gi, keepBreaks ? '\n' : ' ')
    .replace(/<\/(?:p|li|div)>/gi, keepBreaks ? '\n' : ' ');
  const text = withBreaks.replace(/<[^>]+>/g, '');
  const decoded = decodeHtmlEntities(text);
  return keepBreaks
    ? decoded.split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n')
    : decoded.replace(/\s+/g, ' ').trim();
}

function cleanLi(s) {
  const text = cleanFragment(s);
  // The takeaways card draws its own bullet, so drop typed markers such as
  // "→", "•", "-" or "✓" that otherwise render as a second bullet.
  return text.replace(/^(?:[→•▸►✓✔➜➤*-]\s*)+/u, '').trim();
}

export function countTakeawayWords(textOrItems) {
  const text = Array.isArray(textOrItems) ? textOrItems.join(' ') : String(textOrItems || '');
  return (text.match(/\S+/g) || []).length;
}

/* ------------------------------------------------------------------ */
/* Sentence / clause splitting (verbatim, mechanical)                  */
/* ------------------------------------------------------------------ */

const ABBREVIATIONS = new Set([
  'e.g', 'i.e', 'etc', 'vs', 'mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr',
  'st', 'approx', 'fig', 'no', 'vol', 'pp', 'u.s', 'u.k', 'e.u', 'a.m',
  'p.m', 'ph.d', 'm.d', 'inc', 'ltd', 'co', 'corp', 'jan', 'feb', 'mar',
  'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec', 'al',
]);

/**
 * Split prose into sentences without rewriting them. Guards decimals
 * (40.8%), abbreviations (e.g. / vs. / U.S.), initials and ellipses.
 */
export function splitTakeawaySentences(text) {
  const src = String(text || '').replace(/\s+/g, ' ').trim();
  if (!src) return [];
  const sentences = [];
  let start = 0;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (ch !== '.' && ch !== '!' && ch !== '?') continue;
    if (ch === '.' && (src[i + 1] === '.' || src[i - 1] === '.')) continue; // ellipsis
    // Consume closing quotes/brackets that belong to this sentence.
    let end = i + 1;
    while (end < src.length && /["'”’)\]}]/.test(src[end])) end += 1;
    if (end >= src.length) break;
    if (!/\s/.test(src[end])) continue; // decimal, domain, code token…
    const rest = src.slice(end).trimStart();
    if (!rest) break;
    if (!/[A-Za-z0-9"“‘'([₹$€£]/.test(rest[0])) continue;
    if (ch === '.') {
      const before = src.slice(start, i);
      const lastToken = (before.match(/([\p{L}][\p{L}.]*)$/u) || [])[1] || '';
      if (ABBREVIATIONS.has(lastToken.toLowerCase().replace(/\.$/, ''))) continue;
      if (/^\p{Lu}$/u.test(lastToken)) continue; // initial, e.g. "A. Smith"
    }
    sentences.push(src.slice(start, end).trim());
    start = end;
    while (start < src.length && /\s/.test(src[start])) start += 1;
    i = start - 1;
  }
  const tail = src.slice(start).trim();
  if (tail) sentences.push(tail);
  return sentences.filter(Boolean);
}

function capitaliseClause(s) {
  return s.replace(/^([^\p{L}\p{N}]*)([\p{Ll}])/u, (_, pre, ch) => pre + ch.toUpperCase());
}

/** Clause-boundary candidates inside one sentence (depth/quote aware). */
function clauseCandidates(sentence) {
  const totalWords = countTakeawayWords(sentence);
  const candidates = [];
  let depth = 0;
  let inBacktick = false;
  let inDoubleQuote = false;
  const dashCount = (sentence.match(/\s[—–]\s/g) || []).length;

  const consider = (index, sepLength, kind, weight) => {
    const left = sentence.slice(0, index).trim();
    const right = sentence.slice(index + sepLength).trim();
    const leftWords = countTakeawayWords(left);
    const rightWords = countTakeawayWords(right);
    if (leftWords < 3 || rightWords < 3) return;
    const balance = Math.min(leftWords, rightWords) / Math.max(leftWords, rightWords);
    candidates.push({ index, sepLength, kind, left, right, leftWords, rightWords, score: weight + balance });
  };

  for (let i = 0; i < sentence.length; i += 1) {
    const ch = sentence[i];
    if (ch === '`') inBacktick = !inBacktick;
    else if (ch === '"') inDoubleQuote = !inDoubleQuote;
    else if (ch === '(' || ch === '[' || ch === '{') depth += 1;
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
    if (depth > 0 || inBacktick || inDoubleQuote) continue;

    if (ch === ';' && sentence[i + 1] === ' ') consider(i, 2, 'semicolon', 3);
    // A pair of em dashes is a parenthetical, not two clause boundaries.
    else if ((ch === '—' || ch === '–') && sentence[i - 1] === ' ' && sentence[i + 1] === ' ' && dashCount < 2) {
      consider(i - 1, 3, 'dash', 2.5);
    } else if (
      ch === ':' && sentence[i + 1] === ' ' && sentence[i - 1] !== ':' &&
      !/^https?$/i.test(sentence.slice(Math.max(0, i - 5), i))
    ) {
      consider(i, 2, 'colon', 1.5);
    } else if (ch === ',' && totalWords > 26) {
      const conj = sentence.slice(i).match(/^,\s+(and|but|while|whereas|so|yet)\s+/i);
      if (conj) consider(i, conj[0].length, 'conjunction', 1);
    }
  }
  return candidates;
}

/**
 * Split the longest bullet once at its best clause boundary.
 * Returns a new array, or null when no safe boundary exists.
 */
function splitLongestBullet(items, { minSideWords = 4, kinds = null } = {}) {
  const order = items
    .map((item, index) => ({ item, index, words: countTakeawayWords(item) }))
    .sort((a, b) => b.words - a.words);
  for (const { item, index } of order) {
    const candidates = clauseCandidates(item)
      .filter((c) => c.leftWords >= minSideWords && c.rightWords >= minSideWords)
      .filter((c) => !kinds || kinds.includes(c.kind))
      .sort((a, b) => b.score - a.score);
    if (!candidates.length) continue;
    const best = candidates[0];
    const next = [...items];
    next.splice(index, 1, best.left, capitaliseClause(best.right));
    return next;
  }
  return null;
}

/** Merge adjacent bullets (smallest pair first) down to `maxItems`. */
function mergeBullets(items, maxItems) {
  const out = [...items];
  while (out.length > maxItems) {
    let bestIndex = 0;
    let bestWords = Infinity;
    for (let i = 0; i < out.length - 1; i += 1) {
      const words = countTakeawayWords(out[i]) + countTakeawayWords(out[i + 1]);
      if (words < bestWords) { bestWords = words; bestIndex = i; }
    }
    out.splice(bestIndex, 2, `${out[bestIndex]} ${out[bestIndex + 1]}`);
  }
  return out;
}

/**
 * Pack inline TL;DR prose into display bullets: verbatim sentences in author
 * order, prefix-selected to the word cap (never skipping ahead to a shorter
 * later sentence), merged to the bullet cap, clause-split only to reach a
 * scannable 3 bullets or break up one very long bullet.
 */
export function packTakeawayText(text, options = {}) {
  const maxItems = options.maxItems ?? TAKEAWAYS_MAX_ITEMS;
  const maxWords = options.maxWords ?? TAKEAWAYS_MAX_WORDS;
  const segments = String(text || '')
    .split(/\n|(?:^|\s)[→•▸►]\s+/u)
    .map((s) => s.trim())
    .filter(Boolean);
  const units = segments.flatMap((segment) => splitTakeawaySentences(segment));
  if (!units.length) {
    return { items: [], truncated: false, overflowText: '', wordCount: 0, totalWordCount: 0 };
  }

  let items;
  let overflowUnits;
  const selected = [];
  let selectedWords = 0;
  for (const unit of units) {
    const words = countTakeawayWords(unit);
    if (selectedWords + words > maxWords) break;
    selected.push(unit);
    selectedWords += words;
  }

  if (selected.length) {
    items = selected;
    overflowUnits = units.slice(selected.length);
    // Clause-fill: when the next sentence busts the remaining cap but has
    // its own clause boundaries, take its clause prefix rather than ship a
    // thin box and drop the whole sentence. Still verbatim, still in order,
    // and the remainder is reported as overflow like any other truncation.
    const remainingWords = maxWords - selectedWords;
    const nextUnit = units[selected.length];
    if (nextUnit && remainingWords >= 12) {
      let clauses = [nextUnit];
      while (clauses.length < 8) {
        const split = splitLongestBullet(clauses, { minSideWords: 4 });
        if (!split) break;
        clauses = split;
      }
      if (clauses.length > 1) {
        const keptClauses = [];
        let keptWords = 0;
        for (const clause of clauses) {
          const clauseWords = countTakeawayWords(clause);
          if (keptWords + clauseWords > remainingWords) break;
          keptClauses.push(clause);
          keptWords += clauseWords;
        }
        if (keptClauses.length) {
          items = [...selected, ...keptClauses];
          const restClauses = clauses.slice(keptClauses.length);
          overflowUnits = [
            ...(restClauses.length ? [restClauses.join('; ')] : []),
            ...units.slice(selected.length + 1),
          ];
        }
      }
    }
  } else {
    // First sentence alone busts the cap: clause-split it, then take a
    // clause prefix. Only if it has no clause boundary at all do we fall
    // back to a word-boundary cut (marked with …, never mid-word).
    let clauses = [units[0]];
    for (;;) {
      const longest = Math.max(...clauses.map(countTakeawayWords));
      if (longest <= maxWords) break;
      const split = splitLongestBullet(clauses, { minSideWords: 4 });
      if (!split) break;
      clauses = split;
    }
    const kept = [];
    let keptWords = 0;
    for (const clause of clauses) {
      const words = countTakeawayWords(clause);
      if (kept.length && keptWords + words > maxWords) break;
      kept.push(clause);
      keptWords += words;
      if (keptWords >= maxWords) break;
    }
    if (kept.length === 1 && countTakeawayWords(kept[0]) > maxWords) {
      const words = kept[0].split(/\s+/);
      items = [`${words.slice(0, maxWords).join(' ')}…`];
      overflowUnits = [words.slice(maxWords).join(' '), ...units.slice(1)].filter(Boolean);
    } else {
      items = kept;
      overflowUnits = [...clauses.slice(kept.length), ...units.slice(1)];
    }
  }

  items = mergeBullets(items, maxItems);
  // Aim for 3–5 scannable bullets without inventing a split that isn't there.
  while (items.length < Math.min(3, maxItems)) {
    const split = splitLongestBullet(items, { minSideWords: 4 });
    if (!split) break;
    items = split;
  }
  while (items.length < maxItems && Math.max(...items.map(countTakeawayWords)) > 38) {
    const split = splitLongestBullet(items, {
      minSideWords: 8,
      kinds: ['semicolon', 'dash', 'colon'],
    });
    if (!split) break;
    items = split;
  }

  const overflowText = overflowUnits.join(' ').trim();
  const wordCount = countTakeawayWords(items);
  return {
    items,
    truncated: overflowText.length > 0,
    overflowText,
    wordCount,
    // Display + overflow accounting, so the three counts always reconcile
    // (a dropped clause conjunction such as ", and" counts in neither).
    totalWordCount: wordCount + countTakeawayWords(overflowText),
  };
}

/**
 * Cap an authored bullet list (heading/label/comment paths, or a caller that
 * wants the magazine cap applied there too). Prefix order is preserved; a
 * single over-long first bullet is sentence-packed like an inline wall.
 * The extractor itself does not cap authored lists — see module header.
 */
export function capTakeawaysItems(items, options = {}) {
  const maxItems = options.maxItems ?? TAKEAWAYS_MAX_ITEMS;
  const maxWords = options.maxWords ?? TAKEAWAYS_MAX_WORDS;
  const list = (items || []).map((item) => String(item || '').trim()).filter(Boolean);
  const totalWordCount = countTakeawayWords(list);
  const kept = [];
  let keptWords = 0;
  for (const item of list) {
    const words = countTakeawayWords(item);
    if (kept.length >= maxItems || keptWords + words > maxWords) break;
    kept.push(item);
    keptWords += words;
  }
  if (!kept.length && list.length) {
    const packed = packTakeawayText(list[0], { maxItems, maxWords });
    const omittedItems = [packed.overflowText, ...list.slice(1)].filter(Boolean);
    return {
      items: packed.items,
      truncated: true,
      omittedItems,
      overflowText: omittedItems.join(' '),
      wordCount: packed.wordCount,
      totalWordCount,
      omittedWordCount: countTakeawayWords(omittedItems),
    };
  }
  const omittedItems = list.slice(kept.length);
  return {
    items: kept,
    truncated: omittedItems.length > 0,
    omittedItems,
    overflowText: omittedItems.join(' '),
    wordCount: keptWords,
    totalWordCount,
    omittedWordCount: countTakeawayWords(omittedItems),
  };
}

/* ------------------------------------------------------------------ */
/* Section item extraction (heading / label / comment paths)           */
/* ------------------------------------------------------------------ */

function itemsFromListHtml(sectionHtml) {
  const list = sectionHtml.match(/<(ul|ol)[\s\S]*?<\/\1>/i);
  if (!list) return [];
  const items = [];
  const liRe = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  let m;
  while ((m = liRe.exec(list[0])) !== null) {
    const t = cleanLi(m[1]);
    if (t.length >= 8 && t.length <= 420) items.push(t);
  }
  return items;
}

function itemsFromParagraphHtml(sectionHtml) {
  const firstP = sectionHtml.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
  if (!firstP) return [];
  const items = [];
  for (const line of firstP[1].split(/<br\s*\/?>|\n/gi)) {
    const t = cleanLi(line).replace(/^[→•\-*\s]+/, '').trim();
    if (t.length >= 8 && t.length <= 420) items.push(t);
  }
  return items;
}

function splitReadableSentences(text) {
  return splitTakeawaySentences(text)
    .filter((part) => part.length >= 24 && part.length <= 420 && !/^TL;?DR\b/i.test(part));
}

function itemsFromSectionParagraphs(sectionHtml) {
  const items = [];
  const pRe = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  let pendingLabel = '';
  let sawParagraph = false;
  let m;
  while ((m = pRe.exec(sectionHtml)) !== null) {
    // An inline wall inside a heading section contributes its sentences,
    // label stripped — it must not be skipped (content loss) or kept whole.
    const parsed = parseParagraph(m[2], m[1]);
    if (parsed?.kind === 'label') continue;
    const rawText = parsed?.kind === 'inline'
      ? parsed.text
      : cleanLi(m[2]).replace(/^[→•\-*\s]+/, '').trim();
    if (!rawText) continue;
    sawParagraph = true;
    if (parsed?.kind !== 'inline' && rawText.length < 40) {
      pendingLabel = rawText.replace(/[:.]\s*$/, '');
      continue;
    }
    const item = pendingLabel ? `${pendingLabel}: ${rawText}` : rawText;
    pendingLabel = '';
    if (item.length <= 420) {
      items.push(item);
    } else {
      items.push(...splitReadableSentences(item));
    }
  }
  if (sawParagraph && items.length > 0) return items.slice(0, 6);

  return splitReadableSentences(cleanLi(sectionHtml)).slice(0, 5);
}

/* ------------------------------------------------------------------ */
/* Marker finding                                                      */
/* ------------------------------------------------------------------ */

const TLDR_CLASS_TOKENS = new Set(['tldr', 'tl-dr', 'key-takeaways', 'article-tldr', 'takeaways']);

function hasTldrClassOrId(attrs) {
  const classMatch = String(attrs || '').match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const idMatch = String(attrs || '').match(/\bid\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const tokens = `${classMatch?.[1] || classMatch?.[2] || ''} ${idMatch?.[1] || idMatch?.[2] || ''}`
    .toLowerCase().split(/\s+/).filter(Boolean);
  return tokens.some((token) => TLDR_CLASS_TOKENS.has(token));
}

function canonicalLabel(rawLabel) {
  return /tl;?dr/i.test(rawLabel || '') ? 'TL;DR' : 'Key Takeaways';
}

/**
 * Parse one paragraph's inner HTML.
 * Returns { kind: 'inline'|'label', label, text } or null when the paragraph
 * is not a takeaways marker. Inline text must be substantive (>= 4 words) so
 * a throwaway "TL;DR: yes." stays in the prose.
 */
function parseParagraph(innerHtml, attrs = '') {
  const tldrClass = hasTldrClassOrId(attrs);
  let inner = String(innerHtml || '').trim();
  // Leading decorative span / emoji before the label.
  inner = inner.replace(/^(?:<span[^>]*>\s*[^\w<]{0,4}\s*<\/span>\s*)+/i, '');

  const finish = (rawLabel, textHtml) => {
    const text = cleanFragment(textHtml, { keepBreaks: true })
      .replace(/^(?:[→•▸►]\s*)+/u, '').trim();
    if (!text || !/[\p{L}\p{N}]/u.test(text)) {
      return { kind: 'label', label: canonicalLabel(rawLabel), text: '' };
    }
    if (countTakeawayWords(text) < 4) return null;
    return { kind: 'inline', label: canonicalLabel(rawLabel), text };
  };

  // <strong>TL;DR:</strong> wall…  |  <strong>TL;DR</strong>: wall…
  // <strong>TL;DR: wall…</strong>  (whole wall bold)
  const strong = inner.match(/^<(strong|b|em)\b[^>]*>([\s\S]*?)<\/\1>\s*[:：—–-]?\s*([\s\S]*)$/i);
  if (strong) {
    const strongText = cleanFragment(strong[2], { keepBreaks: true });
    const labelMatch = strongText.match(LABEL_RE);
    if (labelMatch) {
      const rest = [labelMatch[2], cleanFragment(strong[3], { keepBreaks: true })]
        .filter(Boolean).join('\n');
      return finish(labelMatch[1], rest);
    }
    if (!tldrClass) return null;
    return finish('TL;DR', inner);
  }

  // Plain-text label. Punctuation after the label is required, except for
  // TL;DR itself, so "Summary statistics show…" is never captured.
  if (!inner.startsWith('<')) {
    const plain = inner.match(
      new RegExp(String.raw`^(?:[^\p{L}\p{N}<]{1,4}\s*)?(${LABEL_SRC})\b(\s*[:：—–→-]\s*|\s+)([\s\S]*)$`, 'iu'),
    );
    if (plain) {
      const punctuated = /[:：—–→-]/.test(plain[2]);
      if (punctuated || /tl;?dr/i.test(plain[1])) return finish(plain[1], plain[3]);
      if (!tldrClass) return null;
    } else if (!tldrClass) {
      // Bare label with nothing after it, e.g. <p>TL;DR</p>
      const bare = cleanFragment(inner).match(LABEL_RE);
      if (bare && !bare[2]) return finish(bare[1], '');
      return null;
    }
  }

  if (tldrClass) return finish('TL;DR', inner);
  return null;
}

/**
 * Ranges covered by container tags (rendered takeaways box, quote, list
 * item, code sample…) whose inner paragraphs/headings must never be
 * re-extracted. Computed once per document, not once per paragraph.
 */
function containerRanges(html) {
  const ranges = [];
  const stacks = new Map();
  const tagRe = /<(\/?)(aside|blockquote|li|pre|code|script|style|figcaption|table)\b[^>]*>/gi;
  let m;
  while ((m = tagRe.exec(html)) !== null) {
    const tag = m[2].toLowerCase();
    if (!stacks.has(tag)) stacks.set(tag, []);
    const stack = stacks.get(tag);
    if (m[1] === '/') {
      const start = stack.pop();
      if (start !== undefined) ranges.push([start, m.index + m[0].length]);
    } else if (!m[0].endsWith('/>')) {
      stack.push(m.index);
    }
  }
  for (const stack of stacks.values()) {
    for (const start of stack) ranges.push([start, html.length]);
  }
  return ranges;
}

function isInsideRanges(ranges, index) {
  return ranges.some(([start, end]) => index > start && index < end);
}

function findParagraphMarkers(html, ranges) {
  const markers = [];
  const pRe = /<p\b([^>]*)>([\s\S]*?)<\/p\s*>/gi;
  let m;
  while ((m = pRe.exec(html)) !== null) {
    // Never re-extract a rendered box, a quote, a list item or code sample.
    if (isInsideRanges(ranges, m.index)) continue;
    const parsed = parseParagraph(m[2], m[1]);
    if (parsed) {
      markers.push({
        variant: parsed.kind === 'inline' ? 'inline' : 'label',
        label: parsed.label,
        text: parsed.text,
        index: m.index,
        length: m[0].length,
      });
    }
  }
  return markers;
}

function findHeadingMarkers(html, ranges) {
  const markers = [];
  const hRe = /<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi;
  let m;
  while ((m = hRe.exec(html)) !== null) {
    if (isInsideRanges(ranges, m.index)) continue;
    const headingText = cleanFragment(m[2]);
    const labelMatch = headingText.match(LABEL_RE);
    if (labelMatch) {
      markers.push({
        variant: 'heading',
        label: canonicalLabel(labelMatch[1]),
        index: m.index,
        length: m[0].length,
      });
    }
  }
  return markers;
}

/**
 * Offset (within `rest`, the HTML after the marker) where the takeaways
 * section ends. Stops at the next heading or <hr> divider, and when the
 * section opens with a list, right after that list. A list followed by a
 * substantial paragraph also ends the section, so heading-less guest posts
 * keep their body instead of losing it to the box. Posts that separate
 * sections with <hr> and have no H2/H3 would otherwise lose the whole body.
 */
function takeawaysSectionEnd(rest) {
  const stops = [rest.search(/<h[1-3][^>]*>/i), rest.search(/<hr\b/i)].filter((i) => i !== -1);
  const leadingList = rest.match(/^\s*<(ul|ol)\b[\s\S]*?<\/\1>/i);
  if (leadingList) {
    stops.push(leadingList[0].length);
  } else {
    const list = rest.match(/<(ul|ol)\b[\s\S]*?<\/\1>/i);
    if (list) {
      const listEnd = list.index + list[0].length;
      const afterList = rest.slice(listEnd);
      const nextPara = afterList.match(/^\s*<p\b[^>]*>([\s\S]*?)<\/p>/i);
      const headingAfter = afterList.search(/<h[1-3][^>]*>/i);
      if (nextPara && cleanFragment(nextPara[1]).length > 280 && (headingAfter === -1 || headingAfter > nextPara[0].length)) {
        stops.push(listEnd);
      }
    }
  }
  return stops.length ? Math.min(...stops) : rest.length;
}

function metadata(items, allItems, overflowText) {
  return {
    truncated: Boolean(overflowText),
    wordCount: countTakeawayWords(items),
    totalWordCount: countTakeawayWords(allItems),
    omittedWordCount: countTakeawayWords(overflowText),
    overflowText: overflowText || '',
    fullText: Array.isArray(allItems) ? allItems.join(' ') : String(allItems || ''),
  };
}

function emptyResult(source, variant, html) {
  return {
    items: [], source, variant, html,
    truncated: false, wordCount: 0, totalWordCount: 0,
    omittedWordCount: 0, overflowText: '', fullText: '',
  };
}

/**
 * First successful explicit extraction, or null. Exactly one box is ever
 * produced per call; the extracted markup is removed from `html` exactly
 * once (plus, only on request, the capped overflow kept as body prose).
 */
function extractExplicit(html, options) {
  const preserveOverflow = Boolean(options.preserveOverflow);
  const splice = (start, end, overflowHtml = '') =>
    `${html.slice(0, start)}${overflowHtml}${html.slice(end)}`.replace(/^\s+/, '');

  const comment = html.match(COMMENT_BLOCK_RE);
  if (comment) {
    const allItems = itemsFromListHtml(comment[1]);
    if (allItems.length > 0) {
      const items = allItems.slice(0, 8);
      const overflowText = allItems.slice(8).join(' ');
      const overflowHtml = preserveOverflow && overflowText
        ? `<ul class="takeaways-overflow">${allItems.slice(8).map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`
        : '';
      return {
        items, source: 'comment', variant: 'comment', label: 'Key Takeaways',
        html: splice(comment.index, comment.index + comment[0].length, overflowHtml),
        ...metadata(items, allItems, overflowText),
      };
    }
  }

  const ranges = containerRanges(html);
  const candidates = [...findHeadingMarkers(html, ranges), ...findParagraphMarkers(html, ranges)]
    .sort((a, b) => a.index - b.index);

  for (const marker of candidates) {
    if (marker.variant === 'inline') {
      const packed = packTakeawayText(marker.text, options);
      if (!packed.items.length) continue;
      const overflowHtml = preserveOverflow && packed.overflowText
        ? `<p class="takeaways-overflow">${escapeHtml(packed.overflowText)}</p>`
        : '';
      return {
        items: packed.items,
        source: 'paragraph',
        variant: 'inline',
        label: marker.label,
        html: splice(marker.index, marker.index + marker.length, overflowHtml),
        truncated: packed.truncated,
        wordCount: packed.wordCount,
        totalWordCount: packed.totalWordCount,
        omittedWordCount: countTakeawayWords(packed.overflowText),
        overflowText: packed.overflowText,
        fullText: marker.text.replace(/\n/g, ' '),
      };
    }

    const afterMarker = marker.index + marker.length;
    const rest = html.slice(afterMarker);
    const sectionEnd = takeawaysSectionEnd(rest);
    const sectionHtml = rest.slice(0, sectionEnd);
    let allItems = itemsFromListHtml(sectionHtml);
    if (allItems.length === 0) allItems = itemsFromSectionParagraphs(sectionHtml);
    if (allItems.length === 0) allItems = itemsFromParagraphHtml(sectionHtml);
    if (allItems.length === 0) continue;
    const items = allItems.slice(0, 8);
    const overflowText = allItems.slice(8).join(' ');
    const overflowHtml = preserveOverflow && overflowText
      ? `<ul class="takeaways-overflow">${allItems.slice(8).map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`
      : '';
    return {
      items,
      source: marker.variant === 'heading' ? 'heading' : 'paragraph',
      variant: marker.variant,
      label: marker.label,
      html: splice(marker.index, afterMarker + sectionEnd, overflowHtml),
      ...metadata(items, allItems, overflowText),
    };
  }
  return null;
}

/**
 * Remove an explicit takeaways / TL;DR block from HTML.
 * Safe to call when no block exists (returns input unchanged), when the
 * marker yields no items (unchanged — never strip content we cannot show),
 * and for announcements via { isAnnouncement: true }.
 */
export function stripKeyTakeawaysSection(html, options = {}) {
  if (!html || typeof html !== 'string') return html || '';
  if (options.isAnnouncement) return html;
  return extractExplicit(html, options)?.html ?? html;
}

/**
 * @returns {{ items: string[], source: 'comment'|'heading'|'paragraph'|'synthetic'|'none',
 *   variant: 'comment'|'heading'|'label'|'inline'|'synthetic'|'none'|'announcement',
 *   label?: string, html: string, truncated: boolean, wordCount: number,
 *   totalWordCount: number, omittedWordCount: number, overflowText: string,
 *   fullText: string }}
 * `html` is the input with the explicit takeaways markup removed when source
 * is comment, heading, or paragraph (inline walls included), so a Key
 * Takeaways UI can render without duplicating it in the body.
 */
export function analyzeKeyTakeaways(html, options = {}) {
  if (!html || typeof html !== 'string') return emptyResult('none', 'none', html || '');
  if (options.isAnnouncement) return emptyResult('none', 'announcement', html);

  const explicit = extractExplicit(html, options);
  if (explicit) return explicit;

  // Synthetic: first sentence under each H2 — do not strip body content.
  const takeaways = [];
  const h2Re = /<h2[^>]*>[\s\S]*?<\/h2>([\s\S]*?)(?=<h2[^>]*>|$)/gi;
  let m;
  while ((m = h2Re.exec(html)) !== null) {
    const sectionHtml = m[1] || '';
    const firstP = sectionHtml.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    if (!firstP) continue;
    const text = cleanLi(firstP[1]);
    if (!text) continue;
    const sentenceMatch = text.match(/^[^.!?]{20,240}[.!?]/);
    const sentence = (sentenceMatch ? sentenceMatch[0] : text).trim();
    if (sentence.length >= 30 && sentence.length <= 240) {
      takeaways.push(sentence);
    }
    if (takeaways.length >= 6) break;
  }

  if (takeaways.length > 0) {
    return {
      items: takeaways, source: 'synthetic', variant: 'synthetic', html,
      ...metadata(takeaways, takeaways, ''),
    };
  }

  return emptyResult('none', 'none', html);
}

export function isElevatedTakeawaysSource(source) {
  return source === 'comment' || source === 'heading' || source === 'paragraph';
}

/** Back-compat helper used by callers that only need the bullet list. */
export function extractKeyTakeaways(html, options = {}) {
  return analyzeKeyTakeaways(html, options).items;
}
