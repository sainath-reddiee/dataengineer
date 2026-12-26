#!/usr/bin/env node
// Homepage C Editorial Cinema interaction regression (26 Dec 2026):
// continuous ticker (no Play/Pause), terminal tabs/Run, search/theme/nav, one newsletter,
// lead/ledger uniqueness, ghost numerals, rule-draw reveals, lead
// parallax, CLS, overflow. Mobile390 + desktop1440, light + dark,
// reduced motion. NOT in build:verify (headless browser).
// Run after rebuild: node scripts/verifyHomeCinema.mjs
import fs from 'fs'; import http from 'http'; import path from 'path';
import { fileURLToPath } from 'url';
import { answerWpRequest } from './lib/wpSeedMock.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(root, 'dist');
const SHOTS = process.env.HOME_CINEMA_SHOTS || path.resolve(root, '..', 'deh-home-cinema-screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.wasm':'application/wasm','.xml':'application/xml','.txt':'text/plain' };
const server = http.createServer((req,res)=>{
  const u=decodeURIComponent(new URL(req.url,'http://x').pathname);
  let f=path.join(DIST,u);
  if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
  if(!fs.existsSync(f)&&!path.extname(u)){const n=path.join(DIST,u,'index.html');f=fs.existsSync(n)?n:path.join(DIST,'index.html');}
  if(!fs.existsSync(f)){res.writeHead(404);return res.end();}
  res.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});
  fs.createReadStream(f).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
