// src/lib/pseo/metadataFactory.js
/**
 * Metadata Factory for PSEO Pages
 * Generates SEO-optimized titles, descriptions, and keywords
 * following consistent patterns for programmatic pages
 */

import { SITE_CONFIG } from '@/lib/seoConfig';
import {
    truncateMetaDescription,
    glossaryTitle,
    comparisonTitle,
    glossaryHubTitle,
    comparisonHubTitle,
    canonicalFor,
} from './pageMeta.js';

/**
 * Generate metadata for a glossary term page
 * @param {Object} term - Term object from glossaryData.js
 * @returns {Object} SEO metadata object
 */
export const generateGlossaryMeta = (term) => {
    if (!term) {
        return {
            title: 'Data Engineering Glossary',
            description: 'Comprehensive glossary of data engineering terms, concepts, and technologies. Learn about data warehousing, ETL, data pipelines, and more.',
            keywords: 'data engineering glossary, data engineering terms, data warehouse definitions',
        };
    }

    // Generate title with power words for CTR
    const title = glossaryTitle(term);

    const description = truncateMetaDescription(term.shortDefinition);

    // Combine keywords
    const keywords = [
        ...term.keywords,
        `what is ${term.term.toLowerCase()}`,
        `${term.term.toLowerCase()} definition`,
        `${term.term.toLowerCase()} explained`,
        'data engineering',
    ].join(', ');

    return {
        title,
        description,
        keywords,
    };
};

/**
 * Generate metadata for the glossary hub page
 * @returns {Object} SEO metadata object
 */
export const generateGlossaryHubMeta = (count) => {
    return {
        title: count ? glossaryHubTitle(count) : 'Data Engineering Glossary',
        description: truncateMetaDescription(count ? `Comprehensive data engineering glossary with ${count} key terms explained. Learn about ETL, data warehousing, streaming, orchestration, cloud platforms, and more.` : 'Master data engineering terminology with our comprehensive glossary. Learn about Snowflake, dbt, ETL, data warehousing, Apache Spark, Kafka, and more.'),
        keywords: 'data engineering glossary, data engineering terms, data warehouse glossary, ETL glossary, data pipeline terms, snowflake glossary, dbt glossary',
    };
};

/**
 * Generate Open Graph data for glossary pages
 * @param {Object} term - Term object (optional, for individual pages)
 * @returns {Object} Open Graph metadata
 */
export const generateGlossaryOpenGraph = (term) => {
    if (!term) {
        return {
            type: 'website',
            title: 'Data Engineering Glossary',
            description: 'Comprehensive glossary of data engineering terms and concepts.',
            image: `${SITE_CONFIG.url}/og-glossary.png`,
        };
    }

    return {
        type: 'article',
        title: glossaryTitle(term),
        description: truncateMetaDescription(term.shortDefinition),
        image: `${SITE_CONFIG.url}/og-glossary-${term.slug}.png`,
    };
};

/**
 * Generate breadcrumb data for glossary pages
 * @param {Object} term - Term object (optional)
 * @returns {Array} Breadcrumb items
 */
export const generateGlossaryBreadcrumbs = (term) => {
    const breadcrumbs = [
        { name: 'Home', url: canonicalFor('/') },
        { name: 'Glossary', url: canonicalFor('/glossary') },
    ];

    if (term) {
        breadcrumbs.push({
            name: term.term,
            url: canonicalFor(`/glossary/${term.slug}`),
        });
    }

    return breadcrumbs;
};

/**
 * Generate canonical URL for glossary pages
 * @param {string} slug - Term slug (optional)
 * @returns {string} Canonical URL
 */
export const generateGlossaryCanonical = (slug) =>
    canonicalFor(slug ? `/glossary/${slug}` : '/glossary');

/**
 * Generate metadata for comparison pages
 * @param {Object} comparison - Comparison object from comparisonData.js
 * @returns {Object} SEO metadata object
 */
export const generateComparisonMeta = (comparison) => {
    if (!comparison) return null;

    const title = comparisonTitle(comparison);

    const description = truncateMetaDescription(comparison.shortVerdict);

    const keywords = [
        `${comparison.toolA} vs ${comparison.toolB}`,
        `${comparison.toolA} or ${comparison.toolB}`,
        `${comparison.toolA} vs ${comparison.toolB} comparison`,
        `${comparison.toolA} alternative`,
        `${comparison.toolB} alternative`,
        'data engineering tools'
    ].join(', ');

    return {
        title,
        description,
        keywords
    };
};

/**
 * Generate Canonical URL for comparison pages
 */
export const generateComparisonCanonical = (slug) =>
    canonicalFor(slug ? `/compare/${slug}` : '/compare');

/**
 * Generate metadata for comparison hub page
 */
export const generateComparisonHubMeta = (count) => {
    return {
        title: count ? comparisonHubTitle(count) : 'Data Engineering Tool Comparisons',
        description: truncateMetaDescription(count ? `Compare ${count} popular data engineering tools side by side. Detailed feature comparisons for data warehousing, streaming, orchestration, analytics, and more.` : 'In-depth comparisons of top data engineering tools. Decide between Airflow vs Prefect, Snowflake vs BigQuery, dbt vs Dataform, and more.'),
        keywords: 'data tool comparisons, data engineering tools comparison, snowflake vs bigquery, airflow vs prefect'
    };
};

export default {
    generateGlossaryMeta,
    generateGlossaryHubMeta,
    generateGlossaryOpenGraph,
    generateGlossaryBreadcrumbs,
    generateGlossaryCanonical,
    generateComparisonMeta,
    generateComparisonCanonical,
    generateComparisonHubMeta
};
