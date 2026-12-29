/**
 * DarkNewsletterBlock — THE single dark Weekly subscribe block, one per page.
 * Placement: hub = once after the full listing; detail/article = once at the
 * end of the content column; homepage = its existing slot; Weekly page = hero.
 * Never in the footer, never in a rail. All pages import this component —
 * no local newsletter copies.
 *
 * Subscribe logic is the existing production flow, unchanged: useNewsletter()
 * (POSTs via wordpressApi.subscribeNewsletter — do not point this at an ESP
 * directly), useFormSpamGuard('newsletter') honeypot/rate-limit/duplicate
 * guard, and trackNewsletterSignup(source) on success.
 *
 * Props:
 *   variant     'full'|'compact'  full = hub/homepage block; compact = rail card
 *   kicker      node   default 'Data Stack Weekly'
 *   title       node   default 'One sharp data engineering brief, every Friday.'
 *   description node   default weekly-digest copy (pass null to hide)
 *   source      string analytics source, default 'dark_newsletter_block'
 *                      (e.g. 'tools_hub')
 *   id          string section id (anchor target), optional
 *   className   string wrapper classes
 *
 * Fixed hex colours on purpose: paper/ink tokens swap in dark mode and
 * text-white resolves to ink in this codebase (see primitives.jsx header).
 */
import { useId, useState } from 'react';
import { AlertCircle, CheckCircle, Clock, Loader2, Rss, Send } from 'lucide-react';
import { useNewsletter } from '@/hooks/useWordPress';
import { useFormSpamGuard } from '@/hooks/useFormSpamGuard';
import { trackNewsletterSignup } from '@/utils/analytics';
import { CURRENT_NEWSLETTER_FORM_CONFIG } from '@/newsletter/newsletterFormConfig';

