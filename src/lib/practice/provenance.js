export const PENDING_REVIEW_LABEL = 'AI-assisted · pending human review';
export const isPendingHumanReview = (q) =>
  typeof q?.source === 'string' && q.source.startsWith('ai-') && !q.reviewedAt;
export const hasPendingHumanReview = (questions) => (questions || []).some(isPendingHumanReview);
