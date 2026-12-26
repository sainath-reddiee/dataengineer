#!/usr/bin/env node
// Targeted residuals after Story removal (26 Dec 2026): terminal
// output wrap, inline-stage zoom Wrap on/off in Read, diagram card
// code, and legacy ?mode=story deeplink landing in Read with no
// Story chrome. Companion clip/Expand checks are deleted with the
// companion. Mobile390 + desktop1440 + mobileShort, screenshots.
// NOT in build:verify (headless browser). Run after a rebuild:
//   npm run build && node scripts/verifyResidualInteraction.mjs
import fs from 'fs'; import http from 'http'; import path from 'path';
import { fileURLToPath } from 'url';
import { answerWpRequest } from './lib/wpSeedMock.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(root, 'dist');
const SHOTS = process.env.RESIDUAL_SHOTS || path.resolve(root, '..', 'deh-residual-fix-screenshots');
const ARTICLE = process.env.RESIDUAL_ARTICLE
  || '/articles/sqlite-import-checkpoint-duplicate-rows-unique-key-transaction/';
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
// Story-negative + Read/Diagram state snapshot (shared contract).
const modeState=(page)=>page.evaluate(()=>{
  const bar=document.querySelector('[data-auto-mode-bar]')
    || document.querySelector('[data-auto-mode="read"]')?.closest('div,nav,section');
  const labels=bar?[...bar.querySelectorAll('button')]
    .filter(b=>b.getClientRects().length).map(b=>b.textContent.trim()):[];
  const host=document.querySelector('[data-living-diagram-host]');
  return {labels,url:location.href,
    mode:new URLSearchParams(location.search).get('mode'),
    diagram:new URLSearchParams(location.search).get('diagram'),
    storyBtn:!!document.querySelector('[data-auto-mode="story"]'),
    panel:!!document.querySelector('[data-auto-story],.deh-scrolly,.auto-story-tools'),
    bootStory:document.documentElement.classList.contains('deh-boot-story'),
    bodyStory:document.body.classList.contains('deh-story-mode'),
    readPressed:document.querySelector('[data-auto-mode="read"]')?.getAttribute('aria-pressed'),
    hostOpen:!!host&&!host.hidden&&host.classList.contains('is-open'),
    nodes:document.querySelectorAll('.ld-node').length};
});
const tap=async(page,vp,handle)=>{
  if(!handle)return false;
  // Never scrollIntoView a fixed-overlay control (zoom head): it
  // scrolls the page/zoom body behind it and the tap coordinates
  // land on the code clone. Same for anything already in view.
  await handle.evaluate(el=>{
    const r=el.getBoundingClientRect();
    const inView=r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;
    if(!inView&&!el.closest('.auto-story-zoom'))el.scrollIntoView({block:'center',behavior:'instant'});
  }).catch(()=>{});
  await sleep(300);
  const c=await handle.evaluate(el=>{const r=el.getBoundingClientRect();
    return{x:r.left+r.width/2,y:r.top+r.height/2,
      inView:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth};}).catch(()=>null);
  if(c?.inView){if(vp.isMobile)await page.touchscreen.tap(c.x,c.y);else await page.mouse.click(c.x,c.y);}
  else if(vp.isMobile)await handle.tap();else await handle.click();
  return true;
};
for(const vp of [{name:'mobile390',width:390,height:844,isMobile:true,hasTouch:true},{name:'desktop1440',width:1440,height:900,isMobile:false,hasTouch:false},{name:'mobileShort390',width:390,height:660,isMobile:true,hasTouch:true}]){
  const page=await browser.newPage(); await page.setViewport(vp);
  await page.setRequestInterception(true);
  page.on('request',req=>{if(answerWpRequest(req))return;const u=req.url();if(u.startsWith(base)||u.startsWith('data:')||u.startsWith('blob:'))req.continue();else req.abort().catch(()=>{});});
  const errs=[]; page.on('pageerror',e=>errs.push(String(e)));
  // Terminal wrap (home)
  await page.goto(base+'/',{waitUntil:'networkidle2',timeout:60000}).catch(()=>{});
  await page.waitForSelector('.deh-term-body',{timeout:20000}).catch(()=>{});
  await sleep(800);
  const term=await page.evaluate(()=>{
    const body=[...document.querySelectorAll('.deh-term-body')].find(b=>b.getBoundingClientRect().height>0);
    const lines=body?[...body.querySelectorAll('.deh-term-line')]:[];
    if(!body||!lines.length)return null;
    const br=body.getBoundingClientRect();
    return {ws:getComputedStyle(lines[0]).whiteSpace,ox:getComputedStyle(body).overflowX,
      sw:body.scrollWidth,cw:body.clientWidth,sh:body.scrollHeight,ch:body.clientHeight,
      maxRight:Math.max(...lines.map(l=>l.getBoundingClientRect().right)),bodyRight:br.right,
      slotH:body.closest('.deh-term-slot')?.getBoundingClientRect().height};
  });
  check(vp.name,'terminal output wraps, no right clip',Boolean(term)&&term.ws==='pre-wrap'&&term.sw<=term.cw+1&&term.maxRight<=term.bodyRight+1,JSON.stringify(term));
  check(vp.name,'terminal no bottom clip',Boolean(term)&&term.sh<=term.ch+1,JSON.stringify(term));
  await page.evaluate(()=>document.querySelector('.deh-term-slot')?.scrollIntoView());
  await sleep(300); await page.screenshot({path:path.join(SHOTS,`residual-${vp.name}-terminal.png`)});

  // Legacy deeplink: ?mode=story&chapter=2#chapter-2 lands Read,
  // no Story chrome, URL normalised away from mode=story.
  await page.goto(`${base}${ARTICLE}?mode=story&chapter=2#chapter-2`,{waitUntil:'networkidle2',timeout:60000}).catch(()=>{});
  await sleep(1500);
  let m=await modeState(page);
  check(vp.name,'legacy ?mode=story lands Read+Diagram bar only',
    JSON.stringify(m.labels)===JSON.stringify(['▤ Read','◈ Diagram'])
    && !m.storyBtn&&!m.panel&&!m.bootStory&&!m.bodyStory
    && m.readPressed==='true'&&!m.hostOpen,
    JSON.stringify(m));
  check(vp.name,'legacy deeplink URL normalised (no mode=story)',
    m.mode!=='story',m.url);
  await page.screenshot({path:path.join(SHOTS,`residual-${vp.name}-legacy-read.png`)});

  // Inline-stage zoom in Read: Wrap off/on/off. Every selector is
  // scoped to the zoom overlay/head: article code bars carry their
  // own visible "Wrap" (.wrap-code-btn) behind the overlay, and a
  // global text search tapped that covered button instead (zoom
  // never toggled; injection silently no-oped on desktop).
  const zoomHandle=await page.evaluateHandle(()=>[...document.querySelectorAll('[data-inline-zoom]')]
    .find(b=>b.closest('.inline-stage-bar')?.nextElementSibling?.querySelector?.('pre')
      || b.closest('[data-inline-stage]')?.querySelector?.('pre'))||document.querySelector('[data-inline-zoom]'));
  const zoomBtn=zoomHandle.asElement();
  check(vp.name,'inline stage Zoom control present in Read',Boolean(zoomBtn));
  if(zoomBtn){
    await tap(page,vp,zoomBtn);
    await sleep(700);
    const cardState=()=>page.evaluate(()=>{
      const card=document.querySelector('.auto-story-zoom-card');
      const head=card?.querySelector('.auto-story-zoom-head');
      const wrap=head?.querySelector('[data-auto-story-zoom-wrap]')
        ||[...(head?.querySelectorAll('button')||[])]
          .find(b=>b.textContent.trim()==='Wrap');
      const pre=card?.querySelector('pre');
      const src=pre?.querySelector('.article-code-src')||pre?.querySelector('code');
      if(!card||!pre)return null;
      const wr=wrap?.getBoundingClientRect();
      const hit=wr?document.elementFromPoint(wr.left+wr.width/2,wr.top+wr.height/2):null;
      return {ws:src?getComputedStyle(src).whiteSpace:getComputedStyle(pre).whiteSpace,
        preWs:getComputedStyle(pre).whiteSpace,
        sw:pre.scrollWidth,cw:pre.clientWidth,ox:getComputedStyle(pre).overflowX,
        hasWrap:Boolean(wrap),wrapPressed:wrap?.getAttribute('aria-pressed'),
        wrapH:wr?Math.round(wr.height):0,wrapHit:hit===wrap,
        isWrap:card.classList.contains('is-wrap'),
        close:[...(head?.querySelectorAll('button')||[])]
          .some(b=>/Close/.test(b.textContent.trim())&&b.getClientRects().length)};
    });
    let z=await cardState();
    check(vp.name,'zoom overlay opens with code + Wrap + Close',
      Boolean(z)&&z.hasWrap&&z.close&&z.wrapH>=44&&z.wrapHit
      &&z.wrapPressed==='false'&&!z.isWrap,JSON.stringify(z));
    if(z){
      // Long line inside the measured zoom <pre> so wrap state is
      // measurable at both widths (src span, else bare code).
      const injected=await page.evaluate(()=>{
        const pre=document.querySelector('.auto-story-zoom-card pre');
        const src=pre?.querySelector('.article-code-src')||pre?.querySelector('code');
        if(!src)return false;
        src.textContent='select '+'x'.repeat(220);
        return true;
      });
      await sleep(200);
      z=await cardState();
      check(vp.name,'zoom Wrap OFF: pre + h-scroll',
        injected&&z.ws==='pre'&&z.sw>z.cw+50&&z.wrapPressed==='false'&&!z.isWrap,
        JSON.stringify(z));
      const zoomWrap=()=>page.evaluateHandle(()=>
        document.querySelector('.auto-story-zoom-head [data-auto-story-zoom-wrap]')
        ||[...document.querySelectorAll('.auto-story-zoom-head button')]
          .find(b=>b.textContent.trim()==='Wrap')||null);
      await tap(page,vp,(await zoomWrap()).asElement()); await sleep(300);
      z=await cardState();
      check(vp.name,'zoom Wrap ON: pre-wrap, no h-scroll',
        z.ws==='pre-wrap'&&z.preWs==='pre-wrap'&&z.sw<=z.cw+1
        &&z.wrapPressed==='true'&&z.isWrap,JSON.stringify(z));
      await page.screenshot({path:path.join(SHOTS,`residual-${vp.name}-zoom-wrap.png`)});
      await tap(page,vp,(await zoomWrap()).asElement()); await sleep(300);
      z=await cardState();
      check(vp.name,'zoom Wrap OFF again',
        z.ws==='pre'&&z.sw>z.cw+50&&z.wrapPressed==='false'&&!z.isWrap,
        JSON.stringify(z));
      await page.keyboard.press('Escape'); await sleep(400);
      const zoomGone=await page.evaluate(()=>!document.querySelector('.auto-story-zoom'));
      check(vp.name,'Esc closes zoom overlay',zoomGone);
    }
  }

  // Diagram tap opens, Read tap closes (Read+Diagram only contract).
  await page.goto(base+ARTICLE,{waitUntil:'networkidle2',timeout:60000}).catch(()=>{});
  await sleep(1200);
  await tap(page,vp,await page.$('[data-living-diagram-toggle]'));
  await page.waitForFunction(()=>document.querySelectorAll('.ld-node').length>=3,{timeout:20000}).catch(()=>{});
  await sleep(500);
  m=await modeState(page);
  check(vp.name,'tap Diagram opens atlas, Read unpressed (exactly one)',m.hostOpen&&m.nodes>=3&&m.diagram==='1'&&m.readPressed==='false',JSON.stringify(m));
  await tap(page,vp,await page.$('[data-auto-mode="read"]'));
  await sleep(600);
  m=await modeState(page);
  check(vp.name,'tap Read closes diagram',!m.hostOpen&&m.diagram==null&&m.readPressed==='true',JSON.stringify(m));
  check(vp.name,'no page errors',errs.length===0,errs.join(';').slice(0,200));
  await page.close();
}
await browser.close(); server.close();
console.log(`verifyResidualInteraction: ${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
