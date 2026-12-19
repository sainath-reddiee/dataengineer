// Split article HTML at the static diagram figure (or first H2) so the
// interactive diagram takes its exact place. Returns null when no safe
// anchor exists, leaving the static article untouched.
export function splitArticleHtmlAtDiagram(html, spec) {
  if (!html || !spec) return null;
  const figure = html.match(/<figure\b[^>]*data-interactive-diagram[^>]*>[\s\S]*?<\/figure>/i) || html.match(/<figure\b[\s\S]*?<\/figure>/i);
  if (figure && figure.index > 0) {
    return {
      before: html.slice(0, figure.index),
      after: html.slice(figure.index + figure[0].length),
    };
  }
  const heading = html.match(/<h2\b[^>]*>[\s\S]*?<\/h2>/i);
  if (heading && heading.index > 0) {
    const cut = heading.index + heading[0].length;
    return { before: html.slice(0, cut), after: html.slice(cut) };
  }
  return null;
}

export default splitArticleHtmlAtDiagram;

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Static (crawler/no-JS) version of the interactive diagram: a readable
// figure with every node + detail. React's splitArticleHtmlAtDiagram cuts
// this figure out and mounts the interactive version in its place.
export function injectStaticDiagram(html, spec) {
  if (!html || !spec?.nodes?.length) return html;
  if (html.includes('data-interactive-diagram')) return html;
  const items = spec.nodes
    .map((n) => `<li><strong>${esc(n.label)}.</strong> ${esc(n.detail)}</li>`)
    .join('');
  const figure = `<figure data-interactive-diagram="static"><figcaption>${esc(spec.title)}</figcaption><ol>${items}</ol></figure>`;
  const heading = html.match(/<h2\b[^>]*>[\s\S]*?<\/h2>/i);
  if (heading && heading.index >= 0) {
    const cut = heading.index + heading[0].length;
    return html.slice(0, cut) + figure + html.slice(cut);
  }
  return figure + html;
}
