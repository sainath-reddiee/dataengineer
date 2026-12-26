// src/components/Layout.jsx

import { lazy, Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import MetaTags from '@/components/SEO/MetaTags';
import BatchBRelatedLinks from '@/components/BatchBRelatedLinks';
import SilentBoundary from '@/components/SilentBoundary';

// Lazy + route-gated (24 Dec 2026 perf sweep): ToolLineage only ever
// renders on /tools/<slug>, but eager import pulled toolsCatalog
// (~33 KB gzip) into the shared index chunk for every page.
const ToolLineage = lazy(() => import('@/components/tools/ToolLineage'));

const Toaster = lazy(() =>
  import('@/components/ui/toaster').then((m) => ({ default: m.Toaster }))
);

const Layout = () => {
  const { pathname } = useLocation();
  const isToolDetail = /^\/tools\/[^/]+\/?$/.test(pathname);
  return (
    <>
      <MetaTags />
      <div className="min-h-screen flex flex-col overflow-x-clip bg-paper text-ink">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-4 focus:py-2 focus:bg-ink focus:text-paper focus:rounded focus:text-sm focus:font-medium focus:outline-none focus:ring-2 focus:ring-rust-500"
        >
          Skip to main content
        </a>
        {/* Smart sticky header (Header B + scroll-up reveal, 20 Dec 2026):
            in normal flow, sticks to top — no spacer/offset needed. */}
        <Header />
        {/* A full screen of height, so the footer starts below the fold while a route or its data
            is still loading. Otherwise the footer sits at the bottom edge of the viewport and is
            pushed out of view when content arrives, which counts as layout shift (CLS). */}
        <main id="main-content" tabIndex={-1} className="flex-grow relative z-0 outline-none" style={{ minHeight: '100svh' }}>
          <Outlet />
          <BatchBRelatedLinks />
          {isToolDetail && (
            <SilentBoundary label="tool-lineage">
              <Suspense fallback={null}>
                <ToolLineage />
              </Suspense>
            </SilentBoundary>
          )}
        </main>
        <Footer />
        <SilentBoundary label="toaster">
          <Suspense fallback={null}>
            <Toaster />
          </Suspense>
        </SilentBoundary>
        {/* Detail v3 (19 Dec 2026): no floating buttons anywhere — the
            fixed back-to-top button is removed sitewide. */}
      </div>
    </>
  );
};

export default Layout;
