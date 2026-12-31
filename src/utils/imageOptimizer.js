// src/utils/imageOptimizer.js
// Optimize WordPress images by adding size parameters

/**
 * Optimize WordPress image URL by requesting specific size
 * Reduces payload from ~400KB to ~50KB per image
 */
export function optimizeWordPressImage(url, options = {}) {
  if (!url || typeof url !== 'string') return url;
  
  const {
    width = 800,
    quality = 80,
    format = 'webp'
  } = options;

  try {
    const urlObj = new URL(url);

    // Phase 2 media host: keys are immutable originals/variants in R2.
    // Never add Photon geometry, never mangle the filename.
    if (urlObj.hostname === 'media.dataengineerhub.blog') return url;

    // Legacy Photon / app-host uploads (pre-rewrite only): strip every
    // geometry param so a stale fit/resize/crop/h can never leak through.
    if (urlObj.hostname.includes('wp.com') || url.includes('wp-content/uploads')) {
      for (const k of ['fit', 'resize', 'crop', 'h', 'ssl']) {
        urlObj.searchParams.delete(k);
      }
      if (urlObj.hostname.includes('wp.com')) {
        urlObj.searchParams.set('w', width);
        urlObj.searchParams.set('quality', quality);
        if (format === 'webp') urlObj.searchParams.set('format', 'webp');
      }
      return urlObj.toString();
    }
    
    return url;
  } catch (error) {
    console.warn('Image optimization failed:', error);
    return url;
  }
}

/**
 * Generate srcset for responsive images
 */
export function generateSrcSet(url, sizes = [400, 800, 1200, 1600]) {
  return sizes
    .map(size => {
      const optimized = optimizeWordPressImage(url, { width: size });
      return `${optimized} ${size}w`;
    })
    .join(', ');
}

/**
 * Get image dimensions from WordPress URL
 */
export function extractImageDimensions(url) {
  const match = url.match(/-(\d+)x(\d+)\./);
  if (match) {
    return {
      width: parseInt(match[1], 10),
      height: parseInt(match[2], 10)
    };
  }
  return null;
}

/**
 * Preload critical images
 */
export function preloadImage(url, options = {}) {
  const { as = 'image', fetchpriority = 'high' } = options;
  
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = as;
  link.href = optimizeWordPressImage(url, { width: 800 });
  link.fetchPriority = fetchpriority;
  
  document.head.appendChild(link);
}

/**
 * Lazy load images with Intersection Observer
 */
export class LazyImageLoader {
  constructor(options = {}) {
    this.options = {
      rootMargin: '50px',
      threshold: 0.01,
      ...options
    };
    
    this.observer = new IntersectionObserver(
      this.handleIntersection.bind(this),
      this.options
    );
  }
  
  observe(element) {
    if (!element) return;
    this.observer.observe(element);
  }
  
  handleIntersection(entries) {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const img = entry.target;
        const src = img.dataset.src;
        
        if (src) {
          img.src = optimizeWordPressImage(src);
          img.removeAttribute('data-src');
          this.observer.unobserve(img);
        }
      }
    });
  }
  
  disconnect() {
    this.observer.disconnect();
  }
}