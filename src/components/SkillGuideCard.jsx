// "Run this with your agent" — end-of-guide card linking the matching free
// Stackpile Agent Skill. Data-driven from src/data/skillGuideCards.js
// (verified guide <-> skill pairs only); renders nothing when the page has
// no verified skill, so it is safe to mount on every detail template.
// In-flow block at the end of the guide, before the one newsletter block —
// never sticky/floating, never covers prose. Stackpile is the owner's own
// site: follow link (rel="noopener" only), per the guest-link exemption.
// SSG twin: renderSkillCardHtml() in the data file, injected by
// scripts/generateStaticPagesIncremental.js before the newsletter aside.
import { skillCardForPath, SKILL_CARD_EYEBROW, SKILL_CARD_CTA, SKILL_CARD_NOTE } from '@/data/skillGuideCards';

export default function SkillGuideCard({ path, className = '' }) {
  const card = skillCardForPath(path);
  if (!card) return null;
  return (
    <aside
      data-deh-skill-card={card.skill}
      aria-label={`${SKILL_CARD_EYEBROW}: ${card.title}`}
      className={`box-border max-w-[784px] rounded-xl border border-paper-500 border-l-4 border-l-rust-500 bg-paper-50 p-5 text-ink ${className}`}
    >
      <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-rust-500">
        {SKILL_CARD_EYEBROW}
      </p>
      <p className="mt-2 font-serif text-[22px] font-semibold leading-snug text-ink">
        {card.title}
      </p>
      <span className="mt-2 inline-block max-w-full rounded-full border border-paper-500 bg-paper-100 px-2.5 py-0.5 font-mono text-[12px] text-ink-muted [overflow-wrap:anywhere]">
        {card.skill}
      </span>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-body [overflow-wrap:anywhere]">
        {card.blurb}
      </p>
      <p className="mt-2 text-[13.5px] leading-relaxed text-ink-muted">
        {SKILL_CARD_NOTE}
      </p>
      <a
        href={card.skillUrl}
        rel="noopener"
        className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center rounded-lg bg-rust-500 px-5 py-3 text-[15px] font-bold text-paper-50 transition-colors hover:bg-rust-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rust-600 sm:w-auto"
      >
        {SKILL_CARD_CTA} {'\u2192'}
      </a>
    </aside>
  );
}
