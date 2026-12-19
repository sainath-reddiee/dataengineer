/**
 * Internal Linking Engine for PSEO
 * Graph-based automatic internal linking for Glossary and Comparison pages.
 * Implements Hub-and-Spoke model for optimal SEO link equity distribution.
 */

import { SITE_CONFIG } from '@/lib/seoConfig';
import {
    injectArticleLinks,
    buildLinkCandidates,
    hasLinkToArticle,
    MAX_INTERNAL_LINKS,
} from './injectArticleLinks.js';
import { buildLinkGraph } from './relatedLinks.js';

export { buildLinkCandidates, hasLinkToArticle, MAX_INTERNAL_LINKS };

// =============================================================================
// INTERNAL LINK INJECTION ENGINE
// =============================================================================

function escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}


function isAlreadyLinked(html, keyword) {
    const anchorRegex = new RegExp(`<a[^>]*>[^<]*${escapeRegex(keyword)}[^<]*</a>`, 'i');
    if (anchorRegex.test(html)) return true;
    const attrRegex = new RegExp(`<[^>]*${escapeRegex(keyword)}[^>]*>`, 'i');
    if (attrRegex.test(html)) return true;
    return false;
}

function maskCodeBlocks(html) {
    const blocks = [];
    const token = (i) => `\u0001PSEO_CODE_BLOCK_${i}\u0001`;
    const stripped = html
        .replace(/<pre[\s\S]*?<\/pre>/gi, (match) => {
            const i = blocks.length;
            blocks.push(match);
            return token(i);
        })
        .replace(/<code[\s\S]*?<\/code>/gi, (match) => {
            const i = blocks.length;
            blocks.push(match);
            return token(i);
        });

    const restore = (processed) =>
        // eslint-disable-next-line no-control-regex -- U+0001 is the private placeholder marker for protected code blocks
        processed.replace(/\u0001PSEO_CODE_BLOCK_(\d+)\u0001/g, (_, i) => blocks[Number(i)] || '');

    return { stripped, restore };
}

/**
 * Inject internal links from pSEO content to Manual Articles.
 * See injectArticleLinks.js for ranking / dedupe / heading / code rules.
 */
export function injectInternalLinks(htmlContent, excludeSlug = '', options = {}) {
    return injectArticleLinks(htmlContent, excludeSlug, {
        articles: options.articles || [],
        maxLinks: options.maxLinks,
    });
}

/**
 * Inject cross-links between glossary terms within content.
 * Links glossary terms mentioned in the content to their respective pages.
 * 
 * @param {string} htmlContent - The HTML content to process
 * @param {string} currentSlug - The current term's slug (to exclude self-linking)
 * @param {number} maxLinks - Maximum number of term links to inject
 * @returns {string} - HTML with glossary cross-links injected
 */
export function injectGlossaryCrossLinks(htmlContent, currentSlug = '', maxLinks = 5, { terms = null } = {}) {
    if (!htmlContent || typeof htmlContent !== 'string') {
        return htmlContent;
    }

    // Mask <pre>/<code> blocks so we never inject links inside code samples.
    const { stripped, restore } = maskCodeBlocks(htmlContent);
    let result = stripped;
    let linkCount = 0;

    const allTerms = terms || [];

    // Sort terms by length (descending) to match longer phrases first
    const sortedTerms = [...allTerms]
        .filter(t => t.slug !== currentSlug)
        .sort((a, b) => b.term.length - a.term.length);

    for (const term of sortedTerms) {
        if (linkCount >= maxLinks) break;

        // Skip if term is already linked
        if (isAlreadyLinked(result, term.term)) continue;

        const regex = new RegExp(
            `(?<!<[^>]*)\\b(${escapeRegex(term.term)})\\b(?![^<]*>)`,
            'i'
        );

        const match = result.match(regex);
        if (match) {
            const anchor = `<a href="/glossary/${term.slug}" class="glossary-link" title="${term.shortDefinition?.substring(0, 100) || term.term}">${match[1]}</a>`;
            result = result.replace(regex, anchor);
            linkCount++;
        }
    }

    return restore(result);
}

// =============================================================================
// RELATED PAGES ENGINE
// =============================================================================

/**
 * Get semantically related glossary terms based on category and keywords.
 * Uses Jaccard similarity on keywords for ranking.
 * 
 * @param {string} currentSlug - The slug of the current term
 * @param {number} limit - Maximum number of related terms to return
 * @returns {Array} - Array of related term objects { slug, term, category }
 */
export const getRelatedGlossaryTerms = (currentSlug, limit = 5, { terms = null } = {}) => {
    const allTerms = terms || [];
    if (!allTerms.length) return [];
    // Relevance-resolved (curated honoured but filler-discounted); fewer
    // links over same-category filler. Cross-cluster links come from
    // corpusLoader.getResolvedRelated — this keeps the single-cluster API.
    const graph = buildLinkGraph({ glossary: allTerms });
    const bySlug = new Map(allTerms.map((t) => [t.slug, t]));
    return (graph.linksById.get(`glossary:${currentSlug}`) || [])
        .filter((l) => l.cluster === 'glossary')
        .slice(0, limit)
        .map((l) => {
            const t = bySlug.get(l.slug);
            return { slug: t.slug, term: t.term, category: t.category, shortDefinition: t.shortDefinition };
        });
};

/**
 * Get related comparisons for a given comparison page.
 * Relevance-resolved; see getRelatedGlossaryTerms.
 */
