// src/lib/seoConfig.js
/**
 * Centralized SEO Configuration
 * Single source of truth for all SEO-related constants and utilities
 */

// ============================================================================
// SITE CONFIGURATION
// ============================================================================

import { AUTHOR_ENTITY } from './authorEntity.js';

export const YOE = Math.max(5, new Date().getFullYear() - 2021);

export const SITE_CONFIG = {
  name: 'DataEngineer Hub',
  url: 'https://dataengineerhub.blog',
  description: 'Guides, tools, concepts and practice across Snowflake, dbt, Airflow, Spark, Kafka, AWS and the modern data stack — explained the way they behave on a real pipeline, not in vendor documentation.',
  author: {
    name: 'Sainath Reddy',
    role: 'Data Engineer at Anblicks',
    experience: `${YOE}+ years`,
    url: 'https://dataengineerhub.blog/about',
    sameAs: [
      'https://www.linkedin.com/in/sainathreddypogaku/'
    ]
  },
  social: {
    linkedin: 'https://www.linkedin.com/in/sainathreddypogaku/'
  },
  logo: {
    url: 'https://dataengineerhub.blog/logo.png',
    width: 250,
    height: 250,
  },
  ogImage: {
    url: 'https://dataengineerhub.blog/og-image.jpg',
    width: 1200,
    height: 630,
  },
};

// ============================================================================
// SEO DEFAULTS
// ============================================================================

export const SEO_DEFAULTS = {
  titleTemplate: '%s',
  titleSeparator: '|',
  maxTitleLength: 60,
  maxDescriptionLength: 155,
  defaultTitle: 'DataEngineer Hub: Guides, Tools, Concepts & Practice for Data Engineers',
  defaultDescription: 'Guides, tools, concepts and practice across Snowflake, dbt, Airflow, Spark, Kafka, AWS and the modern data stack — explained the way they behave on a real pipeline, not in vendor documentation.',
  defaultKeywords: [
    'data engineering',
    'data engineering tutorials',
    'snowflake',
    'cortex',
    'ai',
    'certification',
    'snowpro',
    'data quality',
    'dbt',
    'aws data engineering',
    'azure data engineering',
    'databricks',
    'sql',
    'python',
    'airflow',
    'etl elt pipelines',
  ],
  locale: 'en_US',
  type: 'website',
};

// ============================================================================
// STRUCTURED DATA TEMPLATES
// ============================================================================

/**
 * Generate Organization schema
 */
export function getOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_CONFIG.url}/#organization`,
    name: SITE_CONFIG.name,
    url: SITE_CONFIG.url,
    logo: {
      '@type': 'ImageObject',
      url: SITE_CONFIG.logo.url,
      width: SITE_CONFIG.logo.width,
      height: SITE_CONFIG.logo.height,
    },
    sameAs: [
      SITE_CONFIG.social.linkedin,
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      email: 'sainath@dataengineerhub.blog',
      contactType: 'customer support',
      url: `${SITE_CONFIG.url}/contact`,
    },
  };
}

/**
 * Generate Person schema for author page (E-E-A-T signal)
 */
