import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Coffee, X } from 'lucide-react';
import SupportPanel from '@/components/Support/SupportPanel';

const SupportModal = ({ isOpen, onClose }) => {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);

  // Esc closes, Tab traps inside, focus starts on Close. Focus
  // return to the trigger is SupportButton's job (it owns the
  // trigger and unmounts this modal on close).
  useEffect(() => {
    if (!isOpen) return undefined;
    const focusTimer = setTimeout(() => closeRef.current?.focus(), 30);
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusables = [
        ...dialogRef.current.querySelectorAll(
          'button:not([disabled]), [href], input, [tabindex]:not([tabindex="-1"])'
        ),
      ].filter((el) => el.getClientRects().length > 0);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const inside = dialogRef.current.contains(document.activeElement);
      if (event.shiftKey && (!inside || document.activeElement === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (!inside || document.activeElement === last)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [isOpen, onClose]);

  // Portal to <body> so this fixed-position dialog is never trapped inside
  // an animated ancestor (framer-motion leaves a residual `transform` on
  // settled whileInView elements, which turns position:fixed descendants
  // into relative-to-that-ancestor instead of relative-to-viewport).
  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[10000]" style={{ background: 'rgba(20,16,12,0.65)' }}
          />
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="support-modal-heading"
            initial={{ opacity: 0, y: '100%' }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="pointer-events-none fixed bottom-0 left-0 z-[10001] flex w-[100dvw] max-h-[100dvh] items-end justify-center sm:inset-0 sm:w-auto sm:items-center sm:p-4"
          >
            <div className="pointer-events-auto w-full max-w-lg max-h-[92dvh] sm:max-h-[88vh] bg-[#161411] border border-[#3A352E] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col">
              {/* Drag handle — mobile bottom sheet affordance */}
              <div className="flex justify-center pt-3 pb-1 sm:hidden shrink-0">
                <div className="h-1 w-10 rounded-full bg-[#5A5348]" />
              </div>

              {/* Header */}
              <div className="relative px-5 pt-2 pb-4 sm:px-6 sm:pt-6 sm:pb-4 border-b border-[#3A352E] bg-[#1C1A16] shrink-0">
                <button
                  ref={closeRef}
                  type="button"
                  onClick={onClose}
                  aria-label="Close support dialog"
                  className="absolute top-2 right-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-[#C4BDB0] hover:text-[#F6F1E8] hover:bg-[#2C2822] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E8936F]"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-3 pr-8">
                  <div className="shrink-0 p-2.5 bg-rust-500 rounded-xl">
                    <Coffee className="h-6 w-6 text-[#FAF8F4]" />
                  </div>
                  <div>
                    <h2 id="support-modal-heading" className="text-lg font-bold text-[#F6F1E8]">
                      Buy me a coffee ☕
                    </h2>
                    <p className="text-xs text-[#C4BDB0] mt-0.5">
                      UPI for India · PayPal for everywhere else
                    </p>
                  </div>
                </div>
              </div>

              {/* Body */}
              <div className="p-5 sm:p-6 overflow-y-auto overscroll-contain">
                <SupportPanel layout="tabs" source="modal" />
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default SupportModal;
