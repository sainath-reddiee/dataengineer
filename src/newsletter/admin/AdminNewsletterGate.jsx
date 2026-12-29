/**
 * AdminNewsletterGate.jsx — DataEngineer Hub newsletter approval gate
 * Agent 5/6 · 29 Dec 2026 · FLAG OFF · NO SEND
 *
 * Source spec: ~/workspace/newsletter-mix-2026-12-29/QA-and-sending-spec.md
 *   §2.4 approval gate (core build), §2.5 segmentation/dedupe,
 *   §2.6 coalescing + caps (banner when >5), §2.3 migration context.
 * Shared system: ~/workspace/newsletter-mix-2026-12-29/SHARED-SYSTEM.md
 *   (cream #FAF6EF, paper #FFFDF8, ink #221C15, muted #6F6455,
 *    rust #B5502A, petrol #17494D, gold #C98A2D, line #E7DCC9;
 *    Georgia display, system sans body, ui-monospace labels only.
 *    Gold is never small text on cream/paper — spec §1.2 contrast.)
 *
 * WHAT THIS IS
 * The smallest admin surface that enforces "publishing creates a candidate,
 * never a send" (spec §2.4). It lists pending candidates, shows a rendered
 * preview (desktop/phone), segment counts, coalescing state, and exactly
 * four decisions per candidate: Send now / Add to Friday / Both / Skip.
 * No decision here sends anything by itself: `onDecision` hands the choice
 * to the integrator's API, which owns queue build, dispatch re-filter,
 * send ledger and the provider call. This component contains no fetch,
 * no provider SDK and no secret.
 *
 * PRIVATE / ADMIN ONLY — NON-NEGOTIABLE
 * - Mount ONLY behind the site's EXISTING admin authentication (the
 *   WeeklyDigestPage precedent, spec §2.4). Do not build a new login,
 *   do not mount on any public route, do not link it from public pages.
 * - Authentication/authorisation is enforced server-side BEFORE this
 *   component renders; this component is not a security boundary.
 * - The admin route must send `X-Robots-Tag: noindex, nofollow, noarchive`
 *   and a matching robots meta (see ADMIN_ROUTE_META). A component cannot
 *   set response headers — the integrator wires that at the route.
 *
 * FLAG OFF = NOTHING
 * `enabled` defaults to false and the component renders null: no list, no
 * preview, no sample data, no network. Turning the mix on is a separate,
 * owner-approved step (see INTEGRATION.md); this file ships dark.
 *
 * NO FAKE DATA
 * Every count/title/preview comes from props (the API contract below).
 * Missing segment counts disable the decision buttons (fail-closed) rather
 * than showing an invented number. The only sample rows in this file live
 * in this file; production routes pass real candidates only.
 *
 * ---------------------------------------------------------------------------
 * PROPS / API CONTRACT (integrator implements the API; shapes are normative)
 * ---------------------------------------------------------------------------
 * enabled?: boolean = false
 *   Master flag. False => render null.
 *
 * candidates?: Candidate[] = []
 *   Candidate = {
 *     id: string,                       // stable candidate id
 *     kind: 'article' | 'weekly-issue',
 *     title: string,
 *     subject: string,                  // exact subject line to approve
 *     preheader: string,                // exact preheader to approve
 *     topics: string[],                 // e.g. ['snowflake','dbt']; [] = all
 *     source: 'wp' | 'seed',            // publish path (spec §2.4)
 *     createdAt: string,                // ISO 8601
 *     status: 'pending' | 'approved_send' | 'approved_friday'
 *           | 'approved_both' | 'skipped' | 'queued' | 'sent' | 'failed',
 *     previewUrl: string,               // authenticated same-origin URL that
 *                                       // renders the final email HTML.
 *                                       // Preferred over previewHtml.
 *     previewHtml?: string,             // fallback only; server-sanitised,
 *                                       // final email HTML (no preview chrome)
 *     segmentCounts: {                  // REQUIRED for decisions; null = unknown
 *       everyArticle: number,           // topic-matched, confirmed, not
 *       both: number,                   //   suppressed, not already in the
 *                                       //   send ledger for this article
 *       weeklyOnlyExcluded: number,     // weekly-only readers who will NOT
 *                                       //   get this article alert (proof of
 *                                       //   the §2.5 hard promise)
 *     } | null,
 *     sponsorState?: 'none' | 'booked' | 'house',
 *     capNote?: string,                 // e.g. overflow-rolls-to-Friday note
 *     failureReason?: string,           // when status === 'failed'
 *   }
 *   Eligible article-alert recipients = everyArticle + both. The API owns
 *   topic matching, suppression and ledger exclusion; the UI only displays.
 *
 * coalescing?: {
 *   approvedInWindow: number,  // article candidates approved in the window
 *   windowHours?: number = 4,  // spec §2.6 coalesce window (owner-tunable)
 *   threshold?: number = 5,    // > threshold => banner + Friday default
 * }
 *   When approvedInWindow > threshold the banner shows and "Send now"
 *   additionally requires the explicit override confirmation (§2.6).
 *   If omitted, the count is derived from candidates in an approved state.
 *
 * loading?: boolean, error?: string | null, onRetry?: () => void
 *   List states. Error shows a retry button; empty shows an empty state.
 *
 * busyCandidateId?: string | null
 *   Candidate whose decision is in flight; its buttons disable.
 *
 * onDecision?: (candidateId: string,
 *               decision: 'send-now' | 'add-to-friday' | 'both' | 'skip',
 *               meta: { coalescingOverride: boolean }) => void
 *   Called once per confirmed decision. The API must: record the transition
 *   (timestamp + actor=owner), write/check the send ledger at queue build,
 *   re-filter weekly-only at dispatch and abort fail-closed if one is
 *   present in an article blast (spec §2.5). "Send now"/"Both" are
 *   two-step in this UI (arm, then confirm) so a stray click cannot send.
 */

