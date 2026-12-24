// THE single vibrate gate. Silent behaviour, NO settings UI (owner,
// 24 Dec 2026): haptics always ON where supported; reduced motion
// follows the OS prefers-reduced-motion setting only. Stored
// deh-haptics/deh-motion values from the removed switches are ignored.
// Tap outcomes only — never scroll/hover/load/reading. iOS Safari has
// no navigator.vibrate: the visual pop on `el` carries feedback there,
// so callers pass the tapped element (eclipseToggle passes its button).
export const HAPTIC_PATTERNS={copy:12,correct:[10,40,10],
  wrong:[28,45,28],theme:10};
export const motionOff=()=>typeof matchMedia!=='undefined'&&
  matchMedia('(prefers-reduced-motion: reduce)').matches;
// haptic(kind, el?): vibrates where supported + visual pop fallback on
// el (the feedback on iOS, subtle echo on Android). Unknown: no-op.
export function haptic(kind,el){
  const pat=HAPTIC_PATTERNS[kind];
  if(pat==null)return false;
  let v=false;
  if(typeof navigator!=='undefined'&&typeof navigator.vibrate==='function'){
    try{v=navigator.vibrate(pat)}catch{v=false}}
  if(el?.classList&&!motionOff()){
    el.classList.remove('deh-haptic-pop');void el.offsetWidth;
    el.classList.add('deh-haptic-pop');
    setTimeout(()=>el.classList.remove('deh-haptic-pop'),750);
  }
  return v;
}
