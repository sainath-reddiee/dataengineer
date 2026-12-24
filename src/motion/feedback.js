// Copy/answer feedback (core route). Haptics via haptics.js.
import { haptic as buzz, motionOff as RM } from './haptics.js';
export function copyFeedback(b){buzz('copy',b);if(!b||RM())return;
 const wipe=()=>{b.querySelectorAll('.qm-ripple,.qm-check').forEach(n=>n.remove());b.classList.remove('qm-morphing')};
 wipe();b.classList.add('qm-copy-btn','qm-morphing');
 b.insertAdjacentHTML('beforeend','<span class="qm-ripple"></span><svg class="qm-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" pathLength="1"/></svg>');
 setTimeout(wipe,900)}
export function answerFeedback(el,ok,silent){if(!silent)buzz(ok?'correct':'wrong',el);
 if(!el||RM())return;el.classList.remove('qm-correct','qm-wrong');void el.offsetWidth;
 const cls=ok?'qm-correct':'qm-wrong';el.classList.add(cls);
 el.addEventListener('animationend',()=>el.classList.remove(cls),{once:true})}
