import { lazy, Suspense, useCallback, useRef, useState } from 'react';
import CoffeeIcon from '@/components/Support/CoffeeIcon';
import { trackEvent } from '@/utils/analytics';

const SupportModal = lazy(() => import('@/components/Support/SupportModal'));

// One coffee style everywhere (19 Dec 2026 mobile-chrome design, option A):
// rust solid #B4441F (rust-500), hover #9C3A1A (rust-600), cream text.
// Text is an explicit hex, NOT text-paper/text-white: text-paper was the
// cream-on-cream 1.00:1 footer bug, and this theme inverts `white` to the
// ink variable, which would render dark text on rust in light mode.
// Contrast: #FAF8F4 on #B4441F = 5.23:1, on hover #9C3A1A = 6.53:1 (AA);
// rust edge vs cream #FAF8F4 = 5.23:1, vs dark #161411 = 3.32:1.
const RUST_SOLID =
  'bg-rust-500 text-[#FAF8F4] transition-colors hover:bg-rust-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rust-500';

const VARIANTS = {
  // Desktop header nav pill.
  navPill: `whitespace-nowrap inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold 2xl:text-base ${RUST_SOLID}`,
  // Mobile drawer row.
  navRow: `flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-4 text-[15px] font-semibold ${RUST_SOLID}`,
  // Footer link row.
  footerLink: `inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold ${RUST_SOLID}`,
  // Footer CTA (brand row on mobile, beside socials on desktop).
  footerCta: `inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${RUST_SOLID}`,
  // Standalone CTA — Advertise/Contact/Contribute page sections.
  cta: `inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold shadow-lg ${RUST_SOLID}`,
  // Mobile menu bottom bar — full-width, pinned next to the theme toggle.
  menuCta: `flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full px-4 text-[15px] font-bold ${RUST_SOLID}`,
  // Tools hub v2 coffee strip: rust pill on cream.
  rustPill: `inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold shadow-[0_8px_20px_rgba(180,68,31,0.28)] ${RUST_SOLID}`,
  // Tool detail rail coffee card: full-width rust button.
  rustBlock: `flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-[15px] font-bold ${RUST_SOLID}`,
};

const SupportButton = ({
  variant = 'navPill',
  label = 'Buy me a coffee',
  showIcon = true,
  source,
  className = '',
  onBeforeOpen,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef(null);

  // Focus returns to the trigger on close. If the trigger unmounted
  // while open (mobile-menu coffee closes the menu first), land on
  // the visible menu button instead of dropping focus to <body>.
  const close = useCallback(() => {
    setIsOpen(false);
    requestAnimationFrame(() => {
      const trigger = triggerRef.current;
      if (trigger?.isConnected && trigger.getClientRects().length > 0) {
        trigger.focus();
        return;
      }
      document
        .querySelector('header button[aria-label="Open menu"]')
        ?.focus?.();
    });
  }, []);

  const open = () => {
    trackEvent({ action: 'support_button_click', category: 'monetization', label: source || variant });
    onBeforeOpen?.();
    setIsOpen(true);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className={`${VARIANTS[variant] || VARIANTS.navPill} ${className}`}
        title="Support DataEngineer Hub"
      >
        {showIcon && <CoffeeIcon className="w-4 h-4 2xl:w-5 2xl:h-5 shrink-0" />}
        <span>{label}</span>
      </button>
      {isOpen && (
        <Suspense fallback={null}>
          <SupportModal isOpen={isOpen} onClose={close} />
        </Suspense>
      )}
    </>
  );
};

export default SupportButton;
