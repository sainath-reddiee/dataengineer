// src/data/practice/index.js
// Registry of all practice quizzes. Import this to get the full catalog.

import snowproCoreMeta from './snowpro-core/metadata.json';
import snowproCoreTopics from './snowpro-core/topics.json';
import snowproCoreQuestions from './snowpro-core/questions.json';

import snowproGenaiMeta from './snowpro-genai/metadata.json';
import snowproGenaiTopics from './snowpro-genai/topics.json';
import snowproGenaiQuestions from './snowpro-genai/questions.json';

import databricksDeMeta from './databricks-de/metadata.json';
import databricksDeTopics from './databricks-de/topics.json';
import databricksDeQuestions from './databricks-de/questions.json';

import awsDeAssociateMeta from './aws-de-associate/metadata.json';
import awsDeAssociateTopics from './aws-de-associate/topics.json';
import awsDeAssociateQuestions from './aws-de-associate/questions.json';

import fabricDeMeta from './fabric-de/metadata.json';
import fabricDeTopics from './fabric-de/topics.json';
import fabricDeQuestions from './fabric-de/questions.json';

import gcpPdeMeta from './gcp-pde/metadata.json';
import gcpPdeTopics from './gcp-pde/topics.json';
import gcpPdeQuestions from './gcp-pde/questions.json';

import dbtAeMeta from './dbt-analytics-engineer/metadata.json';
import dbtAeTopics from './dbt-analytics-engineer/topics.json';
import dbtAeQuestions from './dbt-analytics-engineer/questions.json';

import airflowMeta from './airflow-fundamentals/metadata.json';
import airflowTopics from './airflow-fundamentals/topics.json';
import airflowQuestions from './airflow-fundamentals/questions.json';

import pysparkMeta from './pyspark-de/metadata.json';
import pysparkTopics from './pyspark-de/topics.json';
import pysparkQuestions from './pyspark-de/questions.json';

import kafkaMeta from './kafka-fundamentals/metadata.json';
import kafkaTopics from './kafka-fundamentals/topics.json';
import kafkaQuestions from './kafka-fundamentals/questions.json';

import pythonDeMeta from './python-de/metadata.json';
import pythonDeTopics from './python-de/topics.json';
import pythonDeQuestions from './python-de/questions.json';

import sqlDeMeta from './sql-de/metadata.json';
import sqlDeTopics from './sql-de/topics.json';
import sqlDeQuestions from './sql-de/questions.json';

import modelingMeta from './dimensional-modeling/metadata.json';
import modelingTopics from './dimensional-modeling/topics.json';
import modelingQuestions from './dimensional-modeling/questions.json';

import behaviouralMeta from './behavioural-situational/metadata.json';
import behaviouralTopics from './behavioural-situational/topics.json';
import behaviouralQuestions from './behavioural-situational/questions.json';

import systemDesignMeta from './system-design-decisions/metadata.json';
import systemDesignTopics from './system-design-decisions/topics.json';
import systemDesignQuestions from './system-design-decisions/questions.json';

/**
 * Full quiz registry. Each entry has the shape:
 *   { meta: QuizMeta, topics: Topic[], questions: Question[] }
 */
export const QUIZZES = {
  'snowpro-core': {
    meta: snowproCoreMeta,
    topics: snowproCoreTopics,
    questions: snowproCoreQuestions,
  },
  'snowpro-genai': {
    meta: snowproGenaiMeta,
    topics: snowproGenaiTopics,
    questions: snowproGenaiQuestions,
  },
  'databricks-de': {
    meta: databricksDeMeta,
    topics: databricksDeTopics,
    questions: databricksDeQuestions,
  },
  'aws-de-associate': {
    meta: awsDeAssociateMeta,
    topics: awsDeAssociateTopics,
    questions: awsDeAssociateQuestions,
  },
  'fabric-de': {
    meta: fabricDeMeta,
    topics: fabricDeTopics,
    questions: fabricDeQuestions,
  },
  'gcp-pde': {
    meta: gcpPdeMeta,
    topics: gcpPdeTopics,
    questions: gcpPdeQuestions,
  },
  'dbt-analytics-engineer': {
    meta: dbtAeMeta,
    topics: dbtAeTopics,
    questions: dbtAeQuestions,
  },
  'airflow-fundamentals': {
    meta: airflowMeta,
    topics: airflowTopics,
    questions: airflowQuestions,
  },
  'pyspark-de': {
    meta: pysparkMeta,
    topics: pysparkTopics,
    questions: pysparkQuestions,
  },
  'kafka-fundamentals': {
    meta: kafkaMeta,
    topics: kafkaTopics,
    questions: kafkaQuestions,
  },
  'python-de': {
    meta: pythonDeMeta,
    topics: pythonDeTopics,
    questions: pythonDeQuestions,
  },
  'sql-de': {
    meta: sqlDeMeta,
    topics: sqlDeTopics,
    questions: sqlDeQuestions,
  },
  'dimensional-modeling': {
    meta: modelingMeta,
    topics: modelingTopics,
    questions: modelingQuestions,
  },
  'behavioural-situational': {
    meta: behaviouralMeta,
    topics: behaviouralTopics,
    questions: behaviouralQuestions,
  },
  'system-design-decisions': {
    meta: systemDesignMeta,
    topics: systemDesignTopics,
    questions: systemDesignQuestions,
  },
};

export const QUIZ_SLUGS = Object.keys(QUIZZES);

/** @param {string} slug */
export function getQuiz(slug) {
  return QUIZZES[slug] || null;
}

/** All quiz metadata for the hub page. */
export function getAllQuizMeta() {
  return QUIZ_SLUGS.map((slug) => QUIZZES[slug].meta);
}

/** Find a single question by quiz slug + question slug (for deep links). */
export function getQuestionBySlug(quizSlug, questionSlug) {
  const quiz = getQuiz(quizSlug);
  if (!quiz) return null;
  return quiz.questions.find((q) => q.slug === questionSlug) || null;
}

/** Find topic by slug within a quiz. */
export function getTopicBySlug(quizSlug, topicSlug) {
  const quiz = getQuiz(quizSlug);
  if (!quiz) return null;
  return quiz.topics.find((t) => t.slug === topicSlug) || null;
}

/** Questions filtered by topic. */
export function getQuestionsForTopic(quizSlug, topicSlug) {
  const quiz = getQuiz(quizSlug);
  if (!quiz) return [];
  return quiz.questions.filter((q) => q.topicSlug === topicSlug);
}
