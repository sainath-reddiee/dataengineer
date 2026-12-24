// THE single vibrate gate + motion/haptics settings (A+B+C unified).
// Tap outcomes only — never scroll/hover/load/reading. Haptics default ON
// (deh-haptics, only '0' disables); motion follows OS, manual deh-motion
// ='off' adds html.deh-motion-off, OS reduce always wins. iOS Safari has
// no navigator.vibrate: visual fallback (pop/ring) carries feedback there.
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},
  set(k,v){try{localStorage.setItem(k,v)}catch{}}};
export const HAPTIC_PATTERNS={success:12,copy:12,correct:[10,40,10],
  wrong:[28,45,28],complete:[10,35,10,35,18],theme:10};
const osReduced=()=>typeof matchMedia!=='undefined'&&
  matchMedia('(prefers-reduced-motion: reduce)').matches;
export const getSettings=()=>({haptics:store.get('deh-haptics')!=='0',
  motionOff:store.get('deh-motion')==='off'||osReduced(),
  motionManual:store.get('deh-motion')==='off'});
export const motionOff=()=>getSettings().motionOff;
export const hapticsOn=()=>getSettings().haptics;
export const hapticsSupported=()=>typeof navigator!=='undefined'&&
  typeof navigator.vibrate==='function';
const applyClass=()=>document.documentElement.classList
  .toggle('deh-motion-off',store.get('deh-motion')==='off');
export function setSettings(p={}){
  if('haptics'in p)store.set('deh-haptics',p.haptics?'1':'0');
  if('motionManual'in p)store.set('deh-motion',p.motionManual?'off':'auto');
  applyClass();
  const s=getSettings();
  dispatchEvent(new CustomEvent('deh-haptics',{detail:s.haptics}));
  dispatchEvent(new CustomEvent('deh-motion-settings',{detail:s}));
  return s;
}
export function setHaptics(on){setSettings({haptics:!!on});if(on)haptic('success');}
// haptic(kind, el?): vibrates where supported + visual fallback on el
// (the feedback on iOS, subtle echo on Android). Unknown kinds: no-op.
export function haptic(kind,el){
  const pat=HAPTIC_PATTERNS[kind];
  if(pat==null||!hapticsOn())return false;
  let v=false;
  if(hapticsSupported()){try{v=navigator.vibrate(pat)}catch{}}
  if(el?.classList&&!motionOff()){
    el.classList.remove('deh-haptic-pop','deh-haptic-ring');void el.offsetWidth;
    el.classList.add(kind==='complete'?'deh-haptic-ring':'deh-haptic-pop');
    setTimeout(()=>el.classList.remove('deh-haptic-pop','deh-haptic-ring'),750);
  }
  return v;
}
export const buzz=haptic;
export function initMotionSettings(){
  applyClass();
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change',
    ()=>dispatchEvent(new CustomEvent('deh-motion-settings',{detail:getSettings()})));
}
export default haptic;
