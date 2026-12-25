// src/pages/SupportPage.jsx — reader support, distinct from Advertise.
// Sponsorship (companies, labelled placements) lives on /advertise;
// this page is a reader buying the author a coffee via the existing
// verified UPI (India) / PayPal.me (international) routes. No BMC
// checkout link until payout country is confirmed.
import { Link } from 'react-router-dom';
import MetaTags from '@/components/SEO/MetaTags';
import { getBreadcrumbSchema, SITE_CONFIG } from '@/lib/seoConfig';
import SupportPanel from '@/components/Support/SupportPanel';
import CoffeeIcon from '@/components/Support/CoffeeIcon';

const linkClass = 'font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-700 dark:text-rust-300 dark:hover:text-[#E8936F]';

const SupportPage = () => (
  <>
    <MetaTags
      title="Support DataEngineer Hub — Buy Me a Coffee"
      description="Reader support for DataEngineer Hub: buy the author a coffee via UPI in India or PayPal internationally. Separate from sponsorship and advertising."
      keywords="support dataengineer hub, buy me a coffee, upi, paypal"
      type="website"
    />
    <script type="application/ld+json">
      {JSON.stringify(getBreadcrumbSchema([
        { name: 'Home', url: `${SITE_CONFIG.url}/` },
        { name: 'Support', url: `${SITE_CONFIG.url}/support/` },
      ]))}
    </script>
    <div className="px-4 pb-16 pt-10 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-10">
        <header>
          <p className="kicker mb-3">Reader support</p>
          <h1 className="flex items-center gap-3 font-serif text-[40px] font-semibold leading-tight text-ink sm:text-[48px]">
            Buy me a coffee
            <span className="deh-coffee-link text-rust-500"><CoffeeIcon className="h-9 w-9" /></span>
          </h1>
          <p className="mt-4 font-serif text-[19px] leading-relaxed text-ink-body">
            Everything here stays free to read, practise and run. If a guide,
            tool or drill saved you time, you can chip in toward keeping it
            that way — UPI in India, PayPal everywhere else. No account, no
            paywall unlocked, nothing owed either way.
          </p>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">
            This is reader support, not advertising. Companies that want a
            labelled placement belong on{' '}
            <Link to="/advertise" className={linkClass}>Advertise</Link>,
            where every paid placement is labelled and links are sponsored
            nofollow. A coffee buys no placement, link or say in what gets
            written.
          </p>
        </header>
        <section aria-label="Ways to support" className="rounded-2xl border border-[#3A352E] bg-[#161411] p-5 sm:p-7">
          <SupportPanel layout="grid" source="support_page" />
        </section>
        <section aria-labelledby="support-what" className="border-t-2 border-ink pt-4">
          <h2 id="support-what" className="mb-3 font-serif text-2xl font-semibold text-ink">What support does</h2>
          <p className="text-[16px] leading-relaxed text-ink-body">
            It offsets hosting and the time it takes to keep the library
            accurate. It does not change rankings, recommendations or
            corrections — those follow the{' '}
            <Link to="/editorial-standards" className={linkClass}>editorial standards</Link>{' '}
            whoever is paying. Prefer to help another way? Share a page that
            helped you, or send a correction when something is wrong.
          </p>
        </section>
      </div>
    </div>
  </>
);
export default SupportPage;
