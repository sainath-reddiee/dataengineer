// Private admin page (AdminLayout auth + noindex). Flag OFF: the gate
// component renders null and no candidate data exists. Turning the mix on
// is a separate owner-approved cutover (docs/newsletter-owner-runbook.md).
import AdminNewsletterGate from '@/newsletter/admin/AdminNewsletterGate';
import { NEWSLETTER_MIX_ENABLED } from '@/newsletter/newsletterFormConfig';

export default function NewsletterGatePage() {
  if (!NEWSLETTER_MIX_ENABLED) {
    return (
      <main className="p-6">
        <h1 className="font-serif text-2xl font-semibold">Newsletter gate</h1>
        <p className="mt-2 text-sm">
          The E+D+G email system is installed but switched off. Publishing sends
          nothing new; the current subscribe flow is unchanged. Cutover follows
          the owner runbook (Jetpack send-to-nobody, Buttondown, DNS) before
          this flag is ever turned on.
        </p>
      </main>
    );
  }
  return <AdminNewsletterGate enabled candidates={[]} />;
}
