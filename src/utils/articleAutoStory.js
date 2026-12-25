// Auto-story extractor: chapters = H2 spine (articleStory.js); each
// stage is a verbatim artifact (code/table/figure/list/numbers) or a
// beat (verbatim heading + sentence). Nothing authored. One extractor,
// SSG + React (idempotent: stripAutoStory removes prior shell/tags/
// inline bars/beat cards). Yields to registered Tier2/3 stories and
// announcements; AUTO_STORY_ENABLED=false reverts to plain article.
import {
  ARTICLE_STORY_ENABLED,
  MIN_CHAPTERS,
  decodeEntities,
  escapeHtmlText,
  extractArticleChapters,
  firstSentence,
} from './articleStory.js';

export const AUTO_STORY_ENABLED = true;
// Living Diagram kill switch: false removes the Diagram button +
// host from every shell (regular + flagship/mini); reading unchanged.
export const LIVING_DIAGRAM_ENABLED = true;
export const AUTO_STORY_MIN_CHAPTERS = MIN_CHAPTERS;
export const AUTO_STORY_STAGE_KINDS = ['code', 'table', 'figure', 'list', 'numbers', 'beat'];

const KIND_LABEL = {
  code: 'Code', table: 'Table', figure: 'Figure',
  list: 'List', numbers: 'By the numbers', beat: 'In brief',
};
export function autoStoryKindLabel(kind) {
  return KIND_LABEL[kind] || KIND_LABEL.beat;
}

const pad2 = (n) => String(n).padStart(2, '0');

