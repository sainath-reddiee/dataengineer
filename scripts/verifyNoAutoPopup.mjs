#!/usr/bin/env node
// Owner 26 Dec 2026: intrusive auto support popup removed sitewide.
// Mobile390 + desktop1440: home, learning-path detail, article.
// Simulates former value-moment triggers (deep scroll + copy) with
// consent already accepted; asserts no popup/backdrop-blur overlay,
// while header coffee, /support/ and newsletter remain.
import fs from 'fs'; import http from 'http'; import path from 'path';
import { fileURLToPath } from 'url';
import { answerWpRequest } from './lib/wpSeedMock.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(root, 'dist');
const SHOTS = process.env.NO_POPUP_SHOTS || path.resolve(root, '..', 'deh-no-popup-screenshots');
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
const routes=[
  ['home','/'],
  ['learning-path','/roadmaps/data-engineer/'],
  ['article','/articles/sqlite-import-checkpoint-duplicate-rows-unique-key-transaction/'],
];
for(const vp of [
  {name:'mobile390',width:390,height:844,isMobile:true,hasTouch:true},
  {name:'desktop1440',width:1440,height:900,isMobile:false,hasTouch:false},
]){
  for(const [name,route] of routes){
    const s=`${vp.name}-${name}`;
    const page=await browser.newPage(); await page.setViewport(vp);
    await page.setRequestInterception(true);
    page.on('request',req=>{if(answerWpRequest(req))return;const u=req.url();if(u.startsWith(base)||u.startsWith('data:')||u.startsWith('blob:'))req.continue();else req.abort().catch(()=>{});});
    const errs=[]; page.on('pageerror',e=>errs.push(String(e)));
    await page.evaluateOnNewDocument(()=>{try{localStorage.setItem('cookie_consent','accepted');localStorage.removeItem('deh_support_prompt_v1');sessionStorage.removeItem('deh_support_prompt_session_v1');}catch{}});
    await page.goto(base+route,{waitUntil:'networkidle2',timeout:60000}).catch(()=>{});
    await sleep(900);
    await page.evaluate(async()=>{
      const H=document.documentElement.scrollHeight;
      for(let y=0;y<H*0.75;y+=350){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,60));}
      document.dispatchEvent(new Event('copy'));
    });
    await sleep(1200);
    const st=await page.evaluate(()=>({
      popupText:/Did this help\?|Don.t ask again|Dismiss support prompt/.test(document.body.textContent),
      popupNode:!!document.querySelector('[aria-label="Support DataEngineer Hub"][role="complementary"]'),
      blurOverlay:[...document.querySelectorAll('body *')].some(e=>{
        const cs=getComputedStyle(e);const r=e.getBoundingClientRect();
        return cs.position==='fixed'&&r.width>=innerWidth*0.9&&r.height>=innerHeight*0.5&&/blur/.test(cs.backdropFilter||'');
      }),
      coffee:!!document.querySelector('header a[href="/support/"],header a[href="/support"],header [aria-label*="Buy me a coffee" i]'),
      newsletter:document.querySelectorAll('.deh-newsletter').length,
      overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
    }));
    check(s,'no auto support popup after scroll+copy',!st.popupText&&!st.popupNode,JSON.stringify(st));
    check(s,'no full-screen backdrop-blur overlay',!st.blurOverlay);
    check(s,'header coffee kept',st.coffee);
    if(name!=='learning-path') check(s,'newsletter kept (exactly one)',st.newsletter===1,`n=${st.newsletter}`);
    check(s,'no h-overflow',st.overflow<=1,`overflow=${st.overflow}`);
    check(s,'no page errors',errs.length===0,errs.slice(0,2).join(' | '));
    await page.screenshot({path:path.join(SHOTS,`${s}.png`)});
    await page.close();
  }
  // /support/ itself still serves
  const page=await browser.newPage(); await page.setViewport(vp);
  await page.setRequestInterception(true);
  page.on('request',req=>{if(answerWpRequest(req))return;const u=req.url();if(u.startsWith(base)||u.startsWith('data:')||u.startsWith('blob:'))req.continue();else req.abort().catch(()=>{});});
  await page.evaluateOnNewDocument(()=>{try{localStorage.setItem('cookie_consent','accepted');}catch{}});
  await page.goto(base+'/support/',{waitUntil:'networkidle2',timeout:60000}).catch(()=>{});
  await sleep(700);
  const ok=await page.evaluate(()=>/Buy me a coffee|Support DataEngineer Hub/.test(document.body.textContent));
  check(`${vp.name}-support`,'/support/ page kept',ok);
  await page.close();
}
await browser.close(); server.close();
console.log(`\nNoAutoPopup: ${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
