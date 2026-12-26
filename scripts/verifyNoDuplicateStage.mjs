/* No duplicate stage cards: prose-only chapters clean, real artifacts only. */
import fs from 'fs';import http from 'http';import path from 'path';
import {answerWpRequest} from './lib/wpSeedMock.mjs';
const DIST=path.resolve('dist'),OUT=path.resolve('../deh-stage-fixed-screenshots');fs.mkdirSync(OUT,{recursive:true});
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:fail++;console.log((c?'✓ ':'✗ ')+m);};
// Census every dist article-type page
const roots=['articles','how-to','compare','concepts','glossary','cheatsheets','errors','reference','guides'];
let pages=0,beats=0,bars=0,orphanBars=0,stagePages=0;
const walk=d=>{if(!fs.existsSync(d))return;for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=path.join(d,e.name);if(e.isDirectory())walk(f);else if(e.name==='index.html'){const h=fs.readFileSync(f,'utf8');pages++;beats+=(h.match(/<div[^>]*data-inline-beat|inline-beat-title/g)||[]).length;const bs=[...h.matchAll(/data-inline-bar/g)];bars+=bs.length;if(bs.length)stagePages++;
 // orphan: bar not immediately followed (after </span>) by element with data-inline-stage
 for(const m of h.matchAll(/data-inline-bar="(\d+)">(?:<span[^>]*>[\s\S]*?<\/span>)?[\s\S]*?<\/span>\s*<([a-z0-9]+)([^>]*)>/gi)){if(!/data-inline-stage/.test(m[3]))orphanBars++;}}}};
const byRoot={};for(const r of roots){const b={pages,beats,bars,orphanBars};walk(path.join(DIST,r));byRoot[r]={pages:pages-b.pages,beats:beats-b.beats,bars:bars-b.bars,orphans:orphanBars-b.orphanBars};}
console.log('census by type:',JSON.stringify(byRoot));
ok(beats===0,`census ${pages} pages: 0 beat/duplicate cards (got ${beats})`);
ok(orphanBars===0,`census: ${bars} stage bars on ${stagePages} pages, 0 orphan (bar always flush before real artifact)`);
// Browser phone proof
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{const u=decodeURIComponent(new URL(req.url,'http://x').pathname);let f=path.join(DIST,u);if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!fs.existsSync(f)&&!path.extname(u))f=path.join(DIST,'index.html');if(!fs.existsSync(f)){res.writeHead(404);return res.end();}res.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
const puppeteer=(await import('puppeteer')).default;const browser=await puppeteer.launch({args:['--no-sandbox']});
const samples=[['weekly','/articles/data-stack-weekly-2-inventory-is-not-authority/'],['sqlite','/articles/sqlite-import-checkpoint-duplicate-rows-unique-key-transaction/']];
for(const [name,route] of samples){
 const page=await browser.newPage();await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await page.setRequestInterception(true);page.on('request',req=>{if(answerWpRequest(req))return;const u=req.url();(u.startsWith(base)||u.startsWith('data:'))?req.continue():req.abort().catch(()=>{});});
 await page.evaluateOnNewDocument(()=>{try{localStorage.setItem('cookie_consent','accepted')}catch{}});
 await page.goto(base+route,{waitUntil:'networkidle2',timeout:60000}).catch(()=>{});await new Promise(r=>setTimeout(r,1200));
 const d=await page.evaluate(()=>{const bars=[...document.querySelectorAll('.inline-stage-bar')];
  return{beats:document.querySelectorAll('.inline-beat,[data-inline-beat]').length,bars:bars.length,
  gaps:bars.map(b=>{const n=b.nextElementSibling;return n?Math.round(n.getBoundingClientRect().top-b.getBoundingClientRect().bottom):999;}),
  kinds:bars.map(b=>b.nextElementSibling?.dataset?.autoStoryKind||b.nextElementSibling?.tagName),
  prose:[...document.querySelectorAll('.article-content > p')].filter(p=>p.textContent.trim().length>80).slice(0,3).map(p=>parseFloat(getComputedStyle(p).fontSize)),
  h2:[...document.querySelectorAll('.article-content > h2')].slice(0,2).map(h=>parseFloat(getComputedStyle(h).fontSize)),
  overflow:document.documentElement.scrollWidth>innerWidth+1};});
 ok(d.beats===0,`${name} phone390: 0 duplicate beat cards`);
 ok(d.gaps.every(g=>g>=-1&&g<=1),`${name}: stage bars flush gaps=${JSON.stringify(d.gaps)} kinds=${JSON.stringify(d.kinds)}`);
 ok(d.prose.filter(f=>f>17.5).length<=1&&d.prose.every(f=>f<=19),`${name}: prose readable ${JSON.stringify(d.prose)}px`);
 ok(!d.overflow,`${name}: no horizontal overflow`);
 await page.evaluate(()=>{const h=[...document.querySelectorAll('.article-content > h2')][1]||document.querySelector('.inline-stage-bar');h?.scrollIntoView();window.scrollBy(0,-80);});
 await new Promise(r=>setTimeout(r,800));await page.screenshot({path:path.join(OUT,name+'-chapter2-mobile390.png')});
 await page.close();
}
await browser.close();server.close();
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
