/* eslint-disable react-refresh/only-export-components -- exports helpers/hooks alongside components on purpose */
// src/pages/ArticlePage.jsx - ENHANCED WITH BREADCRUMBS, SEO, AND PHASE 4 READER POLISH
import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, AlertCircle, RefreshCw } from 'lucide-react';
import ShareButtons from '@/components/ShareButtons';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import { usePost } from '@/hooks/useWordPress';
import { throttle } from '@/utils/performance';
import { rewriteRepoDraftLinks } from '@/utils/repoDraftLinks';
import { guestPromoHost } from '@/utils/guestDisclosure';
import { cleanGuestArticleLinks, guestLinkHost } from '@/utils/guestLinkPolicy';
import { trackScrollDepth, trackArticleRead } from '@/utils/analytics';
import { generateBreadcrumbs } from '@/lib/seoConfig';
import LazyImage from '@/components/LazyImage';
import TagsList from '@/components/TagsList';
import ReadingProgressBar from '@/components/ReadingProgressBar';
import TableOfContents, { extractHeadings, injectHeadingIds } from '@/components/TableOfContents';
import KeyTakeaways from '@/components/KeyTakeaways';
import useCopyCodeButtons from '@/hooks/useCopyCodeButtons';
import { initQueryMotion } from '@/motion/queryMotion';
import { initStoryLite } from '@/motion/storyLite';
import { vtName } from '@/motion/ambient';
import usePopularity from '@/hooks/usePopularity';
import { markSponsoredLinks, tidyBareUrlLinkText, firstOutboundLink, hasAffiliateLink, linkHostname } from '@/utils/sponsoredLinks';
import { isBlogOwner, OWNER_AVATAR_URL, OWNER_DISPLAY_NAME, OWNER_ROLE, OWNER_PROFILE_PATH } from '@/lib/contributorIdentity';
import { useSsgArticleFallback } from '@/hooks/useSsgArticleFallback';
import {
  ADSENSE_REVIEW_MODE,
  countIndexableWords,
} from '@/data/adsenseQualityGate';
import { MIN_INDEXABLE_WORD_COUNT } from '@/data/thinTags';
import { analyzeArticleFaqs } from '@/utils/articleFaq';
import { enhanceArticleCodeBlocks } from '@/utils/articleCodeBlocks';
import { analyzeKeyTakeaways, isElevatedTakeawaysSource } from '@/utils/articleTakeaways';
import { injectArticleContextualLinks } from '@/data/articleContextualLinks';
import { WEEKLY_ISSUES } from '@/data/sectionsRevamp/batch4Facets';
import { applyContentPatches } from '@/utils/contentPatches';
import { stripLegacyNewsletterBlocks } from '@/utils/legacyNewsletter';
import { getArticleDiagram } from '@/data/articleDiagrams';
import { splitArticleHtmlAtDiagram } from '@/utils/articleDiagramHtml';
// Phase 3 scrollytelling: registry is metadata-only (slug/title/anchor/
// chapter count) + kill switch. The engine and story JSON are dynamic
// imports inside ScrollyGate below, so non-flagship articles never load
// a byte of scrolly JS. See src/data/scrolly/index.js.
import { getScrollyMeta } from '@/data/scrolly';
// H2 story spine (visible chapters/beats on every article); same
// extractor the SSG bakes with, so React and static HTML agree.
import { extractArticleChapters, injectChapterKickers } from '@/utils/articleStory';
// Regular-article Read/Diagram shell (every article): the extractor
// is static so the shell (Read + Diagram + diagram host, no Story)
// renders synchronously at the start of the body (SSG bakes the
// identical shell; applyAutoStory is idempotent, so hydration never
// doubles it). Only the controller engine is lazy — dynamic import
// after paint below. A registered Tier 2/3 story yields
// (registeredStory), announcements/sponsored stay plain.
import { applyAutoStory, applyAutoStoryBootState } from '@/utils/articleAutoStory';
import { readReadingPlace, writeReadingPlace } from '@/utils/readingPlace';
import SilentBoundary from '@/components/SilentBoundary';

const PipelineInstrument = React.lazy(() => import('@/components/editorial/PipelineInstrument'));
const InteractiveDiagram = React.lazy(() => import('@/components/diagrams/InteractiveDiagram'));
const AdPlacement = React.lazy(() => import('../components/AdPlacement'));
const AudioReader = React.lazy(() => import('@/components/AudioReader'));
const GiscusComments = React.lazy(() => import('@/components/GiscusComments'));
// Canonical dark Weekly block (same component as every hub/detail page);
// lazy so it stays out of the article initial bundle. Rendered once,
// in-flow after the series block and before the next-step ladder,
// announcements excluded. SSG mirror: hybridNewsletterHTML() gated the
// same way in generateStaticPagesIncremental.js.
const DarkNewsletterBlock = React.lazy(() => import('@/components/hybrid/DarkNewsletterBlock'));
const AuthorBioCard = React.lazy(() => import('@/components/AuthorBioCard'));
const CiteThisArticle = React.lazy(() => import('@/components/CiteThisArticle'));
const SponsorPlacement = React.lazy(() => import('@/components/SponsorPlacement'));
const SponsorSideCard = React.lazy(() => import('@/components/SponsorSideCard'));
const ArticleFaq = React.lazy(() => import('@/components/ArticleFaq'));
const SaveArticleButton = React.lazy(() => import('@/components/SaveArticleButton'));
const ArticleSeries = React.lazy(() => import('@/components/ArticleSeries'));
const RelatedPosts = React.lazy(() => import('@/components/RelatedPosts'));
const CuratedRelatedLinks = React.lazy(() => import('@/components/CuratedRelatedLinks'));
const NextStepLadder = React.lazy(() => import('@/components/NextStepLadder'));
// Lazy (24 Dec 2026 perf sweep): eager import pulled toolsCatalog +
// toolArticleLinks + articleCrossLinks (~50 KB gzip) into the shared
// index chunk every page downloads, for a below-article block. The
// SSG generator emits the same links in static HTML, so crawl equity
// does not depend on this chunk; it is prefetched on article mount.
const ArticleToolDeepLinks = React.lazy(() => import('@/components/ArticleToolDeepLinks'));
// "Run this with your agent" skill card (27 Dec 2026): data-driven, renders
// only on guides with a verified Stackpile skill; SSG twin is injected
// before the newsletter aside. Lazy like its neighbours.
const SkillGuideCard = React.lazy(() => import('@/components/SkillGuideCard'));

const ArticleSkeleton = () => (
  <div className="container mx-auto max-w-4xl px-6 py-8">
    <div className="mb-4 h-6 w-32 rounded bg-paper-400 animate-pulse" />
    <div className="mb-6 h-12 w-3/4 rounded bg-paper-400 animate-pulse" />
    <div className="mb-8 aspect-video max-h-[420px] w-full rounded-sm bg-paper-300 animate-pulse" />
    <div className="space-y-4">
      <div className="h-5 w-full rounded bg-paper-300 animate-pulse" />
      <div className="h-5 w-5/6 rounded bg-paper-300 animate-pulse" />
    </div>
  </div>
);

function fallbackAltFromSrc(src) {
  if (!src) return 'Article diagram';
  try {
    const pathname = new URL(src, 'https://dataengineerhub.blog').pathname;
    const filename = (pathname.split('/').pop() || '')
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/-\d+x\d+$/i, '')
      .replace(/-scaled$/i, '')
      .replace(/[-_]+/g, ' ')
      .trim();
    if (filename.length >= 3) {
      return filename.charAt(0).toUpperCase() + filename.slice(1);
    }
  } catch {
    // ignore URL parse failure
  }
  return 'Article diagram';
}

