import { useState } from 'react';
import { Check, Coffee, Copy, ExternalLink, Globe, Mail, MapPin } from 'lucide-react';
import { SUPPORT_CONFIG } from '@/data/supportConfig';
import { copyToClipboard } from '@/utils/seo/exportUtils';
import { trackEvent } from '@/utils/analytics';

// Shared UPI / PayPal payment cards: SupportModal (compact, tabbed) and
// the /support page (always-visible, side-by-side grid). Not Advertise.
// Explicit always-dark hexes, NOT legacy slate/white/gray: those ramps
// invert in light mode (slate-900 = cream, white = ink), which washed
// the cards out on the dark /support section. On #1C1A16: #F6F1E8
// 15.4:1, #D8D1C4 11.5:1, #C4BDB0 9.3:1, #E8936F 7.3:1.
const SupportPanel = ({ layout = 'tabs', source = 'support_panel' }) => {
  const [tab, setTab] = useState('upi');
  const [copiedField, setCopiedField] = useState('');

  const handleCopy = async (field, value) => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopiedField(field);
      trackEvent({ action: 'copy_support_id', category: 'monetization', label: `${source}:${field}` });
      window.setTimeout(() => setCopiedField(''), 2000);
    }
  };

  const handleOpen = (label) => {
    trackEvent({ action: 'support_click', category: 'monetization', label: `${source}:${label}` });
  };

  const SupportNote = () => (
    <div className="rounded-2xl border border-[#3A352E] bg-[#1C1A16] p-4 sm:p-5">
      <p className="text-sm leading-relaxed text-[#F1EBE2]">{SUPPORT_CONFIG.supportNote}</p>
    </div>
  );

  const UpiCard = () => (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2A1D16] border border-[#5A3A28]">
          <MapPin className="h-4 w-4 text-[#E8936F]" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-[#F6F1E8]">UPI (India)</h3>
          <p className="text-[11px] text-[#C4BDB0]">Google Pay, PhonePe, Paytm, BHIM</p>
        </div>
      </div>
      <p className="text-sm text-[#D8D1C4]">
        Copy the ID below and paste it into your UPI app — you pick which app handles the payment.
      </p>
      <div className="flex items-center justify-between gap-3 rounded-xl border border-[#3A352E] bg-[#100E0C] px-4 py-3.5">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-[#C4BDB0]">UPI ID</p>
          <p className="text-sm font-semibold text-[#F6F1E8] truncate">{SUPPORT_CONFIG.upi.id}</p>
        </div>
        <button
          type="button"
          onClick={() => handleCopy('upi', SUPPORT_CONFIG.upi.id)}
          className="shrink-0 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#5A5348] px-3.5 py-1.5 text-xs font-medium text-[#F6F1E8] hover:border-[#E8936F] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E8936F]"
        >
          {copiedField === 'upi' ? (
            <Check className="h-3.5 w-3.5 text-[#A8C3A0]" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copiedField === 'upi' ? 'Copied' : 'Copy'}
        </button>
      </div>
      <button
        type="button"
        onClick={() => handleCopy('upi_cta', SUPPORT_CONFIG.upi.id)}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl min-h-11 bg-rust-500 hover:bg-rust-600 text-[#FAF8F4] px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8936F]"
      >
        {copiedField === 'upi_cta' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
        {copiedField === 'upi_cta' ? 'UPI ID copied' : 'Copy UPI ID'}
      </button>
    </div>
  );

  const PayPalCard = () => (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#16202E] border border-[#2E4258]">
          <Globe className="h-4 w-4 text-[#9DB8D9]" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-[#F6F1E8]">PayPal (International)</h3>
          <p className="text-[11px] text-[#C4BDB0]">Cards, bank, PayPal balance</p>
        </div>
      </div>
      <p className="text-sm text-[#D8D1C4]">
        Opens PayPal.me in your browser — no email to copy, no QR to scan.
      </p>
      <div className="rounded-xl border border-[#3A352E] bg-[#100E0C] px-4 py-3.5">
        <p className="text-[11px] uppercase tracking-wider text-[#C4BDB0]">PayPal.me</p>
        <p className="mt-0.5 text-sm font-semibold text-[#F6F1E8] truncate">
          paypal.me/{SUPPORT_CONFIG.paypal.handle}
        </p>
      </div>
      <a
        href={SUPPORT_CONFIG.paypal.meUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => handleOpen('paypal_me')}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl min-h-11 bg-[#1D4ED8] hover:bg-[#1E40AF] text-[#FFFFFF] px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9DB8D9]"
      >
        <ExternalLink className="h-4 w-4" />
        Pay on PayPal
      </a>
      <button
        type="button"
        onClick={() => handleCopy('paypal_link', SUPPORT_CONFIG.paypal.meUrl)}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl min-h-11 border border-[#5A5348] bg-[#1C1A16] px-4 py-2.5 text-xs font-medium text-[#F6F1E8] hover:border-[#E8936F] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E8936F]"
      >
        {copiedField === 'paypal_link' ? <Check className="h-3.5 w-3.5 text-[#A8C3A0]" /> : <Copy className="h-3.5 w-3.5" />}
        {copiedField === 'paypal_link' ? 'Link copied' : 'Copy PayPal link'}
      </button>
    </div>
  );

  const NoteCallout = () => (
    <div className="rounded-xl border border-[#3A352E] bg-[#1C1A16] p-4">
      <p className="text-sm font-semibold text-[#F6F1E8] flex items-center gap-2">
        <Mail className="h-4 w-4 text-[#9DB8D9]" />
        Want to send a personal note?
      </p>
      <p className="mt-1 text-xs text-[#D8D1C4] leading-relaxed">
        Add a message in your UPI or PayPal payment note, or email me directly — I read every message
        and reply personally.
      </p>
      <a
        href={SUPPORT_CONFIG.noteMailto()}
        onClick={() => handleOpen('send_note_email')}
        className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-[#E8936F] underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E8936F]"
      >
        Email me a note
        <ExternalLink className="h-3 w-3" />
      </a>
    </div>
  );

  if (layout === 'grid') {
    return (
      <div className="space-y-6">
        <SupportNote />
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#3A352E] bg-[#1C1A16] p-5">
            <UpiCard />
          </div>
          <div className="rounded-2xl border border-[#3A352E] bg-[#1C1A16] p-5">
            <PayPalCard />
          </div>
        </div>
        <NoteCallout />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <SupportNote />
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'upi', label: 'UPI (India)', icon: MapPin },
          { key: 'paypal', label: 'PayPal', icon: Coffee },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8936F] ${
              tab === key
                ? 'bg-rust-500 text-[#FAF8F4] border-rust-500'
                : 'border-[#5A5348] text-[#D8D1C4] hover:border-[#E8936F] hover:text-[#F6F1E8]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>
      <div className="rounded-2xl border border-[#3A352E] bg-[#1C1A16] p-4 sm:p-5">
        {tab === 'upi' ? <UpiCard /> : <PayPalCard />}
      </div>
      <NoteCallout />
    </div>
  );
};

export default SupportPanel;
