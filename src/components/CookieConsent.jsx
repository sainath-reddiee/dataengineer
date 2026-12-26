/* eslint-disable react-refresh/only-export-components -- exports helpers/hooks alongside components on purpose */
import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';

const CONSENT_KEY = 'cookie_consent';
const CONSENT_TIMESTAMP_KEY = 'cookie_consent_ts';
const CONSENT_COOKIE_NAME = 'cookie_consent';
const CONSENT_MAX_AGE_DAYS = 365; // 12 months
const STATIC_BANNER_ID = 'deh-cookie-banner';

function hideStaticBanner() {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.add('deh-consent-ready');
  document.documentElement.classList.remove('deh-need-consent');
  const el = document.getElementById(STATIC_BANNER_ID);
  if (el) el.hidden = true;
}

function showStaticBanner() {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.remove('deh-consent-ready');
  document.documentElement.classList.add('deh-need-consent');
  const el = document.getElementById(STATIC_BANNER_ID);
  if (el) el.hidden = false;
}

/**
 * Set a first-party cookie so the consent decision is readable server-side
 * (e.g. by edge middleware or pre-rendering scripts).
 */
function setConsentCookie(value) {
  if (typeof document === 'undefined') return;
  const maxAge = CONSENT_MAX_AGE_DAYS * 24 * 60 * 60;
  document.cookie = `${CONSENT_COOKIE_NAME}=${value}; path=/; max-age=${maxAge}; SameSite=Lax; Secure`;
}

/**
 * Returns 'accepted', 'declined', or null (not yet decided).
 * Also checks whether the stored consent has expired (older than CONSENT_MAX_AGE_DAYS).
 */
export const getConsentStatus = () => {
  if (typeof window === 'undefined') return null;

  const consent = localStorage.getItem(CONSENT_KEY);
  if (!consent) return null;

  // Check expiration
  const timestamp = localStorage.getItem(CONSENT_TIMESTAMP_KEY);
  if (timestamp) {
    const ageMs = Date.now() - Number(timestamp);
    const maxAgeMs = CONSENT_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
    if (ageMs > maxAgeMs) {
      // Consent expired — clear it so the banner re-appears
      localStorage.removeItem(CONSENT_KEY);
      localStorage.removeItem(CONSENT_TIMESTAMP_KEY);
      setConsentCookie(''); // clear cookie
      return null;
    }
  }

  return consent;
};

/**
 * Programmatically revoke consent. Clears stored consent and notifies listeners.
 * Can be called from a "Manage cookies" link in a footer/privacy page.
 */
export const revokeConsent = () => {
  localStorage.removeItem(CONSENT_KEY);
  localStorage.removeItem(CONSENT_TIMESTAMP_KEY);
  setConsentCookie('');

  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    window.gtag('consent', 'update', {
      'ad_storage': 'denied',
      'ad_user_data': 'denied',
      'ad_personalization': 'denied',
      'analytics_storage': 'denied',
      'functionality_storage': 'denied',
      'personalization_storage': 'denied',
      'security_storage': 'granted',
    });
  }

  showStaticBanner();
  window.dispatchEvent(new CustomEvent('consentChanged', { detail: 'revoked' }));
};

/**
 * Footer "Privacy settings". Reopens Google's certified message when that
 * prompt is on the page. Otherwise reopens the one-line site banner.
 * The two prompts are never left on screen together.
 */
export const openPrivacySettings = () => {
  const fc = typeof window !== 'undefined' ? window.googlefc : null;
  if (fc && typeof fc.showRevocationMessage === 'function') {
    try {
      fc.showRevocationMessage();
      hideStaticBanner();
      return;
    } catch {
      // Fall through to the site banner.
    }
  }
  revokeConsent();
};

