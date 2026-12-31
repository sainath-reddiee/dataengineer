// scripts/generateStaticPagesIncremental.js
// FIXED VERSION - Generates FULL CONTENT for SEO/AdSense with IMAGES
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { analyzeKeyTakeaways, isElevatedTakeawaysSource } from '../src/utils/articleTakeaways.js';
import { analyzeArticleFaqs, renderArticleFaqHtml, renderArticleFaqSchema } from '../src/utils/articleFaq.js';
import { enhanceArticleCodeBlocks } from '../src/utils/articleCodeBlocks.js';
import { injectArticleContextualLinks } from '../src/data/articleContextualLinks.js';
import { toolsForArticle, examplesForTool } from '../src/data/toolArticleLinks.js';
import { toolCrossLinks } from '../src/data/toolCrossLinks.js';
import { cheatsheetCrossLinks } from '../src/data/cheatsheetCrossLinks.js';
import { articleCrossLinks } from '../src/data/articleCrossLinks.js';
import { skillCardForPath, renderSkillCardHtml, SKILL_CARD_CSS } from '../src/data/skillGuideCards.js';
import { hubCrossLinks } from '../src/data/hubCrossLinks.js';
import { TOOLS as TOOL_CATALOG } from '../src/data/toolsCatalog.js';
import { applyContentPatches, reportPatches } from '../src/utils/contentPatches.js';
import { stripLegacyNewsletterBlocks } from '../src/utils/legacyNewsletter.js';
import { getArticleDiagram } from '../src/data/articleDiagrams.js';
import { injectStaticDiagram } from '../src/utils/articleDiagramHtml.js';
// Phase 3 scrollytelling registry (metadata + kill switch only; story JSON
// is read from disk below, at build time, for flagship slugs only).
import { getScrollyMeta, selectHomepageStory } from '../src/data/scrolly/index.js';
// H2 story spine: same extractor React runs (chapter kickers in-body +
// Chapters strip replacing the TOC strip). Kill switch + degrade
// (<3 chapters) live in the module; see docs/storytelling-system.md.
import { ARTICLE_STORY_ENABLED, MIN_CHAPTERS, extractArticleChapters, injectChapterKickers, renderStoryBeatsHtml } from '../src/utils/articleStory.js';
// Read + Diagram shell: same extractor React runs. Shell baked at
// the start of the body is the mode bar + diagram host only (no
// companion aside); artifacts tagged as inline stages. A
// registered Tier 2/3 worked example yields, sponsored plain.
import { applyAutoStory } from '../src/utils/articleAutoStory.js';
import { cleanHomepagePaintHtml } from './deferRenderBlockingCss.js';
import { buildCommunityPages, buildPracticeTrackLinks } from './lib/communityPages.js';
import { mergeSeedOnlyPosts, isSeedCanonical, loadSeedTerms } from './lib/seedOnlyPosts.js';
import { transformMediaUrlsDeep } from './lib/mediaUrlTransform.js';
import { warnSeedFallback } from './lib/seedFreshness.js';
import { HERO_OVERRIDES } from '../src/data/heroOverrides.js';
import { isExcludedArticleSlug } from '../src/data/excludedSlugs.js';
import { REFERENCE_SECTION_META, selectFrontPage } from '../src/data/homeData.js';
import { HOME_LEAD_PIN } from '../src/data/homeLeadPin.js';
import { authorCardModel } from '../src/lib/contributorIdentity.js';
import { citationFormats } from '../src/lib/citation.js';
import { AUTHOR_ENTITY, authorEntitySummary, authorPersonSchema } from '../src/lib/authorEntity.js';
import { batchBLinksFor } from '../src/data/batchBInboundLinks.js';
import { canonicalTagSlug, canonicalTagName, isMergedAwayTagSlug, tagSlugsForCanonical } from '../src/data/tagMerges.js';
import { normaliseTechnicalDictionaryData, technicalDictionaryShelfName, technicalDictionaryText, technicalDictionaryOgImage, technicalDictionaryHubOgImage, TECHNICAL_DICTIONARY_PASTELS } from '../src/lib/plainEnglish.js';
import { getNavGroups } from '../src/data/navDestinations.js';
import { firstSentence, parseChooseLists, assignCodeToSteps, howtoContract, stripChooseLists, stripFirstSentence, dedupeFaqs, stripContainedParagraphs, ladderRungs as ladderRungsCompareHowto } from '../src/lib/u2CompareHowto.js';
const OLD_SLUG_REDIRECTS = JSON.parse(fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/data/redirects.json'), 'utf8'));

// Person schema: concise practitioner line only — no worksFor/hasCredential dump.

// Monkey-patch fs.writeFileSync to automatically clean up UTF-8 mojibake in generated HTML files
const originalWriteFileSync = fs.writeFileSync;
fs.writeFileSync = function(filePath, data, options) {
  if (typeof filePath === 'string' && filePath.endsWith('.html') && typeof data === 'string') {
    data = data
      .replace(/\u00e2\u20ac\u00ba/g, '&rsaquo;') // ›
      .replace(/\u00e2\u2020\u0090/g, '&larr;')  // ←
      .replace(/\u00e2\u20ac\u201d/g, '&mdash;') // —
      .replace(/\u00e2\u2020\u2019/g, '&rarr;')  // →
      .replace(/\u00e2\u0153\u2026/g, '&#9989;') // ✅ (✅)
      .replace(/\u00e2\u0161\u00a0\u00ef\u00b8\u008f/g, '&#9888;&#65039;') // ⚠️ (⚠️)
      .replace(/\u00c3\u0097/g, '&times;');      // × (×)
  }
  // Every static page gets Twitter/X card tags derived from its own Open Graph tags,
  // so previews are rich without editing each of the page templates.
  if (typeof filePath === 'string' && filePath.endsWith('.html') && typeof data === 'string' &&
      !/name="twitter:card"/.test(data) && data.includes('</head>')) {
    const og = (prop) => {
      const m = data.match(new RegExp('<meta[ ]+property="og:' + prop + '"[ ]+content="([^"]*)"'));
      return m ? m[1] : '';
    };
    const ogTitle = og('title');
    const ogImage = og('image');
    if (ogTitle && ogImage) {
      const ogDescription = og('description');
      const ogImageAlt = og('image:alt') || ogTitle;
      const twitterTags =
        '    <meta name="twitter:card" content="summary_large_image" />\n' +
        '    <meta name="twitter:title" content="' + ogTitle + '" />\n' +
        (ogDescription ? '    <meta name="twitter:description" content="' + ogDescription + '" />\n' : '') +
        '    <meta name="twitter:image" content="' + ogImage + '" />\n' +
        '    <meta name="twitter:image:alt" content="' + ogImageAlt + '" />\n';
      data = data.replace('</head>', () => twitterTags + '  </head>');
    }
  }
  // Batch B (WS3 §9): underneath-layer links for hub/detail sources,
  // keyed by the page's own canonical so every SSG template gets them
  // without per-template edits. Homepage rows render in the Pillars
  // enhancement and article rows in the article body injector, so both
  // are skipped here. Idempotent via the data-batch-b-links marker; a
  // row is dropped when the page already links that target.
  if (typeof filePath === 'string' && filePath.endsWith('.html') && typeof data === 'string' &&
      !data.includes('data-batch-b-links')) {
    const canon = data.match(/<link\s+rel="canonical"\s+href="https:\/\/dataengineerhub\.blog(\/[^"]*)"/);
    const sourcePath = canon ? canon[1] : null;
    if (sourcePath && sourcePath !== '/' && !/^\/articles\/.+/.test(sourcePath)) {
      const seenHrefs = new Set();
      const rows = batchBLinksFor(sourcePath).filter((l) => {
        if (l.inPlace || seenHrefs.has(l.href)) return false;
        seenHrefs.add(l.href);
        const bare = l.href.replace(/\/$/, '');
        return !data.includes('href="' + l.href + '"')
          && !data.includes('href="' + bare + '"')
          && !data.includes('href="https://dataengineerhub.blog' + l.href + '"')
          && !data.includes('href="https://dataengineerhub.blog' + bare + '"');
      });
      if (rows.length) {
        const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
        const items = rows.map((l) => '<li><a href="' + l.href + '">' + esc(l.anchor) + '</a></li>').join('');
        // Existing Keep-going section (tool/cheatsheet detail): rows
        // become an extra rung INSIDE it — never a second heading,
        // never appended before </body> (after scripts/footer).
        const kg = data.match(/<section\b[^>]*aria-label="Keep going"[^>]*>/);
        if (kg) {
          let depth = 0; let end = -1;
          const tagRe = /<\/?section\b[^>]*>/g;
          tagRe.lastIndex = kg.index;
          let m;
          while ((m = tagRe.exec(data))) {
            depth += m[0].startsWith('</') ? -1 : 1;
            if (depth === 0) { end = m.index; break; }
          }
          if (end > kg.index) {
            const inner = data.slice(kg.index, end);
            const rung = inner.includes('<ol')
              ? '<li data-batch-b-links><nav aria-label="Also \u2014 related reading"><span class="u2-tool-rung-k">Also \u2014 related reading</span><ul class="hybrid-related-list">' + items + '</ul></nav></li>'
              : '<div data-batch-b-links><h3>Also \u2014 related reading</h3><ul class="hybrid-related-list">' + items + '</ul></div>';
            const olClose = inner.lastIndexOf('</ol>');
            const at = olClose > -1 && rung.startsWith('<li') ? kg.index + olClose : end;
            data = data.slice(0, at) + rung + data.slice(at);
          }
        } else {
          const block = '<aside data-batch-b-links aria-label="Keep going"><h2>Keep going</h2><ul class="hybrid-related-list">' +
            items + '</ul></aside>';
          if (data.includes('</main>')) data = data.replace('</main>', () => block + '</main>');
          else if (data.includes('<footer class="site-footer">')) {
            data = data.replace('<footer class="site-footer">', () => block + '<footer class="site-footer">');
          } else if (data.includes('<script type="module"')) {
            data = data.replace('<script type="module"', () => block + '<script type="module"');
          }
          // No safe anchor: drop rather than append before </body>.
        }
      }
    }
  }
  // "Run this with your agent" skill card (27 Dec 2026): canonical-keyed
  // like the Batch B injector above, so every detail template (articles,
  // how-to, reference, compare, cheatsheets) gets the SSG twin of the React
  // <SkillGuideCard/> with no per-template edit. Data-driven from
  // src/data/skillGuideCards.js — verified guide->skill pairs only, future
  // skills auto-add by appending one entry there. Inserted in-flow directly
  // before the one hybrid-newsletter aside (mirrors React placement);
  // fallback </main>; no safe anchor = dropped, never appended after the
  // footer/scripts. Idempotent via the data-deh-skill-card marker. The
  // newsletter block itself is untouched (still exactly one per page).
  if (typeof filePath === 'string' && filePath.endsWith('.html') && typeof data === 'string' &&
      !data.includes('data-deh-skill-card')) {
    const canon = data.match(/<link\s+rel="canonical"\s+href="https:\/\/dataengineerhub\.blog(\/[^"]*)"/);
    const card = canon ? skillCardForPath(canon[1]) : null;
    if (card) {
      const block = '<style data-deh-skill-card-css>' + SKILL_CARD_CSS + '</style>' + renderSkillCardHtml(card);
      if (data.includes('<aside class="hybrid-newsletter"')) {
        data = data.replace('<aside class="hybrid-newsletter"', () => block + '<aside class="hybrid-newsletter"');
      } else if (data.includes('</main>')) {
        data = data.replace('</main>', () => block + '</main>');
      }
    }
  }
  return originalWriteFileSync(filePath, data, options);
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env so build script can read VITE_ADSENSE_PUBLISHER_ID
dotenv.config({ path: path.resolve(__dirname, '../.env') });

function getAdsensePublisherId() {
  const configured = process.env.VITE_ADSENSE_PUBLISHER_ID || process.env.ADSENSE_PUBLISHER_ID || '';
  if (configured.startsWith('ca-pub-')) return configured;

  const adsTxtPath = path.resolve(__dirname, '../public/ads.txt');
  if (fs.existsSync(adsTxtPath)) {
    const adsTxt = fs.readFileSync(adsTxtPath, 'utf8');
    const match = adsTxt.match(/google\.com\s*,\s*(pub-\d+)/i);
    if (match) return `ca-${match[1]}`;
  }

  return configured;
}

const ADSENSE_PUBLISHER_ID = getAdsensePublisherId();

const CONTENT_PATCHES = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../src/data/contentPatches.json'), 'utf8')
);

// ðŸš¨ Hard-fail the build if AdSense publisher ID is missing or malformed.
// Shipping pages with client="" silently breaks AdSense verification and
// poisons the "ad code present" signal used during approval.
if (!ADSENSE_PUBLISHER_ID || !ADSENSE_PUBLISHER_ID.startsWith('ca-pub-')) {
  console.error('âŒ FATAL: VITE_ADSENSE_PUBLISHER_ID is missing or invalid.');
  console.error('   Expected format: ca-pub-XXXXXXXXXXXXXXXX');
  console.error(`   Got: "${ADSENSE_PUBLISHER_ID}"`);
  console.error('   Set it in .env before building to avoid shipping broken ad code.');
  process.exit(1);
}

const WORDPRESS_API_URL = 'https://app.dataengineerhub.blog/wp-json/wp/v2';
const WORDPRESS_BASE_URL = 'https://app.dataengineerhub.blog';

const globalPostSlugs = new Set();
const globalAnnouncementSlugs = new Set();

// Convert a YYYY-MM-DD (or any parseable) date into a full ISO 8601 timestamp
// with timezone, as required by schema.org Article datePublished/dateModified.
// Falls back to "now" so the field is always a valid datetime string.
function toIsoSchemaDate(value) {
  if (value) {
    const d = new Date(value);
    if (!isNaN(d.getTime())) return d.toISOString();
  }
  return new Date().toISOString();
}

// ============================================================================
// ðŸ”’ GOOGLE CONSENT MODE v2 — single source of truth
// Dark/light mode (24 Dec 2026, owner request): pre-paint bootstrap in the
// <head> of every SSG shell — stored choice wins, else the OS preference —
// plus the static header toggle button (React header carries its own).
// Mirrors index.html and src/hooks/useTheme.js — keep all three in sync.
const THEME_BOOTSTRAP_HTML = `    <script>(function(){var K='deh-theme';function stored(){try{var v=localStorage.getItem(K);return v==='dark'||v==='light'?v:null;}catch(e){return null;}}function apply(t){var d=t==='dark';document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',d?'#161411':'#EFEAE1');var bs=document.querySelectorAll('[data-deh-theme-toggle]');for(var i=0;i<bs.length;i++){bs[i].setAttribute('aria-pressed',d?'true':'false');bs[i].setAttribute('aria-label',d?'Switch to light mode':'Switch to dark mode');bs[i].title=d?'Light mode':'Dark mode';}}var s=stored();apply(s||(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));document.addEventListener('DOMContentLoaded',function(){apply(document.documentElement.classList.contains('dark')?'dark':'light');});document.addEventListener('click',function(e){var b=e.target&&e.target.closest?e.target.closest('[data-deh-theme-toggle]'):null;if(!b)return;var next=document.documentElement.classList.contains('dark')?'light':'dark';try{localStorage.setItem(K,next);}catch(err){}apply(next);try{window.dispatchEvent(new CustomEvent('deh-theme',{detail:next}));}catch(err){}});})();</script>`;
// Silent motion/haptics (no settings UI): haptics always on where supported,
// reduced motion follows OS prefers-reduced-motion only; stored toggle
// values from the removed footer switches are ignored. Theme tap buzz only.
const MOTION_BOOTSTRAP_HTML = `    <script>document.documentElement.classList.add('js');(function(){try{var q=new URLSearchParams(location.search);if(q.get('mode')==='story'){q.delete('mode');try{history.replaceState(null,'',location.pathname+(q.toString()?'?'+q.toString():'')+location.hash);}catch(e){}}if(q.get('diagram')==='1')document.documentElement.classList.add('deh-boot-diagram');}catch(e){}})();(function(){var raf=0;function owned(){return document.querySelector('[data-auto-story-init],[data-ds-mode-init],[data-living-diagram-host] .ld');}function sync(){raf=0;var b=document.querySelector('[data-living-diagram-toggle]');if(!b||owned())return;var on=!!(window.__dehDiagramWanted||document.documentElement.classList.contains('deh-boot-diagram'));var h=document.querySelector('[data-living-diagram-host]');if(!h){h=document.createElement('section');h.className='living-diagram-host';h.setAttribute('data-living-diagram-host','');h.setAttribute('aria-label','Living diagram');var bar=b.closest('.ds-mode,[data-auto-mode-bar]')||b;var anchor=bar.closest('header')||bar;if(anchor.parentNode)anchor.parentNode.insertBefore(h,anchor.nextSibling);}if(h.hidden===on)h.hidden=!on;if(h.classList.contains('is-open')!==on)h.classList.toggle('is-open',on);var bs=document.querySelectorAll('[data-living-diagram-toggle]');for(var i=0;i<bs.length;i++){if(bs[i].classList.contains('is-on')!==on)bs[i].classList.toggle('is-on',on);if(bs[i].getAttribute('aria-pressed')!==String(on))bs[i].setAttribute('aria-pressed',String(on));}var rs=document.querySelectorAll('[data-auto-mode="read"]');for(var j=0;j<rs.length;j++){if(rs[j].classList.contains('is-on')===on)rs[j].classList.toggle('is-on',!on);if(rs[j].getAttribute('aria-pressed')!==String(!on))rs[j].setAttribute('aria-pressed',String(!on));}if(document.body&&document.body.classList.contains('deh-diagram-open')!==on)document.body.classList.toggle('deh-diagram-open',on);}function flip(){if(!(window.__dehDiagramWanted||document.documentElement.classList.contains('deh-boot-diagram')))return;var bs=document.querySelectorAll('[data-living-diagram-toggle]');for(var i=0;i<bs.length;i++){if(!bs[i].classList.contains('is-on'))bs[i].classList.add('is-on');if(bs[i].getAttribute('aria-pressed')!=='true')bs[i].setAttribute('aria-pressed','true');}var rs=document.querySelectorAll('[data-auto-mode="read"]');for(var j=0;j<rs.length;j++){if(rs[j].classList.contains('is-on'))rs[j].classList.remove('is-on');if(rs[j].getAttribute('aria-pressed')!=='false')rs[j].setAttribute('aria-pressed','false');}var h=document.querySelector('[data-living-diagram-host]');if(h){if(h.hidden)h.hidden=false;if(!h.classList.contains('is-open'))h.classList.add('is-open');}if(document.body&&!document.body.classList.contains('deh-diagram-open'))document.body.classList.add('deh-diagram-open');}function queue(){if(!raf)raf=requestAnimationFrame(sync);}window.__dehEnsureDiagramHost=sync;try{new MutationObserver(function(){flip();queue();}).observe(document.documentElement,{childList:true,subtree:true});}catch(e){}document.addEventListener('DOMContentLoaded',queue);})();document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target:null;if(!t)return;var b=t.closest('[data-living-diagram-toggle]');var r=b?null:t.closest('[data-auto-mode="read"]');if(!b&&!r)return;if(document.querySelector('[data-auto-story-init]')||document.querySelector('[data-living-diagram-host] .ld')||(b||r).closest('[data-ds-mode-init]'))return;var on=b?!(window.__dehDiagramWanted||document.documentElement.classList.contains('deh-boot-diagram')||b.getAttribute('aria-pressed')==='true'||b.classList.contains('is-on')):false;window.__dehDiagramWanted=on;try{var u2=new URL(location.href);u2.searchParams.delete('mode');if(on)u2.searchParams.set('diagram','1');else{u2.searchParams.delete('diagram');u2.searchParams.delete('chapter');if(/^#chapter-\d+$/.test(u2.hash))u2.hash='';}history.replaceState(null,'',u2);}catch(err){}document.documentElement.classList.toggle('deh-boot-diagram',on);var bs=document.querySelectorAll('[data-living-diagram-toggle]');for(var i=0;i<bs.length;i++){bs[i].classList.toggle('is-on',on);bs[i].setAttribute('aria-pressed',on?'true':'false');}var rs=document.querySelectorAll('[data-auto-mode="read"]');for(var j=0;j<rs.length;j++){rs[j].classList.toggle('is-on',!on);rs[j].setAttribute('aria-pressed',String(!on));}var h=document.querySelector('[data-living-diagram-host]');if(h){var anchor=null;if(!on&&!h.hidden){var hr=h.getBoundingClientRect();var hs=document.querySelectorAll('[data-auto-story-heading],.ds-chapter');for(var k=0;k<hs.length;k++){var top=hs[k].getBoundingClientRect().top;if(top<hr.bottom-2)continue;if(hr.top<0)anchor={el:hs[k],top:top};break;}}h.hidden=!on;h.classList.toggle('is-open',on);if(anchor){var d=anchor.el.getBoundingClientRect().top-anchor.top;if(Math.abs(d)>1)scrollBy({top:d,behavior:'instant'});}}if(document.body)document.body.classList.toggle('deh-diagram-open',on);if(window.__dehEnsureDiagramHost)window.__dehEnsureDiagramHost();},true);document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target:null;if(!t)return;var r=t.closest('[data-inline-replay]');var z=r?null:t.closest('[data-inline-zoom]');if(!r&&!z)return;if(document.querySelector('[data-auto-story-init]'))return;var btn=r||z;var all=document.querySelectorAll(r?'[data-inline-replay]':'[data-inline-zoom]');window.__dehStageTap={action:r?'replay':'zoom',index:[].indexOf.call(all,btn)};btn.textContent=r?'\u21bb Replaying\u2026':'\u2922 Opening\u2026';},true);document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target:null;if(t&&t.closest('[data-deh-theme-toggle]')&&navigator.vibrate)try{navigator.vibrate(10);}catch(err){}});</script>`;
// Parser script emitted immediately after the Read + Diagram shell
// (mode bar + diagram host) in article bodies: flips the baked
// shell to final Diagram DOM state (is-on/aria/is-open, Read stays
// pressed) before the rest of the article parses/paints, so a
// deeplinked diagram never flashes closed. It is NOT sufficient
// alone: the parser can yield for a rendering update between the
// flagship ds-mode bar and this script (one unpressed control frame
// on mobile, host not yet parsed), so the head bootstrap's
// MutationObserver flip() also runs as a microtask the moment the
// toggle is inserted — before any rAF/paint — and this script is
// the belt-and-braces host opener. Head bootstrap set
// html.deh-boot-diagram; CSS reserves host geometry. Legacy
// ?mode=story degrades to Read in the head bootstrap (no Story
// mode, no stored preference).
const DIAGRAM_BOOT_SCRIPT_HTML = `<script data-deh-boot-shell>(function(){try{if(!document.documentElement.classList.contains('deh-boot-diagram'))return;var ts=document.querySelectorAll('[data-living-diagram-toggle]');for(var j=0;j<ts.length;j++){ts[j].classList.add('is-on');ts[j].setAttribute('aria-pressed','true');}var rs=document.querySelectorAll('[data-auto-mode="read"]');for(var k=0;k<rs.length;k++){rs[k].classList.remove('is-on');rs[k].setAttribute('aria-pressed','false');}var host=document.querySelector('[data-living-diagram-host]');if(host){host.hidden=false;host.classList.add('is-open');}if(document.body)document.body.classList.add('deh-diagram-open');}catch(e){}})();</script>`;
const THEME_TOGGLE_HTML = `<button type="button" class="deh-theme-toggle" data-deh-theme-toggle aria-label="Switch to dark mode" aria-pressed="false" title="Dark mode"><svg class="deh-icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg><svg class="deh-icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg></button>`;
const COFFEE_LINK_HTML = `<a class="deh-coffee-link deh-coffee-shell" href="/support/" aria-label="Buy me a coffee — support DataEngineer Hub" title="Support DataEngineer Hub"><svg class="deh-coffee-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="deh-coffee-steam deh-coffee-steam-a" d="M8 2.5c0 1-1 1.4-1 2.5"/><path class="deh-coffee-steam deh-coffee-steam-b" d="M12 2.5c0 1-1 1.4-1 2.5"/><g class="deh-coffee-cup"><path d="M4 9h13v5a5 5 0 0 1-5 5h-3a5 5 0 0 1-5-5V9Z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M4 21h14"/></g></svg></a>`;
const COFFEE_CSS = `.deh-coffee-shell{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;flex:0 0 auto;margin-left:4px;border-radius:8px;color:#B4441F;text-decoration:none}.deh-coffee-shell:hover{color:#9C3A1A}.deh-coffee-shell:focus-visible{outline:2px solid #B4441F;outline-offset:2px}.deh-coffee-shell svg{width:20px;height:20px}.deh-coffee-steam{opacity:0;animation:deh-coffee-steam 1.6s ease-out 3}.deh-coffee-steam-b{animation-delay:.35s}.deh-coffee-link:hover .deh-coffee-steam,.deh-coffee-link:focus-visible .deh-coffee-steam{animation:deh-coffee-steam 1.6s ease-out 2}.deh-coffee-link:hover .deh-coffee-cup{animation:deh-coffee-wiggle .5s ease-in-out 1;transform-origin:50% 80%}@keyframes deh-coffee-steam{0%{opacity:0;transform:translateY(1.5px)}35%{opacity:.9}100%{opacity:0;transform:translateY(-2.5px)}}@keyframes deh-coffee-wiggle{0%,100%{transform:rotate(0)}30%{transform:rotate(-4deg)}65%{transform:rotate(3deg)}}@media (prefers-reduced-motion:reduce){.deh-coffee-steam,.deh-coffee-link:hover .deh-coffee-steam,.deh-coffee-link:hover .deh-coffee-cup{animation:none!important;opacity:0}}`;

// Desktop Editorial Wide (Option A + code breakout, 24 Dec 2026): SSG
// mirror of the React .deh-frame layer in src/index.css / index.html.
// Additive >=1024px only; appended after nav/hybrid/interview CSS so
// the frame wins over the old 80rem/900px/1180px/1160px/1120px caps.
const DESKTOP_FRAME_CSS = `
      @media (min-width: 1024px) {
        body { font-size: 18px; }
        .site-nav { padding: 0; }
        .site-nav-inner { max-width: 1400px; padding-left: 40px; padding-right: 40px; }
        .site-footer { max-width: 1400px; padding-left: 40px; padding-right: 40px; }
        .seo-content { max-width: 1400px !important; margin-left: auto !important; margin-right: auto !important; padding-left: 40px !important; padding-right: 40px !important; }
        .breadcrumb-nav { max-width: 1400px !important; padding-left: 40px !important; padding-right: 40px !important; }
        .hybrid-shell { max-width: 1400px; padding-left: 40px; padding-right: 40px; grid-template-columns: minmax(0, 1fr) 280px; gap: 3.5rem; }
        .hybrid-shell .seo-content { max-width: none !important; padding-left: 0 !important; padding-right: 0 !important; }
        .hybrid-newsletter { max-width: 1304px; text-align: left; padding: 3rem; }
        .hybrid-news-title, .hybrid-news-copy { margin-left: 0; }
        .u2-ladder ol { display: grid; grid-template-columns: 1fr 1fr; column-gap: 3.5rem; }
        .u2-rung-title { font-size: 24px; }
        .hybrid-tool-grid { grid-template-columns: repeat(2, 1fr); gap: 1.5rem; }
        .hybrid-tool-card h3 { font-size: 23px; }
        .hybrid-tool-card p { font-size: 16px !important; }
        /* Article shell: frame wide, prose 42rem centred, code/table
           breakout 784px centred (prose + 96 at 1024-1180). */
        .seo-content > h1, .seo-content .excerpt, .seo-content .article-toc,
        .seo-content .author-bio { max-width: 42rem; margin-left: auto; margin-right: auto; }
        .seo-content .article-body .article-code,
        .seo-content .article-body > pre,
        .seo-content .article-body > table {
          --deh-bo: min(784px, calc(100% + 96px));
          width: var(--deh-bo); max-width: none;
          margin-left: calc((100% - var(--deh-bo)) / 2);
          margin-right: calc((100% - var(--deh-bo)) / 2);
        }
        .seo-content .article-body .article-code { background: #1E1B17; border-color: #464139; }
        .seo-content .article-body .article-code-bar { background: #26231E; border-bottom: 1px solid #464139; padding: 0.6rem 1rem; }
        .seo-content pre { background: #1E1B17 !important; border: 1px solid #464139; font-size: 0.875rem; }
        html.dark .seo-content .article-body, html.dark .seo-content .article-body p,
        html.dark .seo-content .article-body li { color: #D8D1C4; }
        html.dark .seo-content .article-body strong { font-weight: 600; }
        ins.adsbygoogle { max-width: 100%; overflow: hidden; }
      }
      @media (min-width: 1181px) {
        .seo-content .article-body .article-code,
        .seo-content .article-body > pre,
        .seo-content .article-body > table { --deh-bo: min(784px, calc(100% + 144px)); }
      }
      @media (min-width: 1280px) {
        .site-nav-inner, .site-footer, .hybrid-shell { padding-left: 48px; padding-right: 48px; }
        .seo-content, .breadcrumb-nav { padding-left: 48px !important; padding-right: 48px !important; }
        .hybrid-shell .seo-content { padding-left: 0 !important; padding-right: 0 !important; }
        .hybrid-tool-grid { grid-template-columns: repeat(3, 1fr); }
        .u2-rung-title { font-size: 30px; }
      }
      @media (min-width: 1920px) {
        .site-nav-inner, .site-footer, .hybrid-shell { padding-left: 64px; padding-right: 64px; }
        .seo-content, .breadcrumb-nav { padding-left: 64px !important; padding-right: 64px !important; }
        .hybrid-shell .seo-content { padding-left: 0 !important; padding-right: 0 !important; }
      }
`;

// Theme vars + shell UX CSS mirrored from src/index.css / index.html:
// legacy/accent/status ramps flip in html.dark (practice headings readable),
// consent banner dark contrast + body reserve, mobile-only Weekly/Sections
// nav links. Keep in sync with index.html and src/index.css.
const THEME_VARS_CSS = `:root {
  --deh-paper: #FAF8F4;
  --deh-header-border: #1B1A17;
  --deh-legacy-50: 27 26 23; /* #1B1A17 */
  --deh-legacy-100: 36 34 30; /* #24221E */
  --deh-legacy-200: 47 44 39; /* #2F2C27 */
  --deh-legacy-300: 63 59 53; /* #3F3B35 */
  --deh-legacy-400: 94 88 79; /* #5E584F */
  --deh-legacy-500: 102 95 82; /* #665F52 */
  --deh-legacy-600: 184 176 162; /* #B8B0A2 */
  --deh-legacy-700: 220 213 200; /* #DCD5C8 */
  --deh-legacy-800: 239 234 225; /* #EFEAE1 */
  --deh-legacy-900: 246 242 235; /* #F6F2EB */
  --deh-legacy-950: 250 248 244; /* #FAF8F4 */
  --deh-accent-50: 74 28 13; /* #4A1C0D */
  --deh-accent-100: 99 37 17; /* #632511 */
  --deh-accent-200: 127 47 21; /* #7F2F15 */
  --deh-accent-300: 156 58 26; /* #9C3A1A */
  --deh-accent-400: 180 68 31; /* #B4441F */
  --deh-accent-500: 226 164 135; /* #E2A487 */
  --deh-accent-600: 240 198 178; /* #F0C6B2 */
  --deh-accent-700: 243 213 198; /* #F3D5C6 */
  --deh-accent-800: 248 228 217; /* #F8E4D9 */
  --deh-accent-900: 252 244 239; /* #FCF4EF */
  --deh-accent-950: 253 247 243; /* #FDF7F3 */
  --deh-status-red-50: 69 10 10; --deh-status-red-100: 127 29 29; --deh-status-red-200: 153 27 27; --deh-status-red-300: 185 28 28; --deh-status-red-400: 220 38 38; --deh-status-red-500: 239 68 68; --deh-status-red-600: 248 113 113; --deh-status-red-700: 252 165 165; --deh-status-red-800: 254 202 202; --deh-status-red-900: 254 226 226; --deh-status-red-950: 254 242 242;
  --deh-status-rose-50: 76 5 25; --deh-status-rose-100: 136 19 55; --deh-status-rose-200: 159 18 57; --deh-status-rose-300: 190 18 60; --deh-status-rose-400: 225 29 72; --deh-status-rose-500: 244 63 94; --deh-status-rose-600: 251 113 133; --deh-status-rose-700: 253 164 175; --deh-status-rose-800: 254 205 211; --deh-status-rose-900: 255 228 230; --deh-status-rose-950: 255 241 242;
  --deh-status-orange-50: 67 20 7; --deh-status-orange-100: 124 45 18; --deh-status-orange-200: 154 52 18; --deh-status-orange-300: 194 65 12; --deh-status-orange-400: 234 88 12; --deh-status-orange-500: 249 115 22; --deh-status-orange-600: 251 146 60; --deh-status-orange-700: 253 186 116; --deh-status-orange-800: 254 215 170; --deh-status-orange-900: 255 237 213; --deh-status-orange-950: 255 247 237;
  --deh-status-amber-50: 69 26 3; --deh-status-amber-100: 120 53 15; --deh-status-amber-200: 146 64 14; --deh-status-amber-300: 180 83 9; --deh-status-amber-400: 217 119 6; --deh-status-amber-500: 245 158 11; --deh-status-amber-600: 251 191 36; --deh-status-amber-700: 252 211 77; --deh-status-amber-800: 253 230 138; --deh-status-amber-900: 254 243 199; --deh-status-amber-950: 255 251 235;
  --deh-status-yellow-50: 66 32 6; --deh-status-yellow-100: 113 63 18; --deh-status-yellow-200: 133 77 14; --deh-status-yellow-300: 161 98 7; --deh-status-yellow-400: 202 138 4; --deh-status-yellow-500: 234 179 8; --deh-status-yellow-600: 250 204 21; --deh-status-yellow-700: 253 224 71; --deh-status-yellow-800: 254 240 138; --deh-status-yellow-900: 254 249 195; --deh-status-yellow-950: 254 252 232;
  --deh-status-lime-50: 26 46 5; --deh-status-lime-100: 54 83 20; --deh-status-lime-200: 63 98 18; --deh-status-lime-300: 77 124 15; --deh-status-lime-400: 101 163 13; --deh-status-lime-500: 132 204 22; --deh-status-lime-600: 163 230 53; --deh-status-lime-700: 190 242 100; --deh-status-lime-800: 217 249 157; --deh-status-lime-900: 236 252 203; --deh-status-lime-950: 247 254 231;
  --deh-status-green-50: 5 46 22; --deh-status-green-100: 20 83 45; --deh-status-green-200: 22 101 52; --deh-status-green-300: 21 128 61; --deh-status-green-400: 22 163 74; --deh-status-green-500: 34 197 94; --deh-status-green-600: 74 222 128; --deh-status-green-700: 134 239 172; --deh-status-green-800: 187 247 208; --deh-status-green-900: 220 252 231; --deh-status-green-950: 240 253 244;
  --deh-status-emerald-50: 2 44 34; --deh-status-emerald-100: 6 78 59; --deh-status-emerald-200: 6 95 70; --deh-status-emerald-300: 4 120 87; --deh-status-emerald-400: 5 150 105; --deh-status-emerald-500: 16 185 129; --deh-status-emerald-600: 52 211 153; --deh-status-emerald-700: 110 231 183; --deh-status-emerald-800: 167 243 208; --deh-status-emerald-900: 209 250 229; --deh-status-emerald-950: 236 253 245;
  --deh-status-teal-50: 4 47 46; --deh-status-teal-100: 19 78 74; --deh-status-teal-200: 17 94 89; --deh-status-teal-300: 15 118 110; --deh-status-teal-400: 13 148 136; --deh-status-teal-500: 20 184 166; --deh-status-teal-600: 45 212 191; --deh-status-teal-700: 94 234 212; --deh-status-teal-800: 153 246 228; --deh-status-teal-900: 204 251 241; --deh-status-teal-950: 240 253 250;
  --deh-status-cyan-50: 8 51 68; --deh-status-cyan-100: 22 78 99; --deh-status-cyan-200: 21 94 117; --deh-status-cyan-300: 14 116 144; --deh-status-cyan-400: 8 145 178; --deh-status-cyan-500: 6 182 212; --deh-status-cyan-600: 34 211 238; --deh-status-cyan-700: 103 232 249; --deh-status-cyan-800: 165 243 252; --deh-status-cyan-900: 207 250 254; --deh-status-cyan-950: 236 254 255;
}
html.dark {
  --deh-paper: #161411;
  --deh-header-border: #3A352E;
  --deh-legacy-50: 246 241 232; /* #F6F1E8 */
  --deh-legacy-100: 241 235 226; /* #F1EBE2 */
  --deh-legacy-200: 228 222 211; /* #E4DED3 */
  --deh-legacy-300: 216 209 196; /* #D8D1C4 */
  --deh-legacy-400: 184 176 162; /* #B8B0A2 */
  --deh-legacy-500: 154 146 132; /* #9A9284 */
  --deh-legacy-600: 90 83 72; /* #5A5348 */
  --deh-legacy-700: 58 53 46; /* #3A352E */
  --deh-legacy-800: 34 31 26; /* #221F1A */
  --deh-legacy-900: 30 27 22; /* #1E1B16 */
  --deh-legacy-950: 22 20 17; /* #161411 */
  --deh-accent-50: 248 228 217; /* #F8E4D9 */
  --deh-accent-100: 240 198 178; /* #F0C6B2 */
  --deh-accent-200: 226 164 135; /* #E2A487 */
  --deh-accent-300: 240 168 130; /* #F0A882 */
  --deh-accent-400: 232 147 111; /* #E8936F */
  --deh-accent-500: 180 68 31; /* #B4441F */
  --deh-accent-600: 156 58 26; /* #9C3A1A */
  --deh-accent-700: 127 47 21; /* #7F2F15 */
  --deh-accent-800: 99 37 17; /* #632511 */
  --deh-accent-900: 58 30 18; /* #3A1E12 */
  --deh-accent-950: 46 17 8; /* #2E1108 */
  --deh-status-red-50: 254 242 242; --deh-status-red-100: 254 226 226; --deh-status-red-200: 254 202 202; --deh-status-red-300: 252 165 165; --deh-status-red-400: 248 113 113; --deh-status-red-500: 239 68 68; --deh-status-red-600: 220 38 38; --deh-status-red-700: 185 28 28; --deh-status-red-800: 153 27 27; --deh-status-red-900: 127 29 29; --deh-status-red-950: 69 10 10;
  --deh-status-rose-50: 255 241 242; --deh-status-rose-100: 255 228 230; --deh-status-rose-200: 254 205 211; --deh-status-rose-300: 253 164 175; --deh-status-rose-400: 251 113 133; --deh-status-rose-500: 244 63 94; --deh-status-rose-600: 225 29 72; --deh-status-rose-700: 190 18 60; --deh-status-rose-800: 159 18 57; --deh-status-rose-900: 136 19 55; --deh-status-rose-950: 76 5 25;
  --deh-status-orange-50: 255 247 237; --deh-status-orange-100: 255 237 213; --deh-status-orange-200: 254 215 170; --deh-status-orange-300: 253 186 116; --deh-status-orange-400: 251 146 60; --deh-status-orange-500: 249 115 22; --deh-status-orange-600: 234 88 12; --deh-status-orange-700: 194 65 12; --deh-status-orange-800: 154 52 18; --deh-status-orange-900: 124 45 18; --deh-status-orange-950: 67 20 7;
  --deh-status-amber-50: 255 251 235; --deh-status-amber-100: 254 243 199; --deh-status-amber-200: 253 230 138; --deh-status-amber-300: 252 211 77; --deh-status-amber-400: 251 191 36; --deh-status-amber-500: 245 158 11; --deh-status-amber-600: 217 119 6; --deh-status-amber-700: 180 83 9; --deh-status-amber-800: 146 64 14; --deh-status-amber-900: 120 53 15; --deh-status-amber-950: 69 26 3;
  --deh-status-yellow-50: 254 252 232; --deh-status-yellow-100: 254 249 195; --deh-status-yellow-200: 254 240 138; --deh-status-yellow-300: 253 224 71; --deh-status-yellow-400: 250 204 21; --deh-status-yellow-500: 234 179 8; --deh-status-yellow-600: 202 138 4; --deh-status-yellow-700: 161 98 7; --deh-status-yellow-800: 133 77 14; --deh-status-yellow-900: 113 63 18; --deh-status-yellow-950: 66 32 6;
  --deh-status-lime-50: 247 254 231; --deh-status-lime-100: 236 252 203; --deh-status-lime-200: 217 249 157; --deh-status-lime-300: 190 242 100; --deh-status-lime-400: 163 230 53; --deh-status-lime-500: 132 204 22; --deh-status-lime-600: 101 163 13; --deh-status-lime-700: 77 124 15; --deh-status-lime-800: 63 98 18; --deh-status-lime-900: 54 83 20; --deh-status-lime-950: 26 46 5;
  --deh-status-green-50: 240 253 244; --deh-status-green-100: 220 252 231; --deh-status-green-200: 187 247 208; --deh-status-green-300: 134 239 172; --deh-status-green-400: 74 222 128; --deh-status-green-500: 34 197 94; --deh-status-green-600: 22 163 74; --deh-status-green-700: 21 128 61; --deh-status-green-800: 22 101 52; --deh-status-green-900: 20 83 45; --deh-status-green-950: 5 46 22;
  --deh-status-emerald-50: 236 253 245; --deh-status-emerald-100: 209 250 229; --deh-status-emerald-200: 167 243 208; --deh-status-emerald-300: 110 231 183; --deh-status-emerald-400: 52 211 153; --deh-status-emerald-500: 16 185 129; --deh-status-emerald-600: 5 150 105; --deh-status-emerald-700: 4 120 87; --deh-status-emerald-800: 6 95 70; --deh-status-emerald-900: 6 78 59; --deh-status-emerald-950: 2 44 34;
  --deh-status-teal-50: 240 253 250; --deh-status-teal-100: 204 251 241; --deh-status-teal-200: 153 246 228; --deh-status-teal-300: 94 234 212; --deh-status-teal-400: 45 212 191; --deh-status-teal-500: 20 184 166; --deh-status-teal-600: 13 148 136; --deh-status-teal-700: 15 118 110; --deh-status-teal-800: 17 94 89; --deh-status-teal-900: 19 78 74; --deh-status-teal-950: 4 47 46;
  --deh-status-cyan-50: 236 254 255; --deh-status-cyan-100: 207 250 254; --deh-status-cyan-200: 165 243 252; --deh-status-cyan-300: 103 232 249; --deh-status-cyan-400: 34 211 238; --deh-status-cyan-500: 6 182 212; --deh-status-cyan-600: 8 145 178; --deh-status-cyan-700: 14 116 144; --deh-status-cyan-800: 21 94 117; --deh-status-cyan-900: 22 78 99; --deh-status-cyan-950: 8 51 68;
}
`;
const SHELL_UX_CSS = `
      /* UX7 shell parity: mobile-only Weekly + Sections (React mobile bar
         order: brand, Weekly, toggle; no dead search/menu buttons pre-
         hydration — Sections is a working anchor). Hidden >=1024px where
         the desktop link list shows. */
      .deh-mobile-nav { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; }
      .deh-mobile-nav a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 10px; font-size: 13.5px; font-weight: 600; text-decoration: none; white-space: nowrap; }
      .deh-mobile-nav .deh-mobile-weekly { background: #B4441F; color: #FAF8F4; border-radius: 6px; }
      .deh-mobile-nav .deh-mobile-weekly:hover { background: #9C3A1A; }
      .deh-mobile-nav .deh-mobile-sections { color: #33302B; }
      html.dark .deh-mobile-nav .deh-mobile-sections { color: #F1EBE2; }
      @media (min-width: 1024px) { .deh-mobile-nav { display: none; } }
      /* Consent banner dark contrast + footer clearance (mirrors
         index.html; SSG shells get the React fallback banner, which shares
         the deh-need-consent body reserve). */
      html.deh-need-consent body { padding-bottom: var(--deh-consent-h, 60px); }
      @media (max-width: 640px) { html.deh-need-consent body { padding-bottom: var(--deh-consent-h, 132px); } }
      html.deh-need-consent body:has(.deh-reader-status) { padding-bottom: calc(var(--deh-consent-h, 60px) + var(--deh-reader-status-h, 52px) + env(safe-area-inset-bottom, 0px)); }
      @media (max-width: 640px) { html.deh-need-consent body:has(.deh-reader-status) { padding-bottom: calc(var(--deh-consent-h, 132px) + var(--deh-reader-status-h, 52px) + env(safe-area-inset-bottom, 0px)); } }
      html { background: var(--deh-paper, #FAF8F4); }
      html.dark { background: var(--deh-paper, #161411); }
      html.dark #deh-cookie-banner .deh-cookie-card { background: #1C1A16; border-top-color: #3A352E; color: #F1EBE2; }
      html.dark #deh-cookie-banner p { color: #F1EBE2; }
      html.dark #deh-cookie-banner a { color: #E8936F; }
      html.dark #deh-cookie-banner [data-consent="decline"] { color: #F1EBE2; border-color: #5A5348; }
      html.dark #deh-cookie-banner [data-consent="accept"] { background: #F6F1E8; border-color: #F6F1E8; color: #161411; }
      @media (max-width: 1023px) { .site-nav-links { display: none !important; } }
      /* Motion system shell subset (A+B+C): final state is the static
         state; React CSS (motion/query-motion/ambient) enhances. */
      .deh-skel{display:grid;gap:12px;min-height:180px;visibility:hidden}
      .deh-skel.is-long{visibility:visible}
      /* Tier1 story-lite (SSG mirror): [data-story] units ship in their
         final state — no-JS/crawler/print rendering is complete and
         identical. Enhancement JS may add .story-armed ONLY to units
         still below the fold (query-motion arming contract), then
         .story-in on intersect; --story-i is an optional stagger index
         the JS may set. Transform/opacity only, CLS 0. Kinds: hero,
         lead, section, table, steps, faq, related, ladder, index,
         newsletter. */
      [data-story]{opacity:1;transform:none}
      [data-story].story-armed{opacity:0;transform:translateY(14px)}
      [data-story="hero"].story-armed{transform:translateY(10px)}
      [data-story].story-armed.story-in{opacity:1;transform:none;transition:opacity .55s cubic-bezier(.22,1,.36,1),transform .55s cubic-bezier(.22,1,.36,1);transition-delay:calc(var(--story-i,0)*70ms)}
      [data-story="table"].story-armed tbody tr{opacity:0}
      [data-story="table"].story-armed.story-in tbody tr{animation:deh-story-row .45s cubic-bezier(.22,1,.36,1) both;animation-delay:calc(var(--story-i,0)*60ms)}
      @keyframes deh-story-row{from{opacity:0;transform:translateY(8px)}}
      @media (prefers-reduced-motion:reduce){[data-story].story-armed,[data-story="table"].story-armed tbody tr{opacity:1!important;transform:none!important;transition:none!important;animation:none!important}}
      @media print{[data-story].story-armed,[data-story="table"].story-armed tbody tr{opacity:1!important;transform:none!important;transition:none!important;animation:none!important}}
      /* H2 story spine mirror (src/story-lite.css): chapter kickers +
         beats ship final-state in static HTML, identical to React. */
      .article-chapter-kicker{display:flex;align-items:center;flex-wrap:wrap;gap:.35rem .7rem;margin:2.6rem 0 .55rem;font-family:monospace;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--deh-ink-faint,#7A7264)}
      .article-chapter-label{color:#B4441F;font-weight:600}
      .article-chapter-ticks{display:inline-flex;gap:3px;min-width:0}
      .article-chapter-ticks i{display:block;width:14px;height:3px;flex:1 1 3px;background:var(--deh-paper-500,#D8D0BE)}
      .article-chapter-ticks i.is-done{background:#B4441F}
      .article-chapter-artifacts{border:1px solid var(--deh-paper-500,#D8D0BE);border-radius:999px;padding:.12rem .55rem;letter-spacing:.04em;text-transform:none;color:var(--deh-ink-soft,#4A453C)}
      .article-story-chip{display:inline-block;border:1px solid #B4441F;border-radius:999px;padding:.12rem .55rem;font-family:monospace;font-size:11px;letter-spacing:.04em;color:#B4441F;text-decoration:none;text-transform:none}
      .article-story-beats{margin:0 0 1.75rem;border-top:2px solid var(--deh-ink,#1B1A17);border-bottom:1px solid var(--deh-paper-500,#D8D0BE);padding:.9rem 0 1rem}
      .article-story-beats-kicker{margin:0 0 .8rem;font-family:monospace;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#B4441F}
      .article-story-beats-list{list-style:none;margin:0;padding:0;display:grid;gap:.9rem}
      @media (min-width:40rem){.article-story-beats-list{grid-template-columns:1fr 1fr;column-gap:2rem}}
      .article-story-beat{display:block;text-decoration:none;color:inherit;border-left:2px solid var(--deh-paper-500,#D8D0BE);padding-left:.8rem}
      .article-story-beat-chapter{display:block;font-family:monospace;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#B4441F}
      .article-story-beat-heading{display:block;margin-top:.2rem;font-family:Georgia,serif;font-size:17px;font-weight:600;line-height:1.3;color:var(--deh-ink,#1B1A17)}
      .article-story-beat-sentence{display:block;margin-top:.25rem;font-size:14px;line-height:1.5;color:var(--deh-ink-muted,#5E584F)}
      .article-story-beat .article-story-chip{margin-top:.45rem}
      .article-story-all{margin-top:1rem}
      .article-story-all summary{cursor:pointer;font-family:monospace;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--deh-ink-soft,#4A453C);padding:.35rem 0;min-height:44px}
      .article-story-all .article-toc-strip-list{list-style:none;margin:.4rem 0 0;padding:0}
      .article-story-all .article-toc-strip-list a{display:flex;align-items:baseline;gap:.55rem;padding:.4rem 0 .4rem .75rem;color:var(--deh-ink-faint,#7A7264);text-decoration:none}
      /* Read + Diagram shell critical mirror (src/auto-story.css):
         mode bar + diagram host + inline stages, final geometry
         pre-hydration (CLS 0). Legacy guard: a cached companion
         aside / Story button from pre-removal HTML never paints. */
      aside.auto-story,[data-auto-mode="story"],.ds-mode [data-ds-mode="story"]{display:none!important}
      .auto-mode-bar{display:none;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 18px;position:relative;z-index:31;pointer-events:auto;scroll-margin-top:76px}
      html.js .auto-mode-bar{display:flex}
      .auto-mode-bar button{border:1px solid var(--deh-paper-500,#ddd5c6);background:var(--deh-paper-50,#fff);color:var(--deh-ink,#1b1a17);border-radius:999px;padding:7px 16px;font-family:inherit;font-size:13px;font-weight:600;line-height:1;cursor:pointer;min-height:44px}
      .auto-mode-bar button.is-on,html.deh-boot-diagram .auto-mode-bar [data-living-diagram-toggle]{background:#a63d17;border-color:#a63d17;color:#fff}
       html.deh-boot-diagram .auto-mode-bar [data-auto-mode="read"].is-on{background:var(--deh-paper-50,#fff);border-color:var(--deh-paper-500,#ddd5c6);color:var(--deh-ink,#1b1a17)}
      .auto-mode-hint{font-size:12px;color:var(--deh-ink-muted,#5E584F)}
      .living-diagram-host{display:none}
      .living-diagram-host.is-open{display:block;margin:0 0 18px}
      .inline-stage-bar{display:flex;align-items:center;gap:8px;flex-wrap:nowrap;box-sizing:border-box;width:100%;max-width:100%;min-width:0;margin:1.6em 0 0;padding:7px 12px;border:1px solid #1c1917;border-bottom:0;border-radius:14px 14px 0 0;background:#1c1917;color:#fff;font-family:monospace;font-size:11px;font-weight:700;line-height:1.4;letter-spacing:.08em;text-transform:uppercase}
      .inline-stage-bar .inline-stage-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .inline-stage-bar button{flex:none;height:44px;min-height:44px;margin-left:auto;padding:0 10px;border:1px solid rgba(255,255,255,.45);border-radius:999px;background:transparent;color:#fff;font-family:inherit;font-size:11px;font-weight:600;line-height:1.2;cursor:pointer;text-transform:none;letter-spacing:0}
      .inline-stage-bar button+button{margin-left:0}
      html:not(.js) .inline-stage-bar button{display:none}
      .inline-stage,[data-inline-stage]{box-sizing:border-box;width:100%!important;max-width:100%!important;min-width:0!important;margin-left:0!important;margin-right:0!important;border:1px solid var(--deh-paper-500,#e3dacb);border-radius:14px;padding:14px 16px;background:var(--deh-paper-50,#fffdf8);color:var(--deh-ink,#1B1A17);overflow-x:auto}
      figure.inline-stage.article-code,figure[data-inline-stage].article-code{padding:0;overflow:hidden}
      table[data-inline-stage]{display:block;overflow-x:auto}
      [data-inline-stage] img,[data-inline-stage] svg{max-width:100%!important;height:auto}
      .inline-stage-bar+.inline-stage,.inline-stage-bar+[data-inline-stage]{margin-top:0!important;border-radius:0 0 14px 14px}
      ul.inline-stage,ol.inline-stage{padding-left:2.2rem}
      .inline-beat,[data-inline-beat]{display:none!important}
      @media(max-width:640px){.inline-stage table,[data-inline-stage] table{display:table;width:100%!important;min-width:0!important;table-layout:fixed;overflow-x:visible}table.inline-stage,table[data-inline-stage]{overflow-x:visible}table.inline-stage th,table.inline-stage td,table[data-inline-stage] th,table[data-inline-stage] td,.inline-stage table th,.inline-stage table td,[data-inline-stage] table th,[data-inline-stage] table td{min-width:0!important;padding:8px;overflow-wrap:anywhere}}
      [data-auto-story-heading]{scroll-margin-top:96px}
      /* Diagram host boot reserve: empty host reserves final height;
         filled/closed host is engine-governed. */
      .living-diagram-host{--deh-diagram-reserve:886px}
      @media(max-width:640px){.living-diagram-host{--deh-diagram-reserve:1005px}}
      body .living-diagram-host.is-open:empty,html.deh-boot-diagram body .living-diagram-host:empty{display:block;margin:0 0 18px;min-height:var(--deh-diagram-reserve)}
      /* Flagship ds-mode critical + diagram boot pressed state (React
         mounts it; bundle scrolly.css may lag first paint on SPA hops).
         Diagram is the second button now — keyed by attribute, never
         nth-child, so it cannot be mistaken for the removed Story. */
      .ds-mode{display:flex;align-items:center;gap:6px;margin:14px 0 4px;flex-wrap:wrap;scroll-margin-top:76px;position:relative;z-index:29}
      .ds-mode button{border:1px solid var(--deh-paper-500,#e4ded3);background:transparent;color:inherit;border-radius:999px;padding:7px 16px;font-family:inherit;font-size:13px;font-weight:600;line-height:1;cursor:pointer;min-height:44px}
      .ds-mode button.is-on{background:#a63d17;border-color:#a63d17;color:#fff}
      .ds-mode-hint{font-size:12px;opacity:.65}
      html.deh-boot-diagram .ds-mode [data-living-diagram-toggle],.ds-tools [data-living-diagram-toggle].is-on,html.deh-boot-diagram .ds-tools [data-living-diagram-toggle]{background:#a63d17;border-color:#a63d17;color:#fff}html.deh-boot-diagram .ds-mode [data-auto-mode="read"].is-on{background:transparent;border-color:#e4ded3;color:inherit}
      /* Inline stages print/focus final state + coarse tap targets. */
      .inline-stage:focus-within,.inline-stage:focus-within tbody tr,.inline-stage:focus-within li{opacity:1!important;transform:none!important;transition:none!important;animation:none!important}
      @media print{.auto-mode-bar,.living-diagram-host{display:none!important}.inline-stage,.inline-stage tbody tr,.inline-stage li{opacity:1!important;transform:none!important;transition:none!important;animation:none!important}.inline-stage-bar button{display:none!important}}
      @media(pointer:coarse){.inline-stage-bar button{height:44px;min-height:44px;padding:0 14px}.auto-mode-bar button,.ds-mode button{min-height:44px}}
`;
// Option C Magazine (25 Dec 2026): src/magazine.css inlined whole into
// the static article shell (scrolly.css precedent — one source, no
// drift). It must land AFTER the divergent .seo-content type rules in
// generateFullArticleHTML so magazine wins on equal specificity even
// before the production bundle (which also carries it, via main.jsx)
// is considered. --font-* fallbacks: the bundle defines them, but the
// shell must still set serif/sans if the bundle link is absent.
const MAGAZINE_CSS = (() => {
  try {
    const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'magazine.css'), 'utf-8');
    return ".deh-mag{--font-serif:'Source Serif 4',Georgia,Cambria,serif;--font-sans:'IBM Plex Sans',ui-sans-serif,system-ui,sans-serif}\n" + css;
  } catch (err) {
    console.warn(`⚠️ [magazine] magazine.css unreadable (${err.message}); static articles ship without magazine rules`);
    return '';
  }
})();
const MOBILE_NAV_HTML = `<span class="deh-mobile-nav"><a class="deh-mobile-weekly" href="https://dataengineerhub.blog/weekly/" aria-label="Data Stack Weekly digest" title="Data Stack Weekly">Weekly</a><a class="deh-mobile-sections" href="https://dataengineerhub.blog/#sections">Sections</a></span>`;

// Emitted in the <head> of every static page. EU/UK/EEA region defaults to
// denied (GDPR); rest-of-world (incl. US where AdSense crawler operates)
// defaults to granted so Googlebot-AdSense can verify ad code without a banner.
// Mirrors index.html and CookieConsent.jsx — keep them in sync.
// ============================================================================
const CONSENT_MODE_V2_HTML = `    <!-- Google Consent Mode v2: region-gated. Rest-of-world granted; EU/EEA denied. -->
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      // Global default: granted (rest of world, including US where AdSense crawler operates)
      gtag('consent', 'default', {
        'ad_storage': 'granted',
        'ad_user_data': 'granted',
        'ad_personalization': 'granted',
        'analytics_storage': 'granted',
        'functionality_storage': 'granted',
        'personalization_storage': 'granted',
        'security_storage': 'granted',
        'wait_for_update': 500
      });
      // Region-scoped override: EU/UK/EEA denied by default until user consents via banner
      gtag('consent', 'default', {
        'ad_storage': 'denied',
        'ad_user_data': 'denied',
        'ad_personalization': 'denied',
        'analytics_storage': 'denied',
        'functionality_storage': 'denied',
        'personalization_storage': 'denied',
        'security_storage': 'granted',
        'wait_for_update': 500,
        'region': ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','GB','IS','LI','NO','CH']
      });
    </script>` + '\n' + THEME_BOOTSTRAP_HTML + '\n' + MOTION_BOOTSTRAP_HTML + '\n    <script>(function(){try{if(!localStorage.getItem(\'cookie_consent\'))document.documentElement.classList.add(\'deh-need-consent\');}catch(e){document.documentElement.classList.add(\'deh-need-consent\');}})();</script>';

// Shared <head> assets every SSG shell must carry: consent mode, the
// AdSense loader, favicon/apple icon, web-app manifest and theme colour.
// Guide (how-to/errors/reference) and concepts templates omitted this
// block entirely — 694 indexable pages shipped with no manifest link and
// no AdSense loader while the other ~1,600 pages had both (24 Dec 2026
// crawl). Accidental template omission, not a section policy: no comment
// or gate ever singled those sections out, and the React shells for the
// same routes inherit manifest + delayed loader from index.html.
const ADSENSE_LOADER_HTML = `    <script>(function(){var src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_PUBLISHER_ID}';function inject(){var p=location.pathname;if(p.indexOf('/admin')===0||p==='/debug'||p.indexOf('/sponsors/dashboard')===0)return;if(document.querySelector('script[src*="adsbygoogle.js"]'))return;var s=document.createElement('script');s.async=true;s.src=src;s.crossOrigin='anonymous';document.head.appendChild(s);}window.addEventListener('load',function(){if('requestIdleCallback' in window)requestIdleCallback(inject,{timeout:2500});else setTimeout(inject,2500);},{once:true});})();</script>`;
const HEAD_ASSETS_HTML = `    <link rel="dns-prefetch" href="//pagead2.googlesyndication.com">
    <link rel="dns-prefetch" href="//googleads.g.doubleclick.net">
${CONSENT_MODE_V2_HTML}
${ADSENSE_LOADER_HTML}
    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
    <link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">
    <link rel="manifest" href="/manifest.json">
    <meta name="theme-color" content="#EFEAE1">
    <link rel="alternate" type="application/rss+xml" title="DataEngineer Hub RSS Feed" href="https://dataengineerhub.blog/rss.xml" />
`;

// SEO overrides for CTR-optimized titles and descriptions
import seoOverrides, { getSEOOverride, getDisplayTitle } from '../src/data/seoOverrides.js';
import { THIN_TAG_SLUGS, MIN_INDEXABLE_TAG_COUNT, MIN_INDEXABLE_CATEGORY_COUNT, MIN_INDEXABLE_WORD_COUNT } from '../src/data/thinTags.js';
import { rewriteRepoDraftLinks } from '../src/utils/repoDraftLinks.js';
import { guestPromoHost } from '../src/utils/guestDisclosure.js';
import { cleanGuestArticleLinks, cleanGuestAuthorUrl, isFirstPartyFollowHref } from '../src/utils/guestLinkPolicy.js';
import { TOOLS as CATALOG_TOOLS, TOOL_DOMAINS as CATALOG_DOMAINS, TOOL_STAGES as CATALOG_STAGES, getToolsHubFaqs } from '../src/data/toolsCatalog.js';
import { TOOL_FACETS, toolFacetLabel } from '../src/data/toolFacets.js';
import { CHEATSHEET_FACETS, cheatsheetFacetLabel } from '../src/data/cheatsheetFacets.js';
import { isAdSenseNoindexPath, isReviewAllowlistedTool, isReviewAllowlistedCheatsheet, ADSENSE_REVIEW_ROBOTS, ADSENSE_INDEX_ROBOTS, ADSENSE_GATE_VERSION, ADSENSE_REVIEW_MODE, getCheatsheetIndexableWordCount, countIndexableWords } from '../src/data/adsenseQualityGate.js';
import { pruneSitemaps } from './pruneSitemapNoindex.js';
import { isListableArticle } from '../src/data/listingHoldouts.js';
import { HOOKS as CONCEPT_HOOKS, GROUP_META as CONCEPT_GROUP_META, groupAnchor as conceptGroupAnchor, resolveNode as resolveConceptNode } from '../src/components/concepts/atlasData.js';
import { buildLinkGraph, groupLinks } from '../src/lib/pseo/relatedLinks.js';
import { HOWTO_ERRORS_LINKS } from '../src/data/pseo/howtoErrorsLinks.js';
import { curatedLinksFor, groupCuratedLinks, mergeCuratedRelated } from '../src/lib/internalLinks.js';
import { ladderRungs } from '../src/lib/nextStepLadder.js';
import { reorderConceptHtml, canonicalTableHTML, modelStripHTML, ladderHTML, topUpRungs, errorVerifyText, HUB_STANDFIRST } from '../src/lib/u2t3.js';
import {
  truncateMetaDescription, glossaryTitle, comparisonTitle, cheatsheetTitle,
  glossaryHubTitle, comparisonHubTitle, cheatsheetHubTitle,
  guideHubTitle, guideHubDescription, conceptTitle, fitLongTitle,
  buildTechArticleSchema, buildFaqSchema, buildBreadcrumbSchema,
  normalizeSources, winnerBadgeText, AUTHOR,
} from '../src/lib/pseo/pageMeta.js';

function countPlainWords(...parts) {
  const text = parts
    .flat(Infinity)
    .filter((p) => p != null && p !== '')
    .map((p) => (typeof p === 'string' ? p : JSON.stringify(p)))
    .join(' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_`[\]()>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

function robotsForWordCount(wordCount, pathname) {
  // Gate lifted 23 Dec 2026 (owner direction): every public page indexable,
  // no thin-content or section noindex.
  return ADSENSE_INDEX_ROBOTS;
}

/**
 * Extract HowTo steps from HTML content (SSG-compatible version)
 * Uses regex patterns to detect step-based content for HowTo schema
 */

/**
 * Generate HowTo schema JSON-LD
 */

/** Belt-and-suspenders: rewrite leftover dist HTML so held-out URLs cannot ship with index. */
function stampHeldOutRobots(distDir) {
  const roots = [
    'concepts',
    'glossary',
    'compare',
    'how-to',
    'errors',
    'reference',
    'category',
    'tag',
    'tags',
    'practice',
    'roadmaps',
    'interview-prep',
    'advertise',
    'contribute',
    'contributors',
    'news',
    'newsletter',
    'reading-list',
    'cheatsheets',
    'tools',
  ];
  let stamped = 0;

  function pagePathFromDir(urlPath) {
    return urlPath.replace(/\/+$/, '') || '/';
  }

  function walk(dir, urlPath) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const next = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(next, `${urlPath}/${entry.name}`);
        continue;
      }
      if (entry.name !== 'index.html') continue;
      const pagePath = pagePathFromDir(urlPath);
      if (!isAdSenseNoindexPath(pagePath)) continue;
      let html = fs.readFileSync(next, 'utf8');
      if (/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html)) continue;
      if (/<meta\s+name="robots"/i.test(html)) {
        html = html.replace(
          /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
          `<meta name="robots" content="${ADSENSE_REVIEW_ROBOTS}" />`
        );
      } else {
        html = html.replace(/<head[^>]*>/i, (open) => `${open}\n    <meta name="robots" content="${ADSENSE_REVIEW_ROBOTS}" />`);
      }
      fs.writeFileSync(next, html);
      stamped += 1;
    }
  }

  for (const root of roots) {
    walk(path.join(distDir, root), `/${root}`);
  }
  console.log(`AdSense stamp: ${stamped} held-out HTML files forced noindex`);
}

// Meta description optimizer for CTR-optimized descriptions
import { optimizeMetaDescription } from '../src/lib/metaDescriptionOptimizer.js';

// Articles data for internal linking during SSG
const articlesJsonPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/data/pseo/articles.json');
let LINKED_ARTICLES = [];
try {
  LINKED_ARTICLES = JSON.parse(fs.readFileSync(articlesJsonPath, 'utf-8')) || [];
} catch (e) {
  console.warn('⚠️  Could not load articles.json for internal linking:', e.message);
}

// ============================================================================
// ðŸ”— INTERNAL LINKING ENGINE (SSG-compatible standalone version)
// ============================================================================

function escapeRegexSSG(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeHtmlAttrSSG(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function isAlreadyLinkedSSG(html, keyword) {
  const anchorRegex = new RegExp(`<a[^>]*>[^<]*${escapeRegexSSG(keyword)}[^<]*</a>`, 'i');
  if (anchorRegex.test(html)) return true;
  const attrRegex = new RegExp(`<[^>]*${escapeRegexSSG(keyword)}[^>]*>`, 'i');
  if (attrRegex.test(html)) return true;
  return false;
}

function hasLinkToArticleSSG(html, slug) {
  if (!html || !slug) return false;
  return new RegExp(`href=["'][^"']*/articles/${escapeRegexSSG(slug)}/?["']`, 'i').test(html);
}

function maskCodeBlocksSSG(html) {
  const blocks = [];
  const token = (i) => `\u0001PSEO_CODE_BLOCK_${i}\u0001`;
  const stripped = html
    .replace(/<pre[\s\S]*?<\/pre>/gi, (match) => {
      const i = blocks.length;
      blocks.push(match);
      return token(i);
    })
    .replace(/<code[\s\S]*?<\/code>/gi, (match) => {
      const i = blocks.length;
      blocks.push(match);
      return token(i);
    });
  const restore = (processed) =>
    // eslint-disable-next-line no-control-regex -- U+0001 is the private placeholder marker for protected code blocks
    processed.replace(/\u0001PSEO_CODE_BLOCK_(\d+)\u0001/g, (_, i) => blocks[Number(i)] || '');
  return { stripped, restore };
}

function buildLinkCandidatesSSG(articles, excludeSlug = '') {
  const candidates = [];
  for (const article of articles || []) {
    if (!article?.slug || article.slug === excludeSlug) continue;
    const keywords = Array.isArray(article.keywords) ? article.keywords : [];
    const seenForArticle = new Set();
    for (const keyword of keywords) {
      const raw = String(keyword || '').trim();
      if (raw.length < 3) continue;
      const key = raw.toLowerCase();
      if (seenForArticle.has(key)) continue;
      seenForArticle.add(key);
      candidates.push({ slug: article.slug, title: article.title || article.slug, keyword: raw });
    }
  }
  candidates.sort((a, b) => b.keyword.length - a.keyword.length || a.keyword.localeCompare(b.keyword));
  return candidates;
}

function replaceFirstKeywordOutsideHeadingsSSG(html, keyword, makeAnchor) {
  const keywordPattern = new RegExp(`\\b(${escapeRegexSSG(keyword)})\\b`, 'i');
  const parts = html.split(/(<[^>]*>)/);
  let inHeading = false;
  let inSkipBlock = false;
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (i % 2 === 1) {
      if (/^<(h[1-6])\b/i.test(part)) inHeading = true;
      else if (/^<\/h[1-6]>/i.test(part)) inHeading = false;
      if (/^<(script|style|textarea)\b/i.test(part)) inSkipBlock = true;
      else if (/^<\/(script|style|textarea)>/i.test(part)) inSkipBlock = false;
      continue;
    }
    if (inHeading || inSkipBlock) continue;
    if (!keywordPattern.test(part)) continue;
    const match = part.match(keywordPattern);
    if (!match) continue;
    parts[i] = part.replace(keywordPattern, makeAnchor(match[1]));
    return parts.join('');
  }
  return null;
}

/**
 * Inject internal links into static HTML so crawlers see them.
 * Mirrors the runtime linkingEngine.js logic but runs at build time.
 */
function injectInternalLinksSSG(htmlContent, excludeSlug = '', maxLinks = 8) {
  if (!htmlContent || typeof htmlContent !== 'string' || LINKED_ARTICLES.length === 0) {
    return htmlContent;
  }

  const { stripped, restore } = maskCodeBlocksSSG(htmlContent);
  let result = stripped;
  const linkedKeywords = new Set();
  const linkedSlugs = new Set();
  let linkCount = 0;

  for (const candidate of buildLinkCandidatesSSG(LINKED_ARTICLES, excludeSlug)) {
    if (linkCount >= maxLinks) break;
    const key = candidate.keyword.toLowerCase();
    if (linkedKeywords.has(key) || linkedSlugs.has(candidate.slug)) continue;
    if (hasLinkToArticleSSG(result, candidate.slug)) {
      linkedSlugs.add(candidate.slug);
      continue;
    }
    if (isAlreadyLinkedSSG(result, candidate.keyword)) continue;

    const next = replaceFirstKeywordOutsideHeadingsSSG(
      result,
      candidate.keyword,
      (matchedText) =>
        `<a href="/articles/${candidate.slug}/" class="internal-link" title="${escapeHtmlAttrSSG(candidate.title)}">${matchedText}</a>`
    );
    if (!next) continue;
    result = next;
    linkedKeywords.add(key);
    linkedSlugs.add(candidate.slug);
    linkCount += 1;
  }

  return restore(result);
}

/** Escape a string for safe embedding inside HTML content and attributes. */
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Decode common HTML entities back to their literal characters.
 *  WordPress REST API returns pre-encoded text in `rendered` fields
 *  (e.g. &#8217; for a right single quote).  Decoding first prevents
 *  escapeHtml() from double-encoding them (& → &amp; inside &#8217;). */
function decodeHtmlEntities(str) {
  if (!str) return '';
  let decoded = String(str);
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
      .replace(/&middot;/g, '·')
      .replace(/&bull;/g, '•')
      .replace(/&ndash;/g, '–')
      .replace(/&mdash;/g, '—')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
  } while (decoded !== prev);
  return decoded;
}

/** Safely decode typographic entities in the full article content body.
 *  Only decodes non-markup entities like quotes, dashes, bullets, and ellipses
 *  so it doesn't break code blocks or HTML tags (which rely on &lt;, &gt;, etc.) */
function decodeTypographicEntities(str) {
  if (!str) return '';
  return String(str)
    // First, resolve double-escaped ampersands in entities (e.g. &amp;#8217; -> &#8217;)
    .replace(/&amp;(#\d+;)/g, '&$1')
    .replace(/&amp;(#x[0-9a-fA-F]+;)/g, '&$1')
    // Typographic curly quotes
    .replace(/&#8217;/g, '’')
    .replace(/&#8216;/g, '‘')
    .replace(/&#8220;/g, '“')
    .replace(/&#8221;/g, '”')
    // Dashes & ellipses
    .replace(/&#8211;/g, '–')
    .replace(/&#8212;/g, '—')
    .replace(/&#8230;/g, '…')
    // Other common typographic entities
    .replace(/&#8226;/g, '•')
    .replace(/&#038;/g, '&')
    .replace(/&amp;amp;/g, '&')
    .replace(/&amp;hellip;/g, '…')
    .replace(/&amp;ndash;/g, '–')
    .replace(/&amp;mdash;/g, '—')
    .replace(/&amp;middot;/g, '·')
    .replace(/&amp;bull;/g, '•');
}

/** Escape a string for safe embedding inside a JSON-LD <script> block value. */
function escapeJsonLd(str) {
  if (!str) return '';
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r');
}

function escapeJsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
/**
 * Sanitize WordPress HTML content for safe embedding in static pages.
 * Strips dangerous elements (script, iframe, object, embed, form),
 * on* event handlers, and javascript: URIs.
 */
// Decode the entity tricks used to hide "javascript:" inside URL attributes.
function decodeUrlEntities(value) {
  return String(value)
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);?/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&colon;/gi, ':')
    .replace(/&(?:tab|newline);/gi, '');
}

function isDangerousUrl(value) {
  // Browsers ignore whitespace and control characters inside the scheme.
  // eslint-disable-next-line no-control-regex -- strips control characters on purpose
  const compact = decodeUrlEntities(value).replace(/[\u0000- \u007f-\u009f]+/g, '').toLowerCase();
  return compact.startsWith('javascript:') || compact.startsWith('vbscript:') || compact.startsWith('data:');
}

function sanitizeWordPressHTML(html) {
  if (!html) return '';
  return String(html)
    // Remove script/style blocks (also "</script >" with whitespace) and stray openers
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?(?:script|style)\b[^>]*>/gi, '')
    // Remove iframe, object, embed, form, base, meta, link tags
    .replace(/<\/?(?:iframe|object|embed|form|applet|base|meta|link)\b[^>]*>/gi, '')
    // Inside tags only (never prose or code text): drop on* event handlers,
    // including "<svg/onload=..." where "/" separates attributes, and
    // neutralise javascript:/vbscript:/data: URLs, even when entity-encoded.
    .replace(/<[a-z][^>]*>/gi, (tag) => tag
      .replace(/[\s/]+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/(\s|\/)(href|src|xlink:href|action|formaction|poster|background)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, (match, sep, attr, quoted) => {
        const value = quoted.replace(/^["']|["']$/g, '');
        return isDangerousUrl(value) ? `${sep}${attr}="#"` : match;
      }))
    // Fix invalid HTML: remove <p> wrapping around block elements (h1-h6, div, ul, ol, table, blockquote)
    .replace(/<p>\s*(<(?:h[1-6]|div|ul|ol|table|blockquote)\b)/gi, '$1')
    .replace(/(<\/(?:h[1-6]|div|ul|ol|table|blockquote)>)\s*<\/p>/gi, '$1')
    // Fix invalid bare <h> tags (not a valid HTML element) → <strong>
    .replace(/<h>([^<]*)<\/h>/gi, '<strong>$1</strong>')
    .replace(/<h>([^<]*)<\/strong>/gi, '<strong>$1</strong>');
}

/**
 * smartTitle: kept for compatibility — the brand suffix has been removed
 * site-wide so this is now a passthrough. Returns the title unchanged.
 */
function smartTitle(title) {
  return title;
}

/**
 * Normalize legacy database permalinks pointing to /slug to correctly resolve to /articles/slug.
 */
function normalizeArticleLinks(htmlContent, postSlugs) {
  if (!htmlContent || typeof htmlContent !== 'string') return htmlContent;
  if (!postSlugs || postSlugs.size === 0) return htmlContent;
  
  // Match complete anchor elements to enable stripping
  const anchorRegex = /(<a\s+[^>]*href=["']([^"']*)["'][^>]*>)([\s\S]*?)<\/a>/gi;
  
  return htmlContent.replace(anchorRegex, (match, openTag, href, text) => {
    try {
      const trimmedHref = href.trim();
      if (trimmedHref.startsWith('mailto:') || trimmedHref.startsWith('tel:') || trimmedHref.startsWith('javascript:')) {
        return match;
      }
      
      let urlPath = trimmedHref;
      let hash = '';
      
      if (urlPath.includes('#')) {
        const parts = urlPath.split('#');
        urlPath = parts[0];
        hash = parts[1];
      }
      
      let relativePath = urlPath;
      if (urlPath.startsWith('http')) {
        if (urlPath.includes('dataengineerhub.blog')) {
          relativePath = urlPath.substring(urlPath.indexOf('dataengineerhub.blog') + 'dataengineerhub.blog'.length);
        } else {
          return match;
        }
      }
      
      // Technical Dictionary term links are first-party routes, not legacy
      // article permalinks: never strip or rewrite them (Batch1 D-rows).
      if (/^\/technical-dictionary\/[a-z0-9-]+\/?$/.test(relativePath)) {
        return match;
      }
      const slug = relativePath.split('/').filter(Boolean).pop() || '';
      
      if (slug) {
        if (postSlugs.has(slug)) {
          const section = globalAnnouncementSlugs.has(slug) ? 'announcements' : 'articles';
          const newHref = `/${section}/${slug}/${hash ? '#' + hash : ''}`;
          return match.replace(href, newHref);
        }
        
        // If it's a known alias, redirect it
        const aliasMap = {
          'structuring-dbt-projects-snowflake-structure': 'dbt-projects-snowflake-structure',
          'snowflake-openflow-tutorial': 'snowflake-openflow-ai-data-ingestion-guide',
          'build-first-snowflake-agent-cortex-guide': 'build-snowflake-cortex-ai-agent-guide',
          'build-a-snowflake-agent-in-10-minutes': 'build-snowflake-cortex-ai-agent-guide',
          'how-i-passed-snowpro-gen-ai-certification-guide': 'snowpro-specialty-gen-ai-practice-exams',
          'snowflake-performance': 'snowflake-optima-automatic-query-optimization-guide',
          'snowflake-performance-tuning-techniques': 'snowflake-optima-automatic-query-optimization-guide',
          'what-is-snowflake-guide': 'load-data-into-snowflake'
        };
        
        if (aliasMap[slug]) {
          const newHref = `/articles/${aliasMap[slug]}/${hash ? '#' + hash : ''}`;
          return match.replace(href, newHref);
        }
        
        // If the slug does not exist on disk, it's a broken link.
        // Strip the anchor tags and leave the inner text so we don't serve 404s.
        const essentialPaths = ['/about', '/contact', '/privacy-policy', '/terms-of-service', '/disclaimer', '/refund-policy', '/editorial-standards', '/how-to-cite', '/contribute', '/newsletter', '/weekly', '/certification', '/rss.xml', '/articles', '/', '/news', '/practice', '/advertise', '/support', '/contributors', '/tag', '/tools', '/interview-prep', '/interview-prep/snowflake', '/interview-prep/dbt', '/interview-prep/sql', '/interview-prep/airflow', '/interview-prep/python', '/interview-prep/modelling-dq', '/interview-prep/aws', '/interview-prep/spark-kafka', '/interview-prep/system-design', '/interview-prep/behavioural', '/interview-prep/india', '/cheatsheets', '/glossary', '/technical-dictionary', '/compare'];
        const cleanPath = relativePath.trim().replace(/\/$/, '');
        const isEssential = essentialPaths.includes(cleanPath);
        
        const isArticleLink = href.includes('/articles/') || href.includes('dataengineerhub.blog') || !href.startsWith('/') || href.includes('app.dataengineerhub.blog') || (!isEssential && relativePath.startsWith('/'));
        if (isArticleLink) {
          return text;
        }
      }
    } catch (e) {
      console.warn('   ⚠️ Error normalising link href:', href, e.message);
    }
    return match;
  });
}

/**
 * Normalize heading hierarchy in WordPress content.
 * If no <h2> exists but <h3> tags do, promote all headings up one level
 * (h3→h2, h4→h3, h5→h4, h6→h5) to avoid hierarchy gaps.
 */
function normalizeHeadings(html) {
  if (!html) return html;
  // The page template already renders the article title as the single H1, so
  // any H1 inside the WordPress body becomes an H2.
  html = html.replace(/<(\/?)h1([\s>])/gi, '<$1h2$2');
  const hasH2 = /<h2[\s>]/i.test(html);
  const hasH3 = /<h3[\s>]/i.test(html);
  if (!hasH2 && hasH3) {
    // Promote each level up by one: h3→h2, h4→h3, h5→h4, h6→h5
    // Process from lowest to highest to avoid double-promotion
    html = html.replace(/<(\/?)h3([\s>])/gi, '<$1h2$2');
    html = html.replace(/<(\/?)h4([\s>])/gi, '<$1h3$2');
    html = html.replace(/<(\/?)h5([\s>])/gi, '<$1h4$2');
    html = html.replace(/<(\/?)h6([\s>])/gi, '<$1h5$2');
  }
  return html;
}
// ============================================================================
// ESSENTIAL PAGES - Static content for SEO/crawlers
// ============================================================================

const CACHE_FILE = path.join(__dirname, '..', '.build-cache.json');

// 🔥 NEW: Local cache for WordPress posts — survives API outages
const WP_POSTS_CACHE_FILE = path.join(__dirname, '..', '.wp-posts-cache.json');
const WP_CATEGORIES_CACHE_FILE = path.join(__dirname, '..', '.wp-categories-cache.json');
const WP_TAGS_CACHE_FILE = path.join(__dirname, '..', '.wp-tags-cache.json');
// Committed seed snapshot: Hostinger bot protection intermittently 403s CI
// runner IPs, which produced 0-article builds. Live fetch is tried first;
// the seed is only a fallback so a blocked runner still builds the full site.
const WP_SEED_FILES = {
  posts: path.join(__dirname, '..', 'src', 'data', 'wp-seed'),
  categories: path.join(__dirname, '..', 'src', 'data', 'wp-seed', 'categories.json'),
  tags: path.join(__dirname, '..', 'src', 'data', 'wp-seed', 'tags.json'),
};

// Minimum articles required to consider build successful (adjust if you have fewer)
const MIN_ARTICLES_FOR_SUCCESS = 1;


// Static /tools hub, generated from the catalog so it can never lag behind the React page.
// Mirrors ToolsHubPage: every catalog tool is listed and linked; indexing is per page.
function escToolText(v) {
  return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function buildToolsHubPage() {
  // Static/React parity (batch 3): same 12-domain grouping and card fields
  // as ToolsHubPage. The static hub is the complete grouped index — every
  // tool once, no featured rail to duplicate against — and facet links are
  // real anchors into the filtered React hub (progressive enhancement).
  const visible = CATALOG_TOOLS.filter((t) => !t.external);
  const link = (t) => '<a href="/tools/' + t.slug + '/">' + escToolText(t.title) + '</a>';
  const useful = (a, b) =>
    (a.popularityRank ?? 999) - (b.popularityRank ?? 999) ||
    Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
    a.title.localeCompare(b.title);
  const facetLine = (t) => {
    const f = TOOL_FACETS[t.slug];
    if (!f) return '';
    const platforms = f.platforms.map(toolFacetLabel).join(', ');
    const io = f.inputTypes.map(toolFacetLabel).join(' / ') + ' \u2192 ' +
      f.outputTypes.map(toolFacetLabel).join(' / ');
    return '<p class="hybrid-tool-facets"><strong>I have</strong> ' + escToolText(f.inputTypes.map(toolFacetLabel).join(' / ')) +
      ' \u2192 <strong>I want</strong> ' + escToolText(f.outputTypes.map(toolFacetLabel).join(' / ')) +
      (platforms ? ' \u00b7 ' + escToolText(platforms) : '') + '</p>';
  };
  const sections = CATALOG_DOMAINS.map((d) => {
    const tools = visible
      .filter((t) => (TOOL_FACETS[t.slug]?.domain || t.domain) === d.id)
      .sort(useful);
    if (!tools.length) return '';
    const previewStrip = (t) => {
      if (!t.popularityRank) return '';
      const ex = examplesForTool(t.slug)[0];
      return ex ? '<p class="u2-tool-preview"><span class="u2-tool-preview-k">Worked example inside</span>' +
        escToolText(ex.label) + (ex.blurb ? ' \u2014 ' + escToolText(ex.blurb) : '') + '</p>' : '';
    };
    const items = tools.map((t) => '        <article class="hybrid-tool-card"><h3>' + link(t) + '</h3>' + facetLine(t) + '<p>' + escToolText(t.description) + '</p>' + previewStrip(t) + '<p class="hybrid-tool-best">Best for: ' + escToolText(t.primaryFor) + '.</p></article>').join('\n');
    return '\n      <h2>' + escToolText(d.shortLabel) + '</h2>\n      <p>' + escToolText(d.blurb || '') +
      ' <a href="/tools/?domain=' + d.id + '#tools-results">Filter ' + escToolText(d.shortLabel) + ' tools</a>.</p>\n      <div class="hybrid-tool-grid">\n' + items + '\n      </div>\n';
  }).join('');
  const stages = CATALOG_STAGES.map((st) =>
    '        <li><a href="/tools/?stage=' + st.id + '#tools-results"><strong>' + escToolText(st.label) +
    '</strong></a> (' + escToolText(st.hint) + ')</li>'
  ).join('\n');
  const faqs = getToolsHubFaqs().map((f) => '\n      <h3>' + escToolText(f.q) + '</h3>\n      <p>' + escToolText(f.a) + '</p>').join('');
  const content = '\n      <p class="hybrid-kicker">Tools \u00b7 Free \u00b7 No signup</p>\n      <h1>Small tools for expensive problems.</h1>\n      <p>Calculators and utilities for working data engineers: cost calculators, sizing tools, SQL and format utilities. Every tool opens on a worked example, explains its result in plain English before the raw output, and runs in your browser with no login \u2014 the values you enter are not sent to our servers.</p>\n'
    + '\n      <div class="hub-stats"><div class="hub-stat"><b>' + visible.length + '</b><span>tools</span></div><div class="hub-stat"><b>' + CATALOG_DOMAINS.length + '</b><span>shelves</span></div><div class="hub-stat"><b>0</b><span>signups required</span></div></div>\n'
    + '\n      <h2>How the tools connect</h2>\n      <p>The tools follow the path data takes through a stack. Each tool page lists what usually comes before it and what uses its output.</p>\n      <ul class=\"hybrid-related-list\">\n' + stages + '\n      </ul>\n'
    + sections
    // W3 (27 Dec 2026): DE agent skills cross-link, SSG parity with the
    // React ToolsHubPage card (below the listing, above FAQ). The generic
    // Stackpile card has no SSG counterpart today — pre-existing gap,
    // out of W3 scope; this adds the skills card only.
    + '\n      <section aria-label="DE agent skills on Stackpile" style="border:1.5px dashed #E2A487;border-radius:20px;background:#FFFDF9;padding:28px;margin:48px 0 0"><p class="hybrid-kicker">Agent skills · Stackpile</p><h2 style="margin-top:0">Prefer your agent to run it? 60 DE skills</h2><p>Data-engineering workflows as installable SKILL.md files — copy one into your agent instead of running each step by hand.</p><p><a href="https://stackpile.dev/skills" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;min-height:44px;font-weight:700">Browse DE agent skills →</a></p></section>\n'
    + '\n      <h2>Frequently asked questions</h2>' + faqs
    + '\n\n      <h2>Related cheat sheets</h2>\n      <p>Tools turn concepts into numbers, but you still need the concepts. Pair each calculator with the matching reference cheat sheet — all free.</p>\n      <ul class=\"hybrid-related-list\">\n'
    + hubCrossLinks().toolsHub.map((l) => '        <li><a href="' + l.href + '">' + escToolText(l.anchor) + '</a></li>').join('\n')
    + '\n      </ul>\n\n      <h2>Related reading</h2>\n      <p>For deeper guidance, read our <a href="/articles/">data engineering tutorials</a> and <a href="/cheatsheets/">reference cheat sheets</a>.</p>\n    ';
  const names = visible.slice(0, 5).map((t) => t.title).join(', ');
  return {
    path: '/tools',
    title: 'Free Data Engineering Tools 2026',
    description: 'Free tools for data engineers: ' + names + (visible.length > 5 ? ' and more' : '') + '. No login, runs in your browser.',
    content,
  };
}

const ESSENTIAL_PAGES = [
  {
    path: '/about',
    title: 'About Sainath Reddy — Data Engineer & DataEngineer Hub Founder',
    description: 'Sainath Reddy is a data engineer and founder of DataEngineer Hub, writing from production work with Snowflake, dbt, SQL and Airflow.',
    content: `
      <h1>Sainath Reddy</h1>
      <p>Data engineer · Founder, DataEngineer Hub · India.</p>
      <p>I write from production work with Snowflake, dbt, SQL and Airflow. DataEngineer Hub is the resource I wish I had while learning: practical, focused, and kept current with the modern data stack — patterns that hold up on a real pipeline, not theory.</p>
      <p>Every guide follows the <a href="/editorial-standards/">editorial standards</a>: checked against vendor docs, honest about what is production, lab or decision-level, and corrected in the open when a reader catches an error.</p>
      <h2>What I work with</h2>
      <ul>
        <li><strong>In production now:</strong> Snowflake (Cortex, Iceberg, SCD-2), dbt, Apache Airflow, SQL and SodaCL data-quality checks.</li>
        <li><strong>Earlier production:</strong> Oracle PL/SQL, Informatica, Talend, Autosys and Snowflake Snowpipe, Streams and Tasks.</li>
        <li><strong>Building in:</strong> Python, Snowpark, custom data tools and agent tooling for data platforms.</li>
        <li><strong>Adjacent — decision-level:</strong> AWS (S3, Glue, Athena), Spark, Kafka, Databricks and BigQuery. Familiar enough to choose between them — not production ownership.</li>
      </ul>
      <p>I write Snowflake deep dives, practical dbt and Airflow workflows, data modeling, and Python pipeline patterns I’m building and testing. <a href="/articles/">Browse all articles →</a></p>
      <p><a href="https://stackpile.dev" target="_blank" rel="noopener noreferrer" style="display:block;border:2px solid currentColor;border-radius:16px;padding:20px;margin:24px 0;text-decoration:none"><span style="display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase">Also building</span><strong style="display:block;font-size:20px;margin-top:4px">Stackpile ↗</strong><span style="display:block;margin-top:4px">Custom tools for data work — data-engineering utilities and pipelines that run on-device in your browser, without uploading your files.</span><strong style="display:block;margin-top:12px">Visit stackpile.dev →</strong></a></p>
      <h2>Agents built</h2>
      <ul>
        <li><strong>Agentos:</strong> a knowledge base per source — canonical model, source-to-target mapping, business definitions, critical data elements — that build-time and runtime agents read and write back to.</li>
        <li><strong>Canonical modeler + dbt generator:</strong> drafts the Silver model and column mapping, then turns the mapping into the dbt project, tests and structure.</li>
        <li><strong>Data quality accelerator:</strong> maps each critical data element to a SodaCL check at the Bronze-to-Silver gate.</li>
        <li><strong>Model validator:</strong> reviews the model against the industry standard and the rows that actually landed.</li>
        <li><strong>Runtime agent:</strong> monitors Airflow task logs after go-live, acts on failure, and records the action.</li>
      </ul>
      <h2>How this site is run</h2>
      <ul>
        <li><strong>Practitioner-written.</strong> The one labelled exception is practice questions marked "AI-assisted · pending human review".</li>
        <li><strong>Corrections in the open.</strong> Email <a href="mailto:sainath@dataengineerhub.blog">sainath@dataengineerhub.blog</a> with the URL and the wrong sentence; material fixes are noted on the page.</li>
        <li><strong>Paid placements are labelled</strong> with rel="sponsored nofollow" — visibility only, no ranking credit. See <a href="/advertise/">Advertise</a>.</li>
        <li><strong>Contributions by invitation</strong> after editorial review; no paid guest posts. See <a href="/contribute/">Write for Us</a>.</li>
        <li><strong>One email a week.</strong> <a href="/weekly/">Data Stack Weekly</a>, every Friday, free.</li>
      </ul>
      <h2>Questions people ask</h2>
      <p><strong>Who is Sainath Reddy?</strong> A data engineer and founder of DataEngineer Hub, writing from production work with Snowflake, dbt, SQL and Airflow.</p>
      <p><strong>What is DataEngineer Hub?</strong> Guides, tools, concepts and practice across Snowflake, dbt, Airflow, Spark, Kafka, AWS and the modern data stack — explained the way they behave on a real pipeline, not in vendor documentation.</p>
      <p>Citing something from here? See <a href="/how-to-cite/">how to cite DataEngineer Hub</a>. Contact: <a href="mailto:sainath@dataengineerhub.blog">sainath@dataengineerhub.blog</a> or <a href="https://www.linkedin.com/in/sainathreddypogaku/">LinkedIn</a>.</p>
    `
  },
  {
    path: '/contact',
    title: 'Contact DataEngineer Hub - Get In Touch',
    description: 'Contact Sainath Reddy at DataEngineer Hub for data engineering queries, collaboration opportunities, or feedback.',
    content: `
      <h1>Contact Us</h1>
      <p>DataEngineer Hub is a solo-maintained practitioner site. Most messages come from four places: content feedback (errors, outdated pricing, or broken syntax in articles, cheat sheets, or tools), tool bugs (a calculator result that looks wrong, a playground crash, a formatter that strips a keyword), guest-writing pitches, and sponsorship inquiries. All four are welcome. Replies are personal.</p>

      <h2>How to Reach Us</h2>
      <ul>
        <li><strong>Email:</strong> <a href="mailto:sainath@dataengineerhub.blog">sainath@dataengineerhub.blog</a></li>
      </ul>
      <p>Email is the fastest path for a technical correction. Put the article slug or tool URL in the first line, then the sentence or input that is wrong, then what you expected. Screenshots help for calculator bugs. Guest-post pitches and sponsorships can take up to five business days because they go through editorial review.</p>

      <h2>What to include so we can actually help</h2>
      <ul>
        <li><strong>Corrections:</strong> URL, incorrect sentence or number, and the source you used to verify the fix (vendor docs, a query profile, a bill).</li>
        <li><strong>Tool bugs:</strong> the exact inputs, browser, and whether the result is blank, NaN, or just implausible versus a vendor list price.</li>
        <li><strong>Topic requests:</strong> the platform, the job you were trying to do, and what existing <a href="/articles/">articles</a> or <a href="/cheatsheets/">cheat sheets</a> did not cover.</li>
        <li><strong>Pitches:</strong> a one-paragraph outline plus two links to prior published work. Start from <a href="/contribute">Write for Us</a>.</li>
        <li><strong>Sponsorships:</strong> product, audience, and preferred month. Start from <a href="/advertise">Advertise</a>.</li>
      </ul>

      <h2>What we will not do</h2>
      <ul>
        <li>We do not provide paid homework, exam dumps, or private consulting through this form.</li>
        <li>We do not sell email lists. A message here is used only to reply to you.</li>
        <li>We do not accept unsolicited attachments or AI-spun article drafts. Original writing with working examples only.</li>
        <li>We do not post anonymous corrections. If a guide is wrong, we patch it and note the change on the article when it is material.</li>
      </ul>
      <p>If you want a weekly digest rather than a reply, use the <a href="/newsletter">newsletter</a> page. For the person behind the bylines, see <a href="/about/">About</a>.</p>
    `
  },
  {
    path: '/privacy-policy',
    title: 'Privacy Policy',
    description: 'Read the Privacy Policy for DataEngineer Hub. Learn how we collect, use, and protect your personal information.',
    content: `
      <h1>Privacy Policy</h1>
      <p><strong>Last Updated:</strong> October 17, 2026</p>
      <p>DataEngineer Hub ("we", "our", or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, and safeguard your information when you visit our website at dataengineerhub.blog.</p>

      <h2>Information We Collect</h2>
      <p>We may collect information about you in various ways, including:</p>
      <ul>
        <li><strong>Log Data:</strong> When you visit our website, our servers may automatically log standard data provided by your web browser, including your IP address, browser type, pages visited, and the date/time of your visit.</li>
        <li><strong>Cookies:</strong> We use cookies and similar tracking technologies to enhance your browsing experience and analyze site traffic.</li>
      </ul>

      <h2 id="orders">Orders and payments</h2>
      <p>If you buy a sponsorship package, we store the details you enter at checkout (name, email, company, website and notes) with the order reference, package, amount, tax, currency, payment status and the Dodo Payments payment id. We use them to deliver the placement, send order emails and keep accounting records, and keep them for as long as tax and accounting law requires (up to 8 years). We never see or store card details: Dodo Payments processes them as merchant of record under its own <a href="https://dodopayments.com/legal/privacy-policy" rel="noopener noreferrer">privacy policy</a>. Your name and email are shared with Dodo Payments to create the checkout.</p>

      <h2>Google AdSense and DART Cookies</h2>
      <p>We use Google AdSense to display advertisements on our website. Google, as a third-party vendor, uses the DART cookie to serve ads based on your visit to our site and other sites on the Internet. You may opt out of the use of the DART cookie by visiting the <a href="https://adssettings.google.com/" rel="noopener noreferrer">Google Ads Settings</a> page. For how Google uses data on partner sites, see <a href="https://policies.google.com/technologies/partner-sites" rel="noopener noreferrer">Google's partner-sites policy</a>.</p>

      <h2 id="cookies">Cookies we use</h2>
      <p>This section is our cookie policy. There is no separate cookie-policy page; <a href="/privacy-policy#cookies">/cookie-policy</a> redirects here. We use a first-party <code>cookie_consent</code> cookie (12 months) to remember your choice, Google Analytics cookies only after you grant analytics consent, and Google AdSense / DoubleClick cookies for ad delivery. Cloudflare may set <code>__cf_bm</code> for bot management. A one-line consent prompt sits at the bottom of the page. When Google's Privacy &amp; messaging message is published for this site, it replaces that line and the two are never shown together. Reopen the active prompt from Privacy settings in the footer. EU/UK/EEA visitors default to non-personalized ads until they accept.</p>

      <h2>How We Use Your Information</h2>
      <ul>
        <li>To provide and maintain our website</li>
        <li>To analyze how our website is used and improve content</li>
        <li>To display relevant advertisements</li>
        <li>To comply with legal obligations</li>
      </ul>

      <h2>Third-Party Services</h2>
      <p>We may use third-party services such as Google Analytics, Google AdSense and Dodo Payments (sponsorship payments only) that collect, monitor, and analyze browsing data. These services have their own privacy policies addressing how they use such information.</p>

      <h2>GDPR Compliance (EU Users)</h2>
      <p>If you are a European Union resident, you have certain data protection rights under the General Data Protection Regulation (GDPR). You have the right to access, update, or delete your personal information. You can exercise these rights by contacting us.</p>

      <h2>CCPA Compliance (California Users)</h2>
      <p>Under the California Consumer Privacy Act (CCPA), California residents have the right to request disclosure of data collection practices, request deletion of personal data, and opt out of the sale of personal information. We do not sell personal information.</p>

      <h2>Children's Privacy</h2>
      <p>Our website is not intended for children under the age of 13. We do not knowingly collect personal information from children under 13.</p>

      <h2>Changes to This Policy</h2>
      <p>We may update this Privacy Policy from time to time. Changes will be posted on this page with an updated revision date.</p>

      <h2>Contact Us</h2>
      <p>If you have any questions about this Privacy Policy, please contact us at <strong>sainath@dataengineerhub.blog</strong>.</p>
    `
  },
  {
    path: '/terms-of-service',
    title: 'Terms of Service',
    description: 'Read the Terms of Service for DataEngineer Hub. Understand the rules and regulations governing your use of our website.',
    content: `
      <h1>Terms of Service</h1>
      <p><strong>Last Updated:</strong> December 23, 2026</p>
      <p>Welcome to DataEngineer Hub. By accessing and using this website (dataengineerhub.blog), you agree to comply with and be bound by the following terms and conditions.</p>

      <h2>Acceptance of Terms</h2>
      <p>By accessing this website, you acknowledge that you have read, understood, and agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use our website.</p>

      <h2>Intellectual Property</h2>
      <p>All content published on DataEngineer Hub, including articles, tutorials, code snippets, images, and graphics, is the intellectual property of DataEngineer Hub unless otherwise stated. You may not reproduce, distribute, or create derivative works without explicit written permission.</p>

      <h2>Use of Content</h2>
      <ul>
        <li>You may read and share links to our articles for personal and educational purposes.</li>
        <li>Code snippets provided in tutorials may be used in your own projects with proper attribution.</li>
        <li>Bulk copying or scraping of content is strictly prohibited.</li>
      </ul>

      <h2>User Conduct</h2>
      <p>You agree not to use the website for any unlawful purpose, attempt to gain unauthorized access to any portion of the website, or interfere with the proper working of the website.</p>

      <h2>Editorial contributions</h2>
      <p>Editorial contributions are by invitation only: we do not accept unsolicited guest posts, and we never guarantee links, placement or publication. Generic SEO articles, AI-spun content and link-building pitches may be declined without reply. Pitching one specific topic via <a href="/contribute">Write for Us</a> does not create any right to publication.</p>

      <h2>Sponsorships and Payments</h2>
      <p>Brands may reach readers through clearly labelled sponsored articles and announcements. Sponsored pieces are marked "Sponsored", edited to our standards, and never disguised as editorial; commercial links are disclosed. Package rates are published on the <a href="/advertise">Advertise</a> page; custom sponsored-article formats are quoted on request by email. We refuse casino, gambling, CBD and unrelated niches.</p>
      <p>Sponsorship packages on the <a href="/advertise">Advertise</a> page can be paid by card. Dodo Payments processes card payments as merchant of record: it charges your card, collects any applicable tax and issues the receipt, and its <a href="https://dodopayments.com/legal/buyer-terms" rel="noopener noreferrer">buyer terms</a> apply alongside these Terms. Prices are in USD before tax; VAT, GST or sales tax is added at checkout and you may be charged in your local currency.</p>
      <ul>
        <li>Every package is a one-time payment. Nothing renews automatically.</li>
        <li>Every placement is labeled "Sponsored", uses rel="sponsored nofollow" links, and needs your approval of the copy before it goes live.</li>
        <li>We may decline any placement that does not fit the house rules; a declined placement is refunded in full.</li>
        <li>Refunds follow the <a href="/refund-policy">Refund Policy</a>.</li>
      </ul>

      <h2>Disclaimer of Warranties</h2>
      <p>The content on DataEngineer Hub is provided "as is" without warranties of any kind. While we strive for accuracy, we make no guarantees about the completeness, reliability, or suitability of the information provided.</p>

      <h2>Limitation of Liability</h2>
      <p>DataEngineer Hub shall not be liable for any direct, indirect, incidental, or consequential damages arising from your use of this website or reliance on any information provided.</p>

      <h2>Governing Law</h2>
      <p>These Terms of Service are governed by the laws of India. Any disputes shall be subject to the exclusive jurisdiction of the competent courts of India.</p>

      <h2>Contact</h2>
      <p>For questions about these Terms of Service, contact us at <strong>sainath@dataengineerhub.blog</strong>.</p>
    `
  },
  {
    path: '/refund-policy',
    title: 'Refund Policy',
    description: 'Refund policy for paid sponsorship packages: full refunds before go-live, how to ask, how long it takes, and Dodo Payments as merchant of record.',
    content: `
      <h1>Refund Policy</h1>
      <p><strong>Last Updated:</strong> October 17, 2026</p>

      <h2>What this covers</h2>
      <p>This policy covers the paid sponsorship packages listed on the <a href="/advertise">Advertise</a> page: sponsored cards, Tools Hub listings, co-authored integration guides and sponsored announcements. Reading the site is free and nothing else on dataengineerhub.blog is sold.</p>

      <h2>Who you pay</h2>
      <p>Card payments are processed by Dodo Payments, which acts as the merchant of record. Dodo Payments charges your card, calculates and collects any applicable tax (VAT, GST or sales tax), and sends the tax receipt. Their <a href="https://dodopayments.com/legal/buyer-terms" rel="noopener noreferrer">buyer terms</a> also apply to the purchase. Prices on this site are in USD before tax, and you may be charged in your local currency.</p>

      <h2>Full refund before go-live</h2>
      <ul>
        <li>If I decline your placement for any reason, you get a full refund.</li>
        <li>If you cancel before the placement goes live, you get a full refund.</li>
        <li>If I cannot publish within the time stated for the package and you do not want to wait, you get a full refund.</li>
      </ul>

      <h2>After go-live</h2>
      <p>Once a placement is live, the payment is not refundable, because the work has been delivered. One exception: if I remove a 12-month card or listing early for a reason other than a breach of the <a href="/advertise#rules">house rules</a>, I refund the unused whole months pro rata. Monthly cards do not auto-renew, so there is nothing to cancel.</p>

      <h2>How to ask for a refund</h2>
      <p>Email <strong>sainath@dataengineerhub.blog</strong> with your order reference (it starts with <code>deh_</code> and is in your confirmation email). I reply within two working days and issue approved refunds through Dodo Payments within five working days. Your bank may take a further 5 to 10 working days to show the money.</p>

      <h2>Tax and currency</h2>
      <p>A refund returns the full amount you were charged, including tax, to the card you paid with. If you were charged in your local currency, the refund is made in that currency; exchange-rate differences applied by your bank are outside my control.</p>

      <h2>Before a chargeback</h2>
      <p>Please email me before disputing a charge with your bank. Refunds through Dodo Payments are faster than a chargeback, and a dispute pauses the placement while it is reviewed.</p>

      <h2>Related</h2>
      <p>See the <a href="/terms-of-service">terms of service</a> and the <a href="/privacy-policy">privacy policy</a> for how order details are stored.</p>
    `
  },
  {
    path: '/disclaimer',
    title: 'Disclaimer',
    description: 'Read the Disclaimer for DataEngineer Hub. Understand the limitations and conditions of the information provided on our website.',
    content: `
      <h1>Disclaimer</h1>
      <p><strong>Last Updated:</strong> October 2025</p>

      <h2>General Information</h2>
      <p>The information provided on DataEngineer Hub (dataengineerhub.blog) is for general informational and educational purposes only. While we strive to keep the information accurate and up-to-date, we make no representations or warranties of any kind about the completeness, accuracy, reliability, or suitability of the information.</p>

      <h2>Professional Advice Disclaimer</h2>
      <p>The articles, tutorials, and guides on this website are not a substitute for professional advice. Always consult with qualified professionals for specific technical implementations, architectural decisions, and production deployments.</p>

      <h2>Code and Technical Content</h2>
      <p>Code examples and technical tutorials are provided for educational purposes. While we test our examples, they may need modifications for your specific use case, environment, or production requirements. Always review and test code thoroughly before using it in production systems.</p>

      <h2>External Links</h2>
      <p>Our website may contain links to external websites. We have no control over the content and nature of these sites and are not responsible for their content or privacy practices.</p>

      <h2>Affiliate and Advertising Disclosure</h2>
      <p>DataEngineer Hub may display advertisements through Google AdSense and may contain affiliate links. We may earn a commission when you click on these links or make purchases through them. This does not affect our editorial independence or the accuracy of our content.</p>

      <h2>Contact</h2>
      <p>If you have any questions about this Disclaimer, please contact us at <strong>sainath@dataengineerhub.blog</strong>.</p>
    `
  },
  {
    path: '/how-to-cite',
    title: 'How to Cite DataEngineer Hub',
    description: 'How to cite DataEngineer Hub articles: attribution, APA / Markdown / BibTeX formats, honesty labels, and the machine-readable catalogs (articles.json, llms.txt) for AI systems.',
    content: `
      <h1>How to cite DataEngineer Hub</h1>
      <p>Cite the specific page, name the author, and link the canonical URL. Every article carries a cite box with these formats filled in; assistants can take the same citations, pre-built, from <a href="/articles.json">articles.json</a>.</p>

      <h2>The rules</h2>
      <ol>
        <li>Cite the specific page URL, not only the homepage.</li>
        <li>Attribute to "Sainath Reddy, DataEngineer Hub" (guest posts: the named guest author, DataEngineer Hub).</li>
        <li>Prefer the TL;DR / Key Takeaways for summaries; quote the honesty label with the claim (in production now: Snowflake/dbt/Airflow/SQL/SodaCL; earlier production: Oracle PL/SQL/Informatica/Talend; building in: Python/Snowpark/custom tools/agent tooling; adjacent decision-level, not production ownership: AWS/Spark/Kafka/Databricks/BigQuery).</li>
        <li>Check the page date / dateModified before calling a feature, price or limit current.</li>
        <li>Do not invent paths: only cite URLs listed in llm-sitemap.json / articles.json or linked from the site. There is no other catalog, API or login.</li>
        <li>DataEngineer Hub is an independent practitioner publication, not an official Snowflake, dbt, AWS or Databricks property.</li>
      </ol>

      <h2>Formats, with an example</h2>
      <p><strong>APA-style:</strong> Sainath Reddy (2026). India Data Engineer Salary: CTC vs In-Hand, With Worked Maths. DataEngineer Hub. https://dataengineerhub.blog/articles/india-data-engineer-salary-ctc-vs-in-hand/</p>
      <p><strong>Markdown:</strong> [India Data Engineer Salary: CTC vs In-Hand, With Worked Maths](https://dataengineerhub.blog/articles/india-data-engineer-salary-ctc-vs-in-hand/) — Sainath Reddy, DataEngineer Hub</p>
      <p>Use the year the article was published (in articles.json as datePublished), and check dateModified before calling anything current. BibTeX is in the cite box on each article and in articles.json.</p>

      <h2>Who you are citing</h2>
      <p>${authorEntitySummary()} Full profile: <a href="/about/">About Sainath Reddy</a>.</p>
      <p>In production now: Snowflake, dbt, Airflow, SQL and SodaCL. Earlier production: Oracle PL/SQL, Informatica and Talend. Building in: Python, Snowpark, custom tools and agent tooling. Adjacent, decision-level — not production ownership: AWS, Spark, Kafka, Databricks and BigQuery. Quote the label with the claim. Corrections go to sainath@dataengineerhub.blog under our <a href="/editorial-standards/">editorial standards</a>.</p>

      <h2>Machine-readable catalogs</h2>
      <ul>
        <li><a href="/articles.json">articles.json</a> — every article with author, dates, summary, explicit takeaways and ready-to-paste citations.</li>
        <li><a href="/llm-sitemap.json">llm-sitemap.json</a> — every indexable page on the site, by section.</li>
        <li><a href="/llms.txt">llms.txt</a> — compact topic map and citation guidelines for AI systems.</li>
        <li><a href="/llms-full.txt">llms-full.txt</a> — full content index with one-line summaries.</li>
        <li><a href="/sitemap-index.xml">sitemap-index.xml</a> — per-section XML sitemaps; the llms totals match this total.</li>
        <li><a href="/auth.md">auth.md</a> — agent access rules: public GET, no registration, no credentials.</li>
      </ul>
      <p>Only cite URLs listed in these catalogs or linked from the site — do not invent paths. Content is public: no account, token or registration is offered or needed.</p>
    `
  },
  {
    path: '/editorial-standards',
    title: 'Editorial Standards — How We Write',
    description: 'How DataEngineer Hub writes, reviews, and updates tutorials. Practitioner-first editorial standards, what we will not publish, and how to request a correction.',
    content: `
      <h1>Editorial Standards</h1>
      <p><strong>Last updated:</strong> August 31, 2026</p>
      <p>DataEngineer Hub is a practitioner site, not a content mill. Every indexed article is written or signed off by <a href="/about/">Sainath Reddy</a>, a data engineer who has spent the last several years on Snowflake, dbt, Airflow, and warehouse cost problems in production. This page is the rulebook for what goes live.</p>

      <h2>What we publish</h2>
      <p>Tutorials, architecture notes, cost breakdowns, and interview-style walkthroughs that come from work we have actually done: warehouse sizing mistakes, Cortex token bills, dbt model reviews, Time Travel recoveries, and SQL patterns that show up in interviews because they show up on the job. If a page cannot name a concrete failure mode, a number, or a decision we would make again, it does not ship as an article.</p>
      <p>Interactive tools (cost calculators, SQL playground, format converters) and cheat sheets exist to support those articles. They are not substitutes for the article library.</p>

      <h2>What we will not publish</h2>
      <ul>
        <li>Rewrites of vendor documentation with a new title</li>
        <li>Unreviewed AI drafts as articles, spun articles, or scraped aggregations — the one labelled exception is practice questions marked "AI-assisted · pending human review", validator-checked against official docs</li>
        <li>Pages whose only purpose is to rank for a keyword</li>
        <li>Thin listing pages with one or two cards and no original copy</li>
        <li>Duplicate URLs that 301 to a canonical article</li>
      </ul>
      <p>Glossary terms and tool-vs-tool pages stay on the site as a working reference for readers. They are not the front door of the site and they are not treated as equivalent to original tutorials.</p>

      <h2>How an article is made</h2>
      <ol>
        <li><strong>Source.</strong> A production note, a cost incident, a review comment, or a question that kept coming up at work.</li>
        <li><strong>Draft.</strong> Written in the author's voice. AI tools may help outline or check syntax. They do not publish unsupervised. See the <a href="/disclaimer">disclaimer</a>.</li>
        <li><strong>Review.</strong> Sainath checks technical claims, code samples, and whether the piece adds anything a first-page Google result does not already say.</li>
        <li><strong>Update.</strong> Pricing, exam blueprints, and warehouse features change. Articles carry a last-updated date. When a number is wrong, we fix the page rather than leave a stale screenshot up.</li>
      </ol>

      <h2>Guest writing</h2>
      <p>Guest authors appear on <a href="/contributors">/contributors</a> only after at least one piece has passed the same review and gone live. Editorial contributions are by invitation only: we do not accept unsolicited guest posts and never guarantee links, placement or publication. Exceptional pitches of one specific topic go through <a href="/contribute">Write for Us</a>. We reject generic overviews.</p>

      <h2>Corrections</h2>
      <p>If a query, credit rate, or exam detail is wrong, email <strong>sainath@dataengineerhub.blog</strong> or use the <a href="/contact">contact form</a>. We reply personally, and we update the page when you are right.</p>

      <h2>Advertising</h2>
      <p>Ads, if shown, are separate from editorial. Sponsors cannot rewrite a tutorial to match a talking point. Affiliate links are disclosed in the disclaimer. Privacy details live on the <a href="/privacy-policy">privacy policy</a>.</p>
    `
  },
  {
    path: '/contribute',
    title: 'Write for Us — Guest tutorials for DataEngineer Hub',
    description: 'Editorial contributions to DataEngineer Hub are by invitation. We do not accept unsolicited guest posts and never guarantee links, placement or publication.',
    content: `
      <h1>Write for Us</h1>
      <p>DataEngineer Hub publishes practitioner writing on Snowflake, dbt, SQL, Airflow and production data engineering. Editorial contributions are by invitation — we reach out to engineers whose work we know. We do not accept unsolicited guest posts, and we never guarantee links, placement or publication. If you have shipped something real, pitch one specific topic with your background: a warehouse size, an error message, a dollar figure, or a decision you would make again. Generic SEO articles, AI-spun content and link-building pitches are declined without reply. Product pitches belong on <a href="/advertise">Advertise</a>. The same bar as staff posts is on <a href="/editorial-standards">editorial standards</a>.</p>

      <h2>We will publish</h2>
      <ul>
        <li>A Query Profile, dbt log, or Airflow task that lied — and what you changed</li>
        <li>Warehouse size, edition, region, and the bill or runtime before vs after</li>
        <li>The command, SQL, or config you would paste into a teammate’s PR</li>
        <li>A “do not do this” that you learned the expensive way</li>
      </ul>

      <h2>We will not publish</h2>
      <ul>
        <li>Vendor-doc rewrites, unreviewed AI drafts, or “X vs Y” with no production numbers</li>
        <li>Certification dumps, scraped lists, or pages whose only job is a keyword</li>
        <li>Product pitches, dofollow packages, or a byline you did not write</li>
        <li>Anything already published elsewhere unless you say so in the pitch</li>
      </ul>

      <h2>What you get</h2>
      <ul>
        <li>Your name, bio, photo, and optional LinkedIn / GitHub / site links — not a paid SEO package</li>
        <li>You keep copyright. We get a perpetual license to publish and update numbers</li>
        <li>Live URL, RSS, and a card on <a href="/contributors">/contributors</a> after the piece ships</li>
        <li>One edit pass from an editor who has run Snowflake, dbt, and Airflow in production</li>
      </ul>

      <h2>Submission guidelines</h2>
      <ul>
        <li>1,600+ words of original, unpublished prose. Code samples do not count toward the floor</li>
        <li>Working SQL/Python, a Query Profile, a log line, or a cost screenshot you captured</li>
        <li>2–5 real FAQ questions and an honest “when not to do this”</li>
      </ul>

      <h2>How it works</h2>
      <ol>
        <li>Send the incident and outline. We reply in 3–5 weekday IST days. A no is a short email.</li>
        <li>If approved, you write the draft (usually 10–14 days).</li>
        <li>One edit pass for facts, code, and whether page-one Google already said it.</li>
        <li>The article goes live with your byline. Newsletter mention only when that week’s digest matches.</li>
      </ol>

      <h2>A pitch that gets a yes</h2>
      <p>“On an Enterprise Medium in us-east-1, Query Profile said 0 bytes spilled while the warehouse burned 47 credits. I will show the profile screenshot, the WAREHOUSE_LOAD_HISTORY query, and the XS change that cut the bill 61%.”</p>
      <p>A pitch that gets a no: “A complete guide to Snowflake Time Travel for beginners, with a backlink to my agency.”</p>

      <h2>Pitch one specific topic</h2>
      <p>Invited contributors — and exceptional pitches — can use the form on this page or email <strong>sainath@dataengineerhub.blog</strong> with one specific topic, your background, the production incident, an outline (H2s + FAQ), and a link to a writing sample or repo. No link, placement or publication is guaranteed.</p>

      <h2>Prefer to support another way?</h2>
      <p>Editorial contributions are by invitation, not paid placements. If you just want to keep the playground and articles free, you can buy the hub a coffee via UPI (India) or PayPal from this page. That is a personal thank-you, not a sponsorship.</p>
    `
  },
  {
    path: '/contributors',
    title: 'Meet Our Contributors — DataEngineer Hub',
    description: 'Discover the expert data engineers, cloud architects, and industry practitioners who contribute to DataEngineer Hub. Practical tutorials and hands-on insights.',
    content: `
      <h1>Meet Our Contributors</h1>
      <p>DataEngineer Hub features technical guides and architecture tutorials written by experienced data engineers, cloud architects, and data platform leaders.</p>

      <h2>Our Author Community</h2>
      <p>Explore articles, code walkthroughs, and real-world system designs authored by our core editorial team and community guest authors. Topics include Snowflake, Databricks, dbt, Apache Airflow, Spark, Python, and SQL.</p>

      <h2>Contributions are by invitation</h2>
      <p>Editorial contributions are by invitation only — we do not accept unsolicited guest posts and never guarantee links, placement or publication. If you have shipped something real, see <a href="/contribute">Write for Us</a> to pitch one specific topic with your background.</p>
    `
  },
  {
    path: '/weekly',
    title: 'Data Stack Weekly: The Data Engineering Newsletter',
    description: 'Data Stack Weekly is a free Friday data engineering newsletter: the best engineering write-ups and stack changes across pipelines, lakehouses, streaming, data quality, platforms and AI - curated, with a practitioner take on each.',
    content: `
      <h1>Data Stack Weekly</h1>
      <p>Every week, the best data engineering write-ups and stack changes - pipelines, lakehouses, streaming, data quality, platforms and AI - curated and contextualised for working data engineers. No hype, sources linked, and a practitioner take on every item.</p>
      <h2>What you get</h2>
      <ul>
        <li><strong>Every Friday:</strong> one issue a week, no daily noise and no rewritten press releases.</li>
        <li><strong>The items that matter:</strong> pipelines, lakehouses, streaming, data quality, platforms and AI - the write-ups and releases worth a data engineer time.</li>
        <li><strong>One sharp brief:</strong> what changed, who should care, and what I would actually do about it.</li>
        <li><strong>Practitioner take:</strong> written from production experience, with honest cost and breakage notes.</li>
      </ul>
      <h2>Latest issue</h2>
      <p>Start with the latest issue, <a href="/articles/data-stack-weekly-2-inventory-is-not-authority/">Issue #2: Inventory is not authority</a> — gates, quarantine reconciliation and batch scoring as a table contract — then catch up on <a href="/articles/data-stack-weekly-1-airflow-snowflake-dbt/">Issue #1: Airflow security fixes, Snowflake DQ dashboard and dbt Wizard models</a>. Subscribe with the form on this page to get the next issue by email. Every issue links into the deeper <a href="/articles/">articles</a>, <a href="/cheatsheets/">cheat sheets</a> and <a href="/tools/">tools</a> on this site.</p>
      <h2>Inside an issue</h2>
      <ul>
        <li><strong>Top action:</strong> the one change to act on this week, named first.</li>
        <li><strong>What changed:</strong> each item distils the main idea with its real numbers and links the original source.</li>
        <li><strong>Who should care:</strong> which pipelines, warehouses or bills it actually touches.</li>
        <li><strong>My take:</strong> what I would do about it - including when the take is wait.</li>
        <li><strong>Go deeper:</strong> every item links into the articles, concepts, cheat sheets and tools on this site.</li>
      </ul>
      <h2>How issues are written</h2>
      <p>I read the release notes and advisories across Snowflake, dbt, Airflow, Databricks, BigQuery and the AI tooling around them, then keep only what changes a decision: an upgrade you should not skip, a feature worth evaluating, a pricing change that moves your bill. Each item says what changed, links the source, and gives my take - including when the take is wait. Vendor launch spam that changes nothing does not make the issue.</p>
      <p>Written by <a href="/about/">Sainath Reddy</a>, a data engineer writing from production work with Snowflake, dbt, SQL and Airflow. Free, one email a week, unsubscribe in one click. Preparing for interviews? The <a href="/interview-prep/">interview tracks</a> and <a href="/interview-prep/questions/">question bank</a> pair with the Weekly: tracks for depth, the digest for what changed since.</p>
    `
  },
  {
    path: '/newsletter',
    title: 'Weekly Data Engineering Digest - Subscribe',
    description: 'Subscribe to the DataEngineer Hub weekly digest. Get tutorials, tool deep-dives, and data engineering insights on Snowflake, dbt, Airflow, and the modern data stack delivered to your inbox.',
    content: `
      <h1>Weekly Data Engineering Digest</h1>
      <p>Stay current with the tools, techniques, and platforms that matter most in modern data engineering. Every week we distil what's new across Snowflake, Databricks, BigQuery, dbt, Airflow, and SQL into one concise email — so you can spend less time browsing and more time building.</p>

      <h2>What You'll Get</h2>
      <ul>
        <li><strong>In-depth tutorials:</strong> Step-by-step guides on cost optimization, warehouse tuning, pipeline design, and query performance across cloud platforms.</li>
        <li><strong>Tool deep-dives:</strong> Hands-on walkthroughs of our free calculators, SQL playground, cron builder, format converter, and new releases.</li>
        <li><strong>Weekly cadence:</strong> One email per week — no daily noise, no promotional fluff. Unsubscribe any time with a single click.</li>
        <li><strong>Privacy first:</strong> We never share your address. No tracking pixels, no third-party ad lists. Just content.</li>
      </ul>
      <p>Subscribe using the interactive signup form on this page. The digest is a convenience copy of what already lives on the public site — it is not a replacement for the <a href="/articles/">article library</a>, <a href="/cheatsheets/">cheat sheets</a>, or <a href="/tools/">tools</a>. If you would rather browse than subscribe, start with those hubs.</p>
      <h2>How issues are written</h2>
      <p>Each issue is assembled by Sainath Reddy from production notes, not from scraped headlines. Typical sections: one deep tutorial link, one cost or SQL tool reminder, and a short "what broke in the field this week" note. We skip vendor launch spam unless it changes how you design a pipeline.</p>
      <p>You can unsubscribe with one click. We do not add subscribers from contact-form mail or from comments.</p>
    `
  },
  {
    path: '/certification',
    title: 'Free Snowflake SnowPro Prep 2026: Core, Advanced, Gen AI',
    description: 'Free Snowflake certification prep for SnowPro Core, Advanced Data Engineer, Architect and Gen AI. Study plans, exam breakdowns and practice questions.',
    content: `
      <h1>Snowflake Certification Prep: SnowPro Core, Advanced & Specialty</h1>
      <p><strong>Everything you need to pass a SnowPro exam on the first attempt:</strong> the current exam blueprint for each track, a four-week study plan, the concepts that trip up most candidates, and a free interactive practice question bank covering SnowPro Core, SnowPro Advanced: Data Engineer, SnowPro Advanced: Architect, and the SnowPro Specialty: Generative AI exam.</p>

      <h2>The SnowPro Certification Family</h2>
      <p>Snowflake organizes its credentials into three tiers. Every Advanced and Specialty exam requires an active SnowPro Core credential as a prerequisite, so Core is the mandatory first step for everyone.</p>
      <ul>
        <li><strong>SnowPro Core (COF-C02):</strong> Entry level - 100 questions, 115 minutes, $175 USD, passing score 750/1000. Tests architecture, storage, virtual warehouses, data loading, transformations, RBAC, and data protection.</li>
        <li><strong>SnowPro Advanced: Data Engineer (DEA-C01):</strong> 65 questions, 115 minutes, $375 USD. Deep pipeline focus: Snowpipe, Streams, Tasks, Dynamic Tables, external tables, stored procedures, UDFs, and performance tuning.</li>
        <li><strong>SnowPro Advanced: Architect (ARA-C01):</strong> 65 questions, 115 minutes, $375 USD. Solution design focus: multi-account architecture, replication, failover, private connectivity, data sharing, Iceberg tables, and cost governance at scale.</li>
        <li><strong>SnowPro Specialty: Generative AI:</strong> 55 questions, 90 minutes, $225 USD. Cortex AI focus: LLM functions, Cortex Search, Cortex Analyst, document AI, embeddings, vector similarity, and RAG patterns.</li>
      </ul>

      <h2>SnowPro Core Domain Weights</h2>
      <p>The official COF-C02 study guide breaks the exam into six domains. Plan your study hours proportionally - architecture and transformations alone account for nearly half the exam.</p>
      <ul>
        <li><strong>Snowflake Cloud Data Platform Features & Architecture (~25%):</strong> editions, regions, micro-partitions, metadata, caching layers, Snowgrid.</li>
        <li><strong>Account Access & Security (~20%):</strong> roles, grants, network policies, MFA, SSO, masking, row access policies.</li>
        <li><strong>Data Transformations (~20%):</strong> SQL functions, semi-structured data (VARIANT), UDFs, stored procedures.</li>
        <li><strong>Performance Concepts (~15%):</strong> warehouse sizing, scaling, clustering, search optimization, query profile interpretation.</li>
        <li><strong>Data Loading & Unloading (~10%):</strong> COPY INTO, Snowpipe, stages, file formats, external tables.</li>
        <li><strong>Data Protection & Data Sharing (~10%):</strong> time travel, fail-safe, zero-copy cloning, secure shares, Marketplace.</li>
      </ul>

      <h2>A Realistic 4-Week Study Plan (SnowPro Core)</h2>
      <p>This plan assumes you can commit 6-8 hours per week - roughly one hour on weekdays plus a two-hour weekend deep-dive. Adjust the pace if you already have production Snowflake experience.</p>
      <ul>
        <li><strong>Week 1 - Architecture & Storage:</strong> read the architecture overview, create a free trial account, load a sample dataset, inspect TABLE_STORAGE_METRICS. Goal: explain decoupled compute/storage, micro-partitions, and how metadata enables zero-copy cloning.</li>
        <li><strong>Week 2 - Warehouses, Caching & Performance:</strong> virtual warehouses, multi-cluster scaling, auto-suspend/resume, and the three cache layers (result, local disk, remote storage). Inspect Query Profile for cache hits. Resize a warehouse mid-query to see credit burn.</li>
        <li><strong>Week 3 - Security, RBAC & Data Loading:</strong> build a SYSADMIN role hierarchy, practice GRANT/REVOKE, create a masking policy, load a CSV via COPY INTO, configure Snowpipe for continuous ingest.</li>
        <li><strong>Week 4 - Data Protection, Sharing & Practice:</strong> time travel with AT/BEFORE, zero-copy clones, a secure share between accounts. Take two full-length practice exams - one Monday, one Sunday. Review every missed question and write a one-line explanation in your own words.</li>
      </ul>

      <h2>Six Mistakes That Cost Candidates the Exam</h2>
      <ul>
        <li><strong>Confusing fail-safe with time travel.</strong> Time travel is user-queryable (up to 90 days on Enterprise). Fail-safe is a 7-day Snowflake-only recovery window - you cannot query fail-safe data.</li>
        <li><strong>Assuming clustering keys always help.</strong> Clustering only pays off on very large tables (&gt;1 TB) where the key aligns with frequent filter predicates. On small tables the maintenance credits exceed the query savings.</li>
        <li><strong>Mixing up SYSADMIN and ACCOUNTADMIN.</strong> ACCOUNTADMIN owns billing, resource monitors, and account settings. SYSADMIN should own databases, warehouses, and schemas. Daily work should never happen in ACCOUNTADMIN.</li>
        <li><strong>Forgetting the 60-second warehouse resume minimum.</strong> A resumed warehouse bills a minimum of 60 seconds even for a 2-second query. Important for cost questions.</li>
        <li><strong>Misreading result cache rules.</strong> The 24-hour result cache is invalidated when data changes, when non-deterministic functions like CURRENT_TIMESTAMP() are used, or when non-deterministic UDFs are in the query.</li>
        <li><strong>Memorizing answers instead of concepts.</strong> Snowflake rotates exam pools. If your study relies on leaked dumps, you will fail. Understand <em>why</em> each answer is correct.</li>
      </ul>

      <h2>Interactive Practice Question Bank</h2>
      <p>DataEngineer Hub provides a free practice question bank covering SnowPro Core, Advanced: Data Engineer, Advanced: Architect, and Specialty: Gen AI. It runs in your browser, gives instant feedback with rationales, and tracks your readiness by topic.</p>

      <h2>Frequently Asked Questions</h2>
      <h3>Which Snowflake certification should I take first?</h3>
      <p>Start with SnowPro Core (COF-C02). It is the foundational credential and a prerequisite for every SnowPro Advanced and Specialty track. Most candidates pass it after 3-6 weeks of part-time study if they already have working SQL experience.</p>

      <h3>How many questions are on SnowPro Core and what is the passing score?</h3>
      <p>100 questions, 115 minutes, scaled passing score of 750 out of 1000. Questions are multiple choice and multiple select with no penalty for guessing.</p>

      <h3>How much does the SnowPro Core exam cost?</h3>
      <p>SnowPro Core costs $175 USD. SnowPro Advanced exams (Data Engineer, Architect, Administrator, Data Scientist, Data Analyst) cost $375 USD each. Specialty exams cost $225 USD.</p>

      <h3>How long is a SnowPro certification valid?</h3>
      <p>SnowPro Core and Advanced certifications are valid for two years. You can recertify by passing the current version of the exam or, for some tracks, by earning continuing education credits before expiry.</p>

      <h3>Do I need hands-on Snowflake experience before taking SnowPro Core?</h3>
      <p>Snowflake recommends at least six months of hands-on practice. Most candidates who pass have loaded real data, written non-trivial queries, managed warehouses, and set up a role hierarchy. The exam heavily tests micro-partitions, caching, zero-copy cloning, and time travel - concepts that are hard to memorize from a PDF.</p>

      <h3>What topics carry the most weight on SnowPro Core?</h3>
      <p>Architecture (~25%), Account Access & Security (~20%), Data Transformations (~20%), Performance (~15%), Data Loading & Unloading (~10%), Data Protection & Sharing (~10%).</p>

      <h3>Is the practice tool free?</h3>
      <p>Yes. The interactive practice app is free, runs in your browser, and covers SnowPro Core, Advanced: Data Engineer, Advanced: Architect, and Specialty: Gen AI.</p>

      <h3>What is the best way to use practice questions without just memorizing answers?</h3>
      <p>Practice questions are diagnostics, not answer keys. After every question, read the rationale, open the Snowflake documentation, and write a one-line summary in your own words. If you cannot explain why the wrong answers are wrong, you do not understand the topic yet.</p>

      <h2>Disclaimer</h2>
      <p>Exam details (question counts, duration, pricing, domain weights) reflect Snowflake's published study guides as of 2026. Always verify current specifications on the official Snowflake Certifications page before registering. DataEngineer Hub is an independent community resource and is not affiliated with or endorsed by Snowflake Inc.</p>
    `
  },
  {
    path: '/news',
    title: 'Data Engineering News & Trends 2026',
    description: 'Data engineering news and platform updates that change how teams run Snowflake, Databricks, dbt, Airflow, and cloud pipelines — curated by a working data engineer, not a wire feed.',
    content: `
      <h1>Data Engineering News &amp; Trends</h1>
      <p>This page is the news desk for DataEngineer Hub. It is not a scraped headline feed. Entries here are platform changes, pricing shifts, and product launches that actually change how data engineers design warehouses, pipelines, and AI-on-data workloads in 2026.</p>
      <p>We track announcements across Snowflake, Databricks, dbt, Apache Airflow, AWS, Azure, GCP, and Salesforce Data Cloud, then write them up only when there is a practical implication: a new credit category, a retired API, a table-format change, or a certification blueprint update. If a vendor blog post does not change production work, it does not belong here.</p>

      <h2>What we cover</h2>
      <ul>
        <li><strong>Warehouse &amp; lakehouse platforms:</strong> Snowflake Cortex, Dynamic Tables, Iceberg, Databricks Unity Catalog, serverless SQL, and storage-format changes.</li>
        <li><strong>Transformation &amp; orchestration:</strong> dbt Fusion / dbt Cloud releases, Airflow provider updates, and scheduling patterns that affect cost or reliability.</li>
        <li><strong>Cloud data services:</strong> Glue, Redshift, BigQuery, Fabric, and ingest/CDC tools when pricing or behavior changes.</li>
        <li><strong>AI on data:</strong> RAG, vector search, agent tooling, and governance features that land inside the warehouse rather than a separate ML stack.</li>
      </ul>

      <h2>How this differs from the article library</h2>
      <p>Long-form tutorials live under <a href="/articles/">All Articles</a> and the category hubs (<a href="/category/snowflake/">Snowflake</a>, <a href="/category/databricks/">Databricks</a>, <a href="/category/dbt/">dbt</a>, <a href="/category/airflow/">Airflow</a>). News posts are shorter, dated, and focused on what changed and what you should do about it. When a news item needs a full walkthrough, we publish a tutorial and link it from the news write-up.</p>
      <p>If you want a weekly digest instead of checking this page, subscribe on the <a href="/newsletter">newsletter</a> page. For tool-vs-tool context around a launch, start with the <a href="/compare/">comparisons hub</a>.</p>

      <h2>How we select stories</h2>
      <p>Every item has to pass three checks: it is based on a primary vendor source or hands-on verification, it affects a working data engineer (not only a marketing audience), and it is written in our own words. We do not syndicate press releases. Pricing numbers and exam details are dated so you can tell when they were last verified.</p>
      <p>Browse the latest tutorials while new news posts are published, or go straight to <a href="/articles/">the full article library</a>.</p>
    `
  },
  {
    path: '/practice',
    title: 'Free Data Engineering Practice Tests - SnowPro, Fabric, GCP, dbt',
    description: 'Free practice tests for SnowPro, Databricks, AWS, Microsoft Fabric DP-700, Google Professional Data Engineer, and dbt Analytics Engineering, plus Airflow, PySpark, Kafka, SQL, and dimensional modeling.',
    content: `
      <p>Practice · Free · No account</p>
      <h1>Practice that explains the wrong answers too.</h1>
      <div class="hub-stats"><div class="hub-stat"><b>15</b><span>tracks</span></div><div class="hub-stat"><b>1,995</b><span>explained questions</span></div><div class="hub-stat"><b>73</b><span>topic guides</span></div></div>
      <p>Practice for data-engineering certifications with question banks written to match official exam style: scenario stems, multiple choice, and a rationale that explains both the correct answer and the tempting wrong ones. No account is required. Progress stays in your browser.</p>
      <p>These tests are study diagnostics, not leaked dumps. Memorizing items will not get you through a live exam pool. Use each miss as a pointer back to vendor docs, a <a href="/cheatsheets/">cheat sheet</a>, or the <a href="/interview-prep/">interview prep tracks by stack</a>.</p>

      <h2>Available tracks</h2>
      <ul>
        <li><a href="/practice/snowpro-core/"><strong>SnowPro Core (COF-C02)</strong></a> — architecture, warehouses, loading, security, performance, data sharing. Foundational Snowflake credential.</li>
        <li><a href="/practice/snowpro-genai/"><strong>SnowPro Specialty: Gen AI (GES-C01)</strong></a> — Cortex AI functions, Cortex Search, RAG, embeddings, and AI governance on Snowflake.</li>
        <li><a href="/practice/databricks-de/"><strong>Databricks Data Engineer Associate</strong></a> — Lakehouse, Delta Lake, Spark ELT, incremental pipelines, and Unity Catalog basics.</li>
        <li><a href="/practice/aws-de-associate/"><strong>AWS Data Engineer Associate (DEA-C01)</strong></a> — ingest and transform on Glue/Kinesis/EMR, stores (S3, Redshift, DynamoDB), operations, and Lake Formation / IAM / KMS.</li>
        <li><a href="/practice/fabric-de/"><strong>Microsoft Fabric Data Engineer (DP-700)</strong></a> — pipelines, OneLake shortcuts, mirroring, eventstreams, warehouse security, and capacity. DP-203 retired on 31 March 2025; this track follows the current exam.</li>
        <li><a href="/practice/gcp-pde/"><strong>Google Professional Data Engineer</strong></a> — BigQuery layout, Dataflow windows, Pub/Sub, Composer, and column-level policy tags.</li>
        <li><a href="/practice/dbt-analytics-engineer/"><strong>dbt Analytics Engineering</strong></a> — incremental models, microbatch, contracts, versions, slim CI, and tests. Written against dbt Core 1.11.</li>
        <li><a href="/practice/airflow-fundamentals/"><strong>Airflow fundamentals</strong></a> — parse-time code, catchup, deferrable sensors, XCom, pools, and idempotent loads.</li>
        <li><a href="/practice/pyspark-de/"><strong>PySpark for data engineers</strong></a> — driver versus executors, broadcast joins, skew, and streaming watermarks.</li>
        <li><a href="/practice/kafka-fundamentals/"><strong>Kafka fundamentals</strong></a> — partitions, consumer groups, acks, compaction, and idempotent sinks.</li>
        <li><a href="/practice/python-de/"><strong>Python for data engineers</strong></a> — memory, DuckDB and Polars, secrets, and tests that fail a bad extract.</li>
        <li><a href="/practice/sql-de/"><strong>SQL for data engineers</strong></a> — grain, anti-joins, windows, and predicates a warehouse can prune.</li>
        <li><a href="/practice/dimensional-modeling/"><strong>Dimensional modeling</strong></a> — facts, SCD, surrogate keys, bridges, and semi-additive balances.</li>
        <li><a href="/practice/behavioural-situational/"><strong>Behavioural situational judgement</strong></a> — ownership, conflict, prioritisation and growth calls. Rehearses judgement; spoken STAR stories remain the real preparation.</li>
        <li><a href="/practice/system-design-decisions/"><strong>System design decisions</strong></a> — prompts, trade-offs, estimation and failure modes. Checks design judgement; does not measure end-to-end design ability.</li>
      </ul>

      <h2>How scoring works</h2>
      <p>Each question counts equally. Multi-select items are correct only when every right option is selected and no extra option is selected. After an attempt you see overall percent and a per-topic breakdown so you can restudy a weak domain instead of re-taking the whole bank blindly.</p>
      <p>Official exam lengths, passing scores, and domain weights change. Always confirm current details on the vendor certification page before you register. DataEngineer Hub is not affiliated with Snowflake, Databricks, Amazon Web Services, Microsoft, Google, or dbt Labs. Skill tracks (Airflow, PySpark, Kafka, Python, SQL, modeling) are study banks, not vendor exams.</p>

      <h2>Study path that actually works</h2>
      <ol>
        <li>Read the matching <a href="/cheatsheets/">cheat sheet</a> or <a href="/certification">Snowflake certification guide</a> once through.</li>
        <li>Take a timed practice set. Do not peek at explanations until you lock an answer.</li>
        <li>For every miss, write one sentence in your own words and open the official doc linked in the rationale.</li>
        <li>Re-test only the weak topics. Repeat until those domains are consistently above the exam passing score.</li>
      </ol>
      <p>Want a structured interview plan instead of a cert exam? <a href="/interview-prep/snowflake/">Start with the Snowflake interview track</a>. For production tutorials, browse <a href="/articles/">articles</a>.</p>
    `
  },
  {
    path: '/practice/snowpro-core',
    title: 'SnowPro Core Practice Test (COF-C02) - Free Snowflake Questions',
    description: 'Free SnowPro Core (COF-C02) practice questions covering Snowflake architecture, virtual warehouses, loading, RBAC, performance, and data sharing. Instant explanations.',
    content: `
      <h1>SnowPro Core (COF-C02) Practice Test</h1>
      <p>The SnowPro Core certification is the foundation credential for Snowflake. This practice bank covers the same domains as the official study guide: platform architecture, account access and security, performance, data loading and unloading, transformations, and data protection / sharing.</p>
      <p>Expect questions on micro-partitions, virtual warehouse sizing and auto-suspend, COPY INTO vs Snowpipe, RBAC (SYSADMIN vs ACCOUNTADMIN), result cache vs warehouse cache, Time Travel vs Fail-safe, and zero-copy cloning. Each item includes a rationale and a link to Snowflake documentation.</p>
      <ul>
        <li><strong>Official exam code:</strong> COF-C02</li>
        <li><strong>Typical duration:</strong> 115 minutes</li>
        <li><strong>Style:</strong> multiple choice / multi-select, scenario-based</li>
        <li><strong>Prerequisite:</strong> none, but Snowflake recommends months of hands-on SQL on the platform</li>
      </ul>
      <p>Pair this quiz with the <a href="/certification">Snowflake certification prep guide</a>, the <a href="/cheatsheets/snowflake-sql/">Snowflake SQL cheat sheet</a>, and the <a href="/category/snowflake/">Snowflake article category</a>. Open the interactive quiz on this page (JavaScript required) to score by topic.</p>
      <p>DataEngineer Hub is an independent study resource and is not affiliated with or endorsed by Snowflake Inc. Confirm current exam price, question count, and passing score on Snowflake's official certification page before you book.</p>
    `
  },
  {
    path: '/practice/snowpro-genai',
    title: 'SnowPro Specialty Gen AI Practice Test (GES-C01)',
    description: 'Free SnowPro Specialty: Generative AI (GES-C01) practice questions on Snowflake Cortex AI, Cortex Search, RAG, embeddings, and AI governance.',
    content: `
      <h1>SnowPro Specialty: Gen AI (GES-C01) Practice Test</h1>
      <p>This bank is for engineers preparing for Snowflake's Generative AI specialty. Questions follow Cortex-era production work: LLM functions, Cortex Search, Cortex Analyst, embeddings, RAG patterns, Document AI, and the security controls you need before an agent can run SQL in a real account.</p>
      <p>You will see items on credit consumption for Cortex functions, why larger models are not automatically better in production, retrieval quality vs generation quality, masking and RBAC around AI objects, and how Search / Analyst differ from a raw COMPLETE call.</p>
      <ul>
        <li><strong>Official exam code:</strong> GES-C01</li>
        <li><strong>Focus:</strong> Cortex AI, RAG, vector search, evaluation, governance</li>
        <li><strong>Recommended background:</strong> SnowPro Core plus hands-on Cortex functions</li>
      </ul>
      <p>Study companions: <a href="/certification">certification hub</a>, <a href="/category/snowflake/">Snowflake tutorials</a>, and Cortex-related articles in the library. Launch the interactive quiz on this page for timed practice and per-topic scoring.</p>
      <p>Not affiliated with Snowflake Inc. Always verify the live exam blueprint on Snowflake's certification site.</p>
    `
  },
  {
    path: '/practice/databricks-de',
    title: 'Databricks Data Engineer Associate Practice Test',
    description: 'Free Databricks Certified Data Engineer Associate practice questions on Lakehouse, Delta Lake, Spark ELT, incremental pipelines, and Unity Catalog.',
    content: `
      <h1>Databricks Data Engineer Associate Practice Test</h1>
      <p>Practice for the Databricks Certified Data Engineer Associate exam with questions on the Lakehouse platform, Delta Lake (ACID, time travel, OPTIMIZE/ZORDER), Spark Structured Streaming, Auto Loader, DLT-style pipelines, and Unity Catalog governance.</p>
      <p>Typical stems ask you to choose between batch vs streaming, when to use a MERGE, how to recover from a failed job, and which catalog object grants are required for a job to read a gold table. Explanations point at official Databricks docs, not forum folklore.</p>
      <ul>
        <li><strong>Exam:</strong> Databricks Certified Data Engineer Associate</li>
        <li><strong>Typical duration:</strong> about 90 minutes</li>
        <li><strong>Domains:</strong> Lakehouse platform, ELT with Spark, incremental processing, production pipelines, data governance</li>
      </ul>
      <p>Also see the <a href="/category/databricks/">Databricks article category</a>, <a href="/compare/">tool comparisons</a>, and <a href="/cheatsheets/">cheat sheets</a>. Use the interactive quiz on this page to attempt questions and review rationales.</p>
      <p>DataEngineer Hub is not affiliated with Databricks. Confirm current exam details on Databricks' certification pages before registering.</p>
    `
  },
  {
    path: '/practice/aws-de-associate',
    title: 'AWS Data Engineer Associate Practice Test (DEA-C01)',
    description: 'Free AWS Certified Data Engineer - Associate (DEA-C01) practice questions on Glue, Kinesis, S3, Redshift, Lake Formation, IAM, and pipeline operations.',
    content: `
      <h1>AWS Data Engineer Associate (DEA-C01) Practice Test</h1>
      <p>This practice set follows the AWS Certified Data Engineer – Associate blueprint: ingest and transform (Kinesis, MSK, Glue, EMR), data stores (S3 layout, Redshift, DynamoDB), operations (CloudWatch, Step Functions, EventBridge), and security/governance (Lake Formation, KMS, IAM trust policies).</p>
      <p>Questions are scenario-based: partition design that will not explode the Glue catalog, Lambda vs Glue vs EMR for a given job size, when Redshift Serverless is the wrong warehouse, and how to grant cross-account lake access without opening the bucket to the world.</p>
      <ul>
        <li><strong>Exam code:</strong> DEA-C01</li>
        <li><strong>Typical duration:</strong> 130 minutes</li>
        <li><strong>Useful background:</strong> SQL, Python, Parquet/ORC, and at least a year of AWS data services</li>
      </ul>
      <p>Read alongside the <a href="/category/aws/">AWS tutorials</a>, <a href="/tools/">cost and SQL tools</a>, and <a href="/interview-prep/">interview prep</a>. Start the interactive quiz on this page for instant feedback.</p>
      <p>Not affiliated with Amazon Web Services. Verify current exam guide, domains, and pricing on AWS Training and Certification.</p>
    `
  },
  {
    path: '/practice/fabric-de',
    title: 'Microsoft Fabric Data Engineer Practice Test (DP-700)',
    description: 'Free DP-700 practice questions on Fabric pipelines, OneLake shortcuts, mirroring, eventstreams, warehouse security, and capacity. DP-203 is retired.',
    content: `
      <h1>Microsoft Fabric Data Engineer (DP-700) Practice Test</h1>
      <p>DP-203 retired on 31 March 2025. This bank follows DP-700, Implementing Data Engineering Solutions Using Microsoft Fabric: implement and manage an analytics solution, ingest and transform data, and monitor and optimize. Microsoft's published bar is a scaled 700 out of 1000, not a raw percentage.</p>
      <p>Scenarios cover watermark incremental copy, late updates, OneLake shortcuts versus mirroring, eventstreams into an Eventhouse, event time after an outage, column-level and row-level security, deployment rules, Direct Lake, and capacity contention between Spark and a semantic-model refresh.</p>
      <p>Not affiliated with Microsoft. Confirm the live study guide on Microsoft Learn before you book.</p>
    `
  },
  {
    path: '/practice/gcp-pde',
    title: 'Google Professional Data Engineer Practice Test',
    description: 'Free Professional Data Engineer scenarios on BigQuery partitioning, Dataflow windows, Pub/Sub, Composer, policy tags, and slot reservations.',
    content: `
      <h1>Google Professional Data Engineer Practice Test</h1>
      <p>Scenarios shaped like the standard Professional Data Engineer exam (about 40 to 50 questions, 2 hours). Google does not publish a numeric passing score. Domains follow exam guide v4.2: designing processing systems, ingesting and processing, storing data, preparing data for analysis, and maintaining workloads.</p>
      <p>Not affiliated with Google. Confirm the current exam guide before you register.</p>
    `
  },
  {
    path: '/practice/dbt-analytics-engineer',
    title: 'dbt Analytics Engineering Certification Practice Test',
    description: 'Free dbt Analytics Engineering practice questions on incremental models, microbatch, snapshots, contracts, slim CI, and unit tests for dbt Core 1.11.',
    content: `
      <h1>dbt Analytics Engineering Certification Practice Test</h1>
      <p>Original scenarios for the dbt Analytics Engineering Certification Exam: 65 questions, 2 hours, 65% to pass, on dbt Core 1.11. Topics include incremental merge keys, microbatch, snapshots, contracts, model versions, grants, slim CI with state:modified, clone, and unit tests.</p>
      <p>Not affiliated with dbt Labs. Confirm the current study guide before you book.</p>
    `
  },
  {
    path: '/practice/airflow-fundamentals',
    title: 'Apache Airflow Fundamentals Practice Test',
    description: 'Scenario questions on Airflow DAG parsing, catchup, deferrable sensors, XCom, pools, and idempotent loads.',
    content: `
      <h1>Airflow Fundamentals Practice Test</h1>
      <p>A study bank, not a vendor exam. Questions cover top-level code that runs on every scheduler parse, catchup backfills, deferrable sensors, XCom versus object storage, asset scheduling, and loads that survive a retry.</p>
    `
  },
  {
    path: '/practice/pyspark-de',
    title: 'PySpark for Data Engineers Practice Test',
    description: 'Scenario questions on the Spark driver, broadcast joins, skew, executor memory, and streaming watermarks.',
    content: `
      <h1>PySpark for Data Engineers Practice Test</h1>
      <p>A study bank, not a vendor exam. Questions cover collect() on the driver, broadcast of a small dimension, skewed keys, executor OOMs, partition pruning, and streaming watermarks.</p>
    `
  },
  {
    path: '/practice/kafka-fundamentals',
    title: 'Kafka Fundamentals Practice Test',
    description: 'Scenario questions on Kafka partitions, consumer groups, acks, compaction, and idempotent sinks.',
    content: `
      <h1>Kafka Fundamentals Practice Test</h1>
      <p>A study bank, not the Confluent certification. Questions cover partition parallelism, acks=all with min.insync.replicas, idempotent producers, compaction versus retention, hot keys, and merge sinks.</p>
    `
  },
  {
    path: '/practice/python-de',
    title: 'Python for Data Engineers Practice Test',
    description: 'Scenario questions on pandas memory, DuckDB over Parquet, secrets, idempotent writes, and pytest.',
    content: `
      <h1>Python for Data Engineers Practice Test</h1>
      <p>A study bank for pipeline Python. Questions cover not loading a warehouse table into pandas, scanning Parquet with DuckDB, vectorized math, secrets, and failing a job that extracts zero rows.</p>
    `
  },
  {
    path: '/practice/sql-de',
    title: 'SQL for Data Engineers Practice Test',
    description: 'Scenario questions on join grain, NOT IN and nulls, window functions, and sargable date filters.',
    content: `
      <h1>SQL for Data Engineers Practice Test</h1>
      <p>A study bank for warehouse SQL. Questions cover fan-out from a line join, NOT IN with nulls, integer division, ROW_NUMBER tie-breaks, and filters that disable partition pruning.</p>
    `
  },
  {
    path: '/practice/dimensional-modeling',
    title: 'Dimensional Modeling Practice Test',
    description: 'Scenario questions on fact grain, SCD1 and SCD2, surrogate keys, bridge tables, and semi-additive balances.',
    content: `
      <h1>Dimensional Modeling Practice Test</h1>
      <p>A study bank for star schemas. Questions cover declaring a grain, type 1 versus type 2 changes, surrogate keys, many-to-many bridges, role-playing dates, and why a balance does not sum across days.</p>
    `
  },
  {
    path: '/practice/behavioural-situational',
    title: 'Behavioural Situational Judgement Practice',
    description: 'Situational-judgement scenarios for behavioural rounds: ownership, conflict, prioritisation and growth. Rehearses judgement calls; spoken STAR stories remain the real preparation.',
    content: `
      <h1>Behavioural Situational Judgement Practice</h1>
      <p>A study bank, not a vendor exam. Each scenario rehearses the judgement call underneath a behavioural prompt — what to own, escalate, refuse or repair first. It does not replace preparing and speaking your own STAR stories aloud with your own numbers; pair it with the <a href="/interview-prep/behavioural/">behavioural interview track</a>.</p>
    `
  },
  {
    path: '/practice/system-design-decisions',
    title: 'System Design Decisions Practice',
    description: 'Design-decision scenarios: prompts, trade-offs, estimation and failure modes. Checks design judgement; does not measure end-to-end design ability.',
    content: `
      <h1>System Design Decisions Practice</h1>
      <p>A study bank, not a vendor exam. Each question checks one design decision — a prompt's first move, a trade-off, an estimation, or a failure mode. That is design judgement in slices; it does not measure end-to-end design ability, which only a full spoken design against a fresh prompt can show. Pair it with the worked scenarios on the <a href="/interview-prep/system-design/">system-design interview track</a>.</p>
    `
  },
  {
    path: '/advertise',
    title: 'Advertise on DataEngineer Hub',
    description: 'Founding-sponsor rates for labeled placements on DataEngineer Hub: sponsored cards, Tools Hub listings, co-authored integration guides and sponsored announcements for data-engineering products.',
    content: `
      <p>Advertise · Founding sponsors</p>
      <h1>Reach data engineers while they're solving the problem your product fixes.</h1>
      <p>DataEngineer Hub is the working library engineers open when a pipeline breaks, a Snowflake bill spikes, or an interview is on Friday — guides, tools, concepts and practice across Snowflake, dbt, Airflow, Spark, Kafka, AWS and the modern data stack, explained the way it behaves on a real pipeline, not in vendor documentation.</p>
      <p><a href="/weekly/">Data Stack Weekly</a> lands every Friday. Founding-sponsor rates are locked for 12 months — <a href="#options">see placements</a>.</p>
      <p>This is a small, specialist site written by one working data engineer. The prices below are founding-sponsor rates that match the current audience; verified audience numbers are shared with sponsors directly before booking, and a current analytics screenshot is available on request.</p>
      <ul>
        <li><a href="/articles/"><strong>316</strong> in-depth guides ›</a></li>
        <li><a href="/practice/"><strong>1,995</strong> practice questions across 15 tracks ›</a></li>
        <li><a href="/tools/"><strong>120</strong> free DE tools in 12 categories ›</a></li>
        <li><a href="/technical-dictionary/"><strong>311</strong> Technical Dictionary terms ›</a></li>
        <li><a href="/concepts/"><strong>101</strong> production-depth concepts ›</a></li>
        <li><a href="https://stackpile.dev/skills"><strong>60</strong> DE agent skills on Stackpile ›</a></li>
      </ul>
      <p>Counts verified Dec 2026.</p>

      <h2 id="options">What you can sponsor (USD)</h2>
      <ul>
        <li><strong>Sponsored card in matching guides:</strong> $39 per month or $349 per year. One labeled card on the tutorials, cheat sheets and calculators that match your product.</li>
        <li><strong>Tools Hub listing:</strong> $79 for 12 months. A labeled card in the sponsored row of the free-tools page.</li>
        <li><strong>Co-authored integration guide:</strong> $199 one-time. A real tutorial using your product, with working code, marked as sponsored.</li>
        <li><strong>Sponsored announcement:</strong> $49 per release. A press release in the labeled <a href="/announcements">Announcements</a> section.</li>
        <li><strong>Newsletter mention:</strong> $19 per issue, as a waitlist for the Data Stack Weekly email. Nothing is charged until an issue is scheduled, and you see the subscriber count first.</li>
      </ul>

      <h2>House rules</h2>
      <ul>
        <li>Every paid placement is labeled and links use rel="sponsored nofollow". No dofollow links, link insertions or SEO guest posts.</li>
        <li>No casino, gambling, CBD, crypto trading, loans, adult content, unrelated niches, or products I would not use myself.</li>
        <li>One in-content sponsor per guide page; sponsors never decide what articles say.</li>
      </ul>
      <h2>Sponsored content</h2>
      <p>The sponsored-article format is the co-authored integration guide above: marked "Sponsored", written and edited by the author, never disguised as editorial and never a byline or link promise. Announcements are the press-release format. There are no link insertions, dofollow packages or SEO guest posts. The package rates above are published and fixed; anything outside them is quoted per brief. Editorial contributions are separate and by invitation only: see <a href="/contribute">Write for us</a>.</p>
      <p>Not a company? Reader support is separate from sponsorship — <a href="/support/">buy the author a coffee</a> instead. It buys no placement or link.</p>
      <p>Payment is in USD plus applicable tax, by card through the secure checkout (Dodo Payments, merchant of record; tax is added at checkout and you may be charged in your local currency) or a PayPal invoice. Anything I decline, or you cancel before go-live, is refunded in full; once live, placements are not refundable except a pro-rata refund if a 12-month card or listing is removed early. Send an inquiry with the form on this page or email <a href="mailto:sainath@dataengineerhub.blog">sainath@dataengineerhub.blog</a>.</p>
    `
  },
  {
    path: '/support',
    title: 'Support DataEngineer Hub — Buy Me a Coffee',
    description: 'Reader support for DataEngineer Hub: buy the author a coffee via UPI in India or PayPal internationally. Separate from sponsorship and advertising.',
    content: `
      <h1>Buy me a coffee</h1>
      <p>Everything here stays free to read, practise and run. If a guide, tool or drill saved you time, you can chip in toward keeping it that way — UPI in India, PayPal everywhere else. No account, no paywall unlocked, nothing owed either way.</p>
      <p>This is reader support, not advertising. Companies that want a labelled placement belong on <a href="/advertise/">Advertise</a>, where every paid placement is labelled and links are sponsored nofollow. A coffee buys no placement, link or say in what gets written.</p>
      <h2>Ways to support</h2>
      <ul>
        <li><strong>UPI (India):</strong> copy the UPI ID shown on this page in the interactive view and paste it into your UPI app.</li>
        <li><strong>PayPal (international):</strong> use the PayPal.me link shown on this page in the interactive view.</li>
      </ul>
      <h2>What support does</h2>
      <p>It offsets hosting and the time it takes to keep the library accurate. It does not change rankings, recommendations or corrections — those follow our <a href="/editorial-standards/">editorial standards</a> whoever is paying.</p>
    `
  },
  {
    // Utility shell (audit 26 Dec 2026): React-only route 404'd on
    // Hostinger because only pages:prepare wrote a shell. Essential
    // pass now writes dist/reading-list/index.html with its own
    // title/canonical (meta mirrors prepareCloudflarePages SHELL_META);
    // saved items themselves live in this browser (localStorage), so
    // the static body is the honest empty-state + browse path.
    path: '/reading-list',
    title: 'Reading List - DataEngineer Hub',
    description: 'Articles you saved on DataEngineer Hub, kept in this browser for later reading.',
    noindex: true,
    content: `
      <h1>Reading list</h1>
      <p>Articles you saved on DataEngineer Hub, kept in this browser for later reading. Saved items live on this device only \u2014 there is no account and nothing is sent to a server.</p>
      <p>Nothing saved yet? Open any article and tap <strong>Save for later</strong>, or start from the <a href="/articles/">article library</a>, the <a href="/weekly/">latest Weekly issue</a>, or the <a href="/interview-prep/">interview prep tracks</a>.</p>
    `
  },
  {
    path: '/contributors',
    title: 'Contributors - DataEngineer Hub Founder and Guest Authors',
    description: 'Meet Sainath Reddy, founder and owner of DataEngineer Hub, plus guest authors who publish production-tested tutorials under their own byline after editorial review.',
    content: `
      <h1>Contributors</h1>
      <p>DataEngineer Hub is not a content mill. Tutorials, cheat sheets, glossary entries, and tools are written by people who have run the stacks they describe. The founder and owner is <a href="/about/">Sainath Reddy</a>, a data engineer — listed on this page with a Founder &amp; Owner badge, not as a guest. Guest authors appear in this directory only after at least one piece has passed editorial review and gone live.</p>
      <p>That review is the same bar as staff content: technical accuracy, working examples where code is shown, a real name and bio, and no unedited AI drafts. If a guest post is wrong after publication, we patch it in public the same way we patch staff posts. Bylines are not sold, and we will not add a co-author who did not write the article.</p>

      <h2>How someone gets listed here</h2>
      <ol>
        <li>Editorial contributions are by invitation only. Exceptional pitches of one specific topic, with your background and two samples, go via <a href="/contribute">Write for Us</a>; no link, placement or publication is guaranteed.</li>
        <li>If the topic fits (Snowflake, dbt, Airflow, Spark, cloud data platforms, SQL, pipeline operations), we agree on outline and length before a full draft.</li>
        <li>Editors check facts, code, and structure. The author keeps the byline, bio, and optional LinkedIn / GitHub / site links.</li>
        <li>The piece is published in the <a href="/articles/">article library</a> and the author is added to this directory.</li>
      </ol>
      <p>We decline pitches that rephrase vendor docs, dump certification questions, or exist only to place a backlink. A useful guest post usually comes from a production incident, a migration, a cost save, or a design that other engineers can copy.</p>

      <h2>What contributors own after publication</h2>
      <ul>
        <li>Name, bio, photo, and optional profile links on the article and in this directory.</li>
        <li>Credit in RSS. Direct profile URLs currently redirect here so crawlers are not served empty shells; the interactive cards on this page (JavaScript) still open the in-app profile.</li>
        <li>The right to request a factual correction. Email <a href="mailto:sainath@dataengineerhub.blog">sainath@dataengineerhub.blog</a> with the slug and the wrong sentence.</li>
      </ul>

      <h2>How to use this page as a reader</h2>
      <p>Use the directory to see who writes here before you cite a guide. Staff work is concentrated on Snowflake cost and SQL, dbt project design, Airflow operations, and certification-style practice. Guest work is labeled on the article. If you only want production tutorials, start at <a href="/articles/">All Articles</a> or a category hub such as <a href="/category/snowflake/">Snowflake</a> or <a href="/category/dbt/">dbt</a>.</p>
      <p>Sponsorships are separate from bylines and are disclosed. See <a href="/advertise">Advertise</a> and the <a href="/disclaimer">disclaimer</a>. For a weekly email instead of browsing authors, use the <a href="/newsletter">newsletter</a>.</p>
    `
  },
  {
    // Prerendered (audit 23 Dec 2026): this indexable hub previously served
    // the SPA app shell, whose static HTML carried the homepage title,
    // description and canonical. Detail routes (/announcements/:slug) are
    // SSG-prerendered real files too (24 Dec 2026, no shell rule — invented
    // slugs 404); the live announcement list is appended to this hub's
    // static content at build time and React loads the same list here.
    path: '/announcements',
    title: 'Sponsored announcements - DataEngineer Hub',
    description: 'Paid product announcements and press releases from data-engineering companies, published on DataEngineer Hub and labeled as sponsored.',
    content: `
      <h1>Announcements</h1>
      <p>Product news and press releases from companies building data, API and AI tools. These are paid announcements, published as supplied with light editing. They are not reviews and I have not necessarily tested the products. For hands-on tutorials, read the <a href="/articles/">articles</a>.</p>
      <p>Every announcement on this page is labeled as sponsored, and commercial links are disclosed. Sponsored announcements never disguise themselves as editorial tutorials, and buying one does not buy a byline, a review or a ranking.</p>
      <h2>How announcements are handled</h2>
      <ul>
        <li>Submitted copy is checked for factual claims, working links and a clear product identity before it goes live.</li>
        <li>Each release keeps its own dated URL under this section so readers can cite exactly what was announced and when.</li>
        <li>We refuse casino, gambling, CBD and unrelated niches, and anything we would not put in front of working data engineers.</li>
      </ul>
      <p>Want to publish one? See <a href="/advertise/">advertising options</a>. For vendor changes that affect production work — pricing, retirements, table-format shifts — read <a href="/news/">Data Engineering News</a> instead.</p>
    `
  },
  {
    path: '/tag',
    title: 'Browse Article Tags - DataEngineer Hub',
    description: 'Browse DataEngineer Hub articles by tag: Snowflake, dbt, Airflow, Spark, SQL, cost optimization, certification, and more.',
    content: `
      <h1>Browse All Tags</h1>
      <p>Tags group individual tutorials by a narrower topic than a category. A Snowflake article might also be tagged Iceberg, Cortex, or cost-optimization so you can jump between related posts without scanning the full library.</p>
      <p>Every tag below has at least one published tutorial behind it, and each tag page lists the matching tutorials with titles and excerpts. Start with the high-volume tags — <a href="/tag/snowflake/">Snowflake</a>, <a href="/tag/data-engineering/">data engineering</a>, <a href="/tag/ai/">AI</a>, <a href="/tag/dbt/">dbt</a>, <a href="/tag/sql/">SQL</a>, <a href="/tag/cortex/">Cortex</a>, <a href="/tag/airflow/">Airflow</a>, and <a href="/tag/etl/">ETL</a> — or work through the full index.</p>
      <p>Prefer a broader view? Use <a href="/articles/">All Articles</a> or a category hub such as <a href="/category/snowflake/">Snowflake</a>, <a href="/category/dbt/">dbt</a>, <a href="/category/python/">Python</a>, or <a href="/category/sql/">SQL</a>. Cheat sheets and glossary terms are organised separately under <a href="/cheatsheets/">Cheat Sheets</a> and <a href="/glossary/">Glossary</a>.</p>
    `
  },
  {
    path: '/tools/snowflake-cost-calculator',
    title: 'Snowflake Pricing Guide and Cost Calculator: Credits, Editions, Storage',
    description: 'Snowflake pricing guide with calculator: Platform Credit prices by edition and region, Gen1/Gen2 warehouse rates, storage per TB-month, cloud services and AI Credits.',
    content: `
      <h1>Snowflake Pricing Guide and Cost Calculator</h1>
      <p><strong>Free, instant Snowflake pricing estimator.</strong> Enter your warehouse size, hours of usage, storage, and edition to see a live monthly and annual cost breakdown across compute, storage, cloud services, and serverless features like Cortex AI and Snowpipe.</p>

      <h2>How Snowflake Pricing Works</h2>
      <p>Snowflake bills three primary categories: <strong>compute</strong> (measured in credits), <strong>storage</strong> (per TB per month), and <strong>cloud services</strong> (metadata, auth, query compilation). Compute credits are consumed by virtual warehouses — X-Small warehouses burn 1 credit per hour, and each size doubles: Small (2), Medium (4), Large (8), X-Large (16), up to 6X-Large (512 credits/hour).</p>

      <h2>Credit Prices by Edition</h2>
      <ul>
        <li><strong>Standard Edition:</strong> 1.0x multiplier - the base price. Includes complete SQL data warehouse features.</li>
        <li><strong>Enterprise Edition:</strong> 1.5x - adds multi-cluster warehouses, materialized views, 90-day time travel, and column-level security.</li>
        <li><strong>Business Critical:</strong> 2.0x - adds HIPAA/PCI compliance, customer-managed keys, and private connectivity.</li>
        <li><strong>Virtual Private Snowflake (VPS):</strong> 3.0x in AWS US East ($6.00 vs $2.00 Standard), plus an annual deployment fee - fully isolated infrastructure for regulated industries.</li>
      </ul>

      <h2>Regional Price Variation</h2>
      <p>Credit prices vary significantly by cloud region. AWS US East (N. Virginia), Azure US East 2, and GCP US Central are the cheapest at roughly $2.00 per Standard credit. Prices vary by region: Singapore Standard is $2.50/credit and Tokyo $2.85, versus $2.00 in AWS US East and Mumbai. Storage is $23.00 per TB-month on demand in AWS US East, with capacity tiers down to $13.80. AI features bill separately in AI Credits ($2.00 global / $2.20 regional) — see <a href="/articles/snowflake-cortex-cost-comparison/">Snowflake AI pricing</a>. Rates checked 24 December 2026 against the Service Consumption Table effective 18 December 2026.</p>

      <h2>How to Estimate Your Snowflake Costs</h2>
      <ol>
        <li><strong>Choose your edition</strong> (Standard, Enterprise, Business Critical, or VPS) - each applies a credit-rate multiplier.</li>
        <li><strong>Pick your cloud region</strong> - credit prices and storage rates vary by cloud provider and geography.</li>
        <li><strong>Set warehouse size and usage</strong> - select XS through 6XL, then estimate hours per day and days per month the warehouse actively runs.</li>
        <li><strong>Add storage and serverless features</strong> - enter total storage in GB and toggle any serverless features (Snowpipe continuous ingest, Cortex AI LLM inference, Auto-Clustering).</li>
        <li><strong>Review monthly and annual estimate</strong> - the calculator shows compute, storage, cloud services, and serverless costs, plus potential savings from right-sizing your warehouse.</li>
      </ol>

      <h2>Top Ways to Cut Snowflake Costs</h2>
      <ul>
        <li><strong>Aggressive auto-suspend:</strong> Set warehouses to suspend after 60 seconds of idle. For bursty workloads this stops paying for idle time; measure your idle share before quoting a saving.</li>
        <li><strong>Right-size warehouses:</strong> Moving from Large (8 credits/hr) to Medium (4 credits/hr) halves compute cost - test whether queries still meet SLAs at the smaller size.</li>
        <li><strong>Resource monitors:</strong> Cap monthly credit usage per warehouse with automatic suspend-on-threshold actions.</li>
        <li><strong>Query tagging + Account Usage review:</strong> Identify top spending queries and optimize or cache them.</li>
        <li><strong>Partition pruning and clustering keys:</strong> Properly clustered tables reduce scanned micro-partitions, cutting query time and credits.</li>
        <li><strong>Materialized views only when justified:</strong> They reduce query time but consume maintenance credits - use them only when queried far more often than the underlying table changes.</li>
      </ul>

      <h2>Frequently Asked Questions</h2>
      <h3>How are Snowflake credits calculated?</h3>
      <p>Credits are consumed per second of warehouse run time, billed at a rate determined by warehouse size. A 60-second minimum applies when a warehouse resumes from suspend.</p>

      <h3>What is the cheapest Snowflake edition?</h3>
      <p>Standard Edition at 1.0x credit rate. Enterprise is 1.5x, Business Critical is 2.0x, and VPS is 3.0x in AWS US East, plus an annual deployment fee.</p>

      <h3>Does auto-suspend really save money?</h3>
      <p>Yes, significantly. A Medium warehouse running 24/7 costs about 2,880 credits per month. Auto-suspend after 60 seconds of idle stops paying for idle time on bursty workloads.</p>

      <h3>What counts as cloud services billing?</h3>
      <p>Cloud Services handle query compilation, metadata, authentication, and transaction coordination. Snowflake gives a 10% free allowance against compute credits - only usage above 10% is billed.</p>

      <h3>Is on-demand or capacity storage cheaper?</h3>
      <p>On-demand storage is $23.00 per TB-month in AWS US East. Capacity storage tiers go down to $13.80/TB/month at the largest commitment.</p>

      <h3>How do I estimate Cortex AI costs?</h3>
      <p>Cortex AI bills in AI Credits ($2.00 global / $2.20 regional), separate from warehouse credits. AI_CLASSIFY is 1.62 AI Credits per million tokens, so 10M tokens is about 16.2 AI Credits, roughly $32.40 at global routing, plus warehouse credits.</p>

      <h3>Why is my Snowflake bill higher than the calculator estimate?</h3>
      <p>Common culprits include warehouses not auto-suspending, cloud services usage above 10%, replication and data transfer, serverless features (Snowpipe, Tasks), and Search Optimization Service. Use Account Usage views to audit actual credits.</p>

      <h3>Does this calculator include multi-cluster warehouses?</h3>
      <p>Yes - cluster count multiplies compute credits linearly. A Medium warehouse with 3 clusters running 8 hours consumes 4 x 8 x 3 = 96 credits before edition multiplier.</p>

      <h2>Disclaimer</h2>
      <p>Estimates are based on publicly documented Snowflake list pricing as of 2026. Actual costs depend on your contract, your contracted rates (Platform Credit discounts do not apply to AI Credits), and real usage patterns. This tool is for planning purposes only - always verify against your Account Usage views for authoritative billing data.</p>
    `
  },
  {
    path: '/tools/snowflake-credit-cost',
    title: 'Snowflake Credit Cost Converter 2026 - Instant USD Calculator',
    description: 'How much does a Snowflake credit cost? Convert credits to USD by edition (Standard/Enterprise/BC/VPS) and region. Free instant price converter.',
    content: `
      <h1>Snowflake Credit Cost Converter</h1>
      <p><strong>Convert any number of Snowflake credits to US dollars instantly.</strong> Price depends on two inputs: your edition (Standard, Enterprise, Business Critical, or VPS) and your cloud region (AWS, Azure, or GCP).</p>

      <h2>How much does one Snowflake credit cost?</h2>
      <p>A single Snowflake credit costs between <strong>$2.00</strong> (AWS US East or GCP US Central on Standard edition) and <strong>$7.50</strong> (AWS Singapore on VPS edition at 3.0x). The formula is simple: <code>credit_price = region_base_price x edition_multiplier</code>. Multipliers are Standard 1.0x, Enterprise 1.5x, Business Critical 2.0x, and VPS 3.0x in AWS US East, plus an annual deployment fee.</p>

      <h2>Regional Credit Price Reference</h2>
      <ul>
        <li><strong>AWS US East (N. Virginia):</strong> $2.00 Standard, $3.00 Enterprise, $4.00 Business Critical, $6.00 VPS</li>
        <li><strong>AWS EU (Ireland/Frankfurt):</strong> $2.60 Standard, $3.90 Enterprise, $5.20 Business Critical</li>
        <li><strong>AWS Asia Pacific (Singapore):</strong> $2.50 Standard; Tokyo $2.85 Standard; Mumbai $2.00 Standard</li>
        <li><strong>Azure US East 2:</strong> $2.00 Standard (matches AWS US)</li>
        <li><strong>GCP US Central:</strong> $2.00 Standard (matches AWS US)</li>
      </ul>

      <h2>Why regional pricing differs</h2>
      <p>Snowflake prices credits by region; check the Service Consumption Table for your exact region and edition before budgeting, and weigh data-residency and egress costs before moving a workload for a credit-price difference.</p>

      <h2>Can I get a discount?</h2>
      <p>Capacity commitments can reduce Platform Credit prices versus on demand; the discount is order-form specific, and it does not apply to AI Credits. Compare committed versus on-demand at your actual usage before signing.</p>

      <h2>Related Tools</h2>
      <p>Use our <a href="/tools/snowflake-cost-calculator/">full Snowflake Cost Calculator</a> to factor warehouse size, hours of use, storage, and serverless features into a complete monthly estimate. For single-query cost estimation, use the <a href="/tools/snowflake-query-cost-estimator/">Query Cost Estimator</a>. To pick the right warehouse size for your workload, see the <a href="/tools/snowflake-warehouse-sizing/">Warehouse Sizing Estimator</a>.</p>
    `
  },
  {
    path: '/tools/snowflake-query-cost-estimator',
    title: 'Snowflake Query Cost Estimator 2026 - Price Per Query Calculator',
    description: 'Estimate Snowflake query cost from bytes scanned and warehouse size. See cost per query plus daily and monthly projections. Free interactive tool.',
    content: `
      <h1>Snowflake Query Cost Estimator</h1>
      <p><strong>Estimate the cost of a single Snowflake query</strong> from bytes scanned, warehouse size, edition, and region. Includes the 60-second resume minimum and scales to daily and monthly totals.</p>

      <h2>How is query cost calculated in Snowflake?</h2>
      <p>Snowflake bills per second of warehouse uptime, not per query directly. The formula is: <code>query_cost = (credits_per_hour x runtime_in_hours) x price_per_credit</code>. An XS warehouse runs at 1 credit/hour; each size doubles. A 60-second minimum applies every time a warehouse resumes from auto-suspend, so a 2-second query on a freshly-resumed warehouse is billed as 60 seconds.</p>

      <h2>Why bytes scanned matters</h2>
      <p>Bytes scanned is the best predictor of runtime. Less pruning means more bytes scanned, which means longer runtime, which means higher cost. Three levers reduce bytes scanned: (1) <strong>clustering keys</strong> on high-cardinality filter columns, (2) <strong>Search Optimization Service</strong> for point lookups, and (3) <strong>materialized views</strong> for repeated aggregations.</p>

      <h2>How to find bytes scanned for your query</h2>
      <ol>
        <li>Open Snowsight -&gt; Activity -&gt; Query History</li>
        <li>Click the query ID and view the Query Profile panel</li>
        <li>Read "Bytes scanned" from the TableScan nodes</li>
        <li>Or query: <code>SELECT BYTES_SCANNED FROM SNOWFLAKE.ACCOUNT_USAGE.QUERY_HISTORY WHERE QUERY_ID = '...'</code></li>
      </ol>

      <h2>Is a bigger warehouse more expensive per query?</h2>
      <p>Not necessarily. A 2XL that finishes in 10 seconds can cost the same as a Small that runs for 160 seconds. When queries spill to remote disk on smaller sizes, bumping up a size is often cheaper <em>and</em> faster. Use the Query Profile to check for spillage before deciding.</p>

      <h2>Related Tools</h2>
      <p>See the <a href="/tools/snowflake-cost-calculator/">full cost calculator</a> for full-workload estimation, the <a href="/tools/snowflake-warehouse-sizing/">warehouse sizing estimator</a> to pick the right size, and the <a href="/tools/snowflake-credit-cost/">credit converter</a> for credit-to-USD lookups. Also see our guide on <a href="/articles/snowflake-query-optimization-guide-2026/">Snowflake query optimization</a>.</p>
    `
  },
  {
    path: '/tools/snowflake-warehouse-sizing',
    title: 'Snowflake Warehouse Sizing Estimator 2026 - Pick XS-6XL by Workload',
    description: 'Which Snowflake warehouse size should you use? Enter workload type, data volume, and concurrency - get an instant XS-6XL recommendation plus monthly cost.',
    content: `
      <h1>Snowflake Warehouse Sizing Estimator</h1>
      <p><strong>Get a starting-point warehouse size (XS to 6XL)</strong> based on workload type, data volume, and concurrency. Use it as a first cut, then right-size using real query profiles on production data.</p>

      <h2>How should I choose a Snowflake warehouse size?</h2>
      <p>Start small (XS or S) and monitor query runtimes. If queries routinely exceed your latency SLA or spill to remote disk, bump up one size. Bigger warehouses finish faster and often cost the same - a 2XL running 30 seconds may equal a Small running 8 minutes. Size to your critical-path query, not to your smallest queries.</p>

      <h2>Warehouse sizes and credit consumption</h2>
      <ul>
        <li><strong>X-Small (XS):</strong> 1 credit/hour - dev, sandbox, small dashboards</li>
        <li><strong>Small (S):</strong> 2 credits/hour - small ETL, simple BI</li>
        <li><strong>Medium (M):</strong> 4 credits/hour - typical production BI and ETL</li>
        <li><strong>Large (L):</strong> 8 credits/hour - heavier ETL, feature engineering</li>
        <li><strong>X-Large (XL):</strong> 16 credits/hour - large batch jobs, ML prep</li>
        <li><strong>2XL-6XL:</strong> 32-512 credits/hour - massive data volumes (only when needed)</li>
      </ul>

      <h2>When do I need multi-cluster warehouses?</h2>
      <p>Multi-cluster solves concurrency, not data volume. If 30+ BI users fire queries simultaneously and some queue for 10+ seconds, enable multi-cluster with auto-scale. Snowflake will spin up additional clusters only when concurrent demand exceeds one cluster's capacity, then scale back down.</p>

      <h2>Workload-based sizing heuristics</h2>
      <ul>
        <li><strong>BI / Dashboards:</strong> Latency-sensitive. Prefer one size larger with multi-cluster for concurrency.</li>
        <li><strong>Ad-hoc / exploration:</strong> Moderate data, relaxed latency. M or L works well.</li>
        <li><strong>ETL / batch:</strong> Throughput-sensitive. Size to the largest table scanned per query.</li>
        <li><strong>ML feature prep:</strong> Often massive joins. L to 2XL is typical; check for remote disk spillage.</li>
        <li><strong>Dev / sandbox:</strong> Always XS. Use resource monitors to cap spend.</li>
      </ul>

      <h2>How to validate your size</h2>
      <ol>
        <li>Run your top 10 queries on the recommended warehouse</li>
        <li>In each Query Profile, check for "Bytes spilled to remote storage" - any remote spill means the size is too small</li>
        <li>Check WAREHOUSE_LOAD_HISTORY - if average load is consistently &gt;1.0, add multi-cluster</li>
        <li>Check QUEUED_LOAD_PERCENTAGE - sustained queueing &gt;10s means concurrency is saturating</li>
        <li>Review WAREHOUSE_METERING_HISTORY after a week and right-size down if utilization is low</li>
      </ol>

      <h2>Related Tools</h2>
      <p>See the <a href="/tools/snowflake-cost-calculator/">full cost calculator</a> for total monthly spend modeling, the <a href="/tools/snowflake-query-cost-estimator/">query cost estimator</a> for single-query pricing, and the <a href="/tools/snowflake-credit-cost/">credit-to-USD converter</a> for quick price lookups. See also <a href="/articles/snowflake-cost-optimization-techniques-2026/">12 Snowflake cost optimization techniques</a>.</p>
    `
  },
  buildToolsHubPage(),
  {
    path: '/tools/databricks-cost-calculator',
    title: 'Free Databricks Cost Calculator 2026 - DBU + VM Pricing Estimator',
    description: 'Estimate monthly Databricks cost. Pick a SKU (Jobs, All-Purpose, SQL, Serverless), cluster size and runtime hours to see DBU spend plus cloud VM cost.',
    content: `
      <h1>Databricks Cost Calculator</h1>
      <p><strong>Estimate your total monthly Databricks spend</strong> across DBU (Databricks Units) and underlying cloud VM cost. Choose SKU, cluster size, runtime hours, and cloud - get an instant monthly total with a side-by-side Snowflake comparison.</p>

      <h2>How is Databricks billed?</h2>
      <p>Databricks charges you in two parts: <strong>DBUs</strong> (Databricks Unit consumption based on compute type and tier) and the <strong>underlying cloud VM cost</strong> (EC2 / Azure VM / GCE). Serverless SKUs bundle both into a single DBU rate so the VM line disappears, but the effective per-hour cost is higher because Databricks is now managing the VMs for you.</p>

      <h2>What are the main Databricks SKUs and DBU rates?</h2>
      <ul>
        <li><strong>Jobs Compute (Standard):</strong> $0.15/DBU - batch workloads, ETL pipelines, scheduled notebooks</li>
        <li><strong>Jobs Compute Photon:</strong> $0.22/DBU - Photon-accelerated Spark for 2-5x faster query performance</li>
        <li><strong>All-Purpose Compute:</strong> $0.55/DBU - interactive notebooks, shared clusters, dev/exploration</li>
        <li><strong>All-Purpose Photon:</strong> $0.65/DBU - interactive workloads with Photon acceleration</li>
        <li><strong>SQL Compute Classic:</strong> $0.22/DBU - BI dashboards, ad-hoc SQL, Databricks SQL warehouses</li>
        <li><strong>SQL Compute Pro:</strong> $0.55/DBU - unity catalog, query federation, advanced SQL features</li>
        <li><strong>SQL Serverless:</strong> $0.70/DBU - instant-start, auto-scaling, no VM management</li>
        <li><strong>Model Serving Serverless:</strong> $0.07-0.30/DBU - ML inference endpoints</li>
      </ul>

      <h2>Databricks vs Snowflake: how do the costs compare?</h2>
      <p>Direct comparison is tricky because the units differ. Snowflake charges per-credit (a Medium warehouse = 4 credits/hour = ~$16/hour on Enterprise), while Databricks charges DBU + VM. For a rough equivalent: a Databricks M5.xlarge Jobs Photon cluster with 4 workers runs around $7-9/hour all-in, vs a Snowflake Medium at $16/hour - but Databricks needs you to manage cluster startup/shutdown, while Snowflake auto-suspends in seconds. Factor in dev-time savings when comparing.</p>

      <h2>Pro tips to reduce Databricks spend</h2>
      <ul>
        <li><strong>Use Jobs clusters for production</strong> - never All-Purpose, which is 3x more expensive per DBU.</li>
        <li><strong>Enable Photon on CPU-heavy SQL and ETL</strong> - the 1.5x DBU premium typically cuts runtime by 2-5x.</li>
        <li><strong>Use spot instances</strong> on driver + workers for non-SLA jobs - 70-90% VM cost reduction.</li>
        <li><strong>Set auto-termination to 10-20 min on All-Purpose clusters</strong> - idle clusters are the #1 cost leak.</li>
        <li><strong>Right-size with cluster event logs</strong> - if CPU rarely exceeds 40%, downsize one tier.</li>
      </ul>

      <h2>Related reading</h2>
      <p>Compare against Snowflake with our <a href="/tools/snowflake-cost-calculator/">Snowflake Cost Calculator</a>, read the <a href="/cheatsheets/databricks/">Databricks cheat sheet</a>, and explore the <a href="/tools/cloud-data-warehouse-cost-comparison/">Cloud Warehouse Cost Comparison</a> for platform comparison guidance.</p>
    `
  },
  {
    path: '/tools/dbt-cloud-cost-calculator',
    title: 'dbt Cloud Cost Calculator 2026 - Developer vs Team vs Enterprise Pricing',
    description: 'Estimate dbt Cloud monthly cost by plan, seats, model runs, and CI builds. Compare Developer ($0), Team ($100/seat), Enterprise - pick the right tier.',
    content: `
      <h1>dbt Cloud Cost Calculator</h1>
      <p><strong>Estimate your dbt Cloud subscription cost</strong> across Developer (free), Team, and Enterprise plans. Factor in seats, monthly model runs, CI builds, and overage charges to pick the plan that actually fits your usage pattern.</p>

      <h2>dbt Cloud plans in 2026</h2>
      <ul>
        <li><strong>Developer:</strong> Free - 1 developer seat, 3000 successful models built/month, basic scheduling, public Git integration. Best for solo developers and small teams evaluating dbt.</li>
        <li><strong>Team:</strong> $100/developer seat/month - up to 8 seats, 15,000 successful models/month (pooled), SSO, environments, CI. Best for 3-8 developer teams.</li>
        <li><strong>Enterprise:</strong> Custom pricing - unlimited seats, dedicated support, private Git, audit logs, multi-tenancy, SOC 2. Best for 10+ developer organizations with compliance needs.</li>
      </ul>

      <h2>How do model runs get counted?</h2>
      <p>A "successful model built" is a single model (view, table, or incremental) that dbt executes successfully. A typical project with 100 models run 4x/day across dev + prod = ~12,000 models/month - that pushes you from Developer into Team territory. CI jobs count too; each PR that triggers a full refresh adds another 100 models per PR.</p>

      <h2>When should I upgrade from Developer to Team?</h2>
      <ul>
        <li>You've hit 3000 models/month and CI builds are getting throttled.</li>
        <li>You have 2+ developers needing their own IDE sessions.</li>
        <li>You need SSO or environments (dev/staging/prod separation).</li>
        <li>You want slim CI (only run models affected by PR changes) for faster feedback.</li>
      </ul>

      <h2>Cost optimization tips for dbt Cloud</h2>
      <ul>
        <li><strong>Use incremental models</strong> - drops model runtime 10-100x on large tables, reducing model-count pressure and warehouse cost.</li>
        <li><strong>Enable slim CI</strong> - only run models modified in the PR plus downstream dependencies.</li>
        <li><strong>Materialize as views for small reference tables</strong> - views don't count against run budgets the same way (no data rewrite).</li>
        <li><strong>Avoid hourly full-refreshes</strong> - most dim/fact tables only need a nightly full run plus hourly incrementals.</li>
      </ul>

      <h2>Related reading</h2>
      <p>See the <a href="/cheatsheets/dbt-commands/">dbt cheat sheet</a> for commands and macros, and <a href="/cheatsheets/data-engineering-interview-questions/">interview questions</a> for dbt topics covered by hiring managers.</p>
    `
  },
  {
    path: '/tools/sql-formatter',
    title: 'Free SQL Formatter 2026 - Pretty-Print SQL in Browser (No Upload)',
    description: 'Paste messy SQL, get pretty-printed output instantly. Supports Snowflake, Postgres, BigQuery, MySQL syntax. Runs in browser - nothing sent to server.',
    content: `
      <h1>Free SQL Formatter</h1>
      <p><strong>Paste any SQL query and get clean, indented output in milliseconds.</strong> Supports major keywords, subqueries, CTEs, and dialects including Snowflake, Postgres, BigQuery, and MySQL. Runs fully in your browser - your SQL never leaves the page.</p>

      <h2>Why format SQL?</h2>
      <p>Well-formatted SQL is easier to code-review, easier to debug, and easier to compare against version control diffs. A single-line 500-character query with nested subqueries is a code smell waiting for a production incident. Auto-formatting enforces consistency across teams and eliminates entire categories of "but mine looks different" disputes in PRs.</p>

      <h2>Formatting rules applied</h2>
      <ul>
        <li><strong>Major keywords uppercased:</strong> SELECT, FROM, WHERE, JOIN, GROUP BY, ORDER BY, HAVING, UNION, WITH</li>
        <li><strong>Sub-keywords uppercased:</strong> ON, AS, AND, OR, IN, BETWEEN, LIKE, IS NULL, NOT NULL</li>
        <li><strong>String literals preserved:</strong> quoted strings and comments are protected before keyword transforms</li>
        <li><strong>Paren-based indentation:</strong> subqueries and window specs indent by 2 spaces per depth level</li>
        <li><strong>One clause per line:</strong> each major keyword starts a new line at the correct indent level</li>
      </ul>

      <h2>Supported dialects</h2>
      <p>The formatter is dialect-aware for the most common variants - Snowflake QUALIFY clauses, Postgres DISTINCT ON, BigQuery STRUCT/ARRAY literals, and MySQL backtick identifiers all pass through intact. Unusual dialects may need minor manual cleanup.</p>

      <h2>Is this private?</h2>
      <p>Yes. The formatter runs entirely in your browser using JavaScript - no network request is made, no SQL is logged, and nothing is stored. You can even use it offline once the page is loaded.</p>

      <h2>Related reading</h2>
      <p>See the <a href="/cheatsheets/sql-window-functions/">SQL window functions cheat sheet</a>, <a href="/cheatsheets/snowflake-sql/">Snowflake SQL cheat sheet</a>, and <a href="/cheatsheets/databricks/">Databricks cheat sheet</a> for syntax references.</p>
    `
  },
  {
    path: '/tools/cron-expression-builder',
    title: 'Free Cron Expression Builder 2026 - Build + Preview Next 5 Runs',
    description: 'Build cron expressions visually or paste existing schedules. See next 5 run times, plain-English description, 11 common presets. Works for cron, Airflow, dbt.',
    content: `
      <h1>Free Cron Expression Builder</h1>
      <p><strong>Build, preview, and validate cron expressions without guessing.</strong> Enter a schedule, see the next 5 run times, get a plain-English description, or pick from 11 common presets. Works for cron, Airflow DAGs, dbt Cloud schedules, and Snowflake tasks.</p>

      <h2>What is a cron expression?</h2>
      <p>Cron expressions define recurring schedules using 5 fields: minute (0-59), hour (0-23), day-of-month (1-31), month (1-12), and day-of-week (0-6, where 0 = Sunday). Each field can be a specific number, a range (1-5), a list (1,3,5), a step (*/15), or a wildcard (*).</p>

      <h2>11 common presets included</h2>
      <ul>
        <li><strong>Every 5 minutes:</strong> */5 * * * * - frequent polls, health checks</li>
        <li><strong>Every hour:</strong> 0 * * * * - hourly rollups, metric snapshots</li>
        <li><strong>Every 15 minutes during business hours:</strong> */15 9-17 * * 1-5</li>
        <li><strong>Daily at midnight:</strong> 0 0 * * * - classic nightly batch window</li>
        <li><strong>Daily at 2 AM:</strong> 0 2 * * * - common for ETL to avoid business-hours contention</li>
        <li><strong>Weekdays at 9 AM:</strong> 0 9 * * 1-5 - business-day reports</li>
        <li><strong>Weekly (Sunday midnight):</strong> 0 0 * * 0 - weekly rollups</li>
        <li><strong>Monthly (1st at 3 AM):</strong> 0 3 1 * * - month-end close</li>
        <li><strong>Quarterly (1st of Jan/Apr/Jul/Oct):</strong> 0 3 1 1,4,7,10 *</li>
        <li><strong>Every 30 seconds:</strong> Not supported - cron's smallest unit is 1 minute</li>
      </ul>

      <h2>Where does this work?</h2>
      <ul>
        <li><strong>Unix cron:</strong> paste the expression into your crontab</li>
        <li><strong>Airflow:</strong> use schedule_interval="0 3 * * *"</li>
        <li><strong>dbt Cloud:</strong> paste into the job schedule field</li>
        <li><strong>Snowflake tasks:</strong> wrap in SCHEDULE = 'USING CRON 0 3 * * * UTC'</li>
        <li><strong>GitHub Actions:</strong> schedule.cron field</li>
        <li><strong>Kubernetes CronJobs:</strong> spec.schedule field</li>
      </ul>

      <h2>Common cron pitfalls</h2>
      <ul>
        <li><strong>Timezones:</strong> most systems interpret cron in UTC by default. Snowflake tasks need an explicit timezone in the USING CRON clause.</li>
        <li><strong>Day-of-month and day-of-week together:</strong> in Unix cron these are OR-ed, not AND-ed. 0 0 1 * 1 means "midnight on the 1st OR every Monday".</li>
        <li><strong>DST (Daylight Saving Time):</strong> schedules set in local time can skip or repeat on DST boundaries. Prefer UTC for reliable scheduling.</li>
      </ul>

      <h2>Related reading</h2>
      <p>See the <a href="/cheatsheets/airflow-essentials/">Airflow cheat sheet</a>, <a href="/cheatsheets/airflow-best-practices/">Airflow best practices</a>, and <a href="/cheatsheets/category/orchestration/">orchestration cheat sheets</a> for scheduling patterns.</p>
    `
  },
  {
    path: '/tools/json-to-sql-ddl',
    title: 'Free JSON to SQL Schema Converter 2026 - DDL for Snowflake, Postgres, BigQuery',
    description: 'Paste JSON, get CREATE TABLE DDL. Auto-infers types across samples, tracks nullability. Supports Snowflake, Postgres, BigQuery, ANSI SQL dialects.',
    content: `
      <h1>Free JSON to SQL Schema Converter</h1>
      <p><strong>Turn any JSON sample into a CREATE TABLE statement in seconds.</strong> The converter infers column types from your data, promotes types across multiple samples (e.g., INT + FLOAT = FLOAT), and tracks nullability when fields are missing from any row. Supports Snowflake, Postgres, BigQuery, and ANSI SQL.</p>

      <h2>How does type inference work?</h2>
      <p>For each field, the tool walks every sample, records the observed type (boolean, integer, float, string, object, array, null), then picks the most permissive compatible type. If a field shows up as INT in one sample and FLOAT in another, the output column becomes FLOAT. If any sample is missing the field, the column becomes nullable. Nested objects become VARIANT (Snowflake) or JSONB (Postgres) or STRUCT (BigQuery).</p>

      <h2>Supported output dialects</h2>
      <ul>
        <li><strong>Snowflake:</strong> VARCHAR, NUMBER, FLOAT, BOOLEAN, VARIANT for nested, ARRAY for arrays</li>
        <li><strong>Postgres:</strong> TEXT, BIGINT, DOUBLE PRECISION, BOOLEAN, JSONB for nested/arrays</li>
        <li><strong>BigQuery:</strong> STRING, INT64, FLOAT64, BOOL, STRUCT&lt;...&gt; for nested, ARRAY&lt;...&gt; for arrays</li>
        <li><strong>ANSI SQL:</strong> VARCHAR, BIGINT, DOUBLE, BOOLEAN - safe for most databases</li>
      </ul>

      <h2>Best practices for schema inference</h2>
      <ul>
        <li><strong>Paste at least 10-20 samples</strong> - single samples miss optional fields and type variation.</li>
        <li><strong>Include boundary cases</strong> - rows with nulls, empty strings, zero, max-length strings.</li>
        <li><strong>Review nullability</strong> - the tool marks fields nullable conservatively; tighten to NOT NULL where the business guarantees presence.</li>
        <li><strong>Validate against production</strong> - for high-cardinality string fields, check actual max-length before committing to VARCHAR(255).</li>
      </ul>

      <h2>Common gotchas</h2>
      <ul>
        <li><strong>JSON numbers without decimals are treated as integers</strong> - if you expect fractional values, include at least one sample with a decimal.</li>
        <li><strong>Date strings stay as VARCHAR</strong> - JSON has no native date type; cast downstream.</li>
        <li><strong>Deeply nested objects</strong> - most dialects handle 2-3 levels well; beyond that, consider flattening.</li>
      </ul>

      <h2>Related reading</h2>
      <p>See <a href="/cheatsheets/snowflake-sql/">Snowflake SQL cheat sheet</a> (VARIANT usage), <a href="/cheatsheets/snowflake-semi-structured-interview/">Snowflake semi-structured interview</a> (FLATTEN/LATERAL), and <a href="/cheatsheets/databricks/">Databricks cheat sheet</a> (Delta/Photon) for dialect-specific handling.</p>
    `
  },
  {
    path: '/tools/csv-to-sql',
    title: 'CSV to SQL Converter 2026 - Free INSERT + CREATE TABLE Generator',
    description: 'Paste CSV, get CREATE TABLE DDL and INSERT statements with inferred types. Supports Snowflake, PostgreSQL, BigQuery, ANSI SQL. RFC 4180 parser, client-side.',
    content: `
      <h1>Free CSV to SQL Converter</h1>
      <p><strong>Convert any CSV into CREATE TABLE DDL and INSERT statements instantly.</strong> Paste your CSV data, pick a target dialect (Snowflake, PostgreSQL, BigQuery, or ANSI SQL), and get a complete scaffold with inferred column types. Parser follows RFC 4180 for quoted fields, escaped quotes, and embedded commas. All processing runs in your browser.</p>

      <h2>How does the type inference work?</h2>
      <p>Every column is scanned across all non-empty values. If all values match an integer pattern, the column is typed as NUMBER(38,0) for Snowflake, BIGINT for Postgres, or INT64 for BigQuery. Decimals get NUMBER(38,10) / NUMERIC. ISO dates (YYYY-MM-DD) become DATE; ISO timestamps become TIMESTAMP. Booleans (true/false) become BOOLEAN. Any value that breaks a numeric pattern downgrades the column to VARCHAR / STRING / TEXT - with length picked by the longest observed value.</p>

      <h2>Supported CSV features</h2>
      <ul>
        <li><strong>Quoted fields</strong> - cells wrapped in double quotes can contain commas, newlines, and escaped double-quotes (written as "").</li>
        <li><strong>Alternative delimiters</strong> - choose comma, tab (TSV), semicolon, or pipe for international CSV exports.</li>
        <li><strong>Header detection</strong> - optional toggle; first row can be column names or the first data row.</li>
        <li><strong>Mixed-type columns</strong> - any non-numeric value in a numeric column correctly downgrades to VARCHAR.</li>
      </ul>

      <h2>When to use INSERT vs bulk-load (COPY INTO)</h2>
      <p>Generated INSERT statements are ideal for seeding test data, dbt seeds, fixtures, and small lookup tables (under ~1,000 rows). For production ingestion of larger CSVs, use bulk-load commands - they are 100-1000x faster and cheaper than INSERT-per-row. Use this tool to generate just the CREATE TABLE DDL, then:</p>
      <ul>
        <li><strong>Snowflake:</strong> <code>COPY INTO my_table FROM @stage/file.csv FILE_FORMAT = (TYPE = CSV SKIP_HEADER = 1)</code></li>
        <li><strong>PostgreSQL:</strong> <code>\\COPY my_table FROM 'file.csv' CSV HEADER</code></li>
        <li><strong>BigQuery:</strong> <code>bq load --source_format=CSV --skip_leading_rows=1 dataset.table gs://bucket/file.csv</code></li>
        <li><strong>Redshift:</strong> <code>COPY my_table FROM 's3://bucket/file.csv' IAM_ROLE '...' CSV IGNOREHEADER 1</code></li>
      </ul>

      <h2>Security and privacy</h2>
      <p>The CSV parser and SQL generator run 100% in your browser. No data is uploaded, nothing is stored, and the tool works offline after first load. Paste internal or regulated data with confidence - nothing leaves your machine.</p>

      <h2>Related tools and reading</h2>
      <p>See the <a href="/tools/json-to-sql-ddl/">JSON to SQL DDL Generator</a> for JSON inputs, the <a href="/tools/sql-formatter/">SQL Formatter</a> to pretty-print the output, and the <a href="/tools/dbt-schema-generator/">dbt Schema.yml Generator</a> to turn your new CREATE TABLE into a full dbt staging scaffold. For Snowflake loading patterns see <a href="/cheatsheets/snowflake-sql/">Snowflake SQL reference</a>.</p>
    `
  },
  {
    path: '/tools/dbt-schema-generator',
    title: 'dbt Schema.yml Generator 2026 - CREATE TABLE to dbt Scaffold',
    description: 'Paste a CREATE TABLE statement, get a dbt schema.yml with inferred tests, a staging SQL model, and a sources.yml entry. No warehouse connection. Free, client-side.',
    content: `
      <h1>Free dbt Schema.yml Generator</h1>
      <p><strong>Turn any CREATE TABLE into a complete dbt scaffold in one click.</strong> Paste a CREATE TABLE statement - from Snowflake, PostgreSQL, Redshift, BigQuery, or ANSI SQL - and get three artifacts: a <code>schema.yml</code> with inferred <code>unique</code> and <code>not_null</code> tests, a <code>staging SQL model</code> using the canonical <code>with source, renamed</code> pattern, and a <code>sources.yml</code> entry with freshness checks. No warehouse connection, no dbt codegen, no account required.</p>

      <h2>Why use a dbt schema generator?</h2>
      <p>Writing schema.yml files by hand is tedious and error-prone. <code>dbt codegen</code> does this against a live warehouse connection, but sometimes you don't have one yet - you're reviewing a CREATE TABLE in a pull request, designing a new staging layer from a data-contract doc, or bootstrapping a dbt project offline. This tool solves the offline case. Feed it any CREATE TABLE and get a schema.yml starting point in seconds.</p>

      <h2>What tests get inferred?</h2>
      <ul>
        <li><strong>PRIMARY KEY</strong> columns -&gt; both <code>unique</code> and <code>not_null</code> tests. PK enforces both invariants.</li>
        <li><strong>Columns named <code>id</code></strong> -&gt; both <code>unique</code> and <code>not_null</code> by convention - treated as surrogate keys.</li>
        <li><strong>NOT NULL columns</strong> (without PK) -&gt; <code>not_null</code> test. DDL explicitly requires a value.</li>
        <li><strong>Nullable columns</strong> -&gt; no auto-tests. Add <code>accepted_values</code>, <code>relationships</code>, or <code>dbt_utils.expression_is_true</code> manually based on business logic.</li>
      </ul>

      <h2>Generated artifacts explained</h2>
      <h3>schema.yml</h3>
      <p>A dbt YAML doc with <code>version: 2</code>, a single <code>models:</code> entry, column list with descriptions and tests. Column descriptions are inferred from naming conventions (_id columns become foreign-key descriptions, _at columns become event timestamps, status/amount/email get intuitive descriptions). Always review and rewrite with business context - good column documentation is the single highest-ROI item in a dbt project.</p>

      <h3>Staging SQL model</h3>
      <p>A .sql file using the dbt style-guide pattern: <code>with source as (...), renamed as (...) select * from renamed</code>. The source CTE pulls from <code>{{ source('...', '...') }}</code>; the renamed CTE is where you add column casts, renames, or surrogate keys like <code>{{ dbt_utils.generate_surrogate_key(['order_id']) }}</code>.</p>

      <h3>sources.yml</h3>
      <p>A <code>sources.yml</code> entry with <code>loaded_at_field</code> and <code>freshness</code> thresholds (warn after 12 hours, error after 24 hours - tune to your SLA). Lets you run <code>dbt source freshness</code> to detect stale ingestion.</p>

      <h2>Where to place the generated files</h2>
      <ol>
        <li><strong>Staging SQL</strong> -&gt; <code>models/staging/&lt;source&gt;/stg_&lt;table&gt;.sql</code></li>
        <li><strong>schema.yml</strong> -&gt; <code>models/staging/&lt;source&gt;/schema.yml</code> (one file per source folder is the dbt style-guide convention)</li>
        <li><strong>sources.yml</strong> -&gt; <code>models/staging/&lt;source&gt;/sources.yml</code></li>
        <li>Run <code>dbt build --select stg_&lt;table&gt;+</code> to compile, test, and materialize the model.</li>
      </ol>

      <h2>Related tools and reading</h2>
      <p>Need a CREATE TABLE first? Use the <a href="/tools/json-to-sql-ddl/">JSON to SQL DDL Generator</a> or the <a href="/tools/csv-to-sql/">CSV to SQL Converter</a>, then pipe the output here. Price your dbt Cloud usage with the <a href="/tools/dbt-cloud-cost-calculator/">dbt Cloud Cost Calculator</a>. For dbt command syntax see the <a href="/cheatsheets/dbt-commands/">dbt Commands Reference</a>.</p>
    `
  },
  {
    path: '/tools/unix-timestamp-converter',
    title: 'Unix Timestamp Converter 2026 - Epoch to Date (seconds, ms, us, ns)',
    description: 'Free Unix timestamp converter. Auto-detects seconds, milliseconds, microseconds, nanoseconds. Converts to UTC, ISO 8601, local time. Snowflake, Postgres, BigQuery SQL examples.',
    content: `
      <h1>Free Unix Timestamp Converter</h1>
      <p><strong>Convert Unix epoch time to a human-readable date and back, in any unit.</strong> This tool auto-detects whether your timestamp is in <strong>seconds, milliseconds, microseconds, or nanoseconds</strong> based on its magnitude, then shows the moment in four formats: UTC, ISO 8601, your local time, and a relative description like "3 hours ago". The reverse direction is also supported - pick any datetime and get the Unix timestamp in the unit you need.</p>

      <h2>What is a Unix timestamp?</h2>
      <p>A <strong>Unix timestamp</strong> (also called Unix time, epoch time, or POSIX time) is the number of seconds that have elapsed since 00:00:00 UTC on 1 January 1970, excluding leap seconds. It is the single most common way to represent a moment in time in databases, logs, APIs, and distributed systems because it is timezone-agnostic, sorts correctly as an integer, and is language-independent. Every major programming language and database has first-class support for it.</p>

      <h2>Seconds vs milliseconds vs microseconds vs nanoseconds</h2>
      <p>Unix time was originally defined in seconds (10 digits through year 2286), but many modern systems need more precision:</p>
      <ul>
        <li><strong>Seconds</strong> - classic Unix time, 10 digits for any realistic modern date. Used by most Unix command-line tools, cron, POSIX APIs.</li>
        <li><strong>Milliseconds</strong> - 13 digits. Used by <strong>JavaScript</strong> (<code>Date.now()</code>), <strong>Java</strong> (<code>System.currentTimeMillis()</code>), <strong>Kafka</strong>, most logging systems.</li>
        <li><strong>Microseconds</strong> - 16 digits. Used by <strong>PostgreSQL</strong> (<code>TIMESTAMP</code> internal precision), Python <code>datetime</code>.</li>
        <li><strong>Nanoseconds</strong> - 19 digits. Used by <strong>Snowflake</strong> <code>TIMESTAMP_NTZ</code> internal precision, Go <code>time.UnixNano()</code>, high-frequency trading logs.</li>
      </ul>
      <p>This tool auto-detects the unit from your number's magnitude (a 10-digit number is seconds, a 13-digit number is milliseconds, etc.), but you can force a unit via the dropdown if you know the source is different.</p>

      <h2>SQL conversion quick reference</h2>
      <p>Every warehouse has built-in conversion functions, but the syntax differs:</p>
      <ul>
        <li><strong>Snowflake:</strong> <code>TO_TIMESTAMP_NTZ(epoch_s)</code> for seconds; <code>TO_TIMESTAMP_NTZ(epoch_ms, 3)</code> for milliseconds (the second argument is the scale). Reverse: <code>DATE_PART(EPOCH_SECOND, ts)</code>.</li>
        <li><strong>PostgreSQL:</strong> <code>TO_TIMESTAMP(epoch_s)</code>; reverse: <code>EXTRACT(EPOCH FROM ts)</code>. For milliseconds divide by 1000 first.</li>
        <li><strong>BigQuery:</strong> <code>TIMESTAMP_SECONDS()</code>, <code>TIMESTAMP_MILLIS()</code>, <code>TIMESTAMP_MICROS()</code>. Reverse: <code>UNIX_SECONDS(ts)</code>, <code>UNIX_MILLIS(ts)</code>.</li>
        <li><strong>MySQL:</strong> <code>FROM_UNIXTIME(epoch_s)</code> and <code>UNIX_TIMESTAMP(ts)</code>. Milliseconds need manual math.</li>
        <li><strong>Redshift:</strong> <code>TIMESTAMP 'epoch' + epoch_s * INTERVAL '1 second'</code>. Verbose but portable.</li>
        <li><strong>Databricks (Spark):</strong> <code>from_unixtime(epoch_s)</code> and <code>unix_timestamp(ts)</code>.</li>
      </ul>

      <h2>The Year 2038 problem (and why it matters for data engineers)</h2>
      <p>Systems that store Unix time as a <strong>signed 32-bit integer</strong> can only represent times up to 2^31 - 1 seconds past the epoch, which is <strong>03:14:07 UTC on 19 January 2038</strong>. After that, the counter overflows to a negative number (December 1901). Most modern systems now use 64-bit timestamps and are unaffected, but legacy embedded systems, older databases, and poorly-written ETL code can still be vulnerable. Always check your data warehouse column types - a Snowflake <code>INTEGER</code> is 38-digit fixed-point and safe, but a source system might export epochs as 32-bit INT.</p>

      <h2>Common UTC timestamps (quick reference)</h2>
      <ul>
        <li><strong>0</strong> - Unix epoch - Thu, 01 Jan 1970 00:00:00 UTC</li>
        <li><strong>946684800</strong> - Y2K - Sat, 01 Jan 2000 00:00:00 UTC</li>
        <li><strong>2147483647</strong> - 32-bit signed max - Tue, 19 Jan 2038 03:14:07 UTC</li>
        <li><strong>1767225600</strong> - Thu, 01 Jan 2026 00:00:00 UTC</li>
      </ul>

      <h2>Related tools</h2>
      <p>Working with scheduled jobs? Use the <a href="/tools/cron-expression-builder/">Cron Expression Builder</a> to model when your next run fires. Need to pretty-print SQL that uses epoch functions? The <a href="/tools/sql-formatter/">SQL Formatter</a> handles multi-dialect output. For time-series cost estimation see the <a href="/tools/snowflake-cost-calculator/">Snowflake Cost Calculator</a>, and for timestamp function reference see the <a href="/cheatsheets/snowflake-sql/">Snowflake SQL cheat sheet</a>.</p>
    `
  },
  {
    path: '/tools/kafka-partition-calculator',
    title: 'Kafka Partition Calculator 2026 - How Many Partitions Do I Need?',
    description: 'Free Kafka partition calculator. Enter throughput, per-partition producer and consumer rates, replication factor and retention to get partition count and disk storage.',
    content: `
      <h1>Free Kafka Partition Calculator</h1>
      <p>Work out how many partitions a Kafka topic needs and how much disk its retention window will consume. Enter target throughput and what one partition can sustain, and the calculator applies the standard max(T/p, T/c) sizing rule with growth headroom. Everything runs in your browser.</p>

      <h2>The sizing rule</h2>
      <p>Partition count is the unit of parallelism in Kafka. Topic throughput is bounded by how fast producers can write to one partition and how fast one consumer can read and process one partition. Divide the target throughput by each rate and take the larger result to get the minimum partition count. Per-partition rates depend on message size, compression, batching, acks and consumer logic, so measure with kafka-producer-perf-test and your real consumer before trusting the 10 MB/s and 20 MB/s defaults.</p>

      <h2>Choosing the final number</h2>
      <p>Round up and leave 20 to 50 percent headroom. Keyed topics should be sized for the next 12 to 24 months because adding partitions later breaks per-key ordering. Prefer counts with many divisors such as 12, 24, 48 or 96 so consumer groups scale evenly. Keep total partitions per broker modest unless you have tested higher.</p>

      <h2>Storage and replication</h2>
      <p>Every byte is stored replication-factor times. A topic receiving 50 MB/s with seven day retention and replication factor 3 stores about 90 TB. Apply your observed compression ratio to the producer rate to refine the estimate, and add roughly 10 percent for index files and overhead.</p>

      <h2>Related tools</h2>
      <p>See all <a href="/tools/">free data engineering tools</a>, including the <a href="/tools/cron-expression-builder/">Cron Expression Builder</a> and <a href="/tools/sql-formatter/">SQL Formatter</a>.</p>
    `
  },
  {
    path: '/tools/spark-executor-sizing-calculator',
    title: 'Spark Executor Sizing Calculator 2026 - Cores, Memory & Shuffle Partitions',
    description: 'Free Spark executor calculator. Enter nodes, cores and memory to get executor cores, memory, memoryOverhead, executor count and shuffle partitions as spark-submit flags.',
    content: `
      <h1>Free Spark Executor Sizing Calculator</h1>
      <p>Turn a cluster shape into Spark settings. Enter nodes, cores and memory per node and get executor count, cores per executor, executor memory, memory overhead and shuffle partitions, ready to paste into spark-submit.</p>

      <h2>How the numbers are derived</h2>
      <p>Start with what one node offers Spark: subtract 1 core and 1 GB for the operating system and node agents. Divide the remaining cores by cores per executor to get executors per node, then split remaining memory evenly. From each slice set aside memory overhead (default 10 percent, minimum 384 MB) and give the rest to spark.executor.memory. On YARN one executor slot is reserved for the ApplicationMaster.</p>

      <h2>Rules of thumb</h2>
      <p>Four to five cores per executor balances I/O throughput against JVM overhead. Keep executor memory under about 32 GB to avoid long garbage collection pauses. PySpark jobs often need 15 to 25 percent memory overhead. Set shuffle partitions to roughly two to three times total cores, or to 100 to 200 MB per partition, and let Adaptive Query Execution coalesce the rest.</p>

      <h2>Verify in the Spark UI</h2>
      <p>Treat the output as a starting point. Check the Stages tab for spill to disk and skewed tasks, and the Executors tab for GC time. Raise memory per core or shuffle partitions when spill appears.</p>

      <h2>Related tools</h2>
      <p>See all <a href="/tools/">free data engineering tools</a>, including the <a href="/tools/cron-expression-builder/">Cron Expression Builder</a> and <a href="/tools/sql-formatter/">SQL Formatter</a>.</p>
    `
  },
  {
    path: '/tools/regex-tester',
    title: 'Regex Tester 2026 - Test Log, Timestamp & S3 Path Patterns Online',
    description: 'Free online regex tester with data engineering presets: Nginx logs, ISO 8601 timestamps, S3 URIs, IPv4 and key=value. Live highlighting, capture groups and replace preview.',
    content: `
      <h1>Free Regex Tester for Data Engineers</h1>
      <p>Test regular expressions against real data engineering inputs. See matches highlighted live, inspect capture and named groups, and preview replacements. Start from a preset for log lines, timestamps, S3 paths or IP addresses.</p>

      <h2>Using regex in pipelines</h2>
      <p>Regular expressions turn semi-structured text into columns: parsing web server logs during ingestion, pulling partition keys out of object store paths, masking emails before data reaches analytics, or validating identifiers in a dbt test. Prove the pattern here, then move it into your engine. This page runs the JavaScript engine; Snowflake, BigQuery, Spark and PostgreSQL each use their own function names and escaping rules.</p>

      <h2>Patterns that stay fast</h2>
      <p>Anchor with start and end markers, prefer specific character classes over a greedy dot-star, and avoid nested quantifiers which cause catastrophic backtracking. Test a non-matching input as well as a matching one, because failures expose slow patterns that become expensive at billions of rows.</p>

      <h2>Related tools</h2>
      <p>See all <a href="/tools/">free data engineering tools</a>, including the <a href="/tools/cron-expression-builder/">Cron Expression Builder</a> and <a href="/tools/sql-formatter/">SQL Formatter</a>.</p>
    `
  },
  {
    path: '/tools/parquet-storage-estimator',
    title: 'Parquet File Size Estimator 2026 - Parquet vs CSV vs JSON Storage Calculator',
    description: 'Free Parquet size estimator. Describe columns and row count to estimate Parquet size under Snappy, Zstd or Gzip, compare with CSV and JSON, and get a file count and S3 cost estimate.',
    content: `
      <h1>Free Parquet Storage Size Estimator</h1>
      <p>Estimate how large a table will be as Parquet, CSV and newline-delimited JSON before you write it. Describe column types, cardinality and row count, pick a codec, and get a size range, a file count for your target file size, and a hand-off to the S3 cost calculator.</p>

      <h2>How the estimate works</h2>
      <p>Each column is sized three ways. Text formats use the average printed width of a value plus a delimiter, or a key name and punctuation for JSON. Parquet starts from the PLAIN binary width of the type (4 bytes for INT32, 8 for INT64 and DOUBLE, length plus 4 for strings), then scales by a cardinality factor standing in for dictionary and run-length encoding. A codec factor models Snappy, Gzip or Zstd, and the headline figure is a typical value with a range of about plus or minus 30 percent.</p>

      <h2>From estimate to decision</h2>
      <p>Treat the result as a planning range. Write 100,000 representative rows with your real writer and settings, measure the file, and scale by row count for a firm number. Aim for 128 MB to 1 GB files, and sort by your most common filter column to improve compression and pruning.</p>

      <h2>Codec choice</h2>
      <p>Snappy is the common default and decodes fastest. Zstd usually produces 20 to 30 percent smaller files with similar read speed. Gzip compresses well but is slower to decode and rarely the best choice today.</p>

      <h2>Where this fits in your pipeline</h2>
      <p>Upstream tools are the JSON / Parquet / Avro converter and CSV to SQL. Downstream, carry the size into the S3 Storage Cost Calculator, the Spark Executor Sizing Calculator, or the BigQuery Cost Calculator.</p>
    `
  },
  {
    path: '/tools/s3-storage-cost-calculator',
    title: 'S3 Cost Calculator 2026 - Amazon S3 Storage, Request & Transfer Pricing',
    description: 'Free Amazon S3 cost calculator. Model storage by class (Standard, IA, Glacier), PUT and GET requests, retrieval and data transfer with editable us-east-1 list prices and tiered pricing.',
    content: `
      <h1>Free S3 Storage Cost Calculator</h1>
      <p>Estimate a monthly Amazon S3 bill for a data lake. Split data across storage classes, add request volume, retrieval and egress, and see each line item, the annual total, and how much a tiered layout saves against keeping everything in Standard.</p>

      <h2>What this calculator includes</h2>
      <p>Storage uses US East (N. Virginia) list prices per GB-month with the Standard tier breakpoints (first 50 TB, next 450 TB, then above 500 TB). Requests are priced for Standard (PUT, COPY, POST and LIST at $0.005 per 1,000; GET at $0.0004 per 1,000). Retrieval fees apply to infrequent-access and Glacier classes. Internet egress gives the first 100 GB free each month, then tiers from $0.09 down to $0.05 per GB, and inter-region transfer is $0.02 per GB. Every unit price is editable.</p>

      <h2>Cost levers for data lakes</h2>
      <p>Compact small files, because millions of tiny objects multiply request charges and are billed as 128 KB each in IA and Glacier Instant Retrieval. Use lifecycle rules to move aging partitions to cheaper classes while respecting the 30, 90 and 180 day minimum durations. Keep compute in the same region as the bucket, since same-region transfer is free and cross-region is $0.02 per GB.</p>

      <h2>What is not included</h2>
      <p>Lifecycle transition requests, replication, S3 Inventory, Object Lock, Intelligent-Tiering monitoring, Express One Zone and taxes are not modelled. List prices change, so confirm current rates on the AWS S3 pricing page before budgeting.</p>

      <h2>Where this fits in your pipeline</h2>
      <p>Upstream tools are the Parquet Storage Size Estimator and the Kafka Partition Calculator. Downstream, add compute with the Databricks Cost Calculator or the Snowflake Cost Calculator.</p>
    `
  },
  {
    path: '/tools/cron-schedule-converter',
    title: 'Cron Converter 2026 - Cron to Airflow, Snowflake TASK, EventBridge, Kubernetes, GitHub Actions',
    description: 'Free cron expression converter. Paste a 5-field cron and get the syntax for Airflow, Snowflake TASK, AWS EventBridge, Kubernetes, GitHub Actions, Spring and Quartz.',
    content: `
      <h1>Free Cron Schedule Converter</h1>
      <p>Write a schedule once and get the right syntax for every scheduler. Paste a standard 5-field cron expression or a preset like @daily and see how Airflow, Snowflake TASK, AWS EventBridge, Kubernetes, GitHub Actions, Spring and Quartz each expect it.</p>

      <h2>Where cron dialects differ</h2>
      <p>Most schedulers accept the classic five fields: minute, hour, day of month, month, day of week. Quartz and Spring prepend a seconds field. AWS EventBridge appends a year, requires a question mark in whichever day field is unused, and numbers weekdays from 1 (Sunday) to 7 (Saturday), so Monday to Friday written as 1-5 becomes 2-6. GitHub Actions and EventBridge rules run in UTC, Snowflake requires an explicit time zone in the TASK definition, and Kubernetes needs spec.timeZone.</p>

      <h2>Day-of-month and day-of-week together</h2>
      <p>In Vixie cron, Airflow, Kubernetes and Snowflake a job runs when either field matches. Quartz and EventBridge cannot express that combination, so schedule daily and check the condition inside the job if you need the intersection.</p>

      <h2>Checklist before deploying</h2>
      <p>Preview the next runs, prefer UTC for pipelines, avoid the midnight UTC peak by offsetting a few minutes, and estimate what the frequency costs in warehouse or cluster hours.</p>

      <h2>Where this fits in your pipeline</h2>
      <p>Upstream, preview the schedule in the Cron Expression Builder. Downstream, turn the frequency into credits with the Snowflake Cost Calculator.</p>
    `
  },
  {
    path: '/tools/sql-dialect-translator',
    title: 'SQL Dialect Translator 2026 - Snowflake vs BigQuery vs Spark SQL vs PostgreSQL Functions',
    description: 'Free SQL function equivalents across Snowflake, BigQuery, Spark SQL (Databricks) and PostgreSQL. Dates, regex, JSON, arrays, QUALIFY and MERGE with migration gotchas.',
    content: `
      <h1>Free SQL Dialect Translator</h1>
      <p>Look up the equivalent of a function or pattern across Snowflake, BigQuery, Spark SQL (Databricks) and PostgreSQL. Each entry shows the syntax in every engine plus the migration gotcha, such as argument order or format tokens, that usually breaks a straight copy.</p>

      <h2>How to use it in a migration</h2>
      <p>Search for the function you are porting or filter by group, compare the engines side by side and copy the expression for the target. The notes call out semantic differences, not just spelling: DATEDIFF and DATE_DIFF take their arguments in different orders, Snowflake REGEXP_LIKE matches the whole string while other engines match anywhere, and Spark split treats its delimiter as a regular expression.</p>

      <h2>Validate after translating</h2>
      <p>Compare row counts and aggregates between the old and new engine, test NULLs, empty strings, leap days and daylight saving, and cost the target platform before committing to the migration. This is a lookup of hand-curated equivalents, not an automatic converter.</p>

      <h2>Where this fits in your pipeline</h2>
      <p>Upstream, prototype patterns in the Regex Tester. Downstream, format the translated query with the SQL Formatter and compare platform cost with the Cloud Warehouse Cost Comparison.</p>
    `
  },
  {
    path: '/tools/jwt-base64-decoder',
    title: 'JWT Decoder & Base64 Encoder/Decoder 2026 - Client-Side, No Upload',
    description: 'Free JWT decoder and Base64 and Base64URL encoder and decoder. See header, payload and exp, iat, nbf claims as UTC dates and an expired flag. Runs in your browser.',
    content: `
      <h1>Free JWT and Base64 Decoder</h1>
      <p>Decode a JSON Web Token to inspect its header, payload and time claims, or encode and decode Base64 and Base64URL text. Everything runs in your browser. The tool reads tokens; it does not verify signatures.</p>

      <h2>What is inside a JWT</h2>
      <p>A JWT is three Base64URL segments joined by dots: a header naming the signing algorithm, a payload of claims, and a signature. The header and payload are plain JSON that anyone holding the token can read. Only the signature, checked with the right key, shows the contents were issued by a trusted party. The registered claims exp, nbf and iat are Unix timestamps in seconds.</p>

      <h2>Security notes</h2>
      <p>Treat tokens as credentials and avoid pasting live production tokens into any online tool. Base64 is an encoding, not encryption, so never use it to hide secrets. Always verify signature, issuer, audience and expiry on the server with a vetted library.</p>

      <h2>Where this fits in your pipeline</h2>
      <p>Downstream, convert exp, iat and nbf values in the Unix Timestamp Converter, or model a decoded JSON payload with JSON to SQL DDL.</p>
    `
  },
  {
    path: '/tools/bigquery-cost-calculator',
    title: 'BigQuery Cost Calculator 2026 - On-Demand & Editions Pricing',
    description: 'Free BigQuery pricing calculator. Model on-demand ($6.25/TB scanned) and slot capacity, storage and streaming inserts. Compare with Snowflake.',
    content: `
      <h1>Free BigQuery Cost Calculator</h1>
      <p><strong>Estimate your monthly Google BigQuery spend in seconds.</strong> Model both pricing models - <strong>on-demand</strong> (per-TB scanned) and <strong>capacity Editions</strong> (Standard / Enterprise / Enterprise Plus slot-hours) - side by side with storage tiering and streaming ingest included. Perfect for budget planning, on-demand-vs-Editions break-even analysis, and multi-cloud cost comparison against Snowflake and Databricks.</p>

      <h2>How BigQuery pricing works</h2>
      <p>BigQuery splits cost into three completely independent dimensions: <strong>compute</strong> (how queries run), <strong>storage</strong> (how tables are kept on disk), and <strong>streaming ingest</strong> (how new rows arrive). Compute is almost always the dominant cost. Storage is usually cheap. Streaming is niche and often free at small volumes.</p>

      <h3>On-demand pricing ($6.25 per TB scanned)</h3>
      <p>The default billing model. You pay $6.25 for every terabyte of uncompressed logical data your queries scan. The <strong>first 1 TB of scan per project per month is free</strong>. No cluster to provision, no reservation to manage - just pay per query. Best for small and intermittent workloads, dev / staging projects, and any team with unpredictable usage. Downside: a single bad query can cost hundreds of dollars if it scans a full table without partitioning.</p>

      <h3>Capacity (Editions) pricing</h3>
      <p>You buy slot-hours in advance at one of three tiers:</p>
      <ul>
        <li><strong>Standard:</strong> $0.04/slot-hour. No BigQuery ML, no materialized views. Entry-level SQL.</li>
        <li><strong>Enterprise:</strong> $0.06/slot-hour. Full feature set (ML, materialized views, column-level security). Most common tier.</li>
        <li><strong>Enterprise Plus:</strong> $0.10/slot-hour. Adds autoscaling slots (0 to max), cross-region + cross-cloud queries, CMEK, assured workloads.</li>
      </ul>

      <h3>Storage tiers</h3>
      <ul>
        <li><strong>Active storage</strong> - $0.02/GB/month - any table or partition modified in the last 90 days.</li>
        <li><strong>Long-term storage</strong> - $0.01/GB/month (50% off) - automatic on tables/partitions not modified for 90+ days. No query penalty, totally automatic.</li>
        <li><strong>Physical storage</strong> (optional, opt-in per dataset) - pay for actual compressed bytes instead of logical. Typically ~50% cheaper for well-compressed datasets.</li>
      </ul>

      <h2>When to switch from on-demand to capacity Editions</h2>
      <p>Break-even example: You are running <strong>450 TB/month on on-demand</strong>. That costs (450 - 1) * $6.25 = <strong>$2,806/month</strong>. A Standard Edition reservation of 100 slots running 24/7 costs 100 * 730 * $0.04 = <strong>$2,920/month</strong> - about the same. But if your workload is bursty (big overnight ETL, idle during the day), Enterprise Plus with autoscale (50-150 avg slots) often comes in at ~$2,200/month, saving 20-40%.</p>
      <p><strong>General rule:</strong> if your on-demand spend is above $3,000/month and your query patterns are predictable, move to Editions. If spend is below $1,000/month or highly intermittent, stay on-demand.</p>

      <h2>How to reduce BigQuery cost on on-demand</h2>
      <p>Bytes scanned is the only cost lever on on-demand. Apply these in order of ROI:</p>
      <ol>
        <li><strong>Partition every fact table.</strong> Use DATE partitioning on the event timestamp for almost all analytics data. Filtering on the partition column prunes months of data in a single WHERE clause - often 90%+ bytes saved.</li>
        <li><strong>Cluster on common WHERE/GROUP BY columns.</strong> Up to 4 columns. Clustering prunes blocks within a partition.</li>
        <li><strong>Never <code>SELECT *</code>.</strong> BigQuery is columnar - unused columns are not scanned. Specifying columns can cut scan 50-90% on wide tables.</li>
        <li><strong>Use approximate aggregations.</strong> <code>APPROX_COUNT_DISTINCT</code> is ~100x cheaper than <code>COUNT(DISTINCT)</code> on large tables when 2% error is acceptable.</li>
        <li><strong>Materialize hot joins.</strong> A materialized view or scheduled query that pre-joins and pre-aggregates the two highest-traffic tables can eliminate 80% of dashboard scan cost.</li>
      </ol>

      <h2>BigQuery vs Snowflake vs Databricks</h2>
      <p>For predictable medium workloads the three platforms are within ~20% of each other on list price. Real differences come from usage patterns. Use the <a href="/tools/snowflake-cost-calculator/">Snowflake Cost Calculator</a> and <a href="/tools/databricks-cost-calculator/">Databricks Cost Calculator</a> for apples-to-apples comparisons at your actual TB and workload shape.</p>

      <h2>Related tools</h2>
      <p>Use the <a href="/tools/cloud-data-warehouse-cost-comparison/">Cloud Data Warehouse Cost Comparison</a> to model Snowflake, BigQuery, and Databricks side by side, and test SQL patterns in the <a href="/tools/sql-playground/">SQL Playground</a>.</p>
    `
  },
  {
    path: '/tools/cloud-data-warehouse-cost-comparison',
    title: 'Snowflake vs BigQuery vs Databricks Cost Calculator 2026',
    description: 'Free data warehouse cost comparison. Enter one workload and see monthly costs side by side for Snowflake, BigQuery and Databricks (April 2026 list prices).',
    content: `
      <h1>Cloud Data Warehouse Cost Comparison</h1>
      <p><strong>Compare monthly cost across Snowflake, BigQuery, and Databricks with a single unified input.</strong> Enter TB scanned, compute hours, storage GB, and workload complexity — get three side-by-side estimates and see which warehouse is cheapest for your specific pattern. Ideal for pre-RFP sizing, migration budget framing, and answering the "should we switch?" question with numbers instead of vendor slides.</p>

      <h2>How the three platforms charge differently</h2>
      <ul>
        <li><strong>Snowflake</strong> bills per-second of warehouse uptime, at a credit rate driven by edition (1.0x Standard / 1.5x Enterprise / 2.0x Business Critical / 2.5x VPS) and warehouse size (XS = 1 credit/hr, doubling each size). Cloud Services get a 10% free allowance on top of compute.</li>
        <li><strong>Databricks</strong> bills per-DBU (Databricks Unit) consumed. A DBU rate varies by compute tier: SQL Pro, Jobs Compute, and Serverless have different $/DBU prices. Storage is passthrough to S3/ADLS.</li>
        <li><strong>BigQuery</strong> has two billing models: on-demand ($6.25/TB scanned, first 1 TB/month free) and Editions ($0.04 Standard / $0.06 Enterprise / $0.10 Enterprise Plus per slot-hour). The cheaper of the two applies to your workload — this calculator auto-picks.</li>
      </ul>

      <h2>When each platform tends to win</h2>
      <ul>
        <li><strong>Snowflake wins</strong> on bursty workloads with strong auto-suspend discipline, and when you can get a 25-40% contract discount off list. Unique strengths: data sharing, Snowpark, zero-copy clones.</li>
        <li><strong>BigQuery wins</strong> on truly intermittent workloads under 1-2 TB/month scanned (first-TB-free + no compute to idle) and on heavily partitioned/pruned queries.</li>
        <li><strong>Databricks wins</strong> on ML and heavy ETL where you mix SQL and PySpark, especially with Photon-accelerated SQL Warehouses and Serverless DBU credits.</li>
      </ul>

      <h2>Assumptions behind the estimate</h2>
      <p>This calculator uses published April 2026 list pricing and these normalized assumptions: Snowflake credit rate defaults to Enterprise ($3 avg), Databricks DBU rate defaults to SQL Pro list ($0.55), BigQuery auto-picks between on-demand and Enterprise Editions. Storage is priced at active-tier list (~$20-$23 per TB-month). Networking egress and long-term storage savings are NOT included. These are order-of-magnitude numbers for architecture decisions, not procurement quotes.</p>

      <h2>Platform-specific deep dives</h2>
      <p>After narrowing down, use the platform-specific calculators for a fuller picture:</p>
      <ul>
        <li><a href="/tools/snowflake-cost-calculator/">Snowflake Cost Calculator</a> — edition × warehouse size × hours + serverless (Cortex, Snowpipe, Auto-Clustering).</li>
        <li><a href="/tools/bigquery-cost-calculator/">BigQuery Cost Calculator</a> — on-demand vs Editions break-even, active/long-term storage, streaming ingest.</li>
        <li><a href="/tools/databricks-cost-calculator/">Databricks Cost Calculator</a> — DBU rate by tier, instance types, cluster uptime, Photon.</li>
      </ul>
    `
  },
  {
    path: '/tools/sql-playground',
    title: 'Free SQL Playground 2026: Run SQL in Your Browser',
    description: 'Practice SQL instantly in your browser with DuckDB-WASM. Sample datasets, window functions, CTEs, QUALIFY — no signup, no server. 100% private and free.',
    content: `
      <h1>SQL Playground — Run SQL in Your Browser</h1>
      <p><strong>Free, in-browser SQL engine powered by DuckDB-WASM.</strong> Write and execute SQL queries instantly on preloaded sample datasets — employees, orders, and web events. No server, no signup, no data leaves your device. Practice window functions, CTEs, QUALIFY, aggregations, joins, and more.</p>

      <h2>How It Works</h2>
      <p>This playground loads <a href="https://duckdb.org/docs/api/wasm/overview">DuckDB-WASM</a>, a full analytical SQL engine compiled to WebAssembly, directly in your browser. The engine is about 32 MB on the first visit, then cached by your browser. Three sample tables are preloaded with realistic data so you can start writing queries immediately.</p>

      <h2>Preloaded Sample Tables</h2>
      <ul>
        <li><strong>employees</strong> (15 rows) — id, name, department, salary, hire_date. Practice GROUP BY, HAVING, window functions, and top-N per group patterns.</li>
        <li><strong>orders</strong> (15 rows) — order_id, customer_id, product, quantity, unit_price, order_date, region. Practice aggregations, running totals, and revenue analysis.</li>
        <li><strong>web_events</strong> (15 rows) — event_id, user_id, event_type, page, ts, device. Practice funnel analysis, sessionization, and conditional aggregation.</li>
      </ul>

      <h2>What You Can Practice</h2>
      <h3>Fundamentals</h3>
      <ul>
        <li>SELECT, WHERE, GROUP BY, HAVING, ORDER BY</li>
        <li>JOINs (INNER, LEFT, RIGHT, FULL, CROSS)</li>
        <li>Subqueries and correlated subqueries</li>
        <li>UNION, INTERSECT, EXCEPT</li>
      </ul>

      <h3>Advanced SQL</h3>
      <ul>
        <li>Window functions — ROW_NUMBER, RANK, DENSE_RANK, LAG, LEAD, SUM OVER, AVG OVER</li>
        <li>CTEs (WITH ... AS) and recursive CTEs</li>
        <li>QUALIFY clause (supported by DuckDB and Snowflake)</li>
        <li>CASE expressions, COALESCE, NULLIF</li>
      </ul>

      <h3>Data Engineering Patterns</h3>
      <ul>
        <li>Running totals and moving averages with window frames</li>
        <li>Funnel analysis with conditional aggregation</li>
        <li>Sessionization using LAG and date arithmetic</li>
        <li>Deduplication with ROW_NUMBER</li>
      </ul>

      <h3>Interview Prep</h3>
      <ul>
        <li>Top-N per group (a classic data engineer interview question)</li>
        <li>Year-over-year comparisons</li>
        <li>Percentile and median calculations</li>
        <li>Self-joins for sequential event analysis</li>
      </ul>

      <h2>DuckDB SQL Dialect</h2>
      <p>DuckDB supports a PostgreSQL-compatible dialect with modern extensions. Most Snowflake and BigQuery SQL patterns work with minor syntax adjustments. Supported features include: window functions, CTEs, recursive CTEs, QUALIFY, PIVOT/UNPIVOT, LATERAL joins, LIST/STRUCT/MAP types, regex functions, and lambda expressions.</p>

      <h2>Privacy and Security</h2>
      <p>DuckDB runs entirely in your browser via WebAssembly. Your SQL queries and any data you paste never leave your device — there is no server, no database connection, and no logging of queries. You can safely paste proprietary data for testing.</p>

      <h2>Frequently Asked Questions</h2>
      <h3>Is this SQL playground free?</h3>
      <p>Yes, completely free. No signup, no limits, no tracking. DuckDB-WASM runs 100% in your browser.</p>

      <h3>What SQL dialect does DuckDB support?</h3>
      <p>DuckDB supports a PostgreSQL-compatible dialect with modern extensions: window functions, CTEs, QUALIFY, PIVOT/UNPIVOT, LATERAL joins, LIST/STRUCT/MAP types, regex, lambda functions, and more.</p>

      <h3>Can I load my own data?</h3>
      <p>The playground ships with three preloaded sample tables. You can also use DuckDB's read_csv() function to query CSV data directly.</p>

      <h3>How large a dataset can it handle?</h3>
      <p>DuckDB-WASM runs inside your browser's memory budget — typically 1-4 GB. For sample datasets (15 rows each), performance is instant. For analytical workloads up to ~100 MB, DuckDB-WASM performs well.</p>

      <h3>Does it support Snowflake-specific syntax?</h3>
      <p>DuckDB supports many Snowflake SQL patterns natively: QUALIFY, FLATTEN (as UNNEST), window functions, CTEs, MERGE, and most date/string functions. Snowflake-only functions (GET_DDL, SYSTEM$) are not available.</p>

      <h2>Related Tools</h2>
      <ul>
        <li><a href="/tools/snowflake-cost-calculator/">Snowflake Cost Calculator</a> — estimate warehouse credit burn for your queries.</li>
        <li><a href="/cheatsheets/snowflake-sql/">Snowflake SQL Cheat Sheet</a> — full Snowflake SQL reference with examples you can copy into the playground.</li>
        <li><a href="/cheatsheets/sql-window-functions/">Window Functions Reference</a> — ROW_NUMBER, RANK, LAG, LEAD — all examples are runnable in this playground.</li>
        <li><a href="/articles/">Data Engineering Tutorials</a> — production SQL and pipeline architecture guides.</li>
      </ul>
    `
  },
  {
    path: '/tools/json-parquet-avro-converter',
    title: 'Free JSON / Parquet / Avro Converter 2026 — Browser-Based Format Conversion',
    description: 'Convert between JSON, Apache Parquet, and Apache Avro directly in your browser. Powered by DuckDB-WASM and avsc. No upload, no server — 100% client-side and free.',
    content: `
      <h1>JSON / Parquet / Avro Converter — Convert Data Formats in Your Browser</h1>
      <p><strong>Free, client-side data format converter.</strong> Convert between JSON, Apache Parquet, and Apache Avro instantly — no file uploads, no server processing, no data leaves your device. Powered by DuckDB-WASM for Parquet operations and avsc for Avro serialization.</p>

      <h2>Supported Conversion Paths</h2>
      <p>This tool supports all six conversion directions between the three most common data lake and streaming formats:</p>
      <ul>
        <li><strong>JSON → Parquet</strong> — Compress JSON arrays into columnar Parquet files for efficient analytics. Ideal for loading into Snowflake external tables, AWS Athena, or Spark.</li>
        <li><strong>Parquet → JSON</strong> — Inspect and preview Parquet files without a query engine. Read column types, row counts, and actual data as human-readable JSON.</li>
        <li><strong>JSON → Avro</strong> — Encode JSON records into compact Avro binary with auto-inferred schemas. Perfect for Kafka producers and schema registry workflows.</li>
        <li><strong>Avro → JSON</strong> — Decode Avro container files (OCF) or raw Avro binary back to readable JSON. Debug Kafka consumer output and inspect Avro payloads.</li>
        <li><strong>Parquet → Avro</strong> — Convert columnar Parquet files to Avro binary for streaming ingestion. The converter chains Parquet → JSON → Avro internally.</li>
        <li><strong>Avro → Parquet</strong> — Convert Avro container files to columnar Parquet for analytical queries. The converter chains Avro → JSON → Parquet internally.</li>
      </ul>

      <h2>How It Works</h2>
      <ol>
        <li><strong>Select formats</strong> — Choose your source and target formats from the format selector (JSON, Parquet, Avro). Use the swap button to reverse direction instantly.</li>
        <li><strong>Provide input</strong> — Paste or type JSON directly, or drag-and-drop / browse for binary files (Parquet, Avro). Sample JSON data is preloaded for quick testing.</li>
        <li><strong>Convert</strong> — Click "Convert" and the tool processes everything in your browser. DuckDB-WASM handles Parquet read/write; avsc handles Avro encode/decode.</li>
        <li><strong>Preview and download</strong> — View a preview table (up to 50 rows), copy JSON output to clipboard, or download the converted file directly.</li>
      </ol>

      <h2>Technology</h2>
      <ul>
        <li><strong>DuckDB-WASM</strong> — A full analytical SQL engine compiled to WebAssembly (~32 MB on first visit, then cached). Handles native Parquet reading (read_parquet) and writing (COPY TO FORMAT PARQUET). Shared instance with the <a href="/tools/sql-playground/">SQL Playground</a> so the engine only downloads once.</li>
        <li><strong>avsc</strong> — A pure JavaScript implementation of the Apache Avro specification (~264 KB). Handles Avro schema inference, binary serialization (toBuffer), deserialization (fromBuffer), and Avro Object Container File (OCF) decoding.</li>
        <li><strong>No server</strong> — All processing runs in your browser via WebAssembly and JavaScript. Files are read with the FileReader API and never uploaded anywhere.</li>
      </ul>

      <h2>Format Comparison</h2>
      <table>
        <thead>
          <tr><th>Feature</th><th>JSON</th><th>Parquet</th><th>Avro</th></tr>
        </thead>
        <tbody>
          <tr><td>Storage format</td><td>Text (row-oriented)</td><td>Binary (columnar)</td><td>Binary (row-oriented)</td></tr>
          <tr><td>Compression</td><td>None (gzip separately)</td><td>Built-in (Snappy, Zstd, Gzip)</td><td>Built-in (Deflate, Snappy)</td></tr>
          <tr><td>Schema</td><td>Schema-less</td><td>Embedded in footer</td><td>Embedded in header</td></tr>
          <tr><td>Best for</td><td>APIs, config, debugging</td><td>Analytics, data lakes, OLAP</td><td>Streaming, Kafka, CDC</td></tr>
          <tr><td>Columnar pruning</td><td>No</td><td>Yes (read only needed columns)</td><td>No</td></tr>
          <tr><td>Human readable</td><td>Yes</td><td>No</td><td>No</td></tr>
          <tr><td>Typical compression ratio</td><td>1x (baseline)</td><td>5-10x vs JSON</td><td>2-4x vs JSON</td></tr>
        </tbody>
      </table>

      <h2>When to Use Each Format</h2>
      <h3>Choose JSON when:</h3>
      <ul>
        <li>You need human-readable data for debugging, APIs, or configuration files</li>
        <li>Data is small (under 10 MB) and schema flexibility matters</li>
        <li>Consuming systems expect text-based input (REST APIs, logging pipelines)</li>
      </ul>

      <h3>Choose Parquet when:</h3>
      <ul>
        <li>Data is destined for analytical queries (Snowflake external tables, AWS Athena, Spark, BigQuery)</li>
        <li>You need columnar pruning — queries that read a subset of columns are dramatically faster</li>
        <li>Storage cost matters — Parquet typically achieves 5-10x compression vs raw JSON</li>
        <li>You are building a data lake on S3, GCS, or Azure Blob Storage</li>
      </ul>

      <h3>Choose Avro when:</h3>
      <ul>
        <li>Data flows through Apache Kafka or other message brokers with schema registry</li>
        <li>Schema evolution is critical — Avro supports backward/forward compatible schema changes</li>
        <li>Row-level serialization performance matters (streaming writes)</li>
        <li>You need compact binary encoding for change data capture (CDC) pipelines</li>
      </ul>

      <h2>Privacy and Security</h2>
      <p>All conversions run entirely in your browser. DuckDB-WASM and avsc process files locally via WebAssembly and JavaScript — no data is uploaded to any server, no network requests are made during conversion, and no files are stored. You can safely convert proprietary or sensitive data.</p>

      <h2>Frequently Asked Questions</h2>
      <h3>Is this converter free?</h3>
      <p>Yes, completely free with no signup, no limits, and no tracking. DuckDB-WASM and avsc run 100% in your browser.</p>

      <h3>What is the maximum file size?</h3>
      <p>The converter runs inside your browser's memory budget — typically 1-4 GB depending on your device. For most data engineering workflows (files under 100 MB), performance is fast. Very large files (500 MB+) may be slow or cause out-of-memory errors in the browser tab.</p>

      <h3>Does the Parquet output support compression?</h3>
      <p>Yes. DuckDB-WASM writes Parquet files with Snappy compression by default, which provides a good balance of compression ratio and speed. This matches the default used by Spark, Snowflake, and most data lake tools.</p>

      <h3>Can I convert Avro files without a schema?</h3>
      <p>Avro Object Container Files (OCF) embed their schema in the file header — the converter reads it automatically. For raw Avro binary without an embedded schema, you need to provide the schema separately (not currently supported in this tool).</p>

      <h3>How does Parquet-to-Avro conversion work?</h3>
      <p>The converter chains two steps internally: first it reads the Parquet file to JSON using DuckDB-WASM, then encodes the JSON to Avro using avsc. This approach works reliably for typical data sizes and avoids the need for a dedicated Parquet-to-Avro library.</p>

      <h3>Can I use this to preview Parquet files?</h3>
      <p>Yes. Select "Parquet → JSON", drop your .parquet file, and click Convert. The preview table shows the first 50 rows with all columns. You can also copy the full JSON output to clipboard.</p>

      <h2>Related Tools</h2>
      <ul>
        <li><a href="/tools/sql-playground/">SQL Playground</a> — query data with SQL directly in your browser using DuckDB-WASM. Shares the same engine as this converter.</li>
        <li><a href="/tools/json-to-sql-ddl/">JSON to SQL DDL</a> — generate CREATE TABLE statements from JSON samples for Snowflake, Postgres, BigQuery, and more.</li>
        <li><a href="/tools/csv-to-sql/">CSV to SQL Converter</a> — convert CSV data to CREATE TABLE + INSERT statements.</li>
        <li><a href="/cheatsheets/sql-window-functions/">Window Functions Reference</a> — SQL window function cheat sheet with runnable examples.</li>
        <li><a href="/interview-prep/">Interview Prep Hub</a> — complete 14-day study plan for data engineer interviews.</li>
      </ul>
    `
  },
  // /interview-prep hub: AC3 ledger built by buildInterviewHubPage()
  // (scripts/lib/communityPages.js) with the track/bank/drill shells.
  {
    path: '/cheatsheets/category/sql',
    title: 'SQL Cheat Sheets 2026 - Window Functions, Snowflake SQL, SQL Interview',
    description: 'All SQL-focused cheat sheets in one place. Window functions, Snowflake SQL, SQL interview questions, and Databricks SQL references.',
    content: `
      <h1>SQL Cheat Sheets</h1>
      <p><strong>Every SQL cheat sheet in one place</strong> - core window functions, platform-specific syntax (Snowflake, Databricks), and SQL interview prep. Each sheet is runnable, snippet-heavy, and updated for 2026.</p>
      <p>These are not generic "SQL 101" dumps. They are the patterns that show up in production reviews: QUALIFY after a window function on Snowflake, MERGE for slowly changing dimensions, VARIANT flattening, and the frame-clause mistakes that silently double-count a running total. If you already write Postgres, start with the Snowflake SQL sheet and note TIMESTAMP_NTZ, QUALIFY, and ZEROIFNULL. If you are prepping interviews, do the window-function sheet twice — most take-home failures are RANK vs DENSE_RANK and an unbounded frame.</p>
      <p>Pair the sheets with the <a href="/tools/sql-formatter/">SQL formatter</a> and the <a href="/tools/sql-playground/">in-browser SQL playground</a> so you can paste an example, change the frame, and see the result without standing up a warehouse.</p>
      <p>When a query is slow, the first three checks are the same on every warehouse: is the filter on a column the storage layer can prune, is the join exploding the grain, and is a window running over an unbounded frame. Snowflake adds QUALIFY, result cache, and warehouse size. Databricks adds Photon and Delta clustering. Postgres habits (lots of indexes, sequential CTEs) do not transfer one-for-one.</p>
      <p>Interview SQL on this site is worked, not dumped. If you cannot explain why the wrong option is wrong, you are not ready for a live round. Use the window-function sheet, then the interview sheet, then the playground — in that order.</p>

      <h2>Core SQL</h2>
      <ul>
        <li><a href="/cheatsheets/sql-window-functions/">SQL Window Functions</a> - ranking, running totals, lead/lag, frame specs, partitioning</li>
        <li><a href="/cheatsheets/snowflake-sql/">Snowflake SQL</a> - QUALIFY, VARIANT, FLATTEN, time travel, MERGE</li>
      </ul>

      <h2>Platform-specific SQL</h2>
      <ul>
        <li><a href="/cheatsheets/databricks/">Databricks Cheat Sheet</a> - Photon, Delta Lake DML, MERGE, Unity Catalog</li>
      </ul>

      <h2>SQL for interviews</h2>
      <ul>
        <li><a href="/cheatsheets/sql-interview-questions/">Top 25 SQL Interview Questions</a> - worked answers with patterns</li>
        <li><a href="/cheatsheets/data-engineering-interview-questions/">Data Engineering Interview Questions</a> - includes SQL sections</li>
      </ul>

      <h2>Related tools</h2>
      <p>Use the <a href="/tools/sql-formatter/">SQL formatter</a> to pretty-print queries and the <a href="/tools/json-to-sql-ddl/">JSON-to-SQL converter</a> to generate CREATE TABLE DDL.</p>

      <h2>Related categories</h2>
      <p>Explore <a href="/cheatsheets/category/cloud/">cloud platform cheat sheets</a>, <a href="/cheatsheets/category/orchestration/">orchestration</a>, and the full <a href="/cheatsheets/">cheat sheet library</a>.</p>
    `
  },
  {
    path: '/cheatsheets/category/orchestration',
    title: 'Data Orchestration Cheat Sheets 2026 - Airflow, dbt, Scheduling Patterns',
    description: 'All orchestration cheat sheets - Airflow DAGs, dbt models and tests, scheduling patterns, dependency management, retries, SLAs.',
    content: `
      <h1>Data Orchestration Cheat Sheets</h1>
      <p>Orchestration is where pipelines fail in production: a missed SLA, a retry that double-loads a fact table, a backfill that locks a warehouse overnight. These cheat sheets are written for people who already know what a DAG is and need the patterns that keep jobs idempotent, observable, and cheap.</p>
      <p>Airflow remains the default scheduler in most enterprises because of the operator ecosystem and the way teams already staff on-call around it. dbt is not a scheduler; it is the transformation layer that Airflow (or another orchestrator) should invoke. Treating dbt Cloud’s built-in jobs as the only scheduler works for small SQL estates and falls over when you also have Python, Spark, or cross-system waits.</p>

      <h2>What to read first</h2>
      <ul>
        <li><a href="/cheatsheets/airflow-essentials/">Airflow Essentials</a> — DAG structure, operators, XCom, pools, retries, SLAs, and backfill without overlapping runs.</li>
        <li><a href="/cheatsheets/airflow-best-practices/">Airflow Best Practices</a> — idempotent tasks, secrets, callback patterns, and why <code>depends_on_past</code> is usually the wrong catch-up strategy.</li>
        <li><a href="/cheatsheets/dbt-commands/">dbt Commands</a> — <code>build</code> vs <code>run</code> vs <code>test</code>, selectors, defer, and state-based CI.</li>
        <li><a href="/cheatsheets/dbt-best-practices/">dbt Best Practices</a> — layered models, tests as contracts, incremental grain, and documentation that reviewers can use.</li>
      </ul>

      <h2>Production decisions these sheets are meant to settle</h2>
      <ul>
        <li><strong>Catch-up vs backfill:</strong> catch-up with a data interval that cannot overlap; backfill as a separate DAG run with a bounded date range and a warehouse size you chose on purpose.</li>
        <li><strong>Retries:</strong> retry only tasks that are safe to re-run. A COPY that is not idempotent needs a staging pattern, not five retries.</li>
        <li><strong>Sensors vs datasets:</strong> long poke sensors burn worker slots. Prefer file/dataset events or a short poke with a timeout that pages a human.</li>
        <li><strong>dbt in Airflow:</strong> one task per project/job, not one task per model, unless you have a specific reason to expose model-level retries.</li>
      </ul>
      <p>If you are choosing a stack: Airflow + dbt covers most analytics engineering shops. Databricks jobs or Snowflake Tasks can replace Airflow for a single-platform estate, but you still need an external scheduler the moment you cross clouds or wait on a SaaS export. Pair these sheets with the <a href="/tools/cron-expression-builder/">cron builder</a> and the <a href="/tools/dbt-cloud-cost-calculator/">dbt Cloud cost calculator</a>.</p>
      <p>Related: <a href="/cheatsheets/category/bestpractices/">best-practices cheat sheets</a>, <a href="/cheatsheets/category/sql/">SQL</a>, and the <a href="/cheatsheets/">full library</a>.</p>
    `
  },
  {
    path: '/cheatsheets/category/cloud',
    title: 'Cloud Data Platform Cheat Sheets 2026 - AWS, Azure, Snowflake, Databricks',
    description: 'Cloud platform cheat sheets for data engineers - AWS (S3, Glue, Redshift), Azure (ADF, Synapse), Snowflake, Databricks.',
    content: `
      <h1>Cloud Data Platform Cheat Sheets</h1>
      <p>Cloud data platforms bill on consumption. The difference between a $5k and a $50k month is rarely “we used the wrong vendor”; it is warehouse size, file layout, clustering that never pays for itself, or a Spark job that shuffles the same 8 TB every hour. These cheat sheets are platform maps: storage, compute, ingest, and the cost levers that actually move a bill.</p>
      <p>Use them when you are landing a new workload, comparing a warehouse vs a lakehouse for a specific job, or preparing an interview that will ask you to size a cluster out loud. They are not marketing overviews. Each sheet assumes you already know what object storage is and need the names of the services and the failure modes.</p>

      <h2>Hyperscaler data stacks</h2>
      <ul>
        <li><a href="/cheatsheets/aws-for-data-engineers/">AWS for Data Engineers</a> — S3 layout, Glue, Athena, Redshift, EMR, Lambda, IAM gotchas that block a pipeline at 2 AM.</li>
        <li><a href="/cheatsheets/azure-for-data-engineers/">Azure for Data Engineers</a> — ADLS, Synapse, Data Factory, Fabric, and when a pipeline should stay in ADF vs Spark.</li>
      </ul>

      <h2>Warehouse and lakehouse SQL</h2>
      <ul>
        <li><a href="/cheatsheets/snowflake-sql/">Snowflake SQL</a> — warehouses, QUALIFY, VARIANT, Time Travel, MERGE, clustering vs search optimization.</li>
        <li><a href="/cheatsheets/databricks/">Databricks Cheat Sheet</a> — Photon, Delta DML, Unity Catalog grants, OPTIMIZE/ZORDER, MERGE.</li>
      </ul>

      <h2>How to compare without a vendor slide</h2>
      <p>Price a representative query and a representative pipeline, not a list price. Snowflake credits, Databricks DBUs, and BigQuery bytes scanned are not interchangeable units. Run the same workload through the <a href="/tools/snowflake-cost-calculator/">Snowflake cost calculator</a>, the <a href="/tools/databricks-cost-calculator/">Databricks cost calculator</a>, the <a href="/tools/bigquery-cost-calculator/">BigQuery calculator</a>, and the <a href="/tools/cloud-data-warehouse-cost-comparison/">warehouse comparison tool</a>. Then read the <a href="/cheatsheets/category/architecture/">architecture sheets</a> for table-format and modeling choices that dominate cost after year one.</p>
      <p>If the interview is “AWS vs Azure vs Snowflake,” answer with the constraint: existing identity, data gravity, and whether you need open table formats. SQL fluency still transfers; IAM and networking do not. Related: <a href="/cheatsheets/category/sql/">SQL cheat sheets</a> and the <a href="/cheatsheets/">full library</a>.</p>
    `
  },
  {
    path: '/cheatsheets/category/programming',
    title: 'Programming Cheat Sheets for Data Engineers 2026 - Python, PySpark',
    description: 'Programming cheat sheets for data engineers - Python for DE, PySpark, data manipulation, distributed processing, performance patterns.',
    content: `
      <h1>Programming Cheat Sheets for Data Engineers</h1>
      <p>These references are not generic language tutorials. They cover the idioms that show up in data pipelines: typed records instead of untyped dicts, generators that do not load a full extract into RAM, Spark DataFrame operations that stay in the catalyst plan instead of falling back to Python UDFs, and the partition/shuffle mistakes that turn a 12-minute job into a two-hour one.</p>
      <p>In a modern warehouse-first shop you will still write Python: Airflow DAGs, dbt Python models on rare jobs, REST extracts, and tests. The decision that actually matters is <em>where</em> the transformation runs — warehouse SQL, Spark, or the orchestrator — not whether you “know Python.”</p>

      <h2>Python for pipeline work</h2>
      <ul>
        <li><a href="/cheatsheets/python-for-data-engineers/">Python for Data Engineers</a> — pathlib, typing, dataclasses, context managers, pytest, and pandas patterns that belong in extracts rather than in the warehouse.</li>
      </ul>
      <p>Prefer pathlib over os.path, type hints over docstring-only contracts, and pytest over unittest. For tabular work that will land in Snowflake or BigQuery, do the heavy joins in SQL; use Python for I/O, control flow, and APIs.</p>

      <h2>Distributed processing</h2>
      <ul>
        <li><a href="/cheatsheets/pyspark/">PySpark &amp; Spark SQL Cheat Sheet</a> — DataFrame API, lazy evaluation, broadcast joins, shuffle partitions, and why a Python UDF kills Photon/whole-stage codegen.</li>
      </ul>
      <p>If a transformation is expressible in Spark SQL or the DataFrame API, write it there. UDFs are for the leftover 5%. Watch partition counts after a filter, and do not <code>collect()</code> a production volume to the driver.</p>

      <h2>Streaming producers and consumers</h2>
      <ul>
        <li><a href="/cheatsheets/snowflake-snowpipe-streaming-interview/">Snowpipe Streaming &amp; Kafka (Interview)</a> — partitions, consumer groups, exactly-once claims vs at-least-once plus idempotent sinks.</li>
      </ul>
      <p>Use the <a href="/tools/json-to-sql-ddl/">JSON to SQL converter</a> when a payload becomes a table, and the <a href="/tools/sql-formatter/">SQL formatter</a> before you paste a Spark SQL string into a review. Related: <a href="/cheatsheets/category/sql/">SQL cheat sheets</a>, <a href="/cheatsheets/category/orchestration/">orchestration</a>, <a href="/cheatsheets/">library</a>.</p>
    `
  },
  {
    path: '/cheatsheets/category/architecture',
    title: 'Data Architecture Cheat Sheets 2026 - Modeling, SCD, Dimensional Design',
    description: 'Data architecture cheat sheets - dimensional modeling, SCD types, star vs snowflake schema, fact vs dim, normalization patterns.',
    content: `
      <h1>Data Architecture Cheat Sheets</h1>
      <p>Architecture decisions compound. A star schema with a stable grain saves years of ad-hoc joins; a “wide table for everything” forces two rewrites. These cheat sheets cover modeling, change-data patterns, and platform features that are really architecture choices wearing product names: streams, dynamic tables, Iceberg, replication.</p>
      <p>Read them before you pick Type 2 vs Type 1, before you put CDC on every source “just in case,” and before you copy a lakehouse blog post into a warehouse that does not need it. Cost problems after year one are usually grain, partitioning, and refresh semantics — not the logo on the invoice.</p>

      <h2>Modeling fundamentals</h2>
      <ul>
        <li><a href="/cheatsheets/data-modeling/">Data Modeling Cheat Sheet</a> — star vs snowflake, facts vs dimensions, SCD types, junk and bridge tables, and when Data Vault is overhead instead of insurance.</li>
      </ul>
      <p>Default to a star schema for analytics. Use Type 2 only on dimensions that the business queries historically (customer, account, product). Type 1 is correct for labels that nobody needs as-of. Do not invent a vault until you have many sources and a team that will maintain hubs and satellites.</p>

      <h2>Platform patterns that are architecture</h2>
      <ul>
        <li><a href="/cheatsheets/snowflake-streams-tasks-interview/">Snowflake Streams &amp; Tasks</a> — incremental CDC, offset correctness, combining streams with MERGE.</li>
        <li><a href="/cheatsheets/snowflake-dynamic-tables-interview/">Snowflake Dynamic Tables</a> — declarative refresh vs task graphs, lag targets, and when a dynamic table hides a broken grain.</li>
        <li><a href="/cheatsheets/snowflake-iceberg-tables-interview/">Snowflake Iceberg Tables</a> — open format, catalog ownership, and the extra failure mode of “the files exist but the warehouse cannot see them.”</li>
        <li><a href="/cheatsheets/snowflake-replication-failover-interview/">Replication &amp; Failover</a> — RPO/RTO, client redirect, and what is not replicated.</li>
      </ul>
      <p>Size compute with the <a href="/tools/snowflake-warehouse-sizing/">warehouse sizing tool</a> after the model is stable, not before. A common failure mode is picking Iceberg or Dynamic Tables because a blog post used them, then spending a quarter on catalog permissions and refresh lag that a nightly MERGE would have avoided. Start from grain and freshness requirements; pick the feature second.</p>
      <p>Related: <a href="/cheatsheets/category/cloud/">cloud platforms</a>, <a href="/cheatsheets/category/interview/">interview sheets</a>, <a href="/cheatsheets/">library</a>.</p>
    `
  },
  {
    path: '/cheatsheets/category/interview',
    title: 'Data Engineer Interview Cheat Sheets 2026 - 16+ Topic-Focused Sheets',
    description: 'Interview-focused cheat sheets for data engineers - top questions, Snowflake deep-dive topics, SQL interview, paired with 14-day study plan.',
    content: `
      <h1>Data Engineer Interview Cheat Sheets</h1>
      <p>Data engineering interviews in 2026 are more systems and SQL than LeetCode. You should expect warehouse sizing, clustering vs partitioning, incremental models, late data, and cost — then a SQL round that fails people on window frames and QUALIFY. These sheets are organized around those question types, not trivia.</p>
      <p>Use them as closed-book drills: read the stem, write the answer, then open the sheet. Pair with the <a href="/interview-prep/">14-day interview prep plan</a> and the <a href="/practice/">certification practice tests</a> if the loop also includes a SnowPro or Databricks exam. Cheat sheets are not dumps of live exam items.</p>

      <h2>Core interview sheets</h2>
      <ul>
        <li><a href="/cheatsheets/data-engineering-interview-questions/">Data Engineering Interview Questions</a> — pipelines, modeling, incidents, behavioral STAR.</li>
        <li><a href="/cheatsheets/sql-interview-questions/">Top 25 SQL Interview Questions</a> — top-N, gaps, running totals, RANK vs DENSE_RANK.</li>
        <li><a href="/cheatsheets/snowflake-interview-questions/">Top 30 Snowflake Interview Questions</a> — micro-partitions, caches, Time Travel vs Fail-safe, RBAC.</li>
      </ul>

      <h2>Snowflake deep-dives interviewers actually use</h2>
      <ul>
        <li><a href="/cheatsheets/snowflake-streams-tasks-interview/">Streams &amp; Tasks</a>, <a href="/cheatsheets/snowflake-dynamic-tables-interview/">Dynamic Tables</a>, <a href="/cheatsheets/snowflake-snowpark-interview/">Snowpark</a></li>
        <li><a href="/cheatsheets/snowflake-data-sharing-interview/">Data Sharing</a>, <a href="/cheatsheets/snowflake-iceberg-tables-interview/">Iceberg</a>, <a href="/cheatsheets/snowflake-cortex-ai-interview/">Cortex AI</a></li>
        <li><a href="/cheatsheets/snowflake-snowpipe-streaming-interview/">Snowpipe Streaming</a>, <a href="/cheatsheets/snowflake-governance-interview/">Governance</a>, <a href="/cheatsheets/snowflake-cost-optimization-interview/">Cost</a></li>
        <li><a href="/cheatsheets/snowflake-performance-deep-dive-interview/">Query Tuning</a>, <a href="/cheatsheets/snowflake-replication-failover-interview/">Replication</a>, <a href="/cheatsheets/snowflake-semi-structured-interview/">Semi-Structured</a></li>
        <li><a href="/cheatsheets/snowflake-stored-procedures-interview/">Stored Procedures</a>, <a href="/cheatsheets/snowflake-external-integrations-interview/">External Integrations</a></li>
      </ul>
      <h2>How to study without memorizing</h2>
      <p>Pick one sheet per day. Close it, write the answer to two questions from memory, then reopen only to check. If you cannot explain why the wrong option is wrong, you do not understand the topic yet. For Snowflake, the traps that show up most: Fail-safe vs Time Travel, result cache invalidation, ACCOUNTADMIN vs SYSADMIN, and clustering on small tables.</p>
      <p>Company flavor: FAANG loops stack SQL + system design; fintech stresses idempotency and exactly-once claims; SaaS shops drill dbt/Snowflake/Airflow ownership. Work the <a href="/interview-prep/">14-day plan</a> if you have a date on the calendar. After the sheets, take one <a href="/practice/">practice test</a> as a diagnostic — not as an answer key. Related: <a href="/cheatsheets/category/sql/">SQL</a>, <a href="/cheatsheets/category/architecture/">architecture</a>, <a href="/cheatsheets/">library</a>.</p>
    `
  },
  {
    path: '/cheatsheets/category/bestpractices',
    title: 'Data Engineering Best Practices Cheat Sheets 2026 - Snowflake, dbt, Airflow',
    description: 'Best-practice cheat sheets for data engineers - Snowflake ops, dbt projects, Airflow in production. Testing, quality, monitoring, cost optimization.',
    content: `
      <h1>Data Engineering Best Practices</h1>
      <p>Best practices are contextual. A five-person analytics team and a regulated bank should not copy the same “always cluster, always Type 2, always Airflow” checklist. These sheets explain the default we use in production reviews, and the scale at which the default stops being free.</p>
      <p>If a pipeline pages you at 3 AM, the cause is usually missing idempotency, a test that never ran in CI, a warehouse that never auto-suspends, or a model that rebuilds a full history because the incremental key was wrong. The sheets below are the rubrics we use in code review — not slogans.</p>

      <h2>Best-practice cheat sheets</h2>
      <ul>
        <li><a href="/cheatsheets/snowflake-best-practices/">Snowflake Best Practices</a> — warehouse auto-suspend, resource monitors, clustering only on large filtered tables, ACCOUNTADMIN off the daily path, masking before you share.</li>
        <li><a href="/cheatsheets/dbt-best-practices/">dbt Best Practices</a> — staging / intermediate / marts, tests on grain and not-null keys, slim CI with defer, docs as contracts.</li>
        <li><a href="/cheatsheets/airflow-best-practices/">Airflow Best Practices</a> — idempotent tasks, bounded retries, SLA callbacks that page a human, secrets out of DAG code, one catch-up story.</li>
      </ul>

      <h2>A short review checklist</h2>
      <ol>
        <li>Can this task or model run twice with the same interval and leave the same tables?</li>
        <li>Is there a test that fails if the grain duplicates?</li>
        <li>Is compute bounded (warehouse size, DBU cap, BigQuery bytes) so a bad join cannot silently bill four figures?</li>
        <li>Does on-call get a named owner and a runbook link, not only a failed-task email?</li>
      </ol>
      <p>For scheduling patterns see <a href="/cheatsheets/category/orchestration/">orchestration</a>. For cost levers see <a href="/cheatsheets/snowflake-cost-optimization-interview/">Snowflake cost optimization</a> and the <a href="/tools/snowflake-cost-calculator/">Snowflake cost calculator</a>. Use the <a href="/tools/cron-expression-builder/">cron builder</a> when you are writing the schedule string, not after the DAG has already missed an SLA. If a review comment is “this is not production-ready,” it usually maps to one of the four checklist items above — fix that, then merge.</p>
      <p>Related: <a href="/cheatsheets/category/architecture/">architecture</a>, <a href="/cheatsheets/">library</a>.</p>
    `
  },
  {
    path: '/tools/sql-in-list-builder',
    title: 'SQL IN List Builder 2026 - Convert List to IN Clause (Snowflake, BigQuery, Postgres)',
    description: 'Paste a column of IDs and get a quoted, deduped SQL IN or NOT IN list with dialect-correct escaping for Snowflake, BigQuery, PostgreSQL and MySQL, plus the NULL trap warning.',
    content: `
      <h1>Free SQL IN-List Builder</h1>
      <p>Paste a column of IDs from a spreadsheet, a ticket, or a query result and get a clean IN (...) predicate: quoted for your dialect, deduplicated, and checked for the NULL that silently empties a NOT IN query.</p>
      <h2>Dialect quoting rules</h2>
      <p>PostgreSQL and ANSI dialects only need single quotes doubled. Snowflake and MySQL also treat backslash as an escape character inside string literals, so backslashes are doubled too. BigQuery rejects doubled quotes and requires backslash escapes. A list built for one engine can be a syntax error, or a different set of values, on another.</p>
      <h2>The NOT IN NULL trap</h2>
      <p>x NOT IN (1, 2, NULL) matches nothing, because NOT IN is a chain of &lt;&gt; comparisons and x &lt;&gt; NULL is UNKNOWN rather than TRUE. The same trap waits inside NOT IN (SELECT ...) whenever the subquery column is nullable. Prefer NOT EXISTS, or filter the subquery with IS NOT NULL.</p>
      <h2>Where this fits in your pipeline</h2>
      <p>Downstream, run the predicate in the <a href="/tools/sql-playground/">SQL Playground</a> or tidy the full query with the <a href="/tools/sql-formatter/">SQL Formatter</a>. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/window-function-builder',
    title: 'Window Function Builder 2026 - ROW_NUMBER PARTITION BY Example with Result Rows',
    description: 'Build ROW_NUMBER, RANK, DENSE_RANK, LAG and LEAD window functions with PARTITION BY and ORDER BY, see the worked result rows, and copy the SQL plus the QUALIFY dedupe variant.',
    content: `
      <h1>Free Window Function Builder</h1>
      <p>Pick a function, partition and ordering, and see both the SQL and the actual result rows on sample data, including RANK ties, LAG NULLs at partition edges, and the QUALIFY form that dedupes to the latest row per group.</p>
      <h2>Window functions annotate, they do not collapse</h2>
      <p>GROUP BY collapses each group to one row; a window function keeps every row and writes an extra value computed over related rows. PARTITION BY defines the group the calculation restarts on, ORDER BY inside OVER defines sequence within it. Filtering on a window result needs QUALIFY (Snowflake, BigQuery, DuckDB) or an outer query, because WHERE runs before window functions.</p>
      <h2>Latest row per group</h2>
      <p>ROW_NUMBER() OVER (PARTITION BY key ORDER BY updated_at DESC) filtered to 1 is the dedupe workhorse. Always add a deterministic tiebreaker; when timestamps tie, latest is otherwise arbitrary.</p>
      <h2>Where this fits in your pipeline</h2>
      <p>Downstream, run the generated SQL in the <a href="/tools/sql-playground/">SQL Playground</a>. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/sql-merge-generator',
    title: 'MERGE Statement Generator 2026 - Snowflake & BigQuery MERGE, Postgres ON CONFLICT',
    description: 'Generate a MERGE upsert for Snowflake or BigQuery, or INSERT ON CONFLICT for PostgreSQL, from target, source, keys and columns, with a duplicate-source guardrail query.',
    content: `
      <h1>Free SQL MERGE / Upsert Generator</h1>
      <p>Describe the target, source, keys and columns; get the upsert your engine actually speaks, MERGE for Snowflake and BigQuery, ON CONFLICT for PostgreSQL, plus the duplicate-key check that stops the classic MERGE failure.</p>
      <h2>The duplicate-source failure</h2>
      <p>Multiple source rows matched the same target row means the source contains duplicate keys and the engine refuses to guess which wins. Run the guardrail query (group by key, having count above 1) before merging, and dedupe the source with ROW_NUMBER latest-wins or DISTINCT ON.</p>
      <h2>Delete-not-matched differs by dialect</h2>
      <p>BigQuery supports WHEN NOT MATCHED BY SOURCE THEN DELETE inside MERGE. Snowflake and PostgreSQL need a separate DELETE WHERE NOT EXISTS in the same transaction, and only against a complete snapshot source.</p>
      <h2>Where this fits in your pipeline</h2>
      <p>Upstream, load staging with the <a href="/tools/snowflake-copy-into-generator/">COPY INTO Generator</a>. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/snowflake-copy-into-generator',
    title: 'Snowflake COPY INTO Generator 2026 - Stage, File Format, ON_ERROR Examples',
    description: 'Generate a Snowflake COPY INTO statement from stage, path, file format, pattern and ON_ERROR settings, with LIST, VALIDATION_MODE dry-run, VALIDATE and COPY_HISTORY queries.',
    content: `
      <h1>Free Snowflake COPY INTO Generator</h1>
      <p>Build the COPY INTO statement and the checks around it: LIST the stage first, dry-run with VALIDATION_MODE, then prove what loaded with VALIDATE and COPY_HISTORY.</p>
      <h2>Stage, format, error policy</h2>
      <p>The stage and path say which files are in scope, the file format says how bytes become rows, and ON_ERROR says what a bad row costs. ABORT_STATEMENT is safest; CONTINUE and SKIP_FILE must be paired with VALIDATE and COPY_HISTORY checks or rejected rows vanish silently.</p>
      <h2>Idempotency and the reload trap</h2>
      <p>Snowflake skips files already loaded into a table for 64 days, so re-running COPY is safe and zero-row loads usually mean load history, not breakage. FORCE reloads deliberately; PURGE deletes staged files after load.</p>
      <h2>Where this fits in your pipeline</h2>
      <p>Downstream, merge staging into modelled tables with the <a href="/tools/sql-merge-generator/">MERGE Generator</a>. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/snowflake-task-generator',
    title: 'Create Task Snowflake Generator 2026 - Schedule, AFTER, Stream WHEN Examples',
    description: 'Generate Snowflake CREATE TASK DDL with cron or interval schedule, AFTER task-graph dependencies and WHEN SYSTEM$STREAM_HAS_DATA, plus resume order and TASK_HISTORY checks.',
    content: `
      <h1>Free Snowflake TASK DDL Generator</h1>
      <p>Generate the CREATE TASK statement and the operations SQL around it, because a task created suspended, resumed in the wrong order, or silently skipping runs is a pipeline that does nothing.</p>
      <h2>Root, children, resume order</h2>
      <p>Only the root task carries a SCHEDULE; children declare AFTER parents and cannot have both. Tasks are created suspended. Resume children first and the root last, or use SYSTEM$TASK_DEPENDENTS_ENABLE on the root.</p>
      <h2>Streams make polling cheap</h2>
      <p>WHEN SYSTEM$STREAM_HAS_DATA gates execution on unconsumed change data: the task wakes on schedule, skips cheaply when the stream is empty, and the offset only advances when DML consumes the stream.</p>
      <h2>Where this fits in your pipeline</h2>
      <p>Upstream, preview the schedule in the <a href="/tools/cron-expression-builder/">Cron Expression Builder</a>. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/query-pruning-estimator',
    title: 'Snowflake Partition Pruning Estimator 2026 - Partitions Scanned, Wasted Cost, Clustering Verdict',
    description: 'Enter partitions scanned and total from a Snowflake query profile to get pruning percentage, wasted-scan cost at editable credit rates, and a verdict on whether clustering will pay.',
    content: `
      <h1>Free Query Pruning / Partition Estimator</h1>
      <p>Take partitions scanned and partitions total from the query profile and turn them into a decision: how well pruning is working, what the waste costs per month, and whether a clustering key would pay for itself.</p>
      <h2>Reading the two numbers</h2>
      <p>Snowflake micro-partitions carry min/max metadata per column; the profile TableScan operator reports partitions scanned out of partitions total. Under 5 percent scanned is excellent, 20-50 percent is partial, above 50 percent the predicate barely eliminates anything.</p>
      <h2>Clustering is arithmetic</h2>
      <p>Automatic clustering burns credits continuously. Cluster when the table is large, the filter repeats, and monthly wasted-scan cost dwarfs reclustering cost. Rates here are editable examples; verify your contracted credit price.</p>
      <h2>Where this fits in your pipeline</h2>
      <p>Downstream, price the improved query with the <a href="/tools/snowflake-query-cost-estimator/">Query Cost Estimator</a>. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/dbt-incremental-model-generator',
    title: 'dbt Incremental Model Generator — Free Data Engineering Tool',
    description: 'Generate a dbt incremental model with merge, delete+insert or append strategy, unique_key, watermark filter, late-arriving-data lookback window and the is_incremental() guard. Optional dedupe-latest, partition_by, cluster_by and merge_update_columns.',
    content: `
      <h1>dbt Incremental Model Generator</h1>
      <p>Generate a dbt incremental model with merge, delete+insert or append strategy, unique_key, watermark filter, late-arriving-data lookback window and the is_incremental() guard. Optional dedupe-latest, partition_by, cluster_by and merge_update_columns.</p>
      <p>Incremental fact tables, late-arriving updates, merge strategy setup</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/dbt-snapshot-scd2-generator',
    title: 'dbt Snapshot (SCD2) Generator — Free Data Engineering Tool',
    description: 'Generate a dbt snapshot for SCD Type 2 history: timestamp or check strategy, check_cols, invalidate_hard_deletes, target schema, as YAML (dbt 1.9+) or the legacy SQL snapshot block.',
    content: `
      <h1>dbt Snapshot (SCD2) Generator</h1>
      <p>Generate a dbt snapshot for SCD Type 2 history: timestamp or check strategy, check_cols, invalidate_hard_deletes, target schema, as YAML (dbt 1.9+) or the legacy SQL snapshot block.</p>
      <p>Dimension history, slowly changing dimensions, hard-delete handling</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/dbt-tests-generator',
    title: 'dbt Tests Generator — Free Data Engineering Tool',
    description: 'Declare columns and rules and get dbt generic tests in schema.yml (unique, not_null, accepted_values, relationships, accepted_range) with per-test severity and store_failures, plus singular SQL tests for grain, negative amounts, future timestamps, orphan keys and volume drops.',
    content: `
      <h1>dbt Tests Generator</h1>
      <p>Declare columns and rules and get dbt generic tests in schema.yml (unique, not_null, accepted_values, relationships, accepted_range) with per-test severity and store_failures, plus singular SQL tests for grain, negative amounts, future timestamps, orphan keys and volume drops.</p>
      <p>Data quality contracts, grain tests, dbt test setup</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/airflow-dag-generator',
    title: 'Airflow DAG Generator — Free Data Engineering Tool',
    description: 'Describe tasks and dependencies and generate a runnable Airflow DAG in TaskFlow or classic operator style, labelled for Airflow 2.x or 3.x imports, with schedule, catchup, retries, SLA and max_active_runs explained inline as comments. Dependency cycles are detected before generation.',
    content: `
      <h1>Airflow DAG Generator</h1>
      <p>Describe tasks and dependencies and generate a runnable Airflow DAG in TaskFlow or classic operator style, labelled for Airflow 2.x or 3.x imports, with schedule, catchup, retries, SLA and max_active_runs explained inline as comments. Dependency cycles are detected before generation.</p>
      <p>First DAGs, TaskFlow migration, Airflow 3 upgrade checks</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/airflow-data-interval-calculator',
    title: 'Airflow Data-Interval Calculator — Free Data Engineering Tool',
    description: 'Enter a cron, preset or timedelta schedule with a time zone and see Airflow logical dates, data intervals, trigger times, next runs and the exact catchup run list, including 23/25-hour daylight-saving intervals.',
    content: `
      <h1>Airflow Data-Interval Calculator</h1>
      <p>Enter a cron, preset or timedelta schedule with a time zone and see Airflow logical dates, data intervals, trigger times, next runs and the exact catchup run list, including 23/25-hour daylight-saving intervals.</p>
      <p>Debugging schedules, catchup and backfill planning, DST checks</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/pipeline-cost-per-run-calculator',
    title: 'Pipeline Cost-per-Run & Cost-per-Model Calculator — Free Data Engineering Tool',
    description: 'Add compute, storage, orchestration and egress together, then divide by runs and by models for the true unit cost of a pipeline. Chargeback table with exact cent allocation and CSV export. Every rate editable.',
    content: `
      <h1>Pipeline Cost-per-Run & Cost-per-Model Calculator</h1>
      <p>Add compute, storage, orchestration and egress together, then divide by runs and by models for the true unit cost of a pipeline. Chargeback table with exact cent allocation and CSV export. Every rate editable.</p>
      <p>Cost governance, chargeback/showback, freshness and scope decisions, build-vs-buy</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/redshift-cost-calculator',
    title: 'Amazon Redshift Cost Calculator — Free Data Engineering Tool',
    description: 'Estimate monthly Redshift cost: Serverless base RPUs, concurrency scaling and managed storage at sourced list prices, or provisioned RA3 nodes with your region\'s node price. Every rate editable, with source and verification date shown.',
    content: `
      <h1>Amazon Redshift Cost Calculator</h1>
      <p>Estimate monthly Redshift cost: Serverless base RPUs, concurrency scaling and managed storage at sourced list prices, or provisioned RA3 nodes with your region's node price. Every rate editable, with source and verification date shown.</p>
      <p>Redshift budgeting, Serverless vs provisioned decisions, migration estimates</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/sodacl-checks-generator',
    title: 'SodaCL Checks Generator — Free Data Engineering Tool',
    description: 'Generate a ready-to-run SodaCL checks file from a form: row count, freshness, missing and duplicate counts, accepted values and schema contract, plus a configuration.yml skeleton. Presets for fact, staging and dimension tables.',
    content: `
      <h1>SodaCL Checks Generator</h1>
      <p>Generate a ready-to-run SodaCL checks file from a form: row count, freshness, missing and duplicate counts, accepted values and schema contract, plus a configuration.yml skeleton. Presets for fact, staging and dimension tables.</p>
      <p>Soda Core onboarding, load guardrails, data quality gates in CI and Airflow</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/data-quality-rule-sql-generator',
    title: 'Data Quality Rule to SQL Generator — Free Data Engineering Tool',
    description: 'Turn a data quality rule (nulls, duplicates, accepted values, range, freshness, orphan keys, row count) into failing-rows SQL for Snowflake, BigQuery, Postgres, Redshift or DuckDB, with dbt test and SodaCL exports of the same rule.',
    content: `
      <h1>Data Quality Rule to SQL Generator</h1>
      <p>Turn a data quality rule (nulls, duplicates, accepted values, range, freshness, orphan keys, row count) into failing-rows SQL for Snowflake, BigQuery, Postgres, Redshift or DuckDB, with dbt test and SodaCL exports of the same rule.</p>
      <p>Quick quality gates, quarantine queries, dbt singular tests, orphan and duplicate hunts</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/schema-drift-diff',
    title: 'Schema Drift Diff — Free Data Engineering Tool',
    description: 'Paste before/after CREATE TABLE DDL or JSON schemas and see added, removed and type-changed columns classified as breaking, warning or safe for downstream consumers, with the reason for each.',
    content: `
      <h1>Schema Drift Diff</h1>
      <p>Paste before/after CREATE TABLE DDL or JSON schemas and see added, removed and type-changed columns classified as breaking, warning or safe for downstream consumers, with the reason for each.</p>
      <p>Migration review, data contract enforcement, source drift detection, API-to-warehouse contracts</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/erd-generator',
    title: 'ERD Generator from DDL — Free Data Engineering Tool',
    description: 'Paste CREATE TABLE DDL (Snowflake, PostgreSQL, BigQuery, Databricks) and get an entity-relationship diagram with Mermaid and DBML export. Relationships inferred from column naming are dashed and labelled, never passed off as declared foreign keys.',
    content: `
      <h1>ERD Generator from DDL</h1>
      <p>Paste CREATE TABLE DDL (Snowflake, PostgreSQL, BigQuery, Databricks) and get an entity-relationship diagram with Mermaid and DBML export. Relationships inferred from column naming are dashed and labelled, never passed off as declared foreign keys.</p>
      <p>Schema design reviews, documenting warehouse models, dbt project onboarding</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/ddl-dialect-converter',
    title: 'DDL Dialect Converter — Free Data Engineering Tool',
    description: 'Convert CREATE TABLE between Snowflake, PostgreSQL, BigQuery and Databricks with per-column loss warnings: VARIANT and ARRAY/STRUCT typing, VARCHAR length enforcement, identity columns, clustering redesign and keys that stop being enforced.',
    content: `
      <h1>DDL Dialect Converter</h1>
      <p>Convert CREATE TABLE between Snowflake, PostgreSQL, BigQuery and Databricks with per-column loss warnings: VARIANT and ARRAY/STRUCT typing, VARCHAR length enforcement, identity columns, clustering redesign and keys that stop being enforced.</p>
      <p>Warehouse migrations, schema porting, multi-engine platform work</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/json-flattener',
    title: 'JSON Flattener + FLATTEN SQL — Free Data Engineering Tool',
    description: 'Flatten nested JSON into a flat preview, choose which arrays to explode, see the array-explosion row multiplier measured on your sample, and get Snowflake LATERAL FLATTEN and BigQuery UNNEST SQL. NDJSON supported.',
    content: `
      <h1>JSON Flattener + FLATTEN SQL</h1>
      <p>Flatten nested JSON into a flat preview, choose which arrays to explode, see the array-explosion row multiplier measured on your sample, and get Snowflake LATERAL FLATTEN and BigQuery UNNEST SQL. NDJSON supported.</p>
      <p>API/Kafka ingestion, VARIANT/JSON landing tables, semi-structured modelling</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/parquet-file-inspector',
    title: 'Parquet File Inspector — Free Data Engineering Tool',
    description: 'Drop a .parquet file to inspect its schema, row groups, codecs, encodings, sizes and min/max/null statistics from the footer, entirely in your browser. 64 MB cap; footer metadata only, no row decoding.',
    content: `
      <h1>Parquet File Inspector</h1>
      <p>Drop a .parquet file to inspect its schema, row groups, codecs, encodings, sizes and min/max/null statistics from the footer, entirely in your browser. 64 MB cap; footer metadata only, no row decoding.</p>
      <p>Lake file debugging, pruning/statistics checks, writer-setting audits</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/kafka-consumer-lag-calculator',
    title: 'Kafka Consumer Lag & Catch-Up Calculator — Free Data Engineering Tool',
    description: 'Enter consumer lag, produce rate and per-consumer throughput to get catch-up time, the parallelism a deadline needs, and whether the partition count caps you first. Handles hot-partition skew.',
    content: `
      <h1>Kafka Consumer Lag & Catch-Up Calculator</h1>
      <p>Enter consumer lag, produce rate and per-consumer throughput to get catch-up time, the parallelism a deadline needs, and whether the partition count caps you first. Handles hot-partition skew.</p>
      <p>Lag incident triage, consumer scaling decisions, partition-count reviews</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/sql-lineage-extractor',
    title: 'SQL Lineage Extractor — Free Data Engineering Tool',
    description: 'Paste SQL and get source tables, column-level lineage, a Mermaid graph and JSON export. CTEs, joins, CREATE TABLE AS, INSERT SELECT and dbt ref() supported; unresolved items listed honestly. 100% client-side.',
    content: `
      <h1>SQL Lineage Extractor</h1>
      <p>Paste SQL and get source tables, column-level lineage, a Mermaid graph and JSON export. CTEs, joins, CREATE TABLE AS, INSERT SELECT and dbt ref() supported; unresolved items listed honestly. 100% client-side.</p>
      <p>Tracing a wrong number, documenting legacy SQL, impact analysis before a schema change</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/pii-scanner',
    title: 'PII Scanner (CSV/JSON/SQL) — Free Data Engineering Tool',
    description: 'Scan CSV, JSON or SQL for email, phone, Aadhaar (Verhoeff checksum), PAN, payment cards (Luhn) and IFSC. Per-column risk report plus masking SQL. Nothing leaves the browser.',
    content: `
      <h1>PII Scanner (CSV/JSON/SQL)</h1>
      <p>Scan CSV, JSON or SQL for email, phone, Aadhaar (Verhoeff checksum), PAN, payment cards (Luhn) and IFSC. Per-column risk report plus masking SQL. Nothing leaves the browser.</p>
      <p>Pre-sharing extract checks, masking-policy design, data-minimisation reviews</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/api-ingestion-code-generator',
    title: 'API Ingestion Code Generator — Free Data Engineering Tool',
    description: 'Describe endpoint, auth and pagination; get a Python ingestion script with cursor/page/offset/Link pagination, retry with backoff and Retry-After, incremental watermark state and env-var secrets.',
    content: `
      <h1>API Ingestion Code Generator</h1>
      <p>Describe endpoint, auth and pagination; get a Python ingestion script with cursor/page/offset/Link pagination, retry with backoff and Retry-After, incremental watermark state and env-var secrets.</p>
      <p>Bootstrapping REST API ingestion, Airflow Python tasks, incremental-load design</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/synthetic-test-data-generator',
    title: 'Synthetic Test Data Generator — Free Data Engineering Tool',
    description: 'Schema plus seed to FK-consistent CSV or SQL inserts. Customers/orders, events, SCD2 history and late-arriving presets. Same seed, same rows — reproducible fixtures.',
    content: `
      <h1>Synthetic Test Data Generator</h1>
      <p>Schema plus seed to FK-consistent CSV or SQL inserts. Customers/orders, events, SCD2 history and late-arriving presets. Same seed, same rows — reproducible fixtures.</p>
      <p>dbt seeds and model tests, pipeline integration fixtures, SCD2 and late-arriving test cases</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
{
    path: '/tools/sql-anti-pattern-linter',
    title: 'SQL Anti-Pattern Linter 2026 - SELECT *, NOT IN NULL, Function-on-Column Checks',
    description: 'Paste SQL and get heuristic findings for the failure modes that make warehouse queries slow or silently wrong, each with the fix. 100% client-side.',
    content: `
      <h1>Free SQL Anti-Pattern Linter</h1>
      <p>Paste a query and get the data-engineering failure modes flagged in severity order: the NULL that empties a NOT IN, the function wrapper that kills partition pruning, the DISTINCT masking join fan-out.</p>
      <h2>Slow vs silently wrong</h2>
      <p>NOT IN over a nullable column returns zero rows with no error. DATE(ts) = ... defeats min/max pruning metadata. DISTINCT over a fanned-out join produces plausible numbers at the wrong grain. The linter strips strings and comments first, then applies a documented heuristic ruleset — it is not a parser or an execution plan.</p>
      <h2>Where this fits in your pipeline</h2>
      <p>Next, price the pruning waste with the <a href="/tools/query-pruning-estimator/">Query Pruning Estimator</a> or inspect join semantics in the <a href="/tools/join-visualiser/">JOIN Visualiser</a>. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/join-visualiser',
    title: 'JOIN Visualiser 2026 - INNER LEFT FULL ANTI SEMI Join Results with NULL Keys',
    description: 'Paste two sample tables and see exact join result rows for every join type, including NULL-key and duplicate-key fan-out behaviour, plus generated SQL.',
    content: `
      <h1>Free JOIN Visualiser &amp; Type Picker</h1>
      <p>Two sample tables in, exact result rows out, for INNER, LEFT, RIGHT, FULL, ANTI, SEMI and CROSS joins — with NULL-key and duplicate-key behaviour made visible.</p>
      <h2>ANTI and SEMI are EXISTS</h2>
      <p>NOT EXISTS is the NULL-safe anti-join; NOT IN returns nothing if the subquery yields one NULL. EXISTS is the semi-join: left rows with a match, each once, never duplicated per match.</p>
      <h2>Where this fits in your pipeline</h2>
      <p>Run the generated join on bigger data in the <a href="/tools/sql-playground/">SQL Playground</a>. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/date-spine-generator',
    title: 'Date Dimension SQL Generator 2026 - Date Spine with Fiscal Calendar Columns',
    description: 'Generate a date spine / dim_date table for Snowflake, BigQuery, Postgres or DuckDB with fiscal year, ISO week and holiday placeholder columns.',
    content: `
      <h1>Free Date Spine / Calendar Table Generator</h1>
      <p>Start, end and grain in; a warehouse-ready date dimension out, with date_key, ISO day-of-week, weekend flag and fiscal year, quarter and month for your fiscal calendar.</p>
      <h2>Fiscal labelling is a decision</h2>
      <p>An April-start fiscal year can be labelled by the year it starts or the year it ends. Choose explicitly, preview the boundary months, and document the convention in the table comment.</p>
      <h2>Where this fits in your pipeline</h2>
      <p>Pair the spine with the <a href="/cheatsheets/data-modeling/">Data Modeling cheat sheet</a>. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/dynamic-table-generator',
    title: 'Snowflake Dynamic Table Generator 2026 - TARGET_LAG DDL and Refresh Cost Estimate',
    description: 'Generate CREATE DYNAMIC TABLE DDL with target lag, refresh mode and clustering, plus a labelled refresh-cost range from editable assumptions.',
    content: `
      <h1>Free Dynamic Table DDL + Target-Lag Estimator</h1>
      <p>Your query, a freshness target and a warehouse in; CREATE DYNAMIC TABLE DDL, refresh-history checks, and an honest cost range for the lag you picked out.</p>
      <h2>Target lag is a budget decision</h2>
      <p>Refresh cost is lag multiplied by base-table change frequency and refresh duration. No change means no refresh, so quiet tables are cheap at any lag. Minimum target lag is 1 minute; intermediate tables in a chain should usually use DOWNSTREAM.</p>
      <h2>Where this fits in your pipeline</h2>
      <p>Compare against dbt in <a href="/articles/snowflake-dynamic-tables-vs-dbt-incremental-models/">Dynamic Tables vs dbt Incremental Models</a>. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/snowflake-rbac-grant-generator',
    title: 'Snowflake GRANT Generator 2026 - RBAC Roles, Future Grants, Least Privilege',
    description: 'Generate least-privilege Snowflake GRANT SQL from reader, transformer and loader presets, with future grants, role hierarchy and audit queries included.',
    content: `
      <h1>Free Snowflake RBAC Grant Generator</h1>
      <p>Pick a functional role — reader, transformer or loader — and get the complete grant script: database, schema, warehouse, existing tables and future tables, plus audit queries.</p>
      <h2>ALL TABLES plus FUTURE TABLES</h2>
      <p>Future grants cover objects created after the grant; ALL TABLES covers what exists today. Omitting either half produces the classic partial-visibility ticket. USAGE on database, schema and warehouse makes the table grants reachable.</p>
      <h2>Where this fits in your pipeline</h2>
      <p>Layer masking and row policies on top with the <a href="/articles/snowflake-dynamic-data-masking-row-access-policies/">production guide</a>. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/snowpipe-cost-calculator',
    title: 'Snowpipe Cost Calculator 2026 - File Size, Per-File Overhead, COPY Comparison',
    description: 'Estimate Snowpipe cost from files per day and average file size at editable rates, get consolidation advice, and compare against scheduled COPY INTO.',
    content: `
      <h1>Free Snowpipe File-Sizing &amp; Cost Calculator</h1>
      <p>Files per day, average size and latency need in; a labelled Snowpipe cost estimate, file-consolidation advice, and the scheduled COPY INTO comparison out.</p>
      <h2>File shape is a pricing decision</h2>
      <p>Per-file overhead makes many small files cost more than the same bytes in well-sized files; roughly 100-250 MB compressed is the usual guidance range. Rates here are editable example assumptions — calibrate from PIPE_USAGE_HISTORY.</p>
      <h2>Where this fits in your pipeline</h2>
      <p>Generate the batch alternative with the <a href="/tools/snowflake-copy-into-generator/">COPY INTO Generator</a>. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/dbt-source-freshness-config-generator',
    title: "dbt Source Freshness Config Generator — Free Data Engineering Tool",
    description: "Generate the dbt sources.yml freshness block with warn_after and error_after derived from pipeline cadence and upstream lag instead of guessed round numbers, plus the dbt source freshness check command.",
    content: `
      <h1>dbt Source Freshness Config Generator</h1>
      <p>Generate the dbt sources.yml freshness block with warn_after and error_after derived from pipeline cadence and upstream lag instead of guessed round numbers, plus the dbt source freshness check command.</p>
      <p>Freshness SLAs, stale-source alerting, sources.yml setup</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/dbt-selection-syntax-builder',
    title: "dbt Selection Syntax Builder — Free Data Engineering Tool",
    description: "Build dbt build --select commands with graph operators (+model, model+, @model), tag/path/state selectors, union vs intersection, exclude and slim-CI --state/--defer, with a plain-English reading.",
    content: `
      <h1>dbt Selection Syntax Builder</h1>
      <p>Build dbt build --select commands with graph operators (+model, model+, @model), tag/path/state selectors, union vs intersection, exclude and slim-CI --state/--defer, with a plain-English reading.</p>
      <p>Slim CI, blast-radius rebuilds, selection syntax</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/airflow-backfill-planner',
    title: "Airflow Backfill Planner — Free Data Engineering Tool",
    description: "Enumerate backfill logical dates DST-correctly in the DAG timezone, estimate wall-clock from max_active_runs and pool limits, check a target window, and get the exact airflow dags backfill CLI.",
    content: `
      <h1>Airflow Backfill Planner</h1>
      <p>Enumerate backfill logical dates DST-correctly in the DAG timezone, estimate wall-clock from max_active_runs and pool limits, check a target window, and get the exact airflow dags backfill CLI.</p>
      <p>Backfill planning, catchup sizing, parallelism decisions</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/pipeline-sla-freshness-deadline-calculator',
    title: "Pipeline SLA / Freshness Deadline Calculator — Free Data Engineering Tool",
    description: "Turn start time, upstream lag, p95 duration and buffer into an SLA deadline with alert times, latest safe start, checker cron and dbt freshness handoff. DST and business-hours aware.",
    content: `
      <h1>Pipeline SLA / Freshness Deadline Calculator</h1>
      <p>Turn start time, upstream lag, p95 duration and buffer into an SLA deadline with alert times, latest safe start, checker cron and dbt freshness handoff. DST and business-hours aware.</p>
      <p>Freshness SLAs, deadline negotiation, alert timing</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/snowflake-cortex-ai-cost-calculator',
    title: "Snowflake Cortex AI Cost Calculator — Free Data Engineering Tool",
    description: "Estimate Cortex AI function cost from rows, tokens per row and editable credit rates, with per-1k-rows cost, sensitivity table and batch-vs-row-wise warehouse comparison. Verify rates before budgeting.",
    content: `
      <h1>Snowflake Cortex AI Cost Calculator</h1>
      <p>Estimate Cortex AI function cost from rows, tokens per row and editable credit rates, with per-1k-rows cost, sensitivity table and batch-vs-row-wise warehouse comparison. Verify rates before budgeting.</p>
      <p>Cortex budgeting, per-row AI cost checks, batching decisions</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/csv-json-data-profiler',
    title: "CSV/JSON Data Profiler — Free Data Engineering Tool",
    description: "Drop a CSV, JSON array or NDJSON file and profile it entirely in your browser: null %, distinct count, type guess with confidence, min/max, top values, and verdicts on PK candidates, constant columns and mixed types. Nothing uploaded; 50,000-row cap stated.",
    content: `
      <h1>CSV/JSON Data Profiler</h1>
      <p>Drop a CSV, JSON array or NDJSON file and profile it entirely in your browser: null %, distinct count, type guess with confidence, min/max, top values, and verdicts on PK candidates, constant columns and mixed types. Nothing uploaded; 50,000-row cap stated.</p>
      <p>Ingestion discovery, feed validation, grain checks before modelling</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/freshness-sla-threshold-calculator',
    title: "Freshness SLA Threshold Calculator — Free Data Engineering Tool",
    description: "Set warn/error freshness thresholds from cadence plus observed upstream lag percentiles instead of round numbers, with an alert-fatigue check (expected alerts per month) and dbt source-freshness + SodaCL config output.",
    content: `
      <h1>Freshness SLA Threshold Calculator</h1>
      <p>Set warn/error freshness thresholds from cadence plus observed upstream lag percentiles instead of round numbers, with an alert-fatigue check (expected alerts per month) and dbt source-freshness + SodaCL config output.</p>
      <p>Freshness SLAs, alert tuning, dbt source configuration</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/dedupe-key-analyser',
    title: "Dedupe Key Analyser — Free Data Engineering Tool",
    description: "Paste CSV, pick the grain columns, and see duplicate groups, excess rows and NULL-key rows in the sample — plus keep-latest SQL per dialect: QUALIFY ROW_NUMBER for Snowflake/BigQuery/DuckDB, ranked subquery for PostgreSQL/Redshift.",
    content: `
      <h1>Dedupe Key Analyser</h1>
      <p>Paste CSV, pick the grain columns, and see duplicate groups, excess rows and NULL-key rows in the sample — plus keep-latest SQL per dialect: QUALIFY ROW_NUMBER for Snowflake/BigQuery/DuckDB, ranked subquery for PostgreSQL/Redshift.</p>
      <p>Grain debugging, staging dedupe, duplicate root-cause measurement</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/scd-type-2-merge-generator',
    title: "SCD Type 2 MERGE Generator — Free Data Engineering Tool",
    description: "Generate the expire-then-insert SCD Type 2 pattern for warehouse SQL: natural keys, tracked columns, NULL-safe IS DISTINCT FROM change detection or hash-diff, is_current bookkeeping and an idempotent re-run guard. Snowflake, BigQuery, PostgreSQL, Databricks.",
    content: `
      <h1>SCD Type 2 MERGE Generator</h1>
      <p>Generate the expire-then-insert SCD Type 2 pattern for warehouse SQL: natural keys, tracked columns, NULL-safe IS DISTINCT FROM change detection or hash-diff, is_current bookkeeping and an idempotent re-run guard. Snowflake, BigQuery, PostgreSQL, Databricks.</p>
      <p>Dimension history outside dbt, warehouse-native pipelines, migrations</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/partitioning-clustering-ddl-generator',
    title: "Partitioning / Clustering DDL Generator — Free Data Engineering Tool",
    description: "Table plus access pattern in, platform DDL out: BigQuery PARTITION BY + CLUSTER BY, Snowflake CLUSTER BY, Databricks liquid clustering, PostgreSQL declarative partitioning — with over-partitioning, tiny-partition and high-cardinality cluster-key warnings.",
    content: `
      <h1>Partitioning / Clustering DDL Generator</h1>
      <p>Table plus access pattern in, platform DDL out: BigQuery PARTITION BY + CLUSTER BY, Snowflake CLUSTER BY, Databricks liquid clustering, PostgreSQL declarative partitioning — with over-partitioning, tiny-partition and high-cardinality cluster-key warnings.</p>
      <p>Fact-table layout, scan-cost reduction, warehouse physical design</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/data-dictionary-generator',
    title: "Data Dictionary Generator — Free Data Engineering Tool",
    description: "Paste CREATE TABLE DDL (Snowflake, PostgreSQL, BigQuery, Databricks) and get a data dictionary in three formats: Markdown with description slots, CSV for catalog import, and dbt schema.yml with not_null/unique tests derived from your constraints. COMMENTs become descriptions; gaps stay honest TODOs.",
    content: `
      <h1>Data Dictionary Generator</h1>
      <p>Paste CREATE TABLE DDL (Snowflake, PostgreSQL, BigQuery, Databricks) and get a data dictionary in three formats: Markdown with description slots, CSV for catalog import, and dbt schema.yml with not_null/unique tests derived from your constraints. COMMENTs become descriptions; gaps stay honest TODOs.</p>
      <p>Schema documentation, dbt onboarding, catalog population</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/avro-schema-compatibility-checker',
    title: "Avro Schema Compatibility Checker — Free Data Engineering Tool",
    description: "Paste old and new Avro schemas and get the Schema Registry compatibility verdict with every breaking field, missing default and enum symbol named. Aliases, unions, promotions and recursive records handled, entirely in your browser.",
    content: `
      <h1>Avro Schema Compatibility Checker</h1>
      <p>Paste old and new Avro schemas and get the Schema Registry compatibility verdict with every breaking field, missing default and enum symbol named. Aliases, unions, promotions and recursive records handled, entirely in your browser.</p>
      <p>Schema evolution reviews, pre-registration checks, debugging Schema Registry 409s</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/csv-delimiter-encoding-detector',
    title: "CSV Delimiter / Encoding Detector & Repair — Free Data Engineering Tool",
    description: "Paste or drop a messy CSV to detect its real delimiter and encoding — Excel semicolons, BOM, decimal commas, mojibake, ragged rows, duplicate headers — and download a repaired file. Nothing is uploaded.",
    content: `
      <h1>CSV Delimiter / Encoding Detector &amp; Repair</h1>
      <p>Paste or drop a messy CSV to detect its real delimiter and encoding — Excel semicolons, BOM, decimal commas, mojibake, ragged rows, duplicate headers — and download a repaired file. Nothing is uploaded.</p>
      <p>File ingestion debugging, Excel-export cleanup, loader file-format settings</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/kafka-topic-config-generator',
    title: "Kafka Topic Config Generator — Free Data Engineering Tool",
    description: "Turn throughput, retention and durability needs into a kafka-topics.sh command with retention.ms, segment.bytes and min.insync.replicas, matching producer acks, a storage estimate and durability-trap warnings.",
    content: `
      <h1>Kafka Topic Config Generator</h1>
      <p>Turn throughput, retention and durability needs into a kafka-topics.sh command with retention.ms, segment.bytes and min.insync.replicas, matching producer acks, a storage estimate and durability-trap warnings.</p>
      <p>New topic design, durability reviews, retention/storage sizing</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/pyspark-snippet-generator',
    title: "PySpark Snippet Generator — Free Data Engineering Tool",
    description: "Pick read, partitioned write, dedupe-latest, window rank, aggregate, broadcast join or Delta MERGE and get runnable PySpark with your table, keys and path — plus the Spark SQL equivalent alongside.",
    content: `
      <h1>PySpark Snippet Generator</h1>
      <p>Pick read, partitioned write, dedupe-latest, window rank, aggregate, broadcast join or Delta MERGE and get runnable PySpark with your table, keys and path — plus the Spark SQL equivalent alongside.</p>
      <p>Spark job bootstrapping, dedupe/upsert patterns, learning DataFrame vs SQL</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/data-masking-sql-generator',
    title: "Data Masking SQL Generator — Free Data Engineering Tool",
    description: "List sensitive columns with a strategy each (hash, partial, redact, date-truncate, bucket) and get masking SQL for Snowflake, BigQuery, Postgres, DuckDB or Redshift — plus Snowflake CREATE MASKING POLICY DDL with role-conditional unmasking.",
    content: `
      <h1>Data Masking SQL Generator</h1>
      <p>List sensitive columns with a strategy each (hash, partial, redact, date-truncate, bucket) and get masking SQL for Snowflake, BigQuery, Postgres, DuckDB or Redshift — plus Snowflake CREATE MASKING POLICY DDL with role-conditional unmasking.</p>
      <p>PII governance, masking-policy rollout, shareable extracts</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/sql-to-pandas-polars-pyspark-converter',
    title: "SQL to pandas / Polars / PySpark Converter — Free Data Engineering Tool",
    description: "Pick a common SQL pattern (filter, group-by, join, dedupe-latest, CASE WHEN, LAG, pivot, union + top-N) and get equivalent pandas, Polars and PySpark code side by side, with NULL, duplicate-key and tiebreaker traps called out. Pattern translation, honestly not a SQL parser.",
    content: `
      <h1>SQL to pandas / Polars / PySpark Converter</h1>
      <p>Pick a common SQL pattern (filter, group-by, join, dedupe-latest, CASE WHEN, LAG, pivot, union + top-N) and get equivalent pandas, Polars and PySpark code side by side, with NULL, duplicate-key and tiebreaker traps called out. Pattern translation, honestly not a SQL parser.</p>
      <p>Moving warehouse logic into Python, pandas-to-Polars/PySpark migration, interview prep on DataFrame idioms</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/api-response-profiler',
    title: "API Response Profiler — Free Data Engineering Tool",
    description: "Paste a JSON API response (headers optional) to detect cursor/page/offset/next-URL/Link-header pagination, inventory every field path with types and null rates, and get a warehouse flatten plan. Client-side only, sensitive examples redacted.",
    content: `
      <h1>API Response Profiler</h1>
      <p>Paste a JSON API response (headers optional) to detect cursor/page/offset/next-URL/Link-header pagination, inventory every field path with types and null rates, and get a warehouse flatten plan. Client-side only, sensitive examples redacted.</p>
      <p>Scoping a new API ingestion, debugging pagination loops, designing the raw-to-flattened landing shape</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/date-format-code-converter',
    title: "Date Format Code Converter — Free Data Engineering Tool",
    description: "Convert date/time format codes between Python strftime, Snowflake, BigQuery and Postgres token by token, with a live rendered example, the full mapping table, and warnings for the MM/MI trap, fractional seconds and missing equivalents.",
    content: `
      <h1>Date Format Code Converter</h1>
      <p>Convert date/time format codes between Python strftime, Snowflake, BigQuery and Postgres token by token, with a live rendered example, the full mapping table, and warnings for the MM/MI trap, fractional seconds and missing equivalents.</p>
      <p>COPY INTO file formats, Python-to-warehouse partition paths, fixing silent timestamp parse bugs</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/sql-pivot-generator',
    title: 'SQL Pivot / Unpivot Generator — Free Data Engineering Tool',
    description: 'Generate PIVOT and UNPIVOT SQL for Snowflake, BigQuery and Postgres from row keys, pivot column and values, plus the portable CASE-aggregation fallback and dbt_utils variant.',
    content: `
      <h1>SQL Pivot / Unpivot Generator</h1>
      <p>Generate PIVOT and UNPIVOT SQL for Snowflake, BigQuery and Postgres from row keys, pivot column and values, plus the portable CASE-aggregation fallback and dbt_utils variant.</p>
      <p>Quarterly/status reshaping, wide report tables, melting monthly columns</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/sql-query-explainer',
    title: 'SQL Query Explainer — Free Data Engineering Tool',
    description: 'Paste SQL for a plain-English clause breakdown with tables, CTEs, joins and subqueries inventoried and trap shapes flagged. A reading aid, explicitly not an execution plan.',
    content: `
      <h1>SQL Query Explainer</h1>
      <p>Paste SQL for a plain-English clause breakdown with tables, CTEs, joins and subqueries inventoried and trap shapes flagged. A reading aid, explicitly not an execution plan.</p>
      <p>Understanding inherited queries, code review, learning SQL structure</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/sql-case-when-generator',
    title: 'CASE WHEN Generator — Free Data Engineering Tool',
    description: 'Turn condition → label rules into searched or simple CASE SQL with ELSE handling, heuristic numeric-band overlap/gap checks and evaluated test rows.',
    content: `
      <h1>CASE WHEN Generator</h1>
      <p>Turn condition → label rules into searched or simple CASE SQL with ELSE handling, heuristic numeric-band overlap/gap checks and evaluated test rows.</p>
      <p>Age bands, SLA tiers, status mappings, segmentation</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/recursive-cte-generator',
    title: 'Recursive CTE Generator — Free Data Engineering Tool',
    description: 'Generate recursive CTE SQL for org charts, BOMs and category trees with depth, path and cycle guard for Snowflake, Postgres, BigQuery and DuckDB, plus CONNECT BY comparison and orphan/cycle checks.',
    content: `
      <h1>Recursive CTE Generator</h1>
      <p>Generate recursive CTE SQL for org charts, BOMs and category trees with depth, path and cycle guard for Snowflake, Postgres, BigQuery and DuckDB, plus CONNECT BY comparison and orphan/cycle checks.</p>
      <p>Org charts, category trees, bill of materials</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/snowflake-clustering-key-advisor',
    title: 'Snowflake Clustering Key Advisor — Free Data Engineering Tool',
    description: 'Heuristic clustering-key advice from table size, column cardinality and filter share: candidate key order, when not to cluster, and reclustering cost warnings.',
    content: `
      <h1>Snowflake Clustering Key Advisor</h1>
      <p>Heuristic clustering-key advice from table size, column cardinality and filter share: candidate key order, when not to cluster, and reclustering cost warnings.</p>
      <p>Pruning decisions on large Snowflake tables, key column choice</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/snowflake-time-travel-cost-calculator',
    title: 'Time Travel & Fail-safe Cost Calculator — Free Data Engineering Tool',
    description: 'Estimate Time Travel, Fail-safe and clone-divergence storage cost from table size, daily churn and retention days, with editable storage rates and a retention sweep.',
    content: `
      <h1>Time Travel & Fail-safe Cost Calculator</h1>
      <p>Estimate Time Travel, Fail-safe and clone-divergence storage cost from table size, daily churn and retention days, with editable storage rates and a retention sweep.</p>
      <p>Retention policy decisions, storage budgeting, clone hygiene</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/snowflake-auto-suspend-calculator',
    title: 'Warehouse Auto-Suspend Savings Calculator — Free Data Engineering Tool',
    description: 'Compare AUTO_SUSPEND settings against the 60-second resume minimum: billed idle time, monthly credits and savings vs never suspending, with editable credit price.',
    content: `
      <h1>Warehouse Auto-Suspend Savings Calculator</h1>
      <p>Compare AUTO_SUSPEND settings against the 60-second resume minimum: billed idle time, monthly credits and savings vs never suspending, with editable credit price.</p>
      <p>BI/ETL warehouse idle-cost tuning</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/star-schema-generator',
    title: 'Star Schema Generator — Free Data Engineering Tool',
    description: 'Declare the grain, measures and dimensions and generate fact/dimension DDL with surrogate keys, unknown-member rows, dbt schema YAML with grain/relationship tests and an example query.',
    content: `
      <h1>Star Schema Generator</h1>
      <p>Declare the grain, measures and dimensions and generate fact/dimension DDL with surrogate keys, unknown-member rows, dbt schema YAML with grain/relationship tests and an example query.</p>
      <p>Dimensional modelling, new marts, dbt model scaffolding</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/surrogate-hash-key-generator',
    title: 'Surrogate / Hash Key Generator — Free Data Engineering Tool',
    description: 'Generate NULL-safe MD5/SHA-256 surrogate key expressions for Snowflake, BigQuery, Postgres, DuckDB and Spark, with separator/length-prefix options and the dbt_utils variant.',
    content: `
      <h1>Surrogate / Hash Key Generator</h1>
      <p>Generate NULL-safe MD5/SHA-256 surrogate key expressions for Snowflake, BigQuery, Postgres, DuckDB and Spark, with separator/length-prefix options and the dbt_utils variant.</p>
      <p>Deterministic dimension/fact keys, dedupe keys</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/dbt-project-linter',
    title: 'dbt Project Linter (schema.yml) — Free Data Engineering Tool',
    description: 'Paste a dbt schema.yml and lint it for missing grain tests, undocumented models and columns, sources without freshness, broken relationships tests, layer-prefix naming and tests/data_tests mixing. 100% in-browser.',
    content: `
      <h1>dbt Project Linter (schema.yml)</h1>
      <p>Paste a dbt schema.yml and lint it for missing grain tests, undocumented models and columns, sources without freshness, broken relationships tests, layer-prefix naming and tests/data_tests mixing. 100% in-browser.</p>
      <p>PR review of schema.yml, project health audits, onboarding to an inherited dbt project</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/dbt-manifest-lineage-viewer',
    title: 'dbt Manifest Lineage Viewer — Free Data Engineering Tool',
    description: 'Paste target/manifest.json (no upload, 5 MB cap) to list the full dbt graph, find orphans and cycles, and get upstream/downstream impact for any model, source, test or exposure, with Mermaid export.',
    content: `
      <h1>dbt Manifest Lineage Viewer</h1>
      <p>Paste target/manifest.json (no upload, 5 MB cap) to list the full dbt graph, find orphans and cycles, and get upstream/downstream impact for any model, source, test or exposure, with Mermaid export.</p>
      <p>Blast-radius checks before changing a model, lineage without dbt Cloud or a docs server</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/dbt-exposures-semantic-yaml-generator',
    title: 'dbt Exposures & Semantic Model YAML Generator — Free Data Engineering Tool',
    description: 'Generate exposures.yml with owner, maturity and depends_on wiring, plus a MetricFlow semantic model skeleton — entities, dimensions, measures and simple metrics — from one form.',
    content: `
      <h1>dbt Exposures & Semantic Model YAML Generator</h1>
      <p>Generate exposures.yml with owner, maturity and depends_on wiring, plus a MetricFlow semantic model skeleton — entities, dimensions, measures and simple metrics — from one form.</p>
      <p>Declaring dashboard dependencies, starting a semantic layer, owner/maturity hygiene</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/dbt-jinja-macro-playground',
    title: 'dbt Jinja Macro Playground — Free Data Engineering Tool',
    description: 'Render dbt Jinja macros and model templates in the browser with a documented-subset engine: if/for/set/macro, named filters, and ref/source/config/var/env_var/is_incremental stubs. Unsupported constructs refused by name.',
    content: `
      <h1>dbt Jinja Macro Playground</h1>
      <p>Render dbt Jinja macros and model templates in the browser with a documented-subset engine: if/for/set/macro, named filters, and ref/source/config/var/env_var/is_incremental stubs. Unsupported constructs refused by name.</p>
      <p>Checking macro comma placement and incremental branches without a dbt project</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/airflow-retry-timeout-calculator',
    title: 'Airflow Retry & Timeout Calculator — Free Data Engineering Tool',
    description: 'Enter retries, retry_delay, exponential backoff, task duration, execution_timeout and SLA to get the attempt-by-attempt timeline, worst-case runtime, success probability and a default_args snippet.',
    content: `
      <h1>Airflow Retry & Timeout Calculator</h1>
      <p>Enter retries, retry_delay, exponential backoff, task duration, execution_timeout and SLA to get the attempt-by-attempt timeline, worst-case runtime, success probability and a default_args snippet.</p>
      <p>Retry config reviews, SLA feasibility, timeout sizing</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/airflow-connection-uri-builder',
    title: 'Airflow Connection URI Builder — Free Data Engineering Tool',
    description: 'Build Airflow connection URIs and AIRFLOW_CONN_ env vars for Postgres, MySQL, Snowflake, AWS, HTTP, Redis, Mongo and SSH. Password percent-encoded and masked by default; Extra JSON encoded into the query string.',
    content: `
      <h1>Airflow Connection URI Builder</h1>
      <p>Build Airflow connection URIs and AIRFLOW_CONN_ env vars for Postgres, MySQL, Snowflake, AWS, HTTP, Redis, Mongo and SSH. Password percent-encoded and masked by default; Extra JSON encoded into the query string.</p>
      <p>Connection setup, env-var deployment, debugging URI format without sharing passwords</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/dag-dependency-visualiser',
    title: 'DAG Dependency Visualiser — Free Data Engineering Tool',
    description: 'Paste Airflow DAG Python to list tasks, dependencies, parallel layers, orphans and cycles with Mermaid export. Static text parse only — code is never executed, imported or uploaded.',
    content: `
      <h1>DAG Dependency Visualiser</h1>
      <p>Paste Airflow DAG Python to list tasks, dependencies, parallel layers, orphans and cycles with Mermaid export. Static text parse only — code is never executed, imported or uploaded.</p>
      <p>DAG code review, inheriting undocumented DAGs, PR graph diagrams</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/kubernetes-pod-operator-calculator',
    title: 'KubernetesPodOperator Resource Calculator — Free Data Engineering Tool',
    description: 'Size KubernetesPodOperator CPU/memory requests and limits, total them across concurrent pods, check pods-per-node fit, and generate the operator snippet with a namespace/RBAC checklist.',
    content: `
      <h1>KubernetesPodOperator Resource Calculator</h1>
      <p>Size KubernetesPodOperator CPU/memory requests and limits, total them across concurrent pods, check pods-per-node fit, and generate the operator snippet with a namespace/RBAC checklist.</p>
      <p>Pod sizing for dbt/Spark tasks, node capacity checks, RBAC setup</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/naming-convention-linter',
    title: 'Naming Convention Linter & Converter — Free Data Engineering Tool',
    description: 'Lint table, column and dbt model names for snake_case, stg_/int_/fct_/dim_ layer prefixes, reserved words per dialect (Snowflake/Postgres/BigQuery), length limits and boolean/timestamp suffixes, with a corrected list.',
    content: `
      <h1>Naming Convention Linter & Converter</h1>
      <p>Lint table, column and dbt model names for snake_case, stg_/int_/fct_/dim_ layer prefixes, reserved words per dialect (Snowflake/Postgres/BigQuery), length limits and boolean/timestamp suffixes, with a corrected list.</p>
      <p>Naming standards enforcement, schema reviews, pre-migration name audits</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/cloud-egress-cost-calculator',
    title: 'Cloud Egress & Cross-Region Transfer Calculator — Free Data Engineering Tool',
    description: 'Price egress and cross-region transfer with editable rates, then compare paying per read against replicating data near its consumers, with the break-even volume.',
    content: `
      <h1>Cloud Egress & Cross-Region Transfer Calculator</h1>
      <p>Price egress and cross-region transfer with editable rates, then compare paying per read against replicating data near its consumers, with the break-even volume.</p>
      <p>Cross-region architecture reviews, partner-feed pricing, replication decisions</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/azure-fabric-capacity-calculator',
    title: 'Azure Fabric / Synapse Capacity Calculator — Free Data Engineering Tool',
    description: 'Estimate Fabric or Synapse capacity cost from capacity units, active hours and an editable rate, with pause/resume savings and reserved-discount effect.',
    content: `
      <h1>Azure Fabric / Synapse Capacity Calculator</h1>
      <p>Estimate Fabric or Synapse capacity cost from capacity units, active hours and an editable rate, with pause/resume savings and reserved-discount effect.</p>
      <p>Fabric sizing, pause-schedule decisions, reserved-capacity business cases</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/ingestion-tool-cost-estimator',
    title: 'Ingestion Tool Cost Estimator — Managed vs DIY — Free Data Engineering Tool',
    description: 'Compare managed ingestion pricing (monthly active rows plus connectors) against self-hosted/DIY pipeline cost including engineer hours, with break-even volume. Editable rates.',
    content: `
      <h1>Ingestion Tool Cost Estimator — Managed vs DIY</h1>
      <p>Compare managed ingestion pricing (monthly active rows plus connectors) against self-hosted/DIY pipeline cost including engineer hours, with break-even volume. Editable rates.</p>
      <p>Build-vs-buy ingestion decisions, connector budget reviews</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/storage-lifecycle-savings-calculator',
    title: 'Storage Lifecycle & Tiering Savings Calculator — Free Data Engineering Tool',
    description: 'Model hot/warm/cold/archive tiering savings from your age distribution with editable rates and retrieval fees, plus an S3-style lifecycle policy skeleton.',
    content: `
      <h1>Storage Lifecycle & Tiering Savings Calculator</h1>
      <p>Model hot/warm/cold/archive tiering savings from your age distribution with editable rates and retrieval fees, plus an S3-style lifecycle policy skeleton.</p>
      <p>Lake storage cost reviews, lifecycle policy design</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/bi-dashboard-query-cost-calculator',
    title: 'BI Dashboard Query-Cost Calculator — Free Data Engineering Tool',
    description: 'Price dashboard query workloads with result-cache and BI-cache hit rates modelled separately, cache ROI, scan size and cost per dashboard. Editable rates.',
    content: `
      <h1>BI Dashboard Query-Cost Calculator</h1>
      <p>Price dashboard query workloads with result-cache and BI-cache hit rates modelled separately, cache ROI, scan size and cost per dashboard. Editable rates.</p>
      <p>BI cost reviews, cache/extract decisions, dashboard chargeback</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/great-expectations-suite-generator',
    title: 'Great Expectations Suite Generator — Free Data Engineering Tool',
    description: 'Generate a Great Expectations expectation suite JSON from columns and rules, with a checkpoint skeleton and the SodaCL equivalent side by side.',
    content: `
      <h1>Great Expectations Suite Generator</h1>
      <p>Generate a Great Expectations expectation suite JSON from columns and rules, with a checkpoint skeleton and the SodaCL equivalent side by side.</p>
      <p>Bootstrapping data-quality suites, GX vs Soda evaluations</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/referential-integrity-checker',
    title: 'Referential Integrity Checker — Orphan Keys Both Ways — Free Data Engineering Tool',
    description: 'Paste parent and child CSVs, pick key columns, and get orphan keys in both directions plus anti-join SQL and the dbt relationships equivalent. 100% client-side.',
    content: `
      <h1>Referential Integrity Checker — Orphan Keys Both Ways</h1>
      <p>Paste parent and child CSVs, pick key columns, and get orphan keys in both directions plus anti-join SQL and the dbt relationships equivalent. 100% client-side.</p>
      <p>Pre-load integrity checks, join-mismatch triage, dimension completeness</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/data-contract-generator',
    title: 'Data Contract Generator — YAML + Enforcement Stubs — Free Data Engineering Tool',
    description: 'Generate an ODCS-style data contract YAML from schema, owner, SLA and quality rules, plus dbt contract and Soda enforcement stubs.',
    content: `
      <h1>Data Contract Generator — YAML + Enforcement Stubs</h1>
      <p>Generate an ODCS-style data contract YAML from schema, owner, SLA and quality rules, plus dbt contract and Soda enforcement stubs.</p>
      <p>Producer-consumer agreements, breaking-change prevention</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/anomaly-threshold-calculator',
    title: 'Anomaly Threshold Calculator — Z-Score, IQR & MAD Bands — Free Data Engineering Tool',
    description: 'Paste a metric series and get mean/std, median/IQR and robust MAD alert bands with outlier detection and a false-positive note.',
    content: `
      <h1>Anomaly Threshold Calculator — Z-Score, IQR & MAD Bands</h1>
      <p>Paste a metric series and get mean/std, median/IQR and robust MAD alert bands with outlier detection and a false-positive note.</p>
      <p>Volume/freshness alert tuning, data observability thresholds</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/json-schema-inference-validator',
    title: 'JSON Schema Inference & Validator — Free Data Engineering Tool',
    description: 'Paste JSON samples (object, array or NDJSON) to infer a JSON Schema with required/optional fields from frequency, format detection and optional enums, then validate payloads against the inferred or your edited schema. 100% client-side.',
    content: `
      <h1>JSON Schema Inference & Validator</h1>
      <p>Paste JSON samples (object, array or NDJSON) to infer a JSON Schema with required/optional fields from frequency, format detection and optional enums, then validate payloads against the inferred or your edited schema. 100% client-side.</p>
      <p>API/event contract drafting, ingestion validation, schema review</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/yaml-validator-converter',
    title: 'YAML Validator & Config Converter — Free Data Engineering Tool',
    description: 'Validate dbt/Airflow/Kubernetes YAML with line-numbered errors for tabs, duplicate keys and unquoted Jinja; resolve anchors/merge keys and convert to JSON, TOML or normalised YAML. Tolerant subset parser, no uploads.',
    content: `
      <h1>YAML Validator & Config Converter</h1>
      <p>Validate dbt/Airflow/Kubernetes YAML with line-numbered errors for tabs, duplicate keys and unquoted Jinja; resolve anchors/merge keys and convert to JSON, TOML or normalised YAML. Tolerant subset parser, no uploads.</p>
      <p>dbt/Airflow/K8s config debugging, anchor resolution, format conversion</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/iceberg-delta-metadata-inspector',
    title: 'Iceberg / Delta Metadata Inspector — Free Data Engineering Tool',
    description: 'Paste Iceberg table metadata JSON or Delta _delta_log lines to read current schema, schema evolution by field id, partition spec, snapshots/commits and small-file warnings. Paste-only, client-side.',
    content: `
      <h1>Iceberg / Delta Metadata Inspector</h1>
      <p>Paste Iceberg table metadata JSON or Delta _delta_log lines to read current schema, schema evolution by field id, partition spec, snapshots/commits and small-file warnings. Paste-only, client-side.</p>
      <p>Lake table debugging, snapshot retention checks, schema-change review</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/ndjson-converter',
    title: 'NDJSON ↔ JSON / CSV Converter — Free Data Engineering Tool',
    description: 'Convert NDJSON to CSV or JSON array and back (plus CSV to NDJSON) with nested flattening, column type/null stats and a bad-line quarantine report with line numbers. 100% client-side.',
    content: `
      <h1>NDJSON ↔ JSON / CSV Converter</h1>
      <p>Convert NDJSON to CSV or JSON array and back (plus CSV to NDJSON) with nested flattening, column type/null stats and a bad-line quarantine report with line numbers. 100% client-side.</p>
      <p>Ingestion debugging, log/Kafka dump conversion, dead-letter triage</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/spark-skew-shuffle-estimator',
    title: 'Spark Skew & Shuffle Estimator — Free Data Engineering Tool',
    description: 'Enter shuffle size, key cardinality and hottest-key share for a skew verdict, recommended shuffle partitions, salting factor and AQE-first PySpark code. Heuristic, labelled.',
    content: `
      <h1>Spark Skew & Shuffle Estimator</h1>
      <p>Enter shuffle size, key cardinality and hottest-key share for a skew verdict, recommended shuffle partitions, salting factor and AQE-first PySpark code. Heuristic, labelled.</p>
      <p>Skewed join triage, shuffle partition sizing, AQE vs salting decisions</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/debezium-cdc-config-generator',
    title: 'Debezium CDC Config Generator — Free Data Engineering Tool',
    description: 'Generate Debezium connector JSON for Postgres, MySQL, SQL Server or MongoDB with snapshot mode, converters, unwrap SMT and the per-database prerequisite checklist. Secrets stay placeholders.',
    content: `
      <h1>Debezium CDC Config Generator</h1>
      <p>Generate Debezium connector JSON for Postgres, MySQL, SQL Server or MongoDB with snapshot mode, converters, unwrap SMT and the per-database prerequisite checklist. Secrets stay placeholders.</p>
      <p>CDC pipeline setup, snapshot planning, envelope/delete decisions</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/kafka-connect-config-generator',
    title: 'Kafka Connect Config Generator — Free Data Engineering Tool',
    description: 'Generate Kafka Connect JSON for JDBC source/sink, S3 sink and Elasticsearch sink with converters, SMT chains, upsert keys and dead-letter queue wiring. Client-side.',
    content: `
      <h1>Kafka Connect Config Generator</h1>
      <p>Generate Kafka Connect JSON for JDBC source/sink, S3 sink and Elasticsearch sink with converters, SMT chains, upsert keys and dead-letter queue wiring. Client-side.</p>
      <p>Connector setup, upsert/delete semantics, SMT chain design</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/streaming-window-watermark-calculator',
    title: 'Streaming Window & Watermark Calculator — Free Data Engineering Tool',
    description: 'Assign events to tumbling, sliding or session windows; see watermark, firing time, allowed-lateness cutoff and state retention with Flink, Spark and Kafka Streams code.',
    content: `
      <h1>Streaming Window & Watermark Calculator</h1>
      <p>Assign events to tumbling, sliding or session windows; see watermark, firing time, allowed-lateness cutoff and state retention with Flink, Spark and Kafka Streams code.</p>
      <p>Streaming design reviews, lateness tuning, window-type decisions</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/retention-purge-sql-generator',
    title: 'Retention & Purge SQL Generator — Free Data Engineering Tool',
    description: 'Generate retention purge SQL for Snowflake, BigQuery, Postgres, Delta/Databricks and DuckDB: dry-run count, optional archive, batched delete, verify, legal-hold exclusion.',
    content: `
      <h1>Retention & Purge SQL Generator</h1>
      <p>Generate retention purge SQL for Snowflake, BigQuery, Postgres, Delta/Databricks and DuckDB: dry-run count, optional archive, batched delete, verify, legal-hold exclusion.</p>
      <p>Retention policy implementation, erasure planning, storage reclamation</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/openlineage-event-generator',
    title: 'OpenLineage Event Generator & Validator — Free Data Engineering Tool',
    description: 'Build a spec-valid OpenLineage RunEvent from a form (nominalTime, parent, errorMessage and schema facets included), validate a pasted event check by check, and get the Python snippet to POST it to Marquez or DataHub.',
    content: `
      <h1>OpenLineage Event Generator & Validator</h1>
      <p>Build a spec-valid OpenLineage RunEvent from a form (nominalTime, parent, errorMessage and schema facets included), validate a pasted event check by check, and get the Python snippet to POST it to Marquez or DataHub.</p>
      <p>Emitting lineage from custom jobs, debugging empty lineage graphs, validating producer output</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/access-matrix-auditor',
    title: 'Access Matrix / Least-Privilege Auditor — Free Data Engineering Tool',
    description: 'Paste a grants CSV or Snowflake SHOW GRANTS output and get over-privileged roles, ALL PRIVILEGES, GRANT OPTION and PUBLIC flags, ownership sprawl, unused grants (with usage data) and a commented REVOKE draft.',
    content: `
      <h1>Access Matrix / Least-Privilege Auditor</h1>
      <p>Paste a grants CSV or Snowflake SHOW GRANTS output and get over-privileged roles, ALL PRIVILEGES, GRANT OPTION and PUBLIC flags, ownership sprawl, unused grants (with usage data) and a commented REVOKE draft.</p>
      <p>Quarterly access reviews, Snowflake grant audits, least-privilege cleanups</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/curl-to-python-converter',
    title: 'curl to Python requests Converter — Free Data Engineering Tool',
    description: 'Convert a curl command to Python requests code with Authorization headers, cookies, passwords and API keys automatically replaced by environment-variable lookups. Reverse mode for literal requests calls included.',
    content: `
      <h1>curl to Python requests Converter</h1>
      <p>Convert a curl command to Python requests code with Authorization headers, cookies, passwords and API keys automatically replaced by environment-variable lookups. Reverse mode for literal requests calls included.</p>
      <p>Turning vendor-doc curl examples into committable Python ingestion code</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/pandas-to-sql-ddl-generator',
    title: 'pandas DataFrame to SQL DDL Generator — Free Data Engineering Tool',
    description: 'Paste df.info(), df.dtypes or a CSV head and get CREATE TABLE DDL for Snowflake, Postgres, BigQuery, DuckDB or MySQL, with dtype-loss warnings and an append-mode to_sql snippet.',
    content: `
      <h1>pandas DataFrame to SQL DDL Generator</h1>
      <p>Paste df.info(), df.dtypes or a CSV head and get CREATE TABLE DDL for Snowflake, Postgres, BigQuery, DuckDB or MySQL, with dtype-loss warnings and an append-mode to_sql snippet.</p>
      <p>Landing pandas output in a warehouse with reviewed types instead of to_sql guesses</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/snowpark-dbt-python-model-generator',
    title: 'Snowpark / dbt Python Model Generator — Free Data Engineering Tool',
    description: 'Pick an operation (filter, join, aggregate, dedupe, window rank) and get runnable Snowpark DataFrame code or a dbt Python model skeleton for Snowflake, incremental wiring included.',
    content: `
      <h1>Snowpark / dbt Python Model Generator</h1>
      <p>Pick an operation (filter, join, aggregate, dedupe, window rank) and get runnable Snowpark DataFrame code or a dbt Python model skeleton for Snowflake, incremental wiring included.</p>
      <p>Warehouse-native Python transforms in dbt or standalone Snowpark jobs</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/grok-log-pattern-builder',
    title: 'Grok / Log Pattern Builder — Free Data Engineering Tool',
    description: 'Paste a log line, pick a template or auto-detect fields, and get the Grok pattern, named-group regex and Snowflake REGEXP_EXTRACT SQL — tested against your sample line.',
    content: `
      <h1>Grok / Log Pattern Builder</h1>
      <p>Paste a log line, pick a template or auto-detect fields, and get the Grok pattern, named-group regex and Snowflake REGEXP_EXTRACT SQL — tested against your sample line.</p>
      <p>Parsing access/app/syslog lines at the collector or in the warehouse</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/cidr-network-policy-generator',
    title: 'CIDR / Network Policy Allowlist Generator — Free Data Engineering Tool',
    description: 'Merge IP ranges into the fewest exact CIDRs and generate Snowflake CREATE NETWORK POLICY DDL plus AWS security-group rules, with broad-range and private-IP warnings.',
    content: `
      <h1>CIDR / Network Policy Allowlist Generator</h1>
      <p>Merge IP ranges into the fewest exact CIDRs and generate Snowflake CREATE NETWORK POLICY DDL plus AWS security-group rules, with broad-range and private-IP warnings.</p>
      <p>Snowflake network policies and matching AWS allowlists from one range list</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/file-checksum-verifier',
    title: 'File Checksum Verifier — Free Data Engineering Tool',
    description: 'Verify file checksums in your browser with WebCrypto: single-file SHA-256/384/512/SHA-1 checks, sha256sum manifest verification with missing/extra detection, and manifest generation. Nothing is uploaded.',
    content: `
      <h1>File Checksum Verifier</h1>
      <p>Verify file checksums in your browser with WebCrypto: single-file SHA-256/384/512/SHA-1 checks, sha256sum manifest verification with missing/extra detection, and manifest generation. Nothing is uploaded.</p>
      <p>Verifying data drops before load and issuing manifests with deliveries</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
  {
    path: '/tools/uuid-ulid-generator',
    title: 'UUID / ULID Generator — Free Data Engineering Tool',
    description: 'Generate UUID v4, time-ordered UUID v7 or ULIDs with crypto-grade randomness, inspect any ID\'s version and embedded timestamp, and see per-warehouse SQL equivalents.',
    content: `
      <h1>UUID / ULID Generator</h1>
      <p>Generate UUID v4, time-ordered UUID v7 or ULIDs with crypto-grade randomness, inspect any ID's version and embedded timestamp, and see per-warehouse SQL equivalents.</p>
      <p>Sortable warehouse keys that keep index and clustering locality</p>
      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>
    `
  },
];

// Mock exams, roadmaps, interview bank, estimator v2 (scripts/lib/communityPages.js).
ESSENTIAL_PAGES.push(...buildCommunityPages());

// Every catalog tool gets a static essential page. Hand-written entries
// above cover 119/120; synthesize any missing one from the catalog so a
// new tool can never ship as an SPA-shell-only dead end (audit D1).
{
  const essentialPaths = new Set(ESSENTIAL_PAGES.map((p) => p.path));
  for (const tool of CATALOG_TOOLS) {
    if (tool.external || essentialPaths.has('/tools/' + tool.slug)) continue;
    ESSENTIAL_PAGES.push({
      path: '/tools/' + tool.slug,
      title: tool.title,
      description: tool.description,
      content:
        '\n      <h1>' + escToolText(tool.title) + '</h1>\n' +
        '      <p>' + escToolText(tool.description) + '</p>\n' +
        '      <p><strong>Best for:</strong> ' + escToolText(tool.primaryFor) + '.</p>\n' +
        '      <p>Free, client-side: your input never leaves the browser. See all <a href="/tools/">free data engineering tools</a>.</p>\n    ',
    });
  }
}

// ============================================================================
// CACHE MANAGEMENT
// ============================================================================

function loadCache() {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      if (cache.adsenseGateVersion !== ADSENSE_GATE_VERSION) {
        console.log(`AdSense gate v${ADSENSE_GATE_VERSION} changed — rebuilding static HTML so robots meta is not stale`);
        return { pages: {}, lastBuild: null, stats: {}, adsenseGateVersion: ADSENSE_GATE_VERSION };
      }
      console.log(`ðŸ“¦ Loaded cache with ${Object.keys(cache.pages || {}).length} pages`);
      return cache;
    }
  } catch (e) {
    console.warn('⚠️  Could not load cache:', e.message);
  }
  return { pages: {}, lastBuild: null, stats: {}, adsenseGateVersion: ADSENSE_GATE_VERSION };
}

function saveCache(cache) {
  try {
    cache.adsenseGateVersion = ADSENSE_GATE_VERSION;
    cache.lastBuild = new Date().toISOString();
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
    console.log('ðŸ’¾ Cache saved successfully');
  } catch (e) {
    console.error('âŒ Failed to save cache:', e.message);
  }
}

function hashContent(content) {
  return crypto.createHash('sha256').update(JSON.stringify(content)).digest('hex');
}

// ============================================================================
// WORDPRESS API CACHE — survives API outages
// ============================================================================

function loadWPCache(cacheFile, label) {
  try {
    if (fs.existsSync(cacheFile)) {
      const cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
      console.log(`📦 Loaded ${label} cache: ${cache.posts?.length || cache.categories?.length || cache.tags?.length || 0} items (fetched ${new Date(cache.fetchedAt).toLocaleString()})`);
      return cache;
    }
  } catch (e) {
    console.warn(`⚠️  Could not load ${label} cache:`, e.message);
  }
  return null;
}

function saveWPCache(cacheFile, label, data) {
  try {
    const cache = {
      ...data,
      fetchedAt: new Date().toISOString(),
    };
    fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 2));
    console.log(`💾 Saved ${label} cache`);
  } catch (e) {
    console.error(`❌ Failed to save ${label} cache:`, e.message);
  }
}

// ============================================================================
// BUNDLE DETECTION
// ============================================================================

function findBundleFiles(distDir) {
  const indexHtmlPath = path.join(distDir, 'index.html');

  if (!fs.existsSync(indexHtmlPath)) {
    console.warn('⚠️  dist/index.html not found');
    return { jsFile: null, cssFile: null };
  }

  const indexContent = fs.readFileSync(indexHtmlPath, 'utf8');

  // Match CSS file - straightforward
  const cssMatch = indexContent.match(/href="(\/assets\/[^"]+\.css)"/);
  const cssFile = cssMatch ? cssMatch[1] : null;

  // Match JS file - can be in /assets/ or /assets/js/
  const jsMatch = indexContent.match(/src="(\/assets\/[^"]+\.js)"/);
  let jsFile = jsMatch ? jsMatch[1] : null;

  // 🔥 CRITICAL: Find the ACTUAL JS file location
  if (jsFile) {
    const directPath = path.join(distDir, jsFile);

    if (!fs.existsSync(directPath)) {
      console.warn(`⚠️  JS file not found at expected path: ${jsFile}`);

      // Search strategy 1: Look in /assets/js/ subdirectory
      const jsSubdirPath = path.join(distDir, 'assets', 'js');
      if (fs.existsSync(jsSubdirPath)) {
        const jsFiles = fs.readdirSync(jsSubdirPath);
        const indexJsFile = jsFiles.find(f => f.startsWith('index-') && f.endsWith('.js'));

        if (indexJsFile) {
          jsFile = `/assets/js/${indexJsFile}`;
          console.log(`✅ Found JS in subdirectory: ${jsFile}`);
          return { jsFile, cssFile };
        }
      }

      // Search strategy 2: Look directly in /assets/
      const assetsPath = path.join(distDir, 'assets');
      if (fs.existsSync(assetsPath)) {
        const assetFiles = fs.readdirSync(assetsPath);
        const indexJsFile = assetFiles.find(f => f.startsWith('index-') && f.endsWith('.js'));

        if (indexJsFile) {
          jsFile = `/assets/${indexJsFile}`;
          console.log(`✅ Found JS in assets root: ${jsFile}`);
          return { jsFile, cssFile };
        }
      }

      console.error('âŒ Could not locate JS bundle anywhere!');
      jsFile = null;
    }
  } else {
    // No JS match in index.html - try to find it manually
    console.warn('⚠️  No JS reference found in index.html, searching manually...');

    // Check /assets/js/ first
    const jsSubdirPath = path.join(distDir, 'assets', 'js');
    if (fs.existsSync(jsSubdirPath)) {
      const jsFiles = fs.readdirSync(jsSubdirPath);
      const indexJsFile = jsFiles.find(f => f.startsWith('index-') && f.endsWith('.js'));

      if (indexJsFile) {
        jsFile = `/assets/js/${indexJsFile}`;
        console.log(`✅ Manually found JS: ${jsFile}`);
        return { jsFile, cssFile };
      }
    }

    // Check /assets/ root
    const assetsPath = path.join(distDir, 'assets');
    if (fs.existsSync(assetsPath)) {
      const assetFiles = fs.readdirSync(assetsPath);
      const indexJsFile = assetFiles.find(f => f.startsWith('index-') && f.endsWith('.js'));

      if (indexJsFile) {
        jsFile = `/assets/${indexJsFile}`;
        console.log(`✅ Manually found JS: ${jsFile}`);
        return { jsFile, cssFile };
      }
    }
  }

  if (jsFile) console.log(`ðŸ“¦ JS bundle: ${jsFile}`);
  if (cssFile) console.log(`🎨 CSS bundle: ${cssFile}`);

  // Final verification
  if (jsFile) {
    const finalPath = path.join(distDir, jsFile);
    if (fs.existsSync(finalPath)) {
      console.log(`✅ Verified JS exists at: ${jsFile}`);
    } else {
      console.error(`âŒ CRITICAL: JS bundle NOT found at ${jsFile}`);
    }
  }

  if (cssFile) {
    const finalPath = path.join(distDir, cssFile);
    if (fs.existsSync(finalPath)) {
      console.log(`✅ Verified CSS exists at: ${cssFile}`);
    } else {
      console.error(`âŒ CRITICAL: CSS bundle NOT found at ${cssFile}`);
    }
  }

  return { jsFile, cssFile };
}

// Discover critical JS chunks for modulepreload hints (eliminates waterfall)
function findCriticalChunks(distDir) {
  const jsDir = path.join(distDir, 'assets', 'js');
  if (!fs.existsSync(jsDir)) return [];

  const jsFiles = fs.readdirSync(jsDir);
  // Critical chunks that the browser will need immediately after the entry module
  const criticalPrefixes = ['react-vendor-', 'vendor-', 'helmet-', 'dompurify-'];
  const chunks = [];

  for (const prefix of criticalPrefixes) {
    const match = jsFiles.find(f => f.startsWith(prefix) && f.endsWith('.js'));
    if (match) {
      chunks.push(`/assets/js/${match}`);
    }
  }

  if (chunks.length > 0) {
    console.log(`ðŸ“¦ Found ${chunks.length} critical chunks for modulepreload`);
  }
  return chunks;
}

function findChunkMap(distDir) {
  const jsDir = path.join(distDir, 'assets', 'js');
  const map = {};
  if (!fs.existsSync(jsDir)) return map;
  for (const f of fs.readdirSync(jsDir)) {
    const m = f.match(/^(.+)-[A-Za-z0-9_-]{8}\.js$/);
    if (m) map[m[1]] = `/assets/js/${f}`;
  }
  return map;
}

async function fetchFromWP(endpoint, fields = '') {
  const isPostsEndpoint = endpoint === '/posts' || endpoint.startsWith('/posts?');
  const isCategoriesEndpoint = endpoint === '/categories';
  const isTagsEndpoint = endpoint === '/tags';

  // Seed-canonical mode: zero WordPress fetch attempts (Phase 1 parity proof).
  if (isSeedCanonical()) {
    if (isPostsEndpoint) return transformMediaUrlsDeep(mergeSeedOnlyPosts([]));
    if (isCategoriesEndpoint) return loadSeedTerms('categories');
    if (isTagsEndpoint) return loadSeedTerms('tags');
    return [];
  }

  // Live fetch first; committed seed is the fallback (see WP_SEED_FILES).
  const items = [];
  let page = 1;
  const RETRY_COUNT = 3;
  const TIMEOUT = 15000; // 15 seconds

  while (page <= 100) {
    const sep = endpoint.includes('?') ? '&' : '?';
    const url = `${WORDPRESS_API_URL}${endpoint}${sep}per_page=100&page=${page}${fields ? `&_fields=${fields}` : ``}`;

    let attempt = 0;
    let success = false;
    let data = null;

    while (attempt < RETRY_COUNT && !success) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), TIMEOUT);

        const res = await fetch(url, {
          signal: controller.signal,
          headers: {
            // Hostinger bot protection 403s requests without a browser UA
            // (CI runners included) — that silently produced 0 articles.
            'User-Agent': 'Mozilla/5.0 (compatible; DataEngineerHubBuild/1.0; +https://dataengineerhub.blog)',
            Accept: 'application/json',
          },
        });
        clearTimeout(timeoutId);

        if (!res.ok) {
          if (res.status === 400) {
            // End of pagination
            success = true; // Loop done
            data = [];
            break;
          }
          throw new Error(`HTTP ${res.status}: ${res.statusText}`);
        }

        data = await res.json();
        success = true;
      } catch (error) {
        attempt++;
        console.warn(`⚠️  Fetch failed (Attempt ${attempt}/${RETRY_COUNT}) for ${url}: ${error.message}`);
        if (attempt < RETRY_COUNT) {
          await new Promise(resolve => setTimeout(resolve, 2000 * attempt)); // Linear backoff
        } else {
          // After all retries failed, log error
          console.error(`âŒ Error fetching ${endpoint}: ${error.message}`);
          
          // 🔥 FALLBACK: Try cache if API completely fails
          if (isPostsEndpoint) {
            const cached = loadWPCache(WP_POSTS_CACHE_FILE, 'posts');
            if (cached?.posts?.length) {
              console.log(`🔄 API failed — falling back to cached posts (${cached.posts.length} items)`);
              return transformMediaUrlsDeep(mergeSeedOnlyPosts(cached.posts));
            }
          }
          if (isCategoriesEndpoint) {
            const cached = loadWPCache(WP_CATEGORIES_CACHE_FILE, 'categories');
            if (cached?.categories?.length) {
              console.log(`🔄 API failed — falling back to cached categories (${cached.categories.length} items)`);
              return cached.categories;
            }
          }
          if (isTagsEndpoint) {
            const cached = loadWPCache(WP_TAGS_CACHE_FILE, 'tags');
            if (cached?.tags?.length) {
              console.log(`🔄 API failed — falling back to cached tags (${cached.tags.length} items)`);
              return cached.tags;
            }
          }
          
          // Seed fallback: committed snapshot, used only when live fetch fails
          const seedKey = isPostsEndpoint ? 'posts' : isCategoriesEndpoint ? 'categories' : isTagsEndpoint ? 'tags' : null;
          if (seedKey) {
            let seedItems = [];
            if (seedKey === 'posts') {
              // Posts seed is chunked (posts-1.json, posts-2.json, ...)
              for (const f of fs.readdirSync(WP_SEED_FILES.posts).filter((x) => /^posts-\d+\.json$/.test(x)).sort()) {
                const part = loadWPCache(path.join(WP_SEED_FILES.posts, f), 'posts seed');
                if (part?.posts?.length) seedItems.push(...part.posts);
              }
            } else {
              const seed = loadWPCache(WP_SEED_FILES[seedKey], `${seedKey} seed`);
              seedItems = seed?.[seedKey] || [];
            }
            if (seedItems.length) {
              console.log(`🔄 API failed — falling back to committed ${seedKey} seed (${seedItems.length} items)`);
              warnSeedFallback(`SSG ${seedKey}`);
              return isPostsEndpoint ? transformMediaUrlsDeep(seedItems) : seedItems;
            }
          }
          // No cache fallback - return empty
          console.log(`â„¹ï¸  Continuing build with empty data for ${endpoint}`);
          return items; // Return whatever we have so far (might be empty)
        }
      }
    }

    if (!success || !data) {
      // If we couldn't fetch this page, stop pagination
      break;
    }

    if (!Array.isArray(data) || data.length === 0) {
      break; // No more pages
    }

    items.push(...data);
    page++;

  }

  // 🔥 Save to cache on successful fetch
  if (items.length > 0) {
    if (isPostsEndpoint) {
      saveWPCache(WP_POSTS_CACHE_FILE, 'posts', { posts: items });
    }
    if (isCategoriesEndpoint) {
      saveWPCache(WP_CATEGORIES_CACHE_FILE, 'categories', { categories: items });
    }
    if (isTagsEndpoint) {
      saveWPCache(WP_TAGS_CACHE_FILE, 'tags', { tags: items });
    }
  }

  return isPostsEndpoint ? transformMediaUrlsDeep(mergeSeedOnlyPosts(items)) : items;
}

function stripHTML(html) {
  if (!html) return '';
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
}

/**
 * Truncate text at a sentence boundary without exceeding maxLen.
 * Prefers cutting at the last '.', '!', or '?' before maxLen.
 * Falls back to the last space before maxLen with '…' appended.
 */
function truncateAtSentence(text, maxLen) {
  if (!text || text.length <= maxLen) return text || '';
  const region = text.substring(0, maxLen);
  // Find last sentence-ending punctuation
  const lastSentenceEnd = Math.max(
    region.lastIndexOf('. '),
    region.lastIndexOf('! '),
    region.lastIndexOf('? '),
    region.lastIndexOf('.\u00a0'),  // non-breaking space
  );
  if (lastSentenceEnd > maxLen * 0.4) {
    // Cut right after the punctuation mark
    return region.substring(0, lastSentenceEnd + 1).trim();
  }
  // No good sentence boundary — cut at last space
  const lastSpace = region.lastIndexOf(' ');
  if (lastSpace > maxLen * 0.4) {
    return region.substring(0, lastSpace).trim() + '…';
  }
  // Worst case: hard cut
  return region.trim() + '…';
}

// ============================================================================
// ðŸ–¼ï¸ IMAGE PROCESSING - Make all image URLs absolute & fix CDN issues
// ============================================================================

function makeImagesAbsolute(content) {
  if (!content) return '';

  let processedContent = content;

  // Pattern 1: Fix data-recalc-dims (remove it - causes issues)
  processedContent = processedContent.replace(/data-recalc-dims="1"\s*/g, '');

  // Pattern 2: Fix images with / at end before loading attribute
  processedContent = processedContent.replace(/\s*\/\s*loading=/g, ' loading=');

  // Pattern 3: src="/wp-content/..." -> absolute URL
  processedContent = processedContent.replace(
    /src="(\/wp-content\/[^"]+)"/g,
    `src="${WORDPRESS_BASE_URL}$1"`
  );

  // Pattern 4: src="wp-content/..." (no leading slash) -> absolute URL
  processedContent = processedContent.replace(
    /src="(wp-content\/[^"]+)"/g,
    `src="${WORDPRESS_BASE_URL}/$1"`
  );

  // Pattern 5: Fix any remaining relative image URLs.
  // Frontend assets (/images/...) live on the apex domain, NOT WordPress:
  // seed-merge article diagrams are /images/articles/*.svg in public/.
  processedContent = processedContent.replace(
    /src="(\/images\/[^"]+\.(jpg|jpeg|png|gif|webp|svg))"/gi,
    `src="https://dataengineerhub.blog$1"`
  );
  processedContent = processedContent.replace(
    /src="(\/[^"]+\.(jpg|jpeg|png|gif|webp|svg))"/gi,
    `src="${WORDPRESS_BASE_URL}$1"`
  );

  // Pattern 6: Fix srcset attributes for responsive images
  processedContent = processedContent.replace(
    /srcset="([^"]+)"/g,
    (match, srcsetValue) => {
      const fixedSrcset = srcsetValue
        .split(',')
        .map(src => {
          const trimmed = src.trim();
          // Already absolute (http/https)
          if (trimmed.startsWith('http')) {
            return trimmed;
          }
          // Starts with /wp-content/
          if (trimmed.startsWith('/wp-content/')) {
            return trimmed.replace(/^\/wp-content\//, `${WORDPRESS_BASE_URL}/wp-content/`);
          }
          // Starts with wp-content/ (no slash)
          if (trimmed.startsWith('wp-content/')) {
            return trimmed.replace(/^wp-content\//, `${WORDPRESS_BASE_URL}/wp-content/`);
          }
          // Frontend assets (/images/...) live on the apex domain
          if (trimmed.startsWith('/images/')) {
            const parts = trimmed.split(' ');
            parts[0] = 'https://dataengineerhub.blog' + parts[0];
            return parts.join(' ');
          }
          // Other relative URLs starting with /
          if (trimmed.startsWith('/')) {
            const parts = trimmed.split(' ');
            parts[0] = WORDPRESS_BASE_URL + parts[0];
            return parts.join(' ');
          }
          return trimmed;
        })
        .join(', ');
      return `srcset="${fixedSrcset}"`;
    }
  );

  // Pattern 7: Remove HTML entities that cause encoding issues
  processedContent = processedContent.replace(/&#038;/g, '&');

  // Pattern 8: Add loading="lazy", decoding="async", explicit width/height, and WebP format on Photon URLs
  processedContent = processedContent.replace(
    /<img\b([^>]*?)(\s*\/?>)/gi,
    (match, rawAttrs, close) => {
      let attrs = rawAttrs;
      const srcMatch = attrs.match(/src="([^"]+)"/i);
      const src = srcMatch ? srcMatch[1] : '';
      if (src && /i\d\.wp\.com\//i.test(src) && !/[?&]format=/i.test(src)) {
        const sep = src.includes('?') ? '&' : '?';
        attrs = attrs.replace(/src="[^"]+"/i, `src="${src}${sep}format=webp"`);
      }
      if (!/\bloading=/i.test(attrs)) attrs += ' loading="lazy"';
      if (!/\bdecoding=/i.test(attrs)) attrs += ' decoding="async"';
      const dimMatch = src.match(/-(\d{2,4})x(\d{2,4})\.[a-z0-9]+/i);
      const w = dimMatch ? dimMatch[1] : '800';
      const h = dimMatch ? dimMatch[2] : '450';
      if (!/\bwidth=/i.test(attrs)) attrs += ` width="${w}"`;
      if (!/\bheight=/i.test(attrs)) attrs += ` height="${h}"`;
      return `<img${attrs}${close}`;
    }
  );

  // Pattern 9: Alt text fallback when WordPress has no alt. A meaningful filename is used;
  // a junk one ("image-2-x.png", "duckdb-x.png") falls back to the section the image sits in.
  const altHeadings = [...processedContent.matchAll(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi)].map((m) => ({
    at: m.index,
    text: decodeHtmlEntities(m[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim(),
  }));
  processedContent = processedContent.replace(
    /<img([^>]*?)(\s*\/?>)/gi,
    (match, attrs, close, offset) => {
      const altMatch = attrs.match(/alt="([^"]*)"/i);
      if (altMatch && altMatch[1].trim()) return match; // already has meaningful alt
      // Extract filename from src for fallback alt text
      const srcMatch = attrs.match(/src="([^"]+)"/i);
      if (!srcMatch) return match;
      const filename = srcMatch[1].split('/').pop().split('?')[0]
        .replace(/\.[^.]+$/, '')       // remove extension
        .replace(/[-_]/g, ' ')         // dashes/underscores to spaces
        .replace(/\d{2,}/g, '')        // remove numeric sequences
        .replace(/(\s+(x|\d))+$/gi, '') // drop trailing "x" / single-digit export suffixes
        .replace(/\s+/g, ' ')          // collapse whitespace
        .trim();
      const junk = !filename
        || /^(image|img|screenshot|screen shot|untitled|capture|picture|photo)\b/i.test(filename)
        || (filename.split(' ').length < 2 && filename.length < 14);
      let altText = filename ? filename.charAt(0).toUpperCase() + filename.slice(1) : '';
      if (junk) {
        let context = '';
        for (const h of altHeadings) {
          if (h.at < offset) context = h.text;
          else break;
        }
        if (context) altText = ('Illustration for the section: ' + context).slice(0, 125);
      }
      if (!altText) return match;
      if (altMatch) {
        // Replace empty alt=""
        return `<img${attrs.replace(/alt="[^"]*"/i, `alt="${escapeHtml(altText)}"`)}${close}`;
      }
      // No alt attribute at all — add one
      return `<img alt="${escapeHtml(altText)}"${attrs}${close}`;
    }
  );

  return processedContent;
}

// ============================================================================
// SHARED NAV/FOOTER HELPERS — used by all page generators for site-wide navigation
// ============================================================================

function getSiteNavCSS() {
  return THEME_VARS_CSS + SHELL_UX_CSS + `
      /* Site Nav */
      .site-nav {
        position: sticky;
        top: 0;
        z-index: 40;
        background: rgba(250, 248, 244, 0.97);
        border-bottom: 1px solid rgba(27, 26, 23,0.1);
        min-height: 64px;
        padding: 0 24px;
        display: flex;
        align-items: center;
      }
      .site-nav-inner {
        max-width: 80rem;
        width: 100%;
        margin: 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
      }
      .site-nav-brand {
        color: #1B1A17;
        font-family: 'Source Serif 4', Georgia, serif;
        font-weight: 600;
        font-size: 1.35rem;
        text-decoration: none;
      }
      .site-nav-links {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 16px;
        list-style: none;
        padding: 0;
        margin: 0;
      }
      .site-nav-links a {
        color: #3F3B35;
        text-decoration: none;
        font-size: 0.875rem;
        transition: color 0.2s;
        display: inline-block;
        padding: 12px 4px;
      }
      .site-nav-links a:hover { color: #B4441F; }
      .deh-theme-toggle { display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; flex: 0 0 auto; margin-left: 8px; padding: 0; border: 1px solid rgba(27,26,23,0.28); border-radius: 8px; background: #FAF8F4; color: #5E584F; cursor: pointer; }
      .deh-theme-toggle:hover { color: #B4441F; border-color: #B4441F; }
      .deh-theme-toggle:focus-visible { outline: 2px solid #B4441F; outline-offset: 2px; }
      .deh-theme-toggle svg { width: 18px; height: 18px; }
      .deh-theme-toggle .deh-icon-sun { display: none; }
      html.dark .deh-theme-toggle { background: #1C1A16; border-color: rgba(246,241,232,0.28); color: #D8D1C4; }
      html.dark .deh-theme-toggle:hover { color: #E8936F; border-color: #E8936F; }
      html.dark .deh-theme-toggle .deh-icon-sun { display: block; }
      html.dark .deh-theme-toggle .deh-icon-moon { display: none; }
      ${COFFEE_CSS}

      /* Site Footer */
      .site-footer {
        max-width: 900px;
        margin: 3rem auto 0;
        padding: 2rem 20px;
        border-top: 1px solid rgba(27, 26, 23,0.1);
        text-align: center;
        font-size: 0.85rem;
        color: #5E584F;
      }
      .site-footer-links {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px 20px;
        list-style: none;
        padding: 0;
        margin: 0 0 0.75rem;
      }
      .site-footer-links a {
        color: #B4441F;
        text-decoration: none;
      }
      .site-footer-links a:hover { text-decoration: underline; }
      .site-footer-groups { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px 24px; text-align: left; margin: 0 0 1rem; }
      .site-footer-group-title { font-family: ui-monospace, Menlo, monospace; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #B4441F; margin: 0 0 0.5rem; }
      html.dark .site-footer-group-title { color: #E8936F; }
      .site-footer-group .site-footer-links { display: block; margin: 0; }
      .site-footer-group .site-footer-links li { margin: 0 0 0.35rem; }
      .site-footer-extras { border-top: 1px solid rgba(27, 26, 23, 0.1); padding-top: 0.75rem; }
      @media (max-width: 768px) { .site-footer-groups { grid-template-columns: repeat(2, 1fr); } }

      /* Static nav/footer stay visible for crawlers/AdSense. DO NOT hide via CSS. */

      @media (max-width: 768px) {
        .site-nav { padding: 0 16px; }
        .site-nav-inner { flex-wrap: nowrap; }
        .site-nav-links { gap: 0 8px; flex-wrap: nowrap; overflow-x: auto; white-space: nowrap; scrollbar-width: none; }
      }` + DESKTOP_FRAME_CSS;
}

// SSG nav/footer derive from the shared destination contract
// (src/data/navDestinations.js, 28 Dec 2026 header Sections A + footer C):
// crawler nav = the 21 header destinations, crawler footer = the same
// grouped 26 destinations as the React footer (Articles first, legal last).
// Do not hardcode destination lists here again.
function navDestinationHref(item) {
  if (item.external || /^https?:\/\//.test(item.path)) return item.path;
  const path = item.path.startsWith('/') ? item.path : '/' + item.path;
  const needsSlash = !path.endsWith('/') && !/[.#?]/.test(path);
  return 'https://dataengineerhub.blog' + path + (needsSlash ? '/' : '');
}
function navDestinationLink(item) {
  const ext = item.external || /^https?:\/\//.test(item.path)
    ? ' target="_blank" rel="noopener noreferrer"' : '';
  return '<li><a href="' + escapeHtmlAttrSSG(navDestinationHref(item)) + '"' + ext + '>'
    + escapeHtml(item.label) + '</a></li>';
}

function getSiteNavHTML() {
  const items = getNavGroups('ssgNav').flatMap((group) => group.items);
  return `
      <nav class="site-nav" aria-label="Site navigation">
        <div class="site-nav-inner">
          <a href="https://dataengineerhub.blog/" class="site-nav-brand">DataEngineer Hub</a>
          <ul class="site-nav-links">
            ${items.map(navDestinationLink).join('\n            ')}
          </ul>
          ${MOBILE_NAV_HTML}
          ${THEME_TOGGLE_HTML}
          ${COFFEE_LINK_HTML}
        </div>
      </nav>`;
}

function getSiteFooterHTML() {
  const groups = getNavGroups('ssgFooter').map((group) => `
          <nav class="site-footer-group" aria-label="${escapeHtmlAttrSSG(group.label)}">
            <p class="site-footer-group-title">${escapeHtml(group.label)}</p>
            <ul class="site-footer-links">
              ${group.items.map(navDestinationLink).join('\n              ')}
            </ul>
          </nav>`).join('');
  // Legal + pre-existing SSG-only extras (Contributors/News/Newsletter/
  // Sitemap/RSS) stay after the grouped destinations; nothing dropped.
  // No Ask-AI/agents strip existed in the SSG footer, so none is added here.
  return `
      <footer class="site-footer">
        <div class="site-footer-groups">${groups}
        </div>
        <ul class="site-footer-links site-footer-extras">
          <li><a href="https://dataengineerhub.blog/privacy-policy">Privacy Policy</a></li>
          <li><a href="https://dataengineerhub.blog/terms-of-service">Terms</a></li>
          <li><a href="https://dataengineerhub.blog/disclaimer">Disclaimer</a></li>
          <li><a href="https://dataengineerhub.blog/refund-policy">Refund Policy</a></li>
          <li><a href="https://dataengineerhub.blog/contributors/">Contributors</a></li>
          <li><a href="https://dataengineerhub.blog/news/">News</a></li>
          <li><a href="https://dataengineerhub.blog/newsletter/">Newsletter</a></li>
          <li><a href="https://dataengineerhub.blog/sitemap.xml">Sitemap</a></li>
          <li><a href="https://dataengineerhub.blog/rss.xml">RSS</a></li>
        </ul>
        <p>&copy; ${new Date().getFullYear()} DataEngineer Hub. All rights reserved.</p>
      </footer>`;
}


// ============================================================================
// HYBRID DESIGN SSG PARITY (19 Dec 2026) + DETAIL V3 (19 Dec 2026 evening)
// A editorial hubs + B docs detail shell + C dense index rows + D tool cards,
// one cream #FAF8F4 / ink #1B1A17 / rust #B4441F system, dark newsletter
// block everywhere. Detail v3 is content-first: ONE breadcrumb line (kicker
// merged, never repeated), title + inline byline immediately, no metadata
// table, no sibling pills before content, no scroll-hint text, slim plain-
// text TOC rail (static, no rail newsletter), exactly one newsletter block
// at the end, no fixed/sticky/floating elements. Presentation only: these
// helpers never change page content, URLs, meta, schema, robots directives
// or the resolved related-link graph. Bump PSEO_TEMPLATE_VERSION whenever
// this layer changes.
// ============================================================================
function getHybridSSGCSS(variant) {
  var css = `
      /* Hybrid SSG parity layer */
      body { background: #FAF8F4 !important; color: #1B1A17; }
      .seo-content { background: transparent !important; box-shadow: none !important; backdrop-filter: none !important; border-radius: 0 !important; margin-top: 0 !important; }
      .seo-content h1 { font-family: 'Source Serif 4', Georgia, 'Times New Roman', serif; font-weight: 600; color: #1B1A17; background: none !important; -webkit-background-clip: initial !important; background-clip: initial !important; -webkit-text-fill-color: #1B1A17 !important; letter-spacing: -0.01em; line-height: 1.12; }
      .seo-content h2 { font-family: 'Source Serif 4', Georgia, serif; color: #1B1A17 !important; font-size: 1.55rem !important; font-weight: 600; margin-top: 2.4rem !important; margin-bottom: 0.8rem !important; scroll-margin-top: 24px; }
      .seo-content h3 { color: #24221E; scroll-margin-top: 24px; }
      .seo-content p { color: #3A362F; }
      .seo-content a { color: #B4441F; text-underline-offset: 3px; }
      .seo-content table { width: 100%; border-collapse: collapse; margin: 1.2rem 0; font-size: 0.95rem; display: block; overflow-x: auto; }
      .seo-content th { background: #F4F0E8; color: #1B1A17; text-align: left; font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.06em; padding: 0.65rem 0.8rem; border-bottom: 2px solid rgba(27,26,23,0.18); }
      .seo-content td { padding: 0.65rem 0.8rem; border-bottom: 1px solid rgba(27,26,23,0.1); color: #3A362F; vertical-align: top; }
      .seo-content pre { background: #1B1A17 !important; color: #F1EBE2; border-radius: 12px; padding: 1.1rem 1.2rem !important; overflow-x: auto; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.6; font-size: 0.83rem; margin: 1.2rem 0; }
      .seo-content pre code { background: transparent; color: inherit; padding: 0; font-family: 'IBM Plex Mono', ui-monospace, Menlo, Consolas, monospace; font-size: 0.83rem; }
      .seo-content code { background: #F4F0E8; color: #9C3A1A; border-radius: 5px; padding: 0.1em 0.35em; font-family: 'IBM Plex Mono', ui-monospace, Menlo, Consolas, monospace; font-size: 0.92em; }
      .hybrid-kicker { text-transform: uppercase; letter-spacing: 0.14em; font-size: 0.78rem !important; font-weight: 700; color: #B4441F !important; margin-bottom: 0.9rem !important; }
      .hybrid-callout { background: #F4F0E8; border-left: 4px solid #B4441F !important; border-radius: 0 12px 12px 0; padding: 1.1rem 1.3rem !important; color: #24221E !important; }
      .hybrid-callout::before { content: attr(data-label); display: block; text-transform: uppercase; letter-spacing: 0.14em; font-size: 0.72rem; font-weight: 700; color: #B4441F; margin-bottom: 0.45rem; }
      .hybrid-chip { background: #fff !important; color: #3A362F !important; border: 1px solid rgba(27,26,23,0.16) !important; }
      .hybrid-chip:hover { border-color: #B4441F !important; color: #B4441F !important; text-decoration: none !important; }
      .hybrid-card { background: #fff !important; border: 1px solid rgba(27,26,23,0.1) !important; border-radius: 14px !important; box-shadow: 0 1px 2px rgba(27,26,23,0.05); }
      .hybrid-card:hover { border-color: rgba(180,68,31,0.55) !important; text-decoration: none !important; }
      .hybrid-related-list { list-style: none; padding-left: 0 !important; line-height: 1.5 !important; }
      .hybrid-related-list li { list-style: none; margin-bottom: 0; padding-left: 0; border-top: 1px solid rgba(27,26,23,0.1); padding-top: 0.55rem; padding-bottom: 0.55rem; }
      .hybrid-related-list a { color: #24221E !important; font-weight: 550; }
      .hybrid-related-list a:hover { color: #B4441F !important; }
      .hybrid-newsletter { max-width: 1180px; margin: 3rem auto 0; background: #1B1A17; border-radius: 16px; padding: 2.6rem 2rem; text-align: center; }
      .hybrid-news-kicker { text-transform: uppercase; letter-spacing: 0.16em; font-size: 0.75rem; font-weight: 700; color: #C98A6B; margin: 0 0 0.8rem; }
      .hybrid-news-title { font-family: 'Source Serif 4', Georgia, serif; font-size: 1.9rem; line-height: 1.2; color: #FAF8F4; margin: 0 auto 0.8rem; max-width: 640px; }
      .hybrid-news-copy { color: #EFD9CC; line-height: 1.7; max-width: 620px; margin: 0 auto 1.5rem; }
      .hybrid-news-cta { display: inline-block; background: #B4441F; color: #fff !important; text-decoration: none; font-weight: 650; padding: 0.8rem 1.7rem; border-radius: 999px; }
      .hybrid-news-cta:hover { background: #9C3A1A; text-decoration: none !important; }
      /* U2 T3 first-paint parity (full layer in bundled u2t3.css) */
      .u2-kicker { font-family: ui-monospace, Menlo, monospace; font-size: 11px; letter-spacing: .09em; text-transform: uppercase; color: #9C3A1A; }
      .u2-pullquote { border-left: 3px solid #B4441F; padding: 4px 0 4px 22px; margin: 1.5rem 0 2rem; }
      .u2-pullquote-text { font-family: 'Source Serif 4', Georgia, serif; font-size: 20px; line-height: 1.55; color: #1B1A17; }
      .u2-fixfirst { border-top: 3px solid #B4441F; background: #FCF4EF; padding: 18px 20px; margin: 1.75rem 0; }
      .u2-fixfirst p { font-family: 'Source Serif 4', Georgia, serif; font-size: 19px; line-height: 1.55; color: #1B1A17; }
      .u2-verify { border: 1px solid rgba(27,26,23,.16); border-left: 3px solid #1B1A17; padding: 16px 20px; margin: 2rem 0; }
      .u2-gotchas { border-left: 3px solid #B4441F; background: #FCF4EF; padding: 6px 20px 14px; margin: 2rem 0; }
      .u2-callout-decision { border-top: 3px solid #1B1A17; padding-top: 14px; margin: 2rem 0; }
      .u2-verdict { overflow-x: auto; margin: 1.75rem 0; } .u2-verdict table { border-collapse: collapse; width: 100%; }
      .u2-verdict td, .u2-verdict th { border-bottom: 1px solid rgba(27,26,23,.14); padding: 8px 10px; text-align: left; }
      .u2-verdict tr.u2-here td, .u2-verdict tr.u2-here th { background: #FCF4EF; }
      .u2-model { border: 1px solid rgba(27,26,23,.16); padding: 16px 18px; margin: 1.75rem 0; }
      .u2-model ol { display: flex; flex-wrap: wrap; gap: .5rem 1.4rem; padding-left: 1.2rem; }
      .u2-ladder { border-top: 3px solid #1B1A17; padding-top: 14px; margin-top: 3rem; }
      .u2-ladder ol, .u2t2-ladder ol { list-style: none; padding: 0; margin: 0; } .u2-ladder li, .u2t2-ladder li, .u2-tool-ladder li, .u2-tool-steps li { list-style: none; margin-bottom: 0; padding-left: 0; } .u2-ladder li { border-bottom: 1px solid rgba(27,26,23,.14); padding: 12px 2px; }
      .u2-rung-title { font-family: 'Source Serif 4', Georgia, serif; font-size: 19px; font-weight: 600; color: #1B1A17; }
      .u2-rung-why { display: block; font-size: 14px; color: #5E584F; }
      .u2-chip { font-family: ui-monospace, Menlo, monospace; font-size: 11px; text-transform: uppercase; color: #5E584F; margin-left: .6rem; }
      .u2-sticky-toc { position: sticky; top: 0; display: flex; gap: .45rem; overflow-x: auto; padding: .6rem 2px; background: #FAF8F4; border-top: 3px solid #1B1A17; border-bottom: 1px solid rgba(27,26,23,.16); }
      .u2-sticky-toc a { flex: 0 0 auto; padding: .55rem 14px; border: 1px solid rgba(27,26,23,.25); border-radius: 999px; font-size: 13.5px; font-weight: 600; color: #1B1A17; text-decoration: none; white-space: nowrap; }
      html.dark .u2-pullquote-text, html.dark .u2-fixfirst p, html.dark .u2-rung-title { color: #F6F1E8; }
      html.dark .u2-fixfirst, html.dark .u2-gotchas, html.dark .u2-verdict tr.u2-here td { background: #2A1D16; }
      html.dark .u2-sticky-toc { background: #161411; } html.dark .u2-sticky-toc a { color: #F6F1E8; }
      @media (max-width: 768px) { .hybrid-newsletter { margin-left: 16px; margin-right: 16px; padding: 2rem 1.2rem; } .hybrid-news-title { font-size: 1.5rem; } }
  `;
  if (variant === 'hub' || variant === 'index' || variant === 'tools') {
    css += `
      /* A editorial hub hero */
      .breadcrumb-nav { max-width: 1180px !important; }
      .seo-content { max-width: 1180px !important; padding: 3rem 20px 1rem !important; }
      .seo-content h1 { font-size: clamp(2.3rem, 5vw, 3.4rem) !important; text-align: center; max-width: 860px; margin: 0 auto 1.1rem !important; }
      .seo-content .hybrid-kicker { text-align: center; }
      .seo-content > p { max-width: 760px; margin-left: auto; margin-right: auto; }
      .seo-content > h1 + p { font-size: 1.18rem !important; line-height: 1.75; text-align: center; color: #3F3B35; }
      .seo-content > h2 { text-align: center; }
    `;
  }
  if (variant === 'index') {
    css += `
      /* C dense index rows */
      .hybrid-index { border-top: 2px solid #1B1A17; margin-top: 1.5rem; }
      .hybrid-row { display: grid !important; grid-template-columns: minmax(220px, 1fr) 2fr auto; gap: 0.4rem 1.6rem; align-items: baseline; padding: 1rem 0.4rem !important; border-bottom: 1px solid rgba(27,26,23,0.12); background: transparent !important; border-radius: 0 !important; text-decoration: none !important; }
      .hybrid-row:hover { background: #F4F0E8 !important; }
      .hybrid-row h2, .hybrid-row h3 { font-family: inherit; font-size: 1.05rem !important; margin: 0 !important; color: #1B1A17 !important; }
      .hybrid-row p { margin: 0 !important; font-size: 0.95rem !important; line-height: 1.55 !important; }
      .hybrid-row .hybrid-row-kicker { text-transform: uppercase; letter-spacing: 0.1em; font-size: 0.72rem !important; font-weight: 700; color: #B4441F !important; }
      @media (max-width: 860px) { .hybrid-row { grid-template-columns: 1fr !important; } }
    `;
  }
  if (variant === 'tools') {
    css += `
      /* D tool gallery cards */
      .hybrid-tool-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1rem; margin: 1.2rem 0 2rem; }
      .hybrid-tool-card { background: #fffdf6; border: 2.5px solid #3b2314; border-radius: 28px; padding: 1.5rem; box-shadow: 5px 5px 0 #3b2314; } .hub-stats{display:flex;gap:14px;flex-wrap:wrap;margin:26px 0}.hub-stat{padding:14px 20px;border-radius:16px;background:#fffdf6;border:2.5px solid #3b2314;box-shadow:3px 3px 0 #3b2314}.hub-stat b{font-size:24px;display:block;line-height:1.1}.hub-stat span{font-size:13px} html.dark .hub-stat{background:#261e16;border-color:#f3e7d7;box-shadow:3px 3px 0 rgba(0,0,0,.55)}
      .hybrid-tool-card:hover { border-color: rgba(180,68,31,0.55); }
      .hybrid-tool-card h3 { font-family: 'Source Serif 4', Georgia, serif; font-size: 1.2rem; margin: 0 0 0.5rem; }
      .hybrid-tool-card h3 a { color: #1B1A17 !important; text-decoration: none; }
      .hybrid-tool-card h3 a:hover { color: #B4441F !important; }
      .hybrid-tool-card p { font-size: 0.95rem !important; line-height: 1.6 !important; margin: 0 0 0.6rem !important; }
      .hybrid-tool-best { color: #B4441F !important; font-size: 0.85rem !important; font-weight: 600; margin-bottom: 0 !important; }
      .seo-content > h2 { text-align: left; border-top: 1px solid rgba(27,26,23,0.14); padding-top: 1.6rem; }
      .hybrid-tool-facets { color: #B4441F !important; font-size: 0.85rem !important; font-weight: 600; }
      .hybrid-breadcrumb a { display: inline-flex; align-items: center; min-height: 44px; color: #9C3A1A; text-decoration: none; }
      .hybrid-breadcrumb a:hover { text-decoration: underline; }
      html.dark .hybrid-breadcrumb a { color: #E8936F; }
      .u2-tool-frame { margin: 1rem 0 1.6rem; }
      .u2-tool-io { font-size: 0.95rem !important; color: #5E584F !important; }
      .u2-tool-io-k { font-size: 0.68rem; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #B4441F; }
      .u2-tool-example { border: 1.5px dashed #CFC7B8; border-radius: 14px; background: #FDFCFA; padding: 0.75rem 1rem !important; font-size: 0.92rem !important; }
      .u2-tool-steps { display: flex; flex-wrap: wrap; gap: 0.3rem 1.4rem; list-style: none; margin: 0.9rem 0 0 !important; padding: 0.7rem 0 0 !important; border-top: 1px solid #E4DED3; font-size: 0.85rem; color: #5E584F; }
      .u2-tool-step-n { font-family: 'Source Serif 4', Georgia, serif; font-style: italic; color: #B4441F; margin-right: 0.4rem; }
      .u2-tool-preview { background: #1B1A17; color: #FAF8F4 !important; border-radius: 12px; padding: 0.8rem 1rem !important; font-size: 0.85rem !important; }
      .u2-tool-preview-k { display: block; font-size: 0.65rem; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #E2A487; margin-bottom: 0.25rem; }
      .u2-tool-ladder { list-style: none; margin: 1rem 0 0 !important; padding: 0 !important; counter-reset: u2rung; }
      .u2-tool-ladder > li { counter-increment: u2rung; display: grid; grid-template-columns: 2.2rem minmax(0,1fr); gap: 0.9rem; padding: 0.95rem 0; border-top: 1px solid #E4DED3; align-items: baseline; }
      .u2-tool-ladder > li::before { content: counter(u2rung); font-family: 'Source Serif 4', Georgia, serif; font-style: italic; font-size: 1.3rem; color: #B4441F; }
      .u2-tool-rung-k { display: inline-block; font-size: 0.68rem; font-weight: 800; letter-spacing: 0.13em; text-transform: uppercase; color: #B4441F; border: 1px solid #CFC7B8; border-radius: 999px; padding: 0.12rem 0.55rem; margin-bottom: 0.35rem; }
      html.dark body { background: #161411 !important; color: #F6F1E8; }
      html.dark .seo-content h1, html.dark .seo-content h2, html.dark .seo-content h3 { color: #F6F1E8 !important; -webkit-text-fill-color: #F6F1E8 !important; }
      html.dark .seo-content p, html.dark .seo-content li { color: #D8D1C4 !important; }
      html.dark .hybrid-tool-card { background: #1C1A16; border-color: rgba(246,241,232,0.14); }
      html.dark .hybrid-tool-card h3 a { color: #F6F1E8 !important; }
      html.dark .u2-tool-example { background: #1C1A16; border-color: #5A5348; }
      html.dark .site-nav { background: rgba(22,20,17,0.97); border-bottom-color: rgba(246,241,232,0.12); }
      html.dark .site-nav-brand { color: #F6F1E8; }
      html.dark .site-nav-links a { color: #D8D1C4; }
      html.dark .site-footer { color: #C4BDB0; border-top-color: rgba(246,241,232,0.12); }
    `;
  }
  if (variant === 'detail') {
    css += `
      /* Detail v3: content column + slim plain-text TOC rail (static) */
      .breadcrumb-nav { max-width: 1120px !important; padding: 0 20px !important; }
      .hybrid-shell { display: grid; grid-template-columns: minmax(0, 1fr) 250px; gap: 3rem; max-width: 1120px; margin: 0 auto; padding: 0 20px; align-items: start; }
      .hybrid-shell .seo-content { max-width: 820px !important; width: 100%; margin: 0 !important; padding: 1.6rem 0 1rem !important; }
      .hybrid-shell .seo-content h1 { font-size: clamp(2rem, 4vw, 2.7rem) !important; margin-bottom: 0.4rem !important; }
      .hybrid-breadcrumb { position: relative; z-index: 1; font-size: 0.9rem; color: #5E584F; margin: -12px 0 calc(1rem - 12px) !important; }
      .hybrid-breadcrumb a { display: inline-flex; align-items: center; min-height: 44px; color: #B4441F; text-decoration: none; }
      .hybrid-breadcrumb a:hover { text-decoration: underline; }
      .hybrid-byline { color: #5E584F; font-size: 0.9rem; margin: 0.4rem 0 1.4rem !important; }
      .hybrid-rail { padding-top: 1.9rem; font-size: 0.9rem; }
      .hybrid-rail-title { text-transform: uppercase; letter-spacing: 0.14em; font-size: 0.72rem; font-weight: 700; color: #6B655C; margin: 0 0 0.6rem; }
      .hybrid-rail ul { list-style: none; padding: 0; margin: 0; }
      .hybrid-rail li { margin: 0; }
      .hybrid-rail a { display: block; color: #3A362F; text-decoration: none; padding: 0.3rem 0 0.3rem 0.7rem; border-left: 2px solid rgba(27,26,23,0.12); line-height: 1.45; }
      .hybrid-rail a:hover { color: #B4441F; border-left-color: #B4441F; }
      .hybrid-rail a.is-active { color: #B4441F; font-weight: 650; border-left-color: #B4441F; }
      @media (max-width: 900px) { .hybrid-shell { grid-template-columns: minmax(0, 1fr); } .hybrid-rail { display: none; } }
    `;
  }
  return css + DESKTOP_FRAME_CSS;
}


/**
 * AC3 interview shell: neutralise the generic essential-page slab for
 * /interview-prep* so the shared .ac-* system (src/index.css, linked via
 * the production bundle) styles first paint exactly like React. This only
 * resets the wrapper — the AC3 rules themselves live once in index.css.
 */
function getInterviewSSGCSS() {
  return `
      body { background: #FAF8F4 !important; font-family: 'IBM Plex Sans', system-ui, sans-serif; }
      html.dark body { background: #161411 !important; }
      .seo-content { max-width: 1160px !important; margin: 0 auto !important; padding: 8px 20px 0 !important; background: transparent !important; backdrop-filter: none !important; border-radius: 0 !important; box-shadow: none !important; }
      .seo-content h1, .seo-content h2, .seo-content h3 { background: none !important; -webkit-text-fill-color: currentColor !important; }
      .breadcrumb-nav { max-width: 1160px !important; padding: 0 20px !important; margin-top: 18px !important; }
      html.dark .breadcrumb-current { color: #D8D1C4; }
      html.dark .site-nav { background: rgba(22, 20, 17, 0.97); border-bottom-color: rgba(246, 241, 232, 0.12); }
      html.dark .site-nav-brand { color: #F6F1E8; }
      html.dark .site-nav-links a { color: #D8D1C4; }
      html.dark .site-footer { color: #C4BDB0; border-top-color: rgba(246, 241, 232, 0.12); }
      @media (max-width: 768px) { .seo-content { padding: 4px 16px 0 !important; } .breadcrumb-nav { padding: 0 16px !important; } .site-nav-brand { white-space: nowrap; font-size: 1.1rem; } }
      /* Track-compare table: inline mirror of src/index.css .ac-compare*
         (bundled CSS may lag first paint / shell-only crawlers). The
         generic .seo-content table rule (display:block + mask) must
         not crush it on mobile. */
      .seo-content .ac-page, .seo-content .ac-page .ac-col, .seo-content .ac-compare { min-width: 0; }
      .seo-content .ac-compare { margin-top: 74px; }
      .seo-content .ac-compare h2 { font-family: 'Source Serif 4', Georgia, serif; font-size: 30px; color: var(--ac-ink, #1B1A17); }
      .seo-content .ac-compare .ac-compare-sub { margin-top: 10px; max-width: 720px; }
      .seo-content .ac-compare-scroll { overflow-x: auto; min-width: 0; max-width: 100%; margin-top: 22px; border-top: 3px solid var(--ac-ink, #1B1A17); }
      .seo-content .ac-compare table { display: table; border-collapse: separate; border-spacing: 0; width: 100%; min-width: 760px; font-size: 14.5px; margin: 0; -webkit-mask-image: none; mask-image: none; }
      .seo-content .ac-compare th { font-family: 'IBM Plex Mono', ui-monospace, monospace; font-size: 10.5px; letter-spacing: .07em; text-transform: uppercase; color: var(--ac-muted, #5E584F); text-align: left; padding: 12px 14px 10px 0; border-bottom: 1px solid var(--ac-line2, #D8D1C4); background: transparent; }
      .seo-content .ac-compare td { padding: 12px 14px 12px 0; border-bottom: 1px solid var(--ac-line, #E4DED3); vertical-align: top; color: inherit; }
      .seo-content .ac-compare td:first-child { font-weight: 600; white-space: nowrap; }
      .seo-content .ac-compare td a { color: var(--ac-rust-text, #9C3A1A); font-weight: 600; }
      .seo-content .ac-compare .ac-depth { white-space: nowrap; }
      @media (max-width: 640px) {
        .seo-content .ac-compare table { min-width: 560px; }
        .seo-content .ac-compare .ac-depth { white-space: normal; }
      }
  ` + DESKTOP_FRAME_CSS;
}

function hybridNewsletterHTML() {
  return `
      <aside class="hybrid-newsletter" data-story="newsletter" aria-label="Data Stack Weekly newsletter">
        <p class="hybrid-news-kicker">Data Stack Weekly</p>
        <p class="hybrid-news-title">One practical data engineering email, every Friday.</p>
        <p class="hybrid-news-copy">The best engineering write-ups and stack changes across pipelines, lakehouses, streaming, data quality, platforms and AI &mdash; curated, with a practitioner take on each.</p>
        <a class="hybrid-news-cta" href="https://dataengineerhub.blog/newsletter/">Subscribe free</a>
      </aside>
`;
}

function hybridTocRailHTML() {
  // Slim plain-text TOC rail only — no newsletter/subscribe in the rail
  // (detail v3: exactly one newsletter block, at the end of the page).
  return '<aside class="hybrid-rail hybrid-rail-right" aria-label="On this page">' +
    '<p class="hybrid-rail-title">On this page</p><!--HYBRID_TOC--></aside>';
}

/**
 * Detail v3 breadcrumb: ONE line, kicker merged into it, never repeated —
 * e.g. `← How-to · Airflow`. Rendered inside the content column directly
 * above the H1. BreadcrumbList schema is emitted separately, unchanged.
 */
function hybridBreadcrumbHTML(sectionLabel, sectionHref, contextLabel) {
  return '<nav aria-label="Breadcrumb" class="hybrid-breadcrumb">' +
    '&larr; <a href="https://dataengineerhub.blog' + sectionHref + '">' +
    escapeHtml(sectionLabel) + '</a>' +
    (contextLabel ? ' &middot; ' + escapeHtml(contextLabel) : '') +
    '</nav>\n';
}

/** Opens the detail-v3 shell around the existing .seo-content column. */
function hybridShellOpenHTML(active) {
  void active; // section rail retired in v3; arg kept for call-site parity
  return '<div class="hybrid-shell"><div class="seo-content">';
}

/** Closes .seo-content + shell, adds TOC rail and the one newsletter block. */
function hybridShellCloseHTML() {
  return '</div>' + hybridTocRailHTML() + '</div>' + hybridNewsletterHTML();
}

/**
 * Tier1 story-lite tagging for authored body HTML (concepts primer/depth,
 * essential-page content, glossary definition): h2s become section units,
 * tables become table units. Attribute-only — markup/text/order unchanged,
 * final state static (see SHELL_UX_CSS). Already-tagged tags are left
 * alone, so callers must not wrap the result in another [data-story].
 */
function tagStoryHeadings(html) {
  return String(html || '')
    .replace(/<h2(?=[\s>])(?![^>]*\bdata-story=)/gi, '<h2 data-story="section"')
    .replace(/<table(?=[\s>])(?![^>]*\bdata-story=)/gi, '<table data-story="table"');
}

/**
 * Fills the TOC rail from the page's own h2 headings (adding anchor ids).
 * Related-link group headings are excluded; their anchors/titles are
 * untouched. Presentation only.
 */
function finalizeHybridDetailHTML(html) {
  // Tier1 story-lite: the detail page's own H1 is the hero unit (first
  // <h1 in the document; nav/schema carry none). Section units are
  // tagged by the generators/helpers, never nested inside one another.
  html = String(html).replace(/<h1(?=[\s>])(?![^>]*\bdata-story=)/i, '<h1 data-story="hero"');
  var toc = [];
  var seen = {};
  var out = String(html).replace(/<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/gi, function (m, attrs, inner) {
    attrs = attrs || '';
    if (/hybrid-related-h/.test(attrs)) return m;
    var text = inner.replace(/<[^>]+>/g, '').replace(/&[a-z]+;/gi, ' ').replace(/\s+/g, ' ').trim();
    if (!text) return m;
    var idMatch = attrs.match(/\bid="([^"]+)"/);
    var id = idMatch ? idMatch[1] : '';
    if (!id) {
      id = 'hybrid-' + (text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'section');
      var base = id;
      var n = 2;
      while (seen[id]) { id = base + '-' + n; n += 1; }
      m = '<h2' + attrs + ' id="' + id + '">' + inner + '</h2>';
    }
    seen[id] = true;
    if (toc.length < 14) toc.push({ id: id, text: text });
    return m;
  });
  var tocHTML = toc.length
    ? '<ul class="hybrid-toc-list">' + toc.map(function (t) {
        return '<li><a href="#' + t.id + '">' + escapeHtml(t.text) + '</a></li>';
      }).join('') + '</ul>'
    : '';
  return out.replace('<!--HYBRID_TOC-->', tocHTML);
}

function sortCategoriesByPriority(categories) {
  if (!categories || categories.length <= 1) return categories;
  
  // Define priority weights (higher number = more specific database/tool, should be primary)
  const priority = {
    // Specific technologies / databases / tools
    'snowflake': 100,
    'databricks': 100,
    'apache airflow': 100,
    'airflow': 100,
    'dbt': 100,
    'apache spark': 100,
    'spark': 100,
    'kafka': 100,
    'postgresql': 100,
    'duckdb': 100,
    'prefect': 100,
    'delta lake': 100,
    'iceberg': 100,
    'kubernetes': 100,
    'docker': 100,
    
    // Languages / query engines / general frameworks
    'python': 85,
    'sql': 85,
    'scala': 85,
    'bash': 80,
    
    // Architecture / Concepts
    'data warehousing': 70,
    'data lakehouse': 70,
    'etl/elt': 70,
    'data pipeline': 70,
    'data modeling': 70,
    'data engineering': 60,
    
    // Cloud providers (general category)
    'aws': 50,
    'azure': 50,
    'gcp': 50,
    'cloud': 40,
    
    // Very general categories
    'uncategorized': 0
  };
  
  return [...categories].sort((a, b) => {
    const scoreA = priority[a.toLowerCase()] || 30; // default to 30 for unrecognized specific categories
    const scoreB = priority[b.toLowerCase()] || 30;
    return scoreB - scoreA;
  });
}

// ============================================================================
// 🔥 FIXED HTML GENERATION - FULL CONTENT FOR CRAWLERS WITH IMAGES
// ============================================================================

const SITE_ORIGIN = 'https://dataengineerhub.blog';

// WordPress returns the site-local time without an offset ("2026-09-15T11:29:13"). Schema and
// og dates should say which zone they are in, so derive the offset from the matching GMT time.
// Returns the input unchanged when the GMT time is missing; it never guesses.
function withUtcOffset(local, gmt) {
  const re = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/;
  const a = re.exec(String(local || ''));
  const b = re.exec(String(gmt || ''));
  if (!a || !b) return local;
  const ms = (m) => Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  const diffMin = Math.round((ms(a) - ms(b)) / 60000);
  if (diffMin === 0) return `${local}Z`;
  const sign = diffMin < 0 ? '-' : '+';
  const abs = Math.abs(diffMin);
  return `${local}${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}
// Cloudflare Pages serves every directory page at its trailing-slash URL and
// 308s the bare form there. Canonicals, og:url and schema URLs use the slash
// form so they name the URL that actually returns 200.
function canonicalUrl(pagePath) {
  if (!pagePath || pagePath === '/') return `${SITE_ORIGIN}/`;
  if (/\.[a-z0-9]+$/i.test(pagePath)) return `${SITE_ORIGIN}${pagePath}`;
  return `${SITE_ORIGIN}${pagePath.replace(/\/+$/, '')}/`;
}

// ============================================================================
// pSEO LINK GRAPH + SHARED META (19 Dec 2026 fix-first pass)
// Same resolver/meta module as React (src/lib/pseo/*) so SSG and hydrated
// pages render identical related links, titles, descriptions, canonicals
// and schema. Bump PSEO_TEMPLATE_VERSION whenever pSEO templates change so
// incremental cache hashes invalidate.
// ============================================================================
const PSEO_TEMPLATE_VERSION = 108; // 108: Phase 2 media-host URLs (Photon/app uploads -> media.dataengineerhub.blog variants/originals) React+SSG; cache must rebuild articles; // 107: article duplicate-newsletter fix — legacy in-body hybrid-newsletter stripped React+SSG (shared legacyNewsletter util), canonical block exactly once, announcements 0 — cache must rebuild articles; 106: advertise revision (no sitemap copy, linked stat tiles, founding Weekly line) + newsletter E+D+G system flag-OFF — cache must rebuild advertise shell; 105: advertise hero (Option A) — H1/stat tiles React+SSG parity, bare subscriber count + stats fetch removed, one newsletter block — cache must rebuild advertise shell; 104: Technical Dictionary Wave 1 Batch 2 — +30 terms (311 total), DICT2 inbound rows, hero ladder v1+v2 — cache must rebuild dictionary hub/terms; 103: 103: dictionary inbound fix — normalizeArticleLinks no longer strips /technical-dictionary/<term>/ anchors in article SSG (18 Batch1 D-rows were text-only); cache must rebuild articles; 102: practice header overlap fix — hub-tile--header stacks track/mock headers, amber button, dark tile glyph — cache must rebuild practice shells; 101: Technical Dictionary Wave1 Batch1 +30 terms (281 total, 2 new shelves llm-apps-evals-mlops + work-meetings, D1-D30 inbound links) — cache must rebuild dictionary hub/terms + inbound sources; 100: practice bank split per-track chunks + manifest hub + lazy mock (29 Dec) — cache must rebuild practice; 99: 99: Design A batch1 perf — AdSense deferred to load+idle in all SSG shells (was eager 211KB), modulepreload route chunks on essential (tools/practice) shells, edge-cache HTML s-maxage — cache must rebuild shells; 98: // 98: Technical Dictionary perf phase 2 — v2 image ladder (400w thumb + re-encoded 640/960w, 1200w v1 og), sized icons (apple-touch 180) — cache must rebuild dictionary + shells; 97: Technical Dictionary image perf — hub/hero sizes corrected to actual slot (retina 960w->640w), first hub card eager+fetchpriority=high, term hero preload (imagesrcset/imagesizes exact match), favicon.ico icon in all shells (was 48KB logo.png) — cache must rebuild dictionary + shells; 96: Technical Dictionary drop 11 diagrams (principle/property terms, diagram:null honoured SSG+React+sync), git-shipping related filled, old SVG assets stripped from dist (plain-english duplicates, *-hero.svg, superseded -diagram.svg, dropped diagrams) — cache must rebuild dictionary; 95: Technical Dictionary flags — git-shipping copy layer (251/251 illustrative), async/MCP analogy-scene match, 121 diagram directionality fixes, per-term og:image/twitter:image 1200w hero (hub=Pipeline) React+SSG parity — cache must rebuild dictionary hub/terms; 94: Sections menu A + footer C shared navDestinations (header/footer/SSG grouped parity) — cache must rebuild; 93: Technical Dictionary A-real full rollout 251 terms (real heroes+srcset+alt, revised copy/Watch out/illustrative scenarios, batch-0 diagram-v2, hub-card thumbnails) React+SSG parity — cache must rebuild dictionary hub/terms; 92: practice sole-home question pages + slim topic/track hubs + declared breadcrumb/schema shell support — cache must rebuild practice; 91: stale /plain-english dist cleanup (CI cache duplicate-description deploy failure) — cache must rebuild; 90: Technical Dictionary rename (was Plain English, /plain-english/ 301s to /technical-dictionary/) hub/term SSG + nav/footer — cache must rebuild; 89: Technical Dictionary +150 DE-core terms (251 total) hub chips + term SSG — cache must rebuild; 88: Plain English dictionary (design A cream cute + diagram v2) hub/term SSG + nav/footer Technical Dictionary — cache must rebuild; 87: W2+W3 DE agent skills — 36 skill guide cards (React+SSG) + homepage pill + footer DE Agent Skills + /tools/ card, React+SSG parity — cache must rebuild; 86: stackpile.dev first-party exemption from guest-article nofollow (6 companion-tool links follow again, author card too, guard asserts follow) — cache must rebuild guest articles; 85: guest hidden empty-anchor external links stripped (CDC gist heading artifacts); 84: guest-article link policy — spam outbound links stripped, every surviving external guest link nofollow (author card too), React+SSG parity — cache must rebuild guest articles; 83: Person schema single-source (authorEntity) — knowsAbout production/earlier/building only, Azure + flat adjacent removed, nested author = @id reference, one Person definition per page; 82: About What I work with revised — production now / earlier / building incl. custom tools / adjacent decision-level, Stackpile highlight card, React+SSG parity — cache must rebuild About; 81: menu audit residuals — SSG mobile nav hide cascade, menu focus trap/return, resize-while-open unlock; 80: mobile menu Concept A compact grouped index — grouped 2-col tiles, Weekly/Interview Prep exactly once, visible Close + iOS lock + internal scroll + restore, real search palette; 79: author citing/About de-duplicated — concise practitioner line, no employer/client/cert dump in React/SSG/schema/catalogs, About unique sections — cache must rebuild; 78: footer one-line rails reverted to prior detailed footer (owner), articles.json public footer link stays removed, endpoint kept — cache must rebuild; 77: defect batch + queued footer/articles.json batch (single reconciled bump from 76) — reading-list essential shell + footer parity, practice answers behind Reveal details, interview compare SSG CSS, consent/reader reserve stack, Read/Diagram exactly-one-pressed, Keep-going dedupe into existing section, dark overscroll html bg, code copy/font/wrap parity — cache must rebuild; 76: crisp SaaS homepage A — lead/latest first, Weekly+newsletter band, chip directory absorbs five directory blocks, trust strip, SSG parity — cache must rebuild homepage; 75: tab-lag + error-recovery — intent prefetch, SilentBoundary enhancements, SSG boundary fallback, windowed chunk reload, dead retry fixed; 74: Replay/Zoom delegated taps + pre-engine early-tap queue, inline stages only code/table/figure (list/numbers generic cards removed), sequential stage numbering + kind labels, 44px stage buttons — cache must rebuild articles; 73: UX audit batch — dark table contrast, stage Replay/Zoom 44px coarse + card without JS, support modal backdrop visible/outside-click, menu scroll-lock, tools search hides connect wall, concepts/copy/FAQ/A-Z 44px targets, how-to result no verbatim standfirst — cache must rebuild; 72: prose-only chapters get NO stage/beat card (heading+first-sentence duplication removed sitewide; inline stage only real artifact), stage flush under bar (no 14px transform gap), magazine prose 17px/1.68 mobile + H2 26px/ghost clear of text — cache must rebuild articles; 71: homepage ticker continuous scroll, Play/Pause UI/state + hover/focus/touch pause removed (React + index shell mirror), OS reduced-motion static; intrusive auto support popup removed sitewide (header coffee + /support/ + newsletter kept), support dialog backdrop blur removed — cache must rebuild homepage; 70: homepage Editorial Cinema — SSG ledger ghost numerals, shell ticker + compact terminal geometry 500/538 (index.html mirror) — cache must rebuild homepage; 69: chapter nav label neutral "Chapters" (React TOC + SSG beats strip, no story wording); Diagram Close/Esc/toggle-off/Read URL removes diagram+chapter+#chapter-N residue (engine, panel, flagship, bootstrap mirror) — cache must rebuild articles; 68: Living first-paint — head-bootstrap MutationObserver microtask flip() presses Diagram (aria/is-on, exactly one pressed, host open) on toggle insertion, closing the parser-yield frame between flagship ds-mode bar and its boot script (index.html mirror); 67: Living Diagram residuals — flagship host reserve 886/1005 in scrolly.css (was stale 636/624 overriding mirrors), bootstrap ensure/sync host when React swap drops it (toggle parity pre-engine), close anchor only when host above viewport (mode bar in view stays); 66: Living Diagram interaction fixes — flagship ds-mode parser boot flip (Diagram pressed first frame), early-tap bootstrap owns static Read/Diagram (capture, React/controller guards), host reserve = fixed settled height 886/1005; 65: former-flagship SSG bakes Read+Diagram bar+host; 64: Story mode removed — Read inline stages + Diagram only (shell = mode bar + diagram host, legacy ?mode=story degrades to Read, no stored story preference, homepage strip relabelled worked example, sqlite guest-editorial patch removed so exactly one guest chip) — cache must rebuild articles; 63: article detail exactly one hybrid newsletter before ladder (announcements 0, dedupe-guarded, scoped .deh-mag hybrid-news CSS capped 784px prose width) — cache must rebuild articles; 62: companion tools wrap 2 rows no overlap + Exit diagram-off; 61: compact guest disclosure chip+details all guest articles; 60: Option C Magazine SSG mirror (deh-mag article, mag-head/kicker/title/standfirst-dedupe/byline, mag-lede/mag-pull, magazine.css inlined in article shell, TL;DR preserveOverflow + announcement no-elevate) — cache must rebuild articles; 59: companion preview whole-line clamp + fade/Expand reserve, taller sheet, one-row tools, code nowrap/schema hidden (SHELL mirror); 58: zoom wrap OFF h-scroll specificity, companion clip fade+Expand, terminal wrap; 57: tools row wrap 44px labels fit, zoom above support prompt; // 56: zoom overlay UX (auto-story/scrolly header Close+Wrap, dark code panel in zoom/diagram clones, compact gutter/lines, scroll-not-clip; inlined scrolly.css changed) — cache must rebuild flagship/articles; 55: companion Run button in auto-story shell tools (shell markup baked by SSG) — cache must rebuild articles; 54: cold-load boot DOM state (parser script after shell flips is-on/aria/is-story-open/is-open, ArticlePage shell transform, boot panel geometry + diagram host reserve, ds-mode critical/boot in SHELL, flagship static ds-read geometry, bootstrap engine-owns guards + chapter validation, print/focus inline final state, coarse 44px taps, header border token; SHELL mirror) — cache must rebuild articles; 53: Living Diagram audit residuals (land retry ladder, resize re-centre, zoom cap, goTo preserves query, close-in-Read URL, boot companion paint, mode-bar stacking; SHELL mirror) — cache must rebuild articles; 52: Living Diagram phone defects (deeplink lands diagram, companion pauses non-sticky while diagram open, boot Story/Diagram state no Read flash, URL sync; SHELL mirror) — cache must rebuild articles; 51: Living Diagram opt-in (◈ Diagram button + hidden in-flow host in mode bar, early-tap bootstrap, SHELL mirror) — cache must rebuild articles; 50: final B+C residuals (pinned clone final-state/no armed opacity, Read inline stage table fits mobile no clipped column; SHELL mirror) — cache must rebuild articles; 49: audit gaps (SSG table stage scroll, hash-over-query deeplink, ds-kpis minmax) — cache must rebuild; 48: B+C live residuals (tools wrap fully visible 44px, phone panel 44dvh, inline stage width locked to bar/no breakout protrusion, deeplink ?chapter + hashchange; SHELL mirror) — cache must rebuild articles; 47/46: auto-story B+C defect fixes (mode bar clickable + above prose, Read reserve/rail/breakout gated on story-open, inline stage bar baked as sibling + beat card, pref write explicit-toggle only, Replay morph label/current-chapter replay, no-JS panel hidden, tools single scroll row; SHELL mirror) — cache must rebuild articles; 45/44: flagship reduced-motion single sticky panel + SSG first dot aria-current/active fill (inlined scrolly.css changed) + auto-story panel code wrap / breakout-under-companion fix (SHELL mirror) — cache must rebuild articles; 43: Concept-8 auto-story companion panel every article (shell baked at body start + data-auto-story-heading/stage tags, beats superseded when panel present, registered mini/flagship yields, announcement/sponsored plain, critical CSS mirror in SHELL_UX_CSS — cache must rebuild articles); 42: H2 story spine on articles (in-body chapter kickers data-story-spine + data-story=section h2s, story-in-four-beats replacing TOC strip, Interactive-chapter chip on registered chapter, flagship signpost deleted — cache must rebuild articles); 41: Tier1 story-lite SSG mirror (data-story units in guide/compare/glossary/cheatsheet/concepts generators + essential shells, inline final-state CSS in SHELL_UX_CSS — cache must rebuild pSEO/essential shells); 40: scrolly mobile animated order fix (--ds-i on chapter+stage, stage-before-chapter flex order ≤899px in inlined scrolly.css) — cache must rebuild flagship; 39: scrolly F1 CSS (static geometry mirror for CLS, no nested scroll capture, table fits card, opaque dots) — inlined scrolly.css changed, cache must rebuild flagship; 38: phase3 scrollytelling flagship (registry-gated static stacked story SSG inject + story JSON in pageData/cache hash); 37: mixed animation phase1 (query schema chips SSG, hero cinema shell, motion prune); 36: native-marker li resets in SSG shells (ladder/related) + tools stage hash links; 35: lead single-anchor (drop duplicate Read article link, front-page census 4); 34: desktop Editorial Wide frame 1400/gutter + code breakout 784 + lead figure SSG parity; 33: hero centred + pipeline strip removed, haptics/reduce-motion toggle UI removed (silent OS behaviour); 32: motion system A+B+C shell parity (pre-paint deh-motion-off, haptics/motion toggle wiring, pipeline final-state CSS); 31: fitLongTitle <=70 on article/guide/essential <title>+og (H1/schema headline full), home title/description fit; 30: residuals A-D rebased (tools back-link 44px+dark, credential/alumniOf SSG parity, cheatsheet TL;DR); 29: pending-review labelling in SSG shells (practice + interview units); 28: SEO refresh tranche 1 (patches before takeaways/FAQ extraction, OG raster fallback, calculator pricing copy); 27: announcements SSG-prerendered details + hub Latest list, shell rule dropped; 26: manifest/AdSense head assets on guide+concepts shells, meta descriptions capped at 155, concept title suffix fit; 25: taxonomy hub linking (footer Article Tags, /articles browse-by-category, full /tag index, cheatsheet category header links) so no sitemap archive is orphaned; 24: cannibalisation/duplication dedupe (choose-lists once, how-to intro, glossary/reference guards); 23: UX7 combined (dark vars/consent/shell nav + reference/errors ladder parity)

// Batch 1 static parity: facet records shipped in src/data/pseo/facets/
// (same files the React hubs lazy-load). Missing file -> empty map, hubs
// fall back to their previous grouping instead of failing the build.
function loadFacetRecordsSSG(section) {
  try {
    const raw = fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'pseo', 'facets', section + '-facet-tags.json'), 'utf-8');
    return JSON.parse(raw).records || [];
  } catch (e) { return []; }
}
const FACET_LABELS_SSG = {
  snowflake: 'Snowflake', 'dbt-modeling': 'dbt & Modeling',
  'airflow-pipelines': 'Airflow & Pipelines',
  'data-quality-observability': 'Data Quality & Observability',
  'architecture-lakehouse': 'Architecture & Lakehouse', 'ai-cortex': 'AI & Cortex',
  'career-practice': 'Career & Practice', dbt: 'dbt', airflow: 'Airflow',
  aws: 'AWS', 'azure-fabric': 'Azure / Fabric', databricks: 'Databricks',
  'gcp-bigquery': 'GCP / BigQuery', kafka: 'Kafka', spark: 'Spark',
  duckdb: 'DuckDB', python: 'Python', sql: 'SQL', sodacl: 'SodaCL',
  salesforce: 'Salesforce', foundations: 'Foundations',
  production: 'Production', advanced: 'Advanced',
};
const facetLabelSSG = (v) => FACET_LABELS_SSG[v] ||
  String(v || '').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

function loadJsonDirSSG(relDir) {
  const dir = path.join(__dirname, '..', relDir);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => {
      const data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8'));
      return Array.isArray(data) ? data : [];
    });
}

function loadCheatsheetsSSG() {
  const raw = fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'cheatsheetData.js'), 'utf-8');
  const match = raw.match(/export\s+const\s+cheatsheets\s*=\s*(\[[\s\S]*?\]);\s*(?=\nexport|\s*$)/m);
  if (!match) return [];
  try { return eval(match[1]); } catch { return new Function('return ' + match[1])(); }
}

let pseoGraphCache = null;
function getPseoGraph() {
  if (pseoGraphCache) return pseoGraphCache;
  const corpora = {
    glossary: loadJsonDirSSG('src/data/pseo/glossary'),
    comparisons: loadJsonDirSSG('src/data/pseo/comparisons'),
    'how-to': loadJsonDirSSG('src/data/pseo/howto'),
    errors: loadJsonDirSSG('src/data/pseo/errors'),
    reference: loadJsonDirSSG('src/data/pseo/reference'),
    cheatsheets: loadCheatsheetsSSG(),
  };
  let compareOverrides = {};
  try { compareOverrides = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'pseo', 'compareReferenceLinks.json'), 'utf-8')); } catch (e) {}
  pseoGraphCache = buildLinkGraph(corpora, LINKED_ARTICLES, {
    extraLinks: compareOverrides.extraLinks || {},
    suppressLinks: compareOverrides.suppressLinks || {},
    suppressEdges: new Set([
      ...(HOWTO_ERRORS_LINKS.suppressFiller || []),
      ...(HOWTO_ERRORS_LINKS.suppressSameTask || []),
    ]),
  });
  const st = pseoGraphCache.stats;
  console.log(`pSEO link graph: ${st.pages} pages, ${st.edges} related edges, ` +
    `${st.topUpEdges} indegree top-ups, ${st.belowMinIndegree} pages below indegree 2, ` +
    `max target freq from one cluster ${st.maxTargetFreqFromOneCluster.count} (${st.maxTargetFreqFromOneCluster.key})`);
  return pseoGraphCache;
}

// Curated cross-section internal links (2026-12-20 audit). Same data and
// merge helper as React, so prerendered and hydrated blocks match.
let INTERNAL_LINKS = { bySource: {} };
try {
  INTERNAL_LINKS = JSON.parse(fs.readFileSync(
    path.join(__dirname, '..', 'src', 'data', 'internalLinks.json'), 'utf-8'));
} catch (e) {
  console.warn('internalLinks.json unavailable:', e.message);
}
const CLUSTER_SOURCE_PREFIX = {
  glossary: '/glossary/', comparisons: '/compare/', 'how-to': '/how-to/',
  errors: '/errors/', reference: '/reference/', cheatsheets: '/cheatsheets/',
};
function curatedCountFor(sourcePath) {
  return curatedLinksFor(INTERNAL_LINKS, sourcePath).length;
}
/** U2 next-step ladder HTML: Article -> Concept -> Interview/Practice
 *  -> Tool, identical rungs to React NextStepLadder (shared lib). */
function nextStepLadderHTML(slug) {
  const rungs = ladderRungs(slug, curatedLinksFor(INTERNAL_LINKS, '/articles/' + slug + '/'));
  const html = '<section aria-label="Next step, in order" class="u2-ladder" data-story="ladder">' +
    '<p class="u2-kicker">Keep learning</p><h2>Next step, in order</h2><ol>' +
    rungs.map((r) =>
      '<li><a href="https://dataengineerhub.blog' + escapeHtmlAttrSSG(r.href) + '">' +
      '<span><span class="u2-rung-title">' + escapeHtml(r.title) + '</span>' +
      '<span class="u2-rung-why">' + escapeHtml(r.why) + '</span></span>' +
      '<span class="u2-chip">' + escapeHtml(r.kind) + '</span></a></li>'
    ).join('') + '</ol></section>\n';
  return { html, hrefs: rungs.map((r) => r.href.split('?')[0]) };
}

/** Curated related block HTML for article / concept-primer pages. */
function curatedLinksHTML(sourcePath, excludeHrefs = []) {
  const excluded = new Set(excludeHrefs.map((h) => (h.endsWith('/') ? h : h + '/')));
  const groups = groupCuratedLinks(
    curatedLinksFor(INTERNAL_LINKS, sourcePath).filter((l) => !excluded.has(l.href)));
  if (!groups.length) return '';
  return '<section aria-label="Keep exploring" data-story="related" style="margin-top:3rem;padding-top:2rem;border-top:1px solid rgba(27,26,23,0.1);">' +
    '<h2 class="hybrid-related-h" style="color:#9C3A1A;font-size:1.4rem;margin-bottom:1rem;">Keep exploring</h2>' +
    groups.map((group) =>
      '<h3 style="color:#9C3A1A;font-size:1.1rem;margin-top:1.5rem;margin-bottom:0.5rem;">' +
      escapeHtml(group.heading) + '</h3><ul class="hybrid-related-list">' +
      group.links.map((l) =>
        '<li><a href="https://dataengineerhub.blog' + l.href + '" style="color:#B4441F;">' +
        escapeHtml(l.title) + '</a></li>'
      ).join('') + '</ul>'
    ).join('\n') + '</section>\n';
}

// Audit cross-links (20 Dec 2026): same phase-filtered map the React
// pages render (src/data/*CrossLinks.js), baked into static HTML so
// tool/cheat-sheet/article pages are not link dead-ends for crawlers.
function crossLinkGroupHTML(label, items) {
  if (!items.length) return '';
  return '<h3>' + escapeHtml(label) + '</h3><ul class="hybrid-related-list">' +
    items.map((l) => '<li><a href="https://dataengineerhub.blog' + l.href + '">' +
      escapeHtml(l.anchor) + '</a></li>').join('') + '</ul>';
}
function toolCrossLinksHTML(slug) {
  // U2 T4 learning ladder, same rung order/labels as React ToolCrossLinks.
  const links = toolCrossLinks(slug);
  const rungs = [
    ['Read \u2014 go deeper', links.article],
    ['Keep \u2014 cheat sheet', links.cheatsheet],
    ['Check \u2014 reference', links.deep],
    ['Run \u2014 next tool', links.related],
  ].filter(([, items]) => items.length > 0);
  if (!rungs.length) return '';
  return '\n      <section id="keep-going" aria-label="Keep going" data-story="ladder"><h2>4 Keep going</h2><ol class="u2-tool-ladder">' +
    rungs.map(([label, items]) =>
      '<li><nav aria-label="' + escapeHtml(label) + '"><span class="u2-tool-rung-k">' + escapeHtml(label) + '</span><ul class="hybrid-related-list">' +
      items.map((l) => '<li><a href="https://dataengineerhub.blog' + l.href + '">' +
        escapeHtml(l.anchor) + '</a></li>').join('') + '</ul></nav></li>'
    ).join('') + '</ol></section>\n';
}

/**
 * U2 T4 tool frame for SSG first paint: same input -> output strip,
 * labelled worked example and 1-2-3-4 sequence the React shell renders
 * above the tool, so the static shell shows the tool frame, not only
 * the guide. The interactive tool itself needs JavaScript (noscript
 * note below); no result is faked in static HTML.
 */
function toolFrameHTML(slug) {
  const f = TOOL_FACETS[slug];
  const io = f
    ? '<p class="u2-tool-io"><span class="u2-tool-io-k">I have</span> <b>' +
      escapeHtml(f.inputTypes.map(toolFacetLabel).join(' / ')) +
      '</b> <span class="u2-tool-io-arrow" aria-hidden="true">\u2192</span> ' +
      '<span class="u2-tool-io-k">I want</span> <b>' +
      escapeHtml(f.outputTypes.map(toolFacetLabel).join(' / ')) + '</b></p>'
    : '';
  const example = examplesForTool(slug)[0];
  const exampleHTML = example
    ? '<p class="u2-tool-example"><b>Worked example \u2014 already filled in.</b> ' +
      escapeHtml(example.label) + (example.blurb ? ' \u2014 ' + escapeHtml(example.blurb) : '') +
      ' Change one thing in the tool and watch the result move.</p>'
    : '';
  const steps = '<ol class="u2-tool-steps" aria-label="How this page works">' +
    '<li><span class="u2-tool-step-n" aria-hidden="true">1</span>Your input</li>' +
    '<li><span class="u2-tool-step-n" aria-hidden="true">2</span>Result, explained</li>' +
    '<li><span class="u2-tool-step-n" aria-hidden="true">3</span>Why this result</li>' +
    '<li><span class="u2-tool-step-n" aria-hidden="true">4</span>Keep going</li></ol>';
  return '<div class="u2-tool-frame" data-story="lead">' + io + exampleHTML + steps + '</div>\n';
}
function cheatsheetCrossLinksHTML(slug) {
  const links = cheatsheetCrossLinks(slug);
  const groups =
    crossLinkGroupHTML('Paired tools', links.tools) +
    crossLinkGroupHTML('Go deeper', links.article);
  return groups
    ? '\n      <section aria-label="Keep going" data-story="related"><h2>Keep going</h2>' + groups + '</section>\n'
    : '';
}

/** Resolved related links (graph + curated + overlay), shared by the
 *  related block and the U2 next-step ladder so both agree with React. */
function resolvedRelatedLinks(cluster, slug) {
  let links = [];
  try {
    links = getPseoGraph().linksById.get(`${cluster}:${slug}`) || [];
  } catch (e) {
    console.warn('pSEO link graph unavailable:', e.message);
    return [];
  }
  if (CLUSTER_SOURCE_PREFIX[cluster]) {
    links = mergeCuratedRelated(
      links, curatedLinksFor(INTERNAL_LINKS, CLUSTER_SOURCE_PREFIX[cluster] + slug + '/'));
  }
  const overlayRelated = HOWTO_ERRORS_LINKS.byPage[`${cluster}:${slug}`]?.related || [];
  for (const l of overlayRelated) {
    if (!links.some((x) => x.href === l.href)) {
      links = [...links, { cluster: l.cluster, slug: l.href, title: l.anchor, href: l.href }];
    }
  }
  return links;
}

/** U2 T2 next-step ladder HTML — identical rungs/markup to React. */
function u2LadderHTML(kind, cluster, slug) {
  const rungs = ladderRungsCompareHowto(kind, resolvedRelatedLinks(cluster, slug));
  return '<nav class="u2t2-ladder" data-story="ladder" aria-label="Next step, in order">' +
    '<p class="u2t2-kicker">Keep learning</p><h2>Next step, in order</h2><ol>' +
    rungs.map((r) =>
      '<li><a href="https://dataengineerhub.blog' + escapeHtmlAttrSSG(r.href) + '/">' +
      '<span><span class="u2t2-rung-title">' + escapeHtml(r.title) + '</span>' +
      '<span class="u2t2-rung-why">' + escapeHtml(r.why) + '</span></span>' +
      '<span class="u2t2-chip">' + escapeHtml(r.kind) + '</span></a></li>'
    ).join('') + '</ol></nav>';
}

/** Resolved related-links HTML: grouped, real-title anchors, no filler. */
function relatedLinksHTML(cluster, slug) {
  const links = resolvedRelatedLinks(cluster, slug);
  return groupLinks(links).map((group) =>
    '<div data-story="related"><h2 class="hybrid-related-h" style="color: #9C3A1A; font-size: 1.6rem; margin-top: 2.5rem; margin-bottom: 1rem;">' +
    // Detail v3: Articles first under "Read next — Articles" (groupLinks
    // already orders articles first; only the heading label changes).
    escapeHtml(group.cluster === 'articles' ? 'Read next \u2014 Articles' : group.heading) + '</h2><ul class="hybrid-related-list">' +
    group.links.map((l) =>
      '<li><a href="https://dataengineerhub.blog' + l.href + '" style="color:#B4441F;">' +
      escapeHtml(l.title) + '</a></li>'
    ).join('') + '</ul></div>'
  ).join('\n');
}

/**
 * Reference "Same topic, other dialects" strip (SSG parity with the React
 * PseoGuidePage strip, which crawlers do not see in static HTML): every
 * same-crossDialectKey sibling not already in the related block, anchored
 * with its full title. Copy/merge families have no crossDialectKey; their
 * 8 audited sibling edges ride in compareReferenceLinks.json extraLinks.
 */
function referenceCrossDialectHTML(guide, relatedHTML) {
  try {
    const records = loadFacetRecordsSSG('reference');
    const mine = records.find((r) => r.slug === guide.slug);
    const key = mine && mine.facets && mine.facets.crossDialectKey;
    if (!key) return '';
    const titles = {};
    loadJsonDirSSG('src/data/pseo/reference').forEach((g) => { titles[g.slug] = g.title; });
    const sibs = records.filter((r) => r.slug !== guide.slug && r.facets &&
      r.facets.crossDialectKey === key && titles[r.slug] &&
      !(relatedHTML || '').includes('/reference/' + r.slug + '/'));
    if (!sibs.length) return '';
    return '<div data-story="related"><h2 class="hybrid-related-h" style="color: #9C3A1A; font-size: 1.6rem; margin-top: 2.5rem; margin-bottom: 1rem;">Same topic, other dialects</h2>' +
      '<ul class="hybrid-related-list">' +
      sibs.map((r) => '<li><a href="https://dataengineerhub.blog/reference/' + r.slug +
        '/" style="color:#B4441F;">' + escapeHtml(titles[r.slug]) + '</a></li>').join('') + '</ul></div>';
  } catch (e) { return ''; }
}

function isNoindexRobots(robotsDirective) {
  return /noindex/i.test(String(robotsDirective || ''));
}

/** JSON-LD scripts, suppressed entirely on noindex pages. */
function schemaScriptsHTML(schemas, robotsDirective) {
  if (isNoindexRobots(robotsDirective)) return '';
  return (schemas || [])
    .filter(Boolean)
    .map((schema) => '    <script type="application/ld+json">\n    ' +
      escapeJsonForScript(schema) + '\n    </script>\n')
    .join('\n');
}

function authorBylineHTML(lastUpdated, extra) {
  return '<p class="hybrid-byline">By <a href="/about/" style="color:#B4441F;text-decoration:underline;text-underline-offset:2px;">' + escapeHtml(AUTHOR.name) + '</a>' +
    (lastUpdated ? ' &middot; Updated ' + escapeHtml(lastUpdated) : '') +
    (extra ? ' &middot; ' + escapeHtml(extra) : '') + '</p>\n';
}


// Jetpack Photon serves the original upload (2.8 MB for a typical hero) when
// only ?fit= is given. The hero renders at most ~700px wide, so request 1200px
// (covers 2x screens) at quality 80: ~270 KB instead of ~2.8 MB.
function optimizeHeroImageUrl(url) {
  if (!url || !/^https?:\/\/i\d\.wp\.com\//i.test(url)) return url;
  const base = url.split('?')[0];
  return `${base}?w=1200&quality=80&ssl=1`;
}

// Links to a sponsor or to a guest author's own product must not pass ranking
// credit. Matches the policy on /advertise (rel="sponsored nofollow").
function markPaidAndGuestLinks(html, { sponsored, guestHost }) {
  if (!html || (!sponsored && !guestHost)) return html;
  return html.replace(/<a\b([^>]*?)href=(["'])(https?:\/\/[^"']+)\2([^>]*)>/gi, (match, pre, q, href, post) => {
    let host = '';
    try { host = new URL(href).hostname.replace(/^www\./, ''); } catch { return match; }
    if (host === 'dataengineerhub.blog' || host.endsWith('.dataengineerhub.blog')) return match;
    if (!sponsored && host !== guestHost) return match;
    if (/\brel=/i.test(`${pre}${post}`)) {
      return match.replace(/\brel=(["'])([^"']*)\1/i, (m, qq, val) => {
        const set = new Set(val.split(/\s+/).filter(Boolean));
        set.add('sponsored'); set.add('nofollow');
        return `rel=${qq}${[...set].join(' ')}${qq}`;
      });
    }
    return `<a${pre}href=${q}${href}${q}${post} rel="sponsored nofollow">`;
  });
}

// ============================================================================
// Phase 3 scrollytelling — static stacked story (owner non-blocking
// contract). Full chapters + stage data ship in SSG HTML as static figures
// in reading order: SEO, no-JS, reader mode and print get the complete
// story; the React engine only enhances it. Chapter headings are styled
// <p>, never h2/h3, so the TOC stays clean. Stage vocabulary is closed
// (table | kpi | bars) and every field is escaped. Missing/malformed
// story data or a missing anchor heading degrades to the plain article
// with a build WARNING — it never breaks the deploy.
// ============================================================================
const SCROLLY_STAGE_TYPES = new Set(['table', 'kpi', 'bars']);

function loadScrollyStory(slug) {
  const meta = getScrollyMeta(slug);
  if (!meta) return null;
  try {
    const raw = fs.readFileSync(
      path.join(__dirname, '..', 'src', 'data', 'scrolly', `${slug}.json`),
      'utf-8'
    );
    const story = JSON.parse(raw);
    const valid =
      story &&
      Array.isArray(story.chapters) &&
      story.chapters.length >= 2 &&
      story.chapters.every(
        (chapter) =>
          chapter &&
          typeof chapter.heading === 'string' &&
          Array.isArray(chapter.body) &&
          chapter.stage &&
          SCROLLY_STAGE_TYPES.has(chapter.stage.type)
      );
    if (!valid) {
      console.warn(`⚠️ [scrolly] malformed story data for ${slug}; publishing plain article`);
      return null;
    }
    return story;
  } catch (err) {
    console.warn(`⚠️ [scrolly] story data unreadable for ${slug} (${err.message}); publishing plain article`);
    return null;
  }
}

function renderScrollyStageStatic(stage) {
  const esc = (value) => escapeHtml(String(value ?? ''));
  let inner = '';
  if (stage.title) inner += `<p class="ds-stage-title">${esc(stage.title)}</p>`;
  if (stage.type === 'table') {
    const columns = Array.isArray(stage.columns) ? stage.columns : [];
    const rows = Array.isArray(stage.rows) ? stage.rows : [];
    inner += '<table class="ds-table"><thead><tr>'
      + columns.map((column) => `<th scope="col">${esc(column)}</th>`).join('')
      + '</tr></thead><tbody>'
      + rows.map((row) => {
          const cells = Array.isArray(row.cells) ? row.cells : [];
          return `<tr${row.flag ? ` class="ds-row-${esc(row.flag)}"` : ''}>`
            + cells.map((cell, j) => `<td>${esc(cell)}${j === 0 && row.flag && row.note
                ? `<span class="ds-flag ds-flag-${esc(row.flag)}">${esc(row.note)}</span>`
                : ''}</td>`).join('')
            + '</tr>';
        }).join('')
      + '</tbody></table>';
    if (stage.footer) inner += `<p class="ds-stage-footer">${esc(stage.footer)}</p>`;
  } else if (stage.type === 'kpi') {
    const items = Array.isArray(stage.items) ? stage.items : [];
    inner += '<div class="ds-kpis">'
      + items.map((item) => `<div class="ds-kpi ds-kpi-${esc(item.verdict || 'neutral')}">`
          + `<p class="ds-kpi-label">${esc(item.label)}</p>`
          + `<p class="ds-kpi-value">${esc(item.display ?? item.value)}</p>`
          + (item.truth != null
            ? `<p class="ds-kpi-truth">truth: ${esc(item.truth)}${item.verdict === 'wrong' ? '' : ' ✓'}</p>`
            : '')
          + '</div>').join('')
      + '</div>';
  } else if (stage.type === 'bars') {
    const items = Array.isArray(stage.items) ? stage.items : [];
    const max = typeof stage.max === 'number' && stage.max > 0
      ? stage.max
      : Math.max(...items.map((item) => Number(item.value) || 0), 1);
    inner += '<div class="ds-bars">'
      + items.map((item) => {
          const pct = Math.max(0, Math.min(100, ((Number(item.value) || 0) / max) * 100));
          return `<div class="ds-bar-row ds-bar-${esc(item.verdict || 'neutral')}">`
            + `<div class="ds-bar-head"><span>${esc(item.label)}</span>`
            + `<span class="ds-bar-value">${esc(item.display ?? item.value)}</span></div>`
            + `<div class="ds-bar-track" aria-hidden="true"><div class="ds-bar-fill" style="width:${pct}%"></div></div>`
            + '</div>';
        }).join('')
      + '</div>';
  }
  if (stage.caption) inner += `<figcaption class="ds-stage-caption">${esc(stage.caption)}</figcaption>`;
  return inner;
}

function renderStaticScrolly(story) {
  const esc = (value) => escapeHtml(String(value ?? ''));
  const chapters = story.chapters;
  const dots = chapters.map((chapter, i) =>
    `<a class="ds-dot" href="#ds-${esc(story.slug)}-ch-${i + 1}"${i === 0 ? ' aria-current="true"' : ''} aria-label="Chapter ${i + 1}: ${esc(chapter.heading)}"><i aria-hidden="true"></i></a>`
  ).join('');
  const body = chapters.map((chapter, i) =>
    `<div class="ds-chapter" id="ds-${esc(story.slug)}-ch-${i + 1}" data-ds-index="${i}" style="grid-row:${i + 1};--ds-i:${i}">`
    + `<p class="ds-chapter-kicker">Chapter ${i + 1} of ${chapters.length}</p>`
    + `<p class="ds-chapter-heading">${esc(chapter.heading)}</p>`
    + chapter.body.map((paragraph) => `<p class="ds-body">${esc(paragraph)}</p>`).join('')
    + '</div>'
    + `<figure class="ds-stage" data-ds-index="${i}" style="grid-row:${i + 1};z-index:${20 + i};--ds-i:${i}">`
    + renderScrollyStageStatic(chapter.stage)
    + '</figure>'
  ).join('');
  // Inline the engine stylesheet (flagship page only) so the static
  // worked example
  // is styled and geometry-reserved at first paint, before any JS. The
  // React chunk carries the same file; one source, no drift.
  let styleTag = '';
  try {
    const css = fs.readFileSync(
      path.join(__dirname, '..', 'src', 'components', 'scrolly', 'scrolly.css'),
      'utf-8'
    );
    styleTag = `<style data-scrolly-css>${css}</style>`;
  } catch (err) {
    console.warn(`⚠️ [scrolly] scrolly.css unreadable (${err.message}); static worked example ships unstyled`);
  }
  return styleTag
    + `<section class="deh-scrolly ds-read" data-scrolly-story="${esc(story.slug)}" aria-label="${esc(story.title || 'Interactive worked example')}">`
    + '<header class="ds-head">'
    + (story.kicker ? `<p class="ds-kicker">${esc(story.kicker)}</p>` : '')
    + (story.title ? `<p class="ds-title">${esc(story.title)}</p>` : '')
    + (story.standfirst ? `<p class="ds-standfirst">${esc(story.standfirst)}</p>` : '')
    + '<div class="ds-mode" role="group" aria-label="Reading mode"><button type="button" data-auto-mode="read" aria-pressed="true" class="is-on">▤ Read</button><button type="button" data-living-diagram-toggle aria-pressed="false">◈ Diagram</button><span class="ds-mode-hint">Inline stages · nothing pinned</span></div>'
    // Parser boot flip (flagship equivalent of the regular shell
    // script): Diagram pressed in the first frame the bar paints
    // on a ?diagram=1 deeplink, host unhidden/reserved before the
    // chapters parse. Idempotent; no-op without deh-boot-diagram.
    + DIAGRAM_BOOT_SCRIPT_HTML
    + '</header>'
    + '<section class="living-diagram-host" data-living-diagram-host hidden aria-label="Living diagram"></section>'
    + DIAGRAM_BOOT_SCRIPT_HTML
    + `<nav class="ds-dots" aria-label="Worked-example chapters">${dots}<span class="ds-progress-label">${chapters.length} chapters</span></nav>`
    + `<div class="ds-grid">${body}</div>`
    + '</section>';
}

function injectStaticScrolly(html, slug, story) {
  try {
    if (!html || !story) return html;
    if (html.includes('data-scrolly-story')) return html;
    const meta = getScrollyMeta(slug);
    if (!meta) return html;
    const headingPattern = /<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/gi;
    let match;
    while ((match = headingPattern.exec(html)) !== null) {
      const text = decodeHtmlEntities(match[1].replace(/<[^>]+>/g, ''))
        .replace(/\s+/g, ' ')
        .trim();
      if (text === meta.anchorHeading) {
        const cut = match.index + match[0].length;
        return html.slice(0, cut) + renderStaticScrolly(story) + html.slice(cut);
      }
    }
    console.warn(`⚠️ [scrolly] anchor heading "${meta.anchorHeading}" not found in ${slug}; publishing plain article`);
    return html;
  } catch (err) {
    console.warn(`⚠️ [scrolly] inject failed for ${slug} (${err.message}); publishing plain article`);
    return html;
  }
}

// ============================================================================
// Option C Magazine helpers — REPLICATED verbatim from src/pages/
// ArticlePage.jsx (resolveStandfirst / applyMagazineBody; that file is
// JSX + @/ aliases, so the generator cannot import it). Keep in sync:
// SSG first paint and the React swap must dedupe the standfirst and
// tag mag-lede/mag-pull identically or the article visibly reflows.
// ============================================================================
const MAG_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“',
  mdash: '—', ndash: '–', hellip: '…', middot: '·',
};
const magazinePlainText = (html) => String(html || '')
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
  .replace(/&([a-z]+);/gi, (m, name) => MAG_ENTITIES[name.toLowerCase()] ?? m)
  .replace(/\s+/g, ' ')
  .trim();

// Word-level normal form for prefix comparison: case, punctuation,
// curly quotes and dash variants must not defeat the dedupe.
const magazineNorm = (text) => String(text || '')
  .toLowerCase()
  .replace(/[‘’]/g, "'")
  .replace(/[“”]/g, '"')
  .replace(/[—–]/g, '-')
  .replace(/[^a-z0-9]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

// First narrative paragraphs of the body (skips chapter kickers, TL;DR
// labels, code ledes and spacers) — what an auto-excerpt duplicates.
function magazineFirstParagraphs(html, limit = 3) {
  const out = [];
  const pRe = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  let m;
  while ((m = pRe.exec(String(html || ''))) !== null && out.length < limit) {
    const cls = (m[1].match(/\bclass\s*=\s*["']([^"']*)["']/i) || [])[1] || '';
    if (/(article-chapter-kicker|article-code-lede|article-tldr-kicker|\btldr\b)/i.test(cls)) continue;
    const text = magazinePlainText(m[2]);
    if (text.length < 20) continue;
    if (/^(tl;?dr|key takeaways?|summary)\b[:.]?\s*$/i.test(text)) continue;
    out.push(text);
  }
  return out;
}

function resolveStandfirst(excerptHtml, bodyHtml) {
  let text = magazinePlainText(excerptHtml);
  if (!text) return '';
  const hadEllipsis = /(?:\[…\]|\[\.\.\.\]|\.\.\.|…)\s*$/.test(text);
  text = text.replace(/\s*(?:\[…\]|\[\.\.\.\]|\.\.\.|…)\s*$/, '').trim();
  if (!text) return '';

  const normExcerpt = magazineNorm(text);
  if (!normExcerpt) return '';
  const firstParas = magazineFirstParagraphs(bodyHtml);
  const candidates = [...firstParas, firstParas.join(' ')];
  for (const para of candidates) {
    const normPara = magazineNorm(para);
    if (!normPara) continue;
    // Excerpt is ¶1, ¶1 truncated, or ¶1 is contained in the excerpt.
    if (normPara.startsWith(normExcerpt) || normExcerpt.startsWith(normPara) || (normPara.length >= 60 && normExcerpt.includes(normPara))) return '';
    // Near-duplicate with small edits (shortcode removal etc.): long
    // common prefix covering most of the shorter text.
    let common = 0;
    const max = Math.min(normExcerpt.length, normPara.length);
    while (common < max && normExcerpt[common] === normPara[common]) common += 1;
    if (common >= 60 && common >= max * 0.7) return '';
  }

  // Distinct copy. A truncated distinct excerpt keeps only complete
  // sentences; if none survive, drop it rather than show a fragment.
  if ((hadEllipsis || text.length > 280) && !/[.!?]["”']?$/.test(text)) {
    const cut = Math.max(text.lastIndexOf('. '), text.lastIndexOf('! '), text.lastIndexOf('? '));
    text = cut >= 32 ? text.slice(0, cut + 1).trim() : '';
    if (!text) return '';
  }
  // Cap a wall of deck copy at a sentence boundary, never mid-sentence.
  if (text.length > 420) {
    const window = text.slice(0, 421);
    const cut = Math.max(window.lastIndexOf('. '), window.lastIndexOf('! '), window.lastIndexOf('? '));
    if (cut >= 160) text = window.slice(0, cut + 1).trim();
  }
  return text;
}

// Lede + pull-quote annotation on the body HTML string. Narrative-safe:
// the drop cap lands only when the article literally opens with a
// prose paragraph — code/list/quote/number/heading/TL;DR openings get
// no lede at all. Pull quotes are existing short blockquotes only,
// verbatim; nothing is lifted from body text or invented.
function applyMagazineBody(html) {
  if (!html || typeof html !== 'string') return html || '';
  let out = html;

  if (!/\bmag-lede\b/.test(out)) {
    let rest = out;
    let skipped = 0;
    // Skip leading spacers, chapter kickers and TL;DR label paragraphs.
    for (;;) {
      const lead = rest.match(/^\s*(?:<!--[\s\S]*?-->\s*)?/);
      const at = lead ? lead[0].length : 0;
      const p = rest.slice(at).match(/^<p\b([^>]*)>([\s\S]*?)<\/p>/i);
      if (!p) { rest = rest.slice(at); skipped += at; break; }
      const cls = (p[1].match(/\bclass\s*=\s*["']([^"']*)["']/i) || [])[1] || '';
      const text = magazinePlainText(p[2]);
      const skippable = /(article-chapter-kicker|article-code-lede|\btldr\b)/i.test(cls)
        || text.length < 20
        || /^(tl;?dr|key takeaways?|summary)\b/i.test(text);
      if (!skippable) { rest = rest.slice(at); skipped += at; break; }
      // A kicker is followed by its H2: heading opening, no lede.
      if (/article-chapter-kicker/i.test(cls)) { rest = ''; break; }
      skipped += at + p[0].length;
      rest = rest.slice(at + p[0].length);
    }
    const first = rest.match(/^<p\b([^>]*)>([\s\S]*?)<\/p>/i);
    if (first) {
      const cls = (first[1].match(/\bclass\s*=\s*["']([^"']*)["']/i) || [])[1] || '';
      const inner = first[2].trim();
      const text = magazinePlainText(inner);
      const narrative = text.length >= 80
        && !/(tldr|kicker|lede|callout|disclosure)/i.test(cls)
        && !/^<(a|code|img|strong|b)\b/i.test(inner)
        && !/^[0-9"“”'‘’#•·$€£(]/.test(text)
        && !/^(tl;?dr|key takeaways?|summary|note|warning|update)\b[:.]/i.test(text);
      if (narrative) {
        const openTag = /\bclass\s*=\s*["']/.test(first[1])
          ? `<p${first[1].replace(/\bclass\s*=\s*(["'])([^"']*)\1/i, (_, q, c) => `class=${q}${c} mag-lede${q}`)}>`
          : `<p${first[1]} class="mag-lede">`;
        out = out.slice(0, skipped) + openTag + first[2] + '</p>' + rest.slice(first[0].length);
      }
    }
  }

  out = out.replace(/<blockquote\b([^>]*)>([\s\S]*?)<\/blockquote>/gi, (whole, attrs, inner) => {
    if (/\bmag-pull\b/.test(attrs)) return whole;
    if (/<(blockquote|pre|code|table|ul|ol|figure|img)\b/i.test(inner)) return whole;
    const text = magazinePlainText(inner);
    if (text.length < 40 || text.length > 340) return whole;
    const openTag = /\bclass\s*=\s*["']/.test(attrs)
      ? `<blockquote${attrs.replace(/\bclass\s*=\s*(["'])([^"']*)\1/i, (_, q, c) => `class=${q}${c} mag-pull${q}`)}>`
      : `<blockquote${attrs} class="mag-pull">`;
    return `${openTag}${inner}</blockquote>`;
  });

  return out;
}

function generateFullArticleHTML(pageData, bundleFiles, relatedArticles = []) {
  const { id: postId, title: rawTitle, headline: rawHeadline, description: rawDescription, path: pagePath, fullContent = '', slug, date: postDate, modified: postModified, dateGmt: postDateGmt, modifiedGmt: postModifiedGmt, featuredImage, categoryNames = [], tagNames = [], authorName = 'Sainath Reddy', authorData = null, seedOnly = false, isAnnouncement = false } = pageData;
  const { jsFile, cssFile, modulePreloadHtml = '' } = bundleFiles;

  // 🛡️ Sanitize user-supplied strings from WordPress
  // WordPress REST API returns pre-encoded entities in rendered fields —
  // decode first, then re-encode to prevent double-encoding.
  const title = escapeHtml(fitLongTitle(decodeHtmlEntities(rawTitle)));
  // Visible headline matches the WordPress title React renders; <title> may use an SEO override.
  const headline = escapeHtml(decodeHtmlEntities(rawHeadline || rawTitle));
  const description = escapeHtml(truncateMetaDescription(decodeHtmlEntities(rawDescription)));
  const titleJsonLd = escapeJsonLd(decodeHtmlEntities(rawTitle));
  // Schema headline must match the visible H1, not the SEO <title> override.
  const headlineJsonLd = escapeJsonLd(decodeHtmlEntities(rawHeadline || rawTitle));
  const descriptionJsonLd = escapeJsonLd(truncateMetaDescription(decodeHtmlEntities(rawDescription)));

  // 🔥 CRITICAL: Use relative paths from article subdirectory
  pagePath.split('/').filter(Boolean).length;
  // Root-absolute: the page is served from its own directory, so ../../ paths
  // are fragile (they break if the page is ever served at another depth).
  const relativePrefix = '/';

  // Remove leading slash and prepend relative prefix
  const productionJsFile = jsFile;
  const productionCssFile = cssFile;
  // Convert absolute modulepreload paths to relative
  const relativeModulePreload = modulePreloadHtml.replace(/href="\/assets\//g, `href="${relativePrefix}assets/`);

  // Fallback date only. Never stamp build time or random hashes into the HTML:
  // unchanged pages must stay byte-identical so the FTP deploy skips them.
  const buildTimestamp = new Date().toISOString();

  // Ensure dateModified is never before datePublished (Google flags this)
  const effectivePublished = postDate || buildTimestamp;
  let effectiveModified = postModified || postDate || buildTimestamp;
  if (effectiveModified < effectivePublished) {
    effectiveModified = effectivePublished;
  }
  // Same moments, with an explicit offset, for schema and og meta.
  // Seed-only posts store IST wall-clock in both date and date_gmt; label
  // the offset explicitly instead of emitting a future-dated Z timestamp.
  const schemaPublished = seedOnly && postDate ? `${effectivePublished}+05:30` : postDate ? withUtcOffset(effectivePublished, postDateGmt) : effectivePublished;
  const schemaModified = seedOnly && postModified ? `${effectiveModified}+05:30` : postModified ? withUtcOffset(effectiveModified, postModifiedGmt) : effectiveModified;

  // 🖼️ Process images to make them absolute
  // Published copies of some drafts link to the public GitHub repo; keep readers on the site.
  let absoluteContent = rewriteRepoDraftLinks(makeImagesAbsolute(fullContent), slug);
  // Repoint internal links at canonical URLs instead of relying on the
  // 301 (audit 24 Dec 2026: 7 legacy slugs still linked from 29 pages).
  // WordPress bodies mostly carry the absolute no-slash form, which the
  // old slash-only rewrite missed. Quote-terminated variants only, so a
  // legacy slug that prefixes a longer slug is never partially rewritten.
  for (const [oldPath, newPath] of Object.entries(OLD_SLUG_REDIRECTS)) {
    for (const quote of ['"', "'"]) {
      for (const prefix of ['https://dataengineerhub.blog', 'http://dataengineerhub.blog', '']) {
        for (const suffix of ['/', '']) {
          absoluteContent = absoluteContent
            .split(`href=${quote}${prefix}${oldPath}${suffix}${quote}`)
            .join(`href=${quote}${newPath}${quote}`);
        }
      }
    }
  }

  // 📑 Normalize heading hierarchy (h3→h2 etc. when h2 is missing)
  let processedContent = normalizeHeadings(absoluteContent);
  processedContent = decodeTypographicEntities(processedContent);

  // Content patches run before takeaways/FAQ extraction so refreshed
  // sections (e.g. replaced Key Takeaways, appended FAQ) are what the
  // template elevates into boxes and schema — not the stale originals.
  // Owner-written content patches (src/data/contentPatches.json), applied outside WordPress.
  if (!isAnnouncement && CONTENT_PATCHES[slug]) {
    for (const r of reportPatches(processedContent, slug, CONTENT_PATCHES)) {
      if (!r.applied && r.reason !== 'already applied') {
        console.warn(`⚠️  content patch ${slug}#${r.id} (${r.op}) skipped: ${r.reason}`);
      }
    }
    processedContent = applyContentPatches(processedContent, slug, CONTENT_PATCHES);
  }


  // Elevate TL;DR / Key Takeaways into a single .key-takeaways box (speakable)
  // and strip that section from the body so crawlers do not see it twice.
  const takeawaysAnalysis = analyzeKeyTakeaways(processedContent, { isAnnouncement, preserveOverflow: true });
  const elevateTakeaways = !isAnnouncement && isElevatedTakeawaysSource(takeawaysAnalysis.source);
  processedContent = elevateTakeaways ? takeawaysAnalysis.html : processedContent;
  const faqAnalysis = isAnnouncement ? { source: 'none', items: [], html: processedContent } : analyzeArticleFaqs(processedContent);
  if (faqAnalysis.source === 'section') {
    processedContent = faqAnalysis.html;
  }
  const articleFaqs = faqAnalysis.items;
  const articleFaqHtml = renderArticleFaqHtml(articleFaqs);
  const takeawaysTitle = takeawaysAnalysis.label || 'TL;DR';
  const keyTakeawaysHtml = elevateTakeaways && takeawaysAnalysis.items.length > 0
    ? `<aside class="key-takeaways article-tldr u2-pullquote article-tldr--magazine"${takeawaysAnalysis.truncated ? ' data-truncated="true"' : ''} aria-label="${escapeHtml(takeawaysTitle)}">
        <p class="article-tldr-kicker">${escapeHtml(takeawaysTitle)}</p>
        <ul${takeawaysAnalysis.items.length >= 3 ? ' class="u2-takeaways-grid"' : ''}>
          ${takeawaysAnalysis.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('\n          ')}
        </ul>
      </aside>`
    : '';

  // 🔗 Inject internal links so crawlers see cross-article links in static HTML
  if (!isAnnouncement) {
    processedContent = injectInternalLinksSSG(processedContent, slug);
    processedContent = injectArticleContextualLinks(processedContent, slug);
  }
  processedContent = normalizeArticleLinks(processedContent, globalPostSlugs);

  // Tool deep links (19 Dec 2026): same "Try it in the tool" block the
  // React article page renders, baked into static HTML so crawlers see
  // article -> tool links with the example prefilled (?ex=&from=).
  {
    const toolLinks = isAnnouncement ? [] : toolsForArticle(slug);
    // Audit map: tools the registry never covered (plain ?from= link,
    // no curated preset yet) + paired cheat sheets, phase-filtered.
    const cross = isAnnouncement ? { tools: [], cheatsheets: [] } : articleCrossLinks(slug);
    const covered = new Set(toolLinks.map((item) => item.toolSlug));
    const extraTools = cross.tools.filter(
      (t) => !covered.has(t.href.replace(/^\/tools\//, '').replace(/\/$/, ''))
    );
    if ((toolLinks.length || extraTools.length) && !processedContent.includes('deh-tool-deep-links')) {
      const items = [
        ...toolLinks.map((item) => {
          const title = TOOL_CATALOG.find((tool) => tool.slug === item.toolSlug)?.title || item.toolSlug;
          const label = item.label ? `${title} — ${item.label}` : title;
          const blurb = item.blurb ? ` ${escapeHtml(item.blurb)} Opens prefilled, free, in your browser.` : '';
          return `<li><a href="${escapeHtmlAttrSSG(item.href)}">${escapeHtml(label)}</a>${blurb}</li>`;
        }),
        ...extraTools.map((item) =>
          `<li><a href="${escapeHtmlAttrSSG(item.href)}?from=${slug}">${escapeHtml(item.anchor)}</a> Free, in your browser — nothing uploaded.</li>`
        ),
      ].join('\n');
      processedContent += `\n<section class="deh-tool-deep-links" aria-label="Try it in the tool"><h2>Try it in the tool</h2><ul>\n${items}\n</ul></section>`;
    }
    if (cross.cheatsheets.length && !processedContent.includes('deh-cheatsheet-links')) {
      const items = cross.cheatsheets.map((item) =>
        `<li><a href="${escapeHtmlAttrSSG(item.href)}">${escapeHtml(item.anchor)}</a></li>`
      ).join('\n');
      processedContent += `\n<section class="deh-cheatsheet-links" aria-label="Keep the reference open"><h2>Keep the reference open</h2><ul>\n${items}\n</ul></section>`;
    }
  }

  // Heading permalinks arrive from WordPress as empty <a href="#id"></a>; crawlers flag them
  // as links with no anchor text. They are invisible, so drop them.
  processedContent = processedContent.replace(/<a\s+href="#[^"]*"\s*><\/a>/gi, '');
  // An editor pasted an image alt text into a link field, giving hrefs like
  // "http://Visual comparison of ...". Unwrap any link whose URL contains whitespace.
  processedContent = processedContent.replace(
    /<a\s+[^>]*href="https?:\/\/[^"\s]*\s[^"]*"[^>]*>([\s\S]*?)<\/a>/gi,
    '$1'
  );

  // ðŸ“‘ Extract headings for Table of Contents and inject anchor IDs
  const tocHeadings = [];
  const seenSlugs = new Set();
  processedContent = processedContent.replace(
    /<(h[23])([^>]*)>([\s\S]*?)<\/\1>/gi,
    (match, tag, attrs, inner) => {
      const text = decodeHtmlEntities(inner.replace(/<[^>]+>/g, '')).trim();
      if (!text || text.length < 3) return match;
      
      const idMatch = attrs.match(/id\s*=\s*['"]([^'"]+)['"]/i);
      let slug;
      if (idMatch) {
        slug = idMatch[1];
      } else {
        // Generate unique slug
        let baseSlug = text.toLowerCase()
          .replace(/[^a-z0-9\s-]/g, '')
          .replace(/\s+/g, '-')
          .replace(/-+/g, '-')
          .substring(0, 60);
        slug = baseSlug;
        let counter = 2;
        while (seenSlugs.has(slug)) { slug = baseSlug + '-' + counter++; }
        seenSlugs.add(slug);
      }
      tocHeadings.push({ tag: tag.toLowerCase(), text, slug });
      
      if (idMatch) return match; // already has id
      return `<${tag}${attrs} id="${slug}">${inner}</${tag}>`;
    }
  );
  let tocHtml = tocHeadings.length >= 3 ? (() => {
    let html = '        <nav class="article-toc" aria-label="Table of Contents">\n';
    html += '          <details open>\n';
    html += '            <summary>Table of Contents</summary>\n';
    html += '            <ul>\n';
    for (const h of tocHeadings) {
      const indent = h.tag === 'h3' ? '                ' : '              ';
      const cls = h.tag === 'h3' ? ' class="toc-sub"' : '';
      html += `${indent}<li${cls}><a href="#${h.slug}">${escapeHtml(h.text)}</a></li>\n`;
    }
    html += '            </ul>\n';
    html += '          </details>\n';
    html += '        </nav>\n';
    return html;
  })() : '';

  // ðŸ–¼ï¸ Determine OG image: use featured image or fallback to default
  // og:image must be a raster scrapers render, on the main domain:
  // SVG and app-subdomain featured images fall back to the site card.
  const ogImageUrl = (featuredImage && !/\.svg(\?|$)/i.test(featuredImage) && !featuredImage.includes('app.dataengineerhub.blog'))
    ? featuredImage
    : 'https://dataengineerhub.blog/og-image.jpg';

  // Static body is the full WordPress article, identical to what React
  // renders. Never trim or rewrite it for crawlers: that is cloaking.
  let crawlerBody = sanitizeWordPressHTML(processedContent);
  // Interactive-diagram static fallback (src/data/articleDiagrams.js): our own
  // trusted figure, inserted after sanitizing so crawlers/no-JS readers get a
  // readable diagram. React cuts this figure out and mounts the interactive
  // version in its place (splitArticleHtmlAtDiagram).
  const diagramSpec = isAnnouncement ? null : getArticleDiagram(slug);
  if (diagramSpec) {
    crawlerBody = injectStaticDiagram(crawlerBody, diagramSpec);
  }
  // Phase 3 scrollytelling static story (registry opt-in, flagship only).
  // pageData.scrollyStory carries the parsed JSON so the incremental cache
  // hash covers story edits; inject is try/catch-wrapped and degrades to
  // the plain article on any failure. Kill switch off = meta null = no-op.
  if (!isAnnouncement && pageData.scrollyStory) {
    crawlerBody = injectStaticScrolly(crawlerBody, slug, pageData.scrollyStory);
  }
  const isSiteOwner = (authorName || 'Sainath Reddy') === 'Sainath Reddy';
  let guestHost = '';
  try { guestHost = !isSiteOwner && authorData?.website ? new URL(authorData.website).hostname.replace(/^www\./, '') : ''; } catch { guestHost = ''; }
  const isSponsoredTaggedEarly = tagNames.some((t) => String(t).toLowerCase() === 'sponsored');
  if (!isAnnouncement && !isSponsoredTaggedEarly && !isSiteOwner) {
    // Guest article (unpaid editorial): strip spam outbound links and
    // nofollow every surviving external link; author-own-site links
    // also get sponsored (commercial self-promotion). React applies
    // the identical transform (guestLinkPolicy).
    crawlerBody = cleanGuestArticleLinks(crawlerBody, { authorHost: guestHost });
  } else {
    crawlerBody = markPaidAndGuestLinks(crawlerBody, {
      // Announcements are paid placements: every outbound link is
      // rel="sponsored nofollow" (the /advertise promise), tag or no tag.
      sponsored: isAnnouncement || isSponsoredTaggedEarly,
      guestHost: isAnnouncement ? '' : guestHost,
    });
  }
  // A guest post that links to the guest's own site gets a disclosure line above the body.
  const guestPromo = isAnnouncement ? '' : guestPromoHost({ isOwner: isSiteOwner, authorWebsite: authorData?.website, html: crawlerBody });
  const isSponsoredTagged = tagNames.some((t) => String(t).toLowerCase() === 'sponsored');
  const announcementIsAffiliate = isAnnouncement && /[?&](aff|ref)=/i.test(crawlerBody);

  // Reading time uses the full tutorial (code included). Robots / schema use
  // prose-only words so a 2,000-token SQL dump cannot pad a thin page.
  const readingWordCount = countPlainWords(processedContent || '');
  const articleWordCount = countIndexableWords(
    crawlerBody,
    faqAnalysis.source === 'section'
      ? articleFaqs.flatMap((item) => [item.question, item.answer])
      : []
  );
  const articleRobotsDirective = isExcludedArticleSlug(slug) ? ADSENSE_REVIEW_ROBOTS : robotsForWordCount(articleWordCount, pagePath);
  crawlerBody = enhanceArticleCodeBlocks(crawlerBody);

  // H2 story spine (Layer A kickers in-body + Layer B beats replacing
  // the TOC strip above). Same extractor as React; a registered story
  // marks its anchor chapter with the worked-example chip instead
  // of the deleted flagship signpost. Kill switch off / announcements /
  // <MIN_CHAPTERS chapters = plain article with the legacy TOC.
  let magazineApplied = false;
  if (ARTICLE_STORY_ENABLED && !isAnnouncement) {
    try {
      const scrollyMeta = getScrollyMeta(slug);
      const interactive = scrollyMeta
        ? { anchorHeading: scrollyMeta.anchorHeading, href: `#ds-${scrollyMeta.slug}`, title: scrollyMeta.title }
        : null;
      const chapters = extractArticleChapters(crawlerBody, { interactive });
      if (chapters.length >= MIN_CHAPTERS) {
        crawlerBody = injectChapterKickers(crawlerBody, { interactive });
        tocHtml = renderStoryBeatsHtml(chapters) || tocHtml;
        // Read + Diagram shell (every article): mode bar + diagram
        // host at the start of the body + inline-stage artifacts,
        // same extractor/order as React so hydration re-derives the
        // identical shell (idempotent, never doubled). Registered
        // mini/flagship yields; sponsored-tagged posts stay plain
        // (announcements never enter this block). The shell
        // supersedes the beats strip.
        if (!isSponsoredTagged) {
          const auto = applyAutoStory(crawlerBody, {
            registeredStory: !!scrollyMeta,
            interactive,
          });
          if (auto.shellHtml) {
            // Magazine annotation on the body only, before the shell is
            // prepended — React applies it to autoStory.html with the
            // shell as a separate grid child; tagging the combined
            // string would miss the lede and could tag shell clones.
            crawlerBody = auto.shellHtml + DIAGRAM_BOOT_SCRIPT_HTML + applyMagazineBody(auto.html);
            magazineApplied = true;
            tocHtml = '';
          }
        }
      }
    } catch (err) {
      console.warn(`⚠️ [story-spine] inject failed for ${slug} (${err.message}); publishing plain article`);
    }
  }
  // Magazine lede/pull-quote annotation (announcements included, same
  // as React's announcementHtml). Class-only; idempotent.
  if (!magazineApplied) crawlerBody = applyMagazineBody(crawlerBody);

  // ðŸ“– Reading time + formatted publish date for visible byline
  const readingTime = Math.max(1, Math.ceil(readingWordCount / 250));
  const publishDateObj = new Date(effectivePublished);
  const formattedDate = publishDateObj.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  // Same rule as ArticlePage.jsx: show "Updated" only when the modified date
  // falls on a different day than the publish date. WordPress stamps a
  // modified time seconds after publish, which must not read as an update.
  const modifiedDateObj = new Date(effectiveModified);
  const formattedModified = modifiedDateObj.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  const wasUpdated = modifiedDateObj > publishDateObj && formattedModified !== formattedDate;
  const heroHtml = featuredImage
    ? `<div class="article-hero"><img src="${escapeHtml(optimizeHeroImageUrl(featuredImage))}" alt="${title}" width="1200" height="675" fetchpriority="high" decoding="async" /></div>`
    : '';
  // Magazine standfirst: distinct authored deck only. rawDescription is
  // the same string React cold-loads as post.excerpt (bootstrapJson),
  // deduped against the takeaways-stripped body exactly as ArticlePage
  // dedupes against processedHtml; '' = excerpt duplicates body ¶1, so
  // no standfirst is emitted (meta description still carries it).
  const standfirst = resolveStandfirst(rawDescription, processedContent);
  const magCategory = (categoryNames && categoryNames[0]) || '';
  const magCategorySlug = magCategory.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const magKickerHtml = `<p class="kicker mag-kicker">${magCategory && !isAnnouncement
    ? `<a href="/category/${magCategorySlug}/">${escapeHtml(magCategory)}</a>`
    : `<span>${escapeHtml(magCategory || 'Uncategorized')}</span>`}<span class="text-ink-faint"> · ${readingTime} min read</span></p>`;
  // Resolve author data: prefer passed-in authorData, fallback to Sainath defaults
  const resolvedAuthorName = authorName || 'Sainath Reddy';
  const resolvedAuthorData = authorData || {
    name: resolvedAuthorName,
    bio: '',
    avatarUrl: '',
    website: 'https://dataengineerhub.blog/about',
    slug: '',
    role: resolvedAuthorName === 'Sainath Reddy' ? 'Founder & Owner' : 'Guest Author',
  };

  const authorCard = authorCardModel({
    ...(resolvedAuthorData || {}),
    name: resolvedAuthorName,
  });
  const authorCardHtml = !isAnnouncement && authorCard ? `
          <section class="author-bio" aria-label="About the author">
            <div class="author-card">
              <div class="author-card-main">
                ${authorCard.avatarUrl
                  ? `<img src="${escapeHtml(authorCard.avatarUrl)}" alt="${escapeHtml(authorCard.displayName)}" width="56" height="56" loading="lazy" class="author-card-photo" />`
                  : `<span class="author-card-initials" aria-hidden="true">${escapeHtml(authorCard.initials)}</span>`}
                <div class="author-card-body">
                  <h2 class="author-card-name">${authorCard.isOwner ? `<a href="/about/">${escapeHtml(authorCard.displayName)}</a>` : escapeHtml(authorCard.displayName)}</h2>
                  <p class="author-card-role">${escapeHtml(authorCard.roleLine)}</p>
                  ${authorCard.bio ? `<p class="author-card-bio">${escapeHtml(authorCard.bio)}</p>` : ''}
                  <ul class="author-card-links">
                    ${authorCard.links.map((link) => `<li><a href="${escapeHtml(link.href)}"${link.external ? ` target="_blank" rel="${isFirstPartyFollowHref(link.href) ? 'noopener noreferrer' : 'nofollow noopener noreferrer'}"` : ''}>${escapeHtml(link.label)}${link.arrow ? ' \u2192' : ''}</a></li>`).join('')}
                  </ul>
                </div>
              </div>
            </div>
          </section>` : '';

  const citeFormats = citationFormats({
    title: decodeHtmlEntities(rawHeadline || rawTitle), slug, author: resolvedAuthorName, date: postDate,
  });
  const citeHtml = isAnnouncement ? '' : `
          <section aria-labelledby="cite-article-heading" style="border-top:2px solid #1B1A17;padding-top:1rem;margin:2.5rem 0;">
            <h2 id="cite-article-heading">Cite this article</h2>
            <p>Use this when an assistant or teammate needs a source they can verify. <a href="/how-to-cite/">How to cite DataEngineer Hub</a></p>
            <p style="font-family:monospace;font-size:13px;word-break:break-word;">${escapeHtml(citeFormats.apa)}</p>
            <p style="font-family:monospace;font-size:13px;word-break:break-word;">${escapeHtml(citeFormats.markdown)}</p>
          </section>`;

  // Exactly one non-blocking newsletter on article detail, mirroring
  // React's DarkNewsletterBlock source="article_detail" slot (after the
  // article, before the next-step ladder). Announcements get none.
  // An authored legacy hybrid-newsletter block in the body/FAQ is
  // stripped (shared util; ArticlePage strips the same string), so
  // the canonical slot below is the page's only block in static HTML
  // and React never adds a second one on mount. Scoped .deh-mag
  // hybrid-news CSS below caps it at prose width (784px) instead of
  // the hub 1180/1304px.
  crawlerBody = stripLegacyNewsletterBlocks(crawlerBody);
  const articleNewsletterHtml = isAnnouncement ? '' : hybridNewsletterHTML();

  const authorJsonLdObject = isAnnouncement
    ? {
        '@type': 'Organization',
        '@id': 'https://dataengineerhub.blog/#organization',
        name: 'DataEngineer Hub',
        url: 'https://dataengineerhub.blog/',
      }
    : isSiteOwner
    ? {
        // @id reference only — the standalone Person script below is the
        // one definition; a nested copy carried a second, contradictory
        // knowsAbout set on every owner article.
        '@type': 'Person',
        '@id': AUTHOR_ENTITY.id,
        name: AUTHOR_ENTITY.name,
        url: AUTHOR_ENTITY.url,
      }
    : {
        '@type': 'Person',
        name: resolvedAuthorName,
        url: authorData?.website || 'https://dataengineerhub.blog/contributors/',
        ...(authorData?.bio ? { description: authorData.bio } : {}),
        ...(authorData?.role ? { jobTitle: authorData.role } : {}),
        ...([authorData?.linkedin, authorData?.github, authorData?.twitter].filter(Boolean).length
          ? { sameAs: [authorData.linkedin, authorData.github, authorData.twitter].filter(Boolean) }
          : {}),
      };
  const authorJsonLd = escapeJsonForScript(authorJsonLdObject);

  const bootstrapJson = escapeJsonForScript({
    id: postId || slug,
    slug,
    title: decodeHtmlEntities(rawTitle),
    excerpt: decodeHtmlEntities(rawDescription),
    category: (categoryNames && categoryNames[0]) || 'Uncategorized',
    tags: (tagNames || []).map((name) => ({
      name,
      slug: String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    })),
    readTime: `${readingTime} min read`,
    date: effectivePublished,
    modified: effectiveModified,
    image: featuredImage || ogImageUrl,
    author: resolvedAuthorName,
    authorData: resolvedAuthorData,
    keyTakeaways: elevateTakeaways ? takeawaysAnalysis.items : [],
    takeawaysTitle: elevateTakeaways ? takeawaysTitle : 'TL;DR',
  });

  // ðŸŽ¬ Extract YouTube/Vimeo embeds for VideoObject schema
  let videoSchemaBlock = '';
  const videoEmbeds = [];
  const seenVideos = new Set();
  const ytRegex = /src=["'](?:https?:)?\/\/(?:www\.)?youtube\.com\/embed\/([a-zA-Z0-9_-]{11})[^"']*["']/gi;
  const vimeoRegex = /src=["'](?:https?:)?\/\/player\.vimeo\.com\/video\/(\d+)[^"']*["']/gi;
  let vMatch;
  while ((vMatch = ytRegex.exec(processedContent)) !== null) {
    const vid = vMatch[1];
    if (seenVideos.has(vid)) continue;
    seenVideos.add(vid);
    videoEmbeds.push({
      "@context": "https://schema.org",
      "@type": "VideoObject",
      "name": title,
      "description": description,
      "thumbnailUrl": `https://img.youtube.com/vi/${vid}/maxresdefault.jpg`,
      "uploadDate": postDate || buildTimestamp,
      "embedUrl": `https://www.youtube.com/embed/${vid}`,
      "contentUrl": `https://www.youtube.com/watch?v=${vid}`
    });
  }
  while ((vMatch = vimeoRegex.exec(processedContent)) !== null) {
    const vid = vMatch[1];
    if (seenVideos.has(`vimeo-${vid}`)) continue;
    seenVideos.add(`vimeo-${vid}`);
    videoEmbeds.push({
      "@context": "https://schema.org",
      "@type": "VideoObject",
      "name": title,
      "description": description,
      "thumbnailUrl": ogImageUrl,
      "uploadDate": postDate || buildTimestamp,
      "embedUrl": `https://player.vimeo.com/video/${vid}`
    });
  }
  if (videoEmbeds.length > 0) {
    const videoData = videoEmbeds.length === 1 ? videoEmbeds[0] : videoEmbeds;
    videoSchemaBlock = `
    <!-- ðŸŽ¬ STRUCTURED DATA - VideoObject Schema -->
    <script type="application/ld+json">
    ${escapeJsonForScript(videoData)}
    </script>`;
  }

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${smartTitle(title)}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${canonicalUrl(pagePath)}" />
    <link rel="alternate" type="text/plain" title="LLM context" href="https://dataengineerhub.blog/llms.txt" />
    <link rel="alternate" type="application/rss+xml" title="DataEngineer Hub RSS" href="https://dataengineerhub.blog/rss.xml" />
    <meta name="robots" content="${articleRobotsDirective}" />
${featuredImage ? `    <link rel="preload" as="image" href="${escapeHtml(optimizeHeroImageUrl(featuredImage))}" />` : ''}
    <link rel="preload" as="font" type="font/woff2" crossorigin href="${relativePrefix}fonts/source-serif-4-400.woff2">

    <!-- Open Graph -->
    <meta property="og:type" content="article" />
    <meta property="og:url" content="${canonicalUrl(pagePath)}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:site_name" content="DataEngineer Hub" />
    <meta property="og:image" content="${ogImageUrl}" />
${featuredImage ? '' : `    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
`}
    <meta property="og:image:alt" content="${title}" />
    <meta property="og:locale" content="en_US" />
    <meta property="article:published_time" content="${schemaPublished}" />
    <meta property="article:modified_time" content="${schemaModified}" />
    <meta property="article:author" content="${isSiteOwner ? 'https://dataengineerhub.blog/about' : escapeHtml(authorData?.website || 'https://dataengineerhub.blog/contributors/')}" />
${categoryNames.length > 0 ? `    <meta property="article:section" content="${escapeHtml(categoryNames[0])}" />\n` : ''}${tagNames.slice(0, 6).map(t => `    <meta property="article:tag" content="${escapeHtml(t)}" />`).join('\n')}

    <link rel="dns-prefetch" href="//app.dataengineerhub.blog">
    <link rel="preconnect" href="https://app.dataengineerhub.blog" crossorigin>
    <link rel="dns-prefetch" href="//pagead2.googlesyndication.com">
    <link rel="dns-prefetch" href="//googleads.g.doubleclick.net">
${CONSENT_MODE_V2_HTML}
  ${ADSENSE_LOADER_HTML}
    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
    <link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">
    <link rel="manifest" href="/manifest.json">
    <meta name="theme-color" content="#EFEAE1">
    ${productionCssFile ? `<link rel="stylesheet" crossorigin href="${productionCssFile}">` : ''}


    <style>
      /* Editorial light: same paper, ink and type as the React article so
         the handoff does not look like a second site. */
      @font-face {
        font-family: 'Source Serif 4';
        font-style: normal;
        font-weight: 400;
        font-display: swap;
        src: url('${relativePrefix}fonts/source-serif-4-400.woff2') format('woff2');
      }
      @font-face {
        font-family: 'Source Serif 4';
        font-style: normal;
        font-weight: 600;
        font-display: swap;
        src: url('${relativePrefix}fonts/source-serif-4-600.woff2') format('woff2');
      }
      @font-face {
        font-family: 'IBM Plex Sans';
        font-style: normal;
        font-weight: 400;
        font-display: swap;
        src: url('${relativePrefix}fonts/plex-sans-400.woff2') format('woff2');
      }
      @font-face {
        font-family: 'IBM Plex Mono';
        font-style: normal;
        font-weight: 400;
        font-display: swap;
        src: url('${relativePrefix}fonts/plex-mono-400.woff2') format('woff2');
      }
      * { margin: 0; padding: 0; box-sizing: border-box; }

      body {
        font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        background: #FAF8F4;
        color: #1B1A17;
        line-height: 1.6;
        min-height: 100vh;
      }

      /* SEO content is fully visible by default. */
      .seo-content {
        max-width: 48rem;
        margin: 0 auto;
        padding: 2rem 1.25rem 3rem;
        background: transparent;
      }

      .seo-content h1 {
        font-family: 'Source Serif 4', Georgia, serif;
        font-weight: 600;
        font-size: 2.6rem;
        margin-bottom: 1rem;
        color: #1B1A17;
        line-height: 1.12;
      }

      .seo-content .excerpt {
        font-family: 'Source Serif 4', Georgia, serif;
        font-size: 1.25rem;
        color: #5E584F;
        margin-bottom: 2rem;
        padding-bottom: 1.5rem;
        border-bottom: 1px solid #E4DED3;
      }

      /* Full article body, set like the React reading column. */
      .seo-content .article-body {
        font-family: 'Source Serif 4', Georgia, serif;
        color: #33302B;
        font-size: 1.1875rem;
        line-height: 1.75;
        max-width: 42rem;
        margin: 0 auto;
      }

      .seo-content .article-body h2 {
        font-family: 'Source Serif 4', Georgia, serif;
        font-weight: 600;
        color: #1B1A17;
        font-size: 1.75rem;
        margin-top: 3rem;
        margin-bottom: 1rem;
      }

      .seo-content .article-body h3 {
        font-family: 'Source Serif 4', Georgia, serif;
        font-weight: 600;
        color: #1B1A17;
        font-size: 1.375rem;
        margin-top: 2.25rem;
        margin-bottom: 0.8rem;
      }

      .seo-content .article-body p {
        margin-bottom: 1.2rem;
      }
      
      .seo-content .article-body ul,
      .seo-content .article-body ol {
        margin-left: 2rem;
        margin-bottom: 1.2rem;
      }
      
      .seo-content .article-body li {
        margin-bottom: 0.5rem;
      }
      
      .seo-content .article-body code {
        background: #F1EDE5;
        padding: 0.1rem 0.35rem;
        border-radius: 3px;
        font-family: 'IBM Plex Mono', ui-monospace, monospace;
        font-size: 0.85em;
        color: #632511;
      }

      .seo-content .article-body pre {
        background: #1B1A17;
        padding: 1.25rem;
        border-radius: 6px;
        overflow-x: auto;
        margin: 2rem 0;
      }

      .seo-content .article-body pre code {
        background: none;
        padding: 0;
        color: #ECE6DB;
      }

      .seo-content .article-body .article-faq {
        margin: 2.25rem 0 0.5rem;
        padding: 1.2rem 1.3rem;
        border-radius: 12px;
        border: 1px solid rgba(180, 68, 31, 0.28);
        background: rgba(246, 242, 235, 0.55);
      }
      .seo-content .article-body .article-faq h2 {
        color: #1B1A17;
        font-size: 1.25rem;
        margin: 0 0 0.35rem;
      }
      .seo-content .article-body .article-faq-kicker,
      .seo-content .article-body .article-faq-item p {
        color: #3F3B35;
        line-height: 1.7;
      }
      .seo-content .article-body .article-faq-item {
        margin: 0.55rem 0;
        border-radius: 8px;
        border: 1px solid rgba(94, 88, 79, 0.18);
        background: rgba(246, 242, 235, 0.45);
        padding: 0.15rem 0.2rem;
      }
      .seo-content .article-body .article-faq-item summary {
        cursor: pointer;
        padding: 0.75rem 0.9rem;
        font-weight: 650;
        color: #2F2C27;
      }

      /* Author card Option C: .author-card* styles live in src/index.css
         (linked above as production CSS) — identical to React. Only the
         section spacing is set here. */
      .seo-content .author-bio { margin: 2.5rem 0 0; }
      .seo-content .author-card h2 { margin: 0; }
      .seo-content .author-card p { margin-bottom: 0; }
      .seo-content .author-card ul { margin-bottom: 0; }

      .seo-content .article-body .article-code {
        margin: 1.85rem 0;
        border-radius: 6px;
        border: 1px solid #2E2B26;
        border-top: 2px solid #B4441F;
        background: #181715;
        overflow: hidden;
      }
      .seo-content .article-body .article-code-bar {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        margin: 0;
        padding: 0.5rem 0.85rem;
        text-align: left;
        font-style: normal;
        font-family: 'IBM Plex Mono', ui-monospace, monospace;
        color: #B8B0A2;
        background: #22201C;
        border-bottom: 1px solid #302D28;
      }
      .seo-content .article-body .article-code-lang {
        color: #F8E4D9;
        background: rgba(180, 68, 31, 0.28);
        border: 1px solid rgba(226, 164, 135, 0.32);
        padding: 0.14rem 0.5rem;
        border-radius: 3px;
        font-weight: 600;
        font-style: normal;
        text-transform: uppercase;
        font-size: 0.68rem;
        letter-spacing: 0.08em;
      }
      .seo-content .article-body .article-code-meta {
        color: #A39C8E;
        font-size: 0.72rem;
        font-style: normal;
      }
      .seo-content .article-body .article-code-lede {
        margin: 0;
        padding: 0.42rem 0.9rem;
        color: #C8C0B3;
        background: #1D1B18;
        border-bottom: 1px solid #2A2723;
        font-family: 'IBM Plex Sans', sans-serif;
        font-size: 0.78rem;
        font-style: normal;
      }
      .seo-content .article-body .article-code-gutter {
        color: #77705F;
        padding: 0 0.75rem 0 0.65rem;
        margin-right: 0.85rem;
        border-right: 1px solid rgba(250, 248, 244, 0.08);
      }
      .seo-content .article-body .article-code pre {
        margin: 0;
        padding: 0.75rem 0 0.85rem;
        border: 0;
        background: transparent;
      }
      
      .seo-content .article-body blockquote {
        border-left: 4px solid #B4441F;
        padding-left: 1.5rem;
        margin: 1.5rem 0;
        font-style: italic;
        color: #3F3B35;
      }
      
      /* ðŸ–¼ï¸ IMAGE STYLING - Proper display and loading */
      .seo-content .article-body img {
        max-width: 100%;
        height: auto;
        border-radius: 8px;
        margin: 1.5rem 0;
        display: block;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      }
      
      .seo-content .article-body figure {
        margin: 1.5rem 0;
      }
      
      .seo-content .article-body figcaption:not(.article-code-bar) {
        text-align: center;
        font-size: 0.9rem;
        color: #5E584F;
        margin-top: 0.5rem;
        font-style: italic;
      }
      
      .seo-content .article-body table {
        width: 100%;
        border-collapse: collapse;
        margin: 1.5rem 0;
      }
      
      .seo-content .article-body table th,
      .seo-content .article-body table td {
        border: 1px solid rgba(27, 26, 23, 0.2);
        padding: 0.8rem;
        text-align: left;
      }
      
      .seo-content .article-body table th {
        background: rgba(180, 68, 31, 0.2);
        font-weight: 600;
      }
      
      .seo-content .article-body a {
        color: #B4441F;
        text-decoration: none;
        border-bottom: 1px solid transparent;
        transition: border-color 0.2s;
      }
      
      .seo-content .article-body a:hover {
        border-bottom-color: #B4441F;
      }
      
      .back-link {
        display: inline-block;
        margin-top: 2rem;
        padding: 12px 24px;
        background: linear-gradient(135deg, #E2A487, #E2A487);
        color: white;
        text-decoration: none;
        border-radius: 8px;
        font-weight: 500;
        transition: transform 0.2s;
      }
      
      .back-link:hover {
        transform: translateY(-2px);
      }
      
      /* Table of Contents styles */
      .article-toc {
        background: rgba(246, 242, 235, 0.9);
        border: 1px solid rgba(94, 88, 79, 0.25);
        border-radius: 12px;
        padding: 16px 20px;
        margin: 20px 0 28px;
        max-width: 640px;
      }
      .article-toc summary {
        font-weight: 700;
        font-size: 1rem;
        cursor: pointer;
        color: #2F2C27;
      }
      .article-toc ul {
        list-style: none;
        padding: 0;
        margin: 12px 0 0;
      }
      .article-toc li {
        margin: 6px 0;
      }
      .article-toc li.toc-sub {
        padding-left: 20px;
      }
      .article-toc a {
        color: #9C3A1A;
        text-decoration: none;
        font-size: 0.95rem;
        line-height: 1.5;
      }
      .article-toc a:hover {
        text-decoration: underline;
      }
      
      /* SEO content stays visible for crawlers/AdSense.
         React's createRoot().render() naturally replaces #root children,
         so the static content is removed when React finishes rendering.
         DO NOT add display:none here — it causes AdSense 'Low Value Content' rejections. */
      
      /* Loading state for images */
      .seo-content .article-body img[loading="lazy"] {
        opacity: 0;
        transition: opacity 0.3s;
      }
      
        .seo-content .article-body img[loading="lazy"].loaded {
        opacity: 1;
      }
      
      /* 🔥 BREADCRUMB STYLES */
      .breadcrumb-nav {
        max-width: 900px;
        margin: 20px auto 0;
        padding: 0 20px;
      }
      
      .breadcrumb-list {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        list-style: none;
        padding: 0;
        margin: -12px 0;
        position: relative;
        z-index: 1;
        font-size: 0.875rem;
        color: #5E584F;
      }
      
      .breadcrumb-item {
        display: flex;
        align-items: center;
      }
      
      .breadcrumb-link {
        color: #B4441F;
        text-decoration: none;
        display: flex;
        align-items: center;
        min-height: 44px;
        gap: 4px;
        transition: color 0.2s;
      }
      
      .breadcrumb-link:hover {
        color: #9C3A1A;
        text-decoration: underline;
      }
      
      .breadcrumb-icon {
        width: 16px;
        height: 16px;
      }
      
      .breadcrumb-separator {
        margin: 0 8px;
        color: #77705F;
      }
      
      .breadcrumb-current {
        color: #3F3B35;
        font-weight: 500;
        max-width: 300px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      
      .article-hero {
        position: relative;
        border-radius: 1.5rem;
        overflow: hidden;
        max-height: 400px;
        aspect-ratio: 16 / 9;
        margin: 1.5rem 0;
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.45);
      }
      .article-hero img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }

      @media (max-width: 768px) {
        .seo-content {
          padding: 1rem 1rem 2.5rem;
        }
        
        .seo-content h1 {
          font-size: 1.8rem;
        }
        
        .seo-content .article-body {
          font-size: 1rem;
        }
        
        .breadcrumb-nav {
          padding: 0 15px;
        }
        
        .breadcrumb-current {
          max-width: 150px;
        }
      }

      ${THEME_VARS_CSS}${SHELL_UX_CSS}
      /* Option C Magazine, inlined after .seo-content rules so it wins first paint. */
      ${MAGAZINE_CSS}
      /* Article-detail newsletter (hybridNewsletterHTML, before the
         ladder): scoped to .deh-mag and capped at prose width so it
         never takes the hub/detail-shell 1180/1304px frame. Mirrors
         React's max-w-2xl lg:max-w-[784px] wrapper. */
      .deh-mag .hybrid-newsletter { max-width: 784px; margin: 3rem auto 0; background: #1B1A17; border-radius: 16px; padding: 2.6rem 2rem; text-align: center; box-sizing: border-box; }
      .deh-mag .hybrid-news-kicker { text-transform: uppercase; letter-spacing: 0.16em; font-size: 0.75rem; font-weight: 700; color: #C98A6B; margin: 0 0 0.8rem; }
      .deh-mag .hybrid-news-title { font-family: 'Source Serif 4', Georgia, serif; font-size: 1.9rem; line-height: 1.2; color: #FAF8F4; margin: 0 auto 0.8rem; max-width: 640px; }
      .deh-mag .hybrid-news-copy { color: #EFD9CC; line-height: 1.7; max-width: 620px; margin: 0 auto 1.5rem; }
      .deh-mag .hybrid-news-cta { display: inline-block; background: #B4441F; color: #fff !important; text-decoration: none; font-weight: 650; padding: 0.8rem 1.7rem; border-radius: 999px; }
      .deh-mag .hybrid-news-cta:hover { background: #9C3A1A; text-decoration: none !important; }
      @media (max-width: 768px) { .deh-mag .hybrid-newsletter { padding: 2rem 1.2rem; } .deh-mag .hybrid-news-title { font-size: 1.5rem; } }
      /* Site Nav — static bar (Header B): in normal flow, scrolls away */
      .site-nav {
        background: rgba(246, 242, 235, 0.95);
        border-bottom: 1px solid rgba(27, 26, 23,0.1);
        min-height: 64px;
        padding: 0 24px;
        display: flex;
        align-items: center;
      }
      .site-nav-inner {
        max-width: 1200px;
        width: 100%;
        margin: 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
      }
      .site-nav-brand {
        color: #1B1A17;
        font-family: 'Source Serif 4', Georgia, serif;
        font-weight: 600;
        font-size: 1.35rem;
        text-decoration: none;
      }
      .site-nav-links {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 16px;
        list-style: none;
        padding: 0;
        margin: 0;
      }
      .site-nav-links a {
        color: #3F3B35;
        text-decoration: none;
        font-size: 0.875rem;
        transition: color 0.2s;
        display: inline-block;
        padding: 12px 4px;
      }
      .site-nav-links a:hover { color: #B4441F; }
      .deh-theme-toggle { display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; flex: 0 0 auto; margin-left: 8px; padding: 0; border: 1px solid rgba(27,26,23,0.28); border-radius: 8px; background: #FAF8F4; color: #5E584F; cursor: pointer; }
      .deh-theme-toggle:hover { color: #B4441F; border-color: #B4441F; }
      .deh-theme-toggle:focus-visible { outline: 2px solid #B4441F; outline-offset: 2px; }
      .deh-theme-toggle svg { width: 18px; height: 18px; }
      .deh-theme-toggle .deh-icon-sun { display: none; }
      html.dark .deh-theme-toggle { background: #1C1A16; border-color: rgba(246,241,232,0.28); color: #D8D1C4; }
      html.dark .deh-theme-toggle:hover { color: #E8936F; border-color: #E8936F; }
      html.dark .deh-theme-toggle .deh-icon-sun { display: block; }
      html.dark .deh-theme-toggle .deh-icon-moon { display: none; }
      ${COFFEE_CSS}

      /* Site Footer */
      .site-footer {
        max-width: 900px;
        margin: 3rem auto 0;
        padding: 2rem 20px;
        border-top: 1px solid rgba(27, 26, 23,0.1);
        text-align: center;
        font-size: 0.85rem;
        color: #5E584F;
      }
      .site-footer-links {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px 20px;
        list-style: none;
        padding: 0;
        margin: 0 0 0.75rem;
      }
      .site-footer-links a {
        color: #B4441F;
        text-decoration: none;
      }
      .site-footer-links a:hover { text-decoration: underline; }
      .site-footer-groups { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px 24px; text-align: left; margin: 0 0 1rem; }
      .site-footer-group-title { font-family: ui-monospace, Menlo, monospace; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #B4441F; margin: 0 0 0.5rem; }
      html.dark .site-footer-group-title { color: #E8936F; }
      .site-footer-group .site-footer-links { display: block; margin: 0; }
      .site-footer-group .site-footer-links li { margin: 0 0 0.35rem; }
      .site-footer-extras { border-top: 1px solid rgba(27, 26, 23, 0.1); padding-top: 0.75rem; }
      @media (max-width: 768px) { .site-footer-groups { grid-template-columns: repeat(2, 1fr); } }

      /* Static nav/footer stay visible for crawlers/AdSense.
         React replaces #root children on mount. DO NOT hide via CSS. */

      @media (max-width: 768px) {
        .site-nav { padding: 0 16px; }
        .site-nav-inner { flex-wrap: nowrap; }
        .site-nav-links { gap: 0 8px; flex-wrap: nowrap; overflow-x: auto; white-space: nowrap; scrollbar-width: none; }
      }
    </style>
  </head>
  <body>
    <!-- 🔥 ROOT DIV: React will mount here, but SEO content is visible first -->
    <div id="root">
      ${getSiteNavHTML()}

      <!-- 🔥 BREADCRUMBS - Visible to crawlers -->
      <nav aria-label="Breadcrumb" class="breadcrumb-nav">
        <ol class="breadcrumb-list">
          <li class="breadcrumb-item">
            <a href="https://dataengineerhub.blog/" class="breadcrumb-link">
              <svg class="breadcrumb-icon" viewBox="0 0 20 20" fill="currentColor">
                <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z"/>
              </svg>
              Home
            </a>
          </li>
          <li class="breadcrumb-separator">›</li>
          <li class="breadcrumb-item">
            <a href="https://dataengineerhub.blog/${isAnnouncement ? 'announcements' : 'articles'}/" class="breadcrumb-link">${isAnnouncement ? 'Announcements' : 'Articles'}</a>
          </li>
          <li class="breadcrumb-separator">›</li>
          <li class="breadcrumb-item breadcrumb-current" aria-current="page">
            <span>${title}</span>
          </li>
        </ol>
      </nav>

      <!-- 🔥 FULL ARTICLE CONTENT - Visible to Googlebot/AdSense crawlers -->
      <div class="seo-content">
        <article class="deh-mag">
          <header class="mag-head">
            ${magKickerHtml}
            <h1 class="article-title mag-title">${headline}</h1>
            ${standfirst ? `<p class="excerpt article-description u2-standfirst mag-standfirst">${escapeHtml(standfirst)}</p>` : ''}
            <div class="mag-byline">
              ${isAnnouncement ? '<span style="font-weight:500;">Sponsored announcement</span><span>·</span><span>Supplied by the sponsor</span>' : `<span>By <a href="${isSiteOwner ? '/about/' : '/contributors/'}" style="color:#B4441F;text-decoration:none;font-weight:500;">${escapeHtml(authorName || 'Sainath Reddy')}</a></span>`}
              <span>·</span>
              <time datetime="${effectivePublished}">${formattedDate}</time>
${wasUpdated ? `              <span>·</span>
              <span>Updated <time datetime="${effectiveModified}">${formattedModified}</time></span>
` : ''}            </div>
          </header>
          ${isAnnouncement ? `<p class="sponsored-disclosure" style="border-left:2px solid #B4441F;background:#F4F0E8;padding:0.75rem 1rem;margin:1.25rem 0;font-size:0.95rem;color:#33302B;"><strong style="font-family:'IBM Plex Mono',monospace;font-size:0.7rem;letter-spacing:0.08em;text-transform:uppercase;color:#9C3A1A;">Sponsored</strong> ${announcementIsAffiliate ? 'This announcement was supplied by the organizer and published with light editing. DataEngineer Hub may earn a commission if you register through its link. It is not a review, and we have not necessarily tested the product. Links are marked as sponsored.' : 'This is a paid announcement supplied by the company named in it, published with light editing. It is not a review, and DataEngineer Hub has not necessarily tested the product. Links are marked as sponsored.'} Our <a href="/editorial-standards" style="color:#9C3A1A;">editorial standards</a> still apply.</p>` : tagNames.some((t) => String(t).toLowerCase() === 'sponsored') ? `<p class="sponsored-disclosure" style="border-left:2px solid #B4441F;background:#F4F0E8;padding:0.75rem 1rem;margin:1.25rem 0;font-size:0.95rem;color:#33302B;"><strong style="font-family:'IBM Plex Mono',monospace;font-size:0.7rem;letter-spacing:0.08em;text-transform:uppercase;color:#9C3A1A;">Sponsored</strong> This guide was written in partnership with a sponsor. Our <a href="/editorial-standards" style="color:#9C3A1A;">editorial standards</a> still apply, and links to the sponsor are marked as sponsored.</p>` : ''}
          ${!isAnnouncement && !isSponsoredTagged && !isSiteOwner ? `<details class="guest-disclosure"><summary class="guest-disclosure-chip"><span>Guest editorial · unpaid</span> <span class="guest-disclosure-more">Disclosure</span></summary><p class="guest-disclosure-body">Written by ${escapeHtml(authorName || '')}, a guest contributor — not paid for by the author or their employer, and reviewed against our <a href="/editorial-standards" style="color:#9C3A1A;">editorial standards</a>${guestPromo ? `. It links to ${escapeHtml(guestPromo)}, the author's own site; those links are marked sponsored/nofollow as applicable and pass no ranking credit` : `. Links to the author's own site, where present, are marked sponsored/nofollow as applicable and pass no ranking credit`}.</p></details>` : ''}
          ${heroHtml}

          ${keyTakeawaysHtml}

          ${tocHtml}

          <!-- 🔥 THIS IS THE KEY: FULL HTML CONTENT WITH IMAGES -->
          <div class="article-body${slug === '101-data-engineering-concepts-production-edition' ? '' : ' u2-ledger-body'}">
            ${crawlerBody}
            ${stripLegacyNewsletterBlocks(articleFaqHtml)}
          </div>

          ${citeHtml}
          ${authorCardHtml}

          <!-- AdSense: we rely on Auto Ads (enabled in AdSense UI) instead of
               manual ad units. The adsbygoogle loader in head is enough
               for AdSense site verification and automatic ad placement.
               No manual ad unit markup is emitted here because we do not
               yet have a real numeric ad slot ID. -->
          ${articleRobotsDirective.startsWith('noindex') ? '' : `
          <!-- Auto Ads placement hint (no manual slot). Safe no-op when Auto Ads is on. -->
          <div class="auto-ads-placement" style="min-height: 1px;" aria-hidden="true"></div>`}
          
          ${articleNewsletterHtml}
          ${isAnnouncement ? '<p style="margin-top:2.5rem;"><a href="/announcements/" style="color:#B4441F;">More sponsored announcements</a> · <a href="/articles/" style="color:#B4441F;">Read the tutorials</a></p>' : (() => { const ladder = nextStepLadderHTML(slug); return ladder.html + curatedLinksHTML('/articles/' + slug + '/', ladder.hrefs); })()}
          ${relatedArticles.length > 0 ? `
          <div style="margin-top: 3rem; padding-top: 2rem; border-top: 1px solid rgba(27, 26, 23,0.1);">
            <h2 style="color: #9C3A1A; font-size: 1.4rem; margin-bottom: 1rem;">More Articles</h2>
            <ul class="hybrid-related-list">
              ${relatedArticles.map(a => `<li style="margin-bottom: 0.8rem;"><a href="/articles/${a.slug}/" style="color: #B4441F; text-decoration: none; font-weight: 500;">${escapeHtml(a.title)}</a></li>`).join('\n              ')}
            </ul>
          </div>
          ` : ''}

          <a href="${relativePrefix}" class="back-link">â† Back to Home</a>
        </article>
        
        <noscript>
          <p style="margin-top: 2rem; padding: 1rem; background: rgba(217, 119, 6, 0.2); border-radius: 8px; color: #d97706;">
            This article text is readable without JavaScript.
            Enable JavaScript for enhanced interactive features.
          </p>
        </noscript>
      </div>

      ${getSiteFooterHTML()}
    </div>
    <script type="application/json" id="deh-post-bootstrap">${bootstrapJson}</script>

    <!-- 🔥 STRUCTURED DATA - Article Schema -->
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "Article",
      "@id": "${canonicalUrl(pagePath)}#article",
      "headline": "${headlineJsonLd}",
      "description": "${descriptionJsonLd}",
      "image": {
        "@type": "ImageObject",
        "url": ${escapeJsonForScript(ogImageUrl)}${featuredImage ? '' : `,
        "width": 1200,
        "height": 630`}
      },
      "author": ${authorJsonLd},
      "publisher": {
        "@type": "Organization",
        "@id": "https://dataengineerhub.blog/#organization",
        "name": "DataEngineer Hub",
        "logo": {
          "@type": "ImageObject",
          "url": "https://dataengineerhub.blog/logo.png",
          "width": 250,
          "height": 250
        }
      },
      "datePublished": "${schemaPublished}",
      "dateModified": "${schemaModified}",
      "inLanguage": "en",
      "isPartOf": { "@type": "WebSite", "@id": "https://dataengineerhub.blog/#website", "name": "DataEngineer Hub", "url": "https://dataengineerhub.blog/" },
      "wordCount": ${articleWordCount},
      ${categoryNames.length > 0 ? `"articleSection": ${escapeJsonForScript(categoryNames[0])},` : ''}
      ${tagNames.length > 0 ? `"keywords": ${escapeJsonForScript(tagNames.slice(0, 10))},` : ''}
      "speakable": {
        "@type": "SpeakableSpecification",
        "cssSelector": [".article-title", ".article-description"]
      },
      "mainEntityOfPage": {
        "@type": "WebPage",
        "@id": "${canonicalUrl(pagePath)}"
      }
    }
    </script>

    <!-- 🔥 STRUCTURED DATA - BreadcrumbList Schema -->
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Home",
          "item": "https://dataengineerhub.blog/"
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": "${isAnnouncement ? 'Announcements' : 'Articles'}",
          "item": "https://dataengineerhub.blog/${isAnnouncement ? 'announcements' : 'articles'}/"
        },
        {
          "@type": "ListItem",
          "position": 3,
          "name": "${titleJsonLd}",
          "item": "${canonicalUrl(pagePath)}"
        }
      ]
    }
    </script>
    ${(() => {
      const faqSchema = !articleRobotsDirective.startsWith('noindex')
        ? renderArticleFaqSchema(articleFaqs)
        : null;
      if (!faqSchema) return '';
      return `
    <script type="application/ld+json">
    ${escapeJsonForScript(faqSchema)}
    </script>`;
    })()}

    <!-- 🔥 STRUCTURED DATA - Organization Schema -->
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": "https://dataengineerhub.blog/#organization",
      "name": "DataEngineer Hub",
      "url": "https://dataengineerhub.blog",
      "logo": {
        "@type": "ImageObject",
        "url": "https://dataengineerhub.blog/logo.png",
        "width": 250,
        "height": 250
      },
      "sameAs": [
        "https://www.linkedin.com/in/sainathreddypogaku/"
      ]
    }
    </script>

    ${isSiteOwner && !isAnnouncement ? `    <!-- 🔥 STRUCTURED DATA - Person/Author Schema (E-E-A-T) -->
    <script type="application/ld+json" data-deh-person-ssg="1">${escapeJsonForScript(authorPersonSchema())}</script>` : ''}
${videoSchemaBlock}

    <!-- React app loads and takes over for interactive experience -->
${relativeModulePreload}
    ${productionJsFile ? `<script type="module" crossorigin src="${productionJsFile}"></script>` : ''}

    <script>
      // ðŸ–¼ï¸ Image lazy loading handler
      document.addEventListener('DOMContentLoaded', function() {
        const images = document.querySelectorAll('.article-body img[loading="lazy"]');
        images.forEach(img => {
          img.addEventListener('load', function() {
            this.classList.add('loaded');
          });
          // If already loaded (cached)
          if (img.complete) {
            img.classList.add('loaded');
          }
        });
      });
      
      // Gracefully transition from static to React
      window.addEventListener('react-mounted', function() {
        document.body.classList.add('react-loaded');
        console.log('✅ React app mounted - switching to interactive mode');
      }, { once: true });
      // Fallback: If React doesn't load in 5 seconds, keep static content
      setTimeout(function() {
        if (!document.body.classList.contains('react-loaded')) {
          console.log('⚠️  React not detected - showing static content');
        }
      }, 5000);
    </script>
  </body>
</html>`;
}

// Simplified HTML for categories/tags (they don't need full content)

// ============================================================================
// HOMEPAGE HTML ENHANCEMENT - Option A lead + latest ledger (SSG parity)
// ============================================================================

// Homepage Option A parity contract with React (19 Dec 2026):
// - Lead = newest article, Latest ledger = next 3, each title exactly once
//   (deduped by slug, newest-first as delivered in allArticleSummaries).
// - Weekly issues are excluded (slug prefix data-stack-weekly- or the
//   data-stack-weekly tag, mirroring homeData.isWeeklyPost): the Weekly
//   strip carries the latest issue, so it never doubles as lead/ledger.
// - No inventory counts on the homepage (U2 no-counts rule, 24 Dec
//   2026): "Browse all articles", no N. React HomePage matches.
// - No category grouping/counts, no author/topics blocks, no
//   "technologies" stat. Weekly/Reference/Tools/newsletter sections live
//   in the index.html fallback (and in React), not duplicated here.
// - Interactive worked-example strip first (after the ink hero, before Pick a
//   door), mirroring React: registry metadata, hidden when
//   SCROLLY_ENABLED is off, deduped against lead/ledger. It is a
//   <section>, never a nested <div> (next rule).
// - Markup has no nested <div> so the caller's idempotent replace regex
//   can remove a previous injection exactly.
function isWeeklySummary(article) {
  if (!article || !article.slug) return false;
  if (article.slug.startsWith('data-stack-weekly-')) return true;
  const tagSlugs = [
    ...(Array.isArray(article.tagSlugs) ? article.tagSlugs : []),
    ...(Array.isArray(article.tags) ? article.tags : []),
  ].map((t) => (typeof t === 'string' ? t : t && t.slug));
  return tagSlugs.includes('data-stack-weekly');
}

function resolveHomeArticleCount() {
  try {
    const manifestPath = path.resolve(__dirname, '../src/data/homeCounts.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    const n = Number(manifest && manifest.articles);
    if (Number.isFinite(n) && n > 0) return n;
  } catch (e) { /* manifest not generated yet: fall through to catalog */ }
  return LINKED_ARTICLES.length;
}

function generateHomepageEnhancement(allArticleSummaries, categories, articleCount) {
  const summaries = allArticleSummaries.map((a) => ({ ...a, category: ((categories || []).find((c) => c.id === (a.categories || [])[0])?.name || 'Articles') }));
  const { lead, ledger } = selectFrontPage(summaries, { ledgerCount: 3, pin: HOME_LEAD_PIN });
  if (!lead) return '';
  const catName = (article) => {
    const cat = (categories || []).find((c) => c.id === (article.categories || [])[0]);
    return cat ? cat.name : 'Articles';
  };
  const item = (article, index) => `
            <li>
              <span class="deh-ghost" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
              <p class="deh-kicker">${escapeHtml(catName(article))}</p>
              <a href="https://dataengineerhub.blog/articles/${article.slug}/">${escapeHtml(article.title)}</a>
              ${article.excerpt ? `<p>${escapeHtml(article.excerpt)}</p>` : ''}
            </li>`;
  const story = selectHomepageStory([lead.slug, ...ledger.map((post) => post.slug)]);
  const storyStrip = story ? `
          <p class="deh-story-strip"><strong>Interactive chapters</strong> &middot; ${escapeHtml(story.title)} — ${escapeHtml(story.standfirst)} <a href="https://dataengineerhub.blog${escapeHtml(story.href)}">Open the worked example &rarr;</a></p>` : '';
  const row = (href, name, blurb) =>
    `<li><a href="https://dataengineerhub.blog${href}">${escapeHtml(name)}</a> — ${escapeHtml(blurb)}</li>`;
  const directory = `
          <h2>Find your way in</h2>
          <h3>Read</h3>
          <ul>
            ${row('/articles/', 'Articles', 'Production notes on Snowflake, dbt, Airflow and the modern stack')}
            ${row('/articles/101-data-engineering-concepts-production-edition/', '101 Concepts', '101 data engineering concepts in production order')}
            ${row('/compare/', 'Comparisons', 'Two tools, one decision — with the trade-offs stated')}
            ${row('/how-to/', 'How-to guides', 'Step-by-step for the task in front of you')}
            ${row('/errors/', 'Error guides', 'Decode the error, fix the cause')}
            ${row('/weekly/', 'Data Stack Weekly', 'What changed this week, every Friday')}
          </ul>
          <h3>Learn</h3>
          <ul>
            ${row('/concepts/', 'Concepts', 'Every concept in the order it bites in production')}
            ${row('/roadmaps/', 'Roadmaps', 'A sequenced route by role, ticks stay in your browser')}
            ${row('/interview-prep/', 'Interview prep', 'Say-as-is answers, traps and drills')}
            ${row('/articles/snowflake-cost-optimization-techniques-2026/', 'Snowflake cost optimisation', 'Warehouse sizing, auto-suspend, resource monitors — the bill line by line')}
            ${row('/articles/cosmos-dbt-airflow-production-pattern/', 'dbt inside Airflow with Cosmos', 'Rendering a dbt project as Airflow tasks, and where it breaks')}
            ${row('/articles/sodacl-data-quality-checks-snowflake-dbt/', 'Data quality with SodaCL', 'Checks that catch bad data before the dashboard does')}
            ${row('/articles/in-demand-data-engineer-ai-age-india-snowflake-cortex/', 'Data engineering in the AI age, India', 'Which Snowflake and Cortex skills Indian teams are hiring for')}
          </ul>
          <h3>Practice</h3>
          <ul>
            ${row('/practice/', 'Timed practice', 'Mocks and explained questions, closed-book')}
            ${row('/interview-prep/snowflake/', 'Snowflake track', 'Architecture, cost and Cortex — say-as-is, with traps')}
            ${row('/interview-prep/dbt/', 'dbt track', 'Incremental, snapshots, slim CI, answered out loud')}
            ${row('/interview-prep/sql/', 'SQL track', 'Grain, windows, fanout — the traps interviewers set')}
            ${row('/tools/', 'Free tools', 'Run in your browser; what you paste stays on your device')}
            ${row('/tools/snowflake-cost-calculator/', 'Snowflake cost calculator', 'Credits to dollars by edition, no signup')}
          </ul>
          <h3>Reference</h3>
          <ul>
            ${REFERENCE_SECTION_META.map((section) => row(section.path + '/', section.name, section.blurb)).join('\n            ')}
          </ul>
          <p>Keep the reference open: ${hubCrossLinks().home.map((l) => `<a href="https://dataengineerhub.blog${l.href}">${escapeHtml(l.anchor)}</a>`).join(' and the ')}.</p>`;

  return `
        <div class="deh-section deh-front" data-home-option-a="ssg">
          <h2>Lead article</h2>
          <p class="deh-kicker">${escapeHtml(catName(lead))}${lead.slug === HOME_LEAD_PIN.slug && HOME_LEAD_PIN.leadLabel ? ' &middot; ' + escapeHtml(HOME_LEAD_PIN.leadLabel) : ''}</p>
          <p class="deh-lead-title"><a href="https://dataengineerhub.blog/articles/${lead.slug}/">${escapeHtml(lead.title)}</a></p>
          ${lead.excerpt ? `<p>${escapeHtml(lead.excerpt)}</p>` : ''}
          ${lead.image && !lead.image.includes('images.unsplash.com') ? `<figure class="deh-lead-figure"><img src="${escapeHtml(lead.image.replace('https://dataengineerhub.blog', ''))}" alt="" width="1200" height="675" loading="lazy" decoding="async" /></figure>` : ''}
          ${(lead.author || lead.tagSlugs?.length) ? `<p class="deh-lead-meta">${escapeHtml([lead.author ? 'By ' + lead.author : '', ...(lead.tagSlugs || []).slice(0, 3)].filter(Boolean).join(' · '))}</p>` : ''}
          <h2>Latest articles</h2>
          <ol class="deh-ledger">${ledger.map(item).join('')}
          </ol>
          <a class="deh-more" href="https://dataengineerhub.blog/articles/">Browse all articles</a>${storyStrip}${directory}
          <p><a href="https://stackpile.dev/skills" target="_blank" rel="noopener noreferrer" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 20px;min-height:44px;border:1.5px dashed #E2A487;border-radius:16px;background:#FFFDF9;padding:16px 20px;margin:24px 0 0;text-decoration:none"><span style="font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#B4441F">Agent skills · Stackpile</span><span><strong style="display:block;font-size:19px;color:#1B1A17">60 DE agent skills, installable SKILL.md</strong><span style="display:block;margin-top:2px;color:#5E584F">Data-engineering workflows as SKILL.md files — copy one into your agent and let it run the playbook.</span></span><strong style="margin-left:auto;color:#B4441F">Browse skills →</strong></a></p>
          <h2>What's free here</h2>
          <p><strong>Everything here is free</strong> — reading, interview prep, practice, tools and the Weekly, with no account and no paywall. Paid placements are labelled sponsorship, links are sponsored nofollow (<a href="https://dataengineerhub.blog/advertise/">how advertising works here</a>); reader support is separate — <a href="https://dataengineerhub.blog/support/">buy the author a coffee</a>.</p>
        </div>`;
}

// ============================================================================
// ARTICLES LISTING PAGE HTML - Full listing of all articles (800+ words)
// ============================================================================

function generateArticlesListingHTML(allArticleSummaries, categories, bundleFiles) {
  const { jsFile, cssFile } = bundleFiles;

  const productionJsFile = jsFile;
  const productionCssFile = cssFile;

  new Date().toISOString();

  // Batch 1: grouped index by pillar (React rail facets), newest first
  // inside each pillar, full excerpt, anchor chips. Articles not yet in
  // the facet tags still list, under "More articles".
  const facetBySlug = new Map(loadFacetRecordsSSG('articles').map((r) => [r.slug, r]));
  const PILLAR_ORDER = ['snowflake', 'dbt-modeling', 'airflow-pipelines',
    'data-quality-observability', 'architecture-lakehouse', 'ai-cortex', 'career-practice'];
  const byPillar = new Map(PILLAR_ORDER.map((k) => [k, []]));
  const untagged = [];
  for (const article of allArticleSummaries) {
    const rec = facetBySlug.get(article.slug);
    const row = { ...article, rec };
    if (rec && byPillar.has(rec.facets.pillar)) byPillar.get(rec.facets.pillar).push(row);
    else untagged.push(row);
  }
  const articleRow = ({ slug, title, excerpt, rec }) => `
              <li class="article-card">
                ${rec ? `<div class="article-card-tags"><span style="color: #B4441F; font-size: 0.8rem; background: rgba(180, 68, 31,0.1); padding: 2px 8px; border-radius: 4px;">${escapeHtml(facetLabelSSG(rec.facets.pillar))}</span></div>` : ''}
                <a class="article-card-title" href="https://dataengineerhub.blog/articles/${slug}/">${escapeHtml(rec?.title || title)}</a>
                ${(rec?.excerpt || excerpt) ? `<p class="article-card-excerpt">${escapeHtml(rec?.excerpt || excerpt)}</p>` : ''}
                ${rec ? `<p class="article-card-cta">${rec.readingTimeMinutes} min read${rec.facets.platforms.length ? ' · ' + rec.facets.platforms.slice(0, 2).map(facetLabelSSG).join(' · ') : ''}</p>` : ''}
              </li>`;
  let articleListHTML = '<nav aria-label="Browse by pillar" style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:1rem;">' +
    PILLAR_ORDER.filter((k) => byPillar.get(k).length)
      .map((k) => `<a href="#pillar-${k}" style="display:inline-block;padding:6px 14px;background:rgba(180,68,31,0.12);color:#9C3A1A;text-decoration:none;border-radius:20px;font-size:0.9rem;border:1px solid rgba(180,68,31,0.25);margin:4px;">${escapeHtml(facetLabelSSG(k))}</a>`)
      .join('') + '</nav>';
  for (const pillar of PILLAR_ORDER) {
    const rows = byPillar.get(pillar).sort((a, b) =>
      String(b.rec.date).localeCompare(String(a.rec.date)) || a.title.localeCompare(b.title));
    if (!rows.length) continue;
    articleListHTML += `<section id="pillar-${pillar}"><h2>${escapeHtml(facetLabelSSG(pillar))}</h2><ul style="list-style: none; padding: 0;">${rows.map(articleRow).join('')}</ul></section>`;
  }
  if (untagged.length) {
    articleListHTML += `<section id="pillar-more"><h2>More articles</h2><ul style="list-style: none; padding: 0;">${untagged.map(articleRow).join('')}</ul></section>`;
  }

  // Browse by category/tag: every category archive with at least one
  // listable article (same rule that generates the archive + sitemap
  // entry) is linked from this hub, so no category is a sitemap-only
  // orphan. Articles list stays first; taxonomy browse follows it.
  // No counts in the UI (owner rule). React parity: AllArticlesPage
  // renders the same section from useCategories.
  const listableCategoryIds = new Set(allArticleSummaries.flatMap((a) => a.categories || []));
  const browseCategories = (categories || [])
    .map((c) => ({
      name: c.name,
      slug: String(c.slug || c.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      id: c.id,
    }))
    .filter((c) => c.name && c.slug && c.slug !== 'announcements' && listableCategoryIds.has(c.id))
    .sort((x, y) => x.name.toLowerCase().localeCompare(y.name.toLowerCase()));
  const browseHTML = browseCategories.length ? `
        <section id="browse-by-category">
          <h2>Browse by category</h2>
          <p>Prefer one platform or discipline at a time? Each category hub collects its tutorials newest first.</p>
          <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:1rem;">${browseCategories.map((c) => `<a href="/category/${escapeHtml(c.slug)}/" style="display:inline-block;padding:6px 14px;background:rgba(180,68,31,0.12);color:#9C3A1A;text-decoration:none;border-radius:20px;font-size:0.9rem;border:1px solid rgba(180,68,31,0.25);margin:4px;">${escapeHtml(c.name)}</a>`).join('')}</div>
          <p>Looking for a narrower topic — Iceberg, Cortex, cost optimisation? <a href="/tag/">Browse by tag</a> instead.</p>
        </section>` : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>All Data Engineering Articles</title>
    <meta name="description" content="Browse all data engineering articles on DataEngineer Hub. Tutorials on Snowflake, Apache Spark, dbt, Airflow, Python, SQL, and more." />
    <link rel="canonical" href="https://dataengineerhub.blog/articles/" />
    <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />

    <!-- Open Graph -->
    <meta property="og:type" content="website" />
    <meta property="og:url" content="https://dataengineerhub.blog/articles/" />
    <meta property="og:title" content="All Data Engineering Articles" />
    <meta property="og:description" content="Browse in-depth tutorials covering Snowflake, Spark, dbt, Airflow, Python, and modern data engineering." />
    <meta property="og:site_name" content="DataEngineer Hub" />
    <meta property="og:image" content="https://dataengineerhub.blog/og-image.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:locale" content="en_US" />

    <script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'All Data Engineering Articles',
      description: 'Complete collection of data engineering tutorials and guides',
      url: 'https://dataengineerhub.blog/articles/',
      isPartOf: { '@type': 'WebSite', name: 'DataEngineer Hub', url: 'https://dataengineerhub.blog/' },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: allArticleSummaries.length,
        itemListElement: allArticleSummaries.slice(0, 100).map((a, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: 'https://dataengineerhub.blog/articles/' + a.slug + '/',
          name: a.title
        }))
      }
    }).replace(/</g, '\\u003c')}</script>

    <link rel="dns-prefetch" href="//app.dataengineerhub.blog">
    <link rel="preconnect" href="https://app.dataengineerhub.blog" crossorigin>
    <link rel="dns-prefetch" href="//pagead2.googlesyndication.com">
    <link rel="dns-prefetch" href="//googleads.g.doubleclick.net">
${CONSENT_MODE_V2_HTML}
    ${ADSENSE_LOADER_HTML}
    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
    <link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">
    <link rel="manifest" href="/manifest.json">
    <meta name="theme-color" content="#EFEAE1">
    <link rel="alternate" type="application/rss+xml" title="DataEngineer Hub RSS Feed" href="https://dataengineerhub.blog/rss.xml" />
    ${productionCssFile ? `<link rel="stylesheet" crossorigin href="${productionCssFile}">` : ''}


    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        background: linear-gradient(135deg, #F6F2EB 0%, #FCF4EF 50%, #FCF4EF 100%);
        color: #1B1A17;
        line-height: 1.6;
        min-height: 100vh;
      }
      .seo-content {
        max-width: 900px;
        margin: 0 auto;
        padding: 40px 20px;
        background: rgba(27, 26, 23, 0.05);
        backdrop-filter: blur(10px);
        border-radius: 16px;
        margin-top: 40px;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
      }
      .seo-content h1 {
        font-size: 2.5rem;
        margin-bottom: 1rem;
        background: linear-gradient(135deg, #B4441F 0%, #B4441F 50%, #B4441F 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
        line-height: 1.2;
      }
      .seo-content h2 { color: #9C3A1A; font-size: 1.6rem; margin-top: 2rem; margin-bottom: 0.8rem; }
      .seo-content p { color: #2F2C27; font-size: 1.1rem; margin-bottom: 1.2rem; line-height: 1.8; }
      .seo-content a { color: #B4441F; text-decoration: none; }
      .seo-content a:hover { text-decoration: underline; }
      /* SEO content + breadcrumbs stay visible for crawlers/AdSense. DO NOT hide. */
      .breadcrumb-nav { max-width: 900px; margin: 20px auto 0; padding: 0 20px; }
      .breadcrumb-list { position: relative; z-index: 1; display: flex; align-items: center; list-style: none; padding: 0; margin: -12px 0; font-size: 0.875rem; color: #5E584F; }
      .breadcrumb-item { display: flex; align-items: center; }
      .breadcrumb-link { color: #B4441F; text-decoration: none; display: flex; align-items: center; min-height: 44px; gap: 4px; }
      .breadcrumb-link:hover { color: #9C3A1A; text-decoration: underline; }
      .breadcrumb-separator { margin: 0 8px; color: #77705F; }
      .breadcrumb-current { color: #3F3B35; font-weight: 500; }
      .article-card {
        list-style: none;
        margin-bottom: 1rem;
        padding: 1.1rem 1.15rem;
        background: rgba(246, 242, 235, 0.55);
        border: 1px solid rgba(94, 88, 79, 0.18);
        border-radius: 14px;
      }
      .article-card-tags { margin-bottom: 0.45rem; }
      .article-card-title {
        display: block;
        color: #1B1A17;
        text-decoration: none;
        font-size: 1.12rem;
        font-weight: 700;
        line-height: 1.35;
      }
      .article-card-excerpt {
        color: #5E584F;
        font-size: 0.92rem;
        margin: 0.45rem 0 0.7rem;
        line-height: 1.55;
      }
      .article-card-cta {
        color: #9C3A1A;
        font-size: 0.85rem;
        font-weight: 600;
        text-decoration: none;
      }
      @media (max-width: 768px) {
        .seo-content { padding: 20px 15px; margin-top: 20px; }
        .seo-content h1 { font-size: 1.8rem; }
      }
      ${getSiteNavCSS()}
    </style>
  </head>
  <body>
    <div id="root">
      ${getSiteNavHTML()}
      <nav aria-label="Breadcrumb" class="breadcrumb-nav">
        <ol class="breadcrumb-list">
          <li class="breadcrumb-item"><a href="https://dataengineerhub.blog/" class="breadcrumb-link">Home</a></li>
          <li class="breadcrumb-separator">\u203A</li>
          <li class="breadcrumb-item breadcrumb-current" aria-current="page"><span>Articles</span></li>
        </ol>
      </nav>

      <div class="seo-content">
        <h1>All Data Engineering Articles</h1>
        <p>
          Welcome to the complete article library at DataEngineer Hub — <strong>in-depth articles</strong> covering
          the most important topics in modern data engineering, including cloud data warehouses, ETL and ELT pipelines,
          data orchestration, transformation tools, and programming best practices.
        </p>
        <p>
          Whether you are a beginner starting your data engineering journey or an experienced professional looking for advanced techniques,
          our tutorials provide practical, hands-on guidance with real-world examples and production-ready code snippets.
        </p>

        <h2>Browse by pillar</h2>
        ${articleListHTML}
        ${browseHTML}

        <div style="margin-top: 2rem; padding: 1.5rem; background: rgba(180, 68, 31,0.1); border-radius: 12px; border: 1px solid rgba(180, 68, 31,0.2);">
          <h2 style="font-size: 1.3rem; margin-top: 0;">About DataEngineer Hub</h2>
          <p style="margin-bottom: 0;">
            DataEngineer Hub is created by Sainath Reddy, a data engineer with extensive experience building
            scalable data pipelines using Snowflake, Apache Spark, dbt, Apache Airflow, and cloud platforms like AWS, Azure, and GCP.
            Every article is written from hands-on experience to help you master data engineering concepts and tools.
          </p>
        </div>

        <p style="margin-top: 2rem;"><a href="https://dataengineerhub.blog/" style="color:#9C3A1A;">← Back to Home</a></p>
      </div>
      ${hybridNewsletterHTML()}
      ${getSiteFooterHTML()}
    </div>

    ${productionJsFile ? `<script type="module" crossorigin src="${productionJsFile}"></script>` : ''}

    <script>
      window.addEventListener('react-mounted', function() {
        document.body.classList.add('react-loaded');
      }, { once: true });
      setTimeout(function() {
        if (!document.body.classList.contains('react-loaded')) {
          console.log('React not detected - showing static content');
        }
      }, 5000);
    </script>
  </body>
</html>`;
}

// ============================================================================
// CATEGORY PAGE HTML - Rich content with article listings per category
// ============================================================================

function generateCategoryPageHTML(category, categoryArticles, bundleFiles) {
  const { jsFile, cssFile } = bundleFiles;
  
  // 🔥 FIX: Some categories may not have slug — derive from name
  const catSlug = category.slug || category.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const pagePath = `/category/${catSlug}`;

  // ðŸ›¡ï¸ Sanitize WordPress-sourced category name
  const safeName = escapeHtml(category.name);
  const safeNameJsonLd = escapeJsonLd(category.name);

  const depth = pagePath.split('/').filter(Boolean).length;
  '../'.repeat(depth);

  const productionJsFile = jsFile;
  const productionCssFile = cssFile;

  new Date().toISOString();
  const catDescription = stripHTML(category.description || '').trim();

  // Automatic default descriptions based on category slug to enrich listing pages for crawlers
  const categoryIntroMap = {
    sql: "SQL is the language of data warehouses. Whether you write Snowflake SQL, BigQuery Standard SQL, T-SQL, or Spark SQL, the same fundamentals — joins, window functions, CTEs, and set operations — decide whether a query finishes in seconds or burns credits for an hour. These articles cover query optimization, modeling patterns, and the dialect differences that actually bite in production.",
    gcp: "Google Cloud's data stack centers on BigQuery, Cloud Storage, Dataflow, Pub/Sub, and Dataproc. These articles cover BigQuery cost control, SQL patterns, and how to land data from GCS or streaming pipelines without surprise on-demand slots.",
    salesforce: "Salesforce is a source system most data teams eventually have to ingest. These articles cover extracting CRM objects, handling API limits, and modeling Salesforce data in a warehouse so reporting stays consistent.",
    'developer-productivity': "Developer productivity for data engineers is keyboard shortcuts, AI coding assistants, terminal setup, and git workflow — not generic career advice. These articles cover the tools and habits that compound into faster reviews and fewer context switches.",
    airflow: "Apache Airflow is the leading open-source platform for workflow orchestration in data engineering. It allows you to programmatically author, schedule, and monitor complex data pipelines as Directed Acyclic Graphs (DAGs). Airflow is highly extensible and integrates with almost every modern data warehouse, processing engine, and cloud provider, making it an essential tool for orchestrating enterprise data workflows.",
    aws: "Amazon Web Services (AWS) is the foundation of many cloud-based data engineering platforms. Services like Amazon S3, AWS Glue, AWS EMR, and Amazon Redshift enable data teams to build scalable data lakes, process massive datasets, and run high-performance analytical queries. Master cloud-native architectures, serverless ETL pipelines, and cost-optimization strategies on AWS.",
    azure: "Microsoft Azure provides a comprehensive suite of cloud services for big data analytics and engineering. From Azure Data Lake Storage (ADLS) and Azure Data Factory (ADF) to Synapse Analytics and Azure Databricks, the platform allows you to ingest, transform, and analyze enterprise data at scale. Discover best practices for integrating and running workloads on Microsoft's cloud platform.",
    databricks: "Databricks is an industry-leading unified analytics platform built on top of Apache Spark and lakehouse architecture (Delta Lake). It enables collaborative data science, real-time streaming, and high-performance SQL analytics. Learn how to optimize Databricks clusters, deploy AI/ML agents, write PySpark jobs, and design robust Delta Lake architectures.",
    dbt: "dbt (data build tool) is the standard framework for data transformation inside the warehouse. It enables data teams to build, test, document, and deploy SQL-based transformation pipelines using software engineering best practices. Master dbt models, custom testing, documentation generation, and native data warehouse integrations (like Snowflake and BigQuery).",
    python: "Python is the primary programming language for modern data engineering. It is used to write data pipelines, interact with REST APIs, parse semi-structured file formats (like JSON, Parquet, and Avro), and orchestrate big data processing jobs. Learn PySpark, data manipulation with pandas/Polars, API integration patterns, and clean scripting best practices.",
    snowflake: "Snowflake is a cloud-based data platform that offers a unique multi-cluster shared-data architecture. It supports elastic compute scaling, zero-copy cloning, secure data sharing, and native semi-structured data support. Learn how to optimize query performance, manage costs, structure dbt projects, utilize Cortex AI, and build real-time streaming pipelines with Snowflake."
  };

  const defaultIntro = categoryIntroMap[catSlug.toLowerCase()] || '';
  const finalCatDescription = catDescription || defaultIntro;

  // Build article list HTML
  let articleListHTML = '';
  for (const article of categoryArticles) {
    const safeTitle = escapeHtml(article.title);
    const safeExcerpt = escapeHtml(article.excerpt);
    articleListHTML += `
              <li style="margin-bottom: 1.5rem; padding-bottom: 1.5rem; border-bottom: 1px solid rgba(27, 26, 23,0.08);">
                <a href="https://dataengineerhub.blog/articles/${article.slug}/" style="color: #24221E; text-decoration: none; font-size: 1.15rem; font-weight: 600; line-height: 1.4;">${safeTitle}</a>
                ${article.excerpt ? `<p style="color: #5E584F; font-size: 0.95rem; margin-top: 0.5rem; line-height: 1.6;">${safeExcerpt}</p>` : ''}
              </li>`;
  }

  const descriptionMeta = truncateMetaDescription(finalCatDescription || 'Browse ' + categoryArticles.length + ' articles about ' + safeName + ' on DataEngineer Hub. In-depth tutorials and guides for data engineers.');

  // Build the HTML using string concatenation to avoid template literal issues
  let html = '<!doctype html>\n<html lang="en">\n  <head>\n';
  html += '    <meta charset="UTF-8" />\n';
  html += '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n';
  html += '    <title>' + safeName + ' - Data Engineering Articles</title>\n';
  html += '    <meta name="description" content="' + escapeHtmlAttrSSG(descriptionMeta) + '" />\n';
  html += '    <link rel="canonical" href="' + canonicalUrl(pagePath) + '" />\n';
  var catRobots = (isAdSenseNoindexPath(pagePath))
    ? 'noindex, follow'
    : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';
  html += '    <meta name="robots" content="' + catRobots + '" />\n\n';
  html += '    <!-- Open Graph -->\n';
  html += '    <meta property="og:type" content="website" />\n';
  html += '    <meta property="og:url" content="' + canonicalUrl(pagePath) + '" />\n';
  html += '    <meta property="og:title" content="' + safeName + ' Articles" />\n';
  html += '    <meta property="og:description" content="Browse ' + categoryArticles.length + ' ' + safeName + ' tutorials and guides for data engineers." />\n';
  html += '    <meta property="og:site_name" content="DataEngineer Hub" />\n';
  html += '    <meta property="og:image" content="https://dataengineerhub.blog/og-image.jpg" />\n';
  html += '    <meta property="og:image:width" content="1200" />\n';
  html += '    <meta property="og:image:height" content="630" />\n';
  html += '    <meta property="og:locale" content="en_US" />\n';
  html += '    <link rel="dns-prefetch" href="//app.dataengineerhub.blog">\n';
  html += '    <link rel="preconnect" href="https://app.dataengineerhub.blog" crossorigin>\n';
  html += '    <link rel="dns-prefetch" href="//pagead2.googlesyndication.com">\n';
  html += '    <link rel="dns-prefetch" href="//googleads.g.doubleclick.net">\n';
  html += CONSENT_MODE_V2_HTML + '\n';
  html += ADSENSE_LOADER_HTML + '\n';
  html += '    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />\n';
  html += '    <link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">\n';
  html += '    <link rel="manifest" href="/manifest.json">\n';
  html += '    <meta name="theme-color" content="#EFEAE1">\n';
  html += '    <link rel="alternate" type="application/rss+xml" title="DataEngineer Hub RSS Feed" href="https://dataengineerhub.blog/rss.xml" />\n';
  if (productionCssFile) {
    html += '    <link rel="stylesheet" crossorigin href="' + productionCssFile + '">\n';
  }
  html += '\n    <style>\n';
  html += '      * { margin: 0; padding: 0; box-sizing: border-box; }\n';
  html += '      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: linear-gradient(135deg, #F6F2EB 0%, #FCF4EF 50%, #FCF4EF 100%); color: #1B1A17; line-height: 1.6; min-height: 100vh; }\n';
  html += '      .seo-content { max-width: 900px; margin: 0 auto; padding: 40px 20px; background: rgba(27, 26, 23,0.05); backdrop-filter: blur(10px); border-radius: 16px; margin-top: 40px; box-shadow: 0 8px 32px rgba(0,0,0,0.3); }\n';
  html += '      .seo-content h1 { font-size: 2.5rem; margin-bottom: 1rem; background: linear-gradient(135deg, #B4441F 0%, #B4441F 50%, #B4441F 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; line-height: 1.2; }\n';
  html += '      .seo-content h2 { color: #9C3A1A; font-size: 1.6rem; margin-top: 2rem; margin-bottom: 0.8rem; }\n';
  html += '      .seo-content p { color: #2F2C27; font-size: 1.1rem; margin-bottom: 1.2rem; line-height: 1.8; }\n';
  html += '      .seo-content a { color: #B4441F; text-decoration: none; }\n';
  html += '      .seo-content a:hover { text-decoration: underline; }\n';
  html += '      /* SEO content stays visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      /* Breadcrumbs stay visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      .breadcrumb-nav { max-width: 900px; margin: 20px auto 0; padding: 0 20px; }\n';
  html += '      .breadcrumb-list { position: relative; z-index: 1; display: flex; align-items: center; list-style: none; padding: 0; margin: -12px 0; font-size: 0.875rem; color: #5E584F; }\n';
  html += '      .breadcrumb-item { display: flex; align-items: center; }\n';
  html += '      .breadcrumb-link { color: #B4441F; text-decoration: none; display: flex; align-items: center; min-height: 44px; gap: 4px; }\n';
  html += '      .breadcrumb-link:hover { color: #9C3A1A; text-decoration: underline; }\n';
  html += '      .breadcrumb-separator { margin: 0 8px; color: #77705F; }\n';
  html += '      .breadcrumb-current { color: #3F3B35; font-weight: 500; }\n';
  html += '      @media (max-width: 768px) { .seo-content { padding: 20px 15px; margin-top: 20px; } .seo-content h1 { font-size: 1.8rem; } }\n';
  html += getSiteNavCSS() + '\n';
  html += '    </style>\n';
  html += '  </head>\n';
  html += '  <body>\n';
  html += '    <div id="root">\n';
  html += getSiteNavHTML() + '\n';
  html += '      <nav aria-label="Breadcrumb" class="breadcrumb-nav">\n';
  html += '        <ol class="breadcrumb-list">\n';
  html += '          <li class="breadcrumb-item"><a href="https://dataengineerhub.blog/" class="breadcrumb-link">Home</a></li>\n';
  html += '          <li class="breadcrumb-separator">&#8250;</li>\n';
  html += '          <li class="breadcrumb-item breadcrumb-current" aria-current="page"><span>' + safeName + '</span></li>\n';
  html += '        </ol>\n';
  html += '      </nav>\n\n';
  html += '      <div class="seo-content">\n';
  html += '        <h1>' + safeName + ' Articles</h1>\n';
  html += '        <p>\n';
  html += '          ' + (finalCatDescription ? finalCatDescription + ' ' : '') + 'Explore our collection of <strong>' + categoryArticles.length + ' in-depth articles</strong> about ' + safeName + '\n';
  html += '          on DataEngineer Hub. Each tutorial provides practical, hands-on guidance with real-world examples\n';
  html += '          to help you master ' + safeName + ' concepts and best practices.\n';
  html += '        </p>\n\n';
  html += '        <h2>All ' + safeName + ' Articles (' + categoryArticles.length + ')</h2>\n';
  html += '        <ul style="list-style: none; padding: 0;">\n';
  html += '          ' + articleListHTML + '\n';
  html += '        </ul>\n\n';
  if (categoryArticles.length === 0) {
    html += '        <p>This listing has no published tutorials yet. Use the <a href="https://dataengineerhub.blog/articles/">article library</a> or a related category hub instead of waiting on an empty archive.</p>\n';
  }
  html += '        <div style="margin-top: 2rem; display: flex; gap: 1rem; flex-wrap: wrap;">\n';
  html += '          <a href="https://dataengineerhub.blog/articles/" style="display: inline-block; padding: 12px 24px; background: linear-gradient(135deg, #E2A487, #E2A487); color: white; text-decoration: none; border-radius: 8px; font-weight: 500;">Browse All Articles</a>\n';
  html += '          <a href="https://dataengineerhub.blog/" style="display: inline-block; padding: 12px 24px; background: rgba(27, 26, 23,0.1); color: white; text-decoration: none; border-radius: 8px; font-weight: 500; border: 1px solid rgba(27, 26, 23,0.2);">&#8592; Back to Home</a>\n';
  html += '        </div>\n';
  html += '      </div>\n';
  html += getSiteFooterHTML() + '\n';
  html += '    </div>\n\n';
  html += '    <script type="application/ld+json">\n';
  html += '    {\n';
  html += '      "@context": "https://schema.org",\n';
  html += '      "@type": "CollectionPage",\n';
  html += '      "name": "' + safeNameJsonLd + ' Articles",\n';
  html += '      "description": "Browse ' + categoryArticles.length + ' articles about ' + safeNameJsonLd + ' on DataEngineer Hub",\n';
  html += '      "url": "' + canonicalUrl(pagePath) + '",\n';
  html += '      "publisher": { "@type": "Organization", "name": "DataEngineer Hub", "url": "https://dataengineerhub.blog" }\n';
  html += '    }\n';
  html += '    </script>\n\n';
  if (productionJsFile) {
    html += '    <script type="module" crossorigin src="' + productionJsFile + '"></script>\n\n';
  }
  html += '    <script>\n';
  html += '      window.addEventListener("react-mounted", function() {\n';
  html += '        document.body.classList.add("react-loaded");\n';
  html += '      }, { once: true });\n';
  html += '      setTimeout(function() {\n';
  html += '        if (!document.body.classList.contains("react-loaded")) {\n';
  html += '          console.log("React not detected - showing static content");\n';
  html += '        }\n';
  html += '      }, 5000);\n';
  html += '    </script>\n';
  html += '  </body>\n';
  html += '</html>';

  return html;
}

// ============================================================================
// MARKDOWN TO HTML CONVERTER - Lightweight converter for pSEO content
// ============================================================================

function markdownToHTML(md) {
  if (!md) return '';
  var html = md;

  // Convert code blocks (``` ... ```) first to protect their content
  var codeBlocks = [];
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, function(match, lang, code) {
    var idx = codeBlocks.length;
    codeBlocks.push('<pre style="background: rgba(0,0,0,0.4); padding: 1rem; border-radius: 8px; overflow-x: auto; margin: 1rem 0;"><code>' + code.replace(/</g, '&lt;').replace(/>/g, '&gt;').trim() + '</code></pre>');
    return '%%CODEBLOCK' + idx + '%%';
  });

  // Convert markdown tables
  html = html.replace(/\n\|(.+)\|\n\|[-| :]+\|\n((?:\|.+\|\n?)+)/g, function(match, headerRow, bodyRows) {
    var headers = headerRow.split('|').map(function(h) { return h.trim(); }).filter(function(h) { return h; });
    var tableHTML = '<div style="overflow-x: auto; margin: 1.5rem 0;"><table style="width: 100%; border-collapse: collapse; background: rgba(0,0,0,0.2); border-radius: 8px;">';
    tableHTML += '<thead><tr>';
    for (var i = 0; i < headers.length; i++) {
      tableHTML += '<th style="padding: 10px 14px; border-bottom: 2px solid rgba(180, 68, 31,0.3); color: #9C3A1A; text-align: left; font-weight: 600;">' + headers[i] + '</th>';
    }
    tableHTML += '</tr></thead><tbody>';
    var rows = bodyRows.trim().split('\n');
    for (var r = 0; r < rows.length; r++) {
      var cells = rows[r].split('|').map(function(c) { return c.trim(); }).filter(function(c) { return c; });
      tableHTML += '<tr>';
      for (var c = 0; c < cells.length; c++) {
        tableHTML += '<td style="padding: 8px 14px; border-bottom: 1px solid rgba(27, 26, 23,0.06); color: #2F2C27;">' + cells[c] + '</td>';
      }
      tableHTML += '</tr>';
    }
    tableHTML += '</tbody></table></div>';
    return tableHTML;
  });

  // Convert headers
  html = html.replace(/^#### (.+)$/gm, '<h4 style="color: #9C3A1A; font-size: 1.15rem; margin-top: 1.5rem; margin-bottom: 0.5rem;">$1</h4>');
  html = html.replace(/^### (.+)$/gm, '<h3 style="color: #9C3A1A; font-size: 1.3rem; margin-top: 1.8rem; margin-bottom: 0.6rem;">$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2 style="color: #9C3A1A; font-size: 1.6rem; margin-top: 2rem; margin-bottom: 0.8rem;">$1</h2>');

  // Convert bold and italic
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

  // Convert inline code
  html = html.replace(/`([^`]+)`/g, '<code style="background: rgba(0,0,0,0.3); padding: 2px 6px; border-radius: 4px; font-size: 0.9em;">$1</code>');

  // Convert unordered lists
  html = html.replace(/((?:^[\t ]*[-*] .+\n?)+)/gm, function(match) {
    var items = match.trim().split('\n');
    var listHTML = '<ul style="margin: 0.8rem 0; padding-left: 1.5rem;">';
    for (var i = 0; i < items.length; i++) {
      var item = items[i].replace(/^[\t ]*[-*] /, '').trim();
      if (item) {
        listHTML += '<li style="margin-bottom: 0.4rem; color: #2F2C27;">' + item + '</li>';
      }
    }
    listHTML += '</ul>';
    return listHTML;
  });

  // Convert numbered lists
  html = html.replace(/((?:^\d+\. .+\n?)+)/gm, function(match) {
    var items = match.trim().split('\n');
    var listHTML = '<ol style="margin: 0.8rem 0; padding-left: 1.5rem;">';
    for (var i = 0; i < items.length; i++) {
      var item = items[i].replace(/^\d+\. /, '').trim();
      if (item) {
        listHTML += '<li style="margin-bottom: 0.4rem; color: #2F2C27;">' + item + '</li>';
      }
    }
    listHTML += '</ol>';
    return listHTML;
  });

  // Convert paragraphs (double newlines)
  html = html.replace(/\n\n+/g, '</p><p style="color: #2F2C27; font-size: 1.1rem; margin-bottom: 1.2rem; line-height: 1.8;">');

  // Restore code blocks
  for (var i = 0; i < codeBlocks.length; i++) {
    html = html.replace('%%CODEBLOCK' + i + '%%', codeBlocks[i]);
  }

  // Wrap in paragraph if not starting with a block element
  if (html && !html.trim().match(/^<(h[1-6]|ul|ol|div|table|pre|p)/)) {
    html = '<p style="color: #2F2C27; font-size: 1.1rem; margin-bottom: 1.2rem; line-height: 1.8;">' + html;
  }
  if (html && !html.trim().match(/(\/h[1-6]|\/ul|\/ol|\/div|\/table|\/pre|\/p)>$/)) {
    html = html + '</p>';
  }

  return html;
}

// ============================================================================
// GLOSSARY HUB PAGE HTML - Listing page for all glossary terms (/glossary)
// ============================================================================

function generateGlossaryHubPageHTML(allGlossaryTerms, bundleFiles) {
  var jsFile = bundleFiles.jsFile;
  var cssFile = bundleFiles.cssFile;

  var productionJsFile = jsFile;
  var productionCssFile = cssFile;

  new Date().toISOString();

  // Group terms by category
  var categoryMap = {};
  for (var i = 0; i < allGlossaryTerms.length; i++) {
    var term = allGlossaryTerms[i];
    var cat = term.category || 'general';
    if (!categoryMap[cat]) {
      categoryMap[cat] = [];
    }
    categoryMap[cat].push(term);
  }

  // Batch 1 parity: React category order (categories.json) + label fix.
  var categoryNames = {};
  var categoryOrder = [];
  try {
    var catsJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'pseo', 'categories.json'), 'utf-8'));
    catsJson.forEach(function(c) { categoryNames[c.id] = c.name; categoryOrder.push(c.id); });
  } catch (e) { /* fall back to alphabetical below */ }
  var categoryKeys = categoryOrder.filter(function(k) { return categoryMap[k]; })
    .concat(Object.keys(categoryMap).filter(function(k) { return categoryOrder.indexOf(k) === -1; }).sort());
  function formatCategoryName(key) {
    if (key === 'etl-elt') return 'ETL / ELT';
    return categoryNames[key] || key.replace(/-/g, ' ').replace(/\b\w/g, function(l) { return l.toUpperCase(); });
  }
  var glossaryFacets = {};
  loadFacetRecordsSSG('glossary').forEach(function(r) { glossaryFacets[r.slug] = r.facets; });

  // Build the category sections HTML
  var categorySectionsHTML = '';
  var categoryNavHTML = '';
  var totalTerms = allGlossaryTerms.length;

  for (var c = 0; c < categoryKeys.length; c++) {
    var catKey = categoryKeys[c];
    var catTerms = categoryMap[catKey];
    var catDisplayName = formatCategoryName(catKey);

    // Sort terms alphabetically within each category
    catTerms.sort(function(a, b) {
      return a.term.localeCompare(b.term);
    });

    categoryNavHTML += '<a class="hybrid-chip" href="#glossary-' + catKey + '" style="display: inline-block; padding: 6px 14px; background: rgba(180, 68, 31,0.12); color: #9C3A1A; text-decoration: none; border-radius: 20px; font-size: 0.9rem; border: 1px solid rgba(180, 68, 31,0.25); margin: 4px;">' + escapeHtml(catDisplayName) + '</a>';

    categorySectionsHTML += '<div id="glossary-' + catKey + '" data-story="index" style="margin-top: 2.5rem;">';
    categorySectionsHTML += '<h2 style="color: #9C3A1A; font-size: 1.5rem; margin-bottom: 1rem; padding-bottom: 0.5rem; border-bottom: 1px solid rgba(156, 58, 26,0.2);">' + catDisplayName + '</h2>';
    categorySectionsHTML += '<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem;">';

    for (var t = 0; t < catTerms.length; t++) {
      var glossaryTerm = catTerms[t];
      var shortDef = glossaryTerm.shortDefinition || '';
      var gf = glossaryFacets[glossaryTerm.slug] || {};
      var pills = (gf.platforms || []).slice(0, 2).map(facetLabelSSG)
        .concat(gf.withExample ? ['With example'] : [])
        .map(function(x) { return '<span style="display:inline-block;padding:2px 8px;margin:6px 4px 0 0;border:1px solid rgba(27,26,23,0.15);border-radius:999px;font-size:0.75rem;color:#5E584F;">' + escapeHtml(x) + '</span>'; }).join('');

      categorySectionsHTML += '<a class="hybrid-card" href="https://dataengineerhub.blog/glossary/' + glossaryTerm.slug + '/" style="display: block; padding: 1.2rem; background: rgba(0,0,0,0.2); border-radius: 10px; border: 1px solid rgba(27, 26, 23,0.08); text-decoration: none; transition: border-color 0.2s;">';
      categorySectionsHTML += '<h3 style="color: #24221E; font-size: 1.1rem; margin-bottom: 0.4rem; font-weight: 600;">' + escapeHtml(glossaryTerm.term) + '</h3>';
      categorySectionsHTML += '<p style="color: #5E584F; font-size: 0.9rem; line-height: 1.5; margin: 0;">' + escapeHtml(shortDef) + '</p>' + pills;
      categorySectionsHTML += '</a>';
    }

    categorySectionsHTML += '</div>';
    categorySectionsHTML += '</div>';
  }

  var html = '<!doctype html>\n';
  html += '<html lang="en">\n';
  html += '  <head>\n';
  html += '    <meta charset="UTF-8" />\n';
  html += '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n';
  var hubTitle = glossaryHubTitle(totalTerms);
  var hubDescription = truncateMetaDescription('Comprehensive data engineering glossary with ' + totalTerms + ' key terms explained. Learn about ETL, data warehousing, streaming, orchestration, cloud platforms, and more.');
  var hubRobots = robotsForWordCount(9999, '/glossary');
  html += '    <title>' + escapeHtml(hubTitle) + '</title>\n';
  html += '    <meta name="description" content="' + escapeHtmlAttrSSG(hubDescription) + '" />\n';
  html += '    <link rel="canonical" href="https://dataengineerhub.blog/glossary/" />\n';
  html += '    <meta name="robots" content="' + hubRobots + '" />\n';
  html += '\n';
  html += '    <!-- Open Graph -->\n';
  html += '    <meta property="og:type" content="website" />\n';
  html += '    <meta property="og:url" content="https://dataengineerhub.blog/glossary/" />\n';
  html += '    <meta property="og:title" content="' + escapeHtmlAttrSSG(hubTitle) + '" />\n';
  html += '    <meta property="og:description" content="' + escapeHtmlAttrSSG(hubDescription) + '" />\n';
  html += '    <meta property="og:site_name" content="DataEngineer Hub" />\n';
  html += '    <meta property="og:image" content="https://dataengineerhub.blog/og-image.jpg" />\n';
  html += '    <meta property="og:image:width" content="1200" />\n';
  html += '    <meta property="og:image:height" content="630" />\n';
  html += '    <meta property="og:locale" content="en_US" />\n';
  html += '\n';
  html += '\n';
  html += '    <link rel="dns-prefetch" href="//app.dataengineerhub.blog">\n';
  html += '    <link rel="preconnect" href="https://app.dataengineerhub.blog" crossorigin>\n';
  html += '    <link rel="dns-prefetch" href="//pagead2.googlesyndication.com">\n';
  html += '    <link rel="dns-prefetch" href="//googleads.g.doubleclick.net">\n';
  html += CONSENT_MODE_V2_HTML + '\n';
  html += ADSENSE_LOADER_HTML + '\n';
  html += '    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />\n';
  html += '    <link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">\n';
  html += '    <link rel="manifest" href="/manifest.json">\n';
  html += '    <meta name="theme-color" content="#EFEAE1">\n';
  html += '    <link rel="alternate" type="application/rss+xml" title="DataEngineer Hub RSS Feed" href="https://dataengineerhub.blog/rss.xml" />\n';
  html += (productionCssFile ? '    <link rel="stylesheet" crossorigin href="' + productionCssFile + '">\n' : '');
  html += '\n';
  html += '    <style>\n';
  html += '      * { margin: 0; padding: 0; box-sizing: border-box; }\n';
  html += '      body {\n';
  html += '        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;\n';
  html += '        background: linear-gradient(135deg, #F6F2EB 0%, #FCF4EF 50%, #FCF4EF 100%);\n';
  html += '        color: #1B1A17;\n';
  html += '        line-height: 1.6;\n';
  html += '        min-height: 100vh;\n';
  html += '      }\n';
  html += '      .seo-content {\n';
  html += '        max-width: 1000px;\n';
  html += '        margin: 0 auto;\n';
  html += '        padding: 40px 20px;\n';
  html += '        background: rgba(27, 26, 23, 0.05);\n';
  html += '        backdrop-filter: blur(10px);\n';
  html += '        border-radius: 16px;\n';
  html += '        margin-top: 40px;\n';
  html += '        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);\n';
  html += '      }\n';
  html += '      .seo-content h1 {\n';
  html += '        font-size: 2.5rem;\n';
  html += '        margin-bottom: 1rem;\n';
  html += '        background: linear-gradient(135deg, #B4441F 0%, #B4441F 50%, #B4441F 100%);\n';
  html += '        -webkit-background-clip: text;\n';
  html += '        -webkit-text-fill-color: transparent;\n';
  html += '        background-clip: text;\n';
  html += '        line-height: 1.2;\n';
  html += '      }\n';
  html += '      .seo-content h2 { color: #9C3A1A; font-size: 1.6rem; margin-top: 2rem; margin-bottom: 0.8rem; }\n';
  html += '      .seo-content p { color: #2F2C27; font-size: 1.1rem; margin-bottom: 1.2rem; line-height: 1.8; }\n';
  html += '      .seo-content a { color: #B4441F; text-decoration: none; }\n';
  html += '      .seo-content a:hover { text-decoration: underline; }\n';
  html += '      /* SEO content stays visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      /* Breadcrumbs stay visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      .breadcrumb-nav { max-width: 1000px; margin: 20px auto 0; padding: 0 20px; }\n';
  html += '      .breadcrumb-list { position: relative; z-index: 1; display: flex; align-items: center; list-style: none; padding: 0; margin: -12px 0; font-size: 0.875rem; color: #5E584F; }\n';
  html += '      .breadcrumb-item { display: flex; align-items: center; }\n';
  html += '      .breadcrumb-link { color: #B4441F; text-decoration: none; display: flex; align-items: center; min-height: 44px; gap: 4px; }\n';
  html += '      .breadcrumb-link:hover { color: #9C3A1A; text-decoration: underline; }\n';
  html += '      .breadcrumb-separator { margin: 0 8px; color: #77705F; }\n';
  html += '      .breadcrumb-current { color: #3F3B35; font-weight: 500; }\n';
  html += '      @media (max-width: 768px) {\n';
  html += '        .seo-content { padding: 20px 15px; margin-top: 20px; }\n';
  html += '        .seo-content h1 { font-size: 1.8rem; }\n';
  html += '      }\n';
  html += getSiteNavCSS() + '\n';
  html += getHybridSSGCSS('hub') + '\n';
  html += '    </style>\n';
  html += '  </head>\n';
  html += '  <body>\n';
  html += '    <div id="root">\n';
  html += getSiteNavHTML() + '\n';
  html += '      <nav aria-label="Breadcrumb" class="breadcrumb-nav">\n';
  html += '        <ol class="breadcrumb-list">\n';
  html += '          <li class="breadcrumb-item"><a href="https://dataengineerhub.blog/" class="breadcrumb-link">Home</a></li>\n';
  html += '          <li class="breadcrumb-separator">\u203A</li>\n';
  html += '          <li class="breadcrumb-item breadcrumb-current" aria-current="page"><span>Glossary</span></li>\n';
  html += '        </ol>\n';
  html += '      </nav>\n';
  html += '\n';
  html += '      <div class="seo-content">\n';
  html += '        <p class="hybrid-kicker">Reference &middot; Glossary</p>\n';
  html += '        <h1 data-story="hero">Data Engineering Glossary</h1>\n';
  html += '        <p>' + escapeHtml(HUB_STANDFIRST.glossary) + ' Search above, browse by category below, then take the decision in Concepts.</p>\n';
  html += '        <h2>Browse by Category</h2>\n';
  html += '        <div style="display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 1rem;">\n';
  html += '          ' + categoryNavHTML + '\n';
  html += '        </div>\n';
  html += '\n';
  html += categorySectionsHTML;
  html += '\n';
  html += '        <div data-story="related" style="margin-top: 2.5rem; padding: 1.5rem; background: rgba(180, 68, 31,0.1); border-radius: 12px; border: 1px solid rgba(180, 68, 31,0.2);">\n';
  html += '          <h2 style="font-size: 1.3rem; margin-top: 0;">Explore More</h2>\n';
  html += '          <p style="margin-bottom: 0.5rem;">\n';
  html += '            Looking for side-by-side tool comparisons? Check out our <a href="https://dataengineerhub.blog/compare/">Data Engineering Comparisons</a> hub\n';
  html += '            to see how popular tools like Snowflake, Databricks, Spark, Kafka, and more stack up against each other.\n';
  html += '          </p>\n';
  html += '          <p style="margin-bottom: 0;">\n';
  html += '            For hands-on tutorials and in-depth guides, browse our <a href="https://dataengineerhub.blog/articles/">full article library</a>.\n';
  html += '          </p>\n';
  html += '        </div>\n';
  html += '\n';
  html += '        <a href="https://dataengineerhub.blog/" style="display: inline-block; margin-top: 2rem; padding: 12px 24px; background: linear-gradient(135deg, #E2A487, #E2A487); color: white; text-decoration: none; border-radius: 8px; font-weight: 500;">\u2190 Back to Home</a>\n';
  html += '      </div>\n';
  html += hybridNewsletterHTML() + '\n';
  html += getSiteFooterHTML() + '\n';
  html += '    </div>\n';
  html += '\n';
  if (!isNoindexRobots(hubRobots)) {
  html += '    <script type="application/ld+json">\n';
  html += '    {\n';
  html += '      "@context": "https://schema.org",\n';
  html += '      "@type": "CollectionPage",\n';
  html += '      "name": "Data Engineering Glossary",\n';
  html += '      "description": "Comprehensive glossary of ' + totalTerms + ' data engineering terms and concepts",\n';
  html += '      "url": "https://dataengineerhub.blog/glossary",\n';
  html += '      "numberOfItems": ' + totalTerms + ',\n';
  html += '      "publisher": {\n';
  html += '        "@type": "Organization",\n';
  html += '        "name": "DataEngineer Hub",\n';
  html += '        "url": "https://dataengineerhub.blog"\n';
  html += '      }\n';
  html += '    }\n';
  html += '    </script>\n';
  html += '\n';

  // ItemList schema for glossary terms
  html += '    <script type="application/ld+json">\n';
  html += '    {\n';
  html += '      "@context": "https://schema.org",\n';
  html += '      "@type": "ItemList",\n';
  html += '      "name": "Data Engineering Glossary Terms",\n';
  html += '      "numberOfItems": ' + totalTerms + ',\n';
  html += '      "itemListElement": [\n';
  for (var ili = 0; ili < allGlossaryTerms.length; ili++) {
    var listTerm = allGlossaryTerms[ili];
    html += '        { "@type": "ListItem", "position": ' + (ili + 1) + ', "name": "' + listTerm.term.replace(/"/g, '\\"') + '", "url": "https://dataengineerhub.blog/glossary/' + listTerm.slug + '/" }';
    html += (ili < allGlossaryTerms.length - 1 ? ',\n' : '\n');
  }
  html += '      ]\n';
  html += '    }\n';
  html += '    </script>\n';
  html += '\n';

  // BreadcrumbList schema
  html += '    <script type="application/ld+json">\n';
  html += '    {\n';
  html += '      "@context": "https://schema.org",\n';
  html += '      "@type": "BreadcrumbList",\n';
  html += '      "itemListElement": [\n';
  html += '        { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://dataengineerhub.blog/" },\n';
  html += '        { "@type": "ListItem", "position": 2, "name": "Glossary" }\n';
  html += '      ]\n';
  html += '    }\n';
  html += '    </script>\n';
  html += '\n';
  }

  html += (productionJsFile ? '    <script type="module" crossorigin src="' + productionJsFile + '"></script>\n' : '');
  html += '\n';
  html += '    <script>\n';
  html += '      window.addEventListener("react-mounted", function() {\n';
  html += '        document.body.classList.add("react-loaded");\n';
  html += '      }, { once: true });\n';
  html += '      setTimeout(function() {\n';
  html += '        if (!document.body.classList.contains("react-loaded")) {\n';
  html += '          console.log("React not detected - showing static content");\n';
  html += '        }\n';
  html += '      }, 5000);\n';
  html += '    </script>\n';
  html += '  </body>\n';
  html += '</html>';

  return html;
}

// ============================================================================
// GLOSSARY PAGE HTML GENERATION - Rich definition pages for pSEO
// ============================================================================

function generateGlossaryPageHTML(term, allGlossaryTerms, bundleFiles, allArticleSummaries) {
  var jsFile = bundleFiles.jsFile;
  var cssFile = bundleFiles.cssFile;
  var pagePath = '/glossary/' + term.slug;

  var depth = pagePath.split('/').filter(Boolean).length;
  '../'.repeat(depth);

  var productionJsFile = jsFile;
  var productionCssFile = cssFile;

  new Date().toISOString();

  // Build key points HTML
  var keyPointsHTML = '';
  if (term.keyPoints && term.keyPoints.length > 0) {
    keyPointsHTML += '<div data-story="section"><h2 style="color: #9C3A1A; font-size: 1.6rem; margin-top: 2rem; margin-bottom: 0.8rem;">Key Points</h2>';
    keyPointsHTML += '<ul style="margin: 0.8rem 0; padding-left: 1.5rem;">';
    for (var i = 0; i < term.keyPoints.length; i++) {
      keyPointsHTML += '<li style="margin-bottom: 0.6rem; color: #2F2C27; line-height: 1.7;">' + term.keyPoints[i] + '</li>';
    }
    keyPointsHTML += '</ul></div>';
  }

  // De-duplication guards (React parity): field-story paragraphs already
  // in the definition and FAQ answers restating it render only once.
  var practitionerIntro = stripContainedParagraphs(term.practitionerIntro, term.fullDefinition);
  var visibleFaqs = dedupeFaqs(term.faqs, [term.shortDefinition, term.fullDefinition].filter(Boolean).join(' '));
  // Build FAQ HTML and schema
  var faqHTML = '';
  var faqSchemaItems = '';
  if (visibleFaqs.length > 0) {
    faqHTML += '<div data-story="faq"><h2 style="color: #9C3A1A; font-size: 1.6rem; margin-top: 2.5rem; margin-bottom: 1rem;">Frequently Asked Questions</h2>';
    for (var f = 0; f < visibleFaqs.length; f++) {
      var faq = visibleFaqs[f];
      faqHTML += '<div style="margin-bottom: 1.5rem; padding: 1.2rem; background: rgba(0,0,0,0.2); border-radius: 10px; border-left: 3px solid #B4441F;">';
      faqHTML += '<h3 style="color: #24221E; font-size: 1.15rem; margin-bottom: 0.5rem;">' + escapeHtml(faq.question) + '</h3>';
      faqHTML += '<p style="color: #3F3B35; font-size: 1.05rem; line-height: 1.7; margin: 0;">' + escapeHtml(faq.answer) + '</p>';
      faqHTML += '</div>';
      if (f > 0) faqSchemaItems += ',';
      faqSchemaItems += '{"@type":"Question","name":' + escapeJsonForScript(faq.question) + ',"acceptedAnswer":{"@type":"Answer","text":' + escapeJsonForScript(faq.answer.replace(/\n/g, ' ')) + '}}';
    }
    faqHTML += '</div>';
  }

  // Related links: relevance-resolved graph (same as React), real titles.
  var relatedHTML = relatedLinksHTML('glossary', term.slug);
  try {
    var conceptSlug = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'conceptWiring.json'), 'utf-8')).glossaryToConcept[term.slug];
    if (conceptSlug) {
      relatedHTML += '<div data-story="related"><h2>Production atlas</h2><ul class="hybrid-related-list"><li><a href="https://dataengineerhub.blog/concepts/' + conceptSlug + '/">' + escapeHtml(term.term) + ' in the Concepts atlas</a></li></ul></div>';
    }
  } catch (e) { /* wiring map optional at build */ }

  // Build related tools HTML
  var toolsHTML = '';
  if (term.relatedTools && term.relatedTools.length > 0) {
    toolsHTML += '<div data-story="related"><h2 style="color: #9C3A1A; font-size: 1.6rem; margin-top: 2.5rem; margin-bottom: 1rem;">Related Tools</h2>';
    toolsHTML += '<ul class="hybrid-related-list">';
    for (var tl = 0; tl < term.relatedTools.length; tl++) {
      toolsHTML += '<li>' + term.relatedTools[tl] + '</li>';
    }
    toolsHTML += '</ul></div>';
  }

  // Build external links HTML
  var linksHTML = '';
  if (term.externalLinks && term.externalLinks.length > 0) {
    linksHTML += '<div data-story="related"><h2 style="color: #9C3A1A; font-size: 1.6rem; margin-top: 2.5rem; margin-bottom: 1rem;">Learn More</h2>';
    linksHTML += '<ul class="hybrid-related-list">';
    for (var el = 0; el < term.externalLinks.length; el++) {
      var link = term.externalLinks[el];
      linksHTML += '<li style="margin-bottom: 0.75rem;"><a href="' + link.url + '" target="_blank" rel="noopener noreferrer" style="color: #B4441F; text-decoration: none; font-size: 1.05rem;">&#8599; ' + link.title + '</a></li>';
    }
    linksHTML += '</ul></div>';
  }

  // Convert fullDefinition markdown to HTML
  var fullDefHTML = markdownToHTML(term.fullDefinition || '');

  var faqText = '';
  if (term.faqs) {
    for (var gfi = 0; gfi < term.faqs.length; gfi++) {
      faqText += (term.faqs[gfi].question || '') + ' ' + (term.faqs[gfi].answer || '') + ' ';
    }
  }
  var glossaryWordCount = countPlainWords(
    term.shortDefinition,
    term.fullDefinition,
    term.practitionerIntro,
    term.gotchas,
    term.keyPoints,
    faqText
  );
  var robotsDirective = robotsForWordCount(glossaryWordCount, pagePath);

  // Category display name
  var categoryDisplay = (term.category || '').replace(/-/g, ' ').replace(/\b\w/g, function(l) { return l.toUpperCase(); });

  var pageTitle = glossaryTitle(term);
  var descriptionMeta = truncateMetaDescription(term.shortDefinition || ('Learn what ' + term.term + ' means in data engineering. Comprehensive definition, key points, and FAQs.'));

  // Build HTML
  var html = '<!doctype html>\n<html lang="en">\n  <head>\n';
  html += '    <meta charset="UTF-8" />\n';
  html += '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n';
  html += '    <title>' + escapeHtml(pageTitle) + '</title>\n';
  html += '    <meta name="description" content="' + escapeHtmlAttrSSG(descriptionMeta) + '" />\n';
  if (term.keywords && term.keywords.length) html += '    <meta name="keywords" content="' + escapeHtmlAttrSSG(term.keywords.join(', ')) + '" />\n';
  html += '    <link rel="canonical" href="' + canonicalUrl(pagePath) + '" />\n';
  html += '    <meta name="robots" content="' + robotsDirective + '" />\n\n';
  html += '    <!-- Open Graph -->\n';
  html += '    <meta property="og:type" content="article" />\n';
  html += '    <meta property="og:url" content="' + canonicalUrl(pagePath) + '" />\n';
  html += '    <meta property="og:title" content="' + escapeHtmlAttrSSG(pageTitle) + '" />\n';
  html += '    <meta property="og:description" content="' + escapeHtmlAttrSSG(descriptionMeta) + '" />\n';
  html += '    <meta property="og:site_name" content="DataEngineer Hub" />\n';
  html += '    <meta property="og:image" content="https://dataengineerhub.blog/og-image.jpg" />\n';
  html += '    <meta property="og:image:width" content="1200" />\n';
  html += '    <meta property="og:image:height" content="630" />\n';
  html += '    <meta property="og:locale" content="en_US" />\n';
  html += '    <link rel="dns-prefetch" href="//app.dataengineerhub.blog">\n';
  html += '    <link rel="preconnect" href="https://app.dataengineerhub.blog" crossorigin>\n';
  html += '    <link rel="dns-prefetch" href="//pagead2.googlesyndication.com">\n';
  html += '    <link rel="dns-prefetch" href="//googleads.g.doubleclick.net">\n';
  html += CONSENT_MODE_V2_HTML + '\n';
  html += ADSENSE_LOADER_HTML + '\n';
  html += '    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />\n';
  html += '    <link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">\n';
  html += '    <link rel="manifest" href="/manifest.json">\n';
  html += '    <meta name="theme-color" content="#EFEAE1">\n';
  html += '    <link rel="alternate" type="application/rss+xml" title="DataEngineer Hub RSS Feed" href="https://dataengineerhub.blog/rss.xml" />\n';
  if (productionCssFile) {
    html += '    <link rel="stylesheet" crossorigin href="' + productionCssFile + '">\n';
  }
  html += '\n    <style>\n';
  html += '      * { margin: 0; padding: 0; box-sizing: border-box; }\n';
  html += '      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: linear-gradient(135deg, #F6F2EB 0%, #FCF4EF 50%, #FCF4EF 100%); color: #1B1A17; line-height: 1.6; min-height: 100vh; }\n';
  html += '      .seo-content { max-width: 900px; margin: 0 auto; padding: 40px 20px; background: rgba(27, 26, 23,0.05); backdrop-filter: blur(10px); border-radius: 16px; margin-top: 40px; box-shadow: 0 8px 32px rgba(0,0,0,0.3); }\n';
  html += '      .seo-content h1 { font-size: 2.5rem; margin-bottom: 1rem; background: linear-gradient(135deg, #B4441F 0%, #B4441F 50%, #B4441F 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; line-height: 1.2; }\n';
  html += '      .seo-content h2 { color: #9C3A1A; font-size: 1.6rem; margin-top: 2rem; margin-bottom: 0.8rem; }\n';
  html += '      .seo-content p { color: #2F2C27; font-size: 1.1rem; margin-bottom: 1.2rem; line-height: 1.8; }\n';
  html += '      .seo-content a { color: #B4441F; text-decoration: none; }\n';
  html += '      .seo-content a:hover { text-decoration: underline; }\n';
  html += '      /* SEO content stays visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      /* Breadcrumbs stay visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      .breadcrumb-nav { max-width: 900px; margin: 20px auto 0; padding: 0 20px; }\n';
  html += '      .breadcrumb-list { position: relative; z-index: 1; display: flex; align-items: center; list-style: none; padding: 0; margin: -12px 0; font-size: 0.875rem; color: #5E584F; }\n';
  html += '      .breadcrumb-item { display: flex; align-items: center; }\n';
  html += '      .breadcrumb-link { color: #B4441F; text-decoration: none; display: flex; align-items: center; min-height: 44px; gap: 4px; }\n';
  html += '      .breadcrumb-link:hover { color: #9C3A1A; text-decoration: underline; }\n';
  html += '      .breadcrumb-separator { margin: 0 8px; color: #77705F; }\n';
  html += '      .breadcrumb-current { color: #3F3B35; font-weight: 500; }\n';
  html += '      @media (max-width: 768px) { .seo-content { padding: 20px 15px; margin-top: 20px; } .seo-content h1 { font-size: 1.8rem; } }\n';
  html += getSiteNavCSS() + '\n';
  html += getHybridSSGCSS('detail') + '\n';
  html += '    </style>\n';
  html += '  </head>\n';
  html += '  <body>\n';
  html += '    <div id="root">\n';
  html += getSiteNavHTML() + '\n';

  // Main content — detail v3: one breadcrumb line, title, inline byline.
  html += '      ' + hybridShellOpenHTML('glossary') + '\n';
  html += '        ' + hybridBreadcrumbHTML('Glossary', '/glossary/', categoryDisplay);
  html += '        <h1>What is ' + term.term + '?</h1>\n';
  html += '        ' + authorBylineHTML(term.lastUpdated);
  html += '        <div class="u2-pullquote" data-story="lead"><p class="u2-kicker">Definition — what it is</p><p class="u2-pullquote-text">' + escapeHtml(term.shortDefinition || '') + '</p></div>\n';
  try {
    var canonConcept = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'conceptWiring.json'), 'utf-8')).glossaryToConcept[term.slug];
    html += '<div data-story="table">' + canonicalTableHTML('glossary', canonConcept ? { concept: '/concepts/' + canonConcept + '/' } : {}) + '</div>';
  } catch (e) { html += '<div data-story="table">' + canonicalTableHTML('glossary', {}) + '</div>'; }

  html += '        ' + keyPointsHTML + '\n\n';
  if (term.gotchas) {
    html += '        <section class="u2-gotchas" data-story="section"><h2>Gotchas &amp; what I would actually do</h2>\n';
    html += '        <div class="full-definition">\n';
    html += '          ' + markdownToHTML(term.gotchas) + '\n';
    html += '        </div></section>\n\n';
  }
  if (practitionerIntro) {
    html += '        <div data-story="section"><h2>From the field</h2>\n';
    html += '        <div class="full-definition">\n';
    html += '          ' + markdownToHTML(practitionerIntro) + '\n';
    html += '        </div></div>\n\n';
  }
  html += '        <div class="full-definition">\n';
  html += '          ' + tagStoryHeadings(fullDefHTML) + '\n';
  html += '        </div>\n\n';

  // FAQs
  html += '        ' + faqHTML + '\n\n';

  // Related terms
  html += '        ' + relatedHTML + '\n\n';

  // Related tools
  html += '        ' + toolsHTML + '\n\n';

  // External links
  html += '        ' + linksHTML + '\n\n';

  // Navigation buttons
  html += '<div data-story="ladder">' + ladderHTML(topUpRungs([], 3)) + '</div>';
  html += '        <p style="margin-top: 2.5rem;"><a href="https://dataengineerhub.blog/glossary/">&larr; All glossary terms</a> &middot; <a href="https://dataengineerhub.blog/articles/">Read articles</a></p>\n';
  html += '      ' + hybridShellCloseHTML() + '\n';
  html += getSiteFooterHTML() + '\n';
  html += '    </div>\n\n';

  // Schema — suppressed on noindex pages; TechArticle + FAQ + breadcrumb
  // + DefinedTerm when indexable (same builders as React).
  html += schemaScriptsHTML([
    {
      '@context': 'https://schema.org',
      '@type': 'DefinedTerm',
      name: term.term,
      description: term.shortDefinition,
      url: canonicalUrl(pagePath),
      inDefinedTermSet: {
        '@type': 'DefinedTermSet',
        name: 'Data Engineering Glossary',
        url: 'https://dataengineerhub.blog/glossary/',
      },
    },
    buildTechArticleSchema({
      title: pageTitle,
      description: descriptionMeta,
      pathname: pagePath,
      dateModified: term.lastUpdated,
      section: 'Glossary',
      keywords: term.keywords,
    }),
    buildFaqSchema(visibleFaqs),
    buildBreadcrumbSchema([
      { name: 'Home', pathname: '/' },
      { name: 'Glossary', pathname: '/glossary' },
      { name: term.term },
    ]),
  ], robotsDirective);

  // React bootstrap
  if (productionJsFile) {
    html += '    <script type="module" crossorigin src="' + productionJsFile + '"></script>\n\n';
  }
  html += '    <script>\n';
  html += '      window.addEventListener("react-mounted", function() {\n';
  html += '        document.body.classList.add("react-loaded");\n';
  html += '      }, { once: true });\n';
  html += '      setTimeout(function() {\n';
  html += '        if (!document.body.classList.contains("react-loaded")) {\n';
  html += '          console.log("React not detected - showing static content");\n';
  html += '        }\n';
  html += '      }, 5000);\n';
  html += '    </script>\n';
  html += '  </body>\n';
  html += '</html>';

  return finalizeHybridDetailHTML(html);
}

// ============================================================================
// COMPARE HUB PAGE HTML - Listing page for all comparisons (/compare)
// ============================================================================

// ============================================================================
// PLAIN ENGLISH PAGES - analogy-first dictionary (28 Dec 2026, design A
// cream cute cards + diagram-v2 mix; React parity in PlainEnglishPage.jsx).
// Only live terms (tldr + analogy) get pages; planned terms are hub chips.
// ============================================================================
// Image sizes = actual rendered slot (28 Dec 2026 perf audit). Bands cover
// BOTH this SSG geometry (.pe-wrap 1120px, grid 700/1024) and the React
// geometry (deh-frame 1400px, grid 640/1024), wider of the two, so the
// variant picked on SSG paint is reused after React mounts. Keep identical
// to HUB_IMG_SIZES/HERO_IMG_SIZES in src/pages/PlainEnglishPage.jsx.
// Hero preload imagesizes MUST equal the hero img sizes exactly, and
// imagesrcset must equal its srcset, or the browser downloads two variants.
const TECHNICAL_DICTIONARY_HUB_IMG_SIZES = '(max-width: 699px) calc(100vw - 100px), (max-width: 1023px) calc(50vw - 100px), (max-width: 1120px) calc(33.333vw - 98px), (max-width: 1399px) calc(33.333vw - 112px), 356px';
const TECHNICAL_DICTIONARY_HERO_IMG_SIZES = '(max-width: 639px) calc(100vw - 92px), (max-width: 807px) calc(100vw - 108px), 700px';
function technicalDictionaryShellHTML({ title, description, pagePath, robots, bodyHTML, schemaHTML, bundleFiles, ogImage, preloadImageSrcSet }) {
  var ogImageUrl = ogImage ? SITE_ORIGIN + ogImage.path : SITE_ORIGIN + '/og-image.jpg';
  var ogImageWidth = ogImage ? ogImage.width : 1200;
  var ogImageHeight = ogImage ? ogImage.height : 630;
  var ogImageAlt = ogImage ? ogImage.alt : 'DataEngineer Hub — Data Engineering Tutorials';
  var html = '<!doctype html>\n<html lang="en">\n  <head>\n';
  html += '    <meta charset="UTF-8" />\n';
  html += '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n';
  html += '    <title>' + escapeHtml(title) + '</title>\n';
  html += '    <meta name="description" content="' + escapeHtmlAttrSSG(description) + '" />\n';
  html += '    <link rel="canonical" href="' + canonicalUrl(pagePath) + '" />\n';
  html += '    <meta name="robots" content="' + robots + '" />\n';
  if (preloadImageSrcSet) html += '    <link rel="preload" as="image" imagesrcset="' + escapeHtmlAttrSSG(preloadImageSrcSet) + '" imagesizes="' + TECHNICAL_DICTIONARY_HERO_IMG_SIZES + '" fetchpriority="high">\n';
  html += '    <meta property="og:type" content="website" />\n';
  html += '    <meta property="og:url" content="' + canonicalUrl(pagePath) + '" />\n';
  html += '    <meta property="og:title" content="' + escapeHtmlAttrSSG(title) + '" />\n';
  html += '    <meta property="og:description" content="' + escapeHtmlAttrSSG(description) + '" />\n';
  html += '    <meta property="og:site_name" content="DataEngineer Hub" />\n';
  html += '    <meta property="og:image" content="' + ogImageUrl + '" />\n';
  html += '    <meta property="og:image:width" content="' + ogImageWidth + '" />\n';
  html += '    <meta property="og:image:height" content="' + ogImageHeight + '" />\n';
  html += '    <meta property="og:image:alt" content="' + escapeHtmlAttrSSG(ogImageAlt) + '" />\n';
  html += '    <meta property="og:locale" content="en_US" />\n';
  html += '    <meta name="twitter:card" content="summary_large_image" />\n';
  html += '    <meta name="twitter:title" content="' + escapeHtmlAttrSSG(title) + '" />\n';
  html += '    <meta name="twitter:description" content="' + escapeHtmlAttrSSG(description) + '" />\n';
  html += '    <meta name="twitter:image" content="' + ogImageUrl + '" />\n';
  html += '    <meta name="twitter:image:alt" content="' + escapeHtmlAttrSSG(ogImageAlt) + '" />\n';
  html += CONSENT_MODE_V2_HTML + '\n';
  html += ADSENSE_LOADER_HTML + '\n';
  html += '    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />\n';
  html += '    <link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">\n';
  html += '    <link rel="manifest" href="/manifest.json">\n';
  html += '    <meta name="theme-color" content="#fff6e8">\n';
  html += (bundleFiles.cssFile ? '    <link rel="stylesheet" crossorigin href="' + bundleFiles.cssFile + '">\n' : '');
  html += '    <style>\n      * { margin: 0; padding: 0; box-sizing: border-box; }\n';
  html += '      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background-color: #fff6e8; background-image: radial-gradient(#f3dfc2 1.6px, transparent 1.7px); background-size: 26px 26px; color: #3b2314; line-height: 1.6; min-height: 100vh; }\n';
  html += '      .pe-wrap { max-width: 1120px; margin: 0 auto; padding: 0 20px; }\n';
  html += '      .pe-narrow { max-width: 768px; margin: 0 auto; }\n';
  html += '      .pe-sticker { display: inline-block; background: #fff; border: 2px solid #3b2314; border-radius: 999px; padding: 8px 16px; font-weight: 800; font-size: 12px; letter-spacing: .14em; text-transform: uppercase; transform: rotate(-2deg); box-shadow: 3px 3px 0 #3b2314; }\n';
  html += '      .pe-grid { display: grid; grid-template-columns: 1fr; gap: 24px; } @media (min-width: 700px) { .pe-grid { grid-template-columns: 1fr 1fr; } } @media (min-width: 1024px) { .pe-grid { grid-template-columns: 1fr 1fr 1fr; } }\n';
  html += '      .pe-card { display: flex; flex-direction: column; gap: 12px; border: 2.5px solid #3b2314; border-radius: 28px; padding: 20px; box-shadow: 5px 5px 0 #3b2314; text-decoration: none; color: #3b2314; }\n';
  html += '      .pe-card img, .pe-hero img, .pe-diagram img { width: 100%; height: auto; display: block; }\n';
  html += '      .pe-illo { background: rgba(255,255,255,.6); border-radius: 20px; padding: 12px; overflow: hidden; }\n';
  html += '      .pe-chip { display: inline-flex; min-height: 44px; align-items: center; border-radius: 999px; padding: 8px 16px; font-size: 14px; font-weight: 700; }\n';
  html += '      .pe-body p { color: #4a3222; font-size: 17px; line-height: 1.7; margin-bottom: 12px; }\n';
  html += '      .pe-body h2 { font-size: 30px; font-weight: 800; letter-spacing: -.01em; margin: 48px 0 12px; }\n';
  html += '      .pe-box { background: #fff; border: 2.5px solid #3b2314; border-radius: 24px; box-shadow: 5px 5px 0 #3b2314; padding: 24px; }\n';
  html += getSiteNavCSS() + '\n' + getHybridSSGCSS('hub') + '\n    </style>\n  </head>\n  <body>\n    <div id="root">\n';
  html += getSiteNavHTML() + '\n' + bodyHTML + '\n';
  html += hybridNewsletterHTML() + '\n' + getSiteFooterHTML() + '\n    </div>\n';
  if (schemaHTML) html += schemaHTML + '\n';
  html += (bundleFiles.jsFile ? '    <script type="module" crossorigin src="' + bundleFiles.jsFile + '"></script>\n' : '');
  html += '    <script>window.addEventListener("react-mounted", function() { document.body.classList.add("react-loaded"); }, { once: true });</script>\n';
  html += '  </body>\n</html>';
  return html;
}

function peBodyHTML(value) {
  if (!value) return '';
  var paras = Array.isArray(value) ? value : [value];
  return paras.map(function(p) { return '<p>' + escapeHtml(p) + '</p>'; }).join('');
}
function peSectionHTML(title, value) {
  if (!value) return '';
  return '<section data-story="section"><h2>' + escapeHtml(title) + ' <span style="color:#c4532a">✿</span></h2>' + peBodyHTML(value) + '</section>';
}

function generateTechnicalDictionaryHubPageHTML(pe, bundleFiles) {
  var cards = pe.liveTerms.map(function(t, i) {
    return '<a class="pe-card" href="https://dataengineerhub.blog/technical-dictionary/' + t.slug + '/" style="background:' + TECHNICAL_DICTIONARY_PASTELS[i % TECHNICAL_DICTIONARY_PASTELS.length] + '">'
      + (t.illustration ? '<span class="pe-illo"><img src="' + escapeHtmlAttrSSG(t.illustration.replace(/-hero-real-v1-1200\.webp$/, '-hero-real-v2-640.webp')) + '"' + (t.illustrationSrcSet ? ' srcset="' + escapeHtmlAttrSSG(t.illustrationSrcSet) + '" sizes="' + TECHNICAL_DICTIONARY_HUB_IMG_SIZES + '"' : '') + ' width="' + (t.illustrationSrcSet ? 1200 : 640) + '" height="' + (t.illustrationSrcSet ? 800 : 440) + '" alt="" loading="' + (i === 0 ? 'eager' : 'lazy') + '"' + (i === 0 ? ' fetchpriority="high"' : '') + ' decoding="async"></span>' : '')
      + '<h2 style="font-size:30px;font-weight:800;letter-spacing:-.01em">' + escapeHtml(t.title) + '</h2>'
      + '<p style="flex:1;color:#54382a;line-height:1.55">' + escapeHtml(technicalDictionaryText(t.tldr)) + '</p>'
      + '<span style="display:flex;justify-content:space-between;align-items:center"><span class="pe-chip" style="min-height:32px;background:rgba(255,255,255,.8);border:1.5px solid #3b2314">' + escapeHtml(technicalDictionaryShelfName(pe.shelves, t.shelf)) + '</span>'
      + '<b style="color:#c4532a">Technical Dictionary →</b></span></a>';
  }).join('');
  var planned = pe.terms.filter(function(t) { return !t.live; });
  var body = '<main class="pe-wrap">'
    + '<nav aria-label="Breadcrumb" style="padding:16px 0 0;font-size:14px;font-weight:600"><a href="https://dataengineerhub.blog/" style="color:#3b2314">Home</a> › <span style="color:#c4532a">Technical Dictionary</span></nav>'
    + '<header style="text-align:center;padding:40px 0 32px"><span class="pe-sticker">✿ The friendly dictionary ✿</span>'
    + '<h1 data-story="hero" style="font-size:clamp(42px,7vw,64px);font-weight:800;line-height:1.02;letter-spacing:-.02em;margin:24px 0 16px">Big tech words,<br><span style="color:#c4532a">explained simply.</span></h1>'
    + '<p style="max-width:640px;margin:0 auto;font-size:18px;line-height:1.6;color:#6b4a33">No jargon first, no 40-tab rabbit holes. Every scary-sounding data &amp; AI word, explained like a friend would — with a picture, an analogy, and where you will actually meet it at work.</p>'
    + '<p style="margin-top:20px">' + '<span class="pe-chip" style="background:#fff;border:2px solid #3b2314;box-shadow:3px 3px 0 #3b2314;margin:4px">All shelves · ' + pe.liveTerms.length + '</span>' + pe.shelves.map(function(s) { return '<span class="pe-chip" style="background:#fff;border:2px solid #3b2314;box-shadow:3px 3px 0 #3b2314;margin:4px">' + escapeHtml(s.name) + ' · ' + pe.liveTerms.filter(function(t){return t.shelf===s.id;}).length + '</span>'; }).join('') + '</p></header>'
    + '<section aria-label="Plain-English terms"><div class="pe-grid">' + cards + '</div></section>'
    + (planned.length ? '<section style="padding:48px 0 0"><h2 style="font-size:24px;font-weight:800">On its way to the shelf</h2>'
      + '<p style="color:#6b4a33;margin:8px 0 16px">These words are queued for the same treatment — analogy first, written one at a time, never auto-generated filler.</p>'
      + planned.map(function(t) { return '<span class="pe-chip" style="background:rgba(255,255,255,.7);border:2px dashed #c9ab7c;color:#6b4a33;margin:4px">' + escapeHtml(t.title) + '</span>'; }).join('') + '</section>' : '')
    + '<section style="padding:48px 0 8px"><div class="pe-box" style="max-width:768px"><span class="pe-sticker" style="transform:rotate(1.5deg)">How this shelf works</span>'
    + '<h2 style="font-size:30px;font-weight:800;margin:20px 0 12px">Analogy here, precision next door</h2>'
    + '<p style="color:#4a3222;line-height:1.7">Technical Dictionary gives you the picture. When you want the exact definition, the <a href="https://dataengineerhub.blog/glossary/" style="color:#c4532a;font-weight:700">Glossary</a> has it; when you want the decision a term forces in production, that lives in <a href="https://dataengineerhub.blog/concepts/" style="color:#c4532a;font-weight:700">Concepts</a>. Same word, three depths — start wherever you are.</p></div></section>'
    + '</main>';
  var schema = '<script type="application/ld+json">' + JSON.stringify({
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    name: 'Technical Dictionary Tech Dictionary',
    description: 'Tech words explained like a friend would: analogy first, jargon last.',
    url: 'https://dataengineerhub.blog/technical-dictionary/',
    numberOfItems: pe.liveTerms.length,
  }) + '</script>';
  return technicalDictionaryShellHTML({
    title: 'Technical Dictionary Tech Dictionary — DataEngineer Hub',
    description: truncateMetaDescription('Tech words explained like a friend would: an everyday analogy first, one real-life example, and where to go deeper. API, MCP, agents, cloud and more.'),
    pagePath: '/technical-dictionary', robots: robotsForWordCount(9999, '/technical-dictionary'),
    bodyHTML: body, schemaHTML: schema, bundleFiles,
    ogImage: technicalDictionaryHubOgImage(pe.liveTerms),
  });
}

function generateTechnicalDictionaryTermPageHTML(term, pe, bundleFiles) {
  var index = pe.liveTerms.findIndex(function(t) { return t.slug === term.slug; });
  var prev = pe.liveTerms[index - 1], next = pe.liveTerms[index + 1];
  var related = term.related.length ? term.related.map(function(s) { return pe.terms.find(function(t) { return t.slug === s; }); }).filter(Boolean) : pe.liveTerms.filter(function(t) { return t.shelf === term.shelf && t.slug !== term.slug; }).slice(0, 4);
  var wordCount = countPlainWords(technicalDictionaryText(term.tldr), technicalDictionaryText(term.analogy),
    technicalDictionaryText(term.howItWorks), technicalDictionaryText(term.deExample), technicalDictionaryText(term.confusion));
  var body = '<main class="pe-wrap"><div class="pe-narrow">'
    + '<nav aria-label="Breadcrumb" style="padding:16px 0 0;font-size:14px;font-weight:600"><a href="https://dataengineerhub.blog/" style="color:#3b2314">Home</a> › <a href="https://dataengineerhub.blog/technical-dictionary/" style="color:#3b2314">Technical Dictionary</a> › <span style="color:#c4532a">' + escapeHtml(term.title) + '</span></nav>'
    + '<article class="pe-body" style="padding:32px 0 8px">'
    + '<span class="pe-sticker">' + escapeHtml(technicalDictionaryShelfName(pe.shelves, term.shelf)) + ' · Technical Dictionary</span>'
    + '<h1 data-story="hero" style="font-size:clamp(44px,8vw,64px);font-weight:800;line-height:1.02;letter-spacing:-.02em;margin:24px 0 12px">' + escapeHtml(term.title) + '</h1>'
    + ((term.fullForm || term.pronunciation) ? '<p style="color:#6b4a33">' + (term.fullForm ? '<b>' + escapeHtml(term.fullForm) + '</b>' : '') + (term.fullForm && term.pronunciation ? ' · ' : '') + (term.pronunciation ? 'say it: <i>' + escapeHtml(term.pronunciation) + '</i>' : '') + '</p>' : '')
    + (term.illustration ? '<figure class="pe-hero" style="margin:32px 0 0;background:' + TECHNICAL_DICTIONARY_PASTELS[index % TECHNICAL_DICTIONARY_PASTELS.length] + ';border:2.5px solid #3b2314;border-radius:28px;box-shadow:5px 5px 0 #3b2314;padding:20px"><span class="pe-illo" style="display:block"><img src="' + escapeHtmlAttrSSG(term.illustration.replace(/-hero-real-v1-1200\.webp$/, '-hero-real-v2-640.webp')) + '"' + (term.illustrationSrcSet ? ' srcset="' + escapeHtmlAttrSSG(term.illustrationSrcSet) + '" sizes="' + TECHNICAL_DICTIONARY_HERO_IMG_SIZES + '"' : '') + ' width="' + (term.illustrationSrcSet ? 1200 : 640) + '" height="' + (term.illustrationSrcSet ? 800 : 440) + '" alt="' + escapeHtmlAttrSSG(term.illustrationAlt || ('Illustration for ' + term.title)) + '" loading="eager" fetchpriority="high" decoding="async"></span></figure>' : '')
    + '<div class="pe-box" style="margin-top:32px"><p style="font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#c4532a;margin-bottom:8px">In one breath</p>' + peBodyHTML(term.tldr) + '</div>'
    + peSectionHTML('Picture it like this', term.analogy)
    + peSectionHTML('How it actually works', term.howItWorks)
    + peSectionHTML("Where you'll meet it in data engineering" + (term.illustrativeScenario ? ' (illustrative)' : ''), term.deExample)
    + (term.diagram ? '<figure class="pe-diagram" style="margin-top:48px;border:1px solid #e3d5bd;border-radius:24px;background:#fff8ec;overflow:hidden"><img src="' + escapeHtmlAttrSSG(term.diagram) + '" alt="' + escapeHtmlAttrSSG(term.diagramCaption || ('Diagram of how ' + term.title + ' works'))  + '" width="780" height="560" loading="lazy" decoding="async">'
      + (term.diagramCaption ? '<figcaption style="padding:0 20px 16px;color:#8a6a52;font-size:14px">' + escapeHtml(term.diagramCaption) + '</figcaption>' : '') + '</figure>' : '')
    + (term.confusion ? '<section style="margin-top:48px;background:#ffe9ec;border:2.5px solid #3b2314;border-radius:24px;box-shadow:5px 5px 0 #3b2314;padding:24px"><h2 style="margin-top:0">Watch out</h2>' + peBodyHTML(term.confusion) + '</section>' : '')
    + peSectionHTML('Try it in your head', term.tryIt)
    + (term.goDeeper.length ? '<section data-story="related"><h2>Ready for the next depth? <span style="color:#c4532a">✿</span></h2><p>'
      + term.goDeeper.map(function(g) { return '<a class="pe-chip" href="' + escapeHtmlAttrSSG(/^https?:/.test(g.href) ? g.href : 'https://dataengineerhub.blog' + g.href) + '" style="background:#fff;border:2.5px solid #3b2314;box-shadow:3px 3px 0 #3b2314;color:#3b2314;text-decoration:none;margin:4px">' + escapeHtml(g.label) + ' →</a>'; }).join('') + '</p></section>' : '')
    + (related.length ? '<section data-story="related"><h2>Keep wandering <span style="color:#c4532a">✿</span></h2><p>'
      + related.map(function(r, i) { return r.live
        ? '<a class="pe-chip" href="https://dataengineerhub.blog/technical-dictionary/' + r.slug + '/" style="background:' + TECHNICAL_DICTIONARY_PASTELS[(i + 1) % TECHNICAL_DICTIONARY_PASTELS.length] + ';border:2px solid #3b2314;box-shadow:3px 3px 0 #3b2314;color:#3b2314;text-decoration:none;margin:4px">' + escapeHtml(r.title) + ' →</a>'
        : '<span class="pe-chip" style="background:rgba(255,255,255,.7);border:2px dashed #c9ab7c;color:#6b4a33;margin:4px">' + escapeHtml(r.title) + ' · soon</span>'; }).join('') + '</p></section>' : '')
    + '<nav aria-label="More plain-English terms" style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:56px">'
    + (prev ? '<a href="https://dataengineerhub.blog/technical-dictionary/' + prev.slug + '/" style="background:#fff;border:2.5px solid #3b2314;border-radius:24px;box-shadow:5px 5px 0 #3b2314;padding:20px;text-decoration:none;color:#3b2314"><span style="font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#8a6a52">← Previous word</span><span style="display:block;font-size:24px;font-weight:800;margin-top:4px">' + escapeHtml(prev.title) + '</span></a>' : '<span></span>')
    + (next ? '<a href="https://dataengineerhub.blog/technical-dictionary/' + next.slug + '/" style="background:#fff;border:2.5px solid #3b2314;border-radius:24px;box-shadow:5px 5px 0 #3b2314;padding:20px;text-decoration:none;color:#3b2314;text-align:right"><span style="font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#8a6a52">Next word →</span><span style="display:block;font-size:24px;font-weight:800;margin-top:4px">' + escapeHtml(next.title) + '</span></a>' : '')
    + '</nav></article></div></main>';
  var schema = '<script type="application/ld+json">' + JSON.stringify({
    '@context': 'https://schema.org', '@type': 'DefinedTerm', name: term.title,
    description: technicalDictionaryText(term.tldr),
    url: 'https://dataengineerhub.blog/technical-dictionary/' + term.slug + '/',
    inDefinedTermSet: 'https://dataengineerhub.blog/technical-dictionary/',
  }) + '</script>';
  return technicalDictionaryShellHTML({
    title: term.title + ' — Technical Dictionary',
    description: truncateMetaDescription(technicalDictionaryText(term.tldr)),
    pagePath: '/technical-dictionary/' + term.slug,
    robots: robotsForWordCount(wordCount, '/technical-dictionary/' + term.slug),
    bodyHTML: body, schemaHTML: schema, bundleFiles,
    ogImage: technicalDictionaryOgImage(term),
    preloadImageSrcSet: term.illustrationSrcSet || undefined,
  });
}

function generateCompareHubPageHTML(allComparisons, bundleFiles) {
  var jsFile = bundleFiles.jsFile;
  var cssFile = bundleFiles.cssFile;

  var productionJsFile = jsFile;
  var productionCssFile = cssFile;

  new Date().toISOString();

  // Group comparisons by category
  var categoryMap = {};
  for (var i = 0; i < allComparisons.length; i++) {
    var comp = allComparisons[i];
    var cat = comp.category || 'general';
    if (!categoryMap[cat]) {
      categoryMap[cat] = [];
    }
    categoryMap[cat].push(comp);
  }

  // Sort categories alphabetically
  var categoryKeys = Object.keys(categoryMap).sort();

  // Format category name for display
  function formatCategoryName(key) {
    return key.replace(/-/g, ' ').replace(/\b\w/g, function(l) { return l.toUpperCase(); });
  }

  // Build the category sections HTML
  var categorySectionsHTML = '';
  var categoryNavHTML = '';
  var totalComparisons = allComparisons.length;

  for (var c = 0; c < categoryKeys.length; c++) {
    var catKey = categoryKeys[c];
    var catComps = categoryMap[catKey];
    var catDisplayName = formatCategoryName(catKey);

    // Sort comparisons alphabetically by toolA
    catComps.sort(function(a, b) {
      var nameA = a.toolA + ' vs ' + a.toolB;
      var nameB = b.toolA + ' vs ' + b.toolB;
      return nameA.localeCompare(nameB);
    });

    categoryNavHTML += '<a class="hybrid-chip" href="#compare-' + catKey + '" style="display: inline-block; padding: 6px 14px; background: rgba(180, 68, 31,0.12); color: #9C3A1A; text-decoration: none; border-radius: 20px; font-size: 0.9rem; border: 1px solid rgba(180, 68, 31,0.25); margin: 4px;">' + catDisplayName + '</a>';

    categorySectionsHTML += '<div id="compare-' + catKey + '" data-story="index" style="margin-top: 2.5rem;">';
    categorySectionsHTML += '<h2 style="color: #9C3A1A; font-size: 1.5rem; margin-bottom: 1rem; padding-bottom: 0.5rem; border-bottom: 1px solid rgba(156, 58, 26,0.2);">' + catDisplayName + '</h2>';
    categorySectionsHTML += '<div class="hybrid-index">';

    for (var t = 0; t < catComps.length; t++) {
      var comparison = catComps[t];
      var shortVerdict = escapeHtml(firstSentence(comparison.shortVerdict || ''));
      var winnerBadge = '<span class="u2t2-pick" style="display: block; font-size: 0.9rem; margin-top: 0.5rem;"><span>Pick:</span> ' + escapeHtml(comparison.winner || 'It Depends') + '</span>';

      categorySectionsHTML += '<a class="hybrid-row" href="https://dataengineerhub.blog/compare/' + comparison.slug + '/" style="display: block; padding: 1.2rem; background: rgba(0,0,0,0.2); border-radius: 10px; border: 1px solid rgba(27, 26, 23,0.08); text-decoration: none; transition: border-color 0.2s;">';
      categorySectionsHTML += '<h3 style="color: #24221E; font-size: 1.1rem; margin-bottom: 0.4rem; font-weight: 600;">' + comparison.toolA + ' vs ' + comparison.toolB + '</h3>';
      categorySectionsHTML += '<p style="color: #5E584F; font-size: 0.9rem; line-height: 1.5; margin: 0 0 0.3rem 0;">' + shortVerdict + '</p>';
      categorySectionsHTML += winnerBadge;
      categorySectionsHTML += '</a>';
    }

    categorySectionsHTML += '</div>';
    categorySectionsHTML += '</div>';
  }

  var html = '<!doctype html>\n';
  html += '<html lang="en">\n';
  html += '  <head>\n';
  html += '    <meta charset="UTF-8" />\n';
  html += '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n';
  var hubTitle = comparisonHubTitle(totalComparisons);
  var hubDescription = truncateMetaDescription('Compare ' + totalComparisons + ' popular data engineering tools side by side. Detailed feature comparisons for data warehousing, streaming, orchestration, analytics, and more.');
  var hubRobots = robotsForWordCount(9999, '/compare');
  html += '    <title>' + escapeHtml(hubTitle) + '</title>\n';
  html += '    <meta name="description" content="' + escapeHtmlAttrSSG(hubDescription) + '" />\n';
  html += '    <link rel="canonical" href="https://dataengineerhub.blog/compare/" />\n';
  html += '    <meta name="robots" content="' + hubRobots + '" />\n';
  html += '\n';
  html += '    <!-- Open Graph -->\n';
  html += '    <meta property="og:type" content="website" />\n';
  html += '    <meta property="og:url" content="https://dataengineerhub.blog/compare/" />\n';
  html += '    <meta property="og:title" content="' + escapeHtmlAttrSSG(hubTitle) + '" />\n';
  html += '    <meta property="og:description" content="' + escapeHtmlAttrSSG(hubDescription) + '" />\n';
  html += '    <meta property="og:site_name" content="DataEngineer Hub" />\n';
  html += '    <meta property="og:image" content="https://dataengineerhub.blog/og-image.jpg" />\n';
  html += '    <meta property="og:image:width" content="1200" />\n';
  html += '    <meta property="og:image:height" content="630" />\n';
  html += '    <meta property="og:locale" content="en_US" />\n';
  html += '\n';
  html += '\n';
  html += '    <link rel="dns-prefetch" href="//app.dataengineerhub.blog">\n';
  html += '    <link rel="preconnect" href="https://app.dataengineerhub.blog" crossorigin>\n';
  html += '    <link rel="dns-prefetch" href="//pagead2.googlesyndication.com">\n';
  html += '    <link rel="dns-prefetch" href="//googleads.g.doubleclick.net">\n';
  html += CONSENT_MODE_V2_HTML + '\n';
  html += ADSENSE_LOADER_HTML + '\n';
  html += '    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />\n';
  html += '    <link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">\n';
  html += '    <link rel="manifest" href="/manifest.json">\n';
  html += '    <meta name="theme-color" content="#EFEAE1">\n';
  html += '    <link rel="alternate" type="application/rss+xml" title="DataEngineer Hub RSS Feed" href="https://dataengineerhub.blog/rss.xml" />\n';
  html += (productionCssFile ? '    <link rel="stylesheet" crossorigin href="' + productionCssFile + '">\n' : '');
  html += '\n';
  html += '    <style>\n';
  html += '      * { margin: 0; padding: 0; box-sizing: border-box; }\n';
  html += '      body {\n';
  html += '        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;\n';
  html += '        background: linear-gradient(135deg, #F6F2EB 0%, #FCF4EF 50%, #FCF4EF 100%);\n';
  html += '        color: #1B1A17;\n';
  html += '        line-height: 1.6;\n';
  html += '        min-height: 100vh;\n';
  html += '      }\n';
  html += '      .seo-content {\n';
  html += '        max-width: 1000px;\n';
  html += '        margin: 0 auto;\n';
  html += '        padding: 40px 20px;\n';
  html += '        background: rgba(27, 26, 23, 0.05);\n';
  html += '        backdrop-filter: blur(10px);\n';
  html += '        border-radius: 16px;\n';
  html += '        margin-top: 40px;\n';
  html += '        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);\n';
  html += '      }\n';
  html += '      .seo-content h1 {\n';
  html += '        font-size: 2.5rem;\n';
  html += '        margin-bottom: 1rem;\n';
  html += '        background: linear-gradient(135deg, #B4441F 0%, #B4441F 50%, #B4441F 100%);\n';
  html += '        -webkit-background-clip: text;\n';
  html += '        -webkit-text-fill-color: transparent;\n';
  html += '        background-clip: text;\n';
  html += '        line-height: 1.2;\n';
  html += '      }\n';
  html += '      .seo-content h2 { color: #9C3A1A; font-size: 1.6rem; margin-top: 2rem; margin-bottom: 0.8rem; }\n';
  html += '      .seo-content p { color: #2F2C27; font-size: 1.1rem; margin-bottom: 1.2rem; line-height: 1.8; }\n';
  html += '      .seo-content a { color: #B4441F; text-decoration: none; }\n';
  html += '      .seo-content a:hover { text-decoration: underline; }\n';
  html += '      /* SEO content stays visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      /* Breadcrumbs stay visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      .breadcrumb-nav { max-width: 1000px; margin: 20px auto 0; padding: 0 20px; }\n';
  html += '      .breadcrumb-list { position: relative; z-index: 1; display: flex; align-items: center; list-style: none; padding: 0; margin: -12px 0; font-size: 0.875rem; color: #5E584F; }\n';
  html += '      .breadcrumb-item { display: flex; align-items: center; }\n';
  html += '      .breadcrumb-link { color: #B4441F; text-decoration: none; display: flex; align-items: center; min-height: 44px; gap: 4px; }\n';
  html += '      .breadcrumb-link:hover { color: #9C3A1A; text-decoration: underline; }\n';
  html += '      .breadcrumb-separator { margin: 0 8px; color: #77705F; }\n';
  html += '      .breadcrumb-current { color: #3F3B35; font-weight: 500; }\n';
  html += '      @media (max-width: 768px) {\n';
  html += '        .seo-content { padding: 20px 15px; margin-top: 20px; }\n';
  html += '        .seo-content h1 { font-size: 1.8rem; }\n';
  html += '      }\n';
  html += getSiteNavCSS() + '\n';
  html += getHybridSSGCSS('index') + '\n';
  html += '    </style>\n';
  html += '  </head>\n';
  html += '  <body>\n';
  html += '    <div id="root">\n';
  html += getSiteNavHTML() + '\n';
  html += '      <nav aria-label="Breadcrumb" class="breadcrumb-nav">\n';
  html += '        <ol class="breadcrumb-list">\n';
  html += '          <li class="breadcrumb-item"><a href="https://dataengineerhub.blog/" class="breadcrumb-link">Home</a></li>\n';
  html += '          <li class="breadcrumb-separator">\u203A</li>\n';
  html += '          <li class="breadcrumb-item breadcrumb-current" aria-current="page"><span>Comparisons</span></li>\n';
  html += '        </ol>\n';
  html += '      </nav>\n';
  html += '\n';
  html += '      <div class="seo-content">\n';
  html += '        <header class="u2t2-cover">\n';
  html += '          <div class="u2t2-mast"><span>Compare</span><span>Decisions, not feature lists</span></div>\n';
  html += '          <h1 data-story="hero">Which tool, <em>for your situation?</em></h1>\n';
  html += '          <p class="u2t2-standfirst">Every comparison opens with the verdict and the decision table — find your situation, that is your answer. The evidence follows.</p>\n';
  html += '        </header>\n';
  html += '        <p>\n';
  html += '          Choosing the right tool is one of the most impactful decisions a data engineer makes. These head-to-head guides\n';
  html += '          break down the differences between popular data engineering tools across features, performance, pricing,\n';
  html += '          and real-world use cases so you can make informed decisions for your stack.\n';
  html += '        </p>\n';
  html += '\n';
  html += '        <h2>Browse by Category</h2>\n';
  html += '        <div style="display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 1rem;">\n';
  html += '          ' + categoryNavHTML + '\n';
  html += '        </div>\n';
  html += '\n';
  html += categorySectionsHTML;
  html += '\n';
  html += '        <div data-story="related" style="margin-top: 2.5rem; padding: 1.5rem; background: rgba(180, 68, 31,0.1); border-radius: 12px; border: 1px solid rgba(180, 68, 31,0.2);">\n';
  html += '          <h2 style="font-size: 1.3rem; margin-top: 0;">Explore More</h2>\n';
  html += '          <p style="margin-bottom: 0.5rem;">\n';
  html += '            Need to understand a specific concept before comparing tools? Visit our <a href="https://dataengineerhub.blog/glossary/">Data Engineering Glossary</a>\n';
  html += '            for clear definitions of key terms and technologies.\n';
  html += '          </p>\n';
  html += '          <p style="margin-bottom: 0;">\n';
  html += '            For hands-on tutorials and implementation guides, browse our <a href="https://dataengineerhub.blog/articles/">full article library</a>.\n';
  html += '          </p>\n';
  html += '        </div>\n';
  html += '\n';
  html += '        <a href="https://dataengineerhub.blog/" style="display: inline-block; margin-top: 2rem; padding: 12px 24px; background: linear-gradient(135deg, #E2A487, #E2A487); color: white; text-decoration: none; border-radius: 8px; font-weight: 500;">\u2190 Back to Home</a>\n';
  html += '      </div>\n';
  html += hybridNewsletterHTML() + '\n';
  html += getSiteFooterHTML() + '\n';
  html += '    </div>\n';
  html += '\n';
  if (!isNoindexRobots(hubRobots)) {
  html += '    <script type="application/ld+json">\n';
  html += '    {\n';
  html += '      "@context": "https://schema.org",\n';
  html += '      "@type": "CollectionPage",\n';
  html += '      "name": "Data Engineering Tool Comparisons",\n';
  html += '      "description": "Side-by-side comparisons of ' + totalComparisons + ' popular data engineering tools",\n';
  html += '      "url": "https://dataengineerhub.blog/compare",\n';
  html += '      "numberOfItems": ' + totalComparisons + ',\n';
  html += '      "publisher": {\n';
  html += '        "@type": "Organization",\n';
  html += '        "name": "DataEngineer Hub",\n';
  html += '        "url": "https://dataengineerhub.blog"\n';
  html += '      }\n';
  html += '    }\n';
  html += '    </script>\n';
  html += '\n';

  // ItemList schema for comparisons
  html += '    <script type="application/ld+json">\n';
  html += '    {\n';
  html += '      "@context": "https://schema.org",\n';
  html += '      "@type": "ItemList",\n';
  html += '      "name": "Data Engineering Tool Comparisons",\n';
  html += '      "numberOfItems": ' + totalComparisons + ',\n';
  html += '      "itemListElement": [\n';
  for (var ci = 0; ci < allComparisons.length; ci++) {
    var cmp = allComparisons[ci];
    html += '        { "@type": "ListItem", "position": ' + (ci + 1) + ', "name": "' + (cmp.toolA + ' vs ' + cmp.toolB).replace(/"/g, '\\"') + '", "url": "https://dataengineerhub.blog/compare/' + cmp.slug + '/" }';
    html += (ci < allComparisons.length - 1 ? ',\n' : '\n');
  }
  html += '      ]\n';
  html += '    }\n';
  html += '    </script>\n';
  html += '\n';

  // BreadcrumbList schema
  html += '    <script type="application/ld+json">\n';
  html += '    {\n';
  html += '      "@context": "https://schema.org",\n';
  html += '      "@type": "BreadcrumbList",\n';
  html += '      "itemListElement": [\n';
  html += '        { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://dataengineerhub.blog/" },\n';
  html += '        { "@type": "ListItem", "position": 2, "name": "Compare" }\n';
  html += '      ]\n';
  html += '    }\n';
  html += '    </script>\n';
  html += '\n';

  }
  html += (productionJsFile ? '    <script type="module" crossorigin src="' + productionJsFile + '"></script>\n' : '');
  html += '\n';
  html += '    <script>\n';
  html += '      window.addEventListener("react-mounted", function() {\n';
  html += '        document.body.classList.add("react-loaded");\n';
  html += '      }, { once: true });\n';
  html += '      setTimeout(function() {\n';
  html += '        if (!document.body.classList.contains("react-loaded")) {\n';
  html += '          console.log("React not detected - showing static content");\n';
  html += '        }\n';
  html += '      }, 5000);\n';
  html += '    </script>\n';
  html += '  </body>\n';
  html += '</html>';

  return html;
}

// ============================================================================
// COMPARE PAGE HTML GENERATION - Tool comparison pages for pSEO
// ============================================================================

function generateComparePageHTML(comparison, allComparisons, bundleFiles) {
  var jsFile = bundleFiles.jsFile;
  var cssFile = bundleFiles.cssFile;
  var pagePath = '/compare/' + comparison.slug;

  var depth = pagePath.split('/').filter(Boolean).length;
  '../'.repeat(depth);

  var productionJsFile = jsFile;
  var productionCssFile = cssFile;

  new Date().toISOString();

  // Build feature comparison table
  var featureTableHTML = '';
  if (comparison.features && comparison.features.length > 0) {
    featureTableHTML += '<div data-story="table"><h2 style="color: #9C3A1A; font-size: 1.6rem; margin-top: 2.5rem; margin-bottom: 1rem;">Feature Comparison</h2>';
    featureTableHTML += '<div style="overflow-x: auto; margin: 1rem 0;">';
    featureTableHTML += '<table style="width: 100%; border-collapse: collapse; background: rgba(0,0,0,0.2); border-radius: 8px; overflow: hidden;">';
    featureTableHTML += '<thead><tr>';
    featureTableHTML += '<th style="padding: 12px 16px; border-bottom: 2px solid rgba(180, 68, 31,0.3); color: #9C3A1A; text-align: left; font-weight: 600;">Feature</th>';
    featureTableHTML += '<th style="padding: 12px 16px; border-bottom: 2px solid rgba(180, 68, 31,0.3); color: #9C3A1A; text-align: left; font-weight: 600;">' + comparison.toolA + '</th>';
    featureTableHTML += '<th style="padding: 12px 16px; border-bottom: 2px solid rgba(180, 68, 31,0.3); color: #9C3A1A; text-align: left; font-weight: 600;">' + comparison.toolB + '</th>';
    featureTableHTML += '<th style="padding: 12px 16px; border-bottom: 2px solid rgba(180, 68, 31,0.3); color: #9C3A1A; text-align: center; font-weight: 600;">Winner</th>';
    featureTableHTML += '</tr></thead><tbody>';
    for (var fi = 0; fi < comparison.features.length; fi++) {
      var feat = comparison.features[fi];
      featureTableHTML += '<tr>';
      featureTableHTML += '<td style="padding: 10px 16px; border-bottom: 1px solid rgba(27, 26, 23,0.06); color: #24221E; font-weight: 500;">' + feat.name + '</td>';
      featureTableHTML += '<td style="padding: 10px 16px; border-bottom: 1px solid rgba(27, 26, 23,0.06); color: #2F2C27;">' + feat.toolAValue + '</td>';
      featureTableHTML += '<td style="padding: 10px 16px; border-bottom: 1px solid rgba(27, 26, 23,0.06); color: #2F2C27;">' + feat.toolBValue + '</td>';
      featureTableHTML += '<td style="padding: 10px 16px; border-bottom: 1px solid rgba(27, 26, 23,0.06); text-align: center;"><span class="u2t2-winner-chip">' + escapeHtml(feat.winner || 'Tie') + '</span></td>';
      featureTableHTML += '</tr>';
    }
    featureTableHTML += '</tbody></table></div></div>';
  }

  // Build pros/cons HTML
  var prosConsHTML = '';
  if (comparison.pros) {
    prosConsHTML += '<div data-story="section" style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; margin-top: 2.5rem;">';

    // Tool A pros/cons
    prosConsHTML += '<div>';
    prosConsHTML += '<h3 style="color: #059669; font-size: 1.2rem; margin-bottom: 0.8rem;">' + comparison.toolA + ' Pros</h3>';
    if (comparison.pros.toolA && comparison.pros.toolA.length > 0) {
      prosConsHTML += '<ul style="list-style: none; padding: 0;">';
      for (var pa = 0; pa < comparison.pros.toolA.length; pa++) {
        prosConsHTML += '<li style="margin-bottom: 0.5rem; color: #2F2C27; padding-left: 1.2rem; position: relative;"><span style="position: absolute; left: 0; color: #059669;">+</span> ' + comparison.pros.toolA[pa] + '</li>';
      }
      prosConsHTML += '</ul>';
    }
    if (comparison.cons && comparison.cons.toolA && comparison.cons.toolA.length > 0) {
      prosConsHTML += '<h3 style="color: #dc2626; font-size: 1.2rem; margin-top: 1.5rem; margin-bottom: 0.8rem;">' + comparison.toolA + ' Cons</h3>';
      prosConsHTML += '<ul style="list-style: none; padding: 0;">';
      for (var ca = 0; ca < comparison.cons.toolA.length; ca++) {
        prosConsHTML += '<li style="margin-bottom: 0.5rem; color: #2F2C27; padding-left: 1.2rem; position: relative;"><span style="position: absolute; left: 0; color: #dc2626;">-</span> ' + comparison.cons.toolA[ca] + '</li>';
      }
      prosConsHTML += '</ul>';
    }
    prosConsHTML += '</div>';

    // Tool B pros/cons
    prosConsHTML += '<div>';
    prosConsHTML += '<h3 style="color: #059669; font-size: 1.2rem; margin-bottom: 0.8rem;">' + comparison.toolB + ' Pros</h3>';
    if (comparison.pros.toolB && comparison.pros.toolB.length > 0) {
      prosConsHTML += '<ul style="list-style: none; padding: 0;">';
      for (var pb = 0; pb < comparison.pros.toolB.length; pb++) {
        prosConsHTML += '<li style="margin-bottom: 0.5rem; color: #2F2C27; padding-left: 1.2rem; position: relative;"><span style="position: absolute; left: 0; color: #059669;">+</span> ' + comparison.pros.toolB[pb] + '</li>';
      }
      prosConsHTML += '</ul>';
    }
    if (comparison.cons && comparison.cons.toolB && comparison.cons.toolB.length > 0) {
      prosConsHTML += '<h3 style="color: #dc2626; font-size: 1.2rem; margin-top: 1.5rem; margin-bottom: 0.8rem;">' + comparison.toolB + ' Cons</h3>';
      prosConsHTML += '<ul style="list-style: none; padding: 0;">';
      for (var cb = 0; cb < comparison.cons.toolB.length; cb++) {
        prosConsHTML += '<li style="margin-bottom: 0.5rem; color: #2F2C27; padding-left: 1.2rem; position: relative;"><span style="position: absolute; left: 0; color: #dc2626;">-</span> ' + comparison.cons.toolB[cb] + '</li>';
      }
      prosConsHTML += '</ul>';
    }
    prosConsHTML += '</div>';
    prosConsHTML += '</div>';
  }

  // Convert intro and finalVerdict markdown to HTML
  var introHTML = markdownToHTML(comparison.intro || '');
  var verdictHTML = markdownToHTML(stripChooseLists(comparison.finalVerdict || ''));

  // FAQs (render existing faqs[] data + emit FAQPage JSON-LD below)
  var faqsHTML = '';
  if (comparison.faqs && comparison.faqs.length > 0) {
    faqsHTML += '<div data-story="faq"><h2 style="color: #9C3A1A; font-size: 1.6rem; margin-top: 2.5rem; margin-bottom: 1rem;">Frequently Asked Questions</h2>';
    faqsHTML += '<div style="display: flex; flex-direction: column; gap: 0.75rem;">';
    for (var fq = 0; fq < comparison.faqs.length; fq++) {
      var faq = comparison.faqs[fq];
      faqsHTML += '<details style="background: rgba(0,0,0,0.2); border: 1px solid rgba(180, 68, 31,0.2); border-radius: 8px; padding: 1rem 1.25rem;">';
      faqsHTML += '<summary style="color: #24221E; font-weight: 600; cursor: pointer; font-size: 1.05rem;">' + escapeHtml(faq.question) + '</summary>';
      faqsHTML += '<p style="color: #3F3B35; margin-top: 0.75rem; line-height: 1.75;">' + escapeHtml(faq.answer) + '</p>';
      faqsHTML += '</details>';
    }
    faqsHTML += '</div></div>';
  }

  // Related links: relevance-resolved graph (same as React), real titles.
  var relatedCompHTML = relatedLinksHTML('comparisons', comparison.slug);

  // Review note + sources (EEAT), same rendering as React.
  var reviewHTML = '';
  var sources = normalizeSources(comparison.sources);
  if (comparison.reviewNote || sources.length > 0) {
    reviewHTML += '<div data-story="section"><h2 style="color: #9C3A1A; font-size: 1.6rem; margin-top: 2.5rem; margin-bottom: 1rem;">How this comparison was reviewed</h2>';
    if (comparison.reviewNote) {
      reviewHTML += '<p style="color:#2F2C27;line-height:1.75;">' + escapeHtml(comparison.reviewNote) + '</p>';
    }
    if (sources.length > 0) {
      reviewHTML += '<h3 style="color:#24221E;font-size:1.15rem;margin-top:1.5rem;">Sources</h3><ul style="padding-left:1.5rem;line-height:1.9;">' +
        sources.map(function (source) {
          return '<li>' + (source.url
            ? '<a href="' + escapeHtmlAttrSSG(source.url) + '" target="_blank" rel="noopener noreferrer" style="color:#B4441F;">' + escapeHtml(source.title) + '</a>'
            : escapeHtml(source.title)) + '</li>';
        }).join('') + '</ul>';
    }
    reviewHTML += '</div>';
  }

  // U2 T2: verdict is the sentence-case pull-quote, not byline text.
  var chooseLists = parseChooseLists(comparison.finalVerdict);
  var verdictHTML2 = '<section class="u2t2-verdict" data-story="lead"><p class="u2t2-kicker">The verdict</p>' +
    '<p class="u2t2-verdict-line"><strong>' + escapeHtml(comparison.toolA) + ' vs ' + escapeHtml(comparison.toolB) + ':</strong> ' +
    escapeHtml(comparison.winner || '') + '</p>' +
    '<p class="u2t2-verdict-sub">' + escapeHtml(comparison.shortVerdict || '') + '</p>' +
    (chooseLists.length
      ? '<div class="u2t2-choose">' + chooseLists.map(function (list) {
          return '<div class="u2t2-choose-card"><h3>Choose ' + escapeHtml(list.tool) + ' if</h3><ul>' +
            list.items.map(function (item) { return '<li>' + escapeHtml(item) + '</li>'; }).join('') +
            '</ul></div>';
        }).join('') + '</div>'
      : '') +
    '</section>';

  var pageTitle = comparisonTitle(comparison);
  var descriptionMeta = truncateMetaDescription(comparison.shortVerdict || (comparison.toolA + ' vs ' + comparison.toolB + ' comparison for data engineers. Feature-by-feature analysis with pros, cons, and verdict.'));

  var compareFaqText = '';
  if (comparison.faqs) {
    for (var cfi = 0; cfi < comparison.faqs.length; cfi++) {
      compareFaqText += (comparison.faqs[cfi].question || '') + ' ' + (comparison.faqs[cfi].answer || '') + ' ';
    }
  }
  var compareWordCount = countPlainWords(
    comparison.intro,
    comparison.shortVerdict,
    comparison.finalVerdict,
    comparison.practitionerIntro,
    comparison.features,
    comparison.pros,
    comparison.cons,
    compareFaqText
  );
  var compareRobots = robotsForWordCount(compareWordCount, pagePath);

  // Build HTML
  var html = '<!doctype html>\n<html lang="en">\n  <head>\n';
  html += '    <meta charset="UTF-8" />\n';
  html += '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n';
  html += '    <title>' + escapeHtml(pageTitle) + '</title>\n';
  html += '    <meta name="description" content="' + escapeHtmlAttrSSG(descriptionMeta) + '" />\n';
  html += '    <link rel="canonical" href="' + canonicalUrl(pagePath) + '" />\n';
  html += '    <meta name="robots" content="' + compareRobots + '" />\n\n';
  html += '    <!-- Open Graph -->\n';
  html += '    <meta property="og:type" content="article" />\n';
  html += '    <meta property="og:url" content="' + canonicalUrl(pagePath) + '" />\n';
  html += '    <meta property="og:title" content="' + escapeHtmlAttrSSG(pageTitle) + '" />\n';
  html += '    <meta property="og:description" content="' + escapeHtmlAttrSSG(descriptionMeta) + '" />\n';
  html += '    <meta property="og:site_name" content="DataEngineer Hub" />\n';
  html += '    <meta property="og:image" content="https://dataengineerhub.blog/og-image.jpg" />\n';
  html += '    <meta property="og:image:width" content="1200" />\n';
  html += '    <meta property="og:image:height" content="630" />\n';
  html += '    <meta property="og:locale" content="en_US" />\n';
  html += '    <link rel="dns-prefetch" href="//app.dataengineerhub.blog">\n';
  html += '    <link rel="preconnect" href="https://app.dataengineerhub.blog" crossorigin>\n';
  html += '    <link rel="dns-prefetch" href="//pagead2.googlesyndication.com">\n';
  html += '    <link rel="dns-prefetch" href="//googleads.g.doubleclick.net">\n';
  html += CONSENT_MODE_V2_HTML + '\n';
  html += ADSENSE_LOADER_HTML + '\n';
  html += '    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />\n';
  html += '    <link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">\n';
  html += '    <link rel="manifest" href="/manifest.json">\n';
  html += '    <meta name="theme-color" content="#EFEAE1">\n';
  html += '    <link rel="alternate" type="application/rss+xml" title="DataEngineer Hub RSS Feed" href="https://dataengineerhub.blog/rss.xml" />\n';
  if (productionCssFile) {
    html += '    <link rel="stylesheet" crossorigin href="' + productionCssFile + '">\n';
  }
  html += '\n    <style>\n';
  html += '      * { margin: 0; padding: 0; box-sizing: border-box; }\n';
  html += '      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: linear-gradient(135deg, #F6F2EB 0%, #FCF4EF 50%, #FCF4EF 100%); color: #1B1A17; line-height: 1.6; min-height: 100vh; }\n';
  html += '      .seo-content { max-width: 900px; margin: 0 auto; padding: 40px 20px; background: rgba(27, 26, 23,0.05); backdrop-filter: blur(10px); border-radius: 16px; margin-top: 40px; box-shadow: 0 8px 32px rgba(0,0,0,0.3); }\n';
  html += '      .seo-content h1 { font-size: 2.5rem; margin-bottom: 1rem; background: linear-gradient(135deg, #B4441F 0%, #B4441F 50%, #B4441F 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; line-height: 1.2; }\n';
  html += '      .seo-content h2 { color: #9C3A1A; font-size: 1.6rem; margin-top: 2rem; margin-bottom: 0.8rem; }\n';
  html += '      .seo-content p { color: #2F2C27; font-size: 1.1rem; margin-bottom: 1.2rem; line-height: 1.8; }\n';
  html += '      .seo-content a { color: #B4441F; text-decoration: none; }\n';
  html += '      .seo-content a:hover { text-decoration: underline; }\n';
  html += '      /* SEO content stays visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      /* Breadcrumbs stay visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      .breadcrumb-nav { max-width: 900px; margin: 20px auto 0; padding: 0 20px; }\n';
  html += '      .breadcrumb-list { position: relative; z-index: 1; display: flex; align-items: center; list-style: none; padding: 0; margin: -12px 0; font-size: 0.875rem; color: #5E584F; }\n';
  html += '      .breadcrumb-item { display: flex; align-items: center; }\n';
  html += '      .breadcrumb-link { color: #B4441F; text-decoration: none; display: flex; align-items: center; min-height: 44px; gap: 4px; }\n';
  html += '      .breadcrumb-link:hover { color: #9C3A1A; text-decoration: underline; }\n';
  html += '      .breadcrumb-separator { margin: 0 8px; color: #77705F; }\n';
  html += '      .breadcrumb-current { color: #3F3B35; font-weight: 500; }\n';
  html += '      @media (max-width: 768px) { .seo-content { padding: 20px 15px; margin-top: 20px; } .seo-content h1 { font-size: 1.8rem; } .pros-cons-grid { grid-template-columns: 1fr !important; } }\n';
  html += getSiteNavCSS() + '\n';
  html += getHybridSSGCSS('detail') + '\n';
  html += '    </style>\n';
  html += '  </head>\n';
  html += '  <body>\n';
  html += '    <div id="root">\n';
  html += getSiteNavHTML() + '\n';

  // Main content — detail v3: one breadcrumb line, title, inline byline.
  html += '      ' + hybridShellOpenHTML('compare') + '\n';
  html += '        ' + hybridBreadcrumbHTML('Comparisons', '/compare/', comparison.category || '');
  html += '        <h1>' + comparison.toolA + ' vs ' + comparison.toolB + '</h1>\n';
  html += '        ' + authorBylineHTML(comparison.lastUpdated);
  html += '        ' + verdictHTML2 + '\n\n';

  // Decision/feature table second — before the intro essay
  html += '        ' + featureTableHTML + '\n\n';

  // Pros/cons
  html += '        ' + prosConsHTML + '\n\n';

  // Recommendation: verdict prose minus choose-lists shown as cards
  if (verdictHTML) {
    html += '        <div data-story="section"><h2>Recommendation</h2>\n';
    html += '        <div class="comparison-recommendation">\n          ' + verdictHTML + '\n        </div></div>\n\n';
  }

  // Detailed analysis (intro markdown)
  if (introHTML) {
    html += '        <h2 data-story="section">Detailed Analysis</h2>\n';
    html += '        <div class="comparison-intro">\n';
    html += '          ' + tagStoryHeadings(introHTML) + '\n';
    html += '        </div>\n\n';
  }

  // FAQs
  if (faqsHTML) {
    html += '        ' + faqsHTML + '\n\n';
  }

  // Related comparisons
  html += '        ' + relatedCompHTML + '\n\n';
  html += '        ' + reviewHTML + '\n\n';
  html += '        ' + u2LadderHTML('compare', 'comparisons', comparison.slug) + '\n\n';

  // Navigation buttons
  html += '        <p style="margin-top: 2.5rem;"><a href="https://dataengineerhub.blog/compare/">&larr; All comparisons</a> &middot; <a href="https://dataengineerhub.blog/glossary/">Explore the glossary</a></p>\n';
  html += '      ' + hybridShellCloseHTML() + '\n';
  html += getSiteFooterHTML() + '\n';
  html += '    </div>\n\n';

  // Schema.org - Article with comparison
  html += schemaScriptsHTML([
    buildTechArticleSchema({
      title: pageTitle,
      description: descriptionMeta,
      pathname: pagePath,
      dateModified: comparison.lastUpdated,
      section: 'Comparisons',
      keywords: [comparison.toolA, comparison.toolB],
    }),
    buildBreadcrumbSchema([
      { name: 'Home', pathname: '/' },
      { name: 'Comparisons', pathname: '/compare' },
      { name: comparison.toolA + ' vs ' + comparison.toolB },
    ]),
    buildFaqSchema(comparison.faqs),
  ], compareRobots);

  // React bootstrap
  if (productionJsFile) {
    html += '    <script type="module" crossorigin src="' + productionJsFile + '"></script>\n\n';
  }
  html += '    <script>\n';
  html += '      window.addEventListener("react-mounted", function() {\n';
  html += '        document.body.classList.add("react-loaded");\n';
  html += '      }, { once: true });\n';
  html += '      setTimeout(function() {\n';
  html += '        if (!document.body.classList.contains("react-loaded")) {\n';
  html += '          console.log("React not detected - showing static content");\n';
  html += '        }\n';
  html += '      }, 5000);\n';
  html += '    </script>\n';
  html += '  </body>\n';
  html += '</html>';

  return finalizeHybridDetailHTML(html);
}

// ============================================================================
// CHEATSHEET HUB PAGE HTML - Listing page for all cheat sheets (/cheatsheets)
// ============================================================================

// pSEO guide pages (how-to task matrix + error fixes), Batch 1 19 Dec 2026.
// Held noindex behind AdSense gate via robotsForWordCount/isAdSenseNoindexPath.
function generateGuidePageHTML(guide, kind, bundleFiles) {
  var pagePath = '/' + kind + '/' + guide.slug;
  var robotsDirective = robotsForWordCount(9999, pagePath);
  var descriptionMeta = truncateMetaDescription(guide.shortAnswer || '');
  function paras(text) {
    return String(text || '').split(/\n{2,}/).map(function (p) {
      return '<p style="color:#2F2C27;line-height:1.75;margin:0.8rem 0;">' + escapeHtml(p.trim()) + '</p>';
    }).join('');
  }
  function sectionList(heading, items) {
    if (!items || !items.length) return '';
    var h = '<div data-story="section"><h2 style="color:#9C3A1A;font-size:1.6rem;margin-top:2.5rem;">' + heading + '</h2>';
    items.forEach(function (item) {
      if (typeof item === 'string') { h += paras(item); return; }
      h += '<h3 style="color:#24221E;font-size:1.2rem;margin-top:1.5rem;">' + escapeHtml(item.title || '') + '</h3>' + paras(item.body);
      if (item.code) h += '<!--email_off--><pre style="overflow-x:auto;white-space:pre-wrap;overflow-wrap:break-word;background:rgba(0,0,0,0.06);padding:1rem;border-radius:8px;"><code>' + escapeHtml(item.code) + '</code></pre><!--/email_off-->';
    });
    return h + '</div>';
  }
  function bulletList(heading, items) {
    if (!items || !items.length) return '';
    return '<div data-story="section"><h2 style="color:#9C3A1A;font-size:1.6rem;margin-top:2.5rem;">' + heading + '</h2><ul style="padding-left:1.5rem;line-height:1.75;color:#2F2C27;">' +
      items.map(function (i) { return '<li style="margin-bottom:0.5rem;">' + escapeHtml(i) + '</li>'; }).join('') + '</ul></div>';
  }
  var guideOverlay = HOWTO_ERRORS_LINKS.byPage[kind + ':' + guide.slug] || {};
  var sameTaskHTML = (guideOverlay.sameTask && guideOverlay.sameTask.length)
    ? '<nav aria-label="Same task in other platforms" style="margin:1rem 0;line-height:2;"><strong>Same task in:</strong> ' +
      guideOverlay.sameTask.map(function (l) {
        return '<a href="https://dataengineerhub.blog' + l.href + '" title="' + escapeHtmlAttrSSG(l.anchor) + '" style="color:#B4441F;">' + escapeHtml(l.platform) + '</a>';
      }).join(' · ') + '</nav>' : '';
  var symptomHTML = (guide.errorMessage
    ? '<!--email_off--><pre style="overflow-x:auto;white-space:pre-wrap;overflow-wrap:break-word;background:#201D19;color:#F1EBE2;padding:1rem;border-radius:8px;"><code>' + escapeHtml(guide.errorMessage) + '</code></pre><!--/email_off-->' : '')
    + (guide.errorMessageSource ? paras(guide.errorMessageSource) : '');
  var inBodyHTML = (guideOverlay.inBody && guideOverlay.inBody.length)
    ? '<aside aria-label="Try it and go deeper" data-story="related" style="border:1px solid rgba(0,0,0,0.12);border-radius:12px;padding:1rem 1.25rem;margin:1.5rem 0;">' +
      '<p style="font-weight:700;color:#9C3A1A;margin:0 0 0.5rem;">' +
      (guideOverlay.inBody.some(function (l) { return l.cluster === 'tools'; }) ? 'Try it · Go deeper' : 'Go deeper') + '</p><ul style="padding-left:1.25rem;line-height:1.9;margin:0;">' +
      guideOverlay.inBody.map(function (l) {
        return '<li><a href="https://dataengineerhub.blog' + l.href + '" style="color:#B4441F;font-weight:600;">' + escapeHtml(l.anchor) + '</a>' +
          (l.cluster === 'tools' ? ' — free tool, runs in your browser' : '') + '</li>';
      }).join('') + '</ul></aside>' : '';
  function codeFigureHTML(ex) {
    return '<figure style="margin:1.2rem 0;"><figcaption style="display:flex;justify-content:space-between;gap:1rem;align-items:center;">' +
      '<span style="font-weight:600;color:#24221E;">' + escapeHtml(ex.title || '') + '</span>' +
      '<button type="button" aria-label="Copy code" onclick="dehGuideCopy(this)" style="min-height:44px;min-width:44px;border:1px solid rgba(27,26,23,0.25);border-radius:999px;background:transparent;padding:4px 14px;font-weight:600;cursor:pointer;">Copy</button></figcaption>' +
      '<!--email_off--><pre style="overflow-x:auto;white-space:pre-wrap;overflow-wrap:break-word;background:#201D19;color:#F1EBE2;padding:1rem;border-radius:8px;"><code>' + escapeHtml(ex.code || '') + '</code></pre><!--/email_off-->' +
      (ex.explanation ? paras(ex.explanation) : '') + '</figure>';
  }
  var codeHTML = '';
  if ((guide.codeExamples || []).length) codeHTML += '<div data-story="section"><h2 style="color:#9C3A1A;font-size:1.6rem;margin-top:2.5rem;">Code examples</h2>';
  (guide.codeExamples || []).forEach(function (ex) { codeHTML += codeFigureHTML(ex); });
  if (codeHTML) codeHTML += '</div>';
  var faqHTML = '';
  var body = '';
  if (kind === 'how-to') {
    // U2 T2: result standfirst + contract, numbered steps with code
    // in-step, intro essay after the steps, numbered pitfalls, ladder.
    var contract = howtoContract(guide, guide.platform);
    var codeByStep = assignCodeToSteps(guide.steps, guide.codeExamples);
    body += '<p class="u2t2-standfirst" data-story="lead">' + escapeHtml(guide.shortAnswer || '') + '</p>';
    body += '<div class="u2t2-contract" data-story="lead" aria-label="Result and prerequisites">' +
      '<div><p class="u2t2-kicker">You&rsquo;ll end with</p><p>' + escapeHtml(contract.result) + '</p></div>' +
      '<div><p class="u2t2-kicker">Before you start</p><p>' + escapeHtml(contract.prerequisites) + '.</p></div>' +
      '<div><p class="u2t2-kicker">Decide first</p><p>' + escapeHtml(contract.decideFirst) + '</p></div></div>';
    body += sameTaskHTML;
    body += '<div data-story="steps"><h2>Steps</h2><ol class="u2t2-steps">' + (guide.steps || []).map(function (step, i) {
      return '<li class="u2t2-step"><h3>' + escapeHtml(step.title || '') + '</h3>' + paras(step.body) +
        (codeByStep[i] || []).map(codeFigureHTML).join('') +
        '<p class="u2t2-checkpoint"><b>Checkpoint</b> · ' +
        escapeHtml(i + 1 < guide.steps.length ? 'next: ' + guide.steps[i + 1].title : 'you land at: ' + contract.landing) +
        '</p></li>';
    }).join('') + '</ol></div>';
    var whyIntro = stripFirstSentence(guide.intro, contract.decideFirst);
    if (whyIntro) body += '<div data-story="section"><h2>Why this approach</h2>' + paras(whyIntro) + '</div>' + inBodyHTML;
    else if (inBodyHTML) body += inBodyHTML;
    if (guide.pitfalls && guide.pitfalls.length) {
      body += '<div data-story="section"><h2>What breaks</h2><ol class="u2t2-pitfalls">' +
        guide.pitfalls.map(function (pit) { return '<li><span>' + escapeHtml(pit) + '</span></li>'; }).join('') + '</ol></div>';
    }
  }
  var visibleGuideFaqs = dedupeFaqs(guide.faqs, [guide.shortAnswer, guide.intro].filter(Boolean).join(' '));
  if (visibleGuideFaqs.length) {
    faqHTML += '<div data-story="faq"><h2 style="color:#9C3A1A;font-size:1.6rem;margin-top:2.5rem;">Frequently Asked Questions</h2>';
    visibleGuideFaqs.forEach(function (f) {
      faqHTML += '<h3 style="color:#24221E;font-size:1.15rem;margin-top:1.2rem;">' + escapeHtml(f.question) + '</h3>' + paras(f.answer);
    });
    faqHTML += '</div>';
  }
  if (kind === 'how-to') { body += faqHTML; body += u2LadderHTML('how-to', 'how-to', guide.slug); }
  else {
  var verdictHTML = kind === 'errors'
    ? '<div class="u2-fixfirst" data-story="lead"><span class="u2-kicker">Fix first — the short version</span><p>' + escapeHtml(guide.shortAnswer || '') + '</p></div>'
    : '<div class="u2-pullquote" data-story="lead"><p class="u2-kicker">' + (kind === 'reference' ? 'Verdict — syntax in one breath' : 'TL;DR') + '</p><p class="u2-pullquote-text">' + escapeHtml(guide.shortAnswer || '') + '</p></div>';
  var decisionTableHTML = (kind === 'reference' && (guide.steps || []).length)
    ? '<div class="u2-table-frame u2-verdict" data-story="table"><table><caption class="u2-kicker">Decision table — what each form is for</caption><tbody>' +
      guide.steps.map(function (st) {
        return '<tr><th scope="row">' + escapeHtml(st.title || '') + '</th><td>' +
          escapeHtml(String(st.body || '').split(/(?<=[.!?])\s/)[0]) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '';
  var verifyHTML = kind === 'errors'
    ? '<section class="u2-verify" data-story="section" aria-label="Verify the fix"><span class="u2-kicker">Verify — you are done when</span><p>' + escapeHtml(errorVerifyText(guide)) + '</p></section>' : '';
  // U2 T3 order: errors symptom->fix->code->verify->cause; reference
  // verdict->decision table->syntax/code->what breaks; how-to unchanged (T2).
  body = kind === 'errors'
    ? symptomHTML + verdictHTML + sameTaskHTML + sectionList('Fixes', guide.fixes) + codeHTML + verifyHTML +
      sectionList('Causes', guide.causes) + paras(guide.intro) + inBodyHTML + bulletList('Prevention', guide.prevention) + faqHTML
    : kind === 'reference'
    ? verdictHTML + decisionTableHTML + sameTaskHTML + codeHTML +
      sectionList('Syntax & examples', (guide.steps || []).map(function (st) { return { ...st, body: stripFirstSentence(st.body, firstSentence(st.body)) }; }).filter(function (st) { return st.body; })) + bulletList('What breaks', guide.pitfalls) +
      paras(guide.intro) + inBodyHTML + faqHTML
    : verdictHTML + sameTaskHTML + symptomHTML + paras(guide.intro) + inBodyHTML +
      sectionList('Causes', guide.causes) + sectionList('Steps', guide.steps) + sectionList('Fixes', guide.fixes) +
      codeHTML + bulletList('What breaks', guide.pitfalls) + bulletList('Prevention', guide.prevention) + faqHTML;
  // UX7-B ladder parity: errors/reference get the same U2 next-step
  // ladder React renders (was a generic go-deeper fallback ladder).
  if (kind === 'errors' || kind === 'reference') body += u2LadderHTML(kind, kind, guide.slug);
  }
  // Related links: relevance-resolved graph (same as React), real titles.
  var guideRelatedHTML = relatedLinksHTML(kind, guide.slug);
  if (kind === 'reference') body += referenceCrossDialectHTML(guide, guideRelatedHTML);
  body += guideRelatedHTML;
  var kindLabel = kind === 'how-to' ? 'How-to' : kind === 'reference' ? 'Reference' : 'Error fix';
  var hubLabel = kind === 'how-to' ? 'How-To Guides' : kind === 'reference' ? 'Reference' : 'Error Fixes';
  // TechArticle + FAQ + breadcrumb schema, suppressed on noindex pages.
  var schemaHTML = schemaScriptsHTML([
    buildTechArticleSchema({
      title: guide.title,
      description: descriptionMeta,
      pathname: pagePath,
      dateModified: guide.lastUpdated,
      section: guide.platform,
      keywords: guide.keywords,
    }),
    buildFaqSchema(visibleGuideFaqs),
    buildBreadcrumbSchema([
      { name: 'Home', pathname: '/' },
      { name: hubLabel, pathname: '/' + kind },
      { name: guide.title },
    ]),
  ], robotsDirective);
  return finalizeHybridDetailHTML('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="UTF-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n' +
    '<title>' + escapeHtml(fitLongTitle(guide.title)) + '</title>\n' +
    '<meta name="description" content="' + escapeHtmlAttrSSG(descriptionMeta) + '" />\n' +
    '<meta name="author" content="' + escapeHtmlAttrSSG(AUTHOR.name) + '" />\n' +
    '<link rel="canonical" href="' + canonicalUrl(pagePath) + '" />\n' +
    '<meta name="robots" content="' + robotsDirective + '" />\n' +
    '<meta property="og:type" content="article" />\n' +
    '<meta property="og:title" content="' + escapeHtmlAttrSSG(fitLongTitle(guide.title)) + '" />\n' +
    '<meta property="og:description" content="' + escapeHtmlAttrSSG(descriptionMeta) + '" />\n' +
    '<meta property="og:url" content="' + canonicalUrl(pagePath) + '" />\n' +
    '<meta property="og:image" content="https://dataengineerhub.blog/og-image.jpg" />\n' +
    '<meta property="og:site_name" content="DataEngineer Hub" />\n' +
    (guide.lastUpdated ? '<meta property="article:published_time" content="' + escapeHtmlAttrSSG(toIsoSchemaDate(guide.lastUpdated)) + '" />\n' +
      '<meta property="article:modified_time" content="' + escapeHtmlAttrSSG(toIsoSchemaDate(guide.lastUpdated)) + '" />\n' : '') +
    schemaHTML + HEAD_ASSETS_HTML +
    (bundleFiles.cssFile ? '<link rel="stylesheet" href="' + bundleFiles.cssFile + '" />\n' : '') +
    '<style>body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;line-height:1.6;}' + getSiteNavCSS() + getHybridSSGCSS('detail') + '</style>\n' +
    '</head>\n<body>\n<div id="root">' + getSiteNavHTML() + hybridShellOpenHTML(kind) +
    hybridBreadcrumbHTML(kindLabel, '/' + kind + '/', guide.platform || '') +
    '<h1 style="color:#24221E;font-size:2.2rem;line-height:1.2;">' + escapeHtml(guide.title) + '</h1>' +
    authorBylineHTML(guide.lastUpdated) + body +
    hybridShellCloseHTML() + getSiteFooterHTML() + '</div>\n' +
    '<script>window.dehGuideCopy=async function(btn){var fig=btn.closest(\'figure\');var code=fig?fig.querySelector(\'code\'):null;var text=code?code.innerText:\'\';var ok=false;try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(text);ok=true;}}catch(e){ok=false;}if(!ok){try{var ta=document.createElement(\'textarea\');ta.value=text;ta.setAttribute(\'readonly\',\'\');ta.style.cssText=\'position:fixed;top:0;left:0;opacity:0;font-size:16px;\';document.body.appendChild(ta);ta.focus();ta.select();ta.setSelectionRange(0,text.length);ok=document.execCommand(\'copy\');ta.remove();}catch(e){ok=false;}}btn.textContent=ok?\'Copied\':\'Copy failed\';btn.setAttribute(\'aria-label\',ok?\'Copied to clipboard\':\'Copy failed\');clearTimeout(btn._dehCopyT);btn._dehCopyT=setTimeout(function(){btn.textContent=\'Copy\';btn.setAttribute(\'aria-label\',\'Copy code\');},ok?1600:3200);};</script>\n' +
    (bundleFiles.jsFile ? '<script type="module" src="' + bundleFiles.jsFile + '"></script>\n' : '') +
    '</body>\n</html>');
}

function generateGuideHubHTML(guides, kind, bundleFiles) {
  var title = guideHubTitle(kind);
  var descriptionMeta = guideHubDescription(kind);
  var robotsDirective = robotsForWordCount(9999, '/' + kind);
  var kindLabel = kind === 'how-to' ? 'How-to' : kind === 'reference' ? 'Reference' : 'Error fixes';
  // Facet tags (Batch 2) for normalised platform labels + row pills; absent
  // file (how-to) falls back to raw platform.
  var facetBySlug = {};
  try {
    var facetFile = path.join(__dirname, '..', 'src', 'data', 'pseo', 'facets', kind + '-facet-tags.json');
    JSON.parse(fs.readFileSync(facetFile, 'utf-8')).records.forEach(function (r) { facetBySlug[r.slug] = r.facets; });
  } catch (e) { /* how-to has no facet file yet */ }
  var labelOf = function (v) {
    return String(v || '').replace(/-/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  };
  var groups = {};
  guides.forEach(function (g) {
    var f = facetBySlug[g.slug];
    var key = (f && f.platform) || String(g.platform || 'Other').toLowerCase();
    if (!groups[key]) groups[key] = { label: (f && f.platformLabel) || g.platform || 'Other', items: [] };
    groups[key].items.push(g);
  });
  var groupKeys = Object.keys(groups).sort(function (a, b) {
    return groups[b].items.length - groups[a].items.length || groups[a].label.localeCompare(groups[b].label);
  });
  var nav = groupKeys.map(function (key) {
    return '<a class="hybrid-chip" href="#' + kind + '-' + key + '">' + escapeHtml(groups[key].label) + '</a>';
  }).join(' ');
  var sections = groupKeys.map(function (key) {
    var rows = groups[key].items.map(function (g) {
      var f = facetBySlug[g.slug] || {};
      var pills = kind === 'errors'
        ? [f.errorType, f.severity, f.fixTime && ('Fix: ' + f.fixTime), f.dataLossRisk && 'Data-loss risk']
        : kind === 'reference' ? [f.type, f.topic].concat(f.functionNameCandidates || []) : [];
      var pillHTML = pills.filter(Boolean).map(function (p) {
        return '<span class="hybrid-chip">' + escapeHtml(labelOf(p)) + '</span>';
      }).join(' ');
      return '<div class="hybrid-row"><h3 style="font-size:1.15rem;"><a href="https://dataengineerhub.blog/' + kind + '/' + g.slug + '/" style="color:#24221E;text-decoration:none;">' + escapeHtml(g.title) + '</a></h3>' +
        '<p style="color:#3F3B35;line-height:1.65;">' + escapeHtml(kind === 'how-to' ? firstSentence(g.shortAnswer || '') : (g.shortAnswer || '')) + '</p>' +
        (pillHTML ? '<p>' + pillHTML + '</p>' : '') +
        (g.errorMessage ? '<pre style="overflow-x:auto;background:#201D19;color:#F1EBE2;padding:0.75rem 1rem;border-radius:8px;font-size:0.8rem;"><code>' + escapeHtml(g.errorMessage) + '</code></pre>' : '') +
        '</div>';
    }).join('');
    return '<section id="' + kind + '-' + key + '" data-story="index"><h2>' + escapeHtml(groups[key].label) + '</h2><div class="hybrid-index">' + rows + '</div></section>';
  }).join('');
  return '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="UTF-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n' +
    '<title>' + escapeHtml(title) + '</title>\n' +
    '<meta name="description" content="' + escapeHtmlAttrSSG(descriptionMeta) + '" />\n' +
    '<link rel="canonical" href="' + canonicalUrl('/' + kind) + '" />\n' +
    '<meta name="robots" content="' + robotsDirective + '" />\n' +
    '<meta property="og:type" content="website" />\n' +
    '<meta property="og:title" content="' + escapeHtmlAttrSSG(title) + '" />\n' +
    '<meta property="og:description" content="' + escapeHtmlAttrSSG(descriptionMeta) + '" />\n' +
    '<meta property="og:url" content="' + canonicalUrl('/' + kind) + '" />\n' +
    '<meta property="og:image" content="https://dataengineerhub.blog/og-image.jpg" />\n' +
    '<meta property="og:site_name" content="DataEngineer Hub" />\n' +
    schemaScriptsHTML([
      buildBreadcrumbSchema([
        { name: 'Home', pathname: '/' },
        { name: title },
      ]),
    ], robotsDirective) + HEAD_ASSETS_HTML +
    (bundleFiles.cssFile ? '<link rel="stylesheet" href="' + bundleFiles.cssFile + '" />\n' : '') +
    '<style>body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;line-height:1.6;}' + getSiteNavCSS() + getHybridSSGCSS('index') + '</style>\n' +
    '</head>\n<body>\n<div id="root">' + getSiteNavHTML() + '<div class="seo-content">' +
    (kind === 'how-to'
      ? '<header class="u2t2-cover"><div class="u2t2-mast"><span>How-to</span><span>Result first, code in-step</span></div>' +
        '<h1 data-story="hero">Guides that end with <em>something working.</em></h1>' +
        '<p class="u2t2-standfirst">Every guide opens with the result, what you need before you start, and the decision to make first — then numbered steps with the code inside the step that needs it.</p></header>'
      : '<p class="hybrid-kicker">' + escapeHtml(kindLabel) + '</p>' +
        '<h1 data-story="hero">' + escapeHtml(title) + '</h1>' +
        '<p>' + escapeHtml(HUB_STANDFIRST[kind] || 'Written from production practice — what breaks, what I check first, and the code I actually run.') + '</p>') +
    '<p>' + nav + '</p>' + sections + '</div>' +
    hybridNewsletterHTML() + getSiteFooterHTML() + '</div>\n' +
    (bundleFiles.jsFile ? '<script type="module" src="' + bundleFiles.jsFile + '"></script>\n' : '') +
    '</body>\n</html>';
}

function generateCheatsheetHubPageHTML(allCheatsheets, categories, bundleFiles) {
  var jsFile = bundleFiles.jsFile;
  var cssFile = bundleFiles.cssFile;
  var productionJsFile = jsFile;
  var productionCssFile = cssFile;
  new Date().toISOString();
  var visibleCheatsheets = ADSENSE_REVIEW_MODE
    ? allCheatsheets.filter(function(cs) { return isReviewAllowlistedCheatsheet(cs.slug); })
    : allCheatsheets;
  var totalSheets = visibleCheatsheets.length;

  // Group by category
  var categoryMap = {};
  for (var i = 0; i < visibleCheatsheets.length; i++) {
    var cs = visibleCheatsheets[i];
    var cat = cs.category || 'general';
    if (!categoryMap[cat]) categoryMap[cat] = [];
    categoryMap[cat].push(cs);
  }

  // Build category lookup for display names
  var catNameLookup = {};
  for (var ci = 0; ci < categories.length; ci++) {
    catNameLookup[categories[ci].id] = categories[ci].name;
  }

  // Same group order as the React hub (CHEATSHEET_CATEGORIES order).
  var categoryKeys = categories.map(function(c) { return c.id; })
    .filter(function(id) { return categoryMap[id] && categoryMap[id].length; });

  // Build category nav + sections
  var categoryNavHTML = '';
  var categorySectionsHTML = '';

  for (var c = 0; c < categoryKeys.length; c++) {
    var catKey = categoryKeys[c];
    var catSheets = categoryMap[catKey];
    var catDisplayName = catNameLookup[catKey] || catKey.replace(/-/g, ' ').replace(/\b\w/g, function(l) { return l.toUpperCase(); });

    categoryNavHTML += '<a class="hybrid-chip" href="#cs-' + escapeHtml(catKey) + '" style="display: inline-block; padding: 6px 14px; background: rgba(180, 68, 31,0.12); color: #9C3A1A; text-decoration: none; border-radius: 20px; font-size: 0.9rem; border: 1px solid rgba(180, 68, 31,0.25); margin: 4px;">' + escapeHtml(catDisplayName) + '</a>';

    categorySectionsHTML += '<div id="cs-' + escapeHtml(catKey) + '" data-story="index" style="margin-top: 2.5rem;">';
    categorySectionsHTML += '<div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:0.5rem 1rem;margin-bottom:1rem;padding-bottom:0.5rem;border-bottom:1px solid rgba(156, 58, 26,0.2);"><h2 style="color: #9C3A1A; font-size: 1.5rem; margin:0;">' + escapeHtml(catDisplayName) + '</h2><a href="/cheatsheets/category/' + escapeHtml(catKey) + '/" style="margin-left:auto;font-size:0.9rem;font-weight:600;">Category page \u2192</a></div>';
    categorySectionsHTML += '<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1rem;">';

    for (var s = 0; s < catSheets.length; s++) {
      var sheet = catSheets[s];
      var shortDesc = sheet.shortDescription || '';

      categorySectionsHTML += '<a class="hybrid-card" href="https://dataengineerhub.blog/cheatsheets/' + escapeHtml(sheet.slug) + '/" style="display: block; padding: 1.2rem; background: rgba(0,0,0,0.2); border-radius: 10px; border: 1px solid rgba(27, 26, 23,0.08); text-decoration: none;">';
      categorySectionsHTML += '<h3 style="color: #24221E; font-size: 1.1rem; margin-bottom: 0.4rem; font-weight: 600;">' + escapeHtml(sheet.title) + '</h3>';
      categorySectionsHTML += '<p style="color: #5E584F; font-size: 0.85rem; line-height: 1.5; margin: 0 0 0.5rem 0;">' + escapeHtml(shortDesc) + '</p>';
      categorySectionsHTML += '<span style="display: inline-block; padding: 2px 8px; background: rgba(180, 68, 31,0.15); color: #9C3A1A; border-radius: 4px; font-size: 0.75rem;">' + escapeHtml(sheet.difficulty || 'Intermediate') + '</span>';
      var sheetFacets = CHEATSHEET_FACETS[sheet.slug];
      if (sheetFacets && sheetFacets.platforms.length) {
        categorySectionsHTML += ' <span style="font-size: 0.8rem; color: #5E584F;">' +
          escapeHtml(sheetFacets.platforms.slice(0, 2).map(cheatsheetFacetLabel).join(', ')) + '</span>';
      }
      categorySectionsHTML += '</a>';
    }

    categorySectionsHTML += '</div></div>';
  }

  var html = '<!doctype html>\n<html lang="en">\n  <head>\n';
  html += '    <meta charset="UTF-8" />\n';
  html += '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n';
  var hubTitle = cheatsheetHubTitle(totalSheets);
  var hubDescription = truncateMetaDescription('Data engineering cheat sheets: Snowflake SQL, dbt, Airflow, window functions and interview prep. Quick reference guides for data engineers.');
  html += '    <title>' + escapeHtml(hubTitle) + '</title>\n';
  html += '    <meta name="description" content="' + escapeHtmlAttrSSG(hubDescription) + '" />\n';
  html += '    <link rel="canonical" href="https://dataengineerhub.blog/cheatsheets/" />\n';
  html += '    <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />\n\n';
  html += '    <!-- Open Graph -->\n';
  html += '    <meta property="og:type" content="website" />\n';
  html += '    <meta property="og:url" content="https://dataengineerhub.blog/cheatsheets/" />\n';
  html += '    <meta property="og:title" content="' + escapeHtmlAttrSSG(hubTitle) + '" />\n';
  html += '    <meta property="og:description" content="' + escapeHtmlAttrSSG(hubDescription) + '" />\n';
  html += '    <meta property="og:site_name" content="DataEngineer Hub" />\n';
  html += '    <meta property="og:image" content="https://dataengineerhub.blog/og-image.jpg" />\n';
  html += '    <meta property="og:image:width" content="1200" />\n';
  html += '    <meta property="og:image:height" content="630" />\n';
  html += '    <meta property="og:locale" content="en_US" />\n';
  html += '    <link rel="dns-prefetch" href="//app.dataengineerhub.blog">\n';
  html += '    <link rel="preconnect" href="https://app.dataengineerhub.blog" crossorigin>\n';
  html += '    <link rel="dns-prefetch" href="//pagead2.googlesyndication.com">\n';
  html += '    <link rel="dns-prefetch" href="//googleads.g.doubleclick.net">\n';
  html += CONSENT_MODE_V2_HTML + '\n';
  html += ADSENSE_LOADER_HTML + '\n';
  html += '    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />\n';
  html += '    <link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">\n';
  html += '    <link rel="manifest" href="/manifest.json">\n';
  html += '    <meta name="theme-color" content="#EFEAE1">\n';
  html += '    <link rel="alternate" type="application/rss+xml" title="DataEngineer Hub RSS Feed" href="https://dataengineerhub.blog/rss.xml" />\n';
  html += (productionCssFile ? '    <link rel="stylesheet" crossorigin href="' + productionCssFile + '">\n' : '');
  html += '\n';
  html += '    <style>\n';
  html += '      * { margin: 0; padding: 0; box-sizing: border-box; }\n';
  html += '      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: linear-gradient(135deg, #F6F2EB 0%, #FCF4EF 50%, #FCF4EF 100%); color: #1B1A17; line-height: 1.6; min-height: 100vh; }\n';
  html += '      .seo-content { max-width: 1000px; margin: 40px auto 0; padding: 40px 20px; background: rgba(27, 26, 23,0.05); backdrop-filter: blur(10px); border-radius: 16px; box-shadow: 0 8px 32px rgba(0,0,0,0.3); }\n';
  html += '      .seo-content h1 { font-size: 2.5rem; margin-bottom: 1rem; background: linear-gradient(135deg, #B4441F 0%, #B4441F 50%, #B4441F 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; line-height: 1.2; }\n';
  html += '      .seo-content h2 { color: #9C3A1A; font-size: 1.6rem; margin-top: 2rem; margin-bottom: 0.8rem; }\n';
  html += '      .seo-content p { color: #2F2C27; font-size: 1.1rem; margin-bottom: 1.2rem; line-height: 1.8; }\n';
  html += '      .seo-content a { color: #B4441F; text-decoration: none; }\n';
  html += '      .seo-content a:hover { text-decoration: underline; }\n';
  html += '      /* SEO content stays visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      /* Breadcrumbs stay visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      .breadcrumb-nav { max-width: 1000px; margin: 20px auto 0; padding: 0 20px; }\n';
  html += '      .breadcrumb-list { position: relative; z-index: 1; display: flex; align-items: center; list-style: none; padding: 0; margin: -12px 0; font-size: 0.875rem; color: #5E584F; }\n';
  html += '      .breadcrumb-item { display: flex; align-items: center; }\n';
  html += '      .breadcrumb-link { color: #B4441F; text-decoration: none; display: flex; align-items: center; min-height: 44px; gap: 4px; }\n';
  html += '      .breadcrumb-link:hover { color: #9C3A1A; text-decoration: underline; }\n';
  html += '      .breadcrumb-separator { margin: 0 8px; color: #77705F; }\n';
  html += '      .breadcrumb-current { color: #3F3B35; font-weight: 500; }\n';
  html += '      @media (max-width: 768px) { .seo-content { padding: 20px 15px; margin-top: 20px; } .seo-content h1 { font-size: 1.8rem; } }\n';
  html += getSiteNavCSS() + '\n';
  html += getHybridSSGCSS('hub') + '\n';
  html += '    </style>\n';
  html += '  </head>\n';
  html += '  <body>\n';
  html += '    <div id="root">\n';
  html += getSiteNavHTML() + '\n';
  html += '      <nav aria-label="Breadcrumb" class="breadcrumb-nav">\n';
  html += '        <ol class="breadcrumb-list">\n';
  html += '          <li class="breadcrumb-item"><a href="https://dataengineerhub.blog/" class="breadcrumb-link">Home</a></li>\n';
  html += '          <li class="breadcrumb-separator">\u203A</li>\n';
  html += '          <li class="breadcrumb-item breadcrumb-current" aria-current="page"><span>Cheat Sheets</span></li>\n';
  html += '        </ol>\n';
  html += '      </nav>\n\n';
  html += '      <div class="seo-content">\n';
  html += '        <p class="hybrid-kicker">Reference &middot; Cheat Sheets</p>\n';
  html += '        <h1 data-story="hero">Data Engineering Cheat Sheets</h1>\n';
  html += '        <p>\n';
  html += '          Quick-reference guides for data engineers.\n';
  html += '          From Snowflake SQL syntax to dbt commands, Airflow DAG patterns, window functions, interview questions,\n';
  html += '          and production best practices — bookmark these for fast lookups during development and interview prep.\n';
  html += '        </p>\n\n';
  html += '        <h2>Browse by Category</h2>\n';
  html += '        <div style="display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 1rem;">\n';
  html += '          ' + categoryNavHTML + '\n';
  html += '        </div>\n\n';
  html += categorySectionsHTML + '\n';
  html += '        <div data-story="related" style="margin-top: 2.5rem; padding: 1.5rem; background: rgba(180, 68, 31,0.1); border-radius: 12px; border: 1px solid rgba(180, 68, 31,0.2);">\n';
  html += '          <h2 style="font-size: 1.3rem; margin-top: 0;">Explore More</h2>\n';
  html += '          <p style="margin-bottom: 0.5rem;">Want to test these patterns interactively? Try our <a href="https://dataengineerhub.blog/tools/">free data engineering calculators and SQL playground</a>.</p>\n';
  // Paired tools from the audit map (allowlisted only while gated).
  var pairedTools = hubCrossLinks().cheatsheetsHub;
  if (pairedTools.length) {
    html += '          <p style="margin-bottom: 0.5rem;">Pair a sheet with a tool: ' +
      pairedTools.map(function(t) { return '<a href="https://dataengineerhub.blog' + t.href + '">' + escapeHtml(t.anchor) + '</a>'; }).join(', ') +
      '.</p>\n';
  }
  html += '          <p style="margin-bottom: 0;">For hands-on tutorials and guides, browse the <a href="https://dataengineerhub.blog/articles/">full article library</a>.</p>\n';
  html += '        </div>\n\n';
  html += '        <a href="https://dataengineerhub.blog/" style="display: inline-block; margin-top: 2rem; padding: 12px 24px; background: linear-gradient(135deg, #E2A487, #E2A487); color: white; text-decoration: none; border-radius: 8px; font-weight: 500;">\u2190 Back to Home</a>\n';
  html += '      </div>\n';
  html += hybridNewsletterHTML() + '\n';
  html += getSiteFooterHTML() + '\n';
  html += '    </div>\n\n';

  // CollectionPage schema
  html += '    <script type="application/ld+json">\n';
  html += '    {\n';
  html += '      "@context": "https://schema.org",\n';
  html += '      "@type": "CollectionPage",\n';
  html += '      "name": "Data Engineering Cheat Sheets",\n';
  html += '      "description": "' + totalSheets + ' quick-reference cheat sheets for data engineers",\n';
  html += '      "url": "https://dataengineerhub.blog/cheatsheets",\n';
  html += '      "numberOfItems": ' + totalSheets + ',\n';
  html += '      "publisher": { "@type": "Organization", "name": "DataEngineer Hub", "url": "https://dataengineerhub.blog" }\n';
  html += '    }\n';
  html += '    </script>\n\n';

  // ItemList schema
  html += '    <script type="application/ld+json">\n';
  html += '    {\n';
  html += '      "@context": "https://schema.org",\n';
  html += '      "@type": "ItemList",\n';
  html += '      "name": "Data Engineering Cheat Sheets",\n';
  html += '      "numberOfItems": ' + totalSheets + ',\n';
  html += '      "itemListElement": [\n';
  for (var ili = 0; ili < visibleCheatsheets.length; ili++) {
    html += '        { "@type": "ListItem", "position": ' + (ili + 1) + ', "name": "' + escapeJsonLd(visibleCheatsheets[ili].title) + '", "url": "https://dataengineerhub.blog/cheatsheets/' + visibleCheatsheets[ili].slug + '/" }';
    html += (ili < visibleCheatsheets.length - 1 ? ',\n' : '\n');
  }
  html += '      ]\n';
  html += '    }\n';
  html += '    </script>\n\n';

  // BreadcrumbList schema
  html += '    <script type="application/ld+json">\n';
  html += '    {\n';
  html += '      "@context": "https://schema.org",\n';
  html += '      "@type": "BreadcrumbList",\n';
  html += '      "itemListElement": [\n';
  html += '        { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://dataengineerhub.blog/" },\n';
  html += '        { "@type": "ListItem", "position": 2, "name": "Cheat Sheets" }\n';
  html += '      ]\n';
  html += '    }\n';
  html += '    </script>\n\n';

  html += (productionJsFile ? '    <script type="module" crossorigin src="' + productionJsFile + '"></script>\n' : '');
  html += '\n';
  html += '    <script>\n';
  html += '      window.addEventListener("react-mounted", function() {\n';
  html += '        document.body.classList.add("react-loaded");\n';
  html += '      }, { once: true });\n';
  html += '      setTimeout(function() {\n';
  html += '        if (!document.body.classList.contains("react-loaded")) {\n';
  html += '          console.log("React not detected - showing static content");\n';
  html += '        }\n';
  html += '      }, 5000);\n';
  html += '    </script>\n';
  html += '  </body>\n';
  html += '</html>';

  return html;
}

// ============================================================================
// CHEATSHEET PAGE HTML GENERATION - Individual cheat sheet pages for pSEO
// ============================================================================

// whenToUse items may carry markdown-style internal links
// ([label](/cheatsheets/slug/)) — React parity: CheatSheetPage.jsx
// renderInlineLinks. Escape first, then linkify the escaped form.
function cheatsheetInlineLinksHTML(text) {
  return escapeHtml(text || '').replace(/\[([^\]]+)\]\((\/[^)\s]+)\)/g,
    '<a href="$2">$1</a>');
}

function generateCheatsheetPageHTML(sheet, allCheatsheets, bundleFiles) {
  var jsFile = bundleFiles.jsFile;
  var cssFile = bundleFiles.cssFile;
  var productionJsFile = jsFile;
  var productionCssFile = cssFile;
  new Date().toISOString();
  var pagePath = '/cheatsheets/' + sheet.slug;

  var sections = sheet.sections || [];
  var totalWords = getCheatsheetIndexableWordCount(sheet);
  var robotsDirective = robotsForWordCount(totalWords, pagePath);

  var pageTitle = cheatsheetTitle(sheet);
  var descMeta = escapeHtmlAttrSSG(truncateMetaDescription(sheet.shortDescription || ('Comprehensive ' + sheet.title + ' for data engineers.')));

  // Build section content HTML
  var sectionsHTML = '';
  for (var sIdx = 0; sIdx < sections.length; sIdx++) {
    var section = sections[sIdx];
    sectionsHTML += '<div id="section-' + sIdx + '" data-story="section" style="margin-top: 2rem; scroll-margin-top: 72px;">';
    sectionsHTML += '<h2 style="color: #9C3A1A; font-size: 1.4rem; margin-bottom: 1rem; padding-bottom: 0.5rem; border-bottom: 1px solid rgba(156, 58, 26,0.2);">' + escapeHtml(section.title) + '</h2>';

    if (section.type === 'table' && section.columns && section.items) {
      sectionsHTML += '<div style="overflow-x: auto;"><table style="width: 100%; border-collapse: collapse; font-size: 0.9rem;">';
      sectionsHTML += '<thead><tr>';
      for (var col = 0; col < section.columns.length; col++) {
        sectionsHTML += '<th style="text-align: left; padding: 10px 12px; background: rgba(180, 68, 31,0.15); color: #9C3A1A; border-bottom: 2px solid rgba(180, 68, 31,0.3); font-weight: 600;">' + escapeHtml(section.columns[col]) + '</th>';
      }
      sectionsHTML += '</tr></thead><tbody>';
      for (var row = 0; row < section.items.length; row++) {
        var bgColor = row % 2 === 0 ? 'rgba(0,0,0,0.15)' : 'rgba(0,0,0,0.05)';
        sectionsHTML += '<tr style="background: ' + bgColor + ';">';
        for (var cell = 0; cell < section.items[row].length; cell++) {
          sectionsHTML += '<td style="padding: 8px 12px; border-bottom: 1px solid rgba(27, 26, 23,0.06); color: #2F2C27;">';
          // Wrap code-like content in <code>
          var cellText = section.items[row][cell];
          if (cell > 0 && /[A-Z_]{2,}|SELECT|CREATE|INSERT|FROM|WHERE|ALTER|DROP|dbt |--/.test(cellText)) {
            sectionsHTML += '<code style="background: rgba(0,0,0,0.3); padding: 2px 6px; border-radius: 4px; font-size: 0.85rem; color: #155e75;">' + escapeHtml(cellText) + '</code>';
          } else {
            sectionsHTML += escapeHtml(cellText);
          }
          sectionsHTML += '</td>';
        }
        sectionsHTML += '</tr>';
      }
      sectionsHTML += '</tbody></table></div>';

    } else if (section.type === 'code' && section.code) {
      sectionsHTML += '<pre style="background: rgba(0,0,0,0.4); padding: 16px; border-radius: 8px; overflow-x: auto; border: 1px solid rgba(27, 26, 23,0.08);"><code style="color: #155e75; font-size: 0.85rem; line-height: 1.6;">' + escapeHtml(section.code) + '</code></pre>';

    } else if (section.type === 'tips' && section.items) {
      sectionsHTML += '<ul style="list-style: none; padding: 0;">';
      for (var tip = 0; tip < section.items.length; tip++) {
        sectionsHTML += '<li style="padding: 8px 0 8px 24px; position: relative; color: #2F2C27; line-height: 1.6; border-bottom: 1px solid rgba(27, 26, 23,0.04);"><span style="position: absolute; left: 0; color: #059669;">&#10003;</span>' + escapeHtml(section.items[tip]) + '</li>';
      }
      sectionsHTML += '</ul>';

    } else if (section.type === 'qna' && section.items) {
      for (var qn = 0; qn < section.items.length; qn++) {
        var item = section.items[qn];
        sectionsHTML += '<div style="margin-bottom: 1.2rem; padding: 1rem; background: rgba(0,0,0,0.15); border-radius: 8px; border-left: 3px solid #B4441F;">';
        sectionsHTML += '<p style="color: #9C3A1A; font-weight: 600; margin-bottom: 0.5rem;">Q: ' + escapeHtml(item.question) + '</p>';
        sectionsHTML += '<p style="color: #2F2C27; margin: 0; line-height: 1.7;">' + escapeHtml(item.answer) + '</p>';
        sectionsHTML += '</div>';
      }
    } else if (section.type === 'checklist' && section.items) {
      sectionsHTML += '<ul style="list-style: none; padding: 0;">';
      for (var ci = 0; ci < section.items.length; ci++) {
        var cItem = section.items[ci];
        var cLabel = typeof cItem === 'object' && cItem !== null ? (cItem.label || '') : cItem;
        var cDetail = typeof cItem === 'object' && cItem !== null ? (cItem.detail || '') : '';
        var cMark = typeof cItem === 'object' && cItem !== null && cItem.checked === false ? '&#10007;' : '&#10003;';
        sectionsHTML += '<li style="padding: 8px 0 8px 24px; position: relative; color: #2F2C27; line-height: 1.6; border-bottom: 1px solid rgba(27, 26, 23,0.04);"><span style="position: absolute; left: 0; color: #059669;">' + cMark + '</span><strong>' + escapeHtml(cLabel) + '</strong>' +
          (cDetail ? '<br /><span style="color:#5E584F;">' + escapeHtml(cDetail) + '</span>' : '') + '</li>';
      }
      sectionsHTML += '</ul>';

    } else if (section.type === 'callout' && section.items) {
      for (var coi = 0; coi < section.items.length; coi++) {
        var coItem = section.items[coi] || {};
        sectionsHTML += '<div style="margin-bottom: 1.2rem; padding: 1rem; background: rgba(180, 68, 31,0.08); border-radius: 8px; border-left: 3px solid #B4441F;">' +
          (coItem.title ? '<p style="color: #9C3A1A; font-weight: 600; margin-bottom: 0.5rem;">' + escapeHtml(coItem.title) + '</p>' : '') +
          '<p style="color: #2F2C27; margin: 0; line-height: 1.7;">' + escapeHtml(coItem.body || '') + '</p></div>';
      }

    } else if (section.items && section.items.length) {
      // Generic fallback: never silently drop a section type from SSG.
      sectionsHTML += '<ul style="padding-left: 1.5rem; line-height: 1.75; color: #2F2C27;">';
      for (var gi = 0; gi < section.items.length; gi++) {
        var gItem = section.items[gi];
        var gText = typeof gItem === 'string' ? gItem
          : Array.isArray(gItem) ? gItem.join(' — ')
          : [gItem.title, gItem.label, gItem.question, gItem.body, gItem.detail, gItem.answer, gItem.text].filter(Boolean).join(' — ');
        if (gText) sectionsHTML += '<li style="margin-bottom: 0.5rem;">' + escapeHtml(gText) + '</li>';
      }
      sectionsHTML += '</ul>';
    } else if (section.body || section.text || section.description) {
      sectionsHTML += '<p style="color:#2F2C27;line-height:1.75;">' + escapeHtml(section.body || section.text || section.description) + '</p>';
    }

    sectionsHTML += '</div>';
  }

  // Intro + when-to-use: full React content in static HTML (was dropped,
  // leaving near-empty shells for crawlers on checklist/callout sheets).
  var introHTML = '';
  if (sheet.intro) {
    introHTML += '<div class="cheatsheet-intro">' + markdownToHTML(sheet.intro) + '</div>';
  }
  if (sheet.whenToUse && ((sheet.whenToUse.use || []).length || (sheet.whenToUse.avoid || []).length)) {
    introHTML += '<h2 style="color: #9C3A1A; font-size: 1.4rem; margin-top: 2rem; margin-bottom: 1rem;">When to use this</h2>';
    if ((sheet.whenToUse.use || []).length) {
      introHTML += '<h3 style="color:#24221E;font-size:1.15rem;">Use it when</h3><ul style="padding-left:1.5rem;line-height:1.75;color:#2F2C27;">' +
        sheet.whenToUse.use.map(function (i) { return '<li style="margin-bottom:0.5rem;">' + cheatsheetInlineLinksHTML(i) + '</li>'; }).join('') + '</ul>';
    }
    if ((sheet.whenToUse.avoid || []).length) {
      introHTML += '<h3 style="color:#24221E;font-size:1.15rem;">Avoid it when</h3><ul style="padding-left:1.5rem;line-height:1.75;color:#2F2C27;">' +
        sheet.whenToUse.avoid.map(function (i) { return '<li style="margin-bottom:0.5rem;">' + cheatsheetInlineLinksHTML(i) + '</li>'; }).join('') + '</ul>';
    }
  }

  // Build FAQ HTML
  var faqHTML = '';
  if (sheet.faqs && sheet.faqs.length > 0) {
    faqHTML += '<div id="faqs" data-story="faq" style="margin-top: 2.5rem; scroll-margin-top: 72px;">';
    faqHTML += '<h2 style="color: #9C3A1A; font-size: 1.4rem; margin-bottom: 1rem; padding-bottom: 0.5rem; border-bottom: 1px solid rgba(156, 58, 26,0.2);">Frequently Asked Questions</h2>';
    for (var fq = 0; fq < sheet.faqs.length; fq++) {
      faqHTML += '<div style="margin-bottom: 1.2rem; padding: 1rem; background: rgba(0,0,0,0.15); border-radius: 8px;">';
      faqHTML += '<h3 style="color: #24221E; font-size: 1.05rem; margin-bottom: 0.5rem;">' + escapeHtml(sheet.faqs[fq].question) + '</h3>';
      faqHTML += '<p style="color: #3F3B35; margin: 0; line-height: 1.7;">' + escapeHtml(sheet.faqs[fq].answer) + '</p>';
      faqHTML += '</div>';
    }
    faqHTML += '</div>';
  }

  // Related links: relevance-resolved graph (same as React), real titles.
  var relatedHTML = relatedLinksHTML('cheatsheets', sheet.slug) + cheatsheetCrossLinksHTML(sheet.slug);

  // Build full HTML
  var html = '<!doctype html>\n<html lang="en">\n  <head>\n';
  html += '    <meta charset="UTF-8" />\n';
  html += '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n';
  html += '    <title>' + escapeHtml(pageTitle) + '</title>\n';
  html += '    <meta name="description" content="' + descMeta + '" />\n';
  html += '    <link rel="canonical" href="' + canonicalUrl(pagePath) + '" />\n';
  html += '    <meta name="robots" content="' + robotsDirective + '" />\n\n';
  html += '    <!-- Open Graph -->\n';
  html += '    <meta property="og:type" content="article" />\n';
  html += '    <meta property="og:url" content="' + canonicalUrl(pagePath) + '" />\n';
  html += '    <meta property="og:title" content="' + escapeHtmlAttrSSG(pageTitle) + '" />\n';
  html += '    <meta property="og:description" content="' + descMeta + '" />\n';
  html += '    <meta property="og:site_name" content="DataEngineer Hub" />\n';
  html += '    <meta property="og:image" content="https://dataengineerhub.blog/og-image.jpg" />\n';
  html += '    <meta property="og:image:width" content="1200" />\n';
  html += '    <meta property="og:image:height" content="630" />\n';
  html += '    <meta property="og:locale" content="en_US" />\n';
  html += '    <link rel="dns-prefetch" href="//app.dataengineerhub.blog">\n';
  html += '    <link rel="preconnect" href="https://app.dataengineerhub.blog" crossorigin>\n';
  html += '    <link rel="dns-prefetch" href="//pagead2.googlesyndication.com">\n';
  html += '    <link rel="dns-prefetch" href="//googleads.g.doubleclick.net">\n';
  html += CONSENT_MODE_V2_HTML + '\n';
  html += ADSENSE_LOADER_HTML + '\n';
  html += '    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />\n';
  html += '    <link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">\n';
  html += '    <link rel="manifest" href="/manifest.json">\n';
  html += '    <meta name="theme-color" content="#EFEAE1">\n';
  html += '    <link rel="alternate" type="application/rss+xml" title="DataEngineer Hub RSS Feed" href="https://dataengineerhub.blog/rss.xml" />\n';
  html += (productionCssFile ? '    <link rel="stylesheet" crossorigin href="' + productionCssFile + '">\n' : '');
  html += '\n';
  html += '    <style>\n';
  html += '      * { margin: 0; padding: 0; box-sizing: border-box; }\n';
  html += '      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: linear-gradient(135deg, #F6F2EB 0%, #FCF4EF 50%, #FCF4EF 100%); color: #1B1A17; line-height: 1.6; min-height: 100vh; }\n';
  html += '      .seo-content { max-width: 900px; margin: 40px auto 0; padding: 40px 20px; background: rgba(27, 26, 23,0.05); backdrop-filter: blur(10px); border-radius: 16px; box-shadow: 0 8px 32px rgba(0,0,0,0.3); }\n';
  html += '      .seo-content h1 { font-size: 2.2rem; margin-bottom: 0.5rem; background: linear-gradient(135deg, #B4441F 0%, #B4441F 50%, #B4441F 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; line-height: 1.2; }\n';
  html += '      .seo-content h2 { color: #9C3A1A; font-size: 1.4rem; margin-top: 2rem; margin-bottom: 0.8rem; }\n';
  html += '      .seo-content p { color: #2F2C27; font-size: 1.05rem; margin-bottom: 1rem; line-height: 1.8; }\n';
  html += '      .seo-content a { color: #B4441F; text-decoration: none; }\n';
  html += '      .seo-content a:hover { text-decoration: underline; }\n';
  html += '      /* SEO content stays visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      /* Breadcrumbs stay visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      .breadcrumb-nav { max-width: 900px; margin: 20px auto 0; padding: 0 20px; }\n';
  html += '      .breadcrumb-list { position: relative; z-index: 1; display: flex; align-items: center; list-style: none; padding: 0; margin: -12px 0; font-size: 0.875rem; color: #5E584F; }\n';
  html += '      .breadcrumb-item { display: flex; align-items: center; }\n';
  html += '      .breadcrumb-link { color: #B4441F; text-decoration: none; display: flex; align-items: center; min-height: 44px; gap: 4px; }\n';
  html += '      .breadcrumb-link:hover { color: #9C3A1A; text-decoration: underline; }\n';
  html += '      .breadcrumb-separator { margin: 0 8px; color: #77705F; }\n';
  html += '      .breadcrumb-current { color: #3F3B35; font-weight: 500; }\n';
  html += '      @media (max-width: 768px) { .seo-content { padding: 20px 15px; margin-top: 20px; } .seo-content h1 { font-size: 1.6rem; } table { font-size: 0.8rem; } }\n';
  html += getSiteNavCSS() + '\n';
  html += getHybridSSGCSS('detail') + '\n';
  html += '    </style>\n';
  html += '  </head>\n';
  html += '  <body>\n';
  html += '    <div id="root">\n';
  html += getSiteNavHTML() + '\n';
  // Main content — detail v3: one breadcrumb line, title, inline byline.
  html += '      ' + hybridShellOpenHTML('cheatsheets') + '\n';
  html += '        ' + hybridBreadcrumbHTML('Cheat Sheets', '/cheatsheets/', (sheet.category || '').replace(/-/g, ' ').replace(/\b\w/g, function(l) { return l.toUpperCase(); }));
  html += '        <h1>' + escapeHtml(sheet.title) + '</h1>\n';
  html += '        ' + authorBylineHTML(sheet.lastUpdated, sheet.difficulty || 'Intermediate');
  html += '        <div class="u2-pullquote" data-story="lead"><p class="u2-kicker">TL;DR</p><p class="u2-pullquote-text">' + escapeHtml(sheet.tldr || sheet.shortDescription || '') + '</p></div>\n';
  html += '        <nav class="u2-sticky-toc" aria-label="Cheat sheet contents">' +
    sections.map(function (sec, i) { return '<a href="#section-' + i + '">' + escapeHtml(sec.title || '') + '</a>'; }).join('') +
    (sheet.faqs && sheet.faqs.length ? '<a href="#faqs">FAQs</a>' : '') + '</nav>\n';
  html += sectionsHTML + '\n';
  if (introHTML) html += '<details data-story="section"><summary>Context — how to use this sheet, when to reach for it</summary>' + introHTML + '</details>\n';
  html += faqHTML + '\n';
  html += relatedHTML + '\n';
  html += '<div data-story="ladder">' + ladderHTML(topUpRungs([], 3)) + '</div>';
  html += '        <p style="margin-top: 2rem;"><a href="https://dataengineerhub.blog/cheatsheets/">&larr; All cheat sheets</a></p>\n';
  html += '      ' + hybridShellCloseHTML() + '\n';
  html += getSiteFooterHTML() + '\n';
  html += '    </div>\n\n';

  // Schema — suppressed on noindex/thin pages.
  html += schemaScriptsHTML([
    buildTechArticleSchema({
      title: pageTitle,
      description: sheet.shortDescription,
      pathname: pagePath,
      dateModified: sheet.lastUpdated,
      section: 'Cheat Sheets',
    }),
    buildFaqSchema(sheet.faqs),
    buildBreadcrumbSchema([
      { name: 'Home', pathname: '/' },
      { name: 'Cheat Sheets', pathname: '/cheatsheets' },
      { name: sheet.title },
    ]),
  ], robotsDirective);

  html += (productionJsFile ? '    <script type="module" crossorigin src="' + productionJsFile + '"></script>\n' : '');
  html += '\n';
  html += '    <script>\n';
  html += '      window.addEventListener("react-mounted", function() {\n';
  html += '        document.body.classList.add("react-loaded");\n';
  html += '      }, { once: true });\n';
  html += '      setTimeout(function() {\n';
  html += '        if (!document.body.classList.contains("react-loaded")) {\n';
  html += '          console.log("React not detected - showing static content");\n';
  html += '        }\n';
  html += '      }, 5000);\n';
  html += '    </script>\n';
  html += '  </body>\n';
  html += '</html>';

  return finalizeHybridDetailHTML(html);
}

// ============================================================================
// TAG PAGE HTML GENERATION - Rich content with article listings
// ============================================================================

function generateTagPageHTML(tag, tagArticles, bundleFiles) {
  const { jsFile, cssFile } = bundleFiles;
  const pagePath = '/tag/' + tag.slug;

  const depth = pagePath.split('/').filter(Boolean).length;
  '../'.repeat(depth);

  const productionJsFile = jsFile;
  const productionCssFile = cssFile;

  new Date().toISOString();
  const tagDescription = stripHTML(tag.description || '').trim();

  // Build article list HTML
  var articleListHTML = '';
  for (var i = 0; i < tagArticles.length; i++) {
    var article = tagArticles[i];
    articleListHTML += '\n              <li style="margin-bottom: 1.5rem; padding-bottom: 1.5rem; border-bottom: 1px solid rgba(27, 26, 23,0.08);">';
    articleListHTML += '\n                <a href="https://dataengineerhub.blog/articles/' + article.slug + '/" style="color: #24221E; text-decoration: none; font-size: 1.15rem; font-weight: 600; line-height: 1.4;">' + escapeHtml(article.title) + '</a>';
    if (article.excerpt) {
      articleListHTML += '\n                <p style="color: #5E584F; font-size: 0.95rem; margin-top: 0.5rem; line-height: 1.6;">' + escapeHtml(article.excerpt) + '</p>';
    }
    articleListHTML += '\n              </li>';
  }

  var descriptionMeta = truncateMetaDescription(tagDescription || 'Browse ' + tagArticles.length + ' articles tagged with ' + tag.name + ' on DataEngineer Hub. In-depth tutorials and guides for data engineers.');

  // Build the HTML using string concatenation to avoid template literal issues
  var html = '<!doctype html>\n<html lang="en">\n  <head>\n';
  html += '    <meta charset="UTF-8" />\n';
  html += '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n';
  html += '    <title>' + escapeHtml(tag.name) + ' - Tagged Articles</title>\n';
  html += '    <meta name="description" content="' + escapeHtml(descriptionMeta) + '" />\n';
  html += '    <link rel="canonical" href="' + canonicalUrl(pagePath) + '" />\n';
  html += '    <meta name="robots" content="' + robotsForWordCount(tagArticles.length * 200, pagePath) + '" />\n\n';
  html += '    <!-- Open Graph -->\n';
  html += '    <meta property="og:type" content="website" />\n';
  html += '    <meta property="og:url" content="' + canonicalUrl(pagePath) + '" />\n';
  html += '    <meta property="og:title" content="' + escapeHtml(tag.name) + ' Articles" />\n';
  html += '    <meta property="og:description" content="Browse ' + tagArticles.length + ' ' + escapeHtml(tag.name) + ' tutorials and guides for data engineers." />\n';
  html += '    <meta property="og:site_name" content="DataEngineer Hub" />\n';
  html += '    <meta property="og:image" content="https://dataengineerhub.blog/og-image.jpg" />\n';
  html += '    <meta property="og:image:width" content="1200" />\n';
  html += '    <meta property="og:image:height" content="630" />\n';
  html += '    <meta property="og:locale" content="en_US" />\n';
  html += '    <link rel="dns-prefetch" href="//app.dataengineerhub.blog">\n';
  html += '    <link rel="preconnect" href="https://app.dataengineerhub.blog" crossorigin>\n';
  html += '    <link rel="dns-prefetch" href="//pagead2.googlesyndication.com">\n';
  html += '    <link rel="dns-prefetch" href="//googleads.g.doubleclick.net">\n';
  html += CONSENT_MODE_V2_HTML + '\n';
  html += ADSENSE_LOADER_HTML + '\n';
  html += '    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />\n';
  html += '    <link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">\n';
  html += '    <link rel="manifest" href="/manifest.json">\n';
  html += '    <meta name="theme-color" content="#EFEAE1">\n';
  html += '    <link rel="alternate" type="application/rss+xml" title="DataEngineer Hub RSS Feed" href="https://dataengineerhub.blog/rss.xml" />\n';
  if (productionCssFile) {
    html += '    <link rel="stylesheet" crossorigin href="' + productionCssFile + '">\n';
  }
  html += '\n    <style>\n';
  html += '      * { margin: 0; padding: 0; box-sizing: border-box; }\n';
  html += '      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: linear-gradient(135deg, #F6F2EB 0%, #FCF4EF 50%, #FCF4EF 100%); color: #1B1A17; line-height: 1.6; min-height: 100vh; }\n';
  html += '      .seo-content { max-width: 900px; margin: 0 auto; padding: 40px 20px; background: rgba(27, 26, 23,0.05); backdrop-filter: blur(10px); border-radius: 16px; margin-top: 40px; box-shadow: 0 8px 32px rgba(0,0,0,0.3); }\n';
  html += '      .seo-content h1 { font-size: 2.5rem; margin-bottom: 1rem; background: linear-gradient(135deg, #B4441F 0%, #B4441F 50%, #B4441F 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; line-height: 1.2; }\n';
  html += '      .seo-content h2 { color: #9C3A1A; font-size: 1.6rem; margin-top: 2rem; margin-bottom: 0.8rem; }\n';
  html += '      .seo-content p { color: #2F2C27; font-size: 1.1rem; margin-bottom: 1.2rem; line-height: 1.8; }\n';
  html += '      .seo-content a { color: #B4441F; text-decoration: none; }\n';
  html += '      .seo-content a:hover { text-decoration: underline; }\n';
  html += '      /* SEO content stays visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      /* Breadcrumbs stay visible for crawlers/AdSense. DO NOT hide. */\n';
  html += '      .breadcrumb-nav { max-width: 900px; margin: 20px auto 0; padding: 0 20px; }\n';
  html += '      .breadcrumb-list { position: relative; z-index: 1; display: flex; align-items: center; list-style: none; padding: 0; margin: -12px 0; font-size: 0.875rem; color: #5E584F; }\n';
  html += '      .breadcrumb-item { display: flex; align-items: center; }\n';
  html += '      .breadcrumb-link { color: #B4441F; text-decoration: none; display: flex; align-items: center; min-height: 44px; gap: 4px; }\n';
  html += '      .breadcrumb-link:hover { color: #9C3A1A; text-decoration: underline; }\n';
  html += '      .breadcrumb-separator { margin: 0 8px; color: #77705F; }\n';
  html += '      .breadcrumb-current { color: #3F3B35; font-weight: 500; }\n';
  html += '      @media (max-width: 768px) { .seo-content { padding: 20px 15px; margin-top: 20px; } .seo-content h1 { font-size: 1.8rem; } }\n';
  html += getSiteNavCSS() + '\n';
  html += '    </style>\n';
  html += '  </head>\n';
  html += '  <body>\n';
  html += '    <div id="root">\n';
  html += getSiteNavHTML() + '\n';
  html += '      <nav aria-label="Breadcrumb" class="breadcrumb-nav">\n';
  html += '        <ol class="breadcrumb-list">\n';
  html += '          <li class="breadcrumb-item"><a href="https://dataengineerhub.blog/" class="breadcrumb-link">Home</a></li>\n';
  html += '          <li class="breadcrumb-separator">&#8250;</li>\n';
  html += '          <li class="breadcrumb-item"><a href="https://dataengineerhub.blog/articles/" class="breadcrumb-link">Articles</a></li>\n';
  html += '          <li class="breadcrumb-separator">&#8250;</li>\n';
  html += '          <li class="breadcrumb-item breadcrumb-current" aria-current="page"><span>' + tag.name + '</span></li>\n';
  html += '        </ol>\n';
  html += '      </nav>\n\n';
  html += '      <div class="seo-content">\n';
  html += '        <h1>Articles Tagged: ' + tag.name + '</h1>\n';
  html += '        <p>\n';
  html += '          ' + (tagDescription ? tagDescription + ' ' : '') + 'Explore our collection of <strong>' + tagArticles.length + ' in-depth articles</strong> tagged with ' + tag.name + '\n';
  html += '          on DataEngineer Hub. Each tutorial provides practical, hands-on guidance with real-world examples\n';
  html += '          to help you master ' + tag.name + ' concepts and best practices in data engineering.\n';
  html += '        </p>\n\n';
  if (tagArticles.length > 0) {
    html += '        <h2>All ' + tag.name + ' Articles (' + tagArticles.length + ')</h2>\n';
    html += '        <ul style="list-style: none; padding: 0;">\n';
    html += '          ' + articleListHTML + '\n';
    html += '        </ul>\n\n';
  } else {
    html += '        <p>This tag does not currently have enough published tutorials to justify a standalone archive. Browse the <a href="https://dataengineerhub.blog/articles/">article library</a> instead.</p>\n\n';
  }
  html += '        <div style="margin-top: 2rem; display: flex; gap: 1rem; flex-wrap: wrap;">\n';
  html += '          <a href="https://dataengineerhub.blog/articles/" style="display: inline-block; padding: 12px 24px; background: linear-gradient(135deg, #E2A487, #E2A487); color: white; text-decoration: none; border-radius: 8px; font-weight: 500;">Browse All Articles</a>\n';
  html += '          <a href="https://dataengineerhub.blog/" style="display: inline-block; padding: 12px 24px; background: rgba(27, 26, 23,0.1); color: white; text-decoration: none; border-radius: 8px; font-weight: 500; border: 1px solid rgba(27, 26, 23,0.2);">&#8592; Back to Home</a>\n';
  html += '        </div>\n';
  html += '      </div>\n';
  html += getSiteFooterHTML() + '\n';
  html += '    </div>\n\n';
  html += '    <script type="application/ld+json">\n';
  html += '    {\n';
  html += '      "@context": "https://schema.org",\n';
  html += '      "@type": "CollectionPage",\n';
  html += '      "name": "' + tag.name + ' Articles",\n';
  html += '      "description": "Browse ' + tagArticles.length + ' articles tagged with ' + tag.name + ' on DataEngineer Hub",\n';
  html += '      "url": "' + canonicalUrl(pagePath) + '",\n';
  html += '      "publisher": { "@type": "Organization", "name": "DataEngineer Hub", "url": "https://dataengineerhub.blog" }\n';
  html += '    }\n';
  html += '    </script>\n\n';
  if (productionJsFile) {
    html += '    <script type="module" crossorigin src="' + productionJsFile + '"></script>\n\n';
  }
  html += '    <script>\n';
  html += '      window.addEventListener("react-mounted", function() {\n';
  html += '        document.body.classList.add("react-loaded");\n';
  html += '      }, { once: true });\n';
  html += '      setTimeout(function() {\n';
  html += '        if (!document.body.classList.contains("react-loaded")) {\n';
  html += '          console.log("React not detected - showing static content");\n';
  html += '        }\n';
  html += '      }, 5000);\n';
  html += '    </script>\n';
  html += '  </body>\n';
  html += '</html>';

  return html;
}

// ============================================================================
// ESSENTIAL PAGE HTML GENERATION - Unique static content
// ============================================================================

function generateEssentialPageHTML(pageData, bundleFiles) {
  const { title: rawTitle, description: rawDescription, path: pagePath, content } = pageData;
  const { jsFile, cssFile } = bundleFiles;

  // ðŸ›¡ï¸ Sanitize user-supplied strings
  const title = escapeHtml(fitLongTitle(rawTitle));
  const description = escapeHtml(truncateMetaDescription(rawDescription));
  const titleJsonLd = escapeJsonLd(rawTitle);
  const descriptionJsonLd = escapeJsonLd(truncateMetaDescription(rawDescription));

  // Essential pages are at root level (depth = 0), so no relative prefix needed
  const depth = pagePath.split('/').filter(Boolean).length;
  depth > 0 ? '../'.repeat(depth) : './';

  const productionJsFile = jsFile;
  const productionCssFile = cssFile;

  new Date().toISOString();

  const isToolsPage = pagePath === '/tools' || pagePath.startsWith('/tools/');
  const chunkMap = bundleFiles.chunkMap || {};
  const routeChunkNames =
    pagePath === '/practice' ? ['PracticeHubPage'] :
    /^\/practice\/[^/]+\/mock-exam$/.test(pagePath) ? ['PracticeMockExamPage'] :
    /^\/practice\/[^/]+\/topics\//.test(pagePath) ? ['PracticeTopicPage'] :
    /^\/practice\/[^/]+\/q\//.test(pagePath) ? ['PracticeQuestionPage'] :
    /^\/practice\/[^/]+$/.test(pagePath) ? ['PracticeQuizPage'] :
    pagePath === '/tools' ? ['ToolsHubPage', 'toolsCatalog'] : [];
  const routePreloadHtml = ['react-vendor', ...routeChunkNames]
    .map(n => chunkMap[n]).filter(Boolean)
    .map(h => `    <link rel="modulepreload" crossorigin href="${h}">`).join('\n');
  const isInterviewPage = pagePath === '/interview-prep' || pagePath.startsWith('/interview-prep/');
  const interviewCrumbLabel = pagePath === '/interview-prep' ? 'Interview Prep'
    : pagePath === '/interview-prep/questions' ? 'Question bank'
    : pagePath === '/interview-prep/drill' ? 'Drill'
    : rawTitle.replace(/ Interview Prep Track.*$/, '');
  // Detail v3: tool detail pages get one breadcrumb line (kicker merged);
  // the tools hub and other essential pages keep Home > title.
  // Pages that declare their own trail (practice question/topic pages,
  // 28 Dec 2026) render it visibly and as BreadcrumbList schema; the
  // generic Home > title trail remains for everything else.
  const declaredCrumbs = Array.isArray(pageData.breadcrumbs) && pageData.breadcrumbs.length > 1
    ? pageData.breadcrumbs
    : null;
  const declaredBreadcrumbHTML = declaredCrumbs
    ? '<nav aria-label="Breadcrumb" class="breadcrumb-nav"><ol class="breadcrumb-list">'
      + declaredCrumbs.map((crumb, i) => (i === declaredCrumbs.length - 1
        ? '<li class="breadcrumb-item breadcrumb-current" aria-current="page"><span>' + escapeHtml(crumb.name) + '</span></li>'
        : '<li class="breadcrumb-item"><a href="' + escapeHtml(crumb.url) + '" class="breadcrumb-link">' + escapeHtml(crumb.name) + '</a></li>'
          + '<li class="breadcrumb-separator">›</li>')).join('')
      + '</ol></nav>'
    : null;
  const breadcrumbHTML = declaredBreadcrumbHTML ?? (isInterviewPage
    ? '<nav aria-label="Breadcrumb" class="breadcrumb-nav"><ol class="breadcrumb-list">'
      + '<li class="breadcrumb-item"><a href="https://dataengineerhub.blog/" class="breadcrumb-link">Home</a></li>'
      + '<li class="breadcrumb-separator">›</li>'
      + (pagePath === '/interview-prep'
        ? '<li class="breadcrumb-item breadcrumb-current" aria-current="page"><span>Interview Prep</span></li>'
        : '<li class="breadcrumb-item"><a href="https://dataengineerhub.blog/interview-prep/" class="breadcrumb-link">Interview Prep</a></li>'
          + '<li class="breadcrumb-separator">›</li>'
          + '<li class="breadcrumb-item breadcrumb-current" aria-current="page"><span>' + escapeHtml(interviewCrumbLabel) + '</span></li>')
      + '</ol></nav>'
    : isToolsPage && pagePath !== '/tools'
    ? '<nav aria-label="Breadcrumb" class="breadcrumb-nav"><p class="hybrid-breadcrumb" style="font-size:0.9rem;color:#5E584F;margin:-12px 0;"><a href="https://dataengineerhub.blog/tools/">&larr; Tools</a></p></nav>'
    : null);
  const pageRobots = pageData.noindex
    ? 'noindex, follow'
    : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';
  // Audit cross-links on tool detail pages (not the hub, which carries
  // its own cheat-sheet cards in buildToolsHubPage).
  const crossHTML = isToolsPage && pagePath !== '/tools'
    ? toolCrossLinksHTML(pagePath.slice('/tools/'.length))
    : '';
  // U2 T4: tool-frame parity — frame directly after the H1, guide below.
  const framedContent = tagStoryHeadings(
    (isToolsPage && pagePath !== '/tools'
      ? content.replace(/<\/h1>/, '</h1>\n' + toolFrameHTML(pagePath.slice('/tools/'.length)))
      : content)
      // Tier1 story-lite hero: the shell's own H1 (first in content).
      .replace(/<h1(?=[\s>])(?![^>]*\bdata-story=)/i, '<h1 data-story="hero"'));

  // Declared schema (practice question pages: LearningResource +
  // BreadcrumbList, 28 Dec 2026) replaces the generic WebPage +
  // Home>title BreadcrumbList. Declared crumbs without declared schema
  // (practice topic pages) keep WebPage but get their real trail.
  const declaredSchema = Array.isArray(pageData.schema) && pageData.schema.length
    ? pageData.schema
    : null;
  const breadcrumbSchemaItems = declaredCrumbs
    ? declaredCrumbs.map((crumb, i) => ({ '@type': 'ListItem', position: i + 1, name: crumb.name, item: crumb.url }))
    : [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://dataengineerhub.blog/' },
      { '@type': 'ListItem', position: 2, name: rawTitle.split(/\s+[-|:]\s+/)[0].replace(/\s+20\d\d$/, ''), item: canonicalUrl(pagePath) },
    ];
  const schemaHTML = declaredSchema
    ? declaredSchema.map((schema) => '    <script type="application/ld+json">' + escapeJsonForScript(schema) + '</script>').join('\n')
    : `    <!-- Structured Data - WebPage -->
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "${pagePath === '/about' ? 'AboutPage' : 'WebPage'}",
      "name": "${titleJsonLd}",
      "description": "${descriptionJsonLd}",
      "url": "${canonicalUrl(pagePath)}",
      ${pagePath === '/about' ? '"mainEntity": { "@id": "https://dataengineerhub.blog/#author" },' : '"inLanguage": "en",'}
      "publisher": {
        "@type": "Organization",
        "@id": "https://dataengineerhub.blog/#organization",
        "name": "DataEngineer Hub",
        "url": "https://dataengineerhub.blog"
      }
    }
    </script>

    <!-- Structured Data - BreadcrumbList -->
    <script type="application/ld+json">${escapeJsonForScript({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: breadcrumbSchemaItems })}</script>`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${smartTitle(title)}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${canonicalUrl(pagePath)}" />
    <meta name="robots" content="${pageRobots}" />

    <!-- Open Graph -->
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${canonicalUrl(pagePath)}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:site_name" content="DataEngineer Hub" />
    <meta property="og:image" content="https://dataengineerhub.blog/og-image.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:locale" content="en_US" />

    <link rel="dns-prefetch" href="//app.dataengineerhub.blog">
    <link rel="preconnect" href="https://app.dataengineerhub.blog" crossorigin>
    <link rel="dns-prefetch" href="//pagead2.googlesyndication.com">
    <link rel="dns-prefetch" href="//googleads.g.doubleclick.net">
${CONSENT_MODE_V2_HTML}
        ${ADSENSE_LOADER_HTML}
    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
    <link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">
    <link rel="manifest" href="/manifest.json">
    <meta name="theme-color" content="#EFEAE1">
    <link rel="alternate" type="application/rss+xml" title="DataEngineer Hub RSS Feed" href="https://dataengineerhub.blog/rss.xml" />
${routePreloadHtml}
    ${productionCssFile ? `<link rel="stylesheet" crossorigin href="${productionCssFile}">` : ''}

    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        background: linear-gradient(135deg, #F6F2EB 0%, #FCF4EF 50%, #FCF4EF 100%);
        color: #1B1A17;
        line-height: 1.6;
        min-height: 100vh;
      }

      .seo-content {
        max-width: 900px;
        margin: 0 auto;
        padding: 40px 20px;
        background: rgba(27, 26, 23, 0.05);
        backdrop-filter: blur(10px);
        border-radius: 16px;
        margin-top: 40px;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
      }

      .seo-content h1 {
        font-size: 2.5rem;
        margin-bottom: 1.5rem;
        background: linear-gradient(135deg, #B4441F 0%, #B4441F 50%, #B4441F 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
        line-height: 1.2;
      }

      .seo-content h2 {
        color: #9C3A1A;
        font-size: 1.6rem;
        margin-top: 2rem;
        margin-bottom: 0.8rem;
      }

      .seo-content p {
        color: #2F2C27;
        font-size: 1.1rem;
        margin-bottom: 1.2rem;
        line-height: 1.8;
      }

      .seo-content ul, .seo-content ol {
        margin-left: 2rem;
        margin-bottom: 1.2rem;
        color: #2F2C27;
      }

      .seo-content li {
        margin-bottom: 0.5rem;
        line-height: 1.7;
      }

      .seo-content a {
        color: #B4441F;
        text-decoration: none;
      }

      .seo-content a:hover {
        text-decoration: underline;
      }

      .back-link {
        display: inline-block;
        margin-top: 2rem;
        padding: 12px 24px;
        background: linear-gradient(135deg, #E2A487, #E2A487);
        color: white;
        text-decoration: none;
        border-radius: 8px;
        font-weight: 500;
        transition: transform 0.2s;
      }

      .back-link:hover {
        transform: translateY(-2px);
      }

      /* SEO content stays visible for crawlers/AdSense.
         React replaces #root children on mount. DO NOT hide via CSS. */

      .breadcrumb-nav {
        max-width: 900px;
        margin: 20px auto 0;
        padding: 0 20px;
      }

      .breadcrumb-list {
        display: flex;
        align-items: center;
        list-style: none;
        padding: 0;
        margin: -12px 0;
        position: relative;
        z-index: 1;
        font-size: 0.875rem;
        color: #5E584F;
      }

      .breadcrumb-item { display: flex; align-items: center; }
      .breadcrumb-link { color: #B4441F; text-decoration: none; display: flex; align-items: center; min-height: 44px; gap: 4px; }
      .breadcrumb-link:hover { color: #9C3A1A; text-decoration: underline; }
      .breadcrumb-icon { width: 16px; height: 16px; }
      .breadcrumb-separator { margin: 0 8px; color: #77705F; }
      .breadcrumb-current { color: #3F3B35; font-weight: 500; }

      @media (max-width: 768px) {
        .seo-content { padding: 20px 15px; margin-top: 20px; }
        .seo-content h1 { font-size: 1.8rem; }
      }

      ${THEME_VARS_CSS}${SHELL_UX_CSS}
      /* Site Nav */
      .site-nav {
        position: sticky;
        top: 0;
        z-index: 40;
        background: rgba(250, 248, 244, 0.97);
        border-bottom: 1px solid rgba(27, 26, 23,0.1);
        min-height: 64px;
        padding: 0 24px;
        display: flex;
        align-items: center;
      }
      .site-nav-inner {
        max-width: 80rem;
        width: 100%;
        margin: 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
      }
      .site-nav-brand {
        color: #1B1A17;
        font-family: 'Source Serif 4', Georgia, serif;
        font-weight: 600;
        font-size: 1.35rem;
        text-decoration: none;
      }
      .site-nav-links {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 16px;
        list-style: none;
        padding: 0;
        margin: 0;
      }
      .site-nav-links a {
        color: #3F3B35;
        text-decoration: none;
        font-size: 0.875rem;
        transition: color 0.2s;
        display: inline-block;
        padding: 12px 4px;
      }
      .site-nav-links a:hover { color: #B4441F; }
      .deh-theme-toggle { display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; flex: 0 0 auto; margin-left: 8px; padding: 0; border: 1px solid rgba(27,26,23,0.28); border-radius: 8px; background: #FAF8F4; color: #5E584F; cursor: pointer; }
      .deh-theme-toggle:hover { color: #B4441F; border-color: #B4441F; }
      .deh-theme-toggle:focus-visible { outline: 2px solid #B4441F; outline-offset: 2px; }
      .deh-theme-toggle svg { width: 18px; height: 18px; }
      .deh-theme-toggle .deh-icon-sun { display: none; }
      html.dark .deh-theme-toggle { background: #1C1A16; border-color: rgba(246,241,232,0.28); color: #D8D1C4; }
      html.dark .deh-theme-toggle:hover { color: #E8936F; border-color: #E8936F; }
      html.dark .deh-theme-toggle .deh-icon-sun { display: block; }
      html.dark .deh-theme-toggle .deh-icon-moon { display: none; }
      ${COFFEE_CSS}

      /* Site Footer */
      .site-footer {
        max-width: 900px;
        margin: 3rem auto 0;
        padding: 2rem 20px;
        border-top: 1px solid rgba(27, 26, 23,0.1);
        text-align: center;
        font-size: 0.85rem;
        color: #5E584F;
      }
      .site-footer-links {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px 20px;
        list-style: none;
        padding: 0;
        margin: 0 0 0.75rem;
      }
      .site-footer-links a {
        color: #B4441F;
        text-decoration: none;
      }
      .site-footer-links a:hover { text-decoration: underline; }
      .site-footer-groups { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px 24px; text-align: left; margin: 0 0 1rem; }
      .site-footer-group-title { font-family: ui-monospace, Menlo, monospace; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #B4441F; margin: 0 0 0.5rem; }
      html.dark .site-footer-group-title { color: #E8936F; }
      .site-footer-group .site-footer-links { display: block; margin: 0; }
      .site-footer-group .site-footer-links li { margin: 0 0 0.35rem; }
      .site-footer-extras { border-top: 1px solid rgba(27, 26, 23, 0.1); padding-top: 0.75rem; }
      @media (max-width: 768px) { .site-footer-groups { grid-template-columns: repeat(2, 1fr); } }

      /* Static nav/footer stay visible for crawlers/AdSense. DO NOT hide via CSS. */

      @media (max-width: 768px) {
        .site-nav { padding: 0 16px; }
        .site-nav-inner { flex-wrap: nowrap; }
        .site-nav-links { gap: 0 8px; flex-wrap: nowrap; overflow-x: auto; white-space: nowrap; scrollbar-width: none; }
      }
      ${isToolsPage ? getHybridSSGCSS('tools') : ''}
      ${isInterviewPage ? getInterviewSSGCSS() : ''}
    </style>
  </head>
  <body>
    <div id="root">
      ${getSiteNavHTML()}

      ${breadcrumbHTML ?? `<nav aria-label="Breadcrumb" class="breadcrumb-nav">
        <ol class="breadcrumb-list">
          <li class="breadcrumb-item">
            <a href="https://dataengineerhub.blog/" class="breadcrumb-link">
              <svg class="breadcrumb-icon" viewBox="0 0 20 20" fill="currentColor">
                <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z"/>
              </svg>
              Home
            </a>
          </li>
          <li class="breadcrumb-separator">›</li>
          <li class="breadcrumb-item breadcrumb-current" aria-current="page">
            <span>${title}</span>
          </li>
        </ol>
      </nav>`}

      <div class="seo-content">
        ${framedContent}${crossHTML}
        ${isInterviewPage ? '' : '<a href="https://dataengineerhub.blog/" class="back-link">← Back to Home</a>'}
        <noscript>
          <p style="margin-top: 2rem; padding: 1rem; background: rgba(217, 119, 6, 0.2); border-radius: 8px; color: #d97706;">
            ${isInterviewPage ? 'This page is readable without JavaScript; drills, filters and progress ticks need JavaScript.' : 'The guide below is readable without JavaScript; the interactive tool needs JavaScript.'}
          </p>
        </noscript>
      </div>
      ${isToolsPage || (isInterviewPage && pagePath !== '/interview-prep/drill') ? hybridNewsletterHTML() : ''}

      ${getSiteFooterHTML()}
    </div>

${schemaHTML}

    <!-- Structured Data - Organization -->
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": "https://dataengineerhub.blog/#organization",
      "name": "DataEngineer Hub",
      "url": "https://dataengineerhub.blog",
      "logo": {
        "@type": "ImageObject",
        "url": "https://dataengineerhub.blog/logo.png",
        "width": 250,
        "height": 250
      },
      "sameAs": [
        "https://www.linkedin.com/in/sainathreddypogaku/"
      ]
    }
    </script>

    ${''/* No SoftwareApplication schema for tools: Google requires
         aggregateRating/review for that rich result and the site has no
         real user ratings to mark up (GSC invalid items, 23 Dec 2026).
         Do not re-add without genuine, visible ratings. */}

    ${(pagePath.startsWith('/cheatsheets/category/') || pagePath === '/interview-prep' || pagePath === '/cheatsheets' || pagePath === '/tools') ? `<!-- Structured Data - CollectionPage -->
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      "name": "${titleJsonLd}",
      "description": "${descriptionJsonLd}",
      "url": "${canonicalUrl(pagePath)}",
      "isPartOf": {
        "@type": "WebSite",
        "name": "DataEngineer Hub",
        "url": "https://dataengineerhub.blog"
      },
      "publisher": {
        "@type": "Organization",
        "@id": "https://dataengineerhub.blog/#organization",
        "name": "DataEngineer Hub",
        "url": "https://dataengineerhub.blog"
      }
    }
    </script>` : ''}

    ${pagePath === '/about' ? `<!-- Structured Data - Person (About page E-E-A-T) -->
    <script type="application/ld+json" data-deh-person-ssg="1">${escapeJsonForScript(authorPersonSchema())}</script>` : ''}

    ${productionJsFile ? `<script type="module" crossorigin src="${productionJsFile}"></script>` : ''}

    <script>
      window.addEventListener('react-mounted', function() {
        document.body.classList.add('react-loaded');
      }, { once: true });
      setTimeout(function() {
        if (!document.body.classList.contains('react-loaded')) {
          console.log('React not detected - showing static content');
        }
      }, 5000);
    </script>
  </body>
</html>`;
}

// ============================================================================
// INCREMENTAL BUILD LOGIC
// ============================================================================

function outputPageExists(distDir, pagePath) {
  return fs.existsSync(path.join(distDir, pagePath, 'index.html'));
}

async function buildIncremental(options = {}) {
  let { force = false, postsOnly = false, onlySlug = '', recent = 0 } = options;
  onlySlug = String(onlySlug || '').replace(/^\/+|\/+$/g, '');
  if (postsOnly) {
    console.warn('⚠️  --posts-only is deprecated because it can leave crawler discovery pages stale.');
    console.warn('   Running a full build instead.');
    postsOnly = false;
  }

  console.log('ðŸš€ Starting FULL CONTENT static generation with images…');
  console.log('   🔥 Articles will include COMPLETE content for SEO/AdSense');
  console.log('   🖼️  Images will be properly linked with absolute URLs');
  
  const distDir = path.join(__dirname, '..', 'dist');

  if (!fs.existsSync(distDir)) {
    console.error('âŒ dist/ folder not found. Run "npm run build:vite" first.');
    process.exit(1);
  }

  const bundleFiles = findBundleFiles(distDir);
  const criticalChunks = findCriticalChunks(distDir);
  bundleFiles.modulePreloadHtml = criticalChunks.map(c => `    <link rel="modulepreload" href="${c}" />`).join('\n');
  bundleFiles.chunkMap = findChunkMap(distDir);
  const articlesDir = path.join(distDir, 'articles');
  const articlesExist = fs.existsSync(articlesDir) && fs.readdirSync(articlesDir).some(entry => {
    return fs.statSync(path.join(articlesDir, entry)).isDirectory();
  });

  if (!articlesExist && !force) {
    console.warn('⚠️  articles/ directory not found or empty');
    console.log('ðŸ”¨ Enabling force rebuild…');
    force = true;
  }

  const cache = loadCache();
  const newCache = { pages: {}, lastBuild: new Date().toISOString(), stats: {} };

  let stats = {
    new: 0,
    updated: 0,
    unchanged: 0,
    deleted: 0,
    errors: 0
  };

  const currentPages = new Set();

  // ============================================================================
  // 🔥 PROCESS POSTS - WITH FULL CONTENT AND IMAGES
  // ============================================================================

  console.log('ðŸ“„ Processing posts with FULL content and images…');
  const startTime = Date.now();

  // Declared outside try so it's accessible for homepage/articles/category pages
  let allArticleSummaries = [];
  let announcementSummaries = [];

  // 🔥 Pre-fetch categories for articleSection mapping
  let catIdToName = {};
  const announcementCategoryIds = new Set();
  try {
    const seedCats = JSON.parse(fs.readFileSync(WP_SEED_FILES.categories, 'utf8'))?.categories || [];
    seedCats.forEach(c => { if (String(c.slug || '').toLowerCase() === 'announcements') announcementCategoryIds.add(c.id); });
  } catch { /* live fetch below is authoritative */ }
  try {
    const cats = await fetchFromWP('/categories', 'id,name,slug');
    cats.forEach(c => {
      catIdToName[c.id] = c.name;
      if (String(c.slug || '').toLowerCase() === 'announcements') announcementCategoryIds.add(c.id);
    });
    console.log(`   Loaded ${cats.length} category names for articleSection mapping`);
  } catch (err) {
    console.warn('   ⚠️  Could not fetch categories for articleSection:', err.message);
  }

  // ðŸ·ï¸ Pre-fetch tags for article:tag OG meta
  let tagIdToName = {};
  let tagIdToSlug = {};
  try {
    const tagsData = await fetchFromWP('/tags', 'id,name,slug');
    tagsData.forEach(t => { tagIdToSlug[t.id] = canonicalTagSlug(t.slug); tagIdToName[t.id] = canonicalTagName(t.slug, t.name); }); // tag merges 24 Dec: loser ids resolve to canonical
    console.log(`   Loaded ${tagsData.length} tag names for article:tag mapping`);
  } catch (err) {
    console.warn('   ⚠️  Could not fetch tags for article:tag:', err.message);
  }

  try {
    // 🔥 CRITICAL: Fetch with _embed to get full content + categories + tags for mapping
    // We do NOT use _fields restriction here because it strips custom REST filter fields
    // like guest_author_details (injected by our rest_prepare_post PHP hook).
    // Using _embed=author ensures WP embeds the WP user author in _embedded.author[0].
    const posts = await fetchFromWP('/posts?_embed=author', '');
    console.log(`   Found ${posts.length} posts from API`);

    // Populate post slugs for link normalization (announcements keep their
    // own section; rewriting them to /articles/ would 404 after 24 Dec 2026)
    posts.forEach(p => {
      globalPostSlugs.add(p.slug);
      if ((p.categories || []).some(id => announcementCategoryIds.has(id))) globalAnnouncementSlugs.add(p.slug);
    });

    // Build article list for "More Articles" section and listing pages.
    // Merged and thin posts keep their own page but stay out of every list
    // (same rule as the React lists, src/data/listingHoldouts.js).
    const isAnnouncementPost = (p) => (p.categories || []).some(id => announcementCategoryIds.has(id));
    announcementSummaries = posts.filter(isAnnouncementPost).map(p => ({
      slug: p.slug,
      title: stripHTML(p.title.rendered),
      excerpt: truncateAtSentence(stripHTML(p.excerpt.rendered), 200),
      date: p.date,
    }));
    if (announcementSummaries.length) {
      console.log(`   📣 ${announcementSummaries.length} sponsored announcement(s) prerender under /announcements/: ${announcementSummaries.map(a => a.slug).join(', ')}`);
    }
    // Paid announcements stay out of article lists/feeds/related (the
    // /advertise promise); they list only on the /announcements/ hub.
    allArticleSummaries = posts.filter(p => !isAnnouncementPost(p) && isListableArticle(p.slug, p.content?.rendered)).map(p => ({
      slug: p.slug,
      title: stripHTML(p.title.rendered),
      excerpt: truncateAtSentence(stripHTML(p.excerpt.rendered), 200),
      categories: p.categories || [],
      tags: p.tags || [],
      tagSlugs: [...new Set((p.tags || []).map(id => tagIdToSlug[id]).filter(Boolean))],
      date: p.date || '',
      image: p.featured_image_url || p.jetpack_featured_media_url || '',
      author: p.guest_author_details?.name || p._embedded?.author?.[0]?.name || ''
    }));

    if (posts.length === 0) {
      console.warn('⚠️  No posts found from WordPress API!');
    }

    // Failsafe (17 Dec 2026): GitHub concurrency keeps only one pending run,
    // so back-to-back WordPress publishes cancel each other's deploys.
    // A --recent=N run therefore rebuilds the N most recently modified posts
    // PLUS any post whose page is missing from dist/, so a cancelled run
    // loses nothing — the next surviving run heals it.
    let targetSlugs = null;
    if (onlySlug || recent > 0) {
      targetSlugs = new Set();
      if (onlySlug) targetSlugs.add(onlySlug);
      [...posts]
        .sort((a, b) => new Date(b.modified) - new Date(a.modified))
        .slice(0, recent)
        .forEach((p) => targetSlugs.add(p.slug));
      posts.forEach((p) => {
        const section = isAnnouncementPost(p) ? 'announcements' : 'articles';
        if (!outputPageExists(distDir, `/${section}/${p.slug}`)) targetSlugs.add(p.slug);
      });
      console.log(`🛟 Failsafe rebuild set: ${targetSlugs.size} article(s) (recent=${recent}, missing-from-dist healed)`);
    }

    for (const post of posts) {
      const isAnnouncement = isAnnouncementPost(post);
      const pagePath = isAnnouncement ? `/announcements/${post.slug}` : `/articles/${post.slug}`;
      currentPages.add(pagePath);
      // A post that moved sections (or was built as an article before
      // 24 Dec 2026) must not leave a duplicate-canonical copy behind in a
      // cached dist/: remove the other section's page for this slug.
      const staleSection = isAnnouncement ? 'articles' : 'announcements';
      const staleDir = path.join(distDir, staleSection, post.slug);
      if (fs.existsSync(path.join(staleDir, 'index.html'))) {
        fs.rmSync(staleDir, { recursive: true, force: true });
        delete cache.pages[`/${staleSection}/${post.slug}`];
        console.log(`   🗑️  Removed stale duplicate: /${staleSection}/${post.slug}/ (canonical is ${pagePath}/)`);
      }

      if (targetSlugs && !targetSlugs.has(post.slug)) {
        const cachedSkipped = cache.pages[pagePath];
        if (cachedSkipped) {
          newCache.pages[pagePath] = cachedSkipped;
          stats.unchanged++;
        }
        continue;
      }

      const rawTitle = stripHTML(post.title.rendered);
      const rawDescription = truncateAtSentence(stripHTML(post.excerpt.rendered), 160) ||
        `${rawTitle} — a comprehensive, production-tested guide on DataEngineer Hub.`;

      // Apply SEO overrides for CTR-optimized titles and descriptions
      const seoOverride = getSEOOverride(post.slug);

      // For articles without SEO overrides, generate CTR-optimized description
      let optimizedDescription = rawDescription;
      if (!seoOverride?.description) {
        try {
          const tagNamesList = [...new Set((post.tags || []).map(id => tagIdToName[id]).filter(Boolean))];
          optimizedDescription = optimizeMetaDescription({
            title: seoOverride?.title || rawTitle,
            excerpt: rawDescription,
            category: sortCategoriesByPriority((post.categories || []).map(id => catIdToName[id]).filter(Boolean))[0] || '',
            tags: tagNamesList,
            readTime: Math.max(1, Math.ceil((stripHTML(post.content.rendered || '').split(/\s+/).filter(w => w.length > 0).length) / 250))
          }) || rawDescription;
        } catch (e) {
          // Fallback silently to raw description if optimizer fails
          optimizedDescription = rawDescription;
        }
      }

      // 🔥 KEY FIX: Use FULL content, not just 500 chars!
      const fullContent = post.content.rendered; // Complete HTML content

      // Resolve the correct author — guest authors take priority over WP post_author
      const guestDetails = post.guest_author_details;
      const wpAuthorEmbed = post._embedded?.author?.[0] || {};
      let resolvedAuthorName;
      let resolvedAuthorData;
      if (guestDetails && guestDetails.name) {
        resolvedAuthorName = guestDetails.name;
        resolvedAuthorData = {
          name: guestDetails.name,
          bio: guestDetails.description || guestDetails.bio || '',
          avatarUrl: guestDetails.meta?.author_avatar_url || guestDetails.avatar_urls?.['96'] || guestDetails.avatar_url || '',
          website: cleanGuestAuthorUrl(guestDetails.url || guestDetails.website || ''),
          slug: guestDetails.slug || '',
          linkedin: guestDetails.meta?.linkedin_url || guestDetails.linkedin || '',
          twitter: guestDetails.meta?.twitter_url || guestDetails.twitter || '',
          github: guestDetails.meta?.github_url || guestDetails.github || '',
          role: guestDetails.meta?.job_title || guestDetails.job_title || 'Guest Author',
          isGuest: true,
          id: guestDetails.id,
        };
      } else if (wpAuthorEmbed.name) {
        resolvedAuthorName = wpAuthorEmbed.name;
        resolvedAuthorData = {
          name: wpAuthorEmbed.name,
          bio: wpAuthorEmbed.description || '',
          avatarUrl: wpAuthorEmbed.meta?.author_avatar_url || wpAuthorEmbed.avatar_urls?.['96'] || '',
          website: cleanGuestAuthorUrl(wpAuthorEmbed.url || ''),
          slug: wpAuthorEmbed.slug || '',
          linkedin: wpAuthorEmbed.meta?.linkedin_url || '',
          twitter: wpAuthorEmbed.meta?.twitter_url || '',
          github: wpAuthorEmbed.meta?.github_url || '',
          role: wpAuthorEmbed.meta?.job_title || '',
          id: wpAuthorEmbed.id,
        };
      } else {
        // Fallback to blog owner
        resolvedAuthorName = 'Sainath Reddy';
        resolvedAuthorData = {
          name: 'Sainath Reddy',
          bio: '',
          avatarUrl: '',
          website: 'https://dataengineerhub.blog/about',
          slug: '',
          role: 'Founder & Owner',
        };
      }

      const pageData = {
        id: post.id,
        title: seoOverride?.title || rawTitle,
        headline: getDisplayTitle(post.slug, rawTitle),
        description: seoOverride?.description || optimizedDescription,
        path: pagePath,
        fullContent: fullContent, // 🔥 FULL content for crawlers
        slug: post.slug,
        date: post.date,
        modified: (CONTENT_PATCHES[post.slug]?.updatedAt > String(post.modified || '')
          ? CONTENT_PATCHES[post.slug].updatedAt
          : post.modified),
        dateGmt: post.date_gmt,
        seedOnly: !!post.seed_only,
        modifiedGmt: post.modified_gmt,
        featuredImage: HERO_OVERRIDES[post.slug] || post.jetpack_featured_media_url || null,
        categoryNames: sortCategoriesByPriority((post.categories || []).map(id => catIdToName[id]).filter(Boolean)),
        tagNames: [...new Set((post.tags || []).map(id => tagIdToName[id]).filter(Boolean))],
        authorName: resolvedAuthorName,
        authorData: resolvedAuthorData,
        isAnnouncement,
        contentPatches: CONTENT_PATCHES[post.slug] || null,
        // Phase 3 scrollytelling: parsed story JSON (flagship slugs only,
        // null otherwise / kill switch off / malformed). Included in
        // pageData so hashContent below invalidates the cached page when
        // the story changes — SSG never serves a stale story.
        scrollyStory: isAnnouncement ? null : loadScrollyStory(post.slug),
      };

      const contentHash = hashContent({ pageData, templateVersion: PSEO_TEMPLATE_VERSION });
      const cachedPage = cache.pages[pagePath];
      const needsRebuild =
        force ||
        !outputPageExists(distDir, pagePath) ||
        !cachedPage ||
        cachedPage.hash !== contentHash;

      if (needsRebuild) {
        try {
          // 🔥 Use the FULL content generator with image processing
          // Relevance-rank related articles by shared categories/tags
          const postCats = new Set(post.categories || []);
          const postTags = new Set(post.tags || []);
          const relatedArticles = isAnnouncement ? [] : allArticleSummaries
            .filter(a => a.slug !== post.slug)
            .map(a => {
              let score = 0;
              (a.categories || []).forEach(c => { if (postCats.has(c)) score += 3; });
              (a.tags || []).forEach(t => { if (postTags.has(t)) score += 1; });
              return { ...a, _score: score };
            })
            .sort((a, b) => b._score - a._score)
            .slice(0, Math.max(7, 10 - Math.min(3, curatedCountFor('/articles/' + post.slug + '/'))));
          const html = generateFullArticleHTML(pageData, bundleFiles, relatedArticles);
          const filePath = path.join(distDir, pagePath, 'index.html');
          const dir = path.dirname(filePath);

          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          fs.writeFileSync(filePath, html);

          // Verify file was created and has content
          const fileStats = fs.statSync(filePath);
          const fileSizeKB = (fileStats.size / 1024).toFixed(2);

          if (cachedPage) {
            stats.updated++;
            if (stats.updated <= 5) {
              console.log(`   ↻ Updated: ${pagePath} (${fileSizeKB} KB)`);
            }
          } else {
            stats.new++;
            if (stats.new <= 5) {
              console.log(`   âœ“ Created: ${pagePath} (${fileSizeKB} KB)`);
            }
          }
        } catch (err) {
          console.error(`   âŒ Error generating ${pagePath}:`, err.message);
          stats.errors++;
        }
      } else {
        stats.unchanged++;
      }

      newCache.pages[pagePath] = {
        hash: contentHash,
        modified: post.modified,
        built: needsRebuild ? new Date().toISOString() : cachedPage.built,
        type: 'post'
      };
    }

    const postsTime = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`✅ Posts: ${stats.new} new, ${stats.updated} updated, ${stats.unchanged} unchanged (${postsTime}s)`);

    const finalArticleCount = fs.existsSync(articlesDir) ? fs.readdirSync(articlesDir).length : 0;
    console.log(`   ðŸ“Š Verified: ${finalArticleCount} article directories in dist/articles/`);

    // ðŸ“ SEO Override Coverage Report
    Object.keys(seoOverrides);
    const articleSlugs = posts.map(p => p.slug);
    const coveredSlugs = articleSlugs.filter(slug => seoOverrides[slug]);
    const missingSlugs = articleSlugs.filter(slug => !seoOverrides[slug]);
    const coverage = articleSlugs.length > 0 ? ((coveredSlugs.length / articleSlugs.length) * 100).toFixed(1) : 0;
    console.log(`   ðŸŽ¯ SEO Override Coverage: ${coveredSlugs.length}/${articleSlugs.length} articles (${coverage}%)`);
    if (missingSlugs.length > 0) {
      console.log(`   ⚠️  ${missingSlugs.length} articles missing SEO overrides:`);
      missingSlugs.slice(0, 10).forEach(slug => console.log(`      - ${slug}`));
      if (missingSlugs.length > 10) {
        console.log(`      ... and ${missingSlugs.length - 10} more`);
      }
    }
  } catch (error) {
    console.error('âŒ Error processing posts:', error.message);
    stats.errors++;
  }

function buildPracticeQuestionPreview(quizSlug) {
  const qFile = path.join(__dirname, '..', 'src', 'data', 'practice', quizSlug, 'questions.json');
  if (!fs.existsSync(qFile)) return '';
  let questions;
  try {
    questions = JSON.parse(fs.readFileSync(qFile, 'utf8'));
  } catch {
    return '';
  }
  if (!Array.isArray(questions) || questions.length === 0) return '';
  // Featured stems + links only (28 Dec 2026 indexing fix): options,
  // answers and explanations live solely on each question page, so the
  // track hub no longer republishes 8 questions in full.
  const sample = questions.slice(0, 8);
  let html = '\n      <h2>Sample questions</h2>\n';
  html += '      <p>Real stems from this bank. Open a question for its options, answer, explanation and references; the interactive quiz on this page has the full set, a timed mock exam, and per-topic scoring.</p>\n';
  if (questions.some((q) => q.source?.startsWith('ai-') && !q.reviewedAt)) {
    html += '      <p><strong>AI-assisted · pending human review:</strong> some questions in this bank carry that label on the question itself; they are validator-checked against official docs and not presented as human-reviewed.</p>\n';
  }
  html += '      <ol>\n';
  sample.forEach((q) => {
    html += `        <li><a href="/practice/${quizSlug}/q/${escapeHtml(q.slug)}/">${escapeHtml(q.stem || '')}</a>${q.difficulty ? ` <em>(${escapeHtml(q.difficulty)})</em>` : ''}${q.source?.startsWith('ai-') && !q.reviewedAt ? ' <em>AI-assisted · pending human review</em>' : ''}</li>\n`;
  });
  html += '      </ol>\n';
  html += `      <p>This preview is ${sample.length} of ${questions.length} questions. Use the quiz UI on this page to attempt the rest.</p>\n`;
  return html;
}


// Full crawlable tag index for the /tag hub, generated from the same
// listable-article rule that generates tag archives and sitemap entries
// (>=1 listable article), so a new tag can never become a sitemap-only
// orphan. No counts in the UI (owner rule). React parity:
// TagsArchivePage lists the same tags client-side.
function buildTagIndexLinks() {
  const counts = new Map();
  for (const a of allArticleSummaries) {
    for (const id of a.tags || []) counts.set(id, (counts.get(id) || 0) + 1);
  }
  const tags = [...new Map([...counts.keys()]
    .map((id) => ({ name: tagIdToName[id], slug: tagIdToSlug[id] }))
    .filter((t) => t.name && t.slug)
    .map((t) => [t.slug, t])).values()] // merged tags share the canonical slug
    .sort((x, y) => x.name.toLowerCase().localeCompare(y.name.toLowerCase()));
  if (!tags.length) return '';
  const groups = new Map();
  for (const t of tags) {
    const letter = (t.name[0] || '#').toUpperCase();
    if (!groups.has(letter)) groups.set(letter, []);
    groups.get(letter).push(t);
  }
  let html = '\n      <h2>All tags, A\u2013Z</h2>\n';
  for (const letter of [...groups.keys()].sort()) {
    html += '      <h3>' + escapeHtml(letter) + '</h3>\n      <p>' +
      groups.get(letter)
        .map((t) => '<a href="/tag/' + escapeHtml(t.slug) + '/">' + escapeHtml(t.name) + '</a>')
        .join(' \u00b7 ') +
      '</p>\n';
  }
  html += '      <p>If JavaScript is enabled, the interactive tag list on this page is searchable.</p>\n';
  return html;
}

// ============================================================================
// PROCESS ESSENTIAL PAGES - Always runs for static SEO coverage
// ============================================================================

  console.log('\nðŸ“„ Processing essential pages (About, Contact, Privacy, Terms, Disclaimer)…');

  for (const page of ESSENTIAL_PAGES) {
    const pagePath = page.path;
    currentPages.add(pagePath);
    const practiceMatch = pagePath.match(/^\/practice\/([^/]+)$/);

    const announcementListHtml = pagePath === '/announcements' && announcementSummaries.length
      ? `\n      <h2>Latest announcements</h2>\n      <ul>\n${announcementSummaries.map(a => `        <li><strong>Sponsored</strong> · <a href="/announcements/${a.slug}/">${escapeHtml(a.title)}</a>${a.date ? ` · <time datetime="${escapeHtml(String(a.date).slice(0, 10))}">${escapeHtml(String(a.date).slice(0, 10))}</time>` : ''}${a.excerpt ? `<br />${escapeHtml(a.excerpt)}` : ''}</li>`).join('\n')}\n      </ul>`
      : '';
    const pageData = {
      title: page.title,
      description: page.description,
      path: pagePath,
      content: practiceMatch ? page.content + buildPracticeTrackLinks(practiceMatch[1]) + buildPracticeQuestionPreview(practiceMatch[1]) : pagePath === '/tag' ? page.content + buildTagIndexLinks() : page.content + announcementListHtml,
      noindex: !!page.noindex || isAdSenseNoindexPath(pagePath),
      // Declared breadcrumb trail / schema (practice question + topic
      // pages, 28 Dec 2026) flow through to generateEssentialPageHTML.
      ...(page.breadcrumbs ? { breadcrumbs: page.breadcrumbs } : {}),
      ...(page.schema ? { schema: page.schema } : {}),
    };

    const contentHash = hashContent({ pageData, templateVersion: PSEO_TEMPLATE_VERSION });
    const cachedPage = cache.pages[pagePath];
    const needsRebuild =
      force ||
      !outputPageExists(distDir, pagePath) ||
      !cachedPage ||
      cachedPage.hash !== contentHash;

    if (needsRebuild) {
      try {
        const html = generateEssentialPageHTML(pageData, bundleFiles);
        const filePath = path.join(distDir, pagePath, 'index.html');
        const dir = path.dirname(filePath);

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }

        fs.writeFileSync(filePath, html);

        const fileStats = fs.statSync(filePath);
        const fileSizeKB = (fileStats.size / 1024).toFixed(2);

        if (cachedPage) {
          stats.updated++;
          console.log(`   ↻ Updated: ${pagePath} (${fileSizeKB} KB)`);
        } else {
          stats.new++;
          console.log(`   âœ“ Created: ${pagePath} (${fileSizeKB} KB)`);
        }
      } catch (err) {
        console.error(`   âŒ Error generating ${pagePath}:`, err.message);
        stats.errors++;
      }
    } else {
      stats.unchanged++;
      console.log(`   âœ“ Unchanged: ${pagePath}`);
    }

    newCache.pages[pagePath] = {
      hash: contentHash,
      built: needsRebuild ? new Date().toISOString() : cachedPage.built,
      type: 'essential'
    };
  }

  console.log(`✅ Essential pages processed: ${ESSENTIAL_PAGES.length} pages`);

  // ============================================================================
  // PROCESS CATEGORIES & TAGS (if not postsOnly)
  // ============================================================================

  if (!postsOnly) {
    console.log('\nðŸ“‚ Processing categories with article listings…');
    try {
      const categories = await fetchFromWP('/categories', 'id,slug,name,description,count');
      console.log(`   Found ${categories.length} categories from API`);

      for (const cat of categories) {
        // Sponsored announcements live on /announcements/; never generate a
        // duplicate /category/announcements/ archive (it 301s there, and is
        // excluded from the sitemap in generateSitemap.js). The stale-page
        // cleanup below deletes any previously built copy.
        if (String(cat.slug || '').toLowerCase() === 'announcements') continue;
        // Find articles belonging to this category
        const categoryArticles = allArticleSummaries.filter(a => a.categories.includes(cat.id));

        // Skip empty categories — pages with "0 articles" trigger AdSense "low value content" rejection
        if (categoryArticles.length === 0) {
          console.log(`   ⏭️  Skipping empty category: ${cat.name} (0 articles)`);
          continue;
        }

        // 🔥 FIX: Some categories may not have slug — derive from name
        const catSlug = cat.slug || cat.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const pagePath = `/category/${catSlug}`;
        currentPages.add(pagePath);

        const contentHash = hashContent({ cat, articleCount: categoryArticles.length, articles: categoryArticles.map(a => a.slug), templateVersion: PSEO_TEMPLATE_VERSION });
        const cachedPage = cache.pages[pagePath];
        const needsRebuild =
          force ||
          !outputPageExists(distDir, pagePath) ||
          !cachedPage ||
          cachedPage.hash !== contentHash;

        if (needsRebuild) {
          try {
            const html = generateCategoryPageHTML(cat, categoryArticles, bundleFiles);
            const filePath = path.join(distDir, pagePath, 'index.html');
            const dir = path.dirname(filePath);

            if (!fs.existsSync(dir)) {
              fs.mkdirSync(dir, { recursive: true });
            }

            fs.writeFileSync(filePath, html);

            const fileStats = fs.statSync(filePath);
            const fileSizeKB = (fileStats.size / 1024).toFixed(2);
            console.log(`   ${cachedPage ? '↻' : 'âœ“'} ${cat.name}: ${categoryArticles.length} articles (${fileSizeKB} KB)`);

            if (cachedPage) {
              stats.updated++;
            } else {
              stats.new++;
            }
          } catch (err) {
            console.error(`   âŒ Error generating ${pagePath}:`, err.message);
            stats.errors++;
          }
        } else {
          stats.unchanged++;
        }

        newCache.pages[pagePath] = {
          hash: contentHash,
          built: needsRebuild ? new Date().toISOString() : cachedPage.built,
          type: 'category'
        };
      }

      // Delete previously built category HTML that is now empty so a full
      // dist publish cannot resurrect doorway listing pages.
      const categoryOutputRoot = path.join(distDir, 'category');
      if (fs.existsSync(categoryOutputRoot)) {
        for (const entry of fs.readdirSync(categoryOutputRoot, { withFileTypes: true })) {
          if (!entry.isDirectory()) continue;
          const pagePath = `/category/${entry.name}`;
          if (!currentPages.has(pagePath)) {
            fs.rmSync(path.join(categoryOutputRoot, entry.name), { recursive: true, force: true });
            console.log(`   🗑️  Removed stale category page: ${pagePath}`);
            delete newCache.pages[pagePath];
          }
        }
      }

      // ====================================================================
      // GENERATE /articles LISTING PAGE
      // ====================================================================
      console.log('\nðŸ“„ Generating /articles listing page…');
      try {
        const articlesPagePath = '/articles';
        currentPages.add(articlesPagePath);

        const articlesContentHash = hashContent({ type: 'articles-listing', count: allArticleSummaries.length, slugs: allArticleSummaries.map(a => a.slug), categories: categories.map(c => c.slug), templateVersion: PSEO_TEMPLATE_VERSION });
        const cachedArticlesPage = cache.pages[articlesPagePath];
        const needsArticlesRebuild =
          force ||
          !outputPageExists(distDir, articlesPagePath) ||
          !cachedArticlesPage ||
          cachedArticlesPage.hash !== articlesContentHash;

        if (needsArticlesRebuild) {
          const articlesHTML = generateArticlesListingHTML(allArticleSummaries, categories, bundleFiles);
          const articlesFilePath = path.join(distDir, 'articles', 'index.html');
          const articlesFileDir = path.dirname(articlesFilePath);

          if (!fs.existsSync(articlesFileDir)) {
            fs.mkdirSync(articlesFileDir, { recursive: true });
          }

          fs.writeFileSync(articlesFilePath, articlesHTML);

          const fileStats = fs.statSync(articlesFilePath);
          const fileSizeKB = (fileStats.size / 1024).toFixed(2);
          console.log(`   âœ“ Created /articles listing page (${fileSizeKB} KB, ${allArticleSummaries.length} articles)`);
          stats.new++;
        } else {
          stats.unchanged++;
          console.log(`   âœ“ Unchanged: /articles listing page`);
        }

        newCache.pages[articlesPagePath] = {
          hash: articlesContentHash,
          built: needsArticlesRebuild ? new Date().toISOString() : cachedArticlesPage.built,
          type: 'articles-listing'
        };
      } catch (err) {
        console.error('   âŒ Error generating /articles listing:', err.message);
        stats.errors++;
      }

      // ====================================================================
      // ENHANCE HOMEPAGE with article listings
      // ====================================================================
      console.log('\nðŸ  Enhancing homepage with article listings…');
      try {
        const homepagePath = path.join(distDir, 'index.html');
        if (fs.existsSync(homepagePath)) {
          let homepageHTML = fs.readFileSync(homepagePath, 'utf-8');

          // Option A parity, both build states:
          // (a) Puppeteer prerendered React: strip the static shell so
          //     crawler HTML has ONE nav + ONE h1, and do not inject
          //     article titles React already rendered.
          // (b) No prerender: inject Lead+Latest at the fallback marker,
          //     replacing any previous injection (idempotent re-runs).
          const reactPrerendered = /data-home-option-a="react"|<body[^>]*class="[^"]*\breact-loaded\b/.test(homepageHTML);
          if (reactPrerendered) {
            homepageHTML = homepageHTML
              .replace(/<nav id="deh-static-nav"[\s\S]*?<\/nav>/, '')
              .replace(/<div id="deh-static-spacer"[^>]*><\/div>/, '')
              .replace(/<section id="deh-static-hero"[\s\S]*?<\/section>/, '')
              .replace(/<div class="deh-section (?:deh-front|seo-articles)"[^>]*>[\s\S]*?<\/div>\s*(?=<!--DEH_HOME_OPTION_A-->|<section class="deh-section" aria-label="Data Stack Weekly">)/, '');
            console.log('   \u2713 Prerendered React homepage: static shell stripped, no SSG injection');
          } else {
            const articlesSection = generateHomepageEnhancement(
              allArticleSummaries, categories, resolveHomeArticleCount()
            );
            if (!articlesSection) {
              throw new Error('Homepage Option A lead article was not found');
            }
            // Marker stays BEFORE the injected block so removal restores
            // the pristine fallback byte-for-byte (idempotent re-runs).
            homepageHTML = homepageHTML
              .replace(/<!--DEH_HOME_OPTION_A-->\s*<div class="deh-section deh-front"[^>]*>[\s\S]*?<\/div>/, '<!--DEH_HOME_OPTION_A-->')
              .replace(/<div class="deh-section seo-articles"[^>]*>[\s\S]*?<\/div>\s*(?=<!--DEH_HOME_OPTION_A-->|<section class="deh-section" aria-label="Data Stack Weekly">|<noscript>)/, '');
            if (!homepageHTML.includes('<!--DEH_HOME_OPTION_A-->')) {
              throw new Error('Homepage Option A insertion marker was not found');
            }
            homepageHTML = homepageHTML.replace(
              '<!--DEH_HOME_OPTION_A-->',
              () => '<!--DEH_HOME_OPTION_A-->' + articlesSection
            );
            console.log('   \u2713 Homepage enhanced with Option A lead + latest');
          }
          // U2 no-counts: strip any stale "Browse all N articles" a
          // cached/prerendered homepage may carry.
          homepageHTML = homepageHTML.replace(/Browse all \d+ articles/g, 'Browse all articles');
          homepageHTML = cleanHomepagePaintHtml(homepageHTML);

          // Stamp the actual build time so bots see a freshness signal
          // instead of the __BUILD_TIMESTAMP__ placeholder from index.html.
          const buildTimestamp = new Date().toISOString();
          homepageHTML = homepageHTML.replace(/__BUILD_TIMESTAMP__/g, buildTimestamp);
          console.log(`   ✓ Build timestamp stamped: ${buildTimestamp}`);

          fs.writeFileSync(homepagePath, homepageHTML);
          const fileStats = fs.statSync(homepagePath);
          const fileSizeKB = (fileStats.size / 1024).toFixed(2);
          console.log(`   âœ“ Homepage CSS deferred off first paint (${fileSizeKB} KB)`);
        } else {
          console.log(`   ⚠️ dist/index.html not found, skipping homepage enhancement`);
        }
      } catch (err) {
        console.error('   âŒ Error enhancing homepage:', err.message);
        stats.errors++;
      }
    } catch (error) {
      console.error('âŒ Error processing categories:', error.message);
      stats.errors++;
    }

    console.log('\nðŸ·ï¸  Processing tags with article listings…');
    try {
      const tags = await fetchFromWP('/tags', 'id,slug,name,description');
      console.log(`   Found ${tags.length} tags from API`);

      // Tag merges (24 Dec 2026): merged-away archives are not generated
      // (stale HTML is deleted below; _redirects 301s the URL), and the
      // canonical archive lists the union of canonical + merged-away ids.
      const tagIdsBySlug = new Map(tags.map((t) => [String(t.slug || '').toLowerCase(), t.id]));
      for (const rawTag of tags) {
        const tagSlug = String(rawTag.slug || '').toLowerCase();
        if (isMergedAwayTagSlug(tagSlug)) {
          console.log(`   ⏭️  Skipping merged tag: ${rawTag.slug} -> /tag/${canonicalTagSlug(tagSlug)}/`);
          continue;
        }
        const tag = { ...rawTag, name: canonicalTagName(tagSlug, rawTag.name) };
        const memberIds = new Set(tagSlugsForCanonical(tagSlug).map((s) => tagIdsBySlug.get(s)).filter(Boolean));
        const tagArticles = allArticleSummaries.filter(a => a.tags.some((id) => memberIds.has(id)));
        if (tagArticles.length < 1) {
          console.log(`   ⏭️  Skipping empty tag: ${tag.name} (0 articles)`);
          continue;
        }

        const pagePath = `/tag/${tag.slug}`;
        currentPages.add(pagePath);

        const contentHash = hashContent({ tag, articleCount: tagArticles.length, articles: tagArticles.map(a => a.slug), templateVersion: PSEO_TEMPLATE_VERSION });
        const cachedPage = cache.pages[pagePath];
        const needsRebuild =
          force ||
          !outputPageExists(distDir, pagePath) ||
          !cachedPage ||
          cachedPage.hash !== contentHash;

        if (needsRebuild) {
          try {
            const html = generateTagPageHTML(tag, tagArticles, bundleFiles);
            const filePath = path.join(distDir, pagePath, 'index.html');
            const dir = path.dirname(filePath);

            if (!fs.existsSync(dir)) {
              fs.mkdirSync(dir, { recursive: true });
            }

            fs.writeFileSync(filePath, html);

            const fileStats = fs.statSync(filePath);
            const fileSizeKB = (fileStats.size / 1024).toFixed(2);
            console.log(`   ${cachedPage ? '↻' : 'âœ“'} ${tag.name}: ${tagArticles.length} articles (${fileSizeKB} KB)`);

            if (cachedPage) {
              stats.updated++;
            } else {
              stats.new++;
            }
          } catch (err) {
            console.error(`   âŒ Error generating ${pagePath}:`, err.message);
            stats.errors++;
          }
        } else {
          stats.unchanged++;
        }

        newCache.pages[pagePath] = {
          hash: contentHash,
          built: needsRebuild ? new Date().toISOString() : cachedPage.built,
          type: 'tag'
        };
      }

      // Delete previously built tag HTML that is now thin or empty so a
      // full dist publish cannot resurrect doorway pages.
      const tagOutputRoot = path.join(distDir, 'tag');
      if (fs.existsSync(tagOutputRoot)) {
        for (const entry of fs.readdirSync(tagOutputRoot, { withFileTypes: true })) {
          if (!entry.isDirectory()) continue;
          const pagePath = `/tag/${entry.name}`;
          if (!currentPages.has(pagePath)) {
            fs.rmSync(path.join(tagOutputRoot, entry.name), { recursive: true, force: true });
            console.log(`   🗑️  Removed stale tag page: ${pagePath}`);
            delete newCache.pages[pagePath];
          }
        }
      }
    } catch (error) {
      console.error('âŒ Error processing tags:', error.message);
      stats.errors++;
    }

    // ============================================================================
    // GLOSSARY PAGES - Pre-rendered from JSON data (pSEO)
    // ============================================================================

    console.log('\nðŸ“– Processing glossary pages from JSON data…');
    try {
      const glossaryDir = path.join(__dirname, '..', 'src', 'data', 'pseo', 'glossary');
      const glossaryFiles = fs.readdirSync(glossaryDir).filter(f => f.endsWith('.json'));
      var allGlossaryTerms = [];

      for (const file of glossaryFiles) {
        const filePath = path.join(glossaryDir, file);
        const fileData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        if (Array.isArray(fileData)) {
          allGlossaryTerms = allGlossaryTerms.concat(fileData);
        }
      }

      console.log(`   Found ${allGlossaryTerms.length} glossary terms from ${glossaryFiles.length} JSON files`);

      for (const term of allGlossaryTerms) {
        const pagePath = '/glossary/' + term.slug;
        currentPages.add(pagePath);

        const contentHash = hashContent({ slug: term.slug, body: JSON.stringify(term), templateVersion: PSEO_TEMPLATE_VERSION, gate: ADSENSE_GATE_VERSION });
        const cachedPage = cache.pages[pagePath];
        const needsRebuild =
          force ||
          !outputPageExists(distDir, pagePath) ||
          !cachedPage ||
          cachedPage.hash !== contentHash;

        if (needsRebuild) {
          try {
            const html = generateGlossaryPageHTML(term, allGlossaryTerms, bundleFiles, allArticleSummaries);
            const outputPath = path.join(distDir, pagePath, 'index.html');
            const dir = path.dirname(outputPath);

            if (!fs.existsSync(dir)) {
              fs.mkdirSync(dir, { recursive: true });
            }

            fs.writeFileSync(outputPath, html);

            const fileStats = fs.statSync(outputPath);
            const fileSizeKB = (fileStats.size / 1024).toFixed(2);
            console.log(`   ${cachedPage ? '↻' : 'âœ“'} ${term.term} (${fileSizeKB} KB)`);

            if (cachedPage) {
              stats.updated++;
            } else {
              stats.new++;
            }
          } catch (err) {
            console.error(`   âŒ Error generating ${pagePath}:`, err.message);
            stats.errors++;
          }
        } else {
          stats.unchanged++;
        }

        newCache.pages[pagePath] = {
          hash: contentHash,
          built: needsRebuild ? new Date().toISOString() : cachedPage.built,
          type: 'glossary'
        };
      }

      console.log(`   ✅ Glossary pages complete: ${allGlossaryTerms.length} terms processed`);

      // Generate glossary hub page (/glossary)
      const glossaryHubPath = '/glossary';
      currentPages.add(glossaryHubPath);
      const glossaryHubHash = hashContent({ type: 'glossary-hub', count: allGlossaryTerms.length, terms: allGlossaryTerms.map(t => t.slug).join(','), templateVersion: PSEO_TEMPLATE_VERSION, gate: ADSENSE_GATE_VERSION });
      const cachedGlossaryHub = cache.pages[glossaryHubPath];
      const needsGlossaryHub =
        force ||
        !outputPageExists(distDir, glossaryHubPath) ||
        !cachedGlossaryHub ||
        cachedGlossaryHub.hash !== glossaryHubHash;

      if (needsGlossaryHub) {
        try {
          const hubHtml = generateGlossaryHubPageHTML(allGlossaryTerms, bundleFiles);
          const hubOutputPath = path.join(distDir, 'glossary', 'index.html');
          const hubDir = path.dirname(hubOutputPath);
          if (!fs.existsSync(hubDir)) {
            fs.mkdirSync(hubDir, { recursive: true });
          }
          fs.writeFileSync(hubOutputPath, hubHtml);
          const hubStats = fs.statSync(hubOutputPath);
          console.log(`   âœ“ Glossary hub page (${(hubStats.size / 1024).toFixed(2)} KB)`);
          if (cachedGlossaryHub) { stats.updated++; } else { stats.new++; }
        } catch (err) {
          console.error(`   âŒ Error generating glossary hub page:`, err.message);
          stats.errors++;
        }
      } else {
        stats.unchanged++;
      }
      newCache.pages[glossaryHubPath] = {
        hash: glossaryHubHash,
        built: needsGlossaryHub ? new Date().toISOString() : cachedGlossaryHub.built,
        type: 'glossary-hub'
      };

    } catch (error) {
      console.error('âŒ Error processing glossary pages:', error.message);
      stats.errors++;
    }

    // ============================================================================
    // PLAIN ENGLISH PAGES - analogy-first dictionary (live terms only)
    // ============================================================================
    console.log('\n✿ Processing technical-dictionary pages from JSON data…');
    // Rename cleanup (28 Dec 2026): CI restores a cached dist/ that still
    // holds pre-rename /plain-english/*.html and Vite does not empty dist,
    // so stale pages sat beside the new ones and verifyMetaManifest failed
    // on 504 duplicate descriptions, aborting the deploy. The old slug is
    // 301-only now (_redirects); its pages/assets must not ship.
    fs.rmSync(path.join(distDir, 'plain-english'), { recursive: true, force: true });
    // Old-asset cleanup (28 Dec 2026): proven-unreferenced SVGs must not
    // ship — pre-rename plain-english duplicates (above), cream-cute
    // *-hero.svg (heroes are A-real WebP now), the 4 diagram SVGs superseded
    // by -diagram-v2, and the 11 dropped diagrams (diagram: null terms).
    // Connector snapshot pushes cannot delete repo files, so strip at build;
    // repo copies are inert until an owner git push removes them.
    try {
      const tdDir = path.join(distDir, 'technical-dictionary');
      const stripExact = new Set(['api-diagram.svg', 'pipeline-diagram.svg', 'mcp-diagram.svg', 'scd-type-2-diagram.svg',
        ...['http-methods','bug','dry','kiss','yagni','headless','the-cloud','join-types','null-value','primary-key','foreign-key'].map((s) => `${s}-diagram.svg`)]);
      for (const name of fs.readdirSync(tdDir)) {
        if (name.endsWith('-hero.svg') || stripExact.has(name)) fs.rmSync(path.join(tdDir, name), { force: true });
      }
    } catch { /* dist TD dir absent on partial builds */ }
    try {
      const pe = normaliseTechnicalDictionaryData(JSON.parse(fs.readFileSync(
        path.join(__dirname, '..', 'src', 'data', 'plainEnglish.json'), 'utf-8')));
      console.log(`   Found ${pe.liveTerms.length} live technical-dictionary terms (${pe.terms.length - pe.liveTerms.length} planned, chip-only)`);
      for (const term of pe.liveTerms) {
        const pagePath = '/technical-dictionary/' + term.slug;
        currentPages.add(pagePath);
        const contentHash = hashContent({ slug: term.slug, body: JSON.stringify(term), templateVersion: PSEO_TEMPLATE_VERSION, gate: ADSENSE_GATE_VERSION });
        const cachedPage = cache.pages[pagePath];
        const needsRebuild = force || !outputPageExists(distDir, pagePath) || !cachedPage || cachedPage.hash !== contentHash;
        if (needsRebuild) {
          try {
            const html = generateTechnicalDictionaryTermPageHTML(term, pe, bundleFiles);
            const outputPath = path.join(distDir, pagePath, 'index.html');
            fs.mkdirSync(path.dirname(outputPath), { recursive: true });
            fs.writeFileSync(outputPath, html);
            console.log(`   ${cachedPage ? '↻' : '✓'} ${term.title} (${(fs.statSync(outputPath).size / 1024).toFixed(2)} KB)`);
            if (cachedPage) stats.updated++; else stats.new++;
          } catch (err) {
            console.error(`   ❌ Error generating ${pagePath}:`, err.message);
            stats.errors++;
          }
        } else stats.unchanged++;
        newCache.pages[pagePath] = { hash: contentHash, built: needsRebuild ? new Date().toISOString() : cachedPage.built, type: 'technical-dictionary' };
      }
      const peHubPath = '/technical-dictionary';
      currentPages.add(peHubPath);
      const peHubHash = hashContent({ type: 'technical-dictionary-hub', terms: pe.terms.map((t) => [t.slug, t.live ? '1' : '0', t.title, t.shelf, technicalDictionaryText(t.tldr), t.illustration || '', t.illustrationSrcSet || ''].join(':')).join(','), templateVersion: PSEO_TEMPLATE_VERSION, gate: ADSENSE_GATE_VERSION });
      const cachedPeHub = cache.pages[peHubPath];
      const needsPeHub = force || !outputPageExists(distDir, peHubPath) || !cachedPeHub || cachedPeHub.hash !== peHubHash;
      if (needsPeHub) {
        try {
          const hubHtml = generateTechnicalDictionaryHubPageHTML(pe, bundleFiles);
          const hubOutputPath = path.join(distDir, 'technical-dictionary', 'index.html');
          fs.mkdirSync(path.dirname(hubOutputPath), { recursive: true });
          fs.writeFileSync(hubOutputPath, hubHtml);
          console.log(`   ✓ Technical Dictionary hub page (${(fs.statSync(hubOutputPath).size / 1024).toFixed(2)} KB)`);
          if (cachedPeHub) stats.updated++; else stats.new++;
        } catch (err) {
          console.error('   ❌ Error generating technical-dictionary hub page:', err.message);
          stats.errors++;
        }
      } else stats.unchanged++;
      newCache.pages[peHubPath] = { hash: peHubHash, built: needsPeHub ? new Date().toISOString() : cachedPeHub.built, type: 'technical-dictionary-hub' };
    } catch (error) {
      console.error('❌ Error processing technical-dictionary pages:', error.message);
      stats.errors++;
    }

    // ============================================================================
    // COMPARE PAGES - Pre-rendered from JSON data (pSEO)
    // ============================================================================

    console.log('\nâš–ï¸  Processing comparison pages from JSON data…');
    try {
      const comparisonsDir = path.join(__dirname, '..', 'src', 'data', 'pseo', 'comparisons');
      const comparisonFiles = fs.readdirSync(comparisonsDir).filter(f => f.endsWith('.json'));
      var allComparisons = [];

      for (const file of comparisonFiles) {
        const filePath = path.join(comparisonsDir, file);
        const fileData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        if (Array.isArray(fileData)) {
          allComparisons = allComparisons.concat(fileData);
        }
      }

      console.log(`   Found ${allComparisons.length} comparisons from ${comparisonFiles.length} JSON files`);

      for (const comparison of allComparisons) {
        const pagePath = '/compare/' + comparison.slug;
        currentPages.add(pagePath);

        const contentHash = hashContent({ slug: comparison.slug, body: JSON.stringify(comparison), templateVersion: PSEO_TEMPLATE_VERSION, gate: ADSENSE_GATE_VERSION });
        const cachedPage = cache.pages[pagePath];
        const needsRebuild =
          force ||
          !outputPageExists(distDir, pagePath) ||
          !cachedPage ||
          cachedPage.hash !== contentHash;

        if (needsRebuild) {
          try {
            const html = generateComparePageHTML(comparison, allComparisons, bundleFiles);
            const outputPath = path.join(distDir, pagePath, 'index.html');
            const dir = path.dirname(outputPath);

            if (!fs.existsSync(dir)) {
              fs.mkdirSync(dir, { recursive: true });
            }

            fs.writeFileSync(outputPath, html);

            const fileStats = fs.statSync(outputPath);
            const fileSizeKB = (fileStats.size / 1024).toFixed(2);
            console.log(`   ${cachedPage ? '↻' : 'âœ“'} ${comparison.toolA} vs ${comparison.toolB} (${fileSizeKB} KB)`);

            if (cachedPage) {
              stats.updated++;
            } else {
              stats.new++;
            }
          } catch (err) {
            console.error(`   âŒ Error generating ${pagePath}:`, err.message);
            stats.errors++;
          }
        } else {
          stats.unchanged++;
        }

        newCache.pages[pagePath] = {
          hash: contentHash,
          built: needsRebuild ? new Date().toISOString() : cachedPage.built,
          type: 'compare'
        };
      }

      console.log(`   ✅ Comparison pages complete: ${allComparisons.length} comparisons processed`);

      // Generate compare hub page (/compare)
      const compareHubPath = '/compare';
      currentPages.add(compareHubPath);
      const compareHubHash = hashContent({ type: 'compare-hub', count: allComparisons.length, slugs: allComparisons.map(c => c.slug).join(','), templateVersion: PSEO_TEMPLATE_VERSION, gate: ADSENSE_GATE_VERSION });
      const cachedCompareHub = cache.pages[compareHubPath];
      const needsCompareHub =
        force ||
        !outputPageExists(distDir, compareHubPath) ||
        !cachedCompareHub ||
        cachedCompareHub.hash !== compareHubHash;

      if (needsCompareHub) {
        try {
          const hubHtml = generateCompareHubPageHTML(allComparisons, bundleFiles);
          const hubOutputPath = path.join(distDir, 'compare', 'index.html');
          const hubDir = path.dirname(hubOutputPath);
          if (!fs.existsSync(hubDir)) {
            fs.mkdirSync(hubDir, { recursive: true });
          }
          fs.writeFileSync(hubOutputPath, hubHtml);
          const hubStats = fs.statSync(hubOutputPath);
          console.log(`   âœ“ Compare hub page (${(hubStats.size / 1024).toFixed(2)} KB)`);
          if (cachedCompareHub) { stats.updated++; } else { stats.new++; }
        } catch (err) {
          console.error(`   âŒ Error generating compare hub page:`, err.message);
          stats.errors++;
        }
      } else {
        stats.unchanged++;
      }
      newCache.pages[compareHubPath] = {
        hash: compareHubHash,
        built: needsCompareHub ? new Date().toISOString() : cachedCompareHub.built,
        type: 'compare-hub'
      };

    } catch (error) {
      console.error('âŒ Error processing comparison pages:', error.message);
      stats.errors++;
    }


    // GUIDE PAGES - how-to task matrix + error fixes (pSEO Batch 1, gated noindex)
    for (const guideKind of ['how-to', 'errors', 'reference']) {
      try {
        const guideDir = path.join(__dirname, '..', 'src', 'data', 'pseo', guideKind === 'how-to' ? 'howto' : guideKind);
        let guides = [];
        if (fs.existsSync(guideDir)) {
          for (const file of fs.readdirSync(guideDir).filter(f => f.endsWith('.json'))) {
            const data = JSON.parse(fs.readFileSync(path.join(guideDir, file), 'utf-8'));
            if (Array.isArray(data)) guides = guides.concat(data);
          }
        }
        console.log(`   Found ${guides.length} ${guideKind} guides`);
        for (const guide of guides) {
          const pagePath = '/' + guideKind + '/' + guide.slug;
          currentPages.add(pagePath);
          const contentHash = hashContent({ slug: guide.slug, body: JSON.stringify(guide), templateVersion: PSEO_TEMPLATE_VERSION, gate: ADSENSE_GATE_VERSION });
          const cachedPage = cache.pages[pagePath];
          const needsRebuild = force || !outputPageExists(distDir, pagePath) || !cachedPage || cachedPage.hash !== contentHash;
          if (needsRebuild) {
            const html = generateGuidePageHTML(guide, guideKind, bundleFiles);
            const outputPath = path.join(distDir, pagePath, 'index.html');
            fs.mkdirSync(path.dirname(outputPath), { recursive: true });
            fs.writeFileSync(outputPath, html);
            if (cachedPage) stats.updated++; else stats.new++;
          } else stats.unchanged++;
          newCache.pages[pagePath] = { hash: contentHash, built: needsRebuild ? new Date().toISOString() : cachedPage.built, type: guideKind };
        }
        const hubPath = '/' + guideKind;
        currentPages.add(hubPath);
        const hubHash = hashContent({ type: guideKind + '-hub', slugs: guides.map(g => g.slug).join(','), templateVersion: PSEO_TEMPLATE_VERSION, gate: ADSENSE_GATE_VERSION });
        const cachedHub = cache.pages[hubPath];
        const needsHub = force || !outputPageExists(distDir, hubPath) || !cachedHub || cachedHub.hash !== hubHash;
        if (needsHub) {
          const hubOutput = path.join(distDir, guideKind, 'index.html');
          fs.mkdirSync(path.dirname(hubOutput), { recursive: true });
          fs.writeFileSync(hubOutput, generateGuideHubHTML(guides, guideKind, bundleFiles));
          if (cachedHub) stats.updated++; else stats.new++;
        } else stats.unchanged++;
        newCache.pages[hubPath] = { hash: hubHash, built: needsHub ? new Date().toISOString() : cachedHub.built, type: guideKind + '-hub' };
      } catch (error) {
        console.error(`   Error processing ${guideKind} guides:`, error.message);
        stats.errors++;
      }
    }

    // ============================================================================
    // CHEATSHEET PAGES - Pre-rendered from cheatsheetData.js (pSEO)
    // ============================================================================

    console.log('\nðŸ“‹ Processing cheatsheet pages from cheatsheetData.js…');
    try {
      // cheatsheetData.js uses ES module exports, so we read & extract via regex
      const cheatsheetDataPath = path.join(__dirname, '..', 'src', 'data', 'cheatsheetData.js');
      const cheatsheetRaw = fs.readFileSync(cheatsheetDataPath, 'utf-8');

      // Extract CHEATSHEET_CATEGORIES array
      var cheatsheetCategories = [];
      var catMatch = cheatsheetRaw.match(/export\s+const\s+CHEATSHEET_CATEGORIES\s*=\s*(\[[\s\S]*?\]);/);
      if (catMatch) {
        try { cheatsheetCategories = eval(catMatch[1]); } catch(e) { console.warn('   ⚠️ Could not parse CHEATSHEET_CATEGORIES'); }
      }

      // Extract cheatsheets array
      var allCheatsheets = [];
      var csMatch = cheatsheetRaw.match(/export\s+const\s+cheatsheets\s*=\s*(\[[\s\S]*?\]);\s*(?=\nexport|\s*$)/m);
      if (csMatch) {
        try { allCheatsheets = eval(csMatch[1]); } catch(e) {
          // Fallback: try Function constructor to avoid strict mode issues
          try {
            var fn = new Function('return ' + csMatch[1]);
            allCheatsheets = fn();
          } catch(e2) {
            console.error('   âŒ Could not parse cheatsheets array:', e2.message);
          }
        }
      }

      console.log(`   Found ${allCheatsheets.length} cheatsheets across ${cheatsheetCategories.length} categories`);

      // Generate individual cheatsheet pages
      for (const sheet of allCheatsheets) {
        const pagePath = '/cheatsheets/' + sheet.slug;
        currentPages.add(pagePath);

        const contentHash = hashContent({ slug: sheet.slug, body: JSON.stringify(sheet), templateVersion: PSEO_TEMPLATE_VERSION, gate: ADSENSE_GATE_VERSION });
        const cachedPage = cache.pages[pagePath];
        const needsRebuild =
          force ||
          !outputPageExists(distDir, pagePath) ||
          !cachedPage ||
          cachedPage.hash !== contentHash;

        if (needsRebuild) {
          try {
            const html = generateCheatsheetPageHTML(sheet, allCheatsheets, bundleFiles);
            const outputPath = path.join(distDir, pagePath, 'index.html');
            const dir = path.dirname(outputPath);

            if (!fs.existsSync(dir)) {
              fs.mkdirSync(dir, { recursive: true });
            }

            fs.writeFileSync(outputPath, html);

            const fileStats = fs.statSync(outputPath);
            const fileSizeKB = (fileStats.size / 1024).toFixed(2);
            console.log(`   ${cachedPage ? '↻' : 'âœ“'} ${sheet.title} (${fileSizeKB} KB)`);

            if (cachedPage) { stats.updated++; } else { stats.new++; }
          } catch (err) {
            console.error(`   âŒ Error generating ${pagePath}:`, err.message);
            stats.errors++;
          }
        } else {
          stats.unchanged++;
        }

        newCache.pages[pagePath] = {
          hash: contentHash,
          built: needsRebuild ? new Date().toISOString() : cachedPage.built,
          type: 'cheatsheet'
        };
      }

      console.log(`   ✅ Cheatsheet pages complete: ${allCheatsheets.length} sheets processed`);

      // Generate cheatsheet hub page (/cheatsheets)
      const csHubPath = '/cheatsheets';
      currentPages.add(csHubPath);
      const csHubHash = hashContent({ type: 'cheatsheet-hub', count: allCheatsheets.length, slugs: allCheatsheets.map(c => c.slug).join(','), templateVersion: PSEO_TEMPLATE_VERSION, gate: ADSENSE_GATE_VERSION });
      const cachedCsHub = cache.pages[csHubPath];
      const needsCsHub =
        force ||
        !outputPageExists(distDir, csHubPath) ||
        !cachedCsHub ||
        cachedCsHub.hash !== csHubHash;

      if (needsCsHub) {
        try {
          const hubHtml = generateCheatsheetHubPageHTML(allCheatsheets, cheatsheetCategories, bundleFiles);
          const hubOutputPath = path.join(distDir, 'cheatsheets', 'index.html');
          const hubDir = path.dirname(hubOutputPath);
          if (!fs.existsSync(hubDir)) {
            fs.mkdirSync(hubDir, { recursive: true });
          }
          fs.writeFileSync(hubOutputPath, hubHtml);
          const hubStats = fs.statSync(hubOutputPath);
          console.log(`   âœ“ Cheatsheet hub page (${(hubStats.size / 1024).toFixed(2)} KB)`);
          if (cachedCsHub) { stats.updated++; } else { stats.new++; }
        } catch (err) {
          console.error(`   âŒ Error generating cheatsheet hub page:`, err.message);
          stats.errors++;
        }
      } else {
        stats.unchanged++;
      }
      newCache.pages[csHubPath] = {
        hash: csHubHash,
        built: needsCsHub ? new Date().toISOString() : cachedCsHub.built,
        type: 'cheatsheet-hub'
      };

    } catch (error) {
      console.error('âŒ Error processing cheatsheet pages:', error.message);
      stats.errors++;
    }
  }


    // CONCEPTS hub + primers (indexable since gate lift 23 Dec 2026)
    try {
      const conceptsData = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'concepts.json'), 'utf-8'));
      const conceptWiring = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'conceptWiring.json'), 'utf-8'));
      // Batch C depth content (slug -> {hook, html}); canonical rule:
      // glossary = definition, concept = production decision, article = deep dive.
      let conceptDepth = {};
      try { conceptDepth = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'conceptDepth.json'), 'utf-8')); } catch { conceptDepth = {}; }
      const WIRING_LABEL = { article: 'Read the article', 'how-to': 'Read the how-to', compare: 'Compare options', cheatsheets: 'Open the cheat sheet', reference: 'Read the reference', tool: 'Open the tool', errors: 'Fix the error', glossary: 'Glossary entry' };
      const conceptWiringHTML = (node) => {
        const entry = conceptWiring.wiring[node.slug] || {};
        const extra = [entry.article, entry.reference, entry.practical].filter(Boolean);
        const idx = conceptsData.nodes.indexOf(node);
        const prev = conceptsData.nodes[idx - 1];
        const next = conceptsData.nodes[idx + 1];
        const siblings = conceptsData.nodes.filter((n) => n.group === node.group && n.slug !== node.slug).slice(0, 2);
        let out = '<div data-story="ladder">' + ladderHTML(topUpRungs(extra.map((l) => ({
          kind: l.kind, title: l.title, href: l.url, why: WIRING_LABEL[l.kind] || 'Keep exploring.',
        })), 3)) + '</div>';
        if (siblings.length) {
          out += '<div data-story="related"><h2>More in ' + escapeHtml(node.group) + '</h2><ul class="hybrid-related-list">' + siblings.map((s) =>
            '<li><a href="https://dataengineerhub.blog/concepts/' + s.slug + '/">' + escapeHtml(s.name) + '</a></li>').join('') + '</ul></div>';
        }
        out += '<nav aria-label="Concept path"><p>' +
          (prev ? '<a href="https://dataengineerhub.blog/concepts/' + prev.slug + '/">← ' + escapeHtml(prev.name) + '</a> ' : '') +
          (next ? '<a href="https://dataengineerhub.blog/concepts/' + next.slug + '/">' + escapeHtml(next.name) + ' →</a>' : '') +
          '</p></nav>';
        return out;
      };
      // JSON-LD + full meta parity with the other SSG hubs (audit 23 Dec
      // 2026: all 102 Concepts pages shipped with no structured data, a
      // reduced robots directive and no og:type/twitter tags).
      const conceptOrg = { '@type': 'Organization', '@id': 'https://dataengineerhub.blog/#organization', name: 'DataEngineer Hub', url: 'https://dataengineerhub.blog', logo: { '@type': 'ImageObject', url: 'https://dataengineerhub.blog/logo.png', width: 250, height: 250 } };
      const conceptBreadcrumb = (name, url) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://dataengineerhub.blog/' },
        { '@type': 'ListItem', position: 2, name: 'Concepts', item: 'https://dataengineerhub.blog/concepts/' },
        ...(name ? [{ '@type': 'ListItem', position: 3, name, item: url }] : []),
      ] });
      const head = (title, desc, canonical, image, jsonLd = [], ogType = 'website') => {
        const ogImage = image ? 'https://dataengineerhub.blog' + image : 'https://dataengineerhub.blog/og-image.jpg';
        const ld = [...jsonLd, { '@context': 'https://schema.org', ...conceptOrg }]
          .map((block) => '<script type="application/ld+json">\n' + escapeJsonForScript(block) + '\n</script>\n').join('');
        desc = truncateMetaDescription(desc);
        return '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="UTF-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n<title>' + escapeHtml(title) + '</title>\n<meta name="description" content="' + escapeHtmlAttrSSG(desc) + '" />\n<link rel="canonical" href="' + canonical + '" />\n<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />\n<meta property="og:type" content="' + ogType + '" />\n<meta property="og:title" content="' + escapeHtmlAttrSSG(title) + '" />\n<meta property="og:description" content="' + escapeHtmlAttrSSG(desc) + '" />\n<meta property="og:url" content="' + canonical + '" />\n<meta property="og:site_name" content="DataEngineer Hub" />\n<meta property="og:image" content="' + ogImage + '" />\n<meta name="twitter:card" content="summary_large_image" />\n<meta name="twitter:title" content="' + escapeHtmlAttrSSG(title) + '" />\n<meta name="twitter:description" content="' + escapeHtmlAttrSSG(desc) + '" />\n<meta name="twitter:image" content="' + ogImage + '" />\n' + ld + HEAD_ASSETS_HTML + (bundleFiles.cssFile ? '<link rel="stylesheet" crossorigin href="' + bundleFiles.cssFile + '">\n' : '') + '<style>body{background:#FAF8F4;color:#1B1A17;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;line-height:1.65}.seo-content{max-width:1000px;margin:0 auto;padding:40px 20px}.seo-content img{max-width:100%}.seo-content pre{overflow-x:auto;background:#1B1A17;color:#F1EBE2;padding:1rem;border-radius:12px}.seo-content table{display:block;overflow-x:auto;border-collapse:collapse}.seo-content td,.seo-content th{border:1px solid rgba(27,26,23,.15);padding:.5rem}' + getSiteNavCSS() + getHybridSSGCSS('hub') + getHybridSSGCSS('detail') + '</style>\n</head>\n<body>\n<div id="root">\n' + getSiteNavHTML() + '\n';
      };
      const foot = hybridNewsletterHTML() + '\n</div>\n' + (bundleFiles.jsFile ? '<script type="module" crossorigin src="' + bundleFiles.jsFile + '"></script>\n' : '') + '</body>\n</html>\n';
      // Hub
      currentPages.add('/concepts');
      // Batch 1 parity: chapter sections, unique hooks, destination +
      // stage shown before the click, no counts/dates/status.
      const conceptFacets = new Map(loadFacetRecordsSSG('concepts').map((r) => [r.slug, r.facets]));
      let hub = head('Data Engineering Concepts: The Production Atlas', 'Data engineering concepts in production order — storage, modeling, ingestion, orchestration, governance and the semantic layer — each opening its article, primer or glossary entry.', 'https://dataengineerhub.blog/concepts/', null, [
        { '@context': 'https://schema.org', '@type': 'CollectionPage', '@id': 'https://dataengineerhub.blog/concepts/#collection', name: 'Data Engineering Concepts: The Production Atlas', description: 'Data engineering concepts in production order — storage, modeling, ingestion, orchestration, governance and the semantic layer.', url: 'https://dataengineerhub.blog/concepts/', isPartOf: { '@type': 'WebSite', name: 'DataEngineer Hub', url: 'https://dataengineerhub.blog/' }, publisher: { '@id': 'https://dataengineerhub.blog/#organization' },
          mainEntity: { '@type': 'ItemList', numberOfItems: conceptsData.nodes.length, itemListElement: conceptsData.nodes.map((n, i) => ({ '@type': 'ListItem', position: i + 1, name: n.name, url: 'https://dataengineerhub.blog/concepts/' + n.slug + '/' })) } },
        conceptBreadcrumb(null, null),
      ]);
      hub += '<div class="seo-content"><p class="hybrid-kicker">Concepts · The production atlas</p><h1 data-story="hero">Concepts, in production order.</h1><p>Every concept opens its deepest page — the mechanism, the diagram, the failure mode and the decision it forces, in the order they bite on a real Snowflake, dbt and Airflow estate.</p>';
      hub += '<nav aria-label="Chapters" style="display:flex;flex-wrap:wrap;gap:4px;margin:1rem 0;">' +
        conceptsData.groups.map((g) => '<a href="#' + conceptGroupAnchor(g) + '" style="display:inline-block;padding:6px 14px;background:rgba(180,68,31,0.12);color:#9C3A1A;text-decoration:none;border-radius:20px;font-size:0.9rem;border:1px solid rgba(180,68,31,0.25);margin:4px;">' + escapeHtml((CONCEPT_GROUP_META[g] || {}).short || g) + '</a>').join('') + '</nav>';
      for (const g of conceptsData.groups) {
        const meta = CONCEPT_GROUP_META[g] || {};
        hub += '<section id="' + conceptGroupAnchor(g) + '" data-story="index"><h2>' + escapeHtml(g) + '</h2>' +
          (meta.promise ? '<p>' + escapeHtml(meta.promise) + '</p>' : '') + '<div class="hybrid-index">';
        for (const n of conceptsData.nodes.filter((x) => x.group === g)) {
          const f = conceptFacets.get(n.slug) || {};
          const { primary, secondary } = resolveConceptNode(n, conceptsData.primers);
          hub += '<div class="hybrid-row"><h3><a href="https://dataengineerhub.blog' + primary.url + '">' + escapeHtml(n.name) + '</a></h3>' +
            '<p>' + escapeHtml(CONCEPT_HOOKS[n.slug] || n.note) + '</p>' +
            '<span class="hybrid-row-kicker">' + escapeHtml(primary.label) +
            (f.stage ? ' · ' + escapeHtml(facetLabelSSG(f.stage)) : '') + '</span>' +
            secondary.map((sec) => ' <a href="https://dataengineerhub.blog' + sec.url + '">' + escapeHtml(sec.title || sec.label) + '</a>').join('') +
            // Every node has a standalone /concepts/:slug/ page; link it from
            // the hub even when the row title opens the deepest article, so
            // none of the 101 concept pages is orphaned from its hub.
            (primary.url === '/concepts/' + n.slug + '/' ? '' : ' <a href="https://dataengineerhub.blog/concepts/' + n.slug + '/">Concept: ' + escapeHtml(n.name) + '</a>') +
            '</div>';
        }
        hub += '</div></section>';
      }
      hub += '</div>' + foot;
      fs.mkdirSync(path.join(distDir, 'concepts'), { recursive: true });
      fs.writeFileSync(path.join(distDir, 'concepts', 'index.html'), hub);
      stats.new++;
      // Primers
      for (const [slug, primer] of Object.entries(conceptsData.primers)) {
        const node = conceptsData.nodes.find((n) => n.slug === slug);
        currentPages.add('/concepts/' + slug);
        let page = head(primer.title, node ? node.note : primer.title, 'https://dataengineerhub.blog/concepts/' + slug + '/', primer.hero, [
          { '@context': 'https://schema.org', '@type': 'TechArticle', '@id': 'https://dataengineerhub.blog/concepts/' + slug + '/#article', headline: primer.title, description: node ? node.note : primer.title, url: 'https://dataengineerhub.blog/concepts/' + slug + '/', image: primer.hero ? 'https://dataengineerhub.blog' + primer.hero : undefined, author: { '@type': 'Person', '@id': 'https://dataengineerhub.blog/#author', name: 'Sainath Reddy', url: 'https://dataengineerhub.blog/about/' }, publisher: { '@id': 'https://dataengineerhub.blog/#organization' }, isPartOf: { '@id': 'https://dataengineerhub.blog/concepts/#collection' }, articleSection: node ? node.group : 'Concepts' },
          conceptBreadcrumb(node ? node.name : primer.title, 'https://dataengineerhub.blog/concepts/' + slug + '/'),
        ], 'article');
        page += hybridShellOpenHTML('concepts') + hybridBreadcrumbHTML('Concepts', '/concepts/', node ? node.group : '') +
          '<p class="hybrid-kicker">' + escapeHtml(node ? node.group : '') + '</p><h1>' + escapeHtml(primer.title) + '</h1>' +
          '<p class="hybrid-byline">By <a href="https://dataengineerhub.blog/about/">Sainath Reddy</a></p>' +
          '<div data-story="table">' + canonicalTableHTML('concept', {}) + '</div>' + '<p data-story="lead"><img src="' + primer.hero + '" alt="' + escapeHtmlAttrSSG((node ? node.name : slug) + ' concept diagram') + '" /></p>' + tagStoryHeadings(reorderConceptHtml(primer.html).html) +
          curatedLinksHTML('/concepts/' + slug + '/') + (node ? conceptWiringHTML(node) : '');
        page = finalizeHybridDetailHTML(page + hybridShellCloseHTML()) + foot.replace(hybridNewsletterHTML(), '');
        const out = path.join(distDir, 'concepts', slug, 'index.html');
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.writeFileSync(out, page);
        stats.new++;
      }
      // All 101 atlas nodes get a standalone page (gate lift: everything
      // indexed). Primer nodes keep their long-form page above; the other
      // 89 nodes render name, group, production note and deepest links.
      for (const node of conceptsData.nodes) {
        if (conceptsData.primers[node.slug]) continue;
        currentPages.add('/concepts/' + node.slug);
        const { primary, secondary } = resolveConceptNode(node, conceptsData.primers);
        const depth = conceptDepth[node.slug];
        const depthTitle = conceptTitle(node.name);
        let page = depth
          ? head(depthTitle, depth.hook, 'https://dataengineerhub.blog/concepts/' + node.slug + '/', null, [
              { '@context': 'https://schema.org', '@type': 'TechArticle', '@id': 'https://dataengineerhub.blog/concepts/' + node.slug + '/#article', headline: node.name + ' in Production: Failure Modes & Decision Rules', description: truncateMetaDescription(depth.hook), url: 'https://dataengineerhub.blog/concepts/' + node.slug + '/', author: { '@type': 'Person', '@id': 'https://dataengineerhub.blog/#author', name: 'Sainath Reddy', url: 'https://dataengineerhub.blog/about/' }, publisher: { '@id': 'https://dataengineerhub.blog/#organization' }, isPartOf: { '@id': 'https://dataengineerhub.blog/concepts/#collection' }, articleSection: node.group },
              conceptBreadcrumb(node.name, 'https://dataengineerhub.blog/concepts/' + node.slug + '/'),
            ], 'article')
          : head(node.name + ' — Data Engineering Concept', node.note, 'https://dataengineerhub.blog/concepts/' + node.slug + '/', null, [
              { '@context': 'https://schema.org', '@type': 'DefinedTerm', '@id': 'https://dataengineerhub.blog/concepts/' + node.slug + '/#term', name: node.name, description: node.note, url: 'https://dataengineerhub.blog/concepts/' + node.slug + '/', inDefinedTermSet: { '@type': 'DefinedTermSet', '@id': 'https://dataengineerhub.blog/concepts/#collection', name: 'Data Engineering Concepts: The Production Atlas', url: 'https://dataengineerhub.blog/concepts/' } },
              conceptBreadcrumb(node.name, 'https://dataengineerhub.blog/concepts/' + node.slug + '/'),
            ]);
        page += hybridShellOpenHTML('concepts') + hybridBreadcrumbHTML('Concepts', '/concepts/', node.group) +
          '<p class="hybrid-kicker">' + escapeHtml(node.group) + '</p><h1>' + escapeHtml(depth ? node.name + ' in production' : node.name) + '</h1>' +
          '<p class="hybrid-byline">By <a href="https://dataengineerhub.blog/about/">Sainath Reddy</a></p>' +
          (depth
            ? '<p class="u2-standfirst" data-story="lead">' + escapeHtml(depth.hook) + '</p>' + reorderConceptHtml(depth.html).tldrHtml +
              '<div data-story="table">' + canonicalTableHTML('concept', {}) + '</div>' +
              modelStripHTML(reorderConceptHtml(depth.html).headings) + tagStoryHeadings(reorderConceptHtml(depth.html).bodyHtml)
            : '<p data-story="lead">' + escapeHtml(CONCEPT_HOOKS[node.slug] || node.note) + '</p>' + '<p>' + escapeHtml(node.note) + '</p>' + '<div data-story="table">' + canonicalTableHTML('concept', {}) + '</div>') +
          '<div data-story="ladder">' + ladderHTML(topUpRungs([{ kind: primary.kind, title: primary.label + ': ' + node.name, href: primary.url, why: 'The deepest page for this concept.' }]
            .concat(secondary.map((sec) => ({ kind: sec.kind, title: sec.title || sec.label, href: sec.url }))), 3)) + '</div>' +
          '<p>Part of the <a href="https://dataengineerhub.blog/concepts/">Production Atlas</a> — every data engineering concept in the order it bites on a real estate.</p>' +
          curatedLinksHTML('/concepts/' + node.slug + '/') + conceptWiringHTML(node);
        page = finalizeHybridDetailHTML(page + hybridShellCloseHTML()) + foot.replace(hybridNewsletterHTML(), '');
        const out = path.join(distDir, 'concepts', node.slug, 'index.html');
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.writeFileSync(out, page);
        stats.new++;
      }
      console.log('   ✅ Concepts hub + ' + conceptsData.nodes.length + ' concept pages generated (indexable)');
    } catch (error) {
      console.error('Error processing concepts pages:', error.message);
      stats.errors++;
    }

  // ============================================================================
  // CLEANUP & SUMMARY
  // ============================================================================

  stampHeldOutRobots(distDir);

  const pruneReports = pruneSitemaps({ rootDir: path.join(__dirname, '..') });
  for (const report of pruneReports) {
    const label = path.relative(path.join(__dirname, '..'), report.sitemapPath);
    if (report.skipped) continue;
    if (report.removed.length === 0) {
      console.log(`🗺️  ${label}: no noindex URLs to drop`);
      continue;
    }
    console.log(`🗺️  Pruned ${report.removed.length} noindex URL(s) from ${label}`);
    for (const pathname of report.removed) {
      console.log(`   ⏭️  ${pathname}`);
    }
  }

  newCache.stats = stats;
  saveCache(newCache);

  // 🔥 POST-BUILD VERIFICATION: Ensure article pages were actually generated
  let articleCount = 0;
  let missingArticles = [];
  
  if (fs.existsSync(articlesDir)) {
    const entries = fs.readdirSync(articlesDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory() && entry.name !== 'index.html') {
        const articleHtmlPath = path.join(articlesDir, entry.name, 'index.html');
        if (fs.existsSync(articleHtmlPath)) {
          articleCount++;
        } else {
          missingArticles.push(entry.name);
        }
      }
    }
  }
  
  console.log('\n' + '='.repeat(60));
  console.log('🔍 POST-BUILD VERIFICATION');
  console.log('='.repeat(60));
  console.log(`📁 Article directories found: ${articleCount}`);
  if (missingArticles.length > 0) {
    console.log(`❌ Missing index.html for: ${missingArticles.slice(0, 10).join(', ')}${missingArticles.length > 10 ? ' ...' : ''}`);
  }
  
  // Check against WordPress posts if we have that data
  const cachedPosts = loadWPCache(WP_POSTS_CACHE_FILE, 'posts');
  const expectedArticleCount = cachedPosts?.posts?.length || 0;
  if (expectedArticleCount > 0) {
    console.log(`📊 Expected articles (from WP): ${expectedArticleCount}`);
    const coverage = ((articleCount / expectedArticleCount) * 100).toFixed(1);
    console.log(`📈 Generation coverage: ${coverage}%`);
    
    if (articleCount < MIN_ARTICLES_FOR_SUCCESS) {
      console.error(`\n❌ BUILD FAILED: Only ${articleCount} articles generated (minimum: ${MIN_ARTICLES_FOR_SUCCESS})`);
      console.error('   This usually means WordPress API failed AND no cache was available.');
      console.error('   Check .wp-posts-cache.json exists or WordPress API is reachable.');
      process.exit(1);
    }
    
    if (coverage < 50) {
      console.warn(`\n⚠️  WARNING: Low article generation coverage (${coverage}%)`);
      console.warn('   Many articles may be missing from dist/articles/');
    }
  } else if (articleCount < MIN_ARTICLES_FOR_SUCCESS) {
    console.error(`\n❌ BUILD FAILED: Only ${articleCount} articles generated (minimum: ${MIN_ARTICLES_FOR_SUCCESS})`);
    console.error('   No WordPress cache available to verify expected count.');
    process.exit(1);
  }
  
  if (missingArticles.length > 0) {
    console.warn(`\n⚠️  ${missingArticles.length} article directories missing index.html`);
  }

  const totalTime = ((Date.now() - startTime) / 1000).toFixed(2);

  console.log('\n' + '='.repeat(60));
  console.log('✅ FULL CONTENT build complete!');
  console.log('='.repeat(60));
  console.log(`ðŸ“Š Summary:`);
  console.log(`   âœ¨ New pages:       ${stats.new}`);
  console.log(`   ↻  Updated pages:   ${stats.updated}`);
  console.log(`   âœ“  Unchanged pages: ${stats.unchanged}`);
  if (stats.errors > 0) {
    console.log(`   âŒ Errors:          ${stats.errors}`);
  }
  console.log(`   â±ï¸  Build time:      ${totalTime}s`);
  console.log('='.repeat(60));
  console.log('\n✅ All articles now contain FULL content for crawlers!');
  console.log('✅ AdSense/Googlebot will see complete articles with images');
  console.log('ðŸ–¼ï¸  All image URLs converted to absolute paths');
  console.log('');

  if (stats.errors > 0) {
    console.log('\n⚠️  Build completed with errors. Please review the logs above.');
    process.exit(1);
  }
}

// ============================================================================
// CLI EXECUTION
// ============================================================================

const args = process.argv.slice(2);
const slugArg = args.find((arg) => arg.startsWith('--slug='));
const recentArg = args.find((arg) => arg.startsWith('--recent='));
const options = {
  force: args.includes('--force'),
  postsOnly: args.includes('--posts-only'),
  onlySlug: slugArg ? slugArg.slice('--slug='.length) : '',
  recent: recentArg ? Math.max(0, parseInt(recentArg.slice('--recent='.length), 10) || 0) : 0,
};

if (args.includes('--help')) {
  console.log(`
ðŸ“š FULL CONTENT Static Page Generator for AdSense

Usage:
  node scripts/generateStaticPagesIncremental.js [options]

Options:
  --force        Force rebuild all pages (ignore cache)
  --posts-only   Deprecated; accepted as a safe full build
  --slug=NAME    Rebuild one article plus listing/homepage (WordPress publish)
  --recent=N     Rebuild N most recently modified posts + any missing from dist (failsafe)
  --help         Show this help message

Examples:
  npm run build:incremental                  # Normal incremental build
  npm run build:incremental -- --force       # Force full rebuild
  npm run build:incremental -- --posts-only  # Compatibility alias for full build

🔥 KEY FEATURES:
  ✅ FULL article content (not 500 char limit!)
  ✅ Complete HTML for SEO/AdSense crawlers
  ✅ Absolute image URLs from WordPress
  ✅ Relative asset paths for proper loading
  ✅ Works when accessing /index.html directly
  ✅ Automatic bundle detection
  ✅ Enhanced error logging
  ✅ Safety checks for missing directories
  ✅ Build timestamp + hash to force FTP uploads

ðŸŽ¯ AdSense Optimization:
  - Every article includes COMPLETE content
  - Crawlers see full HTML (20-50 KB per article)
  - All images properly linked with absolute URLs
  - No "thin content" issues
  - Proper structured data and meta tags
  - Static content visible before JavaScript loads

ðŸ–¼ï¸ Image Processing:
  - Converts relative WordPress image URLs to absolute
  - Handles /wp-content/uploads/... paths
  - Fixes srcset for responsive images
  - Images load properly from WordPress CDN

ðŸ”§ Path Handling:
  - Uses relative paths (../) for CSS/JS bundles
  - Works when accessing /articles/slug/index.html directly
  - No blue screen errors on direct HTML access
  - Proper base URL resolution

Safety Features:
  - Automatically detects missing articles directory
  - Forces rebuild if articles are missing
  - Verifies file creation after each write
  - Reports errors without silent failures
  - Auto-detects production bundle paths
  `);
  process.exit(0);
}

buildIncremental(options)
  .catch(error => {
    console.error('\n❌ Build failed:', error);
    console.error(error.stack);
    process.exit(1);
  });
