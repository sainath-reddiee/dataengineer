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
assert((home.match(/<Hero \/>/g) || []).length === 1,
  'HomePage must render exactly one React Hero');
// Static shell retirement (26 Dec 2026): CSS-hiding alone left a
// duplicate nav + hero/H1 in the DOM for the whole session. Hero
// removes #deh-static-hero in its layout effect (pre-paint, once
// the React cover exists); App removes the static nav/spacer on
// mount and the static hero too off-home, where no React hero
// mounts. The shell CSS stays as the fallback for states where
// neither runs (chunk failure, error boundary).
assert(hero.includes("document.getElementById('deh-static-hero')") && hero.includes('shell.remove()'),
  'Hero must remove #deh-static-hero from the DOM, not just hide it');
assert(hero.indexOf('retireStaticHero(heroRef.current)') !== -1
  && hero.indexOf('retireStaticHero(heroRef.current)') < hero.indexOf('initHeroMotion(heroRef.current)'),
  'Hero layout effect must retire the static hero before hero motion syncs');
assert(/useIsoLayoutEffect\(\(\) => \{\s*retireStaticHero/.test(hero),
  'static hero removal must run in the Hero layout effect (pre-paint)');
for (const id of ['deh-static-nav', 'deh-static-spacer', 'deh-static-hero']) {
  assert(app.includes(`'${id}'`), `App shell retirement must cover #${id}`);
}
assert(/useLayoutEffect\(\(\) => \{\s*retireStaticShell\(\);/.test(app),
  'App must retire the static shell in a mount layout effect (pre-paint)');
assert(app.includes("? ['deh-static-nav', 'deh-static-spacer']"),
  'App must leave the home static hero for Hero.jsx (no hero-less frame while HomePage suspends)');
// Focus inside a shell node must be handed to its React
// equivalent, not dropped to <body> on remove().
for (const [src, label] of [[hero, 'Hero'], [app, 'App']]) {
  assert(src.includes('document.activeElement') && src.includes('.contains(active)')
    && src.includes('focus({ preventScroll: true })'),
  `${label} shell retirement must preserve focus held inside the shell`);
}
assert(app.includes("classList.add('react-loaded')"), 'App must still flag react-loaded for the shell CSS fallback');
assert(indexHtml.includes('body.react-loaded #deh-static-nav, body.react-loaded #deh-static-hero, body.react-loaded #deh-static-spacer'),
  'shell CSS fallback must still hide nav/hero/spacer once React loads');
assert(indexHtml.includes('html:not(.deh-on-home) #deh-static-hero'),
  'shell CSS fallback must still hide the static hero off-home');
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

// --- Rendered-DOM check: run the exact shipped retirement helpers
// (extracted from Hero.jsx/App.jsx) against a stub DOM, so the
// duplicate-shell removal and focus hand-off are behaviour-checked
// without a browser harness. Helpers must stay self-contained
// top-level function declarations for this extraction.
function extractFn(src, name) {
  const start = src.indexOf(`function ${name}(`);
  const end = start === -1 ? -1 : src.indexOf('\n}\n', start);
  assert(start !== -1 && end !== -1,
    `${name} must stay a self-contained top-level function for the stub-DOM check`);
  return src.slice(start, end + 2);
}
class StubEl {
  constructor(tag, attrs = {}, children = []) {
    this.tagName = tag.toUpperCase();
    this.attrs = attrs;
    this.children = children;
    this.parent = null;
    this.removed = false;
    this.focused = false;
    this.textContent = attrs.text || '';
    children.forEach((c) => { c.parent = this; });
  }
  getAttribute(name) { return name in this.attrs ? this.attrs[name] : null; }
  hasAttribute(name) { return name in this.attrs; }
  contains(el) { for (let n = el; n; n = n.parent) if (n === this) return true; return false; }
  remove() {
    this.removed = true;
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  focus() { this.focused = true; }
  getClientRects() { return this.attrs.hidden ? [] : [{}]; }
  querySelectorAll(sel) {
    const want = sel.replace('[href]', '').toUpperCase();
    const out = [];
    const walk = (node) => {
      for (const c of node.children) {
        if (c.tagName === want && (!sel.includes('[href]') || c.hasAttribute('href'))) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
}
const el = (tag, attrs, children) => new StubEl(tag, attrs, children);
function shellFixture() {
  const navArticles = el('a', { href: 'https://dataengineerhub.blog/articles/' });
  const navSections = el('a', { href: 'https://dataengineerhub.blog/#sections' });
  const navToggle = el('button', { 'data-deh-theme-toggle': '', 'aria-label': 'Switch to dark mode' });
  const nav = el('nav', { id: 'deh-static-nav' }, [navArticles, navSections, navToggle]);
  const spacer = el('div', { id: 'deh-static-spacer' });
  const heroCta = el('a', { href: '/articles/' });
  const heroInterview = el('a', { href: '/interview-prep/' });
  const heroShell = el('section', { id: 'deh-static-hero' }, [heroCta, heroInterview]);
  const headerArticles = el('a', { href: '/articles' });
  const headerSections = el('button', { text: 'Sections' });
  const headerToggle = el('button', { 'aria-label': 'Switch to dark mode' });
  const header = el('header', {}, [headerArticles, headerSections, headerToggle]);
  const main = el('main', { id: 'main-content' });
  const reactHeroCta = el('a', { href: '/articles' });
  const reactHero = el('section', {}, [reactHeroCta]);
  return {
    nav, spacer, heroShell, heroCta, heroInterview, navArticles, navSections, navToggle,
    header, headerArticles, headerSections, headerToggle, main, reactHero, reactHeroCta,
  };
}
function stubEnv(f, pathname, active) {
  const byId = {
    'deh-static-nav': f.nav, 'deh-static-spacer': f.spacer,
    'deh-static-hero': f.heroShell, 'main-content': f.main,
  };
  return [
    { activeElement: active, getElementById: (id) => byId[id] || null,
      querySelector: (sel) => (sel === '#root header' ? f.header : null) },
    { location: { href: 'https://dataengineerhub.blog' + pathname, pathname } },
  ];
}
const heroRetire = new Function('document', 'window',
  `${extractFn(hero, 'retireStaticHero')}; return retireStaticHero;`);
const shellRetire = new Function('document', 'window',
  `${extractFn(app, 'staticShellFocusTarget')}\n${extractFn(app, 'retireStaticShell')}; return retireStaticShell;`);

{ // Hero: focused shell CTA hands focus to the matching React CTA.
  const f = shellFixture();
  heroRetire(...stubEnv(f, '/', f.heroCta))(f.reactHero);
  assert(f.heroShell.removed, 'Hero must remove the static hero node');
  assert(f.reactHeroCta.focused, 'focus in static hero must move to the matching React hero link');
}
{ // Hero: no focus inside -> remove without stealing focus.
  const f = shellFixture();
  heroRetire(...stubEnv(f, '/', null))(f.reactHero);
  assert(f.heroShell.removed && !f.reactHeroCta.focused && !f.reactHero.focused,
    'Hero must not steal focus when the static hero was not focused');
}
{ // App on home: nav/spacer go, hero stays for Hero.jsx, nav focus maps across.
  const f = shellFixture();
  shellRetire(...stubEnv(f, '/', f.navArticles))();
  assert(f.nav.removed && f.spacer.removed, 'App must remove static nav + spacer on home');
  assert(!f.heroShell.removed, 'App must leave the home static hero for Hero.jsx');
  assert(f.headerArticles.focused, 'focus in static nav must move to the React header link');
}
{ // App on home: static /#sections maps to the Sections button.
  const f = shellFixture();
  shellRetire(...stubEnv(f, '/', f.navSections))();
  assert(f.headerSections.focused, 'focus on static Sections link must move to the React Sections button');
}
{ // App off-home: hero goes too; its CTA focus maps to the header
// equivalent, and a hero link with no header equivalent lands on main.
  const f = shellFixture();
  shellRetire(...stubEnv(f, '/articles/example', f.heroCta))();
  assert(f.nav.removed && f.spacer.removed && f.heroShell.removed,
    'App must remove nav + spacer + hero off-home');
  assert(f.headerArticles.focused, 'focus in the off-home static hero must move to the header equivalent');
  const g = shellFixture();
  shellRetire(...stubEnv(g, '/articles/example', g.heroInterview))();
  assert(g.main.focused, 'focus with no header equivalent must land on #main-content');
}
{ // App off-home: static theme toggle maps to the React toggle.
  const f = shellFixture();
  shellRetire(...stubEnv(f, '/tools', f.navToggle))();
  assert(f.headerToggle.focused, 'focus on static theme toggle must move to the React theme toggle');
}
{ // App: no focus inside -> no focus steal.
  const f = shellFixture();
  shellRetire(...stubEnv(f, '/tools', null))();
  assert(f.nav.removed && f.heroShell.removed && !f.main.focused && !f.headerArticles.focused,
    'App shell retirement must not steal focus when the shell was not focused');
}

console.log('✅ Mobile performance: cookie banner is first-paint, hero stays light on phones, static shell retired from DOM');