const CookieConsent = () => {
  // First paint must already include the banner for first-time visitors.
  // A post-mount setState is what Lighthouse scores as ~0.9 CLS.
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !getConsentStatus();
  });

  const bannerRef = useRef(null);

  // Reserve the banner's MEASURED height (--deh-consent-h): body
  // padding lets the footer scroll clear, and the Header subtracts
  // it from the mobile-menu / Sections-panel max-height so their
  // bottom rows are never under the banner. Works for the static
  // first-paint banner too (this component renders null then).
  useEffect(() => {
    const root = document.documentElement;
    const measure = () => {
      const el = document.getElementById(STATIC_BANNER_ID) || bannerRef.current;
      const showing = el && !el.hidden && root.classList.contains('deh-need-consent');
      if (showing) {
        root.style.setProperty('--deh-consent-h', `${Math.ceil(el.getBoundingClientRect().height)}px`);
      } else {
        root.style.removeProperty('--deh-consent-h');
      }
    };
    // React fallback banner (no static node): own the reserve class.
    if (visible && !document.getElementById(STATIC_BANNER_ID)) {
      root.classList.add('deh-need-consent');
    }
    measure();
    const el = document.getElementById(STATIC_BANNER_ID) || bannerRef.current;
    const ro = el && 'ResizeObserver' in window ? new ResizeObserver(measure) : null;
    if (el && ro) ro.observe(el);
    const mo = new MutationObserver(measure);
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      mo.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [visible]);

  const saveConsent = useCallback((value) => {
    localStorage.setItem(CONSENT_KEY, value);
    localStorage.setItem(CONSENT_TIMESTAMP_KEY, String(Date.now()));
    setConsentCookie(value);
    hideStaticBanner();
    setVisible(false);

    if (typeof window.gtag === 'function') {
      const granted = value === 'accepted' ? 'granted' : 'denied';
      window.gtag('consent', 'update', {
        'ad_storage': granted,
        'ad_user_data': granted,
        'ad_personalization': granted,
        'analytics_storage': granted,
        'functionality_storage': 'granted',
        'personalization_storage': granted,
        'security_storage': 'granted',
      });
    }

    window.dispatchEvent(new CustomEvent('consentChanged', { detail: value }));
  }, []);

  useEffect(() => {
    if (getConsentStatus()) {
      hideStaticBanner();
      setVisible(false);
    }

    const onChanged = (event) => {
      if (event?.detail === 'revoked') {
        setVisible(true);
        return;
      }
      hideStaticBanner();
      setVisible(false);
    };
    window.addEventListener('consentChanged', onChanged);
    return () => window.removeEventListener('consentChanged', onChanged);
  }, []);

  // Static banner in index.html owns first paint. Do not mount a second copy.
  if (typeof document !== 'undefined' && document.getElementById(STATIC_BANNER_ID)) {
    return null;
  }

  if (!visible) return null;

  return (
    <div
      ref={bannerRef}
      id={STATIC_BANNER_ID}
      role="dialog"
      aria-label="Cookie consent"
      className="fixed bottom-0 left-0 right-0 z-[90] border-t border-ink bg-paper px-4 py-2"
    >
      <div className="mx-auto flex deh-frame flex-wrap items-center gap-3">
        <p className="min-w-[12rem] flex-1 text-[13px] leading-snug text-ink-body">
          Cookies run analytics and ads.{' '}
          <Link to="/privacy-policy#cookies" className="-my-3 inline-flex min-h-11 items-center px-0.5 text-rust-600 underline decoration-rust-200 underline-offset-2 dark:text-[#E8936F] dark:decoration-[#E8936F]/50">
            Privacy Policy
          </Link>
          . Accept to allow them, or decline and keep essential cookies only.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => saveConsent('declined')}
            className="min-h-11 rounded border border-paper-600 px-3 py-1.5 text-sm text-ink-body hover:border-ink"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => saveConsent('accepted')}
            className="min-h-11 rounded bg-ink px-3 py-1.5 text-sm text-paper hover:bg-rust-600 dark:hover:bg-[#E8936F] dark:hover:text-[#161411]"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
};

export default CookieConsent;
