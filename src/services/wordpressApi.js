// src/services/wordpressApi.js - FIXED READ TIME CALCULATION + GUEST AUTHOR SUPPORT + CORS PROXY SUPPORT
import { isListableArticle } from '../data/listingHoldouts.js';
import { HERO_OVERRIDES } from '../data/heroOverrides.js';
import { isBlogOwner, OWNER_AVATAR_URL } from '../lib/contributorIdentity.js';
import { tagSlugsForCanonical } from '../data/tagMerges.js';
import { cleanGuestAuthorUrl } from '../utils/guestLinkPolicy.js';

const WORDPRESS_API_URL = import.meta.env.DEV ? '' : 'https://app.dataengineerhub.blog';
const WP_API_BASE = `${WORDPRESS_API_URL}/wp-json/wp/v2`;
const NL2_API_BASE = `${WORDPRESS_API_URL}/wp-json/dehub-nl2/v1`;

// How long a successful newsletter subscription is considered a "known session hit"
// before allowing a network retry (protects against double-click / SPA navigation).
const SESSION_DEDUP_MS = 5 * 60_000; // 5 minutes

class WordPressAPI {
  constructor() {
    this.baseURL = WP_API_BASE;
    this.cache = new Map();
    this.cacheTimeout = 60 * 1000; // 60 seconds cache
    this.cacheMaxEntries = 200; // LRU cap to bound long-running admin sessions
    this.requestQueue = new Map();
    this.prefetchedData = new Map();
    // In-session record of successfully submitted newsletter emails.
    // Keyed by normalised email; value is the timestamp of the last success.
    // This prevents duplicate network POSTs when the user navigates between
    // pages within the same tab session.
    this._sessionNewsletterSuccesses = new Map();
  }

  clearCache(pattern = null) {
    if (pattern) {
      for (const [key] of this.cache.entries()) {
        if (key.includes(pattern)) {
          this.cache.delete(key);
        }
      }
    } else {
      this.cache.clear();
    }
    console.log('🧹 Cache cleared:', pattern || 'all');
  }

  // Runtime static JSON (Hostinger exit Phase 1): content reads serve
  // same-origin build-generated files; WordPress is only a fallback if
  // the static set itself is unreachable. Newsletter/sponsor operational
  // endpoints below are untouched.
  async loadRuntime(file) {
    if (!this._runtimeCache) this._runtimeCache = new Map();
    if (!this._runtimeCache.has(file)) {
      this._runtimeCache.set(file, (async () => {
        const res = await fetch(`/data/runtime/${file}`);
        if (!res.ok) throw new Error(`runtime data ${file} ${res.status}`);
        return res.json();
      })());
    }
    return this._runtimeCache.get(file);
  }

  async getSeedOnlyPosts() {
    try {
      const index = await this.loadRuntime('posts-index.json');
      return Array.isArray(index) ? index : [];
    } catch { return []; }
  }

  decodeHtmlEntities(text) {
    if (!text || typeof text !== 'string') return '';

    let decoded = text;
    let prev;
    // Loop to resolve any level of nested/double encoding (e.g. &amp;#8217; -> &#8217; -> ’)
    do {
      prev = decoded;
      decoded = decoded
        .replace(/&amp;/g, '&')
        .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(dec))
        .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
        .replace(/&nbsp;/g, ' ')
        .replace(/\u00A0/g, ' ')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&#039;/g, "'")
        .replace(/&middot;/g, '·')
        .replace(/&bull;/g, '•')
        .replace(/&ndash;/g, '–')
        .replace(/&mdash;/g, '—')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>');
    } while (decoded !== prev);

