import { ARTICLE_COMPARE_REFERENCE_LINKS } from './pseo/articleCompareReferenceLinks.js';

/**
 * Per-article contextual outbound links. Applied in SSG and React so crawlers
 * and humans see the same beginning/end mentions.
 */
import { ARTICLE_GUIDE_RESCUE } from './articleGuideRescue.js';
import { batchBArticleLinks } from './batchBInboundLinks.js';

export const ARTICLE_CONTEXTUAL_LINKS = {
  '2extract-web-scraping-python-mcp': {
    href: 'https://www.2extract.com/?utm_source=dataengineerhubblog',
    label: '2extract',
    intro:
      '<strong>Disclosure:</strong> this article mentions a commercial product, 2extract, and links to it with a referral parameter. I only recommend tools I have evaluated for the workflow described; if you sign up through the link, I may earn a commission at no extra cost to you. This walkthrough uses <a href="https://www.2extract.com/?utm_source=dataengineerhubblog" rel="sponsored nofollow noopener noreferrer">2extract</a> as the residential and mobile proxy layer — pay-as-you-go exits you target from the username, not a vendor portal.',
    outro:
      'To run the same MCP or Python setup against a live wallet, start at <a href="https://www.2extract.com/?utm_source=dataengineerhubblog" rel="sponsored nofollow noopener noreferrer">2extract</a>.',
  },
};

const INTRO_CLASS = 'deh-contextual-link deh-contextual-link--intro';
const OUTRO_CLASS = 'deh-contextual-link deh-contextual-link--outro';

const escapeLinkTitle = (s) => String(s || '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Audited article -> compare/reference inbound links (20 Dec 2026): articles
 * sent 0 detail links to either section. Rendered as one related block at
 * the end of the body (audit placement: first mention / related block;
 * related block chosen over regex first-mention in WordPress HTML).
 * Idempotent per href.
 */
function injectCompareReferenceBlock(html, slug) {
  const extra = ARTICLE_COMPARE_REFERENCE_LINKS[slug] || [];
  const missing = extra.filter((l) => !html.includes(l.href));
  if (!missing.length) return html;
  const items = missing
    .map((l) => `<li><a href="${l.href}">${escapeLinkTitle(l.title)}</a></li>`)
    .join('');
  return `${html}\n<aside class="deh-related-compare-reference">` +
    `<h2>Related comparisons &amp; reference</h2><ul>${items}</ul></aside>`;
}

/**
 * Batch B (WS3 §9 A/R rows): curated inbound links from wedge articles to
 * pillars/tracks/tools. Rendered as one end-of-body block; a row is skipped
 * when the article already links that target (first-link-wins — a second
 * anchor to the same URL adds no signal). Idempotent via the marker.
 */
function injectBatchBBlock(html, slug) {
  if (html.includes('data-batch-b-links')) return html;
  const rows = batchBArticleLinks(slug).filter(
    (l) => !html.includes(`href="${l.href}"`) && !html.includes(`href="https://dataengineerhub.blog${l.href}"`)
  );
  if (!rows.length) return html;
  const items = rows
    .map((l) => `<li><a href="${l.href}">${escapeLinkTitle(l.anchor)}</a></li>`)
    .join('');
  return `${html}\n<aside class="deh-related-batch-b" data-batch-b-links>` +
    `<h2>Keep going</h2><ul>${items}</ul></aside>`;
}

export function injectArticleContextualLinks(html, slug) {
  if (!html || typeof html !== 'string' || !slug) return html || '';
  html = injectBatchBBlock(html, slug);
  const spec = ARTICLE_CONTEXTUAL_LINKS[slug];
  const guideLinks = (ARTICLE_GUIDE_RESCUE[slug] || [])
    .filter((l) => !html.includes(l.href));
  if (!spec && !guideLinks.length) return injectCompareReferenceBlock(html, slug);
  if (spec && html.includes(spec.href) && !guideLinks.length) return injectCompareReferenceBlock(html, slug);

  const blocks = [];
  if (spec && !html.includes(spec.href)) {
    blocks.push(`<p class="${INTRO_CLASS}">${spec.intro}</p>`);
  }
  if (guideLinks.length) {
    const links = guideLinks
      .map((l) => `<a href="${l.href}">${l.anchor}</a>`)
      .join(' · ');
    blocks.push(`<p class="${INTRO_CLASS}">Hands-on guide: ${links}</p>`);
  }

  let next = html;
  const firstPara = next.match(/<p\b[^>]*>[\s\S]*?<\/p>/i);
  if (firstPara) {
    const insertAt = firstPara.index + firstPara[0].length;
    next = `${next.slice(0, insertAt)}\n${blocks.join('\n')}\n${next.slice(insertAt)}`;
  } else {
    next = `${blocks.join('\n')}\n${next}`;
  }

  return injectCompareReferenceBlock(spec && !html.includes(spec.href)
    ? `${next}\n<p class="${OUTRO_CLASS}">${spec.outro}</p>`
    : next, slug);
}