export function getPersonSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${SITE_CONFIG.url}/#author`,
    name: SITE_CONFIG.author.name,
    url: SITE_CONFIG.author.url,
    image: `${SITE_CONFIG.url}/logo.png`,
    jobTitle: SITE_CONFIG.author.role,
    worksFor: {
      '@type': 'Organization',
      name: 'Anblicks',
    },
    // Dated credentials from the author-entity single source; earned
    // dates only, no validity/expiry claim.
    hasCredential: AUTHOR_ENTITY.certifications.map((c) => ({
      '@type': 'EducationalOccupationalCredential',
      name: c.name,
      credentialCategory: 'Professional Certification',
      recognizedBy: { '@type': 'Organization', name: c.issuer },
      description: `Earned ${c.earned}`,
    })),
    alumniOf: AUTHOR_ENTITY.timeline.slice(1).map((t) => ({
      '@type': 'Organization', name: t.company.replace(/ \(client:.*\)$/, ''),
    })),
    sameAs: SITE_CONFIG.author.sameAs,
    hasOccupation: {
      '@type': 'Occupation',
      name: 'Data Engineer',
      occupationLocation: { '@type': 'Country', name: 'India' },
      skills: 'Snowflake, dbt, Apache Airflow, SQL, SodaCL data quality, medallion modelling, ETL/ELT pipelines',
    },
    knowsAbout: [
      'Data Engineering',
      'Snowflake',
      'Snowflake Cortex',
      'dbt',
      'Apache Airflow',
      'SQL',
      'Data Quality',
      'Medallion Architecture',
      'ETL/ELT Pipelines',
      'Data Warehousing',
    ],
    description: `Data Engineer at Anblicks with ${YOE}+ years on Snowflake, dbt and Airflow in production. SnowPro Core and SnowPro Generative AI certified. Founder of DataEngineer Hub and Data Stack Weekly.`,
  };
}

/**
 * Generate WebSite schema with search action
 */
export function getWebSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_CONFIG.url}/#website`,
    url: SITE_CONFIG.url,
    name: SITE_CONFIG.name,
    description: SITE_CONFIG.description,
    publisher: {
      '@id': `${SITE_CONFIG.url}/#organization`,
    },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_CONFIG.url}/articles?search={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

/**
 * Pick the most appropriate Article subtype for the given category.
 * `TechArticle` for engineering tutorials, `NewsArticle` for news, otherwise `Article`.
 */
function pickArticleType(category) {
  if (!category) return 'Article';
  const c = String(category).toLowerCase();
  if (c === 'news' || c.includes('news') || c.includes('trends')) return 'NewsArticle';
  // Most categories on this blog are technical tutorials.
  const techCats = ['snowflake', 'databricks', 'aws', 'azure', 'gcp', 'salesforce',
    'python', 'sql', 'dbt', 'airflow', 'data engineering', 'developer-productivity',
    'developer productivity', 'lakehouse', 'kafka', 'spark'];
  if (techCats.some((t) => c.includes(t))) return 'TechArticle';
  return 'Article';
}

/**
 * Generate Article schema
 */
export function getArticleSchema({
  title,
  description,
  url,
  image,
  datePublished,
  dateModified,
  category,
  tags = [],
  author = SITE_CONFIG.author.name,
  wordCount,
}) {
  // Build `about` list (entity grounding helps AI citation eligibility).
  const tagNames = Array.isArray(tags)
    ? tags.map((t) => (typeof t === 'string' ? t : t && t.name)).filter(Boolean)
    : [];
  const aboutList = [];
  if (category) aboutList.push({ '@type': 'Thing', name: category });
  for (const tag of tagNames) {
    if (!aboutList.some((a) => a.name.toLowerCase() === tag.toLowerCase())) {
      aboutList.push({ '@type': 'Thing', name: tag });
    }
  }

  return {
    '@context': 'https://schema.org',
    '@type': pickArticleType(category),
    headline: title,
    description: description,
    image: {
      '@type': 'ImageObject',
      url: image || SITE_CONFIG.ogImage.url,
      width: SITE_CONFIG.ogImage.width,
      height: SITE_CONFIG.ogImage.height,
    },
    author: {
      '@type': 'Person',
      name: author,
      url: SITE_CONFIG.author.url,
      sameAs: SITE_CONFIG.author.sameAs,
    },
    publisher: {
      '@type': 'Organization',
      name: SITE_CONFIG.name,
      logo: {
        '@type': 'ImageObject',
        url: SITE_CONFIG.logo.url,
        width: SITE_CONFIG.logo.width,
        height: SITE_CONFIG.logo.height,
      },
    },
    datePublished: datePublished,
    dateModified: (dateModified && datePublished && dateModified < datePublished)
      ? datePublished
      : (dateModified || datePublished),
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url,
    },
    ...(category && { articleSection: category }),
    ...(tags.length > 0 && {
      keywords: Array.isArray(tags)
        ? tags.map(t => (typeof t === 'string' ? t : t.name)).filter(Boolean).join(', ')
        : tags,
    }),
    ...(aboutList.length > 0 && { about: aboutList }),
    ...(wordCount && Number(wordCount) > 0 && { wordCount: Number(wordCount) }),
    speakable: {
      '@type': 'SpeakableSpecification',
      // Only include selectors that actually exist in the rendered DOM.
      // `.article-summary` and `.tldr` were dead targets — Google Assistant
      // would find nothing to speak on those.
      cssSelector: ['.key-takeaways', 'h1', '.article-content > p:first-of-type'],
    },
  };
}

