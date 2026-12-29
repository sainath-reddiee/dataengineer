// src/data/practice/manifest.js
// Synchronous practice manifest: track metadata + generated per-track stats
// ONLY. This is all the hub, track landing, topic header and mock setup
// need to render. The question bank itself (1,995 questions, ~1.07 MB gzip
// across 15 tracks) is NOT imported here — it lazy-loads one track at a
// time via ./loadTrack.js. Do not add questions.json/topics.json imports
// to this file; scripts/verifyPracticeBankSplit.js guards that.
//
// Registry order below is the hub display order (not alphabetical).

import trackStats from './trackStats.json';

import snowproCoreMeta from './snowpro-core/metadata.json';
import snowproGenaiMeta from './snowpro-genai/metadata.json';
import databricksDeMeta from './databricks-de/metadata.json';
import awsDeAssociateMeta from './aws-de-associate/metadata.json';
import fabricDeMeta from './fabric-de/metadata.json';
import gcpPdeMeta from './gcp-pde/metadata.json';
import dbtAeMeta from './dbt-analytics-engineer/metadata.json';
import airflowMeta from './airflow-fundamentals/metadata.json';
import pysparkMeta from './pyspark-de/metadata.json';
import kafkaMeta from './kafka-fundamentals/metadata.json';
import pythonDeMeta from './python-de/metadata.json';
import sqlDeMeta from './sql-de/metadata.json';
import modelingMeta from './dimensional-modeling/metadata.json';
import behaviouralMeta from './behavioural-situational/metadata.json';
import systemDesignMeta from './system-design-decisions/metadata.json';

const META_BY_SLUG = {
  'snowpro-core': snowproCoreMeta,
  'snowpro-genai': snowproGenaiMeta,
  'databricks-de': databricksDeMeta,
  'aws-de-associate': awsDeAssociateMeta,
  'fabric-de': fabricDeMeta,
  'gcp-pde': gcpPdeMeta,
  'dbt-analytics-engineer': dbtAeMeta,
  'airflow-fundamentals': airflowMeta,
  'pyspark-de': pysparkMeta,
  'kafka-fundamentals': kafkaMeta,
  'python-de': pythonDeMeta,
  'sql-de': sqlDeMeta,
  'dimensional-modeling': modelingMeta,
  'behavioural-situational': behaviouralMeta,
  'system-design-decisions': systemDesignMeta,
};

export const QUIZ_SLUGS = Object.keys(META_BY_SLUG);

/** True when slug is a known practice track (sync, no bank download). */
export function isKnownQuiz(slug) {
  return Object.prototype.hasOwnProperty.call(META_BY_SLUG, slug);
}

/** Track metadata (title, provider, exam spec…) or null. */
export function getQuizMeta(slug) {
  return META_BY_SLUG[slug] || null;
}

/**
 * Generated per-track stats: { questionCount, aiPendingCount,
 * topics: [{slug, name, questionCount}], questionIds } or null.
 * Source: scripts/generatePracticeStats.js (prebuild).
 */
export function getTrackStats(slug) {
  return trackStats[slug] || null;
}

/** All track metadata for the hub page, in registry order. */
export function getAllQuizMeta() {
  return QUIZ_SLUGS.map((slug) => META_BY_SLUG[slug]);
}
