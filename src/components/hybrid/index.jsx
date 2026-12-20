/**
 * Hybrid design system barrel — import everything from here:
 *   import { EditorialHubHero, DocsShell, DarkNewsletterBlock } from '@/components/hybrid';
 * (or a relative path). Props for each component are documented in its file
 * header; see README.md in this folder for the full API summary.
 */
export { default as EditorialHubHero } from './EditorialHubHero.jsx';
export { default as DocsShell, SectionRail } from './DocsShell.jsx';
export { TocRail, RelatedRail } from './Rails.jsx';
export { default as DarkNewsletterBlock } from './DarkNewsletterBlock.jsx';
export { default as FilterRail, ActiveFilterChips } from './FilterRail.jsx';
export { default as VerdictHero } from './VerdictHero.jsx';
export { default as DenseIndexTable } from './DenseIndexTable.jsx';
export { ToolCard, ToolCardGallery } from './ToolCardGallery.jsx';
export {
  HybridLink,
  Kicker,
  Chip,
  FilterChips,
  HubSearchInput,
  Breadcrumbs,
  TldrCallout,
  PickCard,
} from './primitives.jsx';
