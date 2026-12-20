// Cross-link phase visibility (20 Dec 2026 internal-linking audit).
//
// The audit map tags every proposed link 'now' (safe while the AdSense
// gate holds) or 'gate-open' (target is currently noindex; ship when
// the gate lifts). The full map is in the repo either way — this helper
// is the single switch that decides what renders:
//
//   gate on  (ADSENSE_REVIEW_MODE true)  -> only 'now' links render
//   gate off                             -> every link renders
//
// Flipping ADSENSE_REVIEW_MODE after AdSense approval therefore opens
// the remaining links with no further edit. Nothing here touches
// robots meta, the allowlists, or the sitemap (318 URLs while gated).
//
// INCLUDE_GATE_OPEN_LINKS_NOW is the one-line owner override for audit
// defect D6: set it true to ship gate-open links immediately as
// `follow` (the site already links some gated pages that way). Default
// false = follow the audit's ship order.
import { ADSENSE_REVIEW_MODE } from '../data/adsenseQualityGate.js';

export const INCLUDE_GATE_OPEN_LINKS_NOW = false;

/**
 * Filter [href, anchor, phase, tagline?] tuples to the visible set and
 * shape them as { href, anchor, phase, tagline } objects.
 */
export function visibleCrossLinks(entries) {
  const showAll = !ADSENSE_REVIEW_MODE || INCLUDE_GATE_OPEN_LINKS_NOW;
  return (entries || [])
    .filter((entry) => showAll || entry[2] === 'now')
    .map(([href, anchor, phase, tagline]) => ({ href, anchor, phase, tagline: tagline || '' }));
}
