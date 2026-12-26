#!/usr/bin/env node
/* Overflow/clipping verifier (26 Dec 2026): sample detail types mobile390
   + desktop1440, assert no uncontained right-clipped content and article
   column fits viewport. Intentional scrollers (code/table/TOC) excluded. */
import fs from 'fs'; import http from 'http'; import path from 'path';
const DIST = path.resolve('dist');
const MIME = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2' };
const server = http.createServer((req,res)=>{
  const u=decodeURIComponent(new URL(req.url,'http://x').pathname);
  let f=path.join(DIST,u);
  if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
  if(!fs.existsSync(f)&&!path.extname(u))f=path.join(DIST,'index.html');
  if(!fs.existsSync(f)){res.writeHead(404);return res.end();}
  res.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});
  fs.createReadStream(f).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
const puppeteer=(await import('puppeteer')).default;
const browser=await puppeteer.launch({args:['--no-sandbox']});
const pick=(root,n=2)=>{
  const d=path.join(DIST,root); if(!fs.existsSync(d))return[];
  const slugs=fs.readdirSync(d).filter(s=>fs.existsSync(path.join(d,s,'index.html')));
  return [slugs[0],slugs[Math.floor(slugs.length/2)]].filter(Boolean).slice(0,n).map(s=>`/${root}/${s}/`);
};
const routes=['/',...pick('articles'),...pick('errors'),...pick('how-to'),...pick('compare'),...pick('concepts'),...pick('glossary'),...pick('cheatsheets'),...pick('reference'),'/tools/','/weekly/'];
let pass=0,fail=0;
for(const vp of [{width:390,height:844},{width:1440,height:900}]){
  for(const route of routes){
    const page=await browser.newPage();
    await page.setViewport(vp);
    await page.setRequestInterception(true);
    page.on('request',r=>{const u=r.url();(u.startsWith(base)||u.startsWith('data:'))?r.continue():r.abort();});
    try{
      await page.goto(base+route,{waitUntil:'networkidle2',timeout:30000}).catch(()=>{});
      await new Promise(r=>setTimeout(r,1200));
      const m=await page.evaluate(()=>{
        const iw=window.innerWidth;
        const bad=[];
        document.querySelectorAll('main *').forEach(el=>{
          const r=el.getBoundingClientRect();
          if(r.width===0||r.right<=iw+1)return;
          let p=el.parentElement,contained=false;
          while(p&&p!==document.body){
            const s=getComputedStyle(p);
            if(s.overflowX==='auto'||s.overflowX==='scroll'){contained=true;break;}
            if(s.overflowX==='hidden'||s.overflowX==='clip'){contained=true;break;}
            p=p.parentElement;
          }
          if(!contained&&bad.length<5)bad.push(`${el.tagName}.${String(el.className).slice(0,40)} right=${Math.round(r.right)}`);
        });
        return {iw,sw:document.documentElement.scrollWidth,bad};
      });
      const ok=m.sw<=m.iw+1&&m.bad.length===0;
      ok?pass++:fail++;
      console.log(`${ok?'✅':'❌'} ${vp.width} ${route} scrollWidth=${m.sw}/${m.iw}${m.bad.length?' '+m.bad.join('; '):''}`);
    }catch(e){fail++;console.log(`❌ ${vp.width} ${route} ${e.message}`);}
    await page.close();
  }
}
await browser.close(); server.close();
console.log(`verifyNoOverflow: ${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
