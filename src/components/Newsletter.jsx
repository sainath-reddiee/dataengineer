/**
 * Homepage newsletter section. Thin wrapper around the hybrid
 * DarkNewsletterBlock so the subscribe UI/logic is identical everywhere
 * (hubs, detail rails, homepage). Subscribe flow itself lives in
 * DarkNewsletterBlock -> useNewsletter -> wordpressApi.subscribeNewsletter.
 */
import DarkNewsletterBlock from '@/components/hybrid/DarkNewsletterBlock';

const Newsletter = () => (
  <section className="py-14 sm:py-16">
    <div className="container mx-auto px-4 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <DarkNewsletterBlock
          kicker="Data Stack Weekly"
          title="Get the Weekly Data Digest"
          description="New tutorials, tool deep-dives, and data engineering insights delivered to your inbox every week. No spam, unsubscribe anytime."
          source="newsletter_section"
        />
      </div>
    </div>
  </section>
);

export default Newsletter;