import { useMemo, useState } from 'react';


const STATUS_LABELS = Object.freeze({
  pending: 'Pending decision',
  approved_send: 'Approved — send now',
  approved_friday: 'Approved — Friday Weekly',
  approved_both: 'Approved — send now + Friday',
  skipped: 'Skipped',
  queued: 'Queued',
  sent: 'Sent',
  failed: 'Failed',
});

const APPROVED_STATUSES = new Set([
  'approved_send',
  'approved_friday',
  'approved_both',
  'queued',
]);

// Shared-system palette (SHARED-SYSTEM.md). Gold is decorative here only.
const C = Object.freeze({
  cream: '#FAF6EF',
  paper: '#FFFDF8',
  ink: '#221C15',
  muted: '#6F6455',
  rust: '#B5502A',
  rustDark: '#8F3C1E',
  petrol: '#17494D',
  line: '#E7DCC9',
});

const styles = {
  root: {
    background: C.cream,
    color: C.ink,
    fontFamily: '-apple-system, "Segoe UI", Roboto, sans-serif',
    padding: '24px 16px 48px',
    boxSizing: 'border-box',
  },
  inner: { maxWidth: 1080, margin: '0 auto' },
  eyebrow: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: 11,
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    color: C.rust,
    margin: '0 0 6px',
  },
  h1: {
    fontFamily: 'Georgia, "Times New Roman", serif',
    fontSize: 28,
    lineHeight: 1.2,
    margin: '0 0 8px',
  },
  lede: { color: C.muted, fontSize: 15, lineHeight: 1.55, margin: '0 0 20px', maxWidth: 720 },
  banner: {
    background: C.paper,
    border: `1px solid ${C.rust}`,
    borderLeft: `4px solid ${C.rust}`,
    borderRadius: 8,
    padding: '14px 16px',
    margin: '0 0 20px',
    fontSize: 15,
    lineHeight: 1.55,
  },
  card: {
    background: C.paper,
    border: `1px solid ${C.line}`,
    borderRadius: 10,
    padding: 20,
    margin: '0 0 20px',
  },
  cardTitle: {
    fontFamily: 'Georgia, "Times New Roman", serif',
    fontSize: 20,
    lineHeight: 1.3,
    margin: '0 0 6px',
  },
  meta: { color: C.muted, fontSize: 13, lineHeight: 1.6, margin: '0 0 12px' },
  label: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: 11,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: C.muted,
  },
  counts: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px 28px',
    borderTop: `1px solid ${C.line}`,
    borderBottom: `1px solid ${C.line}`,
    padding: '12px 0',
    margin: '0 0 16px',
    fontSize: 15,
  },
  countNumber: { fontWeight: 700, fontVariantNumeric: 'tabular-nums' },
  toggleRow: { display: 'flex', gap: 8, margin: '0 0 10px' },
  previewWrap: {
    background: C.cream,
    border: `1px solid ${C.line}`,
    borderRadius: 8,
    padding: 12,
    overflowX: 'auto',
    margin: '0 0 16px',
  },
  decisions: { display: 'flex', flexWrap: 'wrap', gap: 10 },
  confirmBox: {
    border: `1px solid ${C.rust}`,
    borderRadius: 8,
    padding: '14px 16px',
    marginTop: 14,
    fontSize: 15,
    lineHeight: 1.55,
  },
  stateBox: {
    background: C.paper,
    border: `1px solid ${C.line}`,
    borderRadius: 10,
    padding: 24,
    fontSize: 15,
    lineHeight: 1.6,
  },
};