function plainText(html) {
  return decodeEntities(String(html || '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function classOf(attrs) {
  const m = String(attrs || '').match(/\bclass\s*=\s*["']([^"']*)["']/i);
  return m ? m[1] : '';
}
function attrOf(attrs, name) {
  const m = String(attrs || '').match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i'));
  return m ? decodeEntities(m[1]) : '';
}

// Containers whose contents are never stage material: end-matter,
// navigation, the beats/kickers themselves, collapsibles (a clone
// would duplicate hidden content), and anything interactive.
const SKIP_CLASS = /(^|\s)(article-story-beats|article-chapter-kicker|auto-story|inline-stage|hybrid-related|author-card|u2-takeaways|article-toc|ds-stage|deh-scrolly|newsletter|share-|related-)/;
const SKIP_TAGS = new Set([
  'script', 'style', 'template', 'nav', 'aside', 'details', 'form',
  'button', 'select', 'textarea', 'noscript', 'svg',
]);

/** Strip prior shell/tags/bars: idempotent SSG -> React, kill-switch safe. */
export function stripAutoStory(html) {
  return String(html || '')
    .replace(/<script\b[^>]*\bdata-deh-boot-shell\b[^>]*>[\s\S]*?<\/script>\s*/gi, '')
    .replace(/<div\b[^>]*\bdata-inline-beat\b[^>]*>[\s\S]*?<\/div>\s*/gi, '')
    .replace(/<span\b[^>]*\bdata-inline-bar\b[^>]*>[\s\S]*?<\/span>\s*/gi, '')
    .replace(/<div\b[^>]*\bdata-auto-mode-bar\b[^>]*>[\s\S]*?<\/div>\s*/gi, '')
    .replace(/<section\b[^>]*\bdata-living-diagram-host\b[^>]*>[\s\S]*?<\/section>\s*/gi, '')
    .replace(/<aside\b[^>]*\bdata-auto-story\b[^>]*>[\s\S]*?<\/aside>\s*/gi, '')
    .replace(/\sdata-(?:auto-story-(?:stage|kind|heading)|inline-stage)\s*=\s*["'][^"']*["']/gi, '');
}

/** Sanitise a stage clone: no ids/interactive/handlers/styles; links unwrap. */
export function sanitizeStageHtml(html) {
  let out = String(html || '');
  out = out.replace(/<(script|style|iframe|object|embed|form|button|select|textarea|noscript|template|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  out = out.replace(/<(input|link|meta|base)\b[^>]*>/gi, '');
  // Unwrap links: the stage is a preview, the chapter keeps the link.
  out = out.replace(/<a\b[^>]*>([\s\S]*?)<\/a\s*>/gi, '$1');
  out = out.replace(/\s(?:id|name|tabindex|style|target|rel|loading|sizes)\s*=\s*("[^"]*"|'[^']*')/gi, '');
  out = out.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, '');
  out = out.replace(/\sdata-(?:story|qm|auto-story)[\w-]*\s*=\s*("[^"]*"|'[^']*')/gi, '');
  out = out.replace(/\s(?:href|src|xlink:href)\s*=\s*(["'])\s*javascript:[^"']*\1/gi, '');
  return out.trim();
}

// Stage candidate scanner: figure/pre/table/ul/ol/img/p(numbers);
// a root consumes its subtree (same-tag depth counting for closes).

const TAG_RE = /<(\/?)([a-z][a-z0-9-]*)\b([^>]*)>/gi;
const VOID = new Set(['img', 'br', 'hr', 'input', 'meta', 'link', 'source', 'wbr']);

function findClose(html, tag, from) {
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
  re.lastIndex = from;
  let depth = 1;
  let m;
  while ((m = re.exec(html)) !== null) {
    if (m[1]) { depth -= 1; if (!depth) return m.index + m[0].length; }
    else if (!/\/>$/.test(m[0])) depth += 1;
  }
  return html.length;
}

const NUMBER_RE = /(?:₹|\$|€|£)?\d[\d,]*(?:\.\d+)?(?:\s?(?:%|×|ms|GB|MB|TB|KB|DBU|credits?|rows?|seconds?|minutes?|hours?|days?))?/g;

/** Verbatim numeric tokens in a sentence (bare years don't count). */
export function numericTokens(sentence) {
  const tokens = String(sentence || '').match(NUMBER_RE) || [];
  return tokens.filter((t) => {
    const bare = t.replace(/[₹$€£,\s]/g, '');
    if (/^(19|20)\d{2}$/.test(bare)) return false; // a year is not a metric
    return /\d/.test(t);
  });
}

/** The complete sentence in a paragraph carrying the most numbers. */
function bestNumbersSentence(text) {
  let best = null;
  let rest = String(text || '');
  while (rest.length > 0) {
    const sentence = firstSentence(rest);
    if (!sentence) break;
    const nums = numericTokens(sentence);
    const strong = nums.filter((t) => /[%×₹$€£]|GB|MB|TB|KB|DBU|credits?|rows?|seconds?|minutes?|hours?|days?/.test(t)).length;
    if (sentence.length >= 40 && sentence.length <= 340
      && (nums.length >= 3 || (nums.length >= 2 && strong >= 1))) {
      const score = 30 + Math.min(nums.length * 4, 16);
      if (!best || score > best.score) best = { sentence, numbers: nums, score };
    }
    if (sentence.length >= rest.length) break;
    rest = rest.slice(sentence.length).trim();
    if (!rest) break;
  }
  return best;
}

/** Fallback beat sentence: one complete verbatim sentence, bounded. */
function beatSentence(sectionHtml, chapter) {
  const pRe = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  let m;
  let firstUsable = '';
  while ((m = pRe.exec(sectionHtml)) !== null) {
    if (SKIP_CLASS.test(classOf(m[1]))) continue;
    const text = plainText(m[2]);
    if (text.length < 20) continue;
    const sentence = firstSentence(text);
    if (!firstUsable) firstUsable = sentence;
    // Prefer a sentence that actually terminates and fits the stage.
    if (/[.!?]["'”]?$/.test(sentence) && sentence.length >= 30 && sentence.length <= 340) {
      return sentence;
    }
  }
  const fallback = chapter.firstSentence || firstUsable;
  return fallback.length <= 340 ? fallback : firstSentence(fallback);
}

function classifyCandidate(tag, attrs, inner, outer) {
  const cls = classOf(attrs);
  const text = plainText(inner);
  if (tag === 'figure' || tag === 'pre') {
    const isCode = tag === 'pre' || /(^|\s)article-code(\s|$)/.test(cls) || /<pre\b/i.test(inner);
    if (isCode) {
      const lines = Number(attrOf(attrs, 'data-lines'))
        || (inner.match(/article-code-line/g) || []).length
        || text.split('\n').filter(Boolean).length;
      if (text.length < 30 && lines < 2) return null;
      const lede = inner.match(/<p\b[^>]*class="[^"]*article-code-lede[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
      return {
        kind: 'code', score: 50 + Math.min(lines, 12),
        caption: lede ? plainText(lede[1]) : attrOf(attrs, 'data-lang'),
        html: outer,
      };
    }
    if (/<table\b/i.test(inner)) return classifyCandidate('table', attrs, inner, outer);
    const hasMedia = /<img\b[^>]*\bsrc\s*=/i.test(inner) || /<svg\b/i.test(inner) || /<video\b/i.test(inner);
    if (!hasMedia) return null;
    const cap = inner.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i);
    const caption = cap ? plainText(cap[1]) : '';
    return { kind: 'figure', score: 62 + (caption ? 5 : 0), caption, html: outer };
  }
  if (tag === 'table') {
    const rows = (inner.match(/<tr\b/gi) || []).length;
    const cells = (inner.match(/<t[dh]\b/gi) || []).length;
    if (rows < 2 || cells < 4 || text.length < 20) return null;
    const cols = Math.max(1, Math.round(cells / rows));
    const cap = inner.match(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i);
    return {
      kind: 'table', score: 52 + Math.min(rows, 10) + Math.min(cols, 5),
      caption: cap ? plainText(cap[1]) : '', html: outer,
    };
  }
  if (tag === 'ul' || tag === 'ol') {
    const items = (inner.match(/<li\b/gi) || []).length;
    if (items < 3 || text.length < 60) return null;
    // Link-list chrome (related/TOC) is not a stage.
    const linkText = [...inner.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)]
      .reduce((n, a) => n + plainText(a[1]).length, 0);
    if (text.length && linkText / text.length > 0.7) return null;
    return { kind: 'list', score: 34 + Math.min(items * 2, 16), caption: '', html: outer };
  }
  if (tag === 'img') {
    if (!attrOf(attrs, 'src')) return null;
    return { kind: 'figure', score: 58, caption: attrOf(attrs, 'alt'), html: outer };
  }
  if (tag === 'p') {
    if (text.length < 40) return null;
    const found = bestNumbersSentence(text);
    if (!found) return null;
    return {
      kind: 'numbers', score: found.score, caption: '',
      sentence: found.sentence, numbers: found.numbers, html: outer,
    };
  }
  return null;
}

const CANDIDATE_TAGS = new Set(['figure', 'pre', 'table', 'ul', 'ol', 'img', 'p']);

/** Best verbatim stage for one chapter slice, or the fallback beat. */
function pickStage(sectionHtml, chapter) {
  let best = null;
  TAG_RE.lastIndex = 0;
  let m;
  let skipUntil = -1;
  const stack = [];
  while ((m = TAG_RE.exec(sectionHtml)) !== null) {
    const [raw, closing, tagRaw, attrs] = m;
    const tag = tagRaw.toLowerCase();
    if (m.index < skipUntil) continue;
    if (closing) {
      const at = stack.lastIndexOf(tag);
      if (at >= 0) stack.length = at;
      continue;
    }
    const selfClosing = /\/>$/.test(raw) || VOID.has(tag);
    const cls = classOf(attrs);
    const skip = SKIP_TAGS.has(tag) || SKIP_CLASS.test(cls)
      || /\bdata-scrolly-story\b/i.test(attrs) || /\bdata-auto-story\b/i.test(attrs);
    if (skip && !selfClosing) {
      skipUntil = findClose(sectionHtml, tag, TAG_RE.lastIndex);
      continue;
    }
    const nested = stack.some((t) => ['li', 'ul', 'ol', 'blockquote', 'td', 'th', 'figcaption'].includes(t));
    if (CANDIDATE_TAGS.has(tag) && !nested && !(tag === 'p' && stack.includes('figure'))) {
      const end = selfClosing ? m.index + raw.length : findClose(sectionHtml, tag, TAG_RE.lastIndex);
      const outer = sectionHtml.slice(m.index, end);
      const inner = selfClosing ? '' : outer.slice(raw.length, outer.length - (outer.match(/<\/[a-z][a-z0-9-]*\s*>$/i)?.[0].length || 0));
      const candidate = classifyCandidate(tag, attrs, inner, outer);
      if (candidate && (!best || candidate.score > best.score)) {
        best = { ...candidate, offset: m.index };
      }
      // Candidate root consumes its subtree, win or lose.
      skipUntil = end;
      continue;
    }
    if (!selfClosing) stack.push(tag);
  }
  if (best) {
    return {
      kind: best.kind,
      label: autoStoryKindLabel(best.kind),
      caption: best.caption || '',
      sentence: best.sentence || '',
      numbers: best.numbers || [],
      html: sanitizeStageHtml(best.html),
      score: best.score,
      tagOffset: best.offset,
    };
  }
  return {
    kind: 'beat',
    label: autoStoryKindLabel('beat'),
    caption: '',
    sentence: beatSentence(sectionHtml, chapter),
    numbers: [],
    html: '',
    score: 0,
    tagOffset: -1,
  };
}

/** Extract story, or null (kill switch/yield/<MIN_CHAPTERS/bad input). */
export function extractAutoStory(html, opts = {}) {
  if (!AUTO_STORY_ENABLED || !ARTICLE_STORY_ENABLED || opts.enabled === false) return null;
  if (!html || typeof html !== 'string' || opts.announcement) return null;
  if (opts.registeredStory || opts.scrollyMeta || opts.hasRegisteredStory) return null;
  try {
    const sourceHtml = stripAutoStory(html);
    // A baked registry story in the body owns the spectacle.
    if (/\bdata-scrolly-story\b/i.test(sourceHtml)) return null;
    const spine = extractArticleChapters(sourceHtml, { interactive: opts.interactive });
    if (spine.length < AUTO_STORY_MIN_CHAPTERS) return null;
    const chapters = spine.map((chapter, i) => {
      const bodyStart = chapter.start + chapter.raw.length;
      let sectionEnd = i + 1 < spine.length ? spine[i + 1].start : sourceHtml.length;
      // The chapter ends at the first non-chapter h2 (FAQ / related /
      // end-matter tail): its artifacts are not this chapter's stage.
      const tail = sourceHtml.slice(bodyStart, sectionEnd);
      const stray = tail.search(/<h2\b/i);
      if (stray >= 0) sectionEnd = bodyStart + stray;
      const section = sourceHtml.slice(bodyStart, sectionEnd)
        .replace(/<section\b[^>]*data-scrolly-story[^>]*>[\s\S]*?<\/section>/gi, '');
      const stage = pickStage(section, chapter);
      if (stage.tagOffset >= 0) stage.tagOffset += bodyStart;
      const { index, number, total, label, id, heading, firstSentence: sentence,
        artifacts, artifactLabel, interactive, interactiveHref, interactiveTitle } = chapter;
      return {
        index, number, total, label, id, heading, firstSentence: sentence,
        artifacts, artifactLabel, interactive, interactiveHref, interactiveTitle,
        stage, headingOffset: chapter.start,
      };
    });
    return { total: chapters.length, chapters, sourceHtml };
  } catch {
    return null;
  }
}

/**
 * Tag headings/artifacts for the engine and bake the inline stage bar
 * as a SIBLING before each artifact (never inside table/ul/pre/img:
 * invalid + foster-parented) so space is reserved pre-JS (CLS 0).
 * Beat chapters get an inline beat card after the heading (verbatim
 * heading + sentence). html must be story.sourceHtml, else re-extract.
 */
const stageBarHtml = (n) => `<span class="inline-stage-bar" data-inline-bar="${n}">Stage ${pad2(n)}`
  + '<button type="button" data-inline-replay>Replay</button>'
  + '<button type="button" data-inline-zoom>Zoom</button></span>';

export function tagAutoStoryArtifacts(html, story) {
  if (!story || !Array.isArray(story.chapters)) return stripAutoStory(html);
  const source = html === story.sourceHtml ? html : null;
  const active = source ? story : extractAutoStory(html);
  if (!active) return stripAutoStory(html);
  const base = source || active.sourceHtml;
  const inserts = [];
  for (const chapter of active.chapters) {
    inserts.push([chapter.headingOffset + 3, ` data-auto-story-heading="${chapter.number}"`]);
    if (chapter.stage.tagOffset >= 0) {
      const at = chapter.stage.tagOffset;
      const tagEnd = base.indexOf('>', at);
      const tagName = (base.slice(at + 1, tagEnd).match(/^[a-z][a-z0-9-]*/i) || [''])[0];
      inserts.push([at, stageBarHtml(chapter.number)]);
      inserts.push([at + 1 + tagName.length,
        ` data-auto-story-stage="${chapter.number}" data-inline-stage="${chapter.number}" data-auto-story-kind="${chapter.stage.kind}"`]);
    } else if (chapter.stage.sentence) {
      const close = base.indexOf('</h2>', chapter.headingOffset);
      if (close >= 0) {
        inserts.push([close + 5,
          `<div class="inline-stage inline-beat" data-inline-beat="${chapter.number}">`
          + stageBarHtml(chapter.number)
          + `<p class="inline-beat-title">${escapeHtmlText(chapter.heading)}</p>`
          + `<p>${escapeHtmlText(chapter.stage.sentence)}</p></div>`]);
      }
    }
  }
  let out = base;
  for (const [at, text] of inserts.sort((a, b) => b[0] - a[0])) {
    out = out.slice(0, at) + text + out.slice(at);
  }
  return out;
}

function sentenceHtml(sentence, numbers) {
  let out = escapeHtmlText(sentence);
  for (const token of [...new Set(numbers || [])].sort((a, b) => b.length - a.length)) {
    const escaped = escapeHtmlText(token).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`(?<![\\d.,])${escaped}(?![\\d])`, 'g'),
      `<strong class="auto-story-num">${escapeHtmlText(token)}</strong>`);
  }
  return out;
}

// A first-chapter artifact this large would bloat every SSG page; the
// shell falls back to the beat and the engine clones the real stage
// on enhance (fixed stage box, so the swap shifts nothing).
const SHELL_STAGE_MAX_BYTES = 32768;

/** One stage layer — the exact markup the engine builds per chapter. */
export function autoStoryLayerHtml(chapter, { shell = false } = {}) {
  const { stage } = chapter;
  const useArtifact = stage.html && (!shell || stage.html.length <= SHELL_STAGE_MAX_BYTES);
  const body = useArtifact
    ? `<div class="auto-story-artifact" data-kind="${stage.kind}" aria-hidden="true">${stage.html}</div>`
    : `<p class="auto-story-sentence">${sentenceHtml(stage.sentence || chapter.firstSentence || '', stage.numbers)}</p>`;
  return `<div class="auto-story-layer is-active" data-auto-story-layer data-chapter="${chapter.number}">`
    + `<p class="auto-story-chapter">${chapter.label}</p>`
    + `<p class="auto-story-title">${escapeHtmlText(chapter.heading)}</p>`
    + `<p class="auto-story-kind">${escapeHtmlText(stage.label)}</p>`
    + body + '</div>';
}

/** Shell: mode bar + panel (hidden until Story opt-in; no-JS safe). */
export function renderAutoStoryShellHtml(story) {
  if (!story || !Array.isArray(story.chapters) || story.chapters.length < AUTO_STORY_MIN_CHAPTERS) {
    return '';
  }
  const { chapters, total } = story;
  const first = chapters[0];
  const ticks = chapters.map((c) => (
    `<a class="auto-story-tick${c.number === 1 ? ' is-active' : ''}" data-auto-story-tick="${c.number}"`
    + ` href="#${escapeHtmlText(c.id)}" aria-label="Chapter ${c.number}: ${escapeHtmlText(c.heading)}"`
    + `${c.number === 1 ? ' aria-current="true"' : ''}><i aria-hidden="true"></i></a>`
  )).join('');
  const all = chapters.map((c) => (
    `<li><a data-auto-story-goto="${c.number}" href="#${escapeHtmlText(c.id)}">`
    + `<span class="auto-story-all-index">${pad2(c.number)}</span>`
    + `<span class="auto-story-all-label">${escapeHtmlText(c.heading)}</span></a></li>`
  )).join('');
  const modeBar = '<div class="auto-mode-bar" data-auto-mode-bar role="group" aria-label="Reading mode">'
    + '<button type="button" data-auto-mode="read" aria-pressed="true" class="is-on">▤ Read</button>'
    + '<button type="button" data-auto-mode="story" aria-pressed="false">✦ Story</button>'
    + (LIVING_DIAGRAM_ENABLED
      ? '<button type="button" data-living-diagram-toggle aria-pressed="false">◈ Diagram</button>'
      : '')
    + '<span class="auto-mode-hint">Inline stages · Story pins a morphing stage</span></div>'
    // Diagram host: in-flow below the mode bar, hidden until opt-in
    // (html.js mode bar only, so no-JS sees no dead chrome). The lazy
    // engine fills it; closed it reserves nothing and covers no prose.
    + (LIVING_DIAGRAM_ENABLED
      ? '<section class="living-diagram-host" data-living-diagram-host hidden aria-label="Living diagram"></section>'
      : '');
  return modeBar + `<aside class="auto-story" data-auto-story data-auto-story-total="${total}" data-auto-story-current="1" aria-label="Article story companion">`
    + '<div class="auto-story-head">'
    + '<p class="auto-story-kicker">Story companion</p>'
    + `<p class="auto-story-bar-title" data-auto-story-bar-title>${escapeHtmlText(first.heading)}</p>`
    + `<p class="auto-story-count" aria-hidden="true"><span data-auto-story-current-label>01</span>/${pad2(total)}</p>`
    + '<button type="button" class="auto-story-collapse" data-auto-story-collapse aria-expanded="true" aria-label="Collapse story companion"><span aria-hidden="true">–</span></button>'
    + '<button type="button" class="auto-story-hide" data-auto-story-hide aria-label="Hide story companion"><span aria-hidden="true">×</span></button>'
    + '</div>'
    + `<nav class="auto-story-ticks" aria-label="Chapters">${ticks}</nav>`
    + `<div class="auto-story-stage" data-auto-story-stage-box>${autoStoryLayerHtml(first, { shell: true })}</div>`
    + '<div class="auto-story-foot">'
    + `<a class="auto-story-prev is-disabled" data-auto-story-prev href="#${escapeHtmlText(first.id)}" aria-disabled="true"><span aria-hidden="true">←</span> Prev</a>`
    + `<details class="auto-story-all"><summary>All ${total} chapters</summary><ol>${all}</ol></details>`
    + `<a class="auto-story-next" data-auto-story-next href="#${escapeHtmlText(chapters[1].id)}">Next <span aria-hidden="true">→</span></a>`
    + '</div>'
    + '<div class="auto-story-tools">'
    + '<button type="button" data-auto-story-replay>Replay</button>'
    + '<button type="button" data-auto-story-run>Run</button>'
    + '<button type="button" data-auto-story-zoom>Zoom</button>'
    + '<button type="button" data-auto-story-copy>Copy</button>'
    + '<button type="button" data-auto-story-share aria-label="Share chapter">Share</button>'
    + (LIVING_DIAGRAM_ENABLED
      ? '<button type="button" data-living-diagram-toggle aria-pressed="false">◈ Diagram</button>'
      : '')
    + '<button type="button" data-auto-story-exit aria-label="Exit story">Exit</button>'
    + '</div>'
    + '<p class="auto-story-live" data-auto-story-live aria-live="polite"></p>'
    + '</aside>';
}

/**
 * Cold-load boot state for the shell string (React path; the SSG
 * parser script mirrors this in the DOM). Story/Diagram requested
 * or restored must paint in its final state — Read is-on/aria, a
 * hidden panel and a collapsed diagram host would flash for one
 * frame and then jump when the engine mounts. Pure string flip:
 * is-on + aria-pressed on mode/diagram buttons, is-story-open on
 * the panel, is-open + unhidden on the diagram host (CSS reserves
 * its final height while empty). Idempotent.
 */
export function applyAutoStoryBootState(html, { story = false, diagram = false } = {}) {
  if (!html || (!story && !diagram)) return html || '';
  let out = String(html);
  const flipButton = (tag, on) => {
    let next = tag.replace(/\saria-pressed="[^"]*"/i, ` aria-pressed="${on}"`);
    if (!/\saria-pressed=/i.test(next)) next = next.replace(/>$/, ` aria-pressed="${on}">`);
    const cls = next.match(/\sclass="([^"]*)"/i);
    const names = new Set((cls ? cls[1] : '').split(/\s+/).filter(Boolean));
    if (on) names.add('is-on'); else names.delete('is-on');
    const value = [...names].join(' ');
    if (cls) next = next.replace(/\sclass="[^"]*"/i, value ? ` class="${value}"` : '');
    else if (value) next = next.replace(/>$/, ` class="${value}">`);
    return next;
  };
  if (story) {
    out = out.replace(/<button\b[^>]*\bdata-auto-mode="(read|story)"[^>]*>/gi,
      (tag, mode) => flipButton(tag, mode === 'story'));
    out = out.replace(/<aside\b[^>]*\bdata-auto-story\b[^>]*>/i, (tag) => {
      if (/\bis-story-open\b/.test(tag)) return tag;
      return /\sclass="[^"]*"/i.test(tag)
        ? tag.replace(/\sclass="([^"]*)"/i, (m, cls) => ` class="${cls.replace(/\bis-hidden\b/g, '').trim()} is-story-open"`)
        : tag.replace(/>$/, ' class="is-story-open">');
    });
  }
  if (diagram) {
    out = out.replace(/<button\b[^>]*\bdata-living-diagram-toggle\b[^>]*>/gi,
      (tag) => flipButton(tag, true));
    out = out.replace(/<section\b[^>]*\bdata-living-diagram-host\b[^>]*>/i, (tag) => {
      let next = tag.replace(/\shidden(?=[\s>])/i, '');
      if (!/\bis-open\b/.test(next)) {
        next = /\sclass="[^"]*"/i.test(next)
          ? next.replace(/\sclass="([^"]*)"/i, ' class="$1 is-open"')
          : next.replace(/>$/, ' class="is-open">');
      }
      return next;
    });
  }
  return out;
}

/** One-call SSG/React integration: { story, shellHtml, html }. */
export function applyAutoStory(html, opts = {}) {
  const story = extractAutoStory(html, opts);
  if (!story) return { story: null, shellHtml: '', html: stripAutoStory(html) };
  return {
    story,
    shellHtml: renderAutoStoryShellHtml(story),
    html: tagAutoStoryArtifacts(story.sourceHtml, story),
  };
}
