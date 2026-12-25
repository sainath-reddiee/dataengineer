#!/usr/bin/env node
// Targeted residuals: zoom Wrap on/off, companion clip Expand,
// terminal output wrap. Mobile390 + desktop1440, screenshots.
import fs from 'fs'; import http from 'http'; import path from 'path';
import { fileURLToPath } from 'url';
import { answerWpRequest } from './lib/wpSeedMock.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(root, 'dist');
const SHOTS = process.env.RESIDUAL_SHOTS || path.resolve(root, '..', 'deh-residual-fix-screenshots');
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
  // Article story: companion clip + zoom wrap
  await page.goto(base+'/articles/sqlite-import-checkpoint-duplicate-rows-unique-key-transaction/?mode=story&chapter=2#chapter-2',{waitUntil:'networkidle2',timeout:60000}).catch(()=>{});
  await page.waitForSelector('[data-auto-story-zoom]',{timeout:20000}).catch(()=>{});
  await sleep(1500);
  // Force a genuinely clipped sentence, then resize triggers sync.
  await page.evaluate(()=>{
    const s=document.querySelector('.auto-story-layer.is-active .auto-story-sentence');
    if(s)s.textContent='Checkpoint '.repeat(220);
    window.dispatchEvent(new Event('resize'));
  });
  await sleep(600);
  const clip=await page.evaluate(()=>{
    const stage=document.querySelector('.auto-story-stage');
    const pill=document.querySelector('[data-auto-story-expand]');
    const body=document.querySelector('.auto-story-layer.is-active .auto-story-sentence,.auto-story-layer.is-active .auto-story-artifact');
    return {stageClipped:stage?.classList.contains('is-clipped'),pillHidden:pill?.hidden,
      pillH:pill?.getBoundingClientRect().height,hasBody:Boolean(body),
      fade:stage?getComputedStyle(stage,'::after').backgroundImage:null};
  });
  console.log(`[${vp.name}] clip state`,JSON.stringify(clip));
  check(vp.name,'companion Expand pill visible >=44 + fade',clip.hasBody&&(!clip.stageClipped?clip.pillHidden===true:clip.pillHidden===false&&clip.pillH>=44&&/gradient/.test(clip.fade||'')),JSON.stringify(clip));
  await page.screenshot({path:path.join(SHOTS,`residual-${vp.name}-companion-clip.png`)});
  // Weekly preview: whole lines, Expand reserve, code visible.
  for(const ch of [1,7]){
    await page.goto(base+`/articles/data-stack-weekly-2-inventory-is-not-authority/?mode=story&chapter=${ch}#chapter-${ch}`,{waitUntil:'networkidle2',timeout:60000}).catch(()=>{});
    await sleep(1600);
    const g=await page.evaluate(()=>{
      const stage=document.querySelector('.auto-story-stage'),body=document.querySelector('.auto-story-layer.is-active .auto-story-sentence,.auto-story-layer.is-active .auto-story-artifact'),pill=document.querySelector('[data-auto-story-expand]');
      if(!stage||!body)return null;
      const sr=stage.getBoundingClientRect(),br=body.getBoundingClientRect(),pr=pill?.getBoundingClientRect();
      let rects=[];
      if(body.classList.contains('auto-story-sentence')){const rg=document.createRange();rg.selectNodeContents(body);rects=[...rg.getClientRects()];}
      else rects=[...body.querySelectorAll('.article-code-line')].map(el=>el.getBoundingClientRect());
      const lines=rects.filter(r=>r.height>0).map(r=>({top:r.top,bottom:r.bottom}));
      const clipBottom=br.bottom;
      const visible=lines.filter(l=>l.bottom<=clipBottom+0.5&&l.top>=br.top-0.5);
      const straddle=lines.filter(l=>l.top<clipBottom-0.5&&l.bottom>clipBottom+0.5);
      const tools=[...document.querySelectorAll('.auto-story-tools button')].map(b=>({t:b.textContent.trim(),fit:b.scrollWidth<=b.clientWidth+1,sw:b.scrollWidth,cw:b.clientWidth,h:b.getBoundingClientRect().height}));
      return {kind:body.dataset.kind||'beat',stageH:sr.height,bodyH:br.height,bodyBottom:br.bottom,stageBottom:sr.bottom,
        clipped:stage.classList.contains('is-clipped'),pillHidden:pill?.hidden,pillTop:pr?.top,pillBottom:pr?.bottom,
        visibleLines:visible.length,straddle:straddle.length,totalLines:lines.length,
        expandOverlap:pr&&!pill.hidden?visible.some(l=>l.bottom>pr.top+0.5):false,
        fade:getComputedStyle(stage,'::after').backgroundImage,fadeBottom:getComputedStyle(stage,'::after').bottom,
        tools,toolsFit:tools.filter(t=>t.h>0).every(t=>t.fit&&t.h>=44)};
    });
    console.log(`[${vp.name}] weekly ch${ch}`,JSON.stringify(g));
    check(vp.name,`weekly ch${ch} whole lines + Expand reserve + tools fit`,Boolean(g)&&g.visibleLines>=2&&g.straddle===0&&!g.expandOverlap&&g.toolsFit&&(!g.clipped||(g.pillHidden===false&&/gradient/.test(g.fade||''))),JSON.stringify(g));
    const panel=await page.$('.auto-story'); if(panel)await panel.screenshot({path:path.join(SHOTS,`residual-${vp.name}-weekly-ch${ch}.png`)});
  }
  await page.goto(base+'/articles/sqlite-import-checkpoint-duplicate-rows-unique-key-transaction/?mode=story&chapter=2#chapter-2',{waitUntil:'networkidle2',timeout:60000}).catch(()=>{});
  await sleep(1200);
  const zoomBtn=await page.$('[data-auto-story-zoom]');
  if(zoomBtn){await zoomBtn.evaluate(el=>el.scrollIntoView({block:'center'}));await sleep(300);
    const c=await zoomBtn.evaluate(el=>{const r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2};});
    if(vp.isMobile)await page.touchscreen.tap(c.x,c.y);else await page.mouse.click(c.x,c.y);}
  await sleep(700);
  const hasPre=await page.evaluate(()=>Boolean(document.querySelector('.auto-story-zoom-card pre')));
  if(hasPre){
    // Long line so wrap state is measurable at both widths.
    await page.evaluate(()=>{const src=document.querySelector('.auto-story-zoom-card .article-code-src');if(src)src.textContent='select '+'x'.repeat(220);});
    await sleep(200);
    const off=await page.evaluate(()=>{const pre=document.querySelector('.auto-story-zoom-card pre');const src=document.querySelector('.auto-story-zoom-card .article-code-src');return{ws:src?getComputedStyle(src).whiteSpace:getComputedStyle(pre).whiteSpace,sw:pre.scrollWidth,cw:pre.clientWidth,ox:getComputedStyle(pre).overflowX};});
    check(vp.name,'zoom Wrap OFF: pre + h-scroll',off.ws==='pre'&&off.sw>off.cw+50,JSON.stringify(off));
    const wrapBtn=await page.evaluateHandle(()=>[...document.querySelectorAll('.auto-story-zoom-head button')].find(b=>b.textContent.trim()==='Wrap'));
    await wrapBtn.asElement()?.click(); await sleep(300);
    const on=await page.evaluate(()=>{const pre=document.querySelector('.auto-story-zoom-card pre');const src=document.querySelector('.auto-story-zoom-card .article-code-src');return{ws:src?getComputedStyle(src).whiteSpace:getComputedStyle(pre).whiteSpace,sw:pre.scrollWidth,cw:pre.clientWidth};});
    check(vp.name,'zoom Wrap ON: pre-wrap, no h-scroll',on.ws==='pre-wrap'&&on.sw<=on.cw+1,JSON.stringify(on));
    await page.screenshot({path:path.join(SHOTS,`residual-${vp.name}-zoom-wrap.png`)});
    await wrapBtn.asElement()?.click(); await sleep(300);
    const off2=await page.evaluate(()=>{const pre=document.querySelector('.auto-story-zoom-card pre');const src=document.querySelector('.auto-story-zoom-card .article-code-src');return{ws:src?getComputedStyle(src).whiteSpace:getComputedStyle(pre).whiteSpace,sw:pre.scrollWidth,cw:pre.clientWidth};});
    check(vp.name,'zoom Wrap OFF again',off2.ws==='pre'&&off2.sw>off2.cw+50,JSON.stringify(off2));
  } else check(vp.name,'zoom code present',false,'no pre in zoom');
  check(vp.name,'no page errors',errs.length===0,errs.join(';').slice(0,200));
  await page.close();
}
await browser.close(); server.close();
console.log(`verifyResidualInteraction: ${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
