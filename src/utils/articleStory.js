// src/utils/articleStory.js — H2 story spine for every article.
//
// Owner correction (25 Dec 2026): articles were never broken, the
// storytelling was invisible — SSG articles carried data-story only on
// end-matter (ladder/related) and Tier 1 fade is unlabelled. The spine
// makes the story visible in the body itself, derived from the article
// as written (no authoring, no invented copy):
//
//   Layer A — a chapter kicker before every body <h2>: "Chapter NN/NN",
//     progress ticks, and an artifact chip counting what the chapter
//     actually contains (code blocks / tables / figures). The h2 also
//     gains data-story="section" so in-body reveal is labelled.
//   Layer B — "The story in four beats" replacing the TOC strip:
//     up to four evenly-spaced chapters, each the verbatim heading +
//     verbatim first sentence of that chapter, anchored; an
//     "All N chapters" expand lists every chapter.
//
// One extractor, two renderers: SSG (generateStaticPagesIncremental)
// bakes kickers + beats into static HTML; React (ArticlePage +
// TableOfContents) runs the same functions on the live/SSG HTML.
// Injection is idempotent (existing kickers are stripped first), so
// React re-rendering SSG HTML never doubles them.
//
// Non-blocking contract (docs/storytelling-system.md): kill switch
// below reverts every article to plain (kickers stripped, no beats);
// fewer than MIN_CHAPTERS body chapters degrades to the plain article
// (old TOC behaviour); any malformed input returns the input untouched.
// Heading/sentence text is copied verbatim from the article — the
// spine adds navigation chrome, never new claims.

export const ARTICLE_STORY_ENABLED = true;
export const MIN_CHAPTERS = 3;
export const MAX_BEATS = 4;

// Utility / end-matter headings are not chapters. Everything else with
// real text is — including Conclusion, which is a legitimate final beat.
const EXCLUDED_HEADING =
  /^(tl;?dr|key takeaways?|frequently asked questions?|faq|try it in the tool|keep the reference open|keep exploring|keep going|related( reading| articles| tools| posts)?|next steps?|cite this article|about the author|more articles|references|sources|further reading|newsletter|table of contents|contents|share this|discussion|comments)\b/i;
const EXCLUDED_ATTRS = /hybrid-related-h|author-card-name|data-story-spine\s*=\s*["']off["']/i;

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“',
  mdash: '—', ndash: '–', hellip: '…', middot: '·',
};

