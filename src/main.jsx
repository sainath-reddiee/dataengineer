// src/main.jsx - FIXED VERSION (No immediate loading spinner)
// Trigger deploy 2
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import App from '@/App';
import '@/index.css';
import '@/u2t3.css';
import '@/hub.css';
import '@/motion.css';
import '@/query-motion.css';
import '@/story-lite.css';
import '@/auto-story.css';
import '@/ambient.css';
import '@/magazine.css';
import '@/focus-reader.css';
import { initAmbient } from '@/motion/ambient';
import { initThirdPartyScripts } from '@/utils/scriptLoader';
import { isChunkLoadError, reloadForStaleChunk } from '@/utils/chunkReload';
import { parkSsgArticleFromRoot } from '@/utils/ssgArticle';
import { parkArticleBootstrapFromRoot } from '@/utils/articleBootstrap';

// Vite fires this when a lazy chunk fails to load, which after a deploy means
// this tab is running the previous build.
if (typeof window !== 'undefined') {
  window.__DEH_BOOTED__ = true;
  document.documentElement.classList.add('js');
  window.addEventListener('vite:preloadError', (event) => {
    if (reloadForStaleChunk()) event.preventDefault();
  });
  // Dynamic imports that fail outside React's render path (route preloads,
  // click handlers) never reach the ErrorBoundary — catch the rejection.
  // Only chunk-load errors reload; ordinary runtime/offline failures pass.
  window.addEventListener('unhandledrejection', (event) => {
    if (isChunkLoadError(event.reason) && reloadForStaleChunk()) {
      event.preventDefault();
    }
  });
}

// Note: Font preloading is handled in index.html with proper preload tags
// This avoids duplicate requests and improves FCP

// Performance monitoring
if (typeof window !== 'undefined' && 'performance' in window) {
  window.addEventListener('load', () => {
    const perfData = performance.getEntriesByType('navigation')[0];
    if (perfData) {
      console.log('🚀 Performance Metrics:', {
        'Load Time': `${Math.round(perfData.loadEventEnd - perfData.fetchStart)}ms`,
        'DOMContentLoaded': `${Math.round(perfData.domContentLoadedEventEnd - perfData.fetchStart)}ms`,
        'First Paint': `${Math.round(performance.getEntriesByType('paint')[0]?.startTime || 0)}ms`
      });
    }
  });
}

// Log environment configuration in dev mode only
if (import.meta.env.DEV) {
  console.log('🔧 Development Environment Configuration:', {
    MODE: import.meta.env.MODE,
    DEV: import.meta.env.DEV,
    PROD: import.meta.env.PROD
  });
}

// Start the homepage chunk immediately on '/' only so createRoot() does
// not wipe the static hero and sit on a Suspense bar. On every other route
// it was pure tax: fetch+parse competing with article hydration/taps, and
// its stale-404 could reload a healthy article (26 Dec audit).
const homepageChunk = window.location.pathname.replace(/\/+$/, '') === ''
  ? import('./pages/HomePage').catch(() => null)
  : Promise.resolve(null);

function waitForStylesheets(timeoutMs = 350) {
  const links = [...document.querySelectorAll('link[rel="stylesheet"]')];
  if (links.length === 0) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, timeoutMs);
    let pending = links.length;
    const done = () => {
      pending -= 1;
      if (pending <= 0) {
        clearTimeout(timer);
        resolve();
      }
    };
    for (const link of links) {
      if (link.sheet) {
        if (link.media === 'print') link.media = 'all';
        done();
        continue;
      }
      link.addEventListener('load', () => {
        if (link.media === 'print') link.media = 'all';
        done();
      }, { once: true });
      link.addEventListener('error', done, { once: true });
    }
  });
}

// Every visitor, crawler or human, gets the same React render. The SSG HTML
// is parked first so React paints the same article body without a loading
// shell. Never branch on user agent here: serving crawlers a different page
// from humans is cloaking under Google's spam policies.
const initApp = async () => {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  await Promise.all([
    path === '/' ? homepageChunk : Promise.resolve(),
    waitForStylesheets(),
  ]);

  const rootEl = document.getElementById('root');
  parkSsgArticleFromRoot(rootEl);
  parkArticleBootstrapFromRoot(rootEl);
  const root = ReactDOM.createRoot(rootEl);

  root.render(
    <React.StrictMode>
      <HelmetProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </HelmetProvider>
    </React.StrictMode>
  );

  // react-loaded class is now set by App.jsx useEffect (fires after actual render)

  // Initialize third-party scripts after app loads
  setTimeout(() => {
    initAmbient();
    initThirdPartyScripts();
  }, 1000);
};

// Let the static hero paint first (FCP/LCP), then mount. Double rAF is after
// first paint; HomePage is already fetching in parallel.
const bootApp = () => {
  const start = () => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        initApp().catch((err) => {
          // Never blank the SSG page because boot failed: static HTML
          // stays readable, reader can reload for interactive features.
          console.error('Boot failed, keeping static page:', err);
          document.body.classList.remove('react-loading');
        });
      });
    });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
};

bootApp();