    return decoded;
  }

  async makeRequest(endpoint, options = {}) {
    const method = String(options.method || 'GET').toUpperCase();
    const cacheKey = `${endpoint}_${JSON.stringify(options)}`;
    const useCache = method === 'GET';

    const cached = useCache ? this.cache.get(cacheKey) : null;
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      console.log('📦 Cache hit:', endpoint);
      return cached;
    }

    if (this.requestQueue.has(cacheKey)) {
      console.log('⏳ Request already in progress, waiting...');
      return this.requestQueue.get(cacheKey);
    }

    const requestPromise = (async () => {
      try {
        console.log('📡 API Request:', `${this.baseURL}${endpoint}`);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        // Content-Type: application/json on a bodyless GET makes the
        // request non-simple, forcing a CORS preflight (OPTIONS) before
        // every read — and from a non-allowlisted local/preview origin
        // that preflight is what the browser blocks on. Only send it
        // when there is a body to describe or the method is non-GET.
        // Accept is CORS-safelisted, so it never triggers a preflight.
        // Bodies that type themselves (FormData/URLSearchParams/Blob)
        // must keep the browser-set Content-Type (multipart boundary,
        // form encoding), so never override those with JSON either.
        const headers = {
          'Accept': 'application/json',
          ...options.headers,
        };
        const hasBody = options.body !== undefined && options.body !== null && options.body !== '';
        const selfTypedBody = hasBody && (
          (typeof FormData !== 'undefined' && options.body instanceof FormData) ||
          (typeof URLSearchParams !== 'undefined' && options.body instanceof URLSearchParams) ||
          (typeof Blob !== 'undefined' && options.body instanceof Blob)
        );
        const callerSetContentType = Object.keys(headers)
          .some((key) => key.toLowerCase() === 'content-type');
        if (!callerSetContentType && !selfTypedBody &&
            (hasBody || (method !== 'GET' && method !== 'HEAD'))) {
          headers['Content-Type'] = 'application/json';
        }

        const restOptions = { ...options };
        delete restOptions.headers;
        delete restOptions.baseURL;
        const response = await fetch(`${options.baseURL || this.baseURL}${endpoint}`, {
          mode: 'cors',
          ...restOptions,
          method,
          headers,
          signal: controller.signal,
        });

        // Timeout stays armed until the body is parsed below: a stalled
        // body on mobile previously hung forever (headers arrived, clear).
        if (!response.ok) {
          clearTimeout(timeoutId);
          const errorText = await response.text().catch(() => 'Unknown error');
          console.error('❌ API Error Response:', response.status, errorText);

          let parsed = null;
          try { parsed = JSON.parse(errorText); } catch { /* non-JSON */ }
          const err = new Error(
            response.status === 404 ? 'Content not found'
            : response.status >= 500 ? 'Server error - please try again later'
            : `Request failed (${response.status})`
          );
          err.status = response.status;
          err.code = parsed?.code || null;
          err.serverMessage = parsed?.message || null;
          throw err;
        }

        let data;
        try {
          data = await response.json();
          clearTimeout(timeoutId);
        } catch (jsonError) {
          clearTimeout(timeoutId);
          console.error('❌ Failed to parse JSON response:', jsonError);
          throw new Error('Invalid response format from server');
        }

        if (data === null || data === undefined) {
          console.error('❌ Received null/undefined data from API');
          throw new Error('No data received from server');
        }

        const totalPosts = parseInt(response.headers.get('X-WP-Total') || '0');
        const totalPages = parseInt(response.headers.get('X-WP-TotalPages') || '1');

        const result = {
          data,
          totalPosts,
          totalPages,
          timestamp: Date.now()
        };

        if (useCache) {
          this.cache.set(cacheKey, result);
          // Simple LRU eviction: drop oldest entries when over the cap.
          // Map preserves insertion order, so the first key is the oldest.
          while (this.cache.size > this.cacheMaxEntries) {
            const oldestKey = this.cache.keys().next().value;
            if (oldestKey === undefined) break;
            this.cache.delete(oldestKey);
          }
        }
        return result;

      } catch (error) {
        console.error('❌ API Request failed:', endpoint, error);

        if (error.name === 'AbortError') {
          throw new Error('Request timed out - please check your connection');
        }

        if (error.message.includes('fetch')) {
          throw new Error('Network error - please check your internet connection');
        }

        throw error;
      } finally {
        this.requestQueue.delete(cacheKey);
      }
    })();

    this.requestQueue.set(cacheKey, requestPromise);
    return requestPromise;
  }

  async getPostBySlug(slug) {
    try {
      if (!slug || typeof slug !== 'string' || slug.trim() === '') {
        throw new Error('Invalid post slug provided');
      }

      const cleanSlug = slug.trim();
      const storageKey = `deh_cached_post_${cleanSlug}`;

      // Check persistent browser storage (instant 0ms response)
      if (typeof window !== 'undefined') {
        try {
          const stored = sessionStorage.getItem(storageKey) || localStorage.getItem(storageKey);
          if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed?.post && Date.now() - parsed.timestamp < 30 * 60 * 1000) {
              console.log('⚡ Loaded post instantly from browser cache:', cleanSlug);
              return parsed.post;
            }
          }
        } catch {
          // ignore storage parse errors
        }
      }

      console.log('🔍 Fetching post by slug:', cleanSlug);
      let rawPost;
      try {
        rawPost = await this.loadRuntime(`posts/${encodeURIComponent(cleanSlug)}.json`);
      } catch (staticErr) {
        // Unknown/excluded slug: static 404 is authoritative, no WP call.
        // Only an unreachable static set falls back to WordPress.
        const index = await this.loadRuntime('posts-index.json').catch(() => null);
        if (Array.isArray(index)) throw new Error(`Post with slug "${cleanSlug}" not found`);
        const result = await this.makeRequest(
          `/posts?slug=${encodeURIComponent(cleanSlug)}&_embed=wp:featuredmedia,wp:term,author&status=publish`
        );
        if (!Array.isArray(result.data) || result.data.length === 0) {
          throw new Error(`Post with slug "${cleanSlug}" not found`);
        }
        rawPost = result.data[0];
      }
      const post = this.transformPost(rawPost);
      console.log('✅ Post loaded successfully with', post.readTime);

      // Save to browser cache for instant repeat loads
      if (typeof window !== 'undefined') {
        try {
          const payload = JSON.stringify({ post, timestamp: Date.now() });
          sessionStorage.setItem(storageKey, payload);
          localStorage.setItem(storageKey, payload);
        } catch {
          // ignore quota errors
        }
      }

      return post;
    } catch (error) {
      // Seed-only articles (e.g. Weekly) exist locally: WP outage/CORS/
      // timeout must serve the seed copy, not an error screen.
      try {
        const seedPost = (await this.getSeedOnlyPosts()).find((p) => p.slug === String(slug).trim());
        if (seedPost) return this.transformPost(seedPost);
      } catch { /* fall through to original error */ }
      console.error('❌ Error in getPostBySlug:', error);
      throw error;
    }
  }

  // 🔥 FIXED: Proper read time calculation
  calculateReadTime(content) {
    try {
      if (!content) {
        console.warn('⚠️ No content provided for read time calculation');
        return '1 min read';
      }

      // Remove all HTML tags to get pure text
      let textContent = content
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '') // Remove scripts
        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')   // Remove styles
        .replace(/<[^>]+>/g, ' ')                                          // Remove all HTML tags
        .replace(/&nbsp;/g, ' ')                                           // Replace &nbsp;
        .replace(/&[a-z]+;/gi, ' ')                                        // Replace HTML entities
        .replace(/\s+/g, ' ')                                              // Normalize whitespace
        .trim();

      if (textContent.length === 0) {
        console.warn('⚠️ Content has no readable text after HTML removal');
        return '1 min read';
      }

      // Count actual words (split by whitespace and filter empty strings)
      const words = textContent.split(/\s+/).filter(word => word.length > 0);
      const wordCount = words.length;

      // Average reading speed: 200 words per minute
      const readingSpeed = 200;
      const minutes = Math.max(1, Math.ceil(wordCount / readingSpeed));

      console.log(`📚 Read time calculated: ${wordCount} words = ${minutes} min read`);

      return `${minutes} min read`;
    } catch (error) {
      console.error('❌ Error calculating read time:', error);
      return '1 min read';
    }
  }

  transformPost(wpPost) {
    try {
      if (!wpPost || typeof wpPost !== 'object') {
        throw new Error('Invalid post data provided');
      }

      // Fast path for image extraction
      let imageUrl = ''; // no stock-photo default: no featured image = no image

      if (HERO_OVERRIDES[wpPost.slug]) {
        imageUrl = HERO_OVERRIDES[wpPost.slug];
      } else if (wpPost.featured_image_url) {
        imageUrl = wpPost.featured_image_url;
      } else {
        const featuredMedia = wpPost._embedded?.['wp:featuredmedia']?.[0];
        if (featuredMedia?.source_url) {
          imageUrl = featuredMedia.media_details?.sizes?.large?.source_url ||
            featuredMedia.media_details?.sizes?.medium_large?.source_url ||
            featuredMedia.source_url;
        }
      }

      // Fast category extraction
      let primaryCategory = 'Uncategorized';
      const categories = wpPost._embedded?.['wp:term']?.[0];
      if (Array.isArray(categories) && categories.length > 0) {
        const nonUncategorized = categories.find(cat => cat.name !== 'Uncategorized');
        primaryCategory = nonUncategorized?.name || categories[0]?.name || 'Uncategorized';
      }

      // Fast tag extraction
      let tags = [];
      if (wpPost.post_tags && Array.isArray(wpPost.post_tags)) {
        tags = wpPost.post_tags;
      } else if (wpPost._embedded?.['wp:term']?.[1]) {
        tags = wpPost._embedded['wp:term'][1].map(tag => ({
          id: tag.id,
          name: tag.name,
          slug: tag.slug,
          link: tag.link
        }));
      }

      // Keep author as a plain string for backward compatibility with list
      // components (PostCard, PostListItem, RecentPosts, etc.) that render
      // {post.author} directly. Rich data lives in authorData, consumed only
      // by ArticlePage's AuthorBioCard.
      // Support Non-WP Guest Authors (from guest_author_details post meta filter)
      const guestDetails = wpPost.guest_author_details;
      const authorEmbed = wpPost._embedded?.author?.[0] || {};
      
      const authorName = guestDetails?.name || authorEmbed.name || 'DataEngineer Hub';
      const author = authorName; // string — DO NOT change to object
      
      const authorData = guestDetails ? {
        name: guestDetails.name,
        bio: guestDetails.description || guestDetails.bio || '',
        avatarUrl: guestDetails.meta?.author_avatar_url
          || guestDetails.avatar_urls?.['96']
          || guestDetails.avatar_url
          || '',
        website: cleanGuestAuthorUrl(guestDetails.url || guestDetails.website || ''),
        slug: guestDetails.slug || '',
        linkedin: guestDetails.meta?.linkedin_url || guestDetails.linkedin || '',
        twitter: guestDetails.meta?.twitter_url || guestDetails.twitter || '',
        github: guestDetails.meta?.github_url || guestDetails.github || '',
        role: guestDetails.meta?.job_title || guestDetails.job_title || 'Guest Author',
        isGuest: true,
        id: guestDetails.id,
      } : {
        name: authorName,
        bio: authorEmbed.description || '',
        avatarUrl: authorEmbed.meta?.author_avatar_url
          || authorEmbed.acf?.author_avatar_url
          || authorEmbed.avatar_urls?.['96']
          || authorEmbed.avatar_urls?.['48']
          || (isBlogOwner({ name: authorName, id: authorEmbed.id, slug: authorEmbed.slug }) ? OWNER_AVATAR_URL : ''),
        website: cleanGuestAuthorUrl(authorEmbed.url || ''),
        slug: authorEmbed.slug || '',
        linkedin: authorEmbed.meta?.linkedin_url || authorEmbed.acf?.linkedin_url || '',
        twitter: authorEmbed.meta?.twitter_url || authorEmbed.acf?.twitter_url
          || authorEmbed.meta?.['wpseo_profile_twitter'] || '',
        github: authorEmbed.meta?.github_url || authorEmbed.acf?.github_url || '',
        role: authorEmbed.meta?.job_title || authorEmbed.acf?.job_title || '',
        id: authorEmbed.id,
      };
      const featured = wpPost.meta?.featured === '1' || wpPost.meta?.featured === 1;
      const trending = wpPost.meta?.trending === '1' || wpPost.meta?.trending === 1;

      let excerpt = '';
      if (wpPost.excerpt?.rendered) {
        excerpt = this.cleanExcerpt(wpPost.excerpt.rendered);
      }

      // Pull Yoast SEO meta description (preferred over excerpt for CTR scoring)
      const metaDescription = wpPost.yoast_head_json?.description || '';

      // 🔥 CRITICAL FIX: Handle missing content field gracefully
      let content = '';
      if (wpPost.content?.rendered) {
        content = wpPost.content.rendered;
      } else if (wpPost.content) {
        content = typeof wpPost.content === 'string' ? wpPost.content : '';
      } else {
        // Content field is completely missing - use excerpt as fallback
        // This is normal for related posts endpoint which returns a subset of fields
        console.debug('ℹ️ Content field missing from API response, using excerpt as fallback');
        content = wpPost.excerpt?.rendered || wpPost.excerpt || '<p>Content not available. Please contact support.</p>';
      }

      const readTime = this.calculateReadTime(content);

      const transformedPost = {
        id: wpPost.id,
        slug: wpPost.slug || '',
        title: this.decodeHtmlEntities(wpPost.title?.rendered || wpPost.title || 'Untitled'),
        excerpt: excerpt,
        metaDescription: metaDescription,
        content: content,
        category: primaryCategory,
        tags: tags,
        readTime: readTime,
        date: wpPost.date || new Date().toISOString(),
        modified: wpPost.modified || wpPost.date || new Date().toISOString(),
        image: imageUrl,
        featured: featured,
        trending: trending,
        author: author,       // string — safe to render in any component
        authorData: authorData, // object — used only by ArticlePage AuthorBioCard
      };

      console.log('✅ Transformed post:', {
        title: transformedPost.title.substring(0, 50),
        readTime: transformedPost.readTime,
        contentLength: content.length,
        hasContent: !!content
      });

      return transformedPost;

    } catch (error) {
      console.error('❌ Error transforming post:', error);

      return {
        id: wpPost?.id || Math.random(),
        slug: wpPost?.slug || '',
        title: wpPost?.title?.rendered || 'Error Loading Post',
        excerpt: 'There was an error loading this post content.',
        content: '<p>There was an error loading this post content.</p>',
        category: 'Uncategorized',
        tags: [],
        readTime: '1 min read',
        date: new Date().toISOString(),
        image: '',
        featured: false,
        trending: false,
        author: 'DataEngineer Hub',
        authorData: { name: 'DataEngineer Hub', bio: '', avatarUrl: '', website: '', linkedin: '', twitter: '', role: '' },
      };
    }
  }

  cleanExcerpt(excerpt) {
    try {
      const decoded = this.decodeHtmlEntities(excerpt);
      return decoded
        .replace(/<[^>]*>/g, '')
        .replace(/\[&hellip;\]/g, '...')
        .trim();
    } catch (error) {
      return '';
    }
  }

  async getPosts(options = {}) {
    const {
      page = 1, per_page = 10, categoryId = null, tag = null,
      search = null, featured = null, trending = null,
      orderby = 'date', order = 'desc', includeHeldOut = false,
    } = options;
    const index = await this.loadRuntime('posts-index.json');
    let rows = Array.isArray(index) ? [...index] : [];
    if (!includeHeldOut) rows = this.listablePosts(rows);
    if (categoryId) rows = rows.filter((r) => (r.categories || []).map(Number).includes(Number(categoryId)));
    if (tag) {
      const ids = String(tag).split(',').map(Number).filter(Boolean);
      rows = rows.filter((r) => (r.tags || []).some((t) => ids.includes(Number(t))));
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter((r) => `${r.title?.rendered || ''} ${r.excerpt?.rendered || ''} ${r.slug}`.toLowerCase().includes(q));
    }
    if (featured) rows = rows.filter((r) => r.meta?.featured === '1' || r.meta?.featured === 1);
    if (trending) rows = rows.filter((r) => r.meta?.trending === '1' || r.meta?.trending === 1);
    const key = orderby === 'modified' ? 'modified' : orderby === 'title' ? null : 'date';
    rows.sort((a, b) => {
      const cmp = key ? String(a[key] || '').localeCompare(String(b[key] || ''))
        : String(a.title?.rendered || '').localeCompare(String(b.title?.rendered || ''));
      return order === 'asc' ? cmp : -cmp;
    });
    const perPage = Math.min(100, Math.max(1, per_page));
    const totalPosts = rows.length;
    const totalPages = Math.max(1, Math.ceil(totalPosts / perPage));
    const start = (Math.max(1, page) - 1) * perPage;
    return { posts: this.transformPosts(rows.slice(start, start + perPage)), totalPages, totalPosts };
  }

  // Runs on raw WordPress posts: transformPost swaps missing content for the
  // excerpt, which would make every related post look thin.
  listablePosts(wpPosts) {
    if (!Array.isArray(wpPosts)) return wpPosts;
    return wpPosts.filter((post) => isListableArticle(post?.slug, post?.content?.rendered));
  }

  transformPosts(wpPosts) {
    if (!Array.isArray(wpPosts)) {
      console.error('❌ transformPosts received non-array:', wpPosts);
      return [];
    }

    return wpPosts
      .map(post => {
        try {
          return this.transformPost(post);
        } catch (error) {
          console.error('❌ Error transforming individual post:', error);
          return null;
        }
      })
      .filter(post => post !== null);
  }

  async getCategories() {
    const data = await this.loadRuntime('categories.json');
    return (data.archives || []).map((c) => ({
      id: c.id || 0, name: c.name || 'Unnamed Category', slug: c.slug || '',
      count: c.count || 0, description: c.description || '',
    }));
  }

  async getTags() {
    const data = await this.loadRuntime('tags.json');
    return (data.archives || []).map((t) => ({
      id: t.id || 0, name: t.name || 'Unnamed Tag', slug: t.slug || '',
      count: t.count || 0, description: t.description || '',
    }));
  }

  // Tag merges (24 Dec 2026): a canonical tag query must return the union
  // of canonical + merged-away WP term ids (WP `tags` is an OR list), and a
  // merged-away slug resolves to its canonical union.
  async getTagIdsBySlug(tagSlug) {
    const slugs = tagSlugsForCanonical(tagSlug);
    const data = await this.loadRuntime('tags.json');
    const ids = (data.all || [])
      .filter((t) => slugs.includes(String(t.slug).toLowerCase()))
      .map((t) => t.id);
    if (!ids.length) throw new Error(`Tag "${tagSlug}" not found`);
    return ids.join(',');
  }

  async getTagIdBySlug(tagSlug) {
    try {
      if (!tagSlug || typeof tagSlug !== 'string') {
        throw new Error('Invalid tag slug provided');
      }

      console.log('🔍 Looking for tag slug:', tagSlug);

      const tagData = await this.loadRuntime('tags.json');
      const tags = tagData.all || [];
      const tag = tags.find(t =>
        t.slug.toLowerCase() === tagSlug.toLowerCase() ||
        t.name.toLowerCase() === tagSlug.toLowerCase()
      );

      if (tag) {
        console.log('✅ Tag found:', tag.name, 'ID:', tag.id);
        return tag.id;
      } else {
        console.error('❌ Tag not found:', tagSlug);
        throw new Error(`Tag "${tagSlug}" not found`);
      }
    } catch (error) {
      console.error('❌ Error getting tag ID:', error);
      throw error;
    }
  }

  async getCategoryIdBySlug(categorySlug) {
    try {
      if (!categorySlug || typeof categorySlug !== 'string') {
        throw new Error('Invalid category slug provided');
      }

      console.log('🔍 Looking for category slug:', categorySlug);

      const catData = await this.loadRuntime('categories.json');
      const categories = catData.all || [];
      const category = categories.find(cat =>
        cat.slug.toLowerCase() === categorySlug.toLowerCase() ||
        cat.name.toLowerCase() === categorySlug.toLowerCase()
      );

      if (category) {
        console.log('✅ Category found:', category.name, 'ID:', category.id);
        return category.id;
      } else {
        console.error('❌ Category not found:', categorySlug);
        throw new Error(`Category "${categorySlug}" not found`);
      }
    } catch (error) {
      console.error('❌ Error getting category ID:', error);
      throw error;
    }
  }

  async getPublishedPostCount() {
    const manifest = await this.loadRuntime('manifest.json');
    return Number(manifest?.counts?.posts) || 0;
  }

  async getPostsByCategory(categoryId, options = {}) {
    return this.getPosts({ ...options, categoryId });
  }

  async getPostsByTag(tagId, options = {}) {
    return this.getPosts({ ...options, tag: tagId });
  }

  async healthCheck() {
    try {
      const manifest = await this.loadRuntime('manifest.json');
      return Number(manifest?.counts?.posts) > 0;
    } catch { return false; }
  }

  async subscribeNewsletter(email, opts = {}) {
    const trimmed = String(email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      throw new Error('Enter a valid email address');
    }
    const normEmail = trimmed.toLowerCase();
    const lastSuccess = this._sessionNewsletterSuccesses.get(normEmail);
    if (lastSuccess && Date.now() - lastSuccess < SESSION_DEDUP_MS) {
      return { success: true, already: true };
    }
    // Store of record is the native dehub-newsletter plugin
    // (dehub-nl2/v1/subscribe). No ESP call from the browser.
    try {
      const result = await this.makeRequest('/subscribe', {
        baseURL: NL2_API_BASE,
        method: 'POST',
        body: JSON.stringify({
          email: trimmed,
          source: opts.source || 'site',
          company_url: opts.company_url || '',
        }),
      });
      const payload = result?.data || {};
      if (payload.success === true) {
        this._sessionNewsletterSuccesses.set(normEmail, Date.now());
        return { success: true, already: Boolean(payload.already), pending: Boolean(payload.pending) };
      }
      throw new Error('Sign-ups are paused right now. Please try again in a little while.');
    } catch (error) {
      if (error?.status === 429 || error?.code === 'dehub_nl2_rate') {
        throw new Error('Too many sign-ups right now. Try again later.');
      }
      if (error?.status === 503 || error?.code === 'dehub_nl2_paused') {
        throw new Error('Sign-ups are paused right now. Please try again in a little while.');
      }
      if (error?.status === 400) {
        throw new Error('Enter a valid email address');
      }
      const message = String(error?.message || '');
      if (message === 'Content not found' || message.includes('404')) {
        throw new Error('Signup is temporarily unavailable. Use the RSS feed until it is back.');
      }
      if (message.startsWith('Sign-ups are paused')) throw error;
      throw new Error(this.publicNewsletterError(message));
    }
  }

  publicNewsletterError(message) {
    const text = String(message || '').trim();
    if (!text || /brevo|buttondown|api-key|wp-config/i.test(text)) {
      return 'Could not reach signup just now. Please try again in a moment.';
    }
    if (text.startsWith('Request failed') || text.includes('Server error')) {
      return 'Could not reach signup just now. Please try again in a moment.';
    }
    return text;
  }

  async getNewsletterSubscribers(token) {
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    const result = await this.makeRequest(`/newsletter/subscribers${qs}`);
    return result?.data || null;
  }

  // Contact form now handled directly by Web3Forms in ContactPage.jsx
  // submitContactForm() stub removed — was a no-op

  // Helper method for SEO analysis - fetch all posts with full content
  async getAllPosts(page = 1, perPage = 100) {
    try {
      console.log(`📚 Fetching all posts (page ${page}, ${perPage} per page)...`);

      const result = await this.getPosts({
        page,
        per_page: perPage,
        orderby: 'date',
        order: 'desc',
        includeHeldOut: true
      });

      console.log(`✅ Fetched ${result.posts.length} posts`);
      return result;
    } catch (error) {
      console.error('❌ Error fetching all posts:', error);
      throw error;
    }
  }

  async getRelatedPosts(postId) {
    if (!postId) return [];
    try {
      const index = await this.loadRuntime('posts-index.json');
      const self = index.find((r) => String(r.id) === String(postId));
      if (!self) return [];
      const bySlug = new Map(index.map((r) => [r.slug, r]));
      const rows = (self.related || []).map((slug) => bySlug.get(slug)).filter(Boolean);
      return this.transformPosts(this.listablePosts(rows));
    } catch { return []; }
  }

  async getRelatedByCriteria({ categorySlug = null, tagSlugs = [], excludeId = null, limit = 6 } = {}) {
    const index = await this.loadRuntime('posts-index.json');
    const wantedTags = new Set(tagSlugs.map((t) => String(t).toLowerCase()));
    const scored = index
      .filter((r) => String(r.id) !== String(excludeId))
      .map((r) => {
        const cats = r._embedded?.['wp:term']?.[0] || [];
        const tgs = r._embedded?.['wp:term']?.[1] || [];
        const score = tgs.filter((t) => wantedTags.has(String(t.slug).toLowerCase())).length * 2
          + (categorySlug && cats.some((c) => c.slug === categorySlug) ? 1 : 0);
        return { r, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || String(b.r.date).localeCompare(String(a.r.date)) || a.r.slug.localeCompare(b.r.slug));
    const rows = (scored.length ? scored.map((x) => x.r) : index.filter((r) => String(r.id) !== String(excludeId)))
      .slice(0, limit);
    return this.transformPosts(this.listablePosts(rows));
  }

  // ─── Contributors (read-only) ──────────────────────────────────────────────
  // Writes to WordPress users/posts must never run from the public bundle: any
  // credential shipped to the browser is readable by every visitor.

  /**
   * List all WordPress users with contributor / author / editor roles.
   * Requires Application Password.
   */
  async getUsers() {
    return this.loadRuntime('contributors.json');
  }

  async getUserById(id) {
    const users = await this.loadRuntime('contributors.json');
    const hit = users.find((u) => String(u.id) === String(id) || u.slug === id);
    if (!hit) throw new Error(`User ${id} not found (404)`);
    return hit;
  }

  async getPostsByAuthor(authorId, page = 1, perPage = 12) {
    const index = await this.loadRuntime('posts-index.json');
    const rows = index.filter((r) => String(r.author) === String(authorId));
    const start = (Math.max(1, page) - 1) * perPage;
    return {
      posts: this.transformPosts(this.listablePosts(rows.slice(start, start + perPage))),
      totalPages: Math.max(1, Math.ceil(rows.length / perPage)),
      totalPosts: rows.length,
    };
  }

}

export const wordpressApi = new WordPressAPI();
export default wordpressApi;