/**
 * Generate BreadcrumbList schema
 * Per Google's spec, the LAST item (current page) should NOT have an `item` URL.
 */
export function getBreadcrumbSchema(breadcrumbs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((crumb, index) => {
      const isLast = index === breadcrumbs.length - 1;
      return {
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.name,
        ...(isLast ? {} : { item: ensureAbsoluteUrl(crumb.url) }),
      };
    }),
  };
}

/**
 * Generate FAQ schema
 */
export function getFAQSchema(faqs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(faq => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

/**
 * Generate HowTo schema
 */
export function getHowToSchema({ name, description, steps, image }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: name,
    description: description,
    image: image,
    step: steps.map((step, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      name: step.name,
      text: step.text,
      ...(step.image && { image: step.image }),
    })),
  };
}

/**
 * Generate VideoObject schema for embedded videos
 */
export function getVideoSchema(videos) {
  if (!videos || videos.length === 0) return null;
  if (videos.length === 1) {
    return videos[0];
  }
  return videos;
}

/**
 * Extract YouTube/Vimeo videos from HTML content
 *
 * `articlePublishedTime` should be passed as the article's datePublished. We
 * use it as the VideoObject `uploadDate`. Falling back to "today" caused the
 * uploadDate to fluctuate on every render and Google to suppress video rich
 * results — so we OMIT uploadDate when no real date is available.
 */