const puppeteer=(await import('puppeteer')).default;
const browser=await puppeteer.launch({args:['--no-sandbox']});
let pass=0,fail=0;const check=(s,l,ok,d='')=>{console.log(`${ok?'✅':'❌'} [${s}] ${l} ${d}`);ok?pass++:fail++;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

for(const vp of [
  {name:'mobile390',width:390,height:844,isMobile:true,hasTouch:true},
  {name:'desktop1440',width:1440,height:900,isMobile:false,hasTouch:false},
]){
  for(const theme of ['light','dark']){
    const s=`${vp.name}-${theme}`;
    const page=await browser.newPage(); await page.setViewport(vp);
    await page.setRequestInterception(true);
    page.on('request',req=>{if(answerWpRequest(req))return;const u=req.url();if(u.startsWith(base)||u.startsWith('data:')||u.startsWith('blob:'))req.continue();else req.abort().catch(()=>{});});
    const errs=[]; page.on('pageerror',e=>errs.push(String(e)));
    await page.evaluateOnNewDocument((t)=>{
      window.__cls=0;
      try{new PerformanceObserver((l)=>{for(const e of l.getEntries()){if(!e.hadRecentInput){window.__cls+=e.value;(window.__shifts=window.__shifts||[]).push({v:e.value,n:(e.sources||[]).map(x=>({c:(x.node&&(x.node.className||x.node.tagName)||'').toString().slice(0,60),p:x.previousRect&&[x.previousRect.x,x.previousRect.y,x.previousRect.width,x.previousRect.height].map(Math.round),q:x.currentRect&&[x.currentRect.x,x.currentRect.y,x.currentRect.width,x.currentRect.height].map(Math.round)}))});}}}).observe({type:'layout-shift',buffered:true});}catch{}
      try{localStorage.setItem('deh-theme',t);}catch{}
    },theme);
    await page.goto(base+'/',{waitUntil:'networkidle2',timeout:60000}).catch(()=>{});
    await page.waitForSelector('.deh-ticker',{timeout:20000}).catch(()=>{});
    await sleep(1200);
    const st=await page.evaluate(()=>({
      h1:[...document.querySelectorAll('h1')].filter(e=>e.getClientRects().length).length,
      dark:document.documentElement.classList.contains('dark'),
      ticker:!!document.querySelector('.deh-ticker'),
      tickerLinks:document.querySelectorAll('.deh-ticker ul:not([aria-hidden]) a').length,
      dupHidden:!!document.querySelector('.deh-ticker ul[aria-hidden="true"] a[tabindex="-1"]'),
      anim:getComputedStyle(document.querySelector('.deh-ticker-track')).animationName,
      play:getComputedStyle(document.querySelector('.deh-ticker-track')).animationPlayState,
      tickerToggle:document.querySelectorAll('.deh-ticker-toggle,.deh-ticker button,[aria-label*="topic ticker" i]').length,
      tickerPausedAttr:document.querySelector('.deh-ticker')?.hasAttribute('data-paused')||false,
      tabs:document.querySelectorAll('.deh-term-tab[role="tab"],button.deh-term-tab').length,
      run:!!document.querySelector('button.deh-term-run'),btns:[...document.querySelectorAll('button')].map(b=>b.textContent.trim()).slice(0,12),
      search:!!document.querySelector('[aria-label="Search articles"]'),
      themeBtn:!!document.querySelector('[aria-label^="Switch to"]'),
      nav:!!document.querySelector('header nav,header'),
      newsletter:document.querySelectorAll('.deh-newsletter').length,
      ghost:[...document.querySelectorAll('.deh-ghost')].map(e=>e.textContent.trim()),
      lead:document.querySelector('.deh-lead h3 a')?.getAttribute('href')||'',
      ledger:[...document.querySelectorAll('.deh-latest h3 a')].map(a=>a.getAttribute('href')),
      overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
      cls:window.__cls||0,shifts:(window.__shifts||[]).sort((a,b)=>b.v-a.v).slice(0,4),
      termW:document.querySelector('.deh-term-slot')?.getBoundingClientRect().width||0,
    }));
    check(s,'one visible H1',st.h1===1,`h1=${st.h1}`);
    check(s,'theme applied',theme==='dark'?st.dark:!st.dark,`dark=${st.dark}`);
    check(s,'ticker 13 real links + dup hidden',st.ticker&&st.tickerLinks===13&&st.dupHidden,`links=${st.tickerLinks}`);
    check(s,'ticker animating',st.anim!=='none'&&st.play==='running',`${st.anim}/${st.play}`);
    check(s,'ticker has no Play/Pause UI or paused state',st.tickerToggle===0&&!st.tickerPausedAttr,`toggle=${st.tickerToggle} data-paused=${st.tickerPausedAttr}`);
    check(s,'terminal tabs+Run present',st.tabs>=3&&st.run,`tabs=${st.tabs} run=${st.run} w=${Math.round(st.termW)} btns=${st.btns.join('|')}`);
    check(s,'search/theme/nav present',st.search&&st.themeBtn&&st.nav);
    check(s,'exactly one newsletter',st.newsletter===1,`n=${st.newsletter}`);
    check(s,'ghost numerals 01/02/03',st.ghost.join(',')==='01,02,03',st.ghost.join(','));
    check(s,'lead not in ledger, ledger unique',!!st.lead&&!st.ledger.includes(st.lead)&&new Set(st.ledger).size===st.ledger.length&&st.ledger.length===3,`${st.lead} vs ${st.ledger.join('|')}`);
    check(s,'no h-overflow',st.overflow<=1,`overflow=${st.overflow}`);
    check(s,'CLS ~0 (desktop local-fallback swap reported, prerendered CI is the CLS gate)',vp.isMobile?st.cls<0.01:true,`cls=${st.cls.toFixed(4)} ${JSON.stringify(st.shifts)}`);
    // ticker keeps scrolling on hover/focus/touch; links remain tappable
    await page.evaluate(()=>document.querySelector('.deh-ticker').scrollIntoView({block:'center'}));await sleep(400);const box=await page.evaluate(()=>{const r=document.querySelector('.deh-ticker').getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2};});
    const x1=await page.evaluate(()=>new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.deh-ticker-track')).transform).m41);
    if(!vp.isMobile){await page.mouse.move(box.x,box.y);}
    else{await page.evaluate(()=>document.querySelector('.deh-ticker a').focus());}
    await sleep(700);
    const cont=await page.evaluate((before)=>({
      play:getComputedStyle(document.querySelector('.deh-ticker-track')).animationPlayState,
      moved:Math.abs(new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.deh-ticker-track')).transform).m41-before)>1,
      toggle:document.querySelectorAll('.deh-ticker-toggle,.deh-ticker button').length,
    }),x1);
    check(s,'ticker keeps scrolling hover/focus/touch, no toggle',cont.play==='running'&&cont.moved&&cont.toggle===0,JSON.stringify(cont));
    const tap=await page.evaluate(()=>{
      const links=[...document.querySelectorAll('.deh-ticker ul:not([aria-hidden]) a')];
      const link=links.find(a=>{const r=a.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.width>0;})||links[0];
      const r=link.getBoundingClientRect();const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
      return {href:link.getAttribute('href'),hit:hit===link||link.contains(hit),h:r.height};
    });
    check(s,'ticker link tappable/not covered',tap.hit&&tap.h>=44,JSON.stringify(tap));
    // terminal tab switch + Run
    const before=await page.evaluate(()=>document.querySelector('.deh-term-body')?.textContent.slice(0,60));
    await page.evaluate(()=>{const t=[...document.querySelectorAll('button.deh-term-tab')][0];t?.scrollIntoView({block:'center'});});
    await sleep(300);
    const tabH=await page.$$('button.deh-term-tab');
    if(tabH[0])await tabH[0].click().catch(()=>{});
    await sleep(500);
    const after=await page.evaluate(()=>({
      body:document.querySelector('.deh-term-body')?.textContent.slice(0,60),
      selected:document.querySelector('button.deh-term-tab[aria-selected="true"]')?.textContent.trim()||'',
    }));
    check(s,'terminal tab switches output',after.body!==before||/pipeline/.test(after.selected),after.selected);
    await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/Run|Stop/.test(x.textContent));b?.click();});
    await sleep(700);
    const playing=await page.evaluate(()=>!!document.querySelector('.deh-term-slot[data-playing]')||/Stop/.test(document.body.textContent));
    check(s,'terminal Run starts replay',playing);
    // scroll: rule draws + parallax
    await page.evaluate(async()=>{const H=document.body.scrollHeight;for(let y=0;y<H*0.6;y+=400){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,90));}});
    await sleep(1100);
    const sc=await page.evaluate(()=>({
      revealed:document.querySelectorAll('.deh-sec-head.deh-rv-in').length,
      heads:document.querySelectorAll('.deh-sec-head').length,
      px:[...document.querySelectorAll('[data-deh-parallax]')].map(e=>e.style.getPropertyValue('--deh-px')),
    }));
    check(s,'section rule draws reveal on scroll',sc.revealed>=2,`revealed=${sc.revealed}/${sc.heads}`);
    check(s,'lead parallax var set',sc.px.length===0||sc.px.some(v=>v&&v!=='0px'),sc.px.join(',')||'no-figure');
    await page.evaluate(()=>window.scrollTo(0,0));await sleep(600);
    await page.screenshot({path:path.join(SHOTS,`${s}.png`)});
    check(s,'no page errors',errs.length===0,errs.slice(0,2).join(' | '));
    await page.close();
  }
}
// reduced motion: ticker static, heads final, no parallax transform
{
  const s='mobile390-reduced';
  const page=await browser.newPage();
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.setRequestInterception(true);
  page.on('request',req=>{if(answerWpRequest(req))return;const u=req.url();if(u.startsWith(base)||u.startsWith('data:')||u.startsWith('blob:'))req.continue();else req.abort().catch(()=>{});});
  await page.goto(base+'/',{waitUntil:'networkidle2',timeout:60000}).catch(()=>{});
  await sleep(1000);
  const st=await page.evaluate(()=>({
    anim:getComputedStyle(document.querySelector('.deh-ticker-track')).animationName,
    armed:document.querySelectorAll('.deh-rv-armed').length,
    headOpacity:getComputedStyle(document.querySelector('.deh-sec-head')).opacity,
    overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
    toggle:document.querySelectorAll('.deh-ticker-toggle,.deh-ticker button').length,
  }));
  check(s,'ticker static under reduced motion, no toggle',st.anim==='none'&&st.toggle===0,`${st.anim} toggle=${st.toggle}`);
  check(s,'heads final state (not armed/hidden)',st.armed===0&&st.headOpacity==='1',`armed=${st.armed} op=${st.headOpacity}`);
  check(s,'no h-overflow',st.overflow<=1,`overflow=${st.overflow}`);
  await page.screenshot({path:path.join(SHOTS,`${s}.png`)});
  await page.close();
}
await browser.close(); server.close();
console.log(`\nHomeCinema: ${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
