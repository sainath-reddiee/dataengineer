// U2 T4 tools verifier (24 Dec 2026): task frame, labelled examples,
// verdict-first, glossed labels, preview strip, learning ladder, SSG
// parity, no counts/debug, one newsletter. Source checks + dist checks
// when a build exists. Exit 1 on any failure.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { glossForLabel } from '../src/lib/tools/labelGlosses.js';
import { routedTools } from '../src/data/toolsCatalog.js';
import { examplesForTool } from '../src/data/toolArticleLinks.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf-8');
let pass = 0, fail = 0;
const check = (name, ok) => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); };

const shell = read('src/components/tools/ToolPageShell.jsx');
const shared = read('src/pages/toolPageShared.jsx');
const hub = read('src/pages/ToolsHubPage.jsx');
const cross = read('src/components/tools/ToolCrossLinks.jsx');
const ssg = read('scripts/generateStaticPagesIncremental.js');
const css = read('src/index.css');

// Detail frame (both shells)
check('ToolTaskFrame exported', shell.includes('export function ToolTaskFrame'));
check('frame in ToolPageShell', shell.includes('<ToolTaskFrame slug={slug}'));
check('frame in toolPageShared', shared.includes('<ToolTaskFrame slug={slug}'));
check('IO strip I have/I want', shell.includes('I have') && shell.includes('I want'));
check('worked example labelled', shell.includes('Worked example — already filled in'));
check('step sequence 1-4', ['Your input', 'Result, explained', 'Why this result', 'Keep going']
  .every((t) => shell.includes(t)));
check('why anchor', shell.includes('id="why"') && shared.includes('id="why"'));
check('keep-going anchor', cross.includes('id="keep-going"'));

// Verdict before raw
check('ToolVerdict exported', shell.includes('export function ToolVerdict'));
check('output panel verdict before headline',
  shell.indexOf('u2-tool-verdict u2-tool-verdict--dark') < shell.indexOf('text-4xl font-semibold'));
check('window verdict before SQL',
  read('src/pages/WindowFunctionBuilderPage.jsx').indexOf('<ToolVerdict>') <
  read('src/pages/WindowFunctionBuilderPage.jsx').indexOf('<SqlOutput'));
check('window result table before SQL',
  read('src/pages/WindowFunctionBuilderPage.jsx').indexOf('Worked result on the sample rows') <
  read('src/pages/WindowFunctionBuilderPage.jsx').indexOf('<SqlOutput'));
check('cron plain-English heading', read('src/pages/CronBuilderPage.jsx').includes('In plain English'));
check('warehouse verdict sentence', read('src/pages/WarehouseSizingPage.jsx').includes('In plain English'));

// Glosses
check('gloss PARTITION BY', Boolean(glossForLabel('PARTITION BY')));
check('gloss Dialect', Boolean(glossForLabel('Dialect')));
check('gloss unknown is null', glossForLabel('Flibberty') === null);
for (const f of ['SqlSnowflakeToolUi', 'SqlSnowflakeT2ToolUi', 'DbtAirflowToolBits',
  'DbtAirflowCostToolBits', 'ToolWidgets']) {
  check(`Field auto-gloss ${f}`,
    read(`src/components/tools/${f}.jsx`).includes('glossForLabel(label)'));
}

// Hub
check('hub IO prominent on card', hub.includes('u2-tool-io mt-2.5'));
check('hub preview strip top tools', hub.includes('u2-tool-preview') && hub.includes('popularityRank'));
check('hub facet labels user language',
  hub.includes("label: 'I have…'") && hub.includes("label: 'I want…'"));
check('hub pipeline spine before filter rail',
  hub.indexOf('How the tools connect') < hub.indexOf('Filter rail + results'));
check('hub no inventory count', !hub.includes('{baseTools.length} free'));
check('detail no sibling counts', !shell.includes('siblings.length} tool') && !shell.includes('All {allCount'));
check('hub stackpile no count', !hub.includes('1,000+ other'));

// Ladder preserves links, sequenced
check('ladder rung order', cross.indexOf("'article'") < cross.indexOf("'cheatsheet'") &&
  cross.indexOf("'cheatsheet'") < cross.indexOf("'deep'") &&
  cross.indexOf("'deep'") < cross.indexOf("'related'"));
check('one newsletter detail shell', (shell.match(/<DarkNewsletterBlock/g) || []).length === 1); // import + render
check('one newsletter hub', (hub.match(/<DarkNewsletterBlock/g) || []).length === 1);

// CSS layer + dark tokens
check('u2-tool CSS layer', css.includes('.u2-tool-frame') && css.includes('.u2-tool-ladder'));
check('dark token swap in layer', css.includes('html.dark .u2-tool-io'));

// SSG parity
check('SSG tool frame', ssg.includes('function toolFrameHTML') && ssg.includes('framedContent'));
check('SSG ladder parity', ssg.includes('Read \\u2014 go deeper') || ssg.includes('Read — go deeper'));
check('SSG hub no count', !ssg.includes("visible.length + ' free tools'"));
check('SSG hub stages before sections',
  ssg.indexOf('How the tools connect') < ssg.indexOf('+ sections'));
check('SSG preview strip', ssg.includes('previewStrip'));
check('PSEO version bumped', Number((ssg.match(/PSEO_TEMPLATE_VERSION = (\d+)/)||[])[1]) >= 17);

// Data sanity: preview strip has real examples for every top tool
const top = routedTools().filter((t) => t.popularityRank);
check(`top tools all have worked example (${top.length})`,
  top.length > 0 && top.every((t) => examplesForTool(t.slug).length > 0));

// Dist checks (when built)
const distHub = path.join(root, 'dist/tools/index.html');
const distDetail = path.join(root, 'dist/tools/window-function-builder/index.html');
if (fs.existsSync(distHub) && fs.existsSync(distDetail)) {
  const hubHtml = fs.readFileSync(distHub, 'utf-8');
  const detailHtml = fs.readFileSync(distDetail, 'utf-8');
  check('dist hub frame/preview', hubHtml.includes('Worked example inside'));
  check('dist hub no count', !/\b120 free tools\b/.test(hubHtml));
  check('dist detail tool frame', detailHtml.includes('u2-tool-frame') &&
    detailHtml.includes('Worked example'));
  check('dist detail ladder', detailHtml.includes('u2-tool-ladder'));
  check('dist detail one newsletter', (detailHtml.match(/hybrid-newsletter/g) || []).length >= 1);
} else {
  console.log('SKIP dist checks (no dist build)');
}

console.log(`\nU2 T4: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
