// src/pages/PlainEnglishPage.jsx — Technical Dictionary dictionary (28 Dec 2026).
// Design A "Cream cute cards" (Sainath's pick) + diagram-v2 mix: dotted
// cream ground, chunky ink-bordered pastel cards with hard shadows and a
// sticker kicker on the hub; term pages open with the cute hero
// illustration and carry the calmer editorial diagram lower down.
// Original DataEngineer Hub layout/branding/shelves throughout.
// Canonical split: Glossary = definition, Concepts = production decision,
// Technical Dictionary = analogy first, jargon last. Only live terms (tldr +
// analogy written) get pages/links; planned terms render as shelf chips.
// Data: src/data/plainEnglish.json, synced from technical-dictionary-terms.json
// (slug,title,shelf,tldr,analogy,howItWorks,deExample,confusion,goDeeper)
// by scripts/syncPlainEnglish.js; normalised via @/lib/plainEnglish.
import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, ArrowRight, ChevronRight, Search, Sparkles, X } from 'lucide-react';
import data from '@/data/plainEnglish.json';
import {
  normaliseTechnicalDictionaryData, technicalDictionaryShelfName, technicalDictionaryText,
  technicalDictionaryOgImage, technicalDictionaryHubOgImage,
  TECHNICAL_DICTIONARY_PASTELS,
} from '@/lib/plainEnglish';
import { DarkNewsletterBlock } from '@/components/hybrid';
import { SITE_CONFIG } from '@/lib/seoConfig';

const { shelves, terms, liveTerms } = normaliseTechnicalDictionaryData(data);
const shelfName = (id) => technicalDictionaryShelfName(shelves, id);
const pastel = (i) => TECHNICAL_DICTIONARY_PASTELS[i % TECHNICAL_DICTIONARY_PASTELS.length];

// Cream-cute identity (design A): dotted cream, brown ink, rust accent.
const CREAM_BG = {
  backgroundColor: '#fff6e8',
  backgroundImage: 'radial-gradient(#f3dfc2 1.6px, transparent 1.7px)',
  backgroundSize: '26px 26px',
  color: '#3b2314',
};
const INK_BORDER = '2.5px solid #3b2314';
// Image sizes = actual rendered slot (28 Dec 2026 perf audit): the old
// 90vw/45vw/400px (hub) and 92vw/720px (hero) overstated the slot by
// 20-43%, so retina phones downloaded the 960w/1200w hero for a ~285px
// thumbnail. Bands cover BOTH the SSG shell geometry (.pe-wrap 1120px,
// grid 700/1024) and the React geometry (deh-frame 1400px, grid 640/1024),
// taking the wider of the two so the variant picked on SSG paint is the
// one React reuses after mount. Keep identical to the SSG constants in
// scripts/generateStaticPagesIncremental.js — preload imagesizes must
// match the hero img sizes exactly or the browser downloads twice.
const HUB_IMG_SIZES = '(max-width: 699px) calc(100vw - 100px), (max-width: 1023px) calc(50vw - 100px), (max-width: 1120px) calc(33.333vw - 98px), (max-width: 1399px) calc(33.333vw - 112px), 356px';
const HERO_IMG_SIZES = '(max-width: 639px) calc(100vw - 92px), (max-width: 807px) calc(100vw - 108px), 700px';
const HARD_SHADOW = '5px 5px 0 #3b2314';

function Meta({ title, description, path, ogImage, preloadImageSrcSet }) {
  const canonical = `${SITE_CONFIG.url}${path}`;
  // Per-term 1200w hero (technicalDictionaryOgImage); generic site card
  // when a term has no verified hero. SSG shell emits the identical tags.
  const image = ogImage ? `${SITE_CONFIG.url}${ogImage.path}` : SITE_CONFIG.ogImage.url;
  const imageWidth = ogImage ? ogImage.width : SITE_CONFIG.ogImage.width;
  const imageHeight = ogImage ? ogImage.height : SITE_CONFIG.ogImage.height;
  const imageAlt = ogImage ? ogImage.alt : 'DataEngineer Hub — Data Engineering Tutorials';
  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonical} />
      <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
      <meta property="og:type" content="website" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={image} />
      <meta property="og:image:width" content={imageWidth} />
      <meta property="og:image:height" content={imageHeight} />
      <meta property="og:image:alt" content={imageAlt} />
      <meta property="og:site_name" content={SITE_CONFIG.name} />
      <meta property="og:locale" content="en_US" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />
      <meta name="twitter:image:alt" content={imageAlt} />
      {preloadImageSrcSet ? (
        <link rel="preload" as="image" imagesrcset={preloadImageSrcSet}
          imagesizes={HERO_IMG_SIZES} fetchPriority="high" />
      ) : null}
    </Helmet>
  );
}

