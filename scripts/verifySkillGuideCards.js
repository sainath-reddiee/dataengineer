// Guards the "Run this with your agent" card map (src/data/skillGuideCards.js):
// shape, uniqueness, skill URL pattern, follow-link policy (owner site —
// never nofollow/sponsored), and that every detail template + the SSG
// injector actually mount the card. Offline/data-only: live-200 checks of
// guide + skill URLs were done at mapping time (27 Dec 2026) and belong in
// the launch checklist, not the build. Run: node scripts/verifySkillGuideCards.js
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SKILL_GUIDE_CARDS, skillCardForPath, renderSkillCardHtml } from '../src/data/skillGuideCards.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fail = (msg) => { console.error(`verifySkillGuideCards: ${msg}`); process.exit(1); };

if (!SKILL_GUIDE_CARDS.length) fail('map is empty');
const guides = new Set(); const skills = new Set();
for (const c of SKILL_GUIDE_CARDS) {
  if (!/^\/(articles|how-to|reference|compare|cheatsheets)\/[a-z0-9-]+\/$/.test(c.guidePath)) fail(`bad guidePath ${c.guidePath}`);
  if (!/^[a-z0-9-]+$/.test(c.skill)) fail(`bad skill slug ${c.skill}`);
  if (c.skillUrl !== `https://stackpile.dev/skills/${c.skill}/`) fail(`skillUrl mismatch for ${c.skill}`);
  if (!c.title || !c.blurb || !c.category) fail(`missing copy for ${c.skill}`);
  if (guides.has(c.guidePath)) fail(`duplicate guidePath ${c.guidePath}`);
  if (skills.has(c.skill)) fail(`duplicate skill ${c.skill}`);
  guides.add(c.guidePath); skills.add(c.skill);
  if (skillCardForPath(c.guidePath) !== c) fail(`lookup failed for ${c.guidePath}`);
  if (skillCardForPath(c.guidePath.replace(/\/$/, '')) !== c) fail(`slash-less lookup failed for ${c.guidePath}`);
  const html = renderSkillCardHtml(c);
  if (!html.includes(`href="${c.skillUrl}"`) || !html.includes('rel="noopener"')) fail(`SSG html link wrong for ${c.skill}`);
  if (/nofollow|sponsored/.test(html)) fail(`owner link must stay follow for ${c.skill}`);
  if (!html.includes('data-deh-skill-card')) fail(`SSG marker missing for ${c.skill}`);
}
if (skillCardForPath('/articles/not-a-mapped-guide/') !== null) fail('unmapped guide must return null');
if (skillCardForPath('') !== null || skillCardForPath(null) !== null) fail('empty path must return null');

for (const rel of ['src/pages/ArticlePage.jsx', 'src/pages/PseoGuidePage.jsx', 'src/pages/ComparisonPage.jsx', 'src/pages/CheatSheetPage.jsx']) {
  const src = fs.readFileSync(path.join(root, rel), 'utf8');
  if (!src.includes('SkillGuideCard')) fail(`${rel} does not mount SkillGuideCard`);
  if ((src.match(/DarkNewsletterBlock/g) || []).length < 1) fail(`${rel} lost its newsletter block`);
}
const ssg = fs.readFileSync(path.join(root, 'scripts/generateStaticPagesIncremental.js'), 'utf8');
if (!ssg.includes('skillCardForPath') || !ssg.includes('renderSkillCardHtml') || !ssg.includes('data-deh-skill-card')) {
  fail('SSG injector missing from generateStaticPagesIncremental.js');
}
const card = fs.readFileSync(path.join(root, 'src/components/SkillGuideCard.jsx'), 'utf8');
if (/nofollow|sponsored/.test(card)) fail('React card link must stay follow (owner site)');
if (!card.includes('min-h-[48px]')) fail('React card CTA tap target must be >=44px');

console.log(`verifySkillGuideCards: OK — ${SKILL_GUIDE_CARDS.length} verified guide->skill cards, templates + SSG wired, follow links.`);
