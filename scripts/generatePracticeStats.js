#!/usr/bin/env node
/**
 * Generates src/data/practice/trackStats.json — the tiny per-track summary
 * the practice manifest ships synchronously (counts, topic names/counts,
 * AI-pending count, question ids for bookmark filtering) so no page has to
 * download a track's questions.json just to render its landing/header.
 *
 * Deterministic (registry order, no timestamps). Run via
 * `npm run practice:stats` (wired into prebuild). The bank itself stays in
 * src/data/practice/<slug>/questions.json and is lazy-loaded per track by
 * src/data/practice/loadTrack.js. scripts/verifyPracticeBankSplit.js fails
 * the build if this file drifts from the bank.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PRACTICE_DIR = path.join(__dirname, '..', 'src', 'data', 'practice');
const OUTPUT = path.join(PRACTICE_DIR, 'trackStats.json');

// Registry order is the hub display order — keep in sync with
// src/data/practice/manifest.js (verifyPracticeBankSplit asserts it).
export const TRACK_ORDER = [
  'snowpro-core',
  'snowpro-genai',
  'databricks-de',
  'aws-de-associate',
  'fabric-de',
  'gcp-pde',
  'dbt-analytics-engineer',
  'airflow-fundamentals',
  'pyspark-de',
  'kafka-fundamentals',
  'python-de',
  'sql-de',
  'dimensional-modeling',
  'behavioural-situational',
  'system-design-decisions',
];

export function buildTrackStats() {
  const stats = {};
  for (const slug of TRACK_ORDER) {
    const topics = JSON.parse(fs.readFileSync(path.join(PRACTICE_DIR, slug, 'topics.json'), 'utf8'));
    const questions = JSON.parse(fs.readFileSync(path.join(PRACTICE_DIR, slug, 'questions.json'), 'utf8'));
    stats[slug] = {
      questionCount: questions.length,
      aiPendingCount: questions.filter((q) => q.source?.startsWith('ai-') && !q.reviewedAt).length,
      topics: topics.map((t) => ({
        slug: t.slug,
        name: t.name,
        questionCount: questions.filter((q) => q.topicSlug === t.slug).length,
      })),
      questionIds: questions.map((q) => q.id),
      // First topic-mapped interview unit, for the track-page next-step
      // ladder (rendered from the manifest before the bank downloads).
      firstInterviewUnit: topics.flatMap((t) => t.interviewUnits || [])[0] || null,
    };
  }
  return stats;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const stats = buildTrackStats();
  fs.writeFileSync(OUTPUT, `${JSON.stringify(stats)}\n`);
  const total = Object.values(stats).reduce((n, s) => n + s.questionCount, 0);
  console.log(`practice stats: ${TRACK_ORDER.length} tracks, ${total} questions -> ${path.relative(process.cwd(), OUTPUT)}`);
}
