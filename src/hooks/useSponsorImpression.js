import { useEffect } from 'react';
import { recordSponsorImpression } from '@/utils/sponsorTracking';

// Count an impression only when the element is actually on screen (50% for
// 1s). An element hidden with CSS never intersects, so it is never counted.
export default function useSponsorImpression(ref, sponsor, context) {
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === 'undefined') return undefined;
    let timer = null;
    let recorded = false;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = Boolean(entries[0]?.isIntersecting && entries[0].intersectionRatio >= 0.5);
        if (visible && !recorded && !timer) {
          timer = window.setTimeout(() => {
            timer = null;
            if (recorded) return;
            recorded = true;
            recordSponsorImpression({ token: sponsor.token, company: sponsor.company, placement: sponsor.placement, context });
            observer.disconnect();
          }, 1000);
        } else if (!visible && timer) {
          window.clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: [0.5] }
    );
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      if (timer) window.clearTimeout(timer);
    };
  }, [ref, sponsor, context]);
}
