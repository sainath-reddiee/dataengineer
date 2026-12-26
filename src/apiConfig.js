// In dev the base is '' so /wp-json requests stay same-origin and go
// through the Vite proxy (vite.config.js WP_JSON_PROXY) instead of
// calling app.dataengineerhub.blog cross-origin from a local origin
// that functions.php does not allowlist. Production keeps the
// absolute WordPress host. The ?. keeps Node importers of this file
// (scripts/auditEditorialQuality.js, where import.meta.env is
// undefined) on the production URL instead of throwing.
export const WORDPRESS_API_URL = import.meta.env?.DEV ? '' : 'https://app.dataengineerhub.blog';
export const FRONTEND_URL = "https://dataengineerhub.blog";

// API endpoints
export const API_ENDPOINTS = {
  POSTS: '/wp-json/wp/v2/posts',
  CATEGORIES: '/wp-json/wp/v2/categories',
  NEWSLETTER: '/wp-json/wp/v2/newsletter/subscribe'
};
