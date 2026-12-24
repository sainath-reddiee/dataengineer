// Agent C ambient; settings/haptics via the single gate (haptics.js).
import { haptic as buzz, motionOff, initMotionSettings } from './haptics.js';
export { getSettings, setSettings } from './haptics.js';
const reduced=()=>getSettings().motionOff;
const fine=()=>matchMedia('(hover:hover) and (pointer:fine)').matches;
function initMagnetic(){
  if(!fine())return;let raf=0,el=null,x=0,y=0;
  addEventListener('pointermove',e=>{
    const t=e.target.closest?.('[data-magnetic]');
    if(t!==el&&el){el.style.removeProperty('--mx');el.style.removeProperty('--my')}
    el=t;if(!el||reduced())return;x=e.clientX;y=e.clientY;
    if(raf)return;raf=requestAnimationFrame(()=>{raf=0;if(!el)return;
      const r=el.getBoundingClientRect(),cl=v=>Math.max(-4,Math.min(4,v));
      el.style.setProperty('--mx',cl((x-r.left-r.width/2)/r.width*8)+'px');
      el.style.setProperty('--my',cl((y-r.top-r.height/2)/r.height*8)+'px');
      el.style.setProperty('--px',((x-r.left)/r.width*100)+'%');
      el.style.setProperty('--py',((y-r.top)/r.height*100)+'%');});
  },{passive:true});
}
function initPause(){
  if(!('IntersectionObserver'in window))return;
  const io=new IntersectionObserver(es=>es.forEach(e=>
    e.target.classList.toggle('is-offscreen',!e.isIntersecting)),{rootMargin:'80px'});
  const scan=()=>document.querySelectorAll('.deh-skel,[data-ambient-pause]')
    .forEach(n=>io.observe(n));
  scan();new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});
}
export function delayedSkeleton(el){
  if(!el)return()=>{};
  const t=setTimeout(()=>el.classList.add('is-long'),150);
  return()=>{clearTimeout(t);el.classList.remove('is-long')};
}
export const setCoffeeLoading=(el,on)=>el?.setAttribute('data-loading',on?'true':'false');
export const vtName=slug=>'deh-'+String(slug).toLowerCase().replace(/[^a-z0-9-]/g,'-');
export function armViewTransition(el,slug){
  if(!el||reduced())return;el.classList.add('deh-vt-media');
  el.style.viewTransitionName=vtName(slug);
}
export function startTransition(fn){
  if(reduced()||!document.startViewTransition){fn();return null}
  return document.startViewTransition(fn);
}
export function eclipseToggle(btn,apply){
  buzz('theme');
  if(reduced()||!document.startViewTransition||!btn){apply();return}
  const r=btn.getBoundingClientRect(),h=document.documentElement;
  h.style.setProperty('--eclipse-x',(r.left+r.width/2)+'px');
  h.style.setProperty('--eclipse-y',(r.top+r.height/2)+'px');
  h.classList.add('deh-eclipse');
  document.startViewTransition(apply).finished
    .finally(()=>h.classList.remove('deh-eclipse'));
}
export function initAmbient(){
  initMotionSettings();initMagnetic();initPause();
}
export default initAmbient;