export function extractVideosFromContent(html, articleTitle, articleDescription, articleThumbnail, articlePublishedTime) {
  if (!html) return [];
  const videos = [];
  const seen = new Set();

  // Stable date — only emit when we have a real article publish date.
  const stableDate = articlePublishedTime
    ? String(articlePublishedTime).split('T')[0]
    : null;

  // Match YouTube iframes
  const ytRegex = /src=["'](?:https?:)?\/\/(?:www\.)?youtube\.com\/embed\/([a-zA-Z0-9_-]{11})[^"']*["']/gi;
  let match;
  while ((match = ytRegex.exec(html)) !== null) {
    const videoId = match[1];
    if (seen.has(videoId)) continue;
    seen.add(videoId);
    videos.push({
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      name: articleTitle,
      description: articleDescription,
      thumbnailUrl: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
      ...(stableDate && { uploadDate: stableDate }),
      embedUrl: `https://www.youtube.com/embed/${videoId}`,
      contentUrl: `https://www.youtube.com/watch?v=${videoId}`,
    });
  }

  // Match Vimeo iframes
  const vimeoRegex = /src=["'](?:https?:)?\/\/player\.vimeo\.com\/video\/(\d+)[^"']*["']/gi;
  while ((match = vimeoRegex.exec(html)) !== null) {
    const videoId = match[1];
    if (seen.has(`vimeo-${videoId}`)) continue;
    seen.add(`vimeo-${videoId}`);
    videos.push({
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      name: articleTitle,
      description: articleDescription,
      thumbnailUrl: articleThumbnail,
      ...(stableDate && { uploadDate: stableDate }),
      embedUrl: `https://player.vimeo.com/video/${videoId}`,
    });
  }

  return videos;
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Generate canonical URL
 */
export function getCanonicalUrl(path = '') {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_CONFIG.url}${cleanPath}`;
}

/**
 * Format page title. Titles render exactly as the page provides them.
 *
 * Never cut them here: Google shortens long titles for display on its own,
 * while a hard cut changed the real <title> after React mounted (58 article
 * titles ended mid-phrase, e.g. "...Row Access Policies: A") and no longer
 * matched the static HTML.
 */
export function formatTitle(title) {
  const clean = String(title || '').replace(/\s+/g, ' ').trim();
  return clean || SEO_DEFAULTS.defaultTitle;
}

/**
 * Truncate description to optimal length
 */
export function formatDescription(description) {
  if (!description) return SEO_DEFAULTS.defaultDescription;
  const clean = String(description).replace(/\s+/g, ' ').trim();
  const limit = SEO_DEFAULTS.maxDescriptionLength;
  if (clean.length <= limit) return clean;
  // Truncate at a word boundary, ellipsis inside the limit.
  const slice = clean.substring(0, limit - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > limit * 0.5 ? slice.substring(0, lastSpace) : slice;
  return cut.replace(/[\s,;:.\-–—]+$/, '') + '…';
}

/**
 * Generate keywords from tags and category
 */
export function generateKeywords(tags = [], category = null) {
  const baseKeywords = [...SEO_DEFAULTS.defaultKeywords];

  if (category) {
    baseKeywords.push(category.toLowerCase());
  }

  const tagNames = Array.isArray(tags)
    ? tags.map(tag => (typeof tag === 'string' ? tag : tag.name)).filter(Boolean)
    : [];

  return [...new Set([...baseKeywords, ...tagNames])].join(', ');
}

/**
 * Validate and format date to ISO 8601
 */
export function formatDate(date) {
  if (!date) return null;

  try {
    const d = new Date(date);
    return isNaN(d.getTime()) ? null : d.toISOString();
  } catch {
    return null;
  }
}

/**
 * Generate breadcrumbs from path
 */
export function generateBreadcrumbs(pathname, title = null) {
  const breadcrumbs = [
    { name: 'Home', url: SITE_CONFIG.url },
  ];

  const parts = pathname.split('/').filter(Boolean);

  parts.forEach((part, index) => {
    const path = '/' + parts.slice(0, index + 1).join('/');

    // Determine name based on path segment
    let name = part.charAt(0).toUpperCase() + part.slice(1);

    if (part === 'articles') {
      name = 'Articles';
    } else if (part === 'category') {
      name = 'Categories';
    } else if (part === 'tag') {
      name = 'Tags';
    } else if (index === parts.length - 1 && title) {
      // Last segment - use provided title if available
      name = title;
    }

    breadcrumbs.push({
      name: name.replace(/-/g, ' '),
      url: getCanonicalUrl(path),
    });
  });

  return breadcrumbs;
}

/**
 * Validate URL is absolute
 */
export function ensureAbsoluteUrl(url) {
  if (!url) return SITE_CONFIG.url;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return getCanonicalUrl(url);
}

/**
 * Get image URL (ensure absolute)
 */
export function getImageUrl(image) {
  // og:image must be a raster scrapers render, on the main domain.
  if (!image || /\.svg(\?|$)/i.test(image) || image.includes('app.dataengineerhub.blog')) {
    return SITE_CONFIG.ogImage.url;
  }
  return ensureAbsoluteUrl(image);
}

// ============================================================================
// EXPORTS
// ============================================================================

export default {
  SITE_CONFIG,
  SEO_DEFAULTS,
  getOrganizationSchema,
  getWebSiteSchema,
  getArticleSchema,
  getBreadcrumbSchema,
  getFAQSchema,
  getHowToSchema,
  getCanonicalUrl,
  formatTitle,
  formatDescription,
  generateKeywords,
  formatDate,
  generateBreadcrumbs,
  ensureAbsoluteUrl,
  getImageUrl,
};
