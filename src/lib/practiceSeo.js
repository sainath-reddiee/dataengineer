// src/lib/practiceSeo.js
// SEO helpers specific to the practice quiz platform.
// Keeps schema building + breadcrumbs for /practice/* in one place.

import { SITE_CONFIG, getCanonicalUrl } from '@/lib/seoConfig';
import { questionBreadcrumbTrail, questionSchema } from '@/lib/practice/questionPageData';

/**
 * Build breadcrumbs for the practice hub page.
 */
export function hubBreadcrumbs() {
  return [
    { name: 'Home', url: SITE_CONFIG.url },
    { name: 'Practice Tests', url: getCanonicalUrl('/practice') },
  ];
}

/**
 * Build breadcrumbs for a specific quiz.
 */
export function quizBreadcrumbs(quizMeta) {
  return [
    ...hubBreadcrumbs(),
    { name: quizMeta.shortTitle, url: getCanonicalUrl(`/practice/${quizMeta.slug}`) },
  ];
}

/**
 * Breadcrumbs for a topic page.
 */
export function topicBreadcrumbs(quizMeta, topic) {
  return [
    ...quizBreadcrumbs(quizMeta),
    { name: topic.name, url: getCanonicalUrl(`/practice/${quizMeta.slug}/topics/${topic.slug}`) },
  ];
}

/**
 * Breadcrumbs for a single question deep link: Home › Practice Tests ›
 * Track › Topic › Question name (28 Dec 2026 indexing fix; was a generic
 * "Question" leaf with no topic level).
 */
export function questionBreadcrumbs(quizMeta, topic, question, questionName) {
  return questionBreadcrumbTrail(quizMeta, topic, question, questionName);
}

/**
 * Quiz schema.org JSON-LD for a practice quiz.
 * https://schema.org/Quiz
 */
export function getQuizSchema(quizMeta, questions = []) {
  // Accepts the questions array or just its count (manifest stats), so the
  // track landing can emit schema before the bank chunk downloads.
  const questionCount = Array.isArray(questions) ? questions.length : questions;
  return {
    '@context': 'https://schema.org',
    '@type': 'Quiz',
    name: quizMeta.title,
    description: quizMeta.description,
    about: {
      '@type': 'Thing',
      name: `${quizMeta.provider} ${quizMeta.shortTitle}`,
    },
    educationalLevel: quizMeta.difficulty,
    provider: {
      '@type': 'Organization',
      name: SITE_CONFIG.name,
      url: SITE_CONFIG.url,
    },
    url: getCanonicalUrl(`/practice/${quizMeta.slug}`),
    numberOfQuestions: questionCount, // our bank size, not the exam spec
    // Cert: exam pace for our bank. Skill drill: our suggested time as-is.
    timeRequired: `PT${quizMeta.kind === 'skill-drill'
      ? quizMeta.durationMinutes
      : Math.round((quizMeta.durationMinutes * questionCount) / quizMeta.totalOfficialQuestions)}M`,
    inLanguage: 'en-US',
    learningResourceType: 'Practice Test',
    typicalAgeRange: '18-',
    isAccessibleForFree: true,
  };
}

/**
 * LearningResource schema for the practice hub.
 */
export function getHubSchema(quizzes) {
  return {
    '@context': 'https://schema.org',
    '@type': 'LearningResource',
    name: 'Free Data Engineering Certification Practice Tests',
    description:
      'Interactive practice for data engineering certifications (SnowPro, Databricks, AWS, Fabric, Google Cloud, dbt) and skill drills (SQL, Python, Airflow, PySpark, Kafka, dimensional modeling), with explanations and official-doc links.',
    url: getCanonicalUrl('/practice'),
    provider: {
      '@type': 'Organization',
      name: SITE_CONFIG.name,
      url: SITE_CONFIG.url,
    },
    isAccessibleForFree: true,
    learningResourceType: 'Practice Test',
    hasPart: quizzes.map((q) => ({
      '@type': 'Quiz',
      name: q.title,
      url: getCanonicalUrl(`/practice/${q.slug}`),
    })),
  };
}

/**
 * LearningResource schema for a deep-linked single question page.
 * Replaces the old Question+FAQPage markup (28 Dec 2026): Google only
 * consumes Question from QAPage pages, QAPage requires user-submitted
 * answers, and the explanation it described was not visible pre-click.
 * LearningResource matches the visible page; entity clarity, not a
 * rich-result claim. Identical object is emitted by the SSG shell.
 */
export function getQuestionLearningResourceSchema(quizMeta, topic, question, title, description) {
  return questionSchema(quizMeta, topic, question, title, description);
}

/**
 * FAQPage schema for the practice hub only (its FAQs are visible on the
 * page). Question/topic pages must not use it (28 Dec 2026 indexing fix).
 */
export function getFaqSchema(faqs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}