export const getRelatedComparisons = (currentSlug, limit = 3, { comparisons: comps = null } = {}) => {
    const allComparisons = comps || [];
    if (!allComparisons.length) return [];
    const graph = buildLinkGraph({ comparisons: allComparisons });
    const bySlug = new Map(allComparisons.map((c) => [c.slug, c]));
    return (graph.linksById.get(`comparisons:${currentSlug}`) || [])
        .filter((l) => l.cluster === 'comparisons')
        .slice(0, limit)
        .map((l) => {
            const c = bySlug.get(l.slug);
            return { slug: c.slug, toolA: c.toolA, toolB: c.toolB, category: c.category };
        });
};

/**
 * Get glossary terms that mention a specific tool (for cross-linking).
 * 
 * @param {string} toolName - The tool name to search for
 * @param {number} limit - Maximum number of terms
 * @returns {Array} - Related glossary entries
 */
export const getGlossaryTermsForTool = (toolName, limit = 3, { terms = null } = {}) => {
    const normalizedTool = String(toolName || '').toLowerCase();
    const allTerms = terms || [];
    return allTerms
        .filter((t) =>
            t.term.toLowerCase() === normalizedTool ||
            (t.relatedTools || []).some((rt) => rt.toLowerCase() === normalizedTool)
        )
        .sort((a, b) => a.term.localeCompare(b.term))
        .slice(0, limit)
        .map((t) => ({ slug: t.slug, term: t.term, category: t.category }));
};

// =============================================================================
// BREADCRUMB GENERATOR
// =============================================================================

/**
 * Generate breadcrumb trail for PSEO pages.
 * Follows Hub-and-Spoke model: Home > Hub > Spoke
 * 
 * @param {string} pageType - 'glossary' | 'comparison' | 'glossary-hub' | 'comparison-hub'
 * @param {object} pageData - Page-specific data (term object or comparison object)
 * @returns {Array} - Breadcrumb items { name, url }
 */
export const generateBreadcrumbs = (pageType, pageData = null) => {
    const baseUrl = SITE_CONFIG.url;

    const breadcrumbs = [
        { name: 'Home', url: baseUrl }
    ];

    switch (pageType) {
        case 'glossary-hub':
            breadcrumbs.push({ name: 'Glossary', url: `${baseUrl}/glossary` });
            break;

        case 'glossary':
            breadcrumbs.push({ name: 'Glossary', url: `${baseUrl}/glossary` });
            if (pageData?.term) {
                breadcrumbs.push({
                    name: pageData.term,
                    url: `${baseUrl}/glossary/${pageData.slug}`
                });
            }
            break;

        case 'comparison-hub':
            breadcrumbs.push({ name: 'Comparisons', url: `${baseUrl}/compare` });
            break;

        case 'comparison':
            breadcrumbs.push({ name: 'Comparisons', url: `${baseUrl}/compare` });
            if (pageData?.toolA && pageData?.toolB) {
                breadcrumbs.push({
                    name: `${pageData.toolA} vs ${pageData.toolB}`,
                    url: `${baseUrl}/compare/${pageData.slug}`
                });
            }
            break;

        default:
            break;
    }

    return breadcrumbs;
};

// =============================================================================
// INTERNAL LINK SUGGESTIONS (for content enrichment)
// =============================================================================

/**
 * Find glossary terms that could be linked within a block of text.
 * Returns terms found in the text for auto-linking.
 * 
 * @param {string} text - The content to scan
 * @param {string} excludeSlug - Slug to exclude (current page)
 * @returns {Array} - Terms found { term, slug, positions }
 */
export const findLinkableTerms = (text, excludeSlug = '', { terms = null } = {}) => {
    if (!text) return [];

    const normalizedText = text.toLowerCase();
    const allTerms = terms || [];

    return allTerms
        .filter(t => t.slug !== excludeSlug)
        .filter(t => {
            const termLower = t.term.toLowerCase();
            return normalizedText.includes(termLower);
        })
        .map(t => ({
            term: t.term,
            slug: t.slug,
            url: `/glossary/${t.slug}`
        }));
};

// =============================================================================
// HUB PAGE HELPERS
// =============================================================================

/**
 * Get all glossary terms grouped by category for the hub page.
 * Pass the already-loaded corpus — do not import glossaryData here.
 *
 * @returns {Object} - { categoryId: { name, icon, terms: [] } }
 */
export const getGlossaryByCategory = ({ terms = [], categories = [] } = {}) => {
    const grouped = {};

    categories.forEach(cat => {
        grouped[cat.id] = {
            name: cat.name,
            icon: cat.icon,
            terms: []
        };
    });

    terms.forEach(term => {
        if (grouped[term.category]) {
            grouped[term.category].terms.push({
                slug: term.slug,
                term: term.term,
                shortDefinition: term.shortDefinition
            });
        }
    });

    Object.values(grouped).forEach(cat => {
        cat.terms.sort((a, b) => a.term.localeCompare(b.term));
    });

    return grouped;
};

/**
 * Get all comparisons grouped by category for the hub page.
 * Pass the already-loaded corpus — do not import comparisonData here.
 *
 * @returns {Object} - { category: [comparisons] }
 */
export const getComparisonsByCategory = ({ comparisons: comps = [] } = {}) => {
    const grouped = {};

    comps.forEach(comp => {
        if (!grouped[comp.category]) {
            grouped[comp.category] = [];
        }
        grouped[comp.category].push({
            slug: comp.slug,
            toolA: comp.toolA,
            toolB: comp.toolB,
            shortVerdict: comp.shortVerdict
        });
    });

    return grouped;
};
