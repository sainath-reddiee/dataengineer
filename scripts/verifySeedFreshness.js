#!/usr/bin/env node
// scripts/verifySeedFreshness.js — warn-first seed staleness alarm (Agent D P2).
// Warns (CI ::warning:: annotation + loud console line) when the committed
// WP seed has not been refreshed in SEED_WARN_AGE_DAYS. Deliberately exits 0
// even when stale/missing: a hard fail would block deploys during exactly
// the WP outage the seed fallback exists for. Revisit fail-at-21d only after
// a clean cycle proves the alarm does not false-fire on normal cadence.
import { getSeedFreshness, seedFreshnessLine, SEED_WARN_AGE_DAYS } from './lib/seedFreshness.js';

const info = getSeedFreshness();
console.log(seedFreshnessLine(info));

if (!info.exists || info.postCount === 0) {
  console.warn('::warning::SEED-STALE WP seed missing/empty — a WP outage would build with no articles. Refresh src/data/wp-seed/.');
} else if (info.ageDays == null) {
  console.warn('::warning::SEED-STALE WP seed has no readable fetchedAt stamps — cannot prove freshness.');
} else if (info.ageDays > SEED_WARN_AGE_DAYS) {
  console.warn(`::warning::SEED-STALE WP seed newest chunk is ${info.ageDays}d old (warn threshold ${SEED_WARN_AGE_DAYS}d, oldest chunk ${info.oldestAgeDays}d). Refresh src/data/wp-seed/ so a WP 403 streak does not silently ship stale content.`);
} else {
  console.log(`✅ WP seed fresh (newest chunk ${info.ageDays}d old, warn at >${SEED_WARN_AGE_DAYS}d)`);
}
if (info.unreadable.length) {
  console.warn(`::warning::SEED-STALE unreadable seed files: ${info.unreadable.join(', ')}`);
}
// Warn-first by design: never fail the build on seed age.
process.exit(0);
