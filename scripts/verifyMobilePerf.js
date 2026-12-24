// Guardrail: homepage first paint must not pop a cookie banner or 3D hub on phones.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanHomepagePaintHtml, deferRenderBlockingStylesheets } from './deferRenderBlockingCss.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ ${message}`);
    process.exit(1);
  }
}

const indexHtml = readFileSync(join(root, 'index.html'), 'utf8');
const hero = readFileSync(join(root, 'src/components/Hero.jsx'), 'utf8');
const home = readFileSync(join(root, 'src/pages/HomePage.jsx'), 'utf8');
const consent = readFileSync(join(root, 'src/components/CookieConsent.jsx'), 'utf8');
const stats = readFileSync(join(root, 'src/hooks/useStats.js'), 'utf8');

assert(indexHtml.includes('id="deh-cookie-banner"'), 'index.html must paint the cookie banner outside #root');
assert(indexHtml.includes('deh-consent-ready'), 'first-paint script must hide the banner when consent already exists');
assert(indexHtml.includes('deh-need-consent'), 'head script must opt humans into the banner before first paint');
// Compare H1 *text* (both carry an <em> accent word, so a plain-text
// capture up to the first tag cannot match the closing </h1>).
const h1Text = (src) => ((src.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '')
  .replace(/\{' '\}/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
assert(h1Text(hero) && h1Text(hero) === h1Text(indexHtml),
  `static H1 in index.html must match the React masthead H1 (hero="${h1Text(hero)}" shell="${h1Text(indexHtml)}")`);
// Strip inline tags (<em>production.</em>) before comparing: the old
// [^<]+ capture never matched once the masthead gained emphasis, so
// this guard failed on the verifier, not the site, and stayed out of
// build:verify (24 Dec 2026 perf sweep).
const heroH1Raw = (hero.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '';
const heroH1 = heroH1Raw.replace(/\{' '\}/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const staticH1Raw = (indexHtml.match(/<section id="deh-static-hero"[\s\S]*?<h1>([\s\S]*?)<\/h1>/) || [])[1] || '';
const staticH1 = staticH1Raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
assert(heroH1 && staticH1 === heroH1, `static H1 in index.html must match the React masthead H1 (${JSON.stringify(staticH1)} vs ${JSON.stringify(heroH1)})`);
assert(indexHtml.includes('id="deh-static-hero"'), 'static hero must live outside #root so createRoot cannot reset LCP');
const rootAt = indexHtml.indexOf('id="root"');
const heroAt = indexHtml.indexOf('id="deh-static-hero"');
assert(heroAt !== -1 && rootAt !== -1 && heroAt < rootAt, 'static hero must appear before #root');
// AC3 cover: static hero padding (40px/44px) mirrors React .u2-cover
// exactly, which is what reserves the height across the swap now.
assert(indexHtml.includes('.deh-home-hero { background: #1B1A17; color: #F6F1E8; padding: 40px 0 44px; }'),
  'static hero padding must mirror the React cover (40px/44px) against swap CLS');
// The ink-cover shell (24 Dec 2026) replaced the old min-height
// reservation with full static hero content; paint stability now
// comes from shell CSS fixing hero padding + H1 size/line-height
// before the Tailwind bundle arrives. (React adds a CTA row the
// shell omits — height delta on hydration is a known remaining.)
assert(/\.deh-home-hero \{[^}]*padding:/.test(indexHtml), 'static hero shell CSS must fix hero padding');
assert(/\.deh-home-hero h1 \{[^}]*font-size:[^}]*line-height:/.test(indexHtml), 'static hero shell CSS must fix H1 size/line-height against font/CSS swap');
assert(/font-display:\s*optional/.test(indexHtml), 'LCP fonts must use font-display:optional to avoid swap CLS');
assert(!hero.includes("from 'framer-motion'"), 'Hero must stay off the homepage framer-motion chunk');
assert(!hero.includes('HubMotion'), 'Hero must stay a text-only masthead with no animated scene');
assert(!home.includes("from 'framer-motion'"), 'HomePage section headers must not animate in with framer-motion');
assert(!home.includes('FeaturedToolsRail'), 'homepage must not mount a tools rail under the hero');
assert(consent.includes("useState(() =>"), 'CookieConsent must decide visibility on the first render');
assert(stats.includes('loading: false'), 'hero stats must not flash a loading row');

const vite = readFileSync(join(root, 'vite.config.js'), 'utf8');
const main = readFileSync(join(root, 'src/main.jsx'), 'utf8');
const header = readFileSync(join(root, 'src/components/Header.jsx'), 'utf8');
const footer = readFileSync(join(root, 'src/components/Footer.jsx'), 'utf8');
const layout = readFileSync(join(root, 'src/components/Layout.jsx'), 'utf8');
const app = readFileSync(join(root, 'src/App.jsx'), 'utf8');
const deferCss = readFileSync(join(root, 'scripts/deferRenderBlockingCss.js'), 'utf8');
assert(vite.includes('defer-render-blocking-css'), 'Vite must defer the Tailwind stylesheet off first paint');
assert(vite.includes('restore-deferred-css'), 'prerender must not put homepage CSS back on the critical path');
assert(deferCss.includes('export function deferRenderBlockingStylesheets'), 'shared CSS defer helper must exist');
assert(main.includes("import('./pages/HomePage')"), 'homepage chunk must start loading before createRoot');
assert(main.includes('waitForStylesheets'), 'React must wait for deferred CSS before replacing #root');
assert(indexHtml.includes('body.react-loaded #deh-static-hero') && (home.match(/<Hero \/>/g) || []).length === 1,
  'static hero must hide once React loads, leaving exactly one H1');
// Static hero is retired by App adding body.react-loaded (shell CSS
// hides #deh-static-hero), not by HomePage reusing the node.
assert(app.includes("classList.add('react-loaded')"), 'App must retire the static hero after React renders');
assert(indexHtml.includes('body.react-loaded #deh-static-hero'), 'shell CSS must hide the static hero once React loads');
assert(
  indexHtml.includes('adsbygoogle.js?client=ca-pub-') && indexHtml.includes('setTimeout(inject, 2500)'),
  'AdSense must stay in HTML but load after first paint for humans'
);
// Only the two self-hosted masthead fonts may preload (font-display:
// optional means the preload is what makes a first visit use them).
const fontPreloads = [...indexHtml.matchAll(/rel="preload" as="font"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
assert(fontPreloads.length === 2 && fontPreloads.every((href) => href.startsWith('/fonts/')),
  `only the two self-hosted masthead fonts may preload, got ${fontPreloads.join(', ')}`);
assert(!indexHtml.includes('pagead2.googlesyndication.com" crossorigin'), 'do not preconnect AdSense on the homepage critical path');
// The shell may declare the self-hosted editorial fonts (swap, about 20 KB
// each) so it matches React, but never a third-party font host or Inter.
assert(!/Inter\b|fonts\.googleapis|fonts\.gstatic/.test(indexHtml), 'do not load Inter or Google Fonts before first paint');
assert(!/@font-face[^}]*url\((?!'\/fonts\/)/.test(indexHtml), 'shell @font-face rules must point at /fonts/');
assert(!/font-display:\s*block/.test(indexHtml), 'shell fonts must not block text paint');
assert(!header.includes("from 'framer-motion'"), 'Header chrome must stay off the homepage framer-motion chunk');
assert(!footer.includes("from 'framer-motion'"), 'Footer must stay off the homepage framer-motion chunk');
assert(!layout.includes('ScrollToTop'), 'detail v3: no floating back-to-top button sitewide');
assert(app.includes("import ArticlePage from './pages/ArticlePage'"), 'ArticlePage stays eager so article SSG does not flash a chunk gap');
assert(app.includes('!isMobile'), 'do not prefetch article/tool hubs during a mobile PSI run');

const deferred = deferRenderBlockingStylesheets('<link rel="stylesheet" crossorigin href="/assets/index-abc.css">');
assert(deferred.includes('media="print"') && deferred.includes("this.media='all'"), 'CSS defer helper must flip stylesheets to print/onload');
assert(
  deferRenderBlockingStylesheets(deferred) === deferred,
  'CSS defer helper must be idempotent'
);
assert(
  deferRenderBlockingStylesheets('<link rel="stylesheet" href="/assets/x.css" media="all" onload="this.media=\'all\'">').includes('media="print"'),
  'CSS defer helper must undo prerender media=all'
);
const prerendered = cleanHomepagePaintHtml(
  '<link rel="stylesheet" href="/assets/x.css" media="all" onload="this.media=\'all\'">'
  + '<link rel="modulepreload" href="/assets/js/framer-motion-abc.js">'
  + '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1"></script>'
  + '<script>var src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1";</script>'
);
assert(prerendered.includes('media="print"'), 'homepage cleaner must defer CSS after prerender');
assert(!prerendered.includes('framer-motion-abc.js'), 'homepage cleaner must drop framer-motion preloads');
assert(!prerendered.includes('<script async src="https://pagead2'), 'homepage cleaner must drop the injected ads tag');
assert(prerendered.includes('var src = "https://pagead2'), 'delayed AdSense loader string must stay in HTML');

console.log('✅ Mobile performance: cookie banner is first-paint, hero stays light on phones');
