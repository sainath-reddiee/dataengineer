// THE single vibrate gate (A+B+C unified). Silent behaviour, NO settings
// UI (owner, 24 Dec 2026): haptics always ON where supported; reduced
// motion follows the OS prefers-reduced-motion setting only. Stored
// deh-haptics/deh-motion values from the removed footer/menu switches
// are ignored, so nobody is stuck with a preference they cannot change.
// Tap outcomes only — never scroll/hover/load/reading. iOS Safari has
// no navigator.vibrate: visual fallback (pop/ring) carries feedback there.
export const HAPTIC_PATTERNS={success:12,copy:12,correct:[10,40,10],
  wrong:[28,45,28],complete:[10,35,10,35,18],theme:10};
const osReduced=()=>typeof matchMedia!=='undefined'&&
  matchMedia('(prefers-reduced-motion: reduce)').matches;
export const getSettings=()=>({haptics:true,motionOff:osReduced(),
  motionManual:false});
export const motionOff=()=>osReduced();
export const hapticsOn=()=>true;
export const hapticsSupported=()=>typeof navigator!=='undefined'&&
  typeof navigator.vibrate==='function';
// No UI writes settings any more; kept as no-ops so existing imports
// (ambient/queryMotion re-exports) keep working unchanged.
export function setSettings(){return getSettings();}
export function setHaptics(){return getSettings();}
// haptic(kind, el?): vibrates where supported + visual fallback on el
// (the feedback on iOS, subtle echo on Android). Unknown kinds: no-op.
export function haptic(kind,el){
  const pat=HAPTIC_PATTERNS[kind];
  if(pat==null)return false;
  let v=false;
  if(hapticsSupported()){try{v=navigator.vibrate(pat)}catch{v=false}}
  if(el?.classList&&!motionOff()){
    el.classList.remove('deh-haptic-pop','deh-haptic-ring');void el.offsetWidth;
    el.classList.add(kind==='complete'?'deh-haptic-ring':'deh-haptic-pop');
    setTimeout(()=>el.classList.remove('deh-haptic-pop','deh-haptic-ring'),750);
  }
  return v;
}
export const buzz=haptic;
export function initMotionSettings(){
  // Clear any manual-off class a cached pre-removal shell may have set;
  // the OS setting is the only motion preference now.
  document.documentElement.classList.remove('deh-motion-off');
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change',
    ()=>dispatchEvent(new CustomEvent('deh-motion-settings',{detail:getSettings()})));
}
export default haptic;
