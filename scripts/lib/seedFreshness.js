// scripts/lib/seedFreshness.js — WP seed snapshot staleness (Agent D P2).
// The committed seed under src/data/wp-seed/ is the build fallback when the
// live WordPress fetch fails (403 streaks included). Without an alarm a
// long outage silently ships a snapshot that is weeks behind. This lib
// reports the seed's real fetchedAt stamps + post count so fallback paths
// can warn loudly and the verifier can warn-first (never hard-fail: during
// a genuine WP outage the seed is doing its job and blocking the deploy
// would be worse than shipping the snapshot).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const seedDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'data', 'wp-seed',
);

export const SEED_WARN_AGE_DAYS = 7;

export function getSeedFreshness(now = new Date()) {
  const info = {
    exists: fs.existsSync(seedDir),
    files: 0,
    postCount: 0,
    seedOnlyCount: 0,
    oldestFetchedAt: null,
    newestFetchedAt: null,
    ageDays: null, // age of the newest chunk = time since last seed refresh
    oldestAgeDays: null,
    unreadable: [],
  };
  if (!info.exists) return info;
  const stamps = [];
  for (const f of fs.readdirSync(seedDir).filter((x) => x.endsWith('.json')).sort()) {
    try {
      const part = JSON.parse(fs.readFileSync(path.join(seedDir, f), 'utf8'));
      info.files += 1;
      if (Array.isArray(part.posts)) {
        info.postCount += part.posts.length;
        info.seedOnlyCount += part.posts.filter((p) => p.seed_only).length;
      }
      const t = Date.parse(part.fetchedAt || '');
      if (Number.isFinite(t)) stamps.push(t);
    } catch {
      info.unreadable.push(f);
    }
  }
  if (stamps.length) {
    const oldest = Math.min(...stamps);
    const newest = Math.max(...stamps);
    info.oldestFetchedAt = new Date(oldest).toISOString();
    info.newestFetchedAt = new Date(newest).toISOString();
    info.ageDays = Math.floor((now.getTime() - newest) / 86400000);
    info.oldestAgeDays = Math.floor((now.getTime() - oldest) / 86400000);
  }
  return info;
}

export function seedFreshnessLine(info = getSeedFreshness()) {
  if (!info.exists) return 'WP seed MISSING (src/data/wp-seed/ not found)';
  return `WP seed: ${info.postCount} posts (${info.seedOnlyCount} seed-only) in ${info.files} files, `
    + `fetchedAt ${info.oldestFetchedAt || '?'}..${info.newestFetchedAt || '?'}, `
    + `newest chunk ${info.ageDays == null ? '?' : `${info.ageDays}d`} old`
    + (info.unreadable.length ? `, UNREADABLE: ${info.unreadable.join(', ')}` : '');
}

// Loud, greppable fallback warning. Returns the line (also printed).
export function warnSeedFallback(context, info = getSeedFreshness()) {
  const line = `::warning::SEED-FALLBACK [${context}] live WordPress data unavailable — `
    + `building from committed snapshot. ${seedFreshnessLine(info)}. `
    + 'Content published/edited in WP after the seed stamp will NOT appear in this build.';
  console.warn(line);
  return line;
}
