import { capTakeawaysItems } from '@/utils/articleTakeaways';

/**
 * TL;DR / Key Takeaways card for AEO and readers.
 * Used when the article has an explicit summary block (heading, bold
 * label paragraph, inline TL;DR wall, or HTML comment). Synthetic H2
 * sentences stay in the body.
 *
 * The extractor (src/utils/articleTakeaways.js) already display-caps inline
 * walls at 5 bullets / 90 words, so this component does NOT silently cap by
 * default — authored heading/list takeaways render in full, exactly as the
 * SSG box does. Callers that want the magazine cap applied to an authored
 * list too can pass maxItems/maxWords; the omitted text is then available
 * via overflowText if they also pass it (or they can cap in the extractor
 * with capTakeawaysItems and keep the overflow in the body).
 *
 * `truncated` + `overflowText` (from analyzeKeyTakeaways metadata) render an
 * expandable remainder so capped text stays on the page. Pass overflowText
 * OR extract with { preserveOverflow: true }, never both, or the remainder
 * would appear twice.
 */
const KeyTakeaways = ({
  items,
  title = 'TL;DR',
  truncated = false,
  overflowText = '',
  maxItems,
  maxWords,
}) => {
  if (!items || items.length === 0) return null;

  // Render defence against double extraction: identical bullets never show
  // twice, whatever the caller handed us.
  const seen = new Set();
  let displayItems = items
    .map((item) => String(item || '').trim())
    .filter((item) => {
      if (!item) return false;
      const key = item.replace(/\s+/g, ' ').toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  if (displayItems.length === 0) return null;

  let cappedOverflow = '';
  if (maxItems != null || maxWords != null) {
    const capped = capTakeawaysItems(displayItems, { maxItems, maxWords });
    displayItems = capped.items;
    cappedOverflow = capped.overflowText;
  }
  const remainder = overflowText || cappedOverflow;
  const isTruncated = Boolean(truncated || cappedOverflow);

  return (
    <aside
      className="key-takeaways article-tldr u2-pullquote article-tldr--magazine"
      aria-label={title}
      data-takeaways-count={displayItems.length}
      data-truncated={isTruncated || undefined}
    >
      <p className="article-tldr-kicker">{title}</p>
      <ul className={displayItems.length >= 3 ? 'u2-takeaways-grid' : undefined}>
        {displayItems.map((item, index) => (
          <li key={`${index}-${item.slice(0, 48)}`}>{item}</li>
        ))}
      </ul>
      {isTruncated && remainder ? (
        <details className="article-tldr-more">
          <summary>More from the {title}</summary>
          <p>{remainder}</p>
        </details>
      ) : null}
    </aside>
  );
};

export default KeyTakeaways;
