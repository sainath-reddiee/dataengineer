// src/components/SEO/MetaTags.jsx - ENHANCED WITH CTR OPTIMIZATION
import { Helmet } from 'react-helmet-async';
import { SITE_CONFIG, formatTitle, formatDescription, generateKeywords, ensureAbsoluteUrl, getImageUrl, formatDate, getArticleSchema, getBreadcrumbSchema } from '@/lib/seoConfig';
import { optimizeMetaDescription } from '@/lib/metaDescriptionOptimizer';
import { isAdSenseNoindexPath } from '@/data/adsenseQualityGate';

const MetaTags = ({
  title,
  description,
  keywords,
  image,
  url,
  type = 'website',
  author = SITE_CONFIG.author.name,
  publishedTime,
  modifiedTime,
  category,
  tags = [],
  noindex = false,
  breadcrumbs = null,
  faqSchema = null,
  howToSchema = null,
  videoSchema = null,
  collectionPageSchema = null,
  readTime, // NEW: for meta description optimization
  optimizeDescription = true, // NEW: enable/disable optimization
}) => {
  // Format title
  const fullTitle = formatTitle(title);

  // Optimize description for better CTR
  let fullDescription;
  if (optimizeDescription && type === 'article' && title) {
    // Use smart optimizer for articles
    fullDescription = optimizeMetaDescription({
      title,
      excerpt: description,
      category,
      tags,
      readTime: readTime || 5,
    });
  } else {
    // Use standard formatting for other pages
    fullDescription = formatDescription(description);
  }

  // Generate canonical URL (always use SITE_CONFIG.url to avoid staging/preview domain leaks)
  // Strip trailing slash so canonical stays consistent with SSG shells regardless of
  // how the host serves the URL (Hostinger appends "/" for directory index pages).
  const runtimePath = typeof window !== 'undefined'
    ? (window.location.pathname !== '/' ? window.location.pathname.replace(/\/+$/, '') : '/')
    : '';
  // Cloudflare Pages serves directory pages at the trailing-slash URL and 308s
  // the bare form, so the canonical names the slash form (same as the SSG shell).
  const withTrailingSlash = (href) => {
    try {
      const u = new URL(href, SITE_CONFIG.url);
      if (!/\.[a-z0-9]+$/i.test(u.pathname) && !u.pathname.endsWith('/')) u.pathname += '/';
      return u.toString();
    } catch {
      return href;
    }
  };
  const currentUrl = withTrailingSlash(url
    ? ensureAbsoluteUrl(url)
    : `${SITE_CONFIG.url}${runtimePath}`);

  let pathForGate = runtimePath;
  if (url) {
    try {
      pathForGate = new URL(currentUrl, SITE_CONFIG.url).pathname;
    } catch {
      pathForGate = url;
    }
  }
  const hideFromIndex = noindex || isAdSenseNoindexPath(pathForGate);

  // Get image URL
  const fullImage = getImageUrl(image);

  // Format dates
  const formattedPublishedTime = formatDate(publishedTime);
  let formattedModifiedTime = formatDate(modifiedTime || publishedTime);
  // Ensure dateModified is never before datePublished (Google flags this)
  if (formattedModifiedTime && formattedPublishedTime && formattedModifiedTime < formattedPublishedTime) {
    formattedModifiedTime = formattedPublishedTime;
  }

  // Generate keywords
  const finalKeywords = keywords || generateKeywords(tags, category);

  // Generate structured data
  // No structured data on noindex pages (AdSense gate): schema for pages
  // we ask Google not to index is noise and a scaled-content tell.
  const articleSchema = !hideFromIndex && type === 'article' && formattedPublishedTime
    ? getArticleSchema({
      title: title || fullTitle,
      description: fullDescription,
      url: currentUrl,
      image: fullImage,
      datePublished: formattedPublishedTime,
      dateModified: formattedModifiedTime,
      category,
      tags,
      author,
    })
    : null;

  // WebSite schema is already emitted statically in index.html for all pages.
  // Skip Helmet-injected duplicate to avoid structured data duplication.
  const websiteSchema = null;

  const breadcrumbSchema = !hideFromIndex && breadcrumbs && breadcrumbs.length > 0
    ? getBreadcrumbSchema(breadcrumbs)
    : null;

  return (
    <Helmet>
      <html lang="en" />
      <title>{fullTitle}</title>
      <meta name="description" content={fullDescription} />
      {finalKeywords && <meta name="keywords" content={finalKeywords} />}
      <meta name="author" content={author} />
      <link rel="canonical" href={currentUrl} />

      {/* Robots directives */}
      {hideFromIndex ? (
        <meta name="robots" content="noindex, follow" />
      ) : (
        <>
          <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
          <meta name="googlebot" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />
          <meta name="bingbot" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />
        </>
      )}

      {/* Open Graph */}
      <meta property="og:type" content={type} />
      <meta property="og:url" content={currentUrl} />
      <meta property="og:title" content={title || SITE_CONFIG.name} />
      <meta property="og:description" content={fullDescription} />
      <meta property="og:image" content={fullImage} />
      {/* Width/height only emitted for the default site og-image (which IS 1200x630).
          Custom WordPress hero images may be different aspect ratios; emitting wrong
          dimensions causes social platforms to crop or reject the image. */}
      {fullImage && fullImage.includes('/og-image.jpg') && (
        <>
          <meta property="og:image:width" content="1200" />
          <meta property="og:image:height" content="630" />
        </>
      )}
      <meta property="og:image:alt" content={title || SITE_CONFIG.name} />
      <meta property="og:site_name" content={SITE_CONFIG.name} />
      <meta property="og:locale" content="en_US" />

      {/* Twitter / X Card — without these tags, all shares render as plain links
          with no rich preview. summary_large_image renders a big-card preview. */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title || SITE_CONFIG.name} />
      <meta name="twitter:description" content={fullDescription} />
      <meta name="twitter:image" content={fullImage} />
      <meta name="twitter:image:alt" content={title || SITE_CONFIG.name} />

      {/* Article-specific meta tags */}
      {type === 'article' && formattedPublishedTime && (
        <>
          <meta property="article:author" content={SITE_CONFIG.author.url} />
          <meta property="article:published_time" content={formattedPublishedTime} />
          {formattedModifiedTime && (
            <>
              <meta property="article:modified_time" content={formattedModifiedTime} />
              <meta property="og:updated_time" content={formattedModifiedTime} />
            </>
          )}
          {category && <meta property="article:section" content={category} />}
          {Array.isArray(tags) && tags.map((tag, i) => {
            const tagName = typeof tag === 'string' ? tag : tag.name;
            return tagName ? <meta property="article:tag" content={tagName} key={`article-tag-${i}`} /> : null;
          })}
        </>
      )}

      {/* Mobile optimization */}
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0" />
      {/* theme-color owned by shell bootstrap + applyTheme (light #EFEAE1 / dark #161411); a hardcoded MetaTags value fought both. */}
      <meta name="mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />

      {/* Structured Data - Article */}
      {articleSchema && (
        <script type="application/ld+json">
          {JSON.stringify(articleSchema)}
        </script>
      )}

      {/* Structured Data - Breadcrumbs */}
      {breadcrumbSchema && (
        <script type="application/ld+json">
          {JSON.stringify(breadcrumbSchema)}
        </script>
      )}

      {/* Structured Data - Website */}
      {websiteSchema && (
        <script type="application/ld+json">
          {JSON.stringify(websiteSchema)}
        </script>
      )}

      {/* Structured Data - FAQ (if provided) */}
      {!hideFromIndex && faqSchema && (
        <script type="application/ld+json">
          {JSON.stringify(faqSchema)}
        </script>
      )}

      {/* Structured Data - HowTo (if provided) */}
      {!hideFromIndex && howToSchema && (
        <script type="application/ld+json">
          {JSON.stringify(howToSchema)}
        </script>
      )}

      {/* Structured Data - VideoObject (if embedded videos detected) */}
      {!hideFromIndex && videoSchema && (
        <script type="application/ld+json">
          {JSON.stringify(videoSchema)}
        </script>
      )}

      {/* Structured Data - CollectionPage (archive / listing pages) */}
      {!hideFromIndex && collectionPageSchema && (
        <script type="application/ld+json">
          {JSON.stringify(collectionPageSchema)}
        </script>
      )}
    </Helmet>
  );
};

export default MetaTags;
