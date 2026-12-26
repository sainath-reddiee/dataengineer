// src/components/Hero.jsx - U2 AC3-lite ink cover (24 Dec 2026).
// Homepage is a front, so it gets the ink cover; reading pages get
// the editorial head instead. Text only, paints fast. One
// proposition, no inventory counts, Articles-first CTAs. The static
// shell in index.html renders the same cover before hydration and
// is removed from the DOM (not just CSS-hidden) in the layout
// effect below, so the page never carries two heroes/H1s.
//
// Hero cinema + ambient packets (mixed-final Layer A): masked
// headline lines, fade-up beats, drawn underline, lineage curves
// with slow packets behind the copy (replacing dot-grid/grain).
// Arming is pre-paint in index.html (once per session, never under
// reduced motion); heroMotion syncs this hero onto the shell's
// timeline so hydration does not replay the arrival. Hero only
// renders on HomePage, so hero-motion.css + heroMotion ride the
// lazy HomePage chunk.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import '../hero-motion.css';
import { initHeroMotion } from '../motion/heroMotion.js';
import TerminalIde from './TerminalIde.jsx';

// Layout effect on the client (arm/sync before paint), plain effect
// anywhere window is absent.
const useIsoLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

// Retire the index.html static hero now that the React hero is in
// the DOM. Runs pre-paint (layout effect), so there is no frame
// with both covers and no gap with neither. The shell CSS
// (body.react-loaded #deh-static-hero) stays as a fallback for
// routes/states where this component never mounts. If keyboard
// focus had already landed inside the shell (fast tabber during
// load), move it to the matching React hero link instead of
// dropping it to <body> when the node is removed.
// Self-contained on purpose: scripts/verifyMobilePerf.js extracts
// and exercises this exact function against a stub DOM.
function retireStaticHero(heroEl) {
  const shell = document.getElementById('deh-static-hero');
  if (!shell || shell === heroEl) return;
  const active = document.activeElement;
  let target = null;
  if (active && shell.contains(active)) {
    const href = active.getAttribute ? active.getAttribute('href') : null;
    if (href && heroEl) {
      try {
        const path = new URL(href, window.location.href).pathname.replace(/\/+$/, '') || '/';
        target = Array.from(heroEl.querySelectorAll('a[href]')).find((a) => {
          const linkPath = new URL(a.getAttribute('href'), window.location.href)
            .pathname.replace(/\/+$/, '') || '/';
          return linkPath === path;
        }) || null;
      } catch { /* unparseable href: fall through to first CTA */ }
    }
    if (!target && heroEl) {
      target = heroEl.querySelectorAll('a[href]')[0] || heroEl;
    }
  }
  shell.remove();
  if (target) {
    if (target === heroEl) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
}

// Editorial Cinema topic ticker (26 Dec 2026): real section fronts
// only, duplicated once for the marquee loop (duplicate hidden from
// AT and tab order). Pauses on hover/focus/touch via CSS; reduced
// motion renders it static. Mirrored in the index.html shell.
const TICKER_ITEMS = [
  ['Articles', '/articles'],
  ['Concepts', '/concepts'],
  ['How-to guides', '/how-to'],
  ['Glossary', '/glossary'],
  ['Comparisons', '/compare'],
  ['Error guides', '/errors'],
  ['Reference', '/reference'],
  ['Cheatsheets', '/cheatsheets'],
  ['Tools', '/tools'],
  ['Interview prep', '/interview-prep'],
  ['Practice', '/practice'],
  ['Roadmaps', '/roadmaps'],
  ['Data Stack Weekly', '/weekly'],
];

const TopicTicker = () => {
  const [paused, setPaused] = useState(false);
  return (
  <nav
    aria-label="Browse by section"
    data-paused={paused || undefined}
    className="deh-ticker deh-hc-fade"
    style={{ '--deh-hc-delay': '1180ms' }}
  >
    <div className="deh-ticker-track">
      {[false, true].map((dup) => (
        <ul key={String(dup)} aria-hidden={dup || undefined}>
          {TICKER_ITEMS.map(([label, href]) => (
            <li key={href}>
              <Link to={href} tabIndex={dup ? -1 : undefined}>{label}</Link>
            </li>
          ))}
        </ul>
      ))}
    </div>
    <button
      type="button"
      className="deh-ticker-toggle"
      aria-pressed={paused}
      aria-label={paused ? 'Play topic ticker' : 'Pause topic ticker'}
      onClick={() => setPaused((v) => !v)}
    >
      {paused ? 'Play' : 'Pause'}
    </button>
  </nav>
  );
};

const Hero = () => {
  // Client-side date only: prerendered HTML must not bake in a stale
  // dateline that then mismatches on hydration.
  const [today, setToday] = useState('');
  const heroRef = useRef(null);

  useEffect(() => {
    setToday(
      new Date().toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    );
  }, []);

  useIsoLayoutEffect(() => {
    retireStaticHero(heroRef.current);
    return initHeroMotion(heroRef.current);
  }, []);

  return (
    <section
      ref={heroRef}
      data-home-option-a="react"
      className="u2-cover deh-hc-hero"
    >
      {/* Faint unlabelled lineage curves + packet layer, decorative.
          Mirrored in the index.html static shell (curves/calm only;
          packets are built by heroMotion after hydration). */}
      <svg
        className="deh-hc-curves"
        viewBox="0 0 1200 640"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M-40,540 C240,540 320,170 600,170 S960,540 1240,540" />
        <path d="M-40,130 C260,130 340,470 620,470 S980,120 1240,120" />
        <path d="M-40,340 C300,340 420,70 700,70 S1020,360 1240,360" />
        <path d="M-40,600 C320,600 480,290 760,290 S1060,600 1240,600" />
        <circle cx="600" cy="170" r="6" />
        <circle cx="620" cy="470" r="6" />
        <circle cx="700" cy="70" r="5" />
        <circle cx="760" cy="290" r="5" />
        <circle cx="180" cy="452" r="5" />
        <circle cx="1020" cy="452" r="5" />
      </svg>
      <div className="deh-hc-calm" aria-hidden="true" />
      <div className="deh-hc-packets" aria-hidden="true" />
      <div className="mx-auto deh-frame deh-hc-inner text-center">
        <div
          className="u2-mast deh-hc-fade"
          style={{ '--deh-hc-delay': '450ms' }}
        >
          <span className="hidden sm:inline">Snowflake · dbt · Airflow · Spark · Kafka · AWS</span>
          <span className="mx-auto sm:mx-0">{today || ' '}</span>
          <span className="hidden sm:inline">Written from production</span>
        </div>
        <p
          className="u2-kicker deh-hc-fade mt-9"
          style={{ '--deh-hc-delay': '450ms' }}
        >
          For working data engineers
        </p>
        <h1 className="!mx-auto max-w-3xl lg:max-w-4xl">
          <span className="deh-hc-line">
            <span
              className="deh-hc-line-inner"
              style={{ '--deh-hc-delay': '0ms' }}
            >
              Data engineering,
            </span>
          </span>{' '}
          <span className="deh-hc-line">
            <span
              className="deh-hc-line-inner"
              style={{ '--deh-hc-delay': '120ms' }}
            >
              written from
            </span>
          </span>{' '}
          <span className="deh-hc-line">
            <span
              className="deh-hc-line-inner"
              style={{ '--deh-hc-delay': '240ms' }}
            >
              <em className="deh-hc-accent">production.</em>
            </span>
          </span>
        </h1>
        <p
          className="u2-standfirst deh-hc-fade mx-auto"
          style={{ '--deh-hc-delay': '580ms' }}
        >
          Guides, tools, concepts and practice across Snowflake, dbt, Airflow, Spark, Kafka, AWS and the modern data stack — explained the way they behave on a real pipeline, not in vendor documentation.
        </p>
        <p
          className="deh-hc-fade mt-7 flex flex-wrap justify-center gap-3"
          style={{ '--deh-hc-delay': '820ms' }}
        >
          <Link to="/articles" className="u2-btn u2-btn-primary">Start with the articles →</Link>
          <Link to="/interview-prep" className="u2-btn u2-btn-plain">Interview prep tracks</Link>
        </p>
        {/* Terminal IDE slot: after the CTAs, before the byline.
            Final-state-first; shell mirrors it in index.html. */}
        <TerminalIde />
        <p
          className="deh-hc-fade font-mono text-[11px] uppercase tracking-[0.14em] text-[#C4BDB0]"
          style={{ '--deh-hc-delay': '1080ms' }}
        >
          By <Link to="/about" className="font-semibold text-[#F6F1E8] underline decoration-[#5A5348] underline-offset-2 hover:text-[#E8936F]">Sainath Reddy</Link> · Data engineer
        </p>
      </div>
      <TopicTicker />
    </section>
  );
};

export default Hero;
