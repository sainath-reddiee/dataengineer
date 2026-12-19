/**
 * VerdictHero — direction C dark verdict block for compare detail pages.
 * Renders the page H1 (ink, above the dark card) plus the dark verdict card,
 * matching c-index-detail mock. Set `hideTitle` if the page renders its own H1.
 *
 * Props:
 *   kicker      node   e.g. 'Compare · Warehousing'
 *   title       node   H1 content, e.g. 'Snowflake vs DuckDB'
 *   hideTitle   bool   render only kicker + dark card
 *   verdictLabel string  default 'The verdict'
 *   verdict     node   one/two-sentence verdict, set in large serif
 *   contenders  [{name, tagline?, href?}]  optional two-up split under the
 *               verdict (hairline divider), e.g. pick-A / pick-B summaries
 *   meta        [{label, value}]  mono meta row under the card (read time,
 *               updated, category…)
 *   children    node   extra content inside the dark card, under contenders
 *   className   string
 *
 * Fixed hex colours: dark block must stay dark in both themes (see
 * primitives.jsx header).
 */
import { HybridLink, Kicker } from './primitives.jsx';

const VerdictHero = ({
  kicker,
  title,
  hideTitle = false,
  verdictLabel = 'The verdict',
  verdict,
  contenders,
  meta,
  children,
  className = '',
}) => (
  <div className={className}>
    {kicker && <Kicker>{kicker}</Kicker>}
    {!hideTitle && title && (
      <h1 className="mt-3 font-serif text-4xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-5xl">
        {title}
      </h1>
    )}
    <section
      aria-label={verdictLabel}
      className="mt-7 rounded-[20px] bg-[#1B1A17] p-6 text-[#FAF8F4] sm:p-8"
    >
      <p className="kicker">{verdictLabel}</p>
      {verdict && (
        <p className="mt-3 font-serif text-[22px] leading-snug sm:text-[26px]">{verdict}</p>
      )}
      {contenders?.length > 0 && (
        <div className="mt-6 grid gap-5 border-t border-[#45403A] pt-6 sm:grid-cols-2 sm:gap-0">
          {contenders.map((contender, index) => (
            <div
              key={contender.name}
              className={index > 0 ? 'sm:border-l sm:border-[#45403A] sm:pl-6' : 'sm:pr-6'}
            >
              <p className="font-serif text-xl font-semibold">
                {contender.href ? (
                  <HybridLink
                    href={contender.href}
                    className="underline-offset-4 hover:text-[#E8A87C] hover:underline"
                  >
                    {contender.name}
                  </HybridLink>
                ) : (
                  contender.name
                )}
              </p>
              {contender.tagline && (
                <p className="mt-1.5 leading-relaxed text-[#CFC7B8]">{contender.tagline}</p>
              )}
            </div>
          ))}
        </div>
      )}
      {children}
    </section>
    {meta?.length > 0 && (
      <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2">
        {meta.map((item) => (
          <div key={item.label} className="flex items-baseline gap-2">
            <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-faint">
              {item.label}
            </dt>
            <dd className="text-sm font-medium text-ink-soft">{item.value}</dd>
          </div>
        ))}
      </dl>
    )}
  </div>
);

export default VerdictHero;