function buttonStyle(variant, disabled) {
  const base = {
    minHeight: 44, // tap target (spec §1.2)
    padding: '10px 18px',
    borderRadius: 8,
    fontSize: 15,
    fontWeight: 600,
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.55 : 1,
    border: `1px solid ${C.line}`,
    background: C.paper,
    color: C.ink,
  };
  if (variant === 'primary') {
    return { ...base, background: C.rust, borderColor: C.rustDark, color: '#FFFDF8' };
  }
  if (variant === 'petrol') {
    return { ...base, background: C.petrol, borderColor: C.petrol, color: '#FFFDF8' };
  }
  if (variant === 'toggle-on') {
    return { ...base, background: C.petrol, borderColor: C.petrol, color: '#FFFDF8', minHeight: 40 };
  }
  if (variant === 'toggle-off') {
    return { ...base, minHeight: 40 };
  }
  return base;
}

function isValidCount(value) {
  return Number.isInteger(value) && value >= 0;
}

function hasUsableCounts(candidate) {
  const counts = candidate && candidate.segmentCounts;
  return Boolean(
    counts &&
      isValidCount(counts.everyArticle) &&
      isValidCount(counts.both) &&
      isValidCount(counts.weeklyOnlyExcluded),
  );
}

function CandidateCard({
  candidate,
  coalescingOverThreshold,
  busy,
  onDecision,
}) {
  const [previewWidth, setPreviewWidth] = useState('desktop');
  const [armedDecision, setArmedDecision] = useState(null);
  const [overrideChecked, setOverrideChecked] = useState(false);

  const countsKnown = hasUsableCounts(candidate);
  const eligible = countsKnown
    ? candidate.segmentCounts.everyArticle + candidate.segmentCounts.both
    : null;
  const isPending = candidate.status === 'pending';
  const decisionsDisabled = !isPending || busy || !countsKnown;
  const needsOverride =
    coalescingOverThreshold &&
    (armedDecision === 'send-now' || armedDecision === 'both');
  const confirmDisabled = busy || (needsOverride && !overrideChecked);

  const previewTitle = `Email preview: ${candidate.title} (${previewWidth})`;
  const frameWidth = previewWidth === 'phone' ? 390 : 600;

  function confirmDecision() {
    if (!armedDecision || confirmDisabled) return;
    onDecision(candidate.id, armedDecision, {
      coalescingOverride: needsOverride ? overrideChecked : false,
    });
    setArmedDecision(null);
    setOverrideChecked(false);
  }

  return (
    <article style={styles.card} aria-labelledby={`ang-title-${candidate.id}`}>
      <p style={styles.eyebrow}>
        {candidate.kind === 'weekly-issue' ? 'Friday Weekly' : 'New guide'}
        {' · '}
        {STATUS_LABELS[candidate.status] || candidate.status}
      </p>
      <h2 id={`ang-title-${candidate.id}`} style={styles.cardTitle}>
        {candidate.title}
      </h2>
      <p style={styles.meta}>
        <span style={styles.label}>Subject</span> {candidate.subject}
        <br />
        <span style={styles.label}>Preheader</span> {candidate.preheader}
        <br />
        <span style={styles.label}>Topics</span>{' '}
        {candidate.topics && candidate.topics.length > 0
          ? candidate.topics.join(', ')
          : 'All topics'}
        {' · '}
        <span style={styles.label}>Source</span> {candidate.source}
        {' · '}
        <span style={styles.label}>Created</span> {candidate.createdAt}
        {candidate.sponsorState ? (
          <>
            {' · '}
            <span style={styles.label}>Sponsor slot</span> {candidate.sponsorState}
          </>
        ) : null}
      </p>

      {countsKnown ? (
        <div style={styles.counts} aria-label="Recipient counts by segment">
          <span>
            <span style={styles.countNumber}>{eligible}</span> article-alert
            recipients
          </span>
          <span>
            Every article{' '}
            <span style={styles.countNumber}>
              {candidate.segmentCounts.everyArticle}
            </span>
          </span>
          <span>
            Both{' '}
            <span style={styles.countNumber}>{candidate.segmentCounts.both}</span>
          </span>
          <span>
            Weekly-only excluded{' '}
            <span style={styles.countNumber}>
              {candidate.segmentCounts.weeklyOnlyExcluded}
            </span>
          </span>
        </div>
      ) : (
        <p role="alert" style={{ ...styles.banner, margin: '0 0 16px' }}>
          Segment counts are unavailable for this candidate, so decisions are
          disabled. No count is guessed: reload once the API returns verified
          counts (topic-matched, confirmed, not suppressed, not already sent).
        </p>
      )}

      {candidate.capNote ? <p style={styles.meta}>{candidate.capNote}</p> : null}
      {candidate.status === 'failed' && candidate.failureReason ? (
        <p role="alert" style={{ ...styles.banner, margin: '0 0 16px' }}>
          Send failed: {candidate.failureReason} Check the send ledger before
          any retry — a retry must never re-email someone already sent.
        </p>
      ) : null}

      <div style={styles.toggleRow} role="group" aria-label="Preview width">
        <button
          type="button"
          aria-pressed={previewWidth === 'desktop'}
          style={buttonStyle(previewWidth === 'desktop' ? 'toggle-on' : 'toggle-off', false)}
          onClick={() => setPreviewWidth('desktop')}
        >
          Desktop preview
        </button>
        <button
          type="button"
          aria-pressed={previewWidth === 'phone'}
          style={buttonStyle(previewWidth === 'phone' ? 'toggle-on' : 'toggle-off', false)}
          onClick={() => setPreviewWidth('phone')}
        >
          Phone preview
        </button>
      </div>

      <div style={styles.previewWrap}>
        {candidate.previewUrl || candidate.previewHtml ? (
          <iframe
            title={previewTitle}
            // Scripts/forms/popups/top-navigation blocked: a preview must
            // never execute or navigate the admin page.
            sandbox=""
            {...(candidate.previewUrl
              ? { src: candidate.previewUrl }
              : { srcDoc: candidate.previewHtml })}
            style={{
              display: 'block',
              width: frameWidth,
              maxWidth: '100%',
              height: 640,
              margin: '0 auto',
              border: `1px solid ${C.line}`,
              background: '#FFFFFF',
            }}
          />
        ) : (
          <p style={{ margin: 0, color: C.muted }}>
            No preview available. Decisions stay disabled until the final
            rendered email can be previewed — no preview approval, no send.
          </p>
        )}
      </div>

      {isPending ? (
        <>
          <div
            style={styles.decisions}
            role="group"
            aria-label={`Decision for ${candidate.title}`}
          >
            <button
              type="button"
              disabled={decisionsDisabled || !(candidate.previewUrl || candidate.previewHtml)}
              style={buttonStyle('primary', decisionsDisabled)}
              onClick={() => setArmedDecision('send-now')}
            >
              Send now
            </button>
            <button
              type="button"
              disabled={decisionsDisabled || !(candidate.previewUrl || candidate.previewHtml)}
              style={buttonStyle('petrol', decisionsDisabled)}
              onClick={() => setArmedDecision('add-to-friday')}
            >
              Add to Friday
            </button>
            <button
              type="button"
              disabled={decisionsDisabled || !(candidate.previewUrl || candidate.previewHtml)}
              style={buttonStyle('default', decisionsDisabled)}
              onClick={() => setArmedDecision('both')}
            >
              Both
            </button>
            <button
              type="button"
              disabled={busy}
              style={buttonStyle('default', busy)}
              onClick={() => setArmedDecision('skip')}
            >
              Skip
            </button>
          </div>

          {armedDecision ? (
            <div style={styles.confirmBox} role="group" aria-label="Confirm decision">
              <p style={{ margin: '0 0 12px' }}>
                {armedDecision === 'send-now' &&
                  `Send “${candidate.title}” now to ${eligible} article-alert recipients? Weekly-only readers (${candidate.segmentCounts.weeklyOnlyExcluded}) will not receive it.`}
                {armedDecision === 'add-to-friday' &&
                  `Add “${candidate.title}” to the Friday Weekly instead of sending now? The Friday issue still needs its own approval before it sends.`}
                {armedDecision === 'both' &&
                  `Send “${candidate.title}” now to ${eligible} article-alert recipients and include it in Friday? Readers who get the alert see only a one-line “also this week” link in the Weekly, never the full card twice.`}
                {armedDecision === 'skip' &&
                  `Skip “${candidate.title}”? No email is sent for this candidate.`}
              </p>
              {needsOverride ? (
                <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', margin: '0 0 12px' }}>
                  <input
                    type="checkbox"
                    checked={overrideChecked}
                    onChange={(event) => setOverrideChecked(event.target.checked)}
                    style={{ marginTop: 4, width: 18, height: 18 }}
                  />
                  <span>
                    Override the coalescing default. More than the threshold of
                    articles is already approved in this window; the default
                    is one coalesced email / the Friday digest, not another
                    separate send.
                  </span>
                </label>
              ) : null}
              <div style={styles.decisions}>
                <button
                  type="button"
                  disabled={confirmDisabled}
                  style={buttonStyle('primary', confirmDisabled)}
                  onClick={confirmDecision}
                >
                  {busy ? 'Working…' : 'Confirm'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  style={buttonStyle('default', busy)}
                  onClick={() => {
                    setArmedDecision(null);
                    setOverrideChecked(false);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <p style={styles.meta} role="status">
          {STATUS_LABELS[candidate.status] || candidate.status}. Decisions are
          closed for this candidate; the send ledger is the record of who was
          emailed.
        </p>
      )}
    </article>
  );
}

export default function AdminNewsletterGate({
  enabled = false,
  candidates = [],
  coalescing,
  loading = false,
  error = null,
  onRetry,
  busyCandidateId = null,
  onDecision = () => {},
}) {
  const windowHours =
    coalescing && Number.isFinite(coalescing.windowHours)
      ? coalescing.windowHours
      : 4;
  const threshold =
    coalescing && Number.isFinite(coalescing.threshold) ? coalescing.threshold : 5;

  const approvedInWindow = useMemo(() => {
    if (coalescing && Number.isInteger(coalescing.approvedInWindow)) {
      return coalescing.approvedInWindow;
    }
    return candidates.filter(
      (candidate) =>
        candidate.kind === 'article' && APPROVED_STATUSES.has(candidate.status),
    ).length;
  }, [candidates, coalescing]);

  // Flag OFF: render nothing at all — no list, no sample data, no chrome.
  if (!enabled) return null;

  const overThreshold = approvedInWindow > threshold;
  const pendingCount = candidates.filter(
    (candidate) => candidate.status === 'pending',
  ).length;

  return (
    <main style={styles.root}>
      {/* Scoped focus ring: keyboard users must always see where they are. */}
      <style>{`
        .ang-root button:focus-visible, .ang-root input:focus-visible {
          outline: 3px solid ${C.petrol};
          outline-offset: 2px;
        }
        @media (max-width: 640px) {
          .ang-root { padding: 16px 10px 40px; }
        }
      `}</style>
      <div className="ang-root" style={styles.inner}>
        <p style={styles.eyebrow}>Admin · Private · Noindex</p>
        <h1 style={styles.h1}>Newsletter approval gate</h1>
        <p style={styles.lede}>
          Publishing creates a candidate, never a send. Nothing below emails
          anyone until you pick Send now, Add to Friday, Both or Skip — and
          the Friday Weekly needs its own approval too. Weekly-only readers
          never receive article alerts.
        </p>

        {overThreshold ? (
          <div style={styles.banner} role="alert">
            <strong>
              {approvedInWindow} articles approved in the last {windowHours}{' '}
              hours.
            </strong>{' '}
            That is over the coalescing threshold of {threshold}: approved
            articles merge into one coalesced email per subscriber, and new
            candidates default to <strong>Add to Friday</strong>. Send now /
            Both remain available only with the explicit override on the
            confirmation step. Caps still apply: at most 1 article alert per
            day and 3 per week per subscriber; overflow rolls to Friday.
          </div>
        ) : null}

        {loading ? (
          <div style={styles.stateBox} role="status" aria-live="polite">
            Loading candidates…
          </div>
        ) : error ? (
          <div style={styles.stateBox} role="alert">
            <p style={{ margin: '0 0 14px' }}>
              Candidates could not be loaded: {error} Nothing has been sent.
            </p>
            {onRetry ? (
              <button
                type="button"
                style={buttonStyle('petrol', false)}
                onClick={onRetry}
              >
                Retry
              </button>
            ) : null}
          </div>
        ) : candidates.length === 0 ? (
          <div style={styles.stateBox} role="status">
            No newsletter candidates. Publishing an article or assembling a
            Friday issue will create one here for approval — it will not send
            anything by itself.
          </div>
        ) : (
          <>
            <p style={styles.meta} role="status">
              {pendingCount} pending decision{pendingCount === 1 ? '' : 's'} ·{' '}
              {candidates.length} candidate{candidates.length === 1 ? '' : 's'}{' '}
              shown
            </p>
            {candidates.map((candidate) => (
              <CandidateCard
                key={candidate.id}
                candidate={candidate}
                coalescingOverThreshold={overThreshold}
                busy={busyCandidateId === candidate.id}
                onDecision={onDecision}
              />
            ))}
          </>
        )}
      </div>
    </main>
  );
}