function Sticker({ children, rotate = '-2deg' }) {
  return (
    <span className="inline-block rounded-full px-4 py-2 text-xs font-extrabold uppercase tracking-[0.14em]"
      style={{ backgroundColor: '#fffdf6', color: '#3b2314', border: '2px solid #3b2314', boxShadow: '3px 3px 0 #3b2314', transform: `rotate(${rotate})` }}>
      {children}
    </span>
  );
}

function Body({ value, className = '' }) {
  if (!value) return null;
  const paras = Array.isArray(value) ? value : [value];
  return paras.map((p, i) => (
    <p key={i} className={`text-[17px] leading-relaxed ${i ? 'mt-3' : ''} ${className}`}
      style={{ color: '#4a3222' }}>{p}</p>
  ));
}

function Breadcrumb({ current }) {
  return (
    <nav className="flex flex-wrap items-center gap-2 text-sm font-semibold" aria-label="Breadcrumb">
      <Link to="/" className="inline-flex min-h-11 items-center hover:text-[#c4532a]">Home</Link>
      <ChevronRight className="h-4 w-4" style={{ color: '#8a6a52' }} />
      {current ? (
        <>
          <Link to="/technical-dictionary" className="inline-flex min-h-11 items-center hover:text-[#c4532a]">Technical Dictionary</Link>
          <ChevronRight className="h-4 w-4" style={{ color: '#8a6a52' }} />
          <span className="text-[#c4532a]" aria-current="page">{current}</span>
        </>
      ) : <span className="text-[#c4532a]" aria-current="page">Technical Dictionary</span>}
    </nav>
  );
}

export function TechnicalDictionaryHubPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const shelf = params.get('shelf') || '';
  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };
  const filtered = useMemo(() => terms.filter((t) =>
    (!shelf || t.shelf === shelf) &&
    (!query.trim() || `${t.title} ${t.aliases.join(' ')} ${technicalDictionaryText(t.tldr)} ${shelfName(t.shelf)}`
      .toLowerCase().includes(query.trim().toLowerCase()))), [query, shelf]);
  const liveAll = terms.filter((t) => t.live);
  const live = filtered.filter((t) => t.live);
  const planned = filtered.filter((t) => !t.live);

  return (
    <>
      <Meta title="Technical Dictionary Tech Dictionary — DataEngineer Hub"
        description="Tech words explained like a friend would: an everyday analogy first, one real-life example, and where to go deeper. API, MCP, agents, cloud and more."
        path="/technical-dictionary/" ogImage={technicalDictionaryHubOgImage(liveTerms)} />
      <div className="min-h-screen" style={CREAM_BG}>
        <div className="mx-auto deh-frame px-4 pt-4 sm:px-6"><Breadcrumb /></div>

        <header className="mx-auto deh-frame px-4 pb-8 pt-8 text-center sm:px-6 sm:pt-12">
          <Sticker>✿ The friendly dictionary ✿</Sticker>
          <h1 className="mx-auto mt-6 max-w-3xl text-[42px] font-extrabold leading-[1.02] tracking-tight sm:text-6xl">
            Big tech words,<br /><span className="text-[#c4532a]">explained simply.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed" style={{ color: '#6b4a33' }}>
            No jargon first, no 40-tab rabbit holes. Every scary-sounding data
            &amp; AI word, explained like a friend would — with a picture, an
            analogy, and where you will actually meet it at work.
          </p>
          <div className="relative mx-auto mt-8 max-w-2xl text-left">
            <Search className="pointer-events-none absolute left-6 top-1/2 h-5 w-5 -translate-y-1/2" style={{ color: '#8a6a52' }} />
            <label htmlFor="technical-dictionary-search" className="sr-only">Search plain-English terms</label>
            <input id="technical-dictionary-search" type="search" value={query}
              onChange={(e) => setParam('q', e.target.value)}
              placeholder="Try “API”, “pipeline”, “token”…"
              className="min-h-[60px] w-full rounded-full py-4 pr-14 text-base outline-none placeholder:text-[#8a6a52] focus:ring-2 focus:ring-[#c4532a]"
              style={{ backgroundColor: '#fffdf6', border: INK_BORDER, boxShadow: '4px 4px 0 #3b2314', paddingLeft: '3.5rem', color: '#3b2314' }} />
            {query ? (
              <button onClick={() => setParam('q', '')} aria-label="Clear search"
                className="absolute right-4 top-1/2 flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-full hover:text-[#c4532a]">
                <X className="h-5 w-5" />
              </button>
            ) : null}
          </div>
          <div className="mx-auto mt-6 flex max-w-3xl flex-wrap justify-center gap-2.5" role="group" aria-label="Filter by shelf">
            {[{ id: '', name: 'All shelves' }, ...shelves].map((s) => {
              const active = shelf === s.id;
              const count = s.id ? liveAll.filter((t) => t.shelf === s.id).length : liveAll.length;
              return (
                <button key={s.id || 'all'} type="button" aria-pressed={active}
                  onClick={() => setParam('shelf', active ? '' : s.id)}
                  className="inline-flex min-h-11 items-center rounded-full px-5 py-2.5 text-sm font-bold transition-transform hover:-translate-y-0.5"
                  style={{
                    border: '2px solid #3b2314',
                    background: active ? '#3b2314' : '#fff',
                    color: active ? '#fff8ec' : '#3b2314',
                    boxShadow: active ? 'none' : '3px 3px 0 #3b2314',
                  }}>
                  {s.name} · {count}
                </button>
              );
            })}
          </div>
        </header>

        <section className="mx-auto deh-frame px-4 pb-12 sm:px-6" aria-label="Plain-English terms">
          {live.length > 0 && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {live.map((t, i) => (
                <Link key={t.slug} to={`/technical-dictionary/${t.slug}`}
                  className="group flex flex-col gap-3 rounded-[28px] p-5 transition-transform hover:-translate-y-1"
                  style={{ background: pastel(i), border: INK_BORDER, boxShadow: HARD_SHADOW }}>
                  {t.illustration ? (
                    <div className="overflow-hidden rounded-[20px] p-3" style={{ backgroundColor: 'rgba(255,255,255,0.6)' }}>
                      <img src={t.illustration.replace(/-hero-real-v1-1200\.webp$/, '-hero-real-v2-640.webp')}
                        srcSet={t.illustrationSrcSet || undefined}
                        sizes={HUB_IMG_SIZES}
                        width={t.illustrationSrcSet ? 1200 : 640} height={t.illustrationSrcSet ? 800 : 440}
                        alt="" loading={i === 0 ? 'eager' : 'lazy'}
                        fetchPriority={i === 0 ? 'high' : undefined}
                        decoding="async" className="h-auto w-full" />
                    </div>
                  ) : (
                    <div aria-hidden="true" className="grid h-24 w-24 place-items-center rounded-[24px]  text-4xl font-extrabold text-[#c4532a]"
                      style={{ backgroundColor: 'rgba(255,255,255,0.6)', border: '2px solid #3b2314' }}>
                      {t.title.replace(/[^A-Za-z]/g, '').slice(0, 2) || '✿'}
                    </div>
                  )}
                  <div>
                    <h2 className="text-3xl font-extrabold tracking-tight">{t.title}</h2>
                    {t.pronunciation && (
                      <span className="text-[13px] italic" style={{ color: '#8a6a52' }}>say it: {t.pronunciation}</span>
                    )}
                  </div>
                  <p className="flex-1 text-[15.5px] leading-relaxed" style={{ color: '#54382a' }}>
                    {technicalDictionaryText(t.tldr)}
                  </p>
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex min-h-8 items-center rounded-full  px-3 py-1 text-xs font-bold"
                      style={{ backgroundColor: 'rgba(255,255,255,0.8)', border: '1.5px solid #3b2314' }}>{shelfName(t.shelf)}</span>
                    <span className="inline-flex items-center gap-1.5 font-extrabold text-[#c4532a]">
                      Technical Dictionary
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
          {filtered.length === 0 && (
            <p className="py-10 text-center" style={{ color: '#6b4a33' }}>
              Nothing on this shelf matches yet — try a shorter word, or browse the{' '}
              <Link className="font-bold text-[#c4532a] underline" to="/glossary">Glossary</Link>.
            </p>
          )}
        </section>

        {planned.length > 0 && (
          <section className="mx-auto deh-frame px-4 pb-14 sm:px-6" aria-label="Coming to the shelf">
            <h2 className="flex items-center gap-2 text-2xl font-extrabold">
              <Sparkles className="h-5 w-5 text-[#c4532a]" /> On its way to the shelf
            </h2>
            <p className="mt-2 max-w-2xl" style={{ color: '#6b4a33' }}>
              These words are queued for the same treatment — analogy first,
              written one at a time, never auto-generated filler.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {planned.map((t) => (
                <span key={t.slug} title={shelfName(t.shelf)}
                  className="inline-flex min-h-11 items-center rounded-full  px-4 py-2 text-sm font-semibold"
                  style={{ backgroundColor: 'rgba(255,255,255,0.7)', border: '2px dashed #c9ab7c', color: '#6b4a33' }}>
                  {t.title}
                </span>
              ))}
            </div>
          </section>
        )}

        <section className="mx-auto deh-frame px-4 pb-14 sm:px-6">
          <div className="max-w-3xl rounded-[28px] p-6 sm:p-8" style={{ backgroundColor: '#fffdf6', color: '#3b2314', border: INK_BORDER, boxShadow: HARD_SHADOW }}>
            <Sticker rotate="1.5deg">How this shelf works</Sticker>
            <h2 className="mt-5 text-3xl font-extrabold tracking-tight">Analogy here, precision next door</h2>
            <p className="mt-3 leading-relaxed" style={{ color: '#4a3222' }}>
              Technical Dictionary gives you the picture. When you want the exact
              definition, the <Link to="/glossary" className="font-bold text-[#c4532a] underline underline-offset-2">Glossary</Link>{' '}
              has it; when you want the decision a term forces in production,
              that lives in <Link to="/concepts" className="font-bold text-[#c4532a] underline underline-offset-2">Concepts</Link>.
              Same word, three depths — start wherever you are.
            </p>
          </div>
        </section>

        <div className="mx-auto deh-frame px-4 pb-16 sm:px-6">
          <DarkNewsletterBlock source="technical_dictionary_hub" />
        </div>
      </div>
    </>
  );
}

function Section({ title, children }) {
  if (!children) return null;
  return (
    <section className="mt-12">
      <h2 className="text-3xl font-extrabold tracking-tight">{title} <span className="text-[#c4532a]">✿</span></h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function TechnicalDictionaryTermPage() {
  const { slug } = useParams();
  const index = liveTerms.findIndex((t) => t.slug === slug);
  const term = index >= 0 ? liveTerms[index] : null;
  if (!term) {
    return (
      <div className="min-h-screen" style={CREAM_BG}>
        <div className="mx-auto deh-frame px-4 py-20 text-center sm:px-6">
          <Sticker>Still on its way</Sticker>
          <h1 className="mt-6 text-4xl font-extrabold tracking-tight">That word is still on its way.</h1>
          <p className="mx-auto mt-4 max-w-xl" style={{ color: '#6b4a33' }}>
            It is queued for a plain-English entry. Meanwhile, the precise
            definition may already live in the Glossary.
          </p>
          <p className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/technical-dictionary" className="inline-flex min-h-11 items-center rounded-full px-5 py-2 font-extrabold"
              style={{ backgroundColor: '#c4532a', color: '#fff', border: INK_BORDER, boxShadow: '3px 3px 0 #3b2314' }}>Back to Technical Dictionary</Link>
            <Link to="/glossary" className="inline-flex min-h-11 items-center rounded-full px-5 py-2 font-extrabold"
              style={{ backgroundColor: '#fffdf6', color: '#3b2314', border: INK_BORDER, boxShadow: '3px 3px 0 #3b2314' }}>Browse the Glossary</Link>
          </p>
        </div>
      </div>
    );
  }
  const prev = liveTerms[index - 1] || null;
  const next = liveTerms[index + 1] || null;
  const related = (term.related.length ? term.related
    .map((s) => terms.find((t) => t.slug === s)).filter(Boolean)
    : liveTerms.filter((t) => t.shelf === term.shelf && t.slug !== term.slug).slice(0, 4));
  const schema = {
    '@context': 'https://schema.org', '@type': 'DefinedTerm',
    name: term.title, description: technicalDictionaryText(term.tldr),
    url: `${SITE_CONFIG.url}/technical-dictionary/${term.slug}/`,
    inDefinedTermSet: `${SITE_CONFIG.url}/technical-dictionary/`,
  };
  return (
    <>
      <Meta title={`${term.title} — Technical Dictionary`}
        description={technicalDictionaryText(term.tldr).slice(0, 155)} path={`/technical-dictionary/${term.slug}/`}
        ogImage={technicalDictionaryOgImage(term)}
        preloadImageSrcSet={term.illustrationSrcSet || undefined} />
      <Helmet><script type="application/ld+json">{JSON.stringify(schema)}</script></Helmet>
      <div className="min-h-screen" style={CREAM_BG}>
        <div className="mx-auto deh-frame px-4 pt-4 sm:px-6"><Breadcrumb current={term.title} /></div>

        <article className="mx-auto deh-frame px-4 pb-14 pt-8 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <Sticker>{shelfName(term.shelf)} · Technical Dictionary</Sticker>
            <h1 className="mt-6 text-[44px] font-extrabold leading-[1.02] tracking-tight sm:text-6xl">{term.title}</h1>
            {(term.fullForm || term.pronunciation) && (
              <p className="mt-3 text-[15px]" style={{ color: '#6b4a33' }}>
                {term.fullForm && <b>{term.fullForm}</b>}
                {term.fullForm && term.pronunciation && ' · '}
                {term.pronunciation && <>say it: <i>{term.pronunciation}</i></>}
              </p>
            )}

            {/* Cute hero illustration slot (v1) */}
            <figure className="mt-8 overflow-hidden rounded-[28px] p-4 sm:p-6"
              style={{ background: pastel(index), border: INK_BORDER, boxShadow: HARD_SHADOW }}>
              <div className="overflow-hidden rounded-[20px] p-3" style={{ backgroundColor: 'rgba(255,255,255,0.6)' }}>
                <img src={term.illustration.replace(/-hero-real-v1-1200\.webp$/, '-hero-real-v2-640.webp')}
                  srcSet={term.illustrationSrcSet || undefined}
                  sizes={HERO_IMG_SIZES}
                  width={term.illustrationSrcSet ? 1200 : 640} height={term.illustrationSrcSet ? 800 : 440}
                  alt={term.illustrationAlt || `Illustration for ${term.title}`}
                  loading="eager" fetchPriority="high" decoding="async" className="h-auto w-full" />
              </div>
            </figure>

            {/* TL;DR */}
            <div className="mt-8 rounded-[24px] p-6" style={{ backgroundColor: '#fffdf6', color: '#3b2314', border: INK_BORDER, boxShadow: HARD_SHADOW }}>
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#c4532a]">In one breath</p>
              <div className="mt-2"><Body value={term.tldr} className="!text-lg font-semibold" /></div>
            </div>

            <Section title="Picture it like this"><Body value={term.analogy} /></Section>
            {term.howItWorks && <Section title="How it actually works"><Body value={term.howItWorks} /></Section>}
            <Section title={`Where you'll meet it in data engineering${term.illustrativeScenario ? ' (illustrative)' : ''}`}><Body value={term.deExample} /></Section>

            {/* Editorial diagram slot — absent for terms with diagram: null */}
            {term.diagram && (
              <figure className="mt-12 overflow-hidden rounded-[24px]"
                style={{ border: '1px solid #e3d5bd', background: '#fff8ec' }}>
                <img src={term.diagram} alt={term.diagramCaption || `Diagram of how ${term.title} works`}
                  width="780" height="560" loading="lazy" decoding="async" className="h-auto w-full" />
                {term.diagramCaption && (
                  <figcaption className="px-5 pb-4 text-sm" style={{ color: '#8a6a52' }}>{term.diagramCaption}</figcaption>
                )}
              </figure>
            )}

            {term.confusion && (
              <section className="mt-12 rounded-[24px] p-6"
                style={{ background: '#ffe9ec', border: INK_BORDER, boxShadow: HARD_SHADOW }}>
                <h2 className="text-2xl font-extrabold tracking-tight">Watch out</h2>
                <div className="mt-2"><Body value={term.confusion} /></div>
              </section>
            )}
            {term.tryIt && <Section title="Try it in your head"><Body value={term.tryIt} /></Section>}

            {term.goDeeper.length > 0 && (
              <section className="mt-12">
                <h2 className="text-3xl font-extrabold tracking-tight">Ready for the next depth? <span className="text-[#c4532a]">✿</span></h2>
                <div className="mt-4 flex flex-wrap gap-3">
                  {term.goDeeper.map((g) => {
                    const external = /^https?:/.test(g.href);
                    const Chip = external ? 'a' : Link;
                    return (
                    <Chip key={g.href} {...(external ? { href: g.href } : { to: g.href })}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-5 py-2 font-extrabold transition-transform hover:-translate-y-0.5"
                      style={{ backgroundColor: '#fffdf6', color: '#3b2314', border: INK_BORDER, boxShadow: '3px 3px 0 #3b2314' }}>
                      {g.label} <ArrowRight className="h-4 w-4 text-[#c4532a]" />
                    </Chip>
                    );
                  })}
                </div>
              </section>
            )}

            {related.length > 0 && (
              <section className="mt-12">
                <h2 className="text-3xl font-extrabold tracking-tight">Keep wandering <span className="text-[#c4532a]">✿</span></h2>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  {related.map((r, i) => r.live ? (
                    <Link key={r.slug} to={`/technical-dictionary/${r.slug}`}
                      className="inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-extrabold transition-transform hover:-translate-y-0.5"
                      style={{ background: pastel(i + 1), border: '2px solid #3b2314', boxShadow: '3px 3px 0 #3b2314' }}>
                      {r.title} →
                    </Link>
                  ) : (
                    <span key={r.slug} className="inline-flex min-h-11 items-center rounded-full  px-4 py-2 text-sm font-semibold"
                      style={{ backgroundColor: 'rgba(255,255,255,0.7)', border: '2px dashed #c9ab7c', color: '#6b4a33' }}>
                      {r.title} · soon
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* Prev / next across live terms, in shelf order */}
            <nav className="mt-14 grid gap-4 sm:grid-cols-2" aria-label="More plain-English terms">
              {prev ? (
                <Link to={`/technical-dictionary/${prev.slug}`}
                  className="rounded-[24px] p-5 transition-transform hover:-translate-y-0.5"
                  style={{ backgroundColor: '#fffdf6', color: '#3b2314', border: INK_BORDER, boxShadow: HARD_SHADOW }}>
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.14em]" style={{ color: '#8a6a52' }}>
                    <ArrowLeft className="h-4 w-4" /> Previous word
                  </span>
                  <span className="mt-1 block text-2xl font-extrabold">{prev.title}</span>
                </Link>
              ) : <span aria-hidden="true" className="hidden sm:block" />}
              {next && (
                <Link to={`/technical-dictionary/${next.slug}`}
                  className="rounded-[24px] p-5 text-right transition-transform hover:-translate-y-0.5"
                  style={{ backgroundColor: '#fffdf6', color: '#3b2314', border: INK_BORDER, boxShadow: HARD_SHADOW }}>
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.14em]" style={{ color: '#8a6a52' }}>
                    Next word <ArrowRight className="h-4 w-4" />
                  </span>
                  <span className="mt-1 block text-2xl font-extrabold">{next.title}</span>
                </Link>
              )}
            </nav>
          </div>
        </article>

        <div className="mx-auto deh-frame px-4 pb-16 sm:px-6">
          <DarkNewsletterBlock source="technical_dictionary_term" />
        </div>
      </div>
    </>
  );
}

export default TechnicalDictionaryHubPage;