export const optimizeInlineArticleImages = (html) => {
  if (!html) return '';
  return html.replace(/<img\b([^>]*)>/gi, (match, rawAttrs) => {
    let attrs = rawAttrs;

    const srcMatch = attrs.match(/\bsrc=["']([^"']+)["']/i);
    const src = srcMatch ? srcMatch[1] : '';

    // 1. Modern format: request WebP on Jetpack Photon (i0.wp.com) images when not specified
    if (src && /i\d\.wp\.com\//i.test(src) && !/[?&]format=/i.test(src)) {
      const sep = src.includes('?') ? '&' : '?';
      const nextSrc = `${src}${sep}format=webp`;
      attrs = attrs.replace(/\bsrc=["'][^"']+["']/i, `src="${nextSrc}"`);
    }

    // 2. Lazy-load below-the-fold inline images and decode off main thread
    if (!/\bloading=/i.test(attrs)) {
      attrs += ' loading="lazy"';
    }
    if (!/\bdecoding=/i.test(attrs)) {
      attrs += ' decoding="async"';
    }

    // 3. Explicit width & height (extract from -WxH. filename if available, otherwise 800x450)
    const dimMatch = src.match(/-(\d{2,4})x(\d{2,4})\.[a-z0-9]+/i);
    const w = dimMatch ? dimMatch[1] : '800';
    const h = dimMatch ? dimMatch[2] : '450';
    if (!/\bwidth=/i.test(attrs)) {
      attrs += ` width="${w}"`;
    }
    if (!/\bheight=/i.test(attrs)) {
      attrs += ` height="${h}"`;
    }

    // 4. Accessibility: ensure non-empty alt text on every inline tutorial diagram
    if (!/\balt=/i.test(attrs)) {
      attrs += ` alt="${fallbackAltFromSrc(src)}"`;
    } else {
      attrs = attrs.replace(/\balt=["']\s*["']/i, `alt="${fallbackAltFromSrc(src)}"`);
    }

    return `<img${attrs}>`;
  });
};

const processWordPressContent = (content, purify) => {
  if (!content) return '';

  const config = {
    ALLOWED_TAGS: [
      'p', 'br', 'strong', 'em', 'u', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'ul', 'ol', 'li', 'a', 'img', 'figure', 'figcaption',
      'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption',
      'blockquote', 'pre', 'code', 'hr', 'div', 'span', 'button',
      'iframe', 'video', 'audio', 'source', 'dl', 'dt', 'dd',
      'details', 'summary'
    ],
    ALLOWED_ATTR: [
      'href', 'src', 'alt', 'title', 'class', 'id', 'open', 'type',
      'aria-hidden', 'aria-label',
      'width', 'height', 'target', 'rel', 'colspan', 'rowspan',
      'data-*', 'frameborder', 'allowfullscreen', 'loading', 'decoding'
    ],
    ALLOW_DATA_ATTR: true,
    KEEP_CONTENT: true
  };

  // Restrict iframe src to trusted embed domains
  const TRUSTED_IFRAME_HOSTS = [
    'www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com',
    'player.vimeo.com', 'open.spotify.com',
    'codepen.io', 'codesandbox.io',
    'app.dataengineerhub.blog'
  ];

  purify.addHook('uponSanitizeAttribute', (node, data) => {
    if (node.tagName === 'IFRAME' && data.attrName === 'src') {
      try {
        const url = new URL(data.attrValue);
        if (!TRUSTED_IFRAME_HOSTS.includes(url.hostname)) {
          data.attrValue = 'about:blank';
        }
      } catch {
        data.attrValue = 'about:blank';
      }
    }
  });

  let cleanContent = purify.sanitize(content, config);
  purify.removeHook('uponSanitizeAttribute');
  cleanContent = injectHeadingIds(cleanContent);
  cleanContent = cleanContent
    .replace(/<p>(\s|&nbsp;)*<\/p>/g, '')
    .replace(/<br\s*\/?>/g, '<br />')
    .replace(/<table/g, '<table class="wp-table"')
    .replace(/<iframe/g, '<div class="iframe-wrapper"><iframe')
    .replace(/<\/iframe>/g, '</iframe></div>');

  return optimizeInlineArticleImages(cleanContent);
};

// ============================================================================
// Option C — Magazine format helpers (src/magazine.css owns the styling).
// Standfirst dedupe: WP auto-excerpts are body ¶1 verbatim, truncated
// mid-sentence with an ellipsis, then ¶1 repeats below the byline
// (typography audit defect 1). Keep the standfirst only when it is
// distinct authored copy; never render a mid-sentence ellipsis wall.
// ============================================================================
const MAG_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“',
  mdash: '—', ndash: '–', hellip: '…', middot: '·',
};
export const magazinePlainText = (html) => String(html || '')
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
  .replace(/&([a-z]+);/gi, (m, name) => MAG_ENTITIES[name.toLowerCase()] ?? m)
  .replace(/\s+/g, ' ')
  .trim();

// Word-level normal form for prefix comparison: case, punctuation,
// curly quotes and dash variants must not defeat the dedupe.
const magazineNorm = (text) => String(text || '')
  .toLowerCase()
  .replace(/[‘’]/g, "'")
  .replace(/[“”]/g, '"')
  .replace(/[—–]/g, '-')
  .replace(/[^a-z0-9]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

// First narrative paragraphs of the body (skips chapter kickers, TL;DR
// labels, code ledes and spacers) — what an auto-excerpt duplicates.
function magazineFirstParagraphs(html, limit = 3) {
  const out = [];
  const pRe = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  let m;
  while ((m = pRe.exec(String(html || ''))) !== null && out.length < limit) {
    const cls = (m[1].match(/\bclass\s*=\s*["']([^"']*)["']/i) || [])[1] || '';
    if (/(article-chapter-kicker|article-code-lede|article-tldr-kicker|\btldr\b)/i.test(cls)) continue;
    const text = magazinePlainText(m[2]);
    if (text.length < 20) continue;
    if (/^(tl;?dr|key takeaways?|summary)\b[:.]?\s*$/i.test(text)) continue;
    out.push(text);
  }
  return out;
}

export function resolveStandfirst(excerptHtml, bodyHtml) {
  let text = magazinePlainText(excerptHtml);
  if (!text) return '';
  const hadEllipsis = /(?:\[…\]|\[\.\.\.\]|\.\.\.|…)\s*$/.test(text);
  text = text.replace(/\s*(?:\[…\]|\[\.\.\.\]|\.\.\.|…)\s*$/, '').trim();
  if (!text) return '';

  const normExcerpt = magazineNorm(text);
  if (!normExcerpt) return '';
  const firstParas = magazineFirstParagraphs(bodyHtml);
  const candidates = [...firstParas, firstParas.join(' ')];
  for (const para of candidates) {
    const normPara = magazineNorm(para);
    if (!normPara) continue;
    // Excerpt is ¶1, ¶1 truncated, or ¶1 is contained in the excerpt.
    if (normPara.startsWith(normExcerpt) || normExcerpt.startsWith(normPara) || (normPara.length >= 60 && normExcerpt.includes(normPara))) return '';
    // Near-duplicate with small edits (shortcode removal etc.): long
    // common prefix covering most of the shorter text.
    let common = 0;
    const max = Math.min(normExcerpt.length, normPara.length);
    while (common < max && normExcerpt[common] === normPara[common]) common += 1;
    if (common >= 60 && common >= max * 0.7) return '';
  }

  // Distinct copy. A truncated distinct excerpt keeps only complete
  // sentences; if none survive, drop it rather than show a fragment.
  if ((hadEllipsis || text.length > 280) && !/[.!?]["”']?$/.test(text)) {
    const cut = Math.max(text.lastIndexOf('. '), text.lastIndexOf('! '), text.lastIndexOf('? '));
    text = cut >= 32 ? text.slice(0, cut + 1).trim() : '';
    if (!text) return '';
  }
  // Cap a wall of deck copy at a sentence boundary, never mid-sentence.
  if (text.length > 420) {
    const window = text.slice(0, 421);
    const cut = Math.max(window.lastIndexOf('. '), window.lastIndexOf('! '), window.lastIndexOf('? '));
    if (cut >= 160) text = window.slice(0, cut + 1).trim();
  }
  return text;
}

// Lede + pull-quote annotation on the body HTML string. Narrative-safe:
// the drop cap lands on the first prose paragraph — code/list/quote/
// number/heading openings get no lede at all. Leading non-prose chrome
// is skipped, never tagged: TL;DR label/overflow remainder (tagging
// the overflow suppressed the cap and blocked the real lede — owner
// + flagship), hero img/figure + its caption and the contextual-link
// intro line (guest + flagship). Pull quotes are existing short
// blockquotes only, verbatim; nothing is lifted or invented.
export function applyMagazineBody(html) {
  if (!html || typeof html !== 'string') return html || '';
  let out = html;

  // A mag-lede already present only on overflow/contextual chrome
  // (SSG-parked htmlReady shape) is not a lede: strip it and
  // re-derive below, or the real first prose paragraph never tags.
  const ledeTags = out.match(/<p\b[^>]*\bmag-lede\b[^>]*>/gi) || [];
  const hasRealLede = ledeTags.some(
    (tag) => !/(takeaways-overflow|deh-contextual-link)/i.test(tag)
  );
  if (ledeTags.length && !hasRealLede) {
    out = out.replace(/\bmag-lede\b\s*/g, '');
  }

  if (!hasRealLede) {
    let rest = out;
    let skipped = 0;
    // Skip leading spacers and non-prose chrome (see above).
    for (;;) {
      const lead = rest.match(/^\s*(?:<!--[\s\S]*?-->\s*)?/);
      const at = lead ? lead[0].length : 0;
      const head = rest.slice(at);
      // Leading img / figure / overflow list / disclosure patch div
      // (guest editorial label): skip the whole block.
      const block = head.match(/^<(img\b[^>]*\/?|figure\b[^>]*>[\s\S]*?<\/figure|ul\b[^>]*\btakeaways-overflow\b[^>]*>[\s\S]*?<\/ul|div\b[^>]*(?:data-deh-patch|disclosure|guest|callout|notice)[^>]*>(?:(?!<div\b)[\s\S])*?<\/div)>/i);
      if (block) {
        skipped += at + block[0].length;
        rest = rest.slice(at + block[0].length);
        continue;
      }
      const p = head.match(/^<p\b([^>]*)>([\s\S]*?)<\/p>/i);
      if (!p) { rest = rest.slice(at); skipped += at; break; }
      const cls = (p[1].match(/\bclass\s*=\s*["']([^"']*)["']/i) || [])[1] || '';
      const text = magazinePlainText(p[2]);
      const skippable = /(article-chapter-kicker|article-code-lede|takeaways-overflow|deh-contextual-link|\btldr\b)/i.test(cls)
        || text.length < 20
        || /^(tl;?dr|key takeaways?|summary)\b/i.test(text)
        || /^fig(?:ure)?\b[.:]/i.test(text);
      if (!skippable) { rest = rest.slice(at); skipped += at; break; }
      // A kicker is followed by its H2: heading opening, no lede.
      if (/article-chapter-kicker/i.test(cls)) { rest = ''; break; }
      skipped += at + p[0].length;
      rest = rest.slice(at + p[0].length);
    }
    const first = rest.match(/^<p\b([^>]*)>([\s\S]*?)<\/p>/i);
    if (first) {
      const cls = (first[1].match(/\bclass\s*=\s*["']([^"']*)["']/i) || [])[1] || '';
      const inner = first[2].trim();
      const text = magazinePlainText(inner);
      const narrative = text.length >= 80
        && !/(tldr|kicker|lede|callout|disclosure|takeaways-overflow|deh-contextual-link)/i.test(cls)
        && !/^<(a|code|img|strong|b)\b/i.test(inner)
        && !/^[0-9"“”'‘’#•·$€£(]/.test(text)
        && !/^(tl;?dr|key takeaways?|summary|note|warning|update)\b[:.]/i.test(text);
      if (narrative) {
        const openTag = /\bclass\s*=\s*["']/.test(first[1])
          ? `<p${first[1].replace(/\bclass\s*=\s*(["'])([^"']*)\1/i, (_, q, c) => `class=${q}${c} mag-lede${q}`)}>`
          : `<p${first[1]} class="mag-lede">`;
        out = out.slice(0, skipped) + openTag + first[2] + '</p>' + rest.slice(first[0].length);
      }
    }
  }

  out = out.replace(/<blockquote\b([^>]*)>([\s\S]*?)<\/blockquote>/gi, (whole, attrs, inner) => {
    if (/\bmag-pull\b/.test(attrs)) return whole;
    if (/<(blockquote|pre|code|table|ul|ol|figure|img)\b/i.test(inner)) return whole;
    const text = magazinePlainText(inner);
    if (text.length < 40 || text.length > 340) return whole;
    const openTag = /\bclass\s*=\s*["']/.test(attrs)
      ? `<blockquote${attrs.replace(/\bclass\s*=\s*(["'])([^"']*)\1/i, (_, q, c) => `class=${q}${c} mag-pull${q}`)}>`
      : `<blockquote${attrs} class="mag-pull">`;
    return `${openTag}${inner}</blockquote>`;
  });

  return out;
}

const ErrorDisplay = ({ error, onRetry, slug }) => {
  const navigate = useNavigate();

  const getErrorMessage = (err) => {
    if (!err) return 'An unknown error occurred';
    if (typeof err === 'string') return err;
    if (err.message) {
      if (err.message.includes('not found')) return `Article "${slug}" was not found.`;
      if (err.message.includes('Network')) return 'Unable to connect. Please check your internet connection.';
      if (err.message.includes('timeout')) return 'Request timed out. Please try again.';
      return err.message;
    }
    return 'Failed to load the article. Please try again.';
  };

  const isNotFound = error?.message?.includes('not found') || error?.message?.includes('404');

  return (
    <div className="pt-4 pb-12">
      <Helmet>
        <meta name="robots" content="noindex, follow" />
      </Helmet>
      <div className="container mx-auto deh-frame deh-frame--7xl px-6">
        <div className="mb-4">
          <Link
            to="/articles"
            className="inline-flex items-center rounded-md border border-paper-500 px-3 py-2 text-sm text-ink-soft hover:border-ink hover:text-ink"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />All Articles
          </Link>
        </div>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <AlertCircle className="mx-auto mb-4 h-14 w-14 text-rust-600" />
          <h1 className="mb-4 font-serif text-2xl font-semibold text-ink md:text-3xl">
            {isNotFound ? 'Article Not Found' : 'Error Loading Article'}
          </h1>
          <p className="mb-6 max-w-md leading-relaxed text-ink-muted">{getErrorMessage(error)}</p>
          {!isNotFound && (
            <button type="button" onClick={onRetry} className="inline-flex items-center rounded-md bg-ink px-4 py-2 text-sm text-paper hover:bg-rust-600">
              <RefreshCw className="mr-2 h-4 w-4" />Try Again
            </button>
          )}
          {isNotFound && (
            <button type="button" onClick={() => navigate('/articles')} className="inline-flex items-center rounded-md bg-ink px-4 py-2 text-sm text-paper hover:bg-rust-600">
              Browse All Articles
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Article header: topic line, serif headline, summary, ruled byline row.
// No fade-in (initial={false}) on first paint so static-to-React swap is seamless.
// ============================================================================
const MetadataOption1 = ({ safePost, formatDate, slug, isAnnouncement = false, standfirst = '' }) => {
  const isOwner = isBlogOwner({ name: safePost.author, id: safePost.authorData?.id, slug: safePost.authorData?.slug });
  const authorDisplayName = isOwner ? OWNER_DISPLAY_NAME : (safePost.author || 'Unknown Author');
  const authorInitials = authorDisplayName.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);
  const authorAvatarUrl = safePost.authorData?.avatarUrl || (isOwner && !isAnnouncement ? OWNER_AVATAR_URL : '');
  const authorSubtitle = isOwner ? OWNER_ROLE : (safePost.authorData?.role || 'Guest Author');
  const authorLink = isOwner ? OWNER_PROFILE_PATH : isAnnouncement ? null : '/contributors/';
  const AuthorWrapper = ({ children, className }) =>
    authorLink ? <Link to={authorLink} className={className}>{children}</Link>
               : <span className={className}>{children}</span>;
  // Only show "Updated" when the post really changed after publication.
  const wasUpdated = safePost.modified
    && new Date(safePost.modified) > new Date(safePost.date)
    && formatDate(safePost.modified) !== formatDate(safePost.date);

  return (
    <header className="mag-head">
      <p className="kicker mag-kicker mb-4">
        {ADSENSE_REVIEW_MODE ? (
          <span>{safePost.category}</span>
        ) : (
          <Link to={`/category/${safePost.category.toLowerCase()}`} className="hover:underline">
            {safePost.category}
          </Link>
        )}
        <span className="text-ink-faint"> · {safePost.readTime}</span>
      </p>

      <h1 className="mag-title font-serif text-[32px] font-semibold leading-[1.12] text-ink sm:text-[42px] lg:text-[46px]">
        {slug === '101-data-engineering-concepts-production-edition'
          ? '101 Data Engineering Concepts, Production Edition: A Learning Path'
          : slug === 'snowflake-cost-optimization-techniques-2026'
            ? 'Snowflake Cost Optimization: Find Cost Drivers, Cut Spend'
            : safePost.title}
      </h1>

      {/* Distinct authored deck only — resolveStandfirst drops the
          auto-excerpt that duplicates/truncates body ¶1. */}
      {standfirst && (
        <p className="u2-standfirst mag-standfirst mt-5">
          {standfirst}
        </p>
      )}

      <div className="mag-byline mt-7 flex flex-wrap items-center justify-between gap-4 border-y border-paper-500 py-4">
        <AuthorWrapper className="flex items-center gap-3">
          {authorAvatarUrl ? (
            <img
              src={authorAvatarUrl}
              alt={authorDisplayName}
              width={40}
              height={40}
              loading="eager"
              decoding="async"
              className="h-10 w-10 rounded-full object-cover"
            />
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-paper-400 text-sm font-medium text-ink-soft">
              {authorInitials}
            </span>
          )}
          <span className="flex flex-col leading-tight">
            <span className="text-[15px] font-medium text-ink">{isAnnouncement ? 'Sponsored announcement' : `By ${authorDisplayName}`}</span>
            <span className="text-[13px] text-ink-faint">{isAnnouncement ? 'Supplied by the sponsor' : authorSubtitle}</span>
          </span>
        </AuthorWrapper>

        <p className="font-mono text-[12px] text-ink-faint">
          <time dateTime={safePost.date}>{formatDate(safePost.date)}</time>
          {wasUpdated && <> · Updated <time dateTime={safePost.modified}>{formatDate(safePost.modified)}</time></>}
        </p>

        <div className="ml-auto flex items-center gap-2">
          {!isAnnouncement && (
            <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
              <AudioReader content={safePost.content} title={safePost.title} />
            </Suspense></SilentBoundary>
          )}
          <Suspense fallback={<span className="inline-block h-10 w-10" />}>
            <SaveArticleButton slug={slug} title={safePost.title} />
          </Suspense>
          <ShareButtons title={safePost.title} />
        </div>
      </div>
    </header>
  );
};

// ============================================================================
// Phase 3 scrollytelling gate (owner non-blocking contract, 24 Dec 2026).
// Opt-in per article via src/data/scrolly/index.js. On a cold load the SSG
// static stacked story is already inside processedHtml; the split cuts it
// out and ScrollyGate re-renders it verbatim until the engine chunk loads,
// so hydration shifts nothing and no-JS/SEO/print stay complete. On the
// live WordPress path there is no static section, so the split falls back
// to the registry anchor heading and a reserved-geometry placeholder holds
// the space until the story loads. Missing anchor = plain article.
// Failsafe: reduced motion or no IntersectionObserver is static-only —
// the SSG static stack when present; on the live path the story JSON
// alone (never the engine) is loaded and rendered as a plain static
// fallback, so those readers get the same chapters/figures. A failed
// engine/story load degrades the same way. The gate never renders an
// empty div: worst case is a short honest note and the plain article.
// ============================================================================
const scrollyStoryLoaders = import.meta.glob('../data/scrolly/*.json');

function splitArticleHtmlAtScrolly(html, meta) {
  if (!html || !meta) return null;
  const sectionStart = html.search(
    new RegExp(`<section\\b[^>]*data-scrolly-story=["']${meta.slug}["']`, 'i')
  );
  if (sectionStart >= 0) {
    const sectionEnd = html.indexOf('</section>', sectionStart);
    if (sectionEnd > sectionStart) {
      // Include the SSG-inlined scrolly <style> that precedes the section.
      let start = sectionStart;
      const styleStart = html.lastIndexOf('<style data-scrolly-css', sectionStart);
      if (styleStart >= 0 && html.slice(styleStart, sectionStart).includes('</style>')) {
        start = styleStart;
      }
      const end = sectionEnd + '</section>'.length;
      return {
        before: html.slice(0, start),
        // Static = Read geometry (single column, chapter -> stage),
        // even if this HTML came from an older SSG cache without it.
        staticHtml: html.slice(start, end).replace(
          /<section\b([^>]*\bdata-scrolly-story\b[^>]*)>/i,
          (tag, attrs) => (/\bds-(?:read|anim)\b/.test(attrs)
            ? tag
            : `<section${attrs.replace(/\sclass="([^"]*)"/i, ' class="$1 ds-read"')}>`)
        ),
        after: html.slice(end),
      };
    }
  }
  // Live path: insert after the named anchor heading.
  const headingPattern = /<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/gi;
  let match;
  while ((match = headingPattern.exec(html)) !== null) {
    const text = match[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (text === meta.anchorHeading) {
      const cut = match.index + match[0].length;
      return { before: html.slice(0, cut), staticHtml: null, after: html.slice(cut) };
    }
  }
  return null;
}

// A scrolly chunk failure must degrade to the static stack, NOT trigger
// the stale-chunk reload in main.jsx (vite:preloadError /
// unhandledrejection). reloadForStaleChunk() reloads once per session
// keyed on sessionStorage 'chunk_reload_at'; holding that flag for the
// duration of an import makes its handler stand down, the rejection
// reaches the caller's catch, and the flag is restored afterwards so
// genuine stale chunks still recover. Returns a release function.
function holdStaleChunkReload() {
  let priorFlag = null;
  let flagHeld = false;
  try {
    priorFlag = window.sessionStorage.getItem('chunk_reload_at');
    if (!priorFlag) {
      window.sessionStorage.setItem('chunk_reload_at', String(Date.now()));
      flagHeld = true;
    }
  } catch {
    // Storage unavailable: proceed; worst case is the normal reload.
  }
  return () => {
    if (!flagHeld) return;
    try {
      if (!priorFlag) window.sessionStorage.removeItem('chunk_reload_at');
    } catch {
      // ignore
    }
  };
}

// Plain static rendering of a story for readers who cannot or should
// not get the animated engine on the live path (reduced motion, no
// IntersectionObserver, engine chunk failed). Same chapters, same stage
// data, article typography only — no scrolly.css, no animation, reading
// order chapter→stage. Stage vocabulary stays closed: table | kpi |
// bars; an unknown type renders its title/caption and nothing else.
function ScrollyStaticFallback({ story }) {
  const chapters = Array.isArray(story?.chapters) ? story.chapters : [];
  return (
    <section
      aria-label={story?.title ? String(story.title) : 'Scrollytelling story'}
      className="my-10 border-y-2 border-ink bg-paper-300 px-5 py-6"
    >
      {story?.kicker ? (
        <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.1em] text-rust-600">
          {String(story.kicker)}
        </p>
      ) : null}
      {story?.title ? (
        <p className="font-serif text-[26px] font-semibold leading-tight text-ink">
          {String(story.title)}
        </p>
      ) : null}
      {story?.standfirst ? (
        <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
          {String(story.standfirst)}
        </p>
      ) : null}
      {chapters.map((chapter, i) => {
        const stage = chapter?.stage || {};
        return (
          <div key={chapter?.id || i} className="mt-8">
            <p className="mb-1 font-mono text-[11px] uppercase tracking-[0.1em] text-ink-faint">
              Chapter {i + 1} of {chapters.length}
            </p>
            <p className="mb-2 font-serif text-[21px] font-semibold leading-snug text-ink">
              {String(chapter?.heading || '')}
            </p>
            {(Array.isArray(chapter?.body) ? chapter.body : []).map((paragraph, j) => (
              <p key={j} className="mb-3 text-[16px] leading-relaxed text-ink-body">
                {String(paragraph)}
              </p>
            ))}
            <figure data-story className="mt-4 border border-paper-500 bg-paper-50 px-4 py-4">
              {stage.title ? (
                <p className="mb-3 font-mono text-[12.5px] font-semibold text-ink">
                  {String(stage.title)}
                </p>
              ) : null}
              {stage.type === 'table' ? (
                <table>
                  <thead>
                    <tr>
                      {(Array.isArray(stage.columns) ? stage.columns : []).map((column, j) => (
                        <th key={j} scope="col">{String(column)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(Array.isArray(stage.rows) ? stage.rows : []).map((row, j) => (
                      <tr key={j}>
                        {(Array.isArray(row?.cells) ? row.cells : []).map((cell, k) => (
                          <td key={k}>
                            {String(cell)}
                            {k === 0 && row?.note ? ` (${String(row.note)})` : ''}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
              {stage.type === 'kpi' || stage.type === 'bars' ? (
                <ul className="space-y-2">
                  {(Array.isArray(stage.items) ? stage.items : []).map((item, j) => (
                    <li key={j} className="text-[15px] leading-relaxed text-ink-body">
                      <span className="text-ink-muted">{String(item?.label ?? '')}: </span>
                      <strong className="text-ink">
                        {String(item?.display ?? item?.value ?? '')}
                      </strong>
                      {item?.truth != null ? (
                        <span className="text-ink-faint"> (truth: {String(item.truth)})</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
              {stage.footer ? (
                <p className="mt-3 font-mono text-[12px] leading-relaxed text-ink-muted">
                  {String(stage.footer)}
                </p>
              ) : null}
              {stage.caption ? (
                <figcaption className="mt-3 text-[13.5px] leading-relaxed text-ink-muted">
                  {String(stage.caption)}
                </figcaption>
              ) : null}
            </figure>
          </div>
        );
      })}
    </section>
  );
}

// Engine+story loads are cached per slug so the flagship idle preload
// and the near-viewport load share one import. A rejected load is
// evicted so a later attempt can retry; failures still degrade to the
// static stack in the caller, never to the stale-chunk reload.
const scrollyLoadCache = new Map();
function loadScrolly(meta) {
  if (!scrollyLoadCache.has(meta.slug)) {
    const promise = (async () => {
      const releaseReloadHold = holdStaleChunkReload();
      try {
        const loader = scrollyStoryLoaders[`../data/scrolly/${meta.slug}.json`];
        if (!loader) throw new Error(`No scrolly story data for ${meta.slug}`);
        const [engine, storyModule] = await Promise.all([
          import('@/components/scrolly/ScrollyStory'),
          loader(),
        ]);
        const story = storyModule?.default || storyModule;
        if (!engine?.default || !story?.chapters?.length) {
          throw new Error(`Malformed scrolly story for ${meta.slug}`);
        }
        return { Component: engine.default, story };
      } finally {
        releaseReloadHold();
      }
    })();
    promise.catch(() => scrollyLoadCache.delete(meta.slug));
    scrollyLoadCache.set(meta.slug, promise);
  }
  return scrollyLoadCache.get(meta.slug);
}

// A chapter/diagram deeplink (including legacy ?mode=story) must
// restore on mount, not at idle / near-viewport: a late engine
// mount lands the scroll/active chapter after layout has already
// settled elsewhere. A chapter deeplink is a positive integer
// only: ?chapter=0/abc/-1 must not force a landing. No saved
// preference is consulted — regular articles are always Read.
const VALID_CHAPTER = /^[1-9]\d*$/;
function storyRestoreUrgent() {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'story') return true;
    if (VALID_CHAPTER.test(params.get('chapter') || '')) return true;
    if (params.get('diagram') === '1') return true; // Living Diagram deeplink
    return /#(?:chapter-|ds-[^#]*-ch-)[1-9]\d*/.test(window.location.hash);
  } catch { return false; }
}

// Cold-load boot state for the regular shell: diagram only, read
// from the URL the head bootstrap used (plus its html class and
// the early-tap diagram flag). The shell string is flipped to its
// final Diagram paint before first React render, so the host
// geometry is final (CLS 0); Read is always on, legacy Story
// state in a baked shell is normalised away by the flip.
function autoStoryBootState() {
  if (typeof window === 'undefined') return { diagram: false };
  try {
    const params = new URLSearchParams(window.location.search);
    const diagram = params.get('diagram') === '1'
      || window.__dehDiagramWanted === true
      || document.documentElement.classList.contains('deh-boot-diagram');
    return { diagram };
  } catch { return { diagram: false }; }
}

const ScrollyGate = ({ meta, staticHtml }) => {
  const hostRef = useRef(null);
  const [loaded, setLoaded] = useState(null);
  const [failed, setFailed] = useState(false);
  // Live-path static fallback story (JSON only, no engine) for
  // reduced-motion / no-IO / failed-load readers; fallbackFailed means
  // even the JSON could not load and the honest note renders instead.
  const [fallbackStory, setFallbackStory] = useState(null);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  // Static-only failsafe, decided before first paint so the reserved
  // placeholder never renders for these readers: no
  // IntersectionObserver only. Reduced motion still enhances to the
  // ONE sticky panel with instant swaps (transitions off in CSS,
  // count-up/smooth-scroll off in the engine) — same contract as the
  // regular-article companion, which morphs instantly under reduced
  // motion. Refusing the engine there left flagship readers with five
  // stacked static panels and hollow dots while every regular article
  // showed a single morphing panel (live defect, 25 Dec).
  const [staticOnly, setStaticOnly] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !('IntersectionObserver' in window);
  });

  // Flagship only: preload engine + story JSON at idle AND mount it, so
  // the single sticky panel is in place before the reader arrives
  // (cache-warming alone left the static stack on screen until the
  // near-viewport gate fired). Minis stay strictly near-viewport.
  // No-IO readers never download the engine, preload included.
  useEffect(() => {
    if ((meta.tier === 'mini' && !storyRestoreUrgent()) || staticOnly || loaded) return undefined;
    if (!('IntersectionObserver' in window)) return undefined;
    let cancelled = false;
    let idleId = 0;
    const preload = () => {
      loadScrolly(meta)
        .then((result) => { if (!cancelled) setLoaded(result); })
        .catch(() => {});
    };
    if (storyRestoreUrgent()) {
      preload();
    } else if ('requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(preload, { timeout: 2000 });
    } else {
      idleId = window.setTimeout(preload, 300);
    }
    return () => {
      cancelled = true;
      if ('cancelIdleCallback' in window) window.cancelIdleCallback(idleId);
      window.clearTimeout(idleId);
    };
  }, [meta, staticOnly, loaded]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || loaded || failed || staticOnly) return undefined;
    // No IntersectionObserver: static-only failsafe — never leave
    // the blank reserved-geometry placeholder on the live path.
    // (Reduced motion enhances with instant swaps; see staticOnly.)
    if (!('IntersectionObserver' in window)) { setStaticOnly(true); return undefined; }

    let cancelled = false;
    const load = async () => {
      try {
        const result = await loadScrolly(meta);
        if (!cancelled) setLoaded(result);
      } catch (err) {
        // Static stack (or plain article) stays. Never rethrow: an
        // unhandled rejection would trip the stale-chunk reload.
        console.warn('[scrolly] story failed to load, keeping static article', err);
        if (!cancelled) setFailed(true);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        // Load immediately on every viewport: the 1200px rootMargin
        // already keeps the engine off the first-paint path, and the
        // old desktop idle defer left the static stack (5 panels,
        // hollow dots) on screen for readers who arrived by anchor
        // jump or fast scroll (live defect, 25 Dec).
        load();
      },
      { rootMargin: '1200px 0px' }
    );
    observer.observe(host);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [meta, staticHtml, loaded, failed, staticOnly]);

  // Live-path static fallback: reduced motion, no IntersectionObserver,
  // or a failed engine/story load, with no SSG static HTML to show.
  // Load the story JSON alone (the engine is never downloaded for
  // reduced-motion readers; after an engine-chunk failure the JSON
  // chunk usually still loads) and render it statically. Not IO-gated:
  // these readers may have no IntersectionObserver at all.
  useEffect(() => {
    if (loaded || staticHtml || fallbackStory || fallbackFailed) return undefined;
    if (!failed && !staticOnly) return undefined;
    let cancelled = false;
    const loadFallback = async () => {
      const releaseReloadHold = holdStaleChunkReload();
      try {
        const loader = scrollyStoryLoaders[`../data/scrolly/${meta.slug}.json`];
        if (!loader) throw new Error(`No scrolly story data for ${meta.slug}`);
        const storyModule = await loader();
        const story = storyModule?.default || storyModule;
        if (!story?.chapters?.length) {
          throw new Error(`Malformed scrolly story for ${meta.slug}`);
        }
        if (!cancelled) setFallbackStory(story);
      } catch (err) {
        console.warn('[scrolly] static fallback failed to load, keeping plain article', err);
        if (!cancelled) setFallbackFailed(true);
      } finally {
        releaseReloadHold();
      }
    };
    loadFallback();
    return () => {
      cancelled = true;
    };
  }, [meta, staticHtml, loaded, failed, staticOnly, fallbackStory, fallbackFailed]);

  // Anchor target for the beats/kicker Interactive story chip; present in every state
  // so the link never dangles. scroll-mt clears the fixed header.
  const hostId = `ds-${meta.slug}`;
  // Reserved live-path geometry scales with tier: a Tier 2 mini
  // (2-3 chapters) must not reserve flagship-sized space.
  const placeholderHeight = meta.tier === 'mini' ? 'min(1350px, 200vh)' : 'min(2200px, 300vh)';
  if (loaded) {
    const { Component, story } = loaded;
    return (
      <div ref={hostRef} id={hostId} className="scroll-mt-24">
        <Component story={story} />
      </div>
    );
  }
  if (staticHtml) {
    return (
      <div
        ref={hostRef}
        id={hostId}
        className="scroll-mt-24"
        data-scrolly-failed={failed ? 'true' : undefined}
        dangerouslySetInnerHTML={{ __html: staticHtml }}
      />
    );
  }
  if (fallbackStory) {
    return (
      <div ref={hostRef} id={hostId} className="scroll-mt-24">
        <ScrollyStaticFallback story={fallbackStory} />
      </div>
    );
  }
  // Failed load or static-only failsafe with no static HTML yet: never
  // an empty div. While the fallback JSON loads, say so in reserved
  // geometry; if even that failed, a short honest note — the story is
  // additive and nothing else in the article depends on it.
  if (failed || staticOnly) {
    if (fallbackFailed) {
      return (
        <div ref={hostRef} id={hostId} className="scroll-mt-24">
          <p className="my-8 border-l-2 border-rust-500 bg-paper-300 px-4 py-3 text-[15px] text-ink-body">
            The story “{meta.title}” could not load in this browser.
            Nothing else in this article depends on it — please read on.
          </p>
        </div>
      );
    }
    return (
      <div
        ref={hostRef}
        id={hostId}
        className="scroll-mt-24"
        data-scrolly-placeholder={meta.slug}
        style={{ minHeight: placeholderHeight }}
      >
        <p className="py-6 font-mono text-[12px] uppercase tracking-[0.08em] text-ink-faint">
          Loading the story: {meta.title}…
        </p>
      </div>
    );
  }
  // Live path only: reserve approximate static-story geometry so the
  // enhancement (gated 1200px before the viewport) shifts nothing visible.
  return (
    <div
      ref={hostRef}
      id={hostId}
      className="scroll-mt-24"
      aria-hidden="true"
      data-scrolly-placeholder={meta.slug}
      style={{ minHeight: placeholderHeight }}
    />
  );
};

const ArticlePage = () => {
  const { slug } = useParams();
  // /announcements/:slug renders paid press releases with this same view.
  const isAnnouncement = useLocation().pathname.startsWith('/announcements/');
  const { post, loading, error, refresh: refetch } = usePost(slug);

  // Prefetch the lazy deep-links + newsletter chunks in parallel with
  // the post fetch so the below-article blocks do not pop in after the
  // body renders. The newsletter especially: hydration parks the SSG
  // hybrid block, and without the prefetch the Suspense fallback (null)
  // left a zero-newsletter gap until the chunk arrived (observed
  // 0.5-1s locally, longer under load — exactly-one must hold).
  useEffect(() => {
    if (!isAnnouncement) {
      import('@/components/ArticleToolDeepLinks').catch(() => {});
      import('@/components/hybrid/DarkNewsletterBlock').catch(() => {});
    }
  }, [isAnnouncement]);

  useEffect(() => {
    if (!post) return undefined;

    const readTimeMinutes = parseInt(post.readTime, 10) || 1;
    trackArticleRead(post.title, post.category, readTimeMinutes);

    let maxDepth = 0;
    const milestones = [25, 50, 75, 100];
    const handleScroll = throttle(() => {
      const scrollPercentage = Math.round(
        (window.scrollY / (document.documentElement.scrollHeight - window.innerHeight)) * 100
      );

      if (scrollPercentage > maxDepth) {
        for (const milestone of milestones) {
          if (maxDepth < milestone && scrollPercentage >= milestone) {
            trackScrollDepth(post.title, milestone);
          }
        }
        maxDepth = scrollPercentage;
      }
    }, 1000);

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [post]);

  // Popularity is recorded for the archive. Reactions stay off the page so the
  // close of an article is not a second toolbar.
  usePopularity(slug);

  // SSG HTML is already sanitized at build time. Re-running DOMPurify here
  // pulled an 11 KB gzip library onto every article's first paint.
  const readyProcessed = useMemo(() => {
    if (!post?.content || !post.htmlReady) {
      return { processedHtml: '', keyTakeaways: [], takeawaysTitle: 'TL;DR', articleFaqs: [] };
    }
    const readyFaqs = analyzeArticleFaqs(post.content);
    const readyBody = readyFaqs.source === 'section' || readyFaqs.source === 'rendered'
      ? readyFaqs.html
      : post.content;
    return {
      processedHtml: optimizeInlineArticleImages(
        enhanceArticleCodeBlocks(injectArticleContextualLinks(readyBody, slug))
      ),
      keyTakeaways: Array.isArray(post.keyTakeaways) ? post.keyTakeaways : [],
      takeawaysTitle: post.takeawaysTitle || 'TL;DR',
      articleFaqs: readyFaqs.items,
    };
  }, [post?.content, post?.htmlReady, post?.keyTakeaways, post?.takeawaysTitle, slug]);

  const [liveProcessed, setLiveProcessed] = useState(null);
  useEffect(() => {
    if (!post?.content || post.htmlReady) {
      setLiveProcessed(null);
      return undefined;
    }
    let cancelled = false;
    (async () => {
      const [{ default: purify }, { default: articlesData }, { injectArticleLinks }, { default: patchStore }] = await Promise.all([
        import('dompurify'),
        import('@/data/articlesCatalog'),
        import('@/lib/pseo/injectArticleLinks'),
        import('@/data/contentPatches.json'),
      ]);
      // Patches before takeaways/FAQ extraction (SSG parity): refreshed
      // sections are what the template elevates, not stale originals.
      const patchedContent = applyContentPatches(post.content, slug, patchStore);
      const analysis = analyzeKeyTakeaways(patchedContent, { isAnnouncement, preserveOverflow: true });
      const elevate = isElevatedTakeawaysSource(analysis.source);
      const bodySource = elevate ? analysis.html : patchedContent;
      const faqAnalysis = analyzeArticleFaqs(bodySource);
      const faqBody = faqAnalysis.source === 'section' || faqAnalysis.source === 'rendered'
        ? faqAnalysis.html
        : bodySource;
      const sanitized = processWordPressContent(rewriteRepoDraftLinks(faqBody, slug), purify);
      if (cancelled) return;
      setLiveProcessed({
        processedHtml: enhanceArticleCodeBlocks(
          injectArticleContextualLinks(
            injectArticleLinks(sanitized, slug, { articles: articlesData }),
            slug
          )
        ),
        keyTakeaways: elevate ? analysis.items : [],
        takeawaysTitle: analysis.label || 'TL;DR',
        articleFaqs: faqAnalysis.items,
      });
    })().catch((err) => {
      // Enhancement pipeline failure must never leave an eternal skeleton:
      // fall back to the raw (already server-sanitized) content body.
      console.warn('Article processing fallback:', err?.message || err);
      if (cancelled) return;
      setLiveProcessed({
        processedHtml: post.content,
        keyTakeaways: [],
        takeawaysTitle: 'TL;DR',
        articleFaqs: [],
      });
    });
    return () => { cancelled = true; };
  }, [post?.content, post?.htmlReady, slug, isAnnouncement]);

  const { processedHtml: processedHtmlRaw, keyTakeaways, takeawaysTitle, articleFaqs } = post?.htmlReady
    ? readyProcessed
    : (liveProcessed || { processedHtml: '', keyTakeaways: [], takeawaysTitle: 'TL;DR', articleFaqs: [] });
  // Exactly one newsletter block: an authored legacy hybrid-newsletter
  // aside in the body is stripped here (both htmlReady/bootstrap and
  // live-WP paths pass through this choke point); the canonical
  // DarkNewsletterBlock below is the page's only block. SSG mirror:
  // stripLegacyNewsletterBlocks(crawlerBody) in the generator.
  const processedHtml = useMemo(
    () => stripLegacyNewsletterBlocks(processedHtmlRaw),
    [processedHtmlRaw]
  );

  // Inject copy buttons keyed on the processed HTML actually in the
  // DOM (not raw post.content): on the live path the sanitized body
  // lands after content, and keying on content raced it — code
  // blocks rendered without Copy buttons.
  useCopyCodeButtons(processedHtml);

  // Tier 1 motion, keyed on the processed HTML actually in the DOM
  // (live-sanitize path lands after post.content): story-lite
  // reveals [data-story] (hero/fallback figures above, body figures
  // marked here — code figures and Tier 2/3 scrolly figures keep
  // their own systems), query motion runs the SQL sequence and
  // auto-detects the result table after it. Both are final-state-
  // first and clean up on content change/unmount.
  useEffect(() => {
    const article = document.querySelector('article') || document;
    article.querySelectorAll?.(
      '.article-content figure:not(.article-code):not([data-story])',
    ).forEach((figure) => {
      // Never arm a cloned stage figure (diagram card / legacy
      // shell): it is a preview, not prose to reveal.
      if (!figure.closest('[data-scrolly-story]') && !figure.closest('[data-auto-story]')
        && !figure.closest('[data-living-diagram-host]')) {
        figure.setAttribute('data-story', '');
      }
    });
    const stopStory = initStoryLite(article);
    const stopQuery = initQueryMotion(
      document.querySelector('.article-content') || document,
    );
    return () => { stopQuery(); stopStory(); };
  }, [processedHtml]);

  const [seoMeta, setSeoMeta] = useState(null);
  useEffect(() => {
    if (!post || post.htmlReady) {
      setSeoMeta(null);
      return undefined;
    }
    let cancelled = false;
    import('@/data/seoOverrides').then((mod) => {
      if (cancelled) return;
      setSeoMeta({
        title: mod.getOptimizedTitle(slug, post.title),
        description: mod.getOptimizedDescription(slug, post.excerpt),
      });
    });
    return () => { cancelled = true; };
  }, [post, slug]);

  const [extraSchema, setExtraSchema] = useState({ howTo: null, video: null });
  useEffect(() => {
    if (!post || post.htmlReady) {
      setExtraSchema({ howTo: null, video: null });
      return undefined;
    }
    let cancelled = false;
    Promise.all([
      import('@/utils/howToExtractor'),
      import('@/lib/seoConfig'),
    ]).then(([howTo, seo]) => {
      if (cancelled) return;
      const steps = howTo.extractHowToSteps(post.content || '');
      setExtraSchema({
        howTo: steps.length > 0
          ? seo.getHowToSchema({
              name: post.title,
              description: post.excerpt,
              steps,
              image: post.image,
            })
          : null,
        video: seo.getVideoSchema(
          seo.extractVideosFromContent(post.content, post.title, post.excerpt, post.image, post.date)
        ),
      });
    });
    return () => { cancelled = true; };
  }, [post, slug]);


  // Interactive diagram for flagship articles (src/data/articleDiagrams.js).
  // On a cold load the SSG static figure is inside processedHtml; the split
  // cuts it out so the interactive version takes its exact place. On the
  // live WordPress path the split falls back to the anchor heading.
  const diagramSpec = isAnnouncement ? null : getArticleDiagram(slug);

  // Phase 3 scrollytelling flagship (registry opt-in only). Takes
  // precedence over the interactive diagram if a slug ever appears in
  // both registries — one spectacle per article (verifyScrolly warns).
  const scrollyMeta = isAnnouncement ? null : getScrollyMeta(slug);
  // H2 story spine: chapters/beats/kickers from the same extractor the
  // SSG bakes with. A registered story marks its anchor chapter with
  // the Interactive story chip (beats + kicker) — that chip replaces
  // the old flagship article-top signpost. Announcements stay plain;
  // <3 chapters degrades inside the extractor/injector.
  const interactiveStory = scrollyMeta
    ? { anchorHeading: scrollyMeta.anchorHeading, href: `#ds-${scrollyMeta.slug}`, title: scrollyMeta.title }
    : null;
  const storyChapters = useMemo(
    () => (isAnnouncement ? [] : extractArticleChapters(processedHtml, { interactive: interactiveStory })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- interactiveStory derives from scrollyMeta
    [processedHtml, scrollyMeta, isAnnouncement]
  );
  const storyHtml = useMemo(
    () => (isAnnouncement ? processedHtml : injectChapterKickers(processedHtml, { interactive: interactiveStory })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- interactiveStory derives from scrollyMeta
    [processedHtml, scrollyMeta, isAnnouncement]
  );
  // Read/Diagram shell + tagged artifacts from the kickered body.
  // Yield rule — a registered mini/flagship owns the spectacle;
  // announcements and sponsored-tagged posts stay plain. The shell
  // renders in the body column above the prose.
  const isSponsoredTagged = (post?.tags || []).some(
    (t) => String(typeof t === 'string' ? t : (t?.slug || t?.name || '')).toLowerCase() === 'sponsored'
  );
  const autoStory = useMemo(
    () => (isAnnouncement || isSponsoredTagged
      ? { story: null, shellHtml: '', html: storyHtml }
      : applyAutoStory(storyHtml, {
        registeredStory: !!scrollyMeta,
        interactive: interactiveStory,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- interactiveStory derives from scrollyMeta
    [storyHtml, scrollyMeta, isAnnouncement, isSponsoredTagged]
  );
  const bodyHtml = autoStory.html;
  // Magazine annotation (lede drop cap + pull quotes) on the final
  // body string, before the diagram/scrolly splits so both halves
  // keep it. Class-only change: Read/Diagram are untouched.
  // Guest articles: strip spam outbound links, nofollow every
  // surviving external link (owner articles untouched; announcements
  // keep the sponsored treatment below). SSG applies the same
  // transform, so static and hydrated HTML agree.
  const isGuestArticle = !isAnnouncement && !!post
    && !isBlogOwner({ name: post.author, id: post.authorData?.id, slug: post.authorData?.slug });
  const guestAuthorHost = isGuestArticle ? guestLinkHost(post.authorData?.website || '') : '';
  const magBodyHtml = useMemo(
    () => {
      const mag = applyMagazineBody(bodyHtml);
      return isGuestArticle ? cleanGuestArticleLinks(mag, { authorHost: guestAuthorHost }) : mag;
    },
    [bodyHtml, isGuestArticle, guestAuthorHost]
  );
  const headings = useMemo(() => extractHeadings(bodyHtml), [bodyHtml]);
  // Diagram split on kickered/tagged HTML so chapter numbering stays
  // global across both halves (the split only cuts at a figure/h2).
  const diagramSplit = useMemo(
    () => (diagramSpec ? splitArticleHtmlAtDiagram(magBodyHtml, diagramSpec) : null),
    [magBodyHtml, diagramSpec]
  );
  const scrollySplit = useMemo(
    () => (scrollyMeta ? splitArticleHtmlAtScrolly(magBodyHtml, scrollyMeta) : null),
    [magBodyHtml, scrollyMeta]
  );

  // Lazy Read/Diagram controller: after paint. The shell is already
  // the final geometry, so enhancement shifts nothing; a chunk
  // failure keeps the static shell and must not trip the
  // stale-chunk reload. Cleanup unwires on route/content change.
  const autoShellHtml = useMemo(
    () => applyAutoStoryBootState(autoStory.shellHtml, autoStoryBootState()),
    // Re-read the URL on slug change: an SPA hop to a diagram
    // deeplink must boot with the diagram open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [autoStory.shellHtml, slug]
  );
  // Boot diagram: body class drives diagram-open CSS; the SSG
  // parser script sets it, the React shell flip cannot (string only).
  useLayoutEffect(() => {
    if (!autoShellHtml) return undefined;
    const boot = autoStoryBootState();
    if (boot.diagram) document.body.classList.add('deh-diagram-open');
    return () => {
      if (!document.querySelector('[data-living-diagram-host] .ld')) {
        document.body.classList.remove('deh-diagram-open');
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoShellHtml, slug]);
  useEffect(() => {
    if (!autoShellHtml) return undefined;
    let cancelled = false;
    let cleanup = null;
    let idleId = 0;
    let rafId = 0;
    const load = async () => {
      const releaseReloadHold = holdStaleChunkReload();
      try {
        const engine = await import('@/motion/articleStoryPanel');
        if (cancelled) return;
        const host = document.querySelector('[data-auto-mode-bar]');
        cleanup = engine.initArticleStoryPanel(host || document);
      } catch (err) {
        if (!cancelled && !load.retried) {
          load.retried = true;
          window.setTimeout(load, 800);
          return;
        }
        console.warn('[auto-story] controller failed to load, keeping static shell', err);
      } finally {
        releaseReloadHold();
      }
    };
    // Load promptly on every viewport: the Read/Diagram buttons are
    // visible in the shell, an idle-delayed engine left them dead
    // to early taps (owner: buttons don't work, 25 Dec).
    rafId = requestAnimationFrame(load);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (idleId) {
        if ('cancelIdleCallback' in window) window.cancelIdleCallback(idleId);
        window.clearTimeout(idleId);
      }
      if (cleanup) cleanup();
    };
  }, [autoShellHtml, slug]);

  useEffect(() => {
    if (!slug || !processedHtml || !post?.title) return undefined;
    const hashId = window.location.hash.replace(/^#/, '');
    const place = readReadingPlace();
    const targetId = hashId || (place?.slug === slug ? place.headingId : '');
    let jumpTimer = 0;
    if (targetId) {
      const jump = () => {
        const target = document.getElementById(targetId);
        if (target) target.scrollIntoView({ block: 'start' });
      };
      // The heading id is injected with the article HTML, after the browser's
      // first hash jump, so retry once the node is actually in the document.
      requestAnimationFrame(jump);
      jumpTimer = window.setTimeout(jump, 60);
    }

    let timer = 0;
    const save = () => {
      const nodes = [...document.querySelectorAll('.article-content h2[id]')];
      if (nodes.length === 0) return;
      let current = nodes[0];
      for (const node of nodes) {
        if (node.getBoundingClientRect().top <= 120) current = node;
      }
      const index = nodes.indexOf(current);
      writeReadingPlace({
        slug,
        title: post.title,
        headingId: current.id,
        heading: (current.textContent || '').trim().slice(0, 80),
        stage: String(index + 1).padStart(2, '0'),
      });
    };
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(save, 400);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(timer);
      window.clearTimeout(jumpTimer);
    };
  }, [slug, processedHtml, post?.title]);

  const parkedSsgRaw = useSsgArticleFallback(slug, true, isAnnouncement ? 'announcements' : 'articles');
  // Parked SSG HTML paints before the post loads; flip its shell to
  // boot state too (its parser script is inert via innerHTML, and
  // any legacy Story shell in it is normalised to Read/Diagram).
  const parkedSsgHtml = useMemo(
    () => (parkedSsgRaw ? applyAutoStoryBootState(parkedSsgRaw, autoStoryBootState()) : parkedSsgRaw),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parkedSsgRaw, slug]
  );
  const [ladderHrefs, setLadderHrefs] = useState([]);

  if ((loading && !post) || ((error || !post) && parkedSsgHtml)) {
    if (parkedSsgHtml) {
      return (
        <div className="pt-4 pb-12">
          <ReadingProgressBar />
          <div className="container mx-auto max-w-4xl px-6">
            <div
              className="seo-content article-content deh-mag deh-mag--ssg"
              dangerouslySetInnerHTML={{ __html: parkedSsgHtml }}
            />
          </div>
        </div>
      );
    }
    if (loading && !post) {
      return (
        <div className="pt-4 pb-12">
          <ReadingProgressBar />
          <ArticleSkeleton />
        </div>
      );
    }
  }

  if (error) return <ErrorDisplay error={error} onRetry={refetch} slug={slug} />;
  if (!post) return <ErrorDisplay error={{ message: 'Post not found' }} onRetry={refetch} slug={slug} />;

  const safePost = {
    id: post.id || 'unknown',
    title: post.title || 'Untitled',
    excerpt: post.excerpt || '',
    content: post.content || '<p>Content not available</p>',
    category: post.category || 'Uncategorized',
    tags: post.tags || [],
    author: post.author || 'Sainath Reddy',
    authorData: post.authorData || { name: post.author || 'Sainath Reddy', bio: '', avatarUrl: '', website: '', linkedin: '', twitter: '', role: '' },
    date: post.date || new Date().toISOString(),
    modified: post.modified || post.date || new Date().toISOString(),
    readTime: post.readTime || '1 min read',
    // No stock-photo default: no featured image = no hero figure.
    image: post.image && !post.image.includes('images.unsplash.com') ? post.image : ''
  };

  const isOwner = isBlogOwner({ name: safePost.author, id: safePost.authorData?.id, slug: safePost.authorData?.slug });
  const authorDisplayName = isOwner ? OWNER_DISPLAY_NAME : (safePost.author || 'Unknown Author');

  const formatDate = (dateString) => {
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) throw new Error('Invalid date');
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
  };

  // Co-authored sponsor guides carry the WordPress tag "sponsored".
  const isSponsoredPost = (safePost.tags || []).some(
    (t) => String(typeof t === 'string' ? t : (t?.slug || t?.name || '')).toLowerCase() === 'sponsored'
  );

  // Announcements get a button for the sponsor's link. A tracking parameter on that link
  // (aff=, ref=) means a partner promotion that may earn a commission, which is worded
  // differently from a paid press release.
  const announcementLink = isAnnouncement ? firstOutboundLink(processedHtml) : '';
  const announcementIsAffiliate = isAnnouncement && hasAffiliateLink(processedHtml);

  // A guest post that links to the guest's own site gets a disclosure line above the body.
  const guestPromo = guestPromoHost({ isOwner, authorWebsite: safePost.authorData?.website, html: processedHtml });

  // Magazine standfirst: distinct authored excerpt only. Compare
  // against the processed body when it exists, else the raw content
  // (live path, pre-sanitize) so the deck never flashes then vanishes.
  const standfirst = resolveStandfirst(safePost.excerpt, processedHtml || safePost.content);
  const announcementHtml = isAnnouncement
    ? applyMagazineBody(tidyBareUrlLinkText(processedHtml))
    : '';

  const breadcrumbs = generateBreadcrumbs(`${isAnnouncement ? '/announcements' : '/articles'}/${slug}`, safePost.title);
  const articleIsThin =
    countIndexableWords(safePost.content) < MIN_INDEXABLE_WORD_COUNT;
  const waitingOnSanitize = !post.htmlReady && !liveProcessed;

  return (
    <div className="pt-4 pb-12">
      <ReadingProgressBar readTime={safePost.readTime} />

      <MetaTags
        title={seoMeta?.title || safePost.title}
        description={seoMeta?.description || safePost.excerpt}
        image={safePost.image}
        type="article"
        publishedTime={safePost.date}
        modifiedTime={safePost.modified}
        category={safePost.category}
        tags={safePost.tags}
        url={`${isAnnouncement ? '/announcements' : '/articles'}/${slug}`}
        readTime={parseInt(safePost.readTime, 10) || 5}
        author={authorDisplayName}
        breadcrumbs={breadcrumbs}
        howToSchema={extraSchema.howTo}
        videoSchema={extraSchema.video}
      />

      <div className="container mx-auto deh-frame deh-frame--7xl px-6">
        {/* Breadcrumbs + Back Button */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <Breadcrumbs breadcrumbs={breadcrumbs} />
          <Link
            to="/articles"
            className="hidden shrink-0 items-center rounded-md border border-paper-500 bg-paper-50 px-3 py-1.5 text-sm text-ink-soft hover:border-ink hover:bg-paper-300 hover:text-ink sm:inline-flex"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />All Articles
          </Link>
        </div>

        <article className="deh-mag">
          {/* The reading column stays on the center track at every width.
              From 1280px the contents rail occupies the right margin (48px
              gutter, 200px of H2 stages). Narrower windows keep the same
              column and fold contents into the strip above the essay. */}
          <div className="article-spread">
            <div className="article-spread-lead">
              <MetadataOption1 safePost={safePost} formatDate={formatDate} slug={slug} isAnnouncement={isAnnouncement} standfirst={standfirst} />

              {isAnnouncement ? (
                <p className="border-l-2 border-rust-500 bg-paper-300 px-4 py-3 text-[15px] text-ink-body">
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-rust-600">
                    {announcementIsAffiliate ? 'Partner announcement' : 'Sponsored announcement'}
                  </span>{' '}
                  {announcementIsAffiliate
                    ? 'This announcement was supplied by the organizer and published with light editing. DataEngineer Hub may earn a commission if you register through its link. It is not a review, and we have not necessarily tested the product. Links are marked as sponsored.'
                    : 'This is a paid announcement supplied by the company named in it, published with light editing. It is not a review, and DataEngineer Hub has not necessarily tested the product. Links are marked as sponsored.'}{' '}
                  <Link to="/advertise" className="text-rust-600 underline decoration-rust-200 underline-offset-2">How sponsorships work</Link>.
                </p>
              ) : isSponsoredPost && (
                <p className="border-l-2 border-rust-500 bg-paper-300 px-4 py-3 text-[15px] text-ink-body">
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-rust-600">Sponsored</span>{' '}
                  This guide was written in partnership with a sponsor. Our{' '}
                  <Link to="/editorial-standards" className="text-rust-600 underline decoration-rust-200 underline-offset-2">editorial standards</Link>{' '}
                  still apply, and links to the sponsor are marked as sponsored.
                </p>
              )}
              {!isAnnouncement && !isSponsoredPost && !isOwner && (
                <details className="guest-disclosure">
                  <summary className="guest-disclosure-chip">
                    <span>Guest editorial · unpaid</span>
                    <span className="guest-disclosure-more">Disclosure</span>
                  </summary>
                  <p className="guest-disclosure-body">
                    Written by {authorDisplayName}, a guest contributor — not paid for by the author or their employer, and reviewed against our{' '}
                    <Link to="/editorial-standards" className="text-rust-600 underline decoration-rust-200 underline-offset-2">editorial standards</Link>
                    {guestPromo ? <>. It links to {guestPromo}, the author&apos;s own site; those links are marked sponsored/nofollow as applicable and pass no ranking credit</> : <>. Links to the author&apos;s own site, where present, are marked sponsored/nofollow as applicable and pass no ranking credit</>}.
                  </p>
                </details>
              )}

              {/* Announcement images are usually posters with text, so they are shown whole instead of cropped. */}
              {safePost.image && (
              <figure data-story style={{ viewTransitionName: vtName(slug) }} className={`article-hero-frame relative w-full overflow-hidden border border-paper-500 bg-paper-300 ${isAnnouncement ? '' : 'aspect-[1200/630]'}`}>
                <LazyImage
                  src={safePost.image}
                  alt={safePost.title}
                  width={1600}
                  height={900}
                  quality={90}
                  sizes="(max-width: 768px) 100vw, 672px"
                  className={isAnnouncement ? 'h-auto w-full' : 'h-full w-full'}
                  fit="contain"
                  priority={true}
                />
              </figure>
              )}

              {!isAnnouncement && (
                <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
                  <PipelineInstrument post={safePost} slug={slug} />
                </Suspense></SilentBoundary>
              )}
            </div>

            <div className="article-spread-body">
              {autoShellHtml && (
                <div
                  onClick={(event) => {
                    const btn = event.target.closest?.('[data-auto-mode="read"]');
                    if (!btn) return;
                    // Post-engine, controller delegation owns Read
                    // (closes the diagram) outright.
                    if (document.querySelector('[data-auto-story-init]')) return;
                    // Pre-engine Read tap: cancel any early diagram
                    // request and canonicalise the URL (no mode, no
                    // diagram; chapter/hash preserved). Nothing is
                    // persisted — regular articles are always Read.
                    window.__dehDiagramWanted = false;
                    try {
                      const url = new URL(window.location.href);
                      url.searchParams.delete('mode');
                      url.searchParams.delete('diagram');
                      window.history.replaceState(null, '', url);
                    } catch { /* file:// */ }
                    document.documentElement.classList.remove('deh-boot-story', 'deh-boot-diagram');
                    document.body.classList.remove('deh-story-mode', 'deh-diagram-open');
                    document.querySelectorAll('[data-living-diagram-toggle]').forEach((b) => {
                      b.classList.remove('is-on');
                      b.setAttribute('aria-pressed', 'false');
                    });
                    const host = document.querySelector('[data-living-diagram-host]');
                    if (host) { host.hidden = true; host.classList.remove('is-open'); }
                    btn.classList.add('is-on');
                    btn.setAttribute('aria-pressed', 'true');
                  }}
                  dangerouslySetInnerHTML={{ __html: autoShellHtml }}
                />
              )}
              <KeyTakeaways items={keyTakeaways} title={takeawaysTitle} />
              <TableOfContents headings={headings} chapters={storyChapters} placement="strip" />
              <div className="prose max-w-none prose-headings:text-ink prose-strong:text-ink">
                {waitingOnSanitize ? (
                  <ArticleSkeleton />
                ) : scrollySplit ? (
                  <div className={slug === '101-data-engineering-concepts-production-edition' ? 'article-content' : 'article-content u2-ledger-body'}>
                    <div dangerouslySetInnerHTML={{ __html: scrollySplit.before }} />
                    <ScrollyGate meta={scrollyMeta} staticHtml={scrollySplit.staticHtml} />
                    <div dangerouslySetInnerHTML={{ __html: scrollySplit.after }} />
                  </div>
                ) : diagramSplit ? (
                  <div className={slug === '101-data-engineering-concepts-production-edition' ? 'article-content' : 'article-content u2-ledger-body'}>
                    <div dangerouslySetInnerHTML={{ __html: diagramSplit.before }} />
                    <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
                      <InteractiveDiagram spec={diagramSpec} />
                    </Suspense></SilentBoundary>
                    <div dangerouslySetInnerHTML={{ __html: diagramSplit.after }} />
                  </div>
                ) : (
                  <div
                    dangerouslySetInnerHTML={{ __html: isAnnouncement || isSponsoredPost ? markSponsoredLinks(isAnnouncement ? announcementHtml : magBodyHtml) : magBodyHtml }}
                    className={slug === '101-data-engineering-concepts-production-edition' ? 'article-content' : 'article-content u2-ledger-body'}
                  />
                )}
              </div>
              {announcementLink && (
                <div className="mt-8 flex flex-col gap-3 rounded-sm border border-paper-500 bg-paper-50 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-[15px] text-ink-muted">
                    <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-ink-faint">
                      {announcementIsAffiliate ? 'Sponsored · affiliate link' : 'Sponsored link'}
                    </span>
                    Opens {linkHostname(announcementLink)} in a new tab.
                  </p>
                  <a
                    href={announcementLink}
                    target="_blank"
                    rel="noopener noreferrer nofollow sponsored"
                    className="inline-flex min-h-11 shrink-0 items-center justify-center rounded border border-ink px-5 py-2 text-sm font-medium text-ink transition-colors hover:bg-ink hover:text-paper"
                  >
                    Go to {linkHostname(announcementLink)}
                  </a>
                </div>
              )}
              {!isAnnouncement && WEEKLY_ISSUES[slug] && (() => {
                const issues = Object.entries(WEEKLY_ISSUES)
                  .sort((a, b) => a[1].issueNumber - b[1].issueNumber);
                const idx = issues.findIndex(([s]) => s === slug);
                const prev = idx > 0 ? issues[idx - 1] : null;
                const next = idx >= 0 && idx < issues.length - 1 ? issues[idx + 1] : null;
                return (
                  <nav aria-label="Data Stack Weekly" className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-paper-500 py-4 text-[15px]">
                    <Link to="/weekly" className="font-bold text-rust-600 hover:underline">All Data Stack Weekly issues</Link>
                    {prev && <Link to={`/articles/${prev[0]}`} className="text-rust-600 hover:underline">← Issue #{prev[1].issueNumber}</Link>}
                    {next && <Link to={`/articles/${next[0]}`} className="text-rust-600 hover:underline">Issue #{next[1].issueNumber} →</Link>}
                  </nav>
                );
              })()}
              {!isAnnouncement && (
                <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
                  <ArticleToolDeepLinks slug={slug} />
                </Suspense></SilentBoundary>
              )}
              <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
                <ArticleFaq items={articleFaqs} />
              </Suspense></SilentBoundary>
            </div>

            {!isAnnouncement && (
              <aside className="article-spread-left">
                <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
                  <SponsorSideCard category={safePost.category} tags={safePost.tags} slug={slug} />
                </Suspense></SilentBoundary>
              </aside>
            )}

            <aside className="article-spread-rail">
              <TableOfContents headings={headings} chapters={storyChapters} placement="rail" />
            </aside>
          </div>

          <div className="article-spread-close">
            {!isAnnouncement && (
              <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
                <SponsorPlacement category={safePost.category} tags={safePost.tags} slug={slug} />
              </Suspense></SilentBoundary>
            )}
            {safePost.tags && safePost.tags.length > 0 && (
              <TagsList tags={safePost.tags} linkless={ADSENSE_REVIEW_MODE} />
            )}

            {!ADSENSE_REVIEW_MODE && (
              <Suspense fallback={<div className="h-32" />}>
                <AdPlacement />
              </Suspense>
            )}

            {isAnnouncement ? (
              <p className="text-[15px] text-ink-muted">
                <Link to="/announcements" className="text-rust-600 underline decoration-rust-200 underline-offset-2">More sponsored announcements</Link>
                {' '}· <Link to="/articles" className="text-rust-600 underline decoration-rust-200 underline-offset-2">Read the tutorials</Link>
              </p>
            ) : (
              <>
                <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
                  <CiteThisArticle title={safePost.title} slug={slug} author={authorDisplayName} date={safePost.date} />
                </Suspense></SilentBoundary>
                <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
                  <AuthorBioCard author={safePost.authorData} />
                </Suspense></SilentBoundary>
              </>
            )}

            <p className="text-xs text-ink-faint">
              This page may contain advertisements.{' '}
              <Link to="/privacy-policy" className="text-rust-600 underline decoration-rust-200 underline-offset-2">
                How we use ads
              </Link>.
            </p>
          </div>
        </article>

        {/* End of article stays short: series, one newsletter prompt, related reading, discussion.
            Extra promos, affiliate course grids, sticky bars, and popups are omitted. */}
        {!isAnnouncement && (
          <>
            <div className="mx-auto mt-12 max-w-2xl lg:max-w-[784px]">
              <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
                <ArticleSeries slug={slug} category={safePost.category} />
              </Suspense></SilentBoundary>
            </div>

            <div className="mx-auto mt-10 max-w-2xl lg:max-w-[784px]">
              <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
                <SkillGuideCard path={`/articles/${slug}/`} className="mx-auto mb-10" />
              </Suspense></SilentBoundary>
              <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
                <DarkNewsletterBlock source="article_detail" />
              </Suspense></SilentBoundary>
            </div>

            <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
              <NextStepLadder slug={slug} onRungs={setLadderHrefs} />
            </Suspense></SilentBoundary>

            <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
              <CuratedRelatedLinks sourcePath={`/articles/${slug}/`} excludeHrefs={ladderHrefs} />
            </Suspense></SilentBoundary>

            <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
              <RelatedPosts currentPostId={safePost.id} category={safePost.category} />
            </Suspense></SilentBoundary>
          </>
        )}

        <div className="mx-auto max-w-2xl lg:max-w-[784px]">
          <SilentBoundary label="article-enhancement"><Suspense fallback={null}>
            <GiscusComments />
          </Suspense></SilentBoundary>
        </div>
      </div>
    </div>
  );
};

export default ArticlePage;