export function decodeEntities(text) {
  return String(text || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
}

export function escapeHtmlText(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function plainText(html) {
  return decodeEntities(String(html || '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 60);
}

const ABBREVIATIONS = new Set([
  'e.g', 'i.e', 'etc', 'vs', 'mr', 'mrs', 'ms', 'dr', 'st', 'approx',
  'fig', 'no', 'al', 'inc', 'ltd', 'u.s', 'u.k',
]);

/** First sentence of a plain-text paragraph, verbatim. */
export function firstSentence(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (ch !== '.' && ch !== '!' && ch !== '?') continue;
    const next = clean[i + 1];
    if (next && next !== ' ' && next !== '"' && next !== '”' && next !== "'") continue;
    if (ch === '.') {
      if (clean[i - 1] === '.' || next === '.') continue; // ellipsis
      // Decimals (1.5) and abbreviations (e.g. / etc.) are not endings.
      if (/\d/.test(clean[i - 1] || '') && /\d/.test(next || '')) continue;
      const before = clean.slice(0, i).split(' ').pop().toLowerCase();
      if (ABBREVIATIONS.has(before)) continue;
      if (/^[a-z]$/.test(before)) continue; // initials / "e." of e.g.
    }
    // Include a closing quote in the sentence.
    let end = i + 1;
    if (clean[end] === '"' || clean[end] === '”' || clean[end] === "'") end += 1;
    return clean.slice(0, end).trim();
  }
  return clean;
}

function countMatches(html, regex) {
  return (String(html).match(regex) || []).length;
}

/** Artifact counts for one chapter slice — what the reader will meet. */
export function countArtifacts(sectionHtml) {
  const html = String(sectionHtml || '');
  // Code blocks and tables ship wrapped in <figure> (article-code /
  // wp-block-table); those figures are the code/table already counted,
  // not figures. Image figures + standalone images are the figures.
  let imageFigures = 0;
  let imgsInFigures = 0;
  const figureRe = /<figure\b([^>]*)>/gi;
  let m;
  while ((m = figureRe.exec(html)) !== null) {
    const cls = (m[1].match(/\bclass\s*=\s*["']([^"']*)["']/i) || [])[1] || '';
    if (!/(^|\s)(article-code|wp-block-table|wp-block-gallery|ds-stage)(\s|$)/.test(cls)) {
      imageFigures += 1;
    }
    // Images inside any figure (gallery inners included) are counted
    // via their figure, never again as standalone images.
    let depth = 1;
    const scan = /<\/?figure\b[^>]*>|<img\b/gi;
    scan.lastIndex = figureRe.lastIndex;
    let s;
    while ((s = scan.exec(html)) !== null && depth > 0) {
      if (/^<img/i.test(s[0])) imgsInFigures += 1;
      else if (/^<\//.test(s[0])) depth -= 1;
      else depth += 1;
    }
    // Galleries nest image figures: let the outer scan fall through
    // so the inners count as the figures (standalone clamps at 0).
    if (!/(^|\s)wp-block-gallery(\s|$)/.test(cls)) {
      figureRe.lastIndex = Math.max(figureRe.lastIndex, scan.lastIndex);
    }
  }
  const images = countMatches(html, /<img\b/gi);
  return {
    code: countMatches(html, /<pre\b/gi),
    tables: countMatches(html, /<table\b/gi),
    figures: imageFigures + Math.max(0, images - imgsInFigures),
  };
}

export function artifactLabel(artifacts) {
  const parts = [];
  if (artifacts.code) parts.push(`${artifacts.code} code`);
  if (artifacts.tables) parts.push(`${artifacts.tables} table${artifacts.tables === 1 ? '' : 's'}`);
  if (artifacts.figures) parts.push(`${artifacts.figures} figure${artifacts.figures === 1 ? '' : 's'}`);
  return parts.join(' · ');
}

const pad2 = (n) => String(n).padStart(2, '0');

/**
 * Extract body chapters from article HTML.
 * opts.interactive: { anchorHeading, href, title } for a registered
 * Tier 2/3 story — the chapter whose heading matches carries the
 * "Interactive chapters" chip (this replaces the old flagship signpost).
 * Returns [] when the kill switch is off or input is unusable; callers
 * degrade below MIN_CHAPTERS.
 */
export function extractArticleChapters(html, opts = {}) {
  if (!ARTICLE_STORY_ENABLED || !html || typeof html !== 'string') return [];
  try {
    // Scrolly static sections are not body chapters (their headings are
    // styled <p> by contract, but stay safe if that ever changes).
    const scrollyRanges = [];
    const scrollyRe = /<section\b[^>]*data-scrolly-story[^>]*>/gi;
    let sm;
    while ((sm = scrollyRe.exec(html)) !== null) {
      const close = html.indexOf('</section>', sm.index);
      scrollyRanges.push([sm.index, close > sm.index ? close + 10 : html.length]);
    }
    const inScrolly = (pos) => scrollyRanges.some(([a, b]) => pos >= a && pos < b);

    const headingRe = /<h2\b([^>]*)>([\s\S]*?)<\/h2>/gi;
    const found = [];
    let match;
    while ((match = headingRe.exec(html)) !== null) {
      const attrs = match[1] || '';
      const heading = plainText(match[2]);
      if (heading.length < 3) continue;
      if (EXCLUDED_HEADING.test(heading) || EXCLUDED_ATTRS.test(attrs)) continue;
      if (inScrolly(match.index)) continue;
      const idMatch = attrs.match(/\bid\s*=\s*["']([^"']+)["']/i);
      found.push({
        heading,
        attrs,
        id: idMatch ? idMatch[1] : '',
        start: match.index,
        bodyStart: match.index + match[0].length,
        raw: match[0],
      });
    }

    const usedIds = new Set(found.map((c) => c.id).filter(Boolean));
    const total = found.length;
    return found.map((chapter, i) => {
      let { id } = chapter;
      if (!id) {
        const base = slugify(chapter.heading) || `chapter-${i + 1}`;
        id = base;
        let n = 2;
        while (usedIds.has(id)) { id = `${base}-${n}`; n += 1; }
        usedIds.add(id);
      }
      const sectionEnd = i + 1 < total ? found[i + 1].start : html.length;
      // The static scrolly stack sits inside its anchor chapter; its
      // figures/tables are the story's, not the chapter's artifacts.
      const section = html.slice(chapter.bodyStart, sectionEnd)
        .replace(/<section\b[^>]*data-scrolly-story[^>]*>[\s\S]*?<\/section>/gi, '');
      // First real paragraph of the chapter (skip empty/spacer <p>).
      let sentence = '';
      const pRe = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
      let pm;
      while ((pm = pRe.exec(section)) !== null) {
        const text = plainText(pm[1]);
        if (text.length >= 20) { sentence = firstSentence(text); break; }
      }
      const artifacts = countArtifacts(section);
      const interactive = Boolean(
        opts.interactive && opts.interactive.anchorHeading === chapter.heading
      );
      return {
        index: i,
        number: i + 1,
        total,
        label: `Chapter ${pad2(i + 1)}/${pad2(total)}`,
        id,
        heading: chapter.heading,
        firstSentence: sentence,
        artifacts,
        artifactLabel: artifactLabel(artifacts),
        interactive,
        interactiveHref: interactive ? opts.interactive.href : '',
        interactiveTitle: interactive ? opts.interactive.title || '' : '',
        start: chapter.start,
        raw: chapter.raw,
        attrs: chapter.attrs,
      };
    });
  } catch {
    return [];
  }
}

/** Up to MAX_BEATS evenly spaced chapters, first and last included. */
export function selectStoryBeats(chapters) {
  if (!Array.isArray(chapters) || chapters.length <= MAX_BEATS) return chapters || [];
  const last = chapters.length - 1;
  const picks = [0, Math.round(last / 3), Math.round((2 * last) / 3), last];
  return [...new Set(picks)].map((i) => chapters[i]);
}

function ticksHtml(chapter) {
  let ticks = '';
  for (let i = 0; i < chapter.total; i += 1) {
    ticks += `<i${i <= chapter.index ? ' class="is-done"' : ''}></i>`;
  }
  return `<span class="article-chapter-ticks" aria-hidden="true">${ticks}</span>`;
}

export function chapterKickerHtml(chapter) {
  const chip = chapter.artifactLabel
    ? `<span class="article-chapter-artifacts">${escapeHtmlText(chapter.artifactLabel)}</span>`
    : '';
  const interactive = chapter.interactive
    ? `<a class="article-story-chip" href="${escapeHtmlText(chapter.interactiveHref)}">Interactive chapters${chapter.interactiveTitle ? `: ${escapeHtmlText(chapter.interactiveTitle)}` : ''}</a>`
    : '';
  return `<p class="article-chapter-kicker" data-story-spine="chapter" data-chapter="${chapter.number}">`
    + `<span class="article-chapter-label">${chapter.label}</span>`
    + ticksHtml(chapter) + chip + interactive + '</p>';
}

const KICKER_RE = /<p\b[^>]*data-story-spine\s*=\s*["']chapter["'][^>]*>[\s\S]*?<\/p>\s*/gi;

/**
 * Layer A: insert a chapter kicker before every body h2 and label the
 * h2 data-story="section" (in-body, not end-matter). Idempotent.
 * Degrades to the plain article below MIN_CHAPTERS / kill switch off
 * (existing kickers are stripped so the switch really reverts).
 */
export function injectChapterKickers(html, opts = {}) {
  if (!html || typeof html !== 'string') return html;
  const stripped = html.replace(KICKER_RE, '');
  if (!ARTICLE_STORY_ENABLED) return stripped;
  try {
    const chapters = extractArticleChapters(stripped, opts);
    if (chapters.length < MIN_CHAPTERS) return stripped;
    let out = '';
    let cursor = 0;
    for (const chapter of chapters) {
      out += stripped.slice(cursor, chapter.start);
      out += chapterKickerHtml(chapter);
      let h2 = chapter.raw;
      if (!/\bid\s*=/.test(chapter.attrs)) {
        h2 = h2.replace(/<h2\b/i, `<h2 id="${escapeHtmlText(chapter.id)}"`);
      }
      if (!/\bdata-story\s*=/.test(chapter.attrs)) {
        h2 = h2.replace(/<h2\b/i, '<h2 data-story="section"');
      }
      if (!/\bdata-chapter\s*=/.test(chapter.attrs)) {
        h2 = h2.replace(/<h2\b/i, `<h2 data-chapter="${chapter.number}"`);
      }
      out += h2;
      cursor = chapter.start + chapter.raw.length;
    }
    out += stripped.slice(cursor);
    return out;
  } catch {
    return stripped;
  }
}

const BEAT_WORDS = { 3: 'three', 4: 'four' };

/**
 * Layer B static markup (SSG / no-JS). React renders the same classes
 * from the same chapters in TableOfContents. Returns '' below
 * MIN_CHAPTERS so callers fall back to the plain TOC.
 */
export function renderStoryBeatsHtml(chapters) {
  if (!ARTICLE_STORY_ENABLED || !Array.isArray(chapters) || chapters.length < MIN_CHAPTERS) {
    return '';
  }
  const beats = selectStoryBeats(chapters);
  const word = BEAT_WORDS[beats.length] || String(beats.length);
  const beatItems = beats.map((chapter) => (
    `<li><a class="article-story-beat" href="#${escapeHtmlText(chapter.id)}">`
    + `<span class="article-story-beat-chapter">${chapter.label}</span>`
    + `<span class="article-story-beat-heading">${escapeHtmlText(chapter.heading)}</span>`
    + (chapter.firstSentence
      ? `<span class="article-story-beat-sentence">${escapeHtmlText(chapter.firstSentence)}</span>`
      : '')
    + (chapter.interactive
      ? `<span class="article-story-chip">Interactive chapters${chapter.interactiveTitle ? `: ${escapeHtmlText(chapter.interactiveTitle)}` : ''}</span>`
      : '')
    + '</a></li>'
  )).join('');
  const allItems = chapters.map((chapter) => (
    `<li><a href="#${escapeHtmlText(chapter.id)}">`
    + `<span class="article-toc-index">${pad2(chapter.number)}</span>`
    + `<span class="article-toc-label">${escapeHtmlText(chapter.heading)}</span>`
    + (chapter.interactive ? '<span class="article-story-chip">Interactive chapters</span>' : '')
    + '</a></li>'
  )).join('');
  return `<nav class="article-story-beats" data-story="beats" data-story-spine="beats" aria-label="The story in ${word} beats">`
    + `<p class="article-story-beats-kicker">The story in ${word} beats · ${chapters.length} chapters</p>`
    + `<ol class="article-story-beats-list">${beatItems}</ol>`
    + `<details class="article-story-all"><summary>All ${chapters.length} chapters</summary>`
    + `<ul class="article-toc-strip-list">${allItems}</ul></details></nav>`;
}
