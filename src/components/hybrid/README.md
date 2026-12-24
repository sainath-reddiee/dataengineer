# Hybrid design system (surface 1/6)

Shared shell components for the hybrid direction: **A editorial hubs + B docs
detail shell + C dense index/verdict + D tool gallery**, one cream/ink/rust
system, dark newsletter block everywhere. Mocks:
`design-options/` (a/b/c/d). Full props are in each file's header comment.

```jsx
import {
  EditorialHubHero, HubSearchInput, PickCard,          // A hubs
  DocsShell, TocRail, RelatedRail, TldrCallout,        // B detail
  DenseIndexTable, VerdictHero,                        // C compare
  ToolCardGallery, ToolCard,                           // D tools
  DarkNewsletterBlock, FilterChips, Chip, Kicker, Breadcrumbs,
} from '@/components/hybrid';
```

## Tokens — read before styling

- Cream `#FAF8F4` = `bg-paper`, card `bg-paper-50`, tint `bg-paper-300`,
  hairline `border-paper-500`.
- Ink `#1B1A17` = `text-ink` / `text-ink-soft` / `text-ink-muted` /
  `text-ink-faint`. Rust `#B4441F` = `rust-500`, hover `rust-600`, tint `rust-50`.
- Serif display = `font-serif` (Source Serif 4), UI `font-sans`, meta `font-mono`;
  `.kicker` class = mono rust eyebrow.
- **Never `text-white` / `bg-white` / `bg-black`** — the legacy palette is
  inverted (`white` resolves to ink) and paper/ink swap in dark mode. Dark
  blocks use fixed hex: `bg-[#1B1A17] text-[#FAF8F4]`, muted `#CFC7B8`,
  input `bg-[#2A2721] border-[#45403A]`.

## Components

### EditorialHubHero
`kicker, title (node, accent via <em className="text-rust-500">), standfirst,
search (slot, use HubSearchInput), categories [{id,label,count,href}] | chips
(slot), activeCategory, onCategorySelect(id), stats [{value,label}],
align 'center'|'left', children, className`

### HubSearchInput
`value, onChange(value), placeholder, label, shortcut ('⌘K'), autoFocus, id`

### PickCard
`kicker, title, href, description, featured, ctaLabel` — featured term/pick +
stacked picks on hubs.

### DocsShell
`sectionLabel, railItems [{label,href,active,badge}] | railGroups
[{label,items}] | rail (slot), breadcrumb [{label,href}] (alias
`breadcrumbs`, SEO {name,url} items normalized), headings,
activeHeadingId, related, relatedTitle, subscribe (true|node|false),
subscribeSource, aside, children`.
xl+: 3-col sticky rails. lg–xl: left rail + content. <lg: rail = horizontal
chips, TOC = `<details>` above content, related+subscribe below content.
TOC/related/subscribe exist twice in DOM (one copy `display:none` per
breakpoint) — keep arrays stable, no per-render random ids.

### TocRail / RelatedRail
TocRail: `headings [{id,label,level}], activeId, title, collapsible`.
Page must render matching heading `id`s.
RelatedRail: `items [{title,href,kicker,description}], title, variant
'card'|'plain'` — anchor text is the target's real title.

### TldrCallout
`label='TL;DR', children` — rust-tint card for detail pages.

### DenseIndexTable
`rows [{title,href,verdict,category,meta,badge}], filters
[{id,label,count}] | filterSlot, activeFilter, onFilterChange(id),
columnLabels, emptyMessage, caption`.

### VerdictHero
`kicker, title (H1), hideTitle, verdictLabel, verdict, contenders
[{name,tagline,href}], meta [{label,value}], children`.

### ToolCardGallery / ToolCard
Gallery: `tools [...] | children, columns 2|3|4`.
Card: `title, href, description, kicker|category, icon (node), badge, meta,
ctaLabel`.

### DarkNewsletterBlock
`variant 'full'|'compact', kicker, title, description, source, id`.
Existing subscribe flow unchanged (`useNewsletter` → WordPress endpoint,
spam guard + honeypot, analytics). `src/components/Newsletter.jsx` is now a
thin wrapper around the full variant — homepage gets the same block.

### Primitives
`Kicker, Chip (href|onClick|span; label,count,active), FilterChips
(items,activeId,onSelect), Breadcrumbs (items), HybridLink (router Link for
internal paths, <a> for external/anchor/file URLs)`.
