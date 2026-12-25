// Ambient motion: magnetic cards, delayed skeleton, view transitions,
// eclipse theme toggle. Haptics/reduced-motion via the single gate
// (haptics.js); reduced motion follows the OS setting only.
import { haptic, motionOff } from './haptics.js';
const reduced=()=>motionOff();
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
export function delayedSkeleton(el){
  if(!el)return()=>{};
  const t=setTimeout(()=>el.classList.add('is-long'),150);
  return()=>{clearTimeout(t);el.classList.remove('is-long')};
}
export const vtName=slug=>'deh-'+String(slug).toLowerCase().replace(/[^a-z0-9-]/g,'-');
export function armViewTransition(el,slug){
  if(!el||reduced())return;el.classList.add('deh-vt-media');
  el.style.viewTransitionName=vtName(slug);
}
let eclipseToken=0,eclipseBusyToken=0;
export function eclipseToggle(btn,apply){
  haptic('theme',btn);
  // apply() exactly once, animated or not (24 Dec phone regression).
  // Double-click mid-transition applies instantly; token guards cleanup.
  const token=++eclipseToken;
  let applied=false;
  const run=()=>{if(!applied){applied=true;apply();}};
  try{
    if(reduced()||!document.startViewTransition||!btn||eclipseBusyToken){run();return}
    eclipseBusyToken=token;
    const r=btn.getBoundingClientRect(),h=document.documentElement;
    h.style.setProperty('--eclipse-x',(r.left+r.width/2)+'px');
    h.style.setProperty('--eclipse-y',(r.top+r.height/2)+'px');
    h.classList.add('deh-eclipse');
    document.startViewTransition(run).finished
      .catch(()=>{})
      .finally(()=>{
        if(eclipseBusyToken===token)eclipseBusyToken=0;
        h.classList.remove('deh-eclipse');
      });
  }catch{if(eclipseBusyToken===token)eclipseBusyToken=0;run();}
}
export function initAmbient(){initMagnetic();}
