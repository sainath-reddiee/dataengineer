// Agent B query/data moments; haptics via the single gate (haptics.js).
const has=(e,c)=>e.classList.contains(c),IO=typeof IntersectionObserver!=='undefined'?IntersectionObserver:null,$$=(r,s)=>r.querySelectorAll(s);
import { haptic as buzz, motionOff as RM } from './haptics.js';
export { hapticsOn, setHaptics } from './haptics.js';
export function copyFeedback(b){buzz('copy');if(!b||RM())return;
 const wipe=()=>$$(b,'.qm-ripple,.qm-check').forEach(n=>n.remove());wipe();
 b.insertAdjacentHTML('beforeend','<span class="qm-ripple"></span><svg class="qm-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" pathLength="1"/></svg>');
 setTimeout(wipe,900)}
export function answerFeedback(el,ok,silent){if(!silent)buzz(ok?'correct':'wrong');if(!el||RM())return;
 el.classList.remove('qm-correct','qm-wrong');void el.offsetWidth;
 const cls=ok?'qm-correct':'qm-wrong';el.classList.add(cls);
 el.addEventListener('animationend',()=>el.classList.remove(cls),{once:true})}
const LANG=/sql|snowflake|bigquery|postgres|mysql|duckdb|sqlite/i;
const START=/^\s*(select|with|create|insert|update|delete|merge|copy)\b/i;
const textOf=f=>{const s=$$(f,'.article-code-src');
 return s.length?[...s].map(n=>n.textContent).join('\n').replace(/\u00a0/g,' ')
  :f.querySelector('pre')?.textContent||''};
function typeBlock(fig,undo){const pre=fig.querySelector('pre'),text=textOf(fig);
 if(!pre||!text||text.length>700||has(fig,'is-wrap'))return;
 if(pre.scrollWidth>pre.clientWidth+1)return; // long lines: clone would clip, skip typing
 fig.dataset.qmDone=1;fig.classList.add('qm-host');
 const c=document.createElement('div');c.className='qm-type';c.ariaHidden='true';
 c.style.top=pre.offsetTop+'px';c.style.height=pre.offsetHeight+'px';
 c.innerHTML='<span></span><span class="qm-cursor"></span>';fig.append(c);
 const out=c.firstChild,step=Math.max(1,Math.ceil(text.length/85));let i=0,t=0,done=false;
 const finish=()=>{if(done)return;done=true;clearInterval(t);io.disconnect();
  fig.onpointerdown=null;pre.removeEventListener('scroll',finish);
  pre.removeEventListener('wheel',finish);out.textContent=text;
  c.classList.add('qm-done');setTimeout(()=>c.remove(),340)};
 const tick=()=>{if(document.hidden)return;i+=step;out.textContent=text.slice(0,i);
  if(i>=text.length)finish()};
 const play=()=>{if(!done&&!t)t=setInterval(tick,28)},pause=()=>{clearInterval(t);t=0};
 const tap=()=>finish(); // any tap incl. Wrap/Copy ends typing at once
 const io=new IO(([e])=>{c.classList.toggle('qm-paused',!e.isIntersecting);
  e.isIntersecting?play():pause()},{threshold:.15});
 io.observe(fig);fig.onpointerdown=tap;
 pre.addEventListener('scroll',finish,{passive:true});
 pre.addEventListener('wheel',finish,{passive:true});play();
 undo.push(()=>{pause();io.disconnect();c.remove();fig.onpointerdown=null})}
export function initQueryMotion(root=document){
 if(RM()||!IO)return()=>{};
 const undo=[],born=Date.now();let typed=0;
 const io=new IO(es=>{for(const e of es){if(!e.isIntersecting)continue;
  const el=e.target;
  if(has(el,'article-code')){const force=el.dataset.qmType==='force';
   if(e.intersectionRatio<.5&&!force)continue;
   io.unobserve(el);
   if((Date.now()-born>=80||force)&&typed<2){typed++;typeBlock(el,undo)}}
  else{io.unobserve(el);el.classList.add('qm-in')}}},
  {threshold:[0,.5],rootMargin:'0px 0px -12% 0px'});
 $$(root,'.article-code').forEach(f=>{
  if(f.dataset.qmDone||f.dataset.qmType==='off'||has(f,'is-long')
   ||Number(f.dataset.lines||99)>14)return;
  if(LANG.test(f.dataset.lang||'')||START.test(textOf(f))||f.dataset.qmType==='force')io.observe(f)});
 $$(root,'table,[data-qm-schema]').forEach(el=>{
  if(!has(el,'qm-armed')&&el.dataset.qmSchema!=='force'
   &&el.getBoundingClientRect().top<innerHeight)return;
  el.classList.add('qm-armed');
  if(el.tagName==='TABLE')[...$$(el,'tbody tr')].slice(0,8)
   .forEach((tr,i)=>{tr.classList.add('qm-armed');tr.style.setProperty('--qm-i',i)});
  else $$(el,'path,line').forEach(p=>p.setAttribute('pathLength','1'));
  io.observe(el)});
 return()=>{io.disconnect();undo.forEach(f=>f())}}
