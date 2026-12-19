// src/components/Layout.jsx

import { lazy, Suspense, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import MetaTags from '@/components/SEO/MetaTags';
import ScrollToTop from '@/components/ScrollToTop';
import ToolLineage from '@/components/tools/ToolLineage';

const Toaster = lazy(() =>
  import('@/components/ui/toaster').then((m) => ({ default: m.Toaster }))
);

const Layout = () => {
  const { pathname } = useLocation();
  const [hasStaticHero] = useState(
    () => typeof document !== 'undefined' && Boolean(document.getElementById('deh-static-hero'))
  );
  const pinStaticHero = hasStaticHero && pathname === '/';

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
        <Header topOffset={0} />
        {/* Fixed-header spacer. Mobile chrome v2: 56px bar + 1px rule +
            53px section rail = 110px (rail height stays reserved when it
            hides on scroll down, so content never shifts). Desktop: 64px
            bar, except the static-hero homepage whose hero padding already
            clears it. On mobile the homepage still needs the spacer — the
            rail would otherwise cover the hero. */}
        <div className={pinStaticHero ? 'h-[110px] lg:h-0' : 'h-[110px] lg:h-16'} aria-hidden="true"></div>
        {/* A full screen of height, so the footer starts below the fold while a route or its data
            is still loading. Otherwise the footer sits at the bottom edge of the viewport and is
            pushed out of view when content arrives, which counts as layout shift (CLS). */}
        <main id="main-content" tabIndex={-1} className="flex-grow relative z-0 outline-none" style={{ minHeight: '100svh' }}>
          <Outlet />
          <ToolLineage />
        </main>
        <Footer />
        <Suspense fallback={null}>
          <Toaster />
        </Suspense>
        <ScrollToTop />
      </div>
    </>
  );
};

export default Layout;