const DarkNewsletterBlock = ({
  variant = 'full',
  kicker = 'Data Stack Weekly',
  title = 'One sharp data engineering brief, every Friday.',
  description = '8–9 production write-ups reviewed, numbers included, vendor hype filtered out. No spam, unsubscribe anytime.',
  source = 'dark_newsletter_block',
  id,
  className = '',
}) => {
  const compact = variant === 'compact';
  const inputId = useId();
  const [email, setEmail] = useState('');
  const { subscribe, loading, error, success, pending, reset } = useNewsletter();
  // E+D+G mix flag OFF: provider resolves to 'custom', i.e. this existing flow.
  const newsletterProvider = CURRENT_NEWSLETTER_FORM_CONFIG.provider;
  const { checkSpam, recordSuccess, cooldownSecs, honeypotProps } = useFormSpamGuard('newsletter');
  const [spamBlock, setSpamBlock] = useState(null); // null | { reason, message }
  const [formatError, setFormatError] = useState(null);
  const statusId = useId();

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormatError('Enter a valid email address.');
      return;
    }
    setFormatError(null);

    const check = checkSpam({ email: email.trim().toLowerCase() });
    if (check.blocked) {
      if (check.reason === 'duplicate') {
        setSpamBlock({
          reason: 'duplicate',
          message: "You're already subscribed with this email! Check your inbox.",
        });
      } else if (check.reason === 'rate_limit') {
        setSpamBlock({ reason: 'rate_limit', message: null });
      }
      // honeypot / too_fast — silent drop
      return;
    }
    setSpamBlock(null);

    const result = await subscribe(email);
    if (result.success) {
      trackNewsletterSignup(source);
      recordSuccess({ email: email.trim().toLowerCase() });
      setEmail('');
      setTimeout(() => reset(), 5000);
    }
  };

  const isBlocked = spamBlock !== null || cooldownSecs > 0;

  const statusMessage = () => {
    if (success) {
      return (
        <p className="inline-flex items-start gap-2 font-medium text-[#A8C3A0]">
          <CheckCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          {pending
            ? 'Almost there: check your inbox (and spam folder) for a confirmation link.'
            : "You're subscribed. New articles will arrive by email."}
        </p>
      );
    }
    if (spamBlock?.reason === 'duplicate') {
      return (
        <p className="mt-3 inline-flex items-start gap-2 text-sm text-[#E2C48F]">
          <CheckCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {spamBlock.message}
        </p>
      );
    }
    if (spamBlock?.reason === 'rate_limit') {
      return (
        <p className="mt-3 inline-flex items-start gap-2 text-sm text-[#E8A87C]">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {cooldownSecs > 0
            ? `Too many attempts — please wait ${cooldownSecs}s before trying again.`
            : 'Too many attempts. Please wait a moment before trying again.'}
        </p>
      );
    }
    if (formatError) {
      return (
        <p id={statusId} role="alert" className="mt-3 inline-flex items-start gap-2 text-sm text-[#E89B8A]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {formatError}
        </p>
      );
    }
    if (error) {
      return (
        <div id={statusId} role="alert" className="mt-3 space-y-1">
          <p className="inline-flex items-start gap-2 text-sm text-[#E89B8A]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {typeof error === 'string' ? error : 'Subscription failed. Please try again.'}
          </p>
          <p className="text-xs text-[#CFC7B8]">
            You can still follow new posts via{' '}
            <a href="/rss.xml" className="text-[#E8A87C] underline-offset-2 hover:underline">
              RSS
            </a>{' '}
            or{' '}
            <a
              href="https://www.linkedin.com/in/sainathreddypogaku/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#E8A87C] underline-offset-2 hover:underline"
            >
              LinkedIn
            </a>
            .
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <section
      id={id}
      data-newsletter-provider={newsletterProvider}
      aria-label="Newsletter signup"
      className={`deh-newsletter rounded-[20px] bg-[#1B1A17] text-[#FAF8F4] ${compact ? 'p-5' : 'p-7 sm:p-10 lg:p-12'} ${className}`}
    >
      <div className={compact ? '' : 'deh-news-grid'}>
      <div className="deh-news-copy">
      {kicker && <p className="kicker" style={{ color: '#E8A87C' }}>{kicker}</p>}
      <h2
        className={`mt-2 font-serif font-semibold leading-tight ${
          compact ? 'text-[22px]' : 'text-3xl sm:text-[34px]'
        }`}
      >
        {title}
      </h2>
      {description && (
        <p className={`mt-3 leading-relaxed text-[#CFC7B8] ${compact ? 'text-sm' : 'max-w-xl text-[17px]'}`}>
          {description}
        </p>
      )}

      </div>
      <div className={`deh-news-form ${compact ? 'mt-4' : 'mt-6 lg:mt-0'}`} aria-live="polite">
        {success ? (
          statusMessage()
        ) : (
          <>
            <form
              onSubmit={handleSubmit}
              noValidate
              className={`flex gap-2.5 ${compact ? 'flex-col' : 'max-w-xl flex-col sm:flex-row'}`}
            >
              {/* Honeypot — hidden from humans, filled by bots */}
              <input {...honeypotProps} />
              <label className="sr-only" htmlFor={inputId}>
                Email address
              </label>
              <input
                id={inputId}
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => { setEmail(event.target.value); setFormatError(null); }}
                aria-invalid={Boolean(formatError || error) || undefined}
                aria-describedby={formatError || error ? statusId : undefined}
                placeholder="you@company.com"
                disabled={loading || isBlocked}
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#45403A] bg-[#2A2721] px-4 py-3 text-[15px] text-[#FAF8F4] placeholder:text-[#8A8274] focus:border-rust-400 focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={loading || isBlocked}
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-rust-500 px-5 py-3 text-[15px] font-semibold text-[#FAF8F4] transition-colors hover:bg-rust-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Subscribing…
                  </>
                ) : cooldownSecs > 0 ? (
                  <>
                    <Clock className="h-4 w-4" aria-hidden="true" />
                    Wait {cooldownSecs}s
                  </>
                ) : (
                  <>
                    Subscribe free
                    <Send className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
            {statusMessage()}
          </>
        )}
      </div>
      {!compact && (
        <p className="mt-5 text-sm text-[#8A8274] lg:col-start-2">
          <a
            href="/rss.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 underline-offset-2 hover:text-[#E8A87C] hover:underline"
          >
            <Rss className="h-4 w-4" aria-hidden="true" />
            Prefer RSS?
          </a>
          {' · '}
          <a
            href="/weekly"
            className="underline-offset-2 hover:text-[#E8A87C] hover:underline"
          >
            Read past issues
          </a>
        </p>
      )}
      </div>
    </section>
  );
};

export default DarkNewsletterBlock;
