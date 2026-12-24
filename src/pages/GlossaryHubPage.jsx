// src/pages/GlossaryHubPage.jsx — Filter Rail Batch 1 (Hub A).
// URL state: ?q=&letter=&category=&platform=&type=&example=1&sort=az
// OR within a facet, AND across facets. Search covers term + aliases +
// keywords + definition. No tallies; gate (noindex while AdSense review)
// and the one dark Weekly block are unchanged. Static hub groups by the
// same categories in the same order with full definitions.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import { ArrowRight, ChevronRight, Search, X } from 'lucide-react';
import searchIndex from '@/data/searchIndex.json';
import categories from '@/data/pseo/categories.json';
import { isAdSenseNoindexPath } from '@/data/adsenseQualityGate';
import { DarkNewsletterBlock } from '@/components/hybrid';
import FilterRail, { ActiveFilterChips } from '@/components/hybrid/FilterRail';
import {
  loadFacetMap, facetOptions, facetLabel, matchesQuery,
  paramList, withParam, toggleParam, passesFacet,
} from '@/lib/pseo/facetTags';
import { generateGlossaryHubMeta, generateGlossaryCanonical } from '@/lib/pseo/metadataFactory';
import { SITE_CONFIG } from '@/lib/seoConfig';

const EDITOR_PICK_SLUGS = ['micro-partition', 'exactly-once', 'data-contracts', 'clustering-key'];
// Category display names: categories.json, with the vocab label fix applied.
const categoryName = (id) =>
  id === 'etl-elt' ? 'ETL / ELT' : categories.find((c) => c.id === id)?.name || facetLabel(id);

export function GlossaryHubPage() {
  const [params, setParams] = useSearchParams();
  const [facetMap, setFacetMap] = useState(null);
  const searchInputRef = useRef(null);
  const allTerms = searchIndex.glossary;

  useEffect(() => {
    let live = true;
    loadFacetMap('glossary').then((m) => { if (live) setFacetMap(m); })
      .catch(() => { if (live) setFacetMap(new Map()); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const query = params.get('q') || '';
  const sort = params.get('sort') === 'az' ? 'az' : 'category';
  const selLetter = paramList(params, 'letter');
  const selCategory = paramList(params, 'category');
  const selPlatform = paramList(params, 'platform');
  const selType = paramList(params, 'type');
  const selExample = params.get('example') === '1';
  const fOf = (t) => facetMap?.get(t.slug) || null;

  const setParam = (key, value) => setParams(withParam(params, key, value), { replace: true });
  const toggle = (key, value) => setParams(toggleParam(params, key, value), { replace: true });
  const clearAll = () => setParams(new URLSearchParams(), { replace: true });
  const filtering = Boolean(query.trim() || selLetter.length || selCategory.length ||
    selPlatform.length || selType.length || selExample);

  const editorPicks = useMemo(() => {
    const bySlug = new Map(allTerms.map((t) => [t.slug, t]));
    const picks = EDITOR_PICK_SLUGS.map((s) => bySlug.get(s)).filter(Boolean);
    for (const t of allTerms) {
      if (picks.length >= 4) break;
      if (!picks.includes(t)) picks.push(t);
    }
    return picks.slice(0, 4);
  }, [allTerms]);

  const filtered = useMemo(() => {
    let out = allTerms.filter((t) => {
      const f = fOf(t);
      return passesFacet(selLetter, [f?.letter || t.term.charAt(0).toUpperCase()])
        && passesFacet(selCategory, [t.category])
        && passesFacet(selPlatform, f?.platforms || [])
        && passesFacet(selType, [f?.termType])
        && (!selExample || f?.withExample);
    });
    if (query.trim()) {
      out = out.filter((t) => {
        const f = fOf(t);
        return matchesQuery(
          `${t.term} ${t.shortDefinition} ${categoryName(t.category)} ` +
          `${(f?.aliases || []).join(' ')} ${(f?.keywords || []).join(' ')} ` +
          `${(f?.platforms || []).map(facetLabel).join(' ')}`, query);
      });
    }
    return [...out].sort((a, b) => a.term.localeCompare(b.term));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allTerms, facetMap, params, query]);

  const flat = sort === 'az' || selLetter.length > 0;
  const grouped = useMemo(() => categories
    .map((c) => ({ ...c, name: categoryName(c.id), terms: filtered.filter((t) => t.category === c.id) }))
    .filter((c) => c.terms.length), [filtered]);

  const letters = useMemo(
    () => [...new Set(allTerms.map((t) => fOf(t)?.letter || t.term.charAt(0).toUpperCase()))].sort(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allTerms, facetMap]);

  const groups = [
    { key: 'category', heading: 'Category', selected: selCategory,
      onToggle: (v) => toggle('category', v),
      options: categories.map((c) => ({ value: c.id, label: categoryName(c.id) })) },
    { key: 'platform', heading: 'Platform', selected: selPlatform,
      onToggle: (v) => toggle('platform', v),
      options: facetOptions(allTerms, (t) => fOf(t)?.platforms || []) },
    { key: 'type', heading: 'Term type', selected: selType,
      onToggle: (v) => toggle('type', v),
      options: facetOptions(allTerms, (t) => [fOf(t)?.termType]) },
    { key: 'example', heading: 'Worked example', selected: selExample ? ['with-example'] : [],
      onToggle: () => setParam('example', selExample ? '' : '1'),
      options: [{ value: 'with-example', label: 'With example' }] },
  ];
  const chips = [
    ...selLetter.map((v) => ({ key: `letter:${v}`, label: `Letter ${v}`, onRemove: () => toggle('letter', v) })),
    ...selCategory.map((v) => ({ key: `category:${v}`, label: categoryName(v), onRemove: () => toggle('category', v) })),
    ...selPlatform.map((v) => ({ key: `platform:${v}`, label: facetLabel(v), onRemove: () => toggle('platform', v) })),
    ...selType.map((v) => ({ key: `type:${v}`, label: facetLabel(v), onRemove: () => toggle('type', v) })),
    ...(selExample ? [{ key: 'example', label: 'With example', onRemove: () => setParam('example', '') }] : []),
  ];

  const meta = generateGlossaryHubMeta(allTerms.length);
  const canonical = generateGlossaryCanonical();
  const noindex = isAdSenseNoindexPath('/glossary');
  const breadcrumbSchema = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_CONFIG.url },
      { '@type': 'ListItem', position: 2, name: 'Glossary', item: canonical },
    ],
  };

  const termRow = (term, showCategory) => {
    const f = fOf(term);
    return (
      <Link key={term.slug} to={`/glossary/${term.slug}`}
        className="group flex items-start justify-between gap-4 border-b border-paper-500 py-5">
        <span className="min-w-0">
          {showCategory && (
            <span className="mb-1 block font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-rust-500">
              {categoryName(term.category)}
            </span>
          )}
          <span className="font-serif text-xl font-semibold leading-snug group-hover:text-rust-600">
            {term.term}
          </span>
          <span className="mt-1 block text-sm leading-relaxed text-ink-muted [overflow-wrap:anywhere]">
            {term.shortDefinition}
          </span>
          {(f?.platforms?.length > 0 || f?.withExample) && (
            <span className="mt-2 flex flex-wrap gap-1.5">
              {(f.platforms || []).slice(0, 2).map((p) => (
                <span key={p} className="rounded-full border border-paper-500 bg-paper-50 px-2.5 py-0.5 text-[12px] font-semibold text-ink-muted">
                  {facetLabel(p)}
                </span>
              ))}
              {f.withExample && (
                <span className="rounded-full border border-paper-500 bg-paper-50 px-2.5 py-0.5 text-[12px] font-semibold text-ink-muted">
                  With example
                </span>
              )}
            </span>
          )}
        </span>
        <ArrowRight className="mt-1.5 h-5 w-5 shrink-0 text-ink-faint transition-all group-hover:translate-x-1 group-hover:text-rust-500" />
      </Link>
    );
  };

  return (
    <>
      <Helmet>
        <title>{meta.title}</title>
        <meta name="description" content={meta.description} />
        <meta name="keywords" content={meta.keywords} />
        <link rel="canonical" href={canonical} />
        <meta name="robots" content={noindex ? 'noindex, follow' : 'index, follow, max-snippet:-1, max-image-preview:large'} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={meta.title} />
        <meta property="og:description" content={meta.description} />
        <meta property="og:url" content={canonical} />
        <meta property="og:image" content={SITE_CONFIG.ogImage.url} />
        <meta property="og:image:width" content={String(SITE_CONFIG.ogImage.width)} />
        <meta property="og:image:height" content={String(SITE_CONFIG.ogImage.height)} />
        <meta property="og:image:alt" content={meta.title} />
        <meta property="og:site_name" content={SITE_CONFIG.name} />
        <meta property="og:locale" content="en_US" />
        {!noindex && <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>}
      </Helmet>

      <div className="min-h-screen bg-paper text-ink">
        <div className="border-b border-paper-500">
          <div className="mx-auto deh-frame px-4 py-3 sm:px-6">
            <nav className="flex flex-wrap items-center gap-2 text-sm" aria-label="Breadcrumb">
              <Link to="/" className="text-ink-muted transition-colors hover:text-rust-600">Home</Link>
              <ChevronRight className="h-4 w-4 text-ink-faint" />
              <span className="font-medium text-rust-600">Glossary</span>
            </nav>
          </div>
        </div>

        <header className="mx-auto deh-frame px-4 pb-10 pt-12 text-center sm:px-6 sm:pt-16">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">
              The Reference Shelf
            </p>
            <h1 className="mx-auto mt-5 max-w-3xl font-serif text-[42px] font-semibold leading-[1.05] sm:text-6xl">
              Data engineering glossary, <em className="text-rust-500">defined properly.</em>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted">
              Definitions here, in one sentence first. The production decision
              each term forces lives in Concepts; the full mechanism in Articles.
            </p>
            <div className="relative mx-auto mt-8 max-w-2xl text-left">
              <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" />
              <label htmlFor="glossary-search" className="sr-only">Search glossary terms</label>
              <input
                id="glossary-search" ref={searchInputRef} type="search" value={query}
                onChange={(e) => setParam('q', e.target.value)}
                placeholder="Search terms…"
                className="w-full rounded-2xl border border-paper-500 bg-paper-50 py-4 pr-20 text-base text-ink shadow-[0_10px_30px_rgba(80,55,20,0.08)] placeholder:text-ink-faint focus:border-rust-500 focus:outline-none"
                style={{ paddingLeft: '3.25rem' }}
              />
              {query ? (
                <button onClick={() => setParam('q', '')} aria-label="Clear search"
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-faint transition-colors hover:text-rust-600">
                  <X className="h-5 w-5" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 rounded-md bg-paper-300 px-2 py-1 font-mono text-xs text-ink-muted sm:block">⌘K</kbd>
              )}
            </div>
            <p className="mx-auto mt-6 max-w-2xl text-left">
              <Link to="/articles"
                className="inline-flex min-h-11 items-center rounded-full border border-rust-500 bg-rust-500/10 px-4 py-2 text-sm font-bold text-rust-600 transition-colors hover:bg-rust-500 hover:text-paper">
                Articles →
              </Link>{' '}
              <Link to="/concepts"
                className="inline-flex min-h-11 items-center rounded-full border border-rust-500 bg-rust-500/10 px-4 py-2 text-sm font-bold text-rust-600 transition-colors hover:bg-rust-500 hover:text-paper">
                Concepts atlas →
              </Link>
            </p>
          </motion.div>
        </header>

        {!filtering && editorPicks.length > 0 && (
          <section className="mx-auto deh-frame px-4 pb-14 sm:px-6" aria-label="Editor's picks">
            <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
              <Link to={`/glossary/${editorPicks[0].slug}`}
                className="group rounded-2xl border border-paper-500 bg-paper-50 p-7 transition-colors hover:border-rust-400 sm:p-9">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-rust-500">
                  Start here · Editor&rsquo;s pick
                </p>
                <h2 className="mt-3 font-serif text-4xl font-semibold leading-tight group-hover:text-rust-600">
                  {editorPicks[0].term}
                </h2>
                <p className="mt-3 text-[17px] leading-relaxed text-ink-body">{editorPicks[0].shortDefinition}</p>
                <span className="mt-5 inline-flex items-center gap-1.5 font-bold text-rust-600">
                  Read the full entry
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
              <div className="grid gap-4">
                {editorPicks.slice(1).map((term) => (
                  <Link key={term.slug} to={`/glossary/${term.slug}`}
                    className="group rounded-2xl border border-paper-500 bg-paper-50 px-6 py-5 transition-colors hover:border-rust-400">
                    <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-rust-500">
                      {categoryName(term.category)}
                    </p>
                    <h3 className="mt-1.5 font-serif text-[21px] font-semibold leading-snug group-hover:text-rust-600">{term.term}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted [overflow-wrap:anywhere]">{term.shortDefinition}</p>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        <main className="mx-auto deh-frame px-4 pb-14 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
            <FilterRail groups={groups} activeChips={chips} onClearAll={clearAll}
              sort={{ value: sort,
                options: [{ value: 'category', label: 'By category' }, { value: 'az', label: 'A–Z' }],
                onChange: (v) => setParam('sort', v === 'category' ? '' : v) }} />
            <div className="min-w-0">
              <nav aria-label="Browse by letter" className="mb-5 flex flex-wrap gap-1.5">
                {letters.map((letter) => {
                  const active = selLetter.includes(letter);
                  return (
                    <button key={letter} type="button" aria-pressed={active}
                      onClick={() => toggle('letter', letter)}
                      className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border px-2 text-sm font-bold transition-colors ${active
                        ? 'border-ink bg-ink text-paper'
                        : 'border-paper-500 bg-paper-50 text-ink-body hover:border-rust-400 hover:text-rust-600'}`}>
                      {letter}
                    </button>
                  );
                })}
              </nav>
              <div className="mb-4"><ActiveFilterChips chips={chips} onClearAll={clearAll} /></div>

              {filtered.length === 0 ? (
                <div className="py-16 text-center">
                  <Search className="mx-auto mb-4 h-12 w-12 text-ink-faint" />
                  <p className="font-serif text-2xl">No terms match those filters.</p>
                  <p className="mt-3 text-ink-muted">Try a shorter term — or start from <Link className="font-semibold text-rust-600 underline" to="/concepts">Concepts</Link> or <Link className="font-semibold text-rust-600 underline" to="/articles">Articles</Link>.</p>
                  <button onClick={clearAll}
                    className="mt-4 font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500">
                    Clear filters
                  </button>
                </div>
              ) : flat ? (
                <div className="grid gap-x-10 md:grid-cols-2">
                  {filtered.map((term) => termRow(term, true))}
                </div>
              ) : (
                <div className="space-y-14">
                  {grouped.map((category) => (
                    <section key={category.id} id={`glossary-${category.id}`} aria-label={category.name} className="scroll-mt-24">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b-2 border-ink pb-3">
                        <h2 className="font-serif text-[28px] font-semibold leading-tight">{category.name}</h2>
                        <button onClick={() => setParam('category', category.id)}
                          className="ml-auto text-sm font-semibold text-rust-600 underline-offset-2 hover:underline">
                          View only this shelf →
                        </button>
                      </div>
                      <div className="grid gap-x-10 md:grid-cols-2">
                        {category.terms.map((term) => termRow(term, false))}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </div>
          </div>
        </main>

        <section className="mx-auto deh-frame px-4 pb-14 sm:px-6">
          <div className="max-w-3xl">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">About this glossary</p>
            <h2 className="mt-3 font-serif text-3xl font-semibold">Want to go deeper?</h2>
            <p className="mt-3 leading-relaxed text-ink-body">
              This glossary covers the terminology behind modern data stacks — from
              Snowflake and Kafka to dbt and data contracts — with each entry written
              around how the concept behaves in production. Pair it with our{' '}
              <Link to="/articles" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500">in-depth articles</Link>{' '}
              and{' '}
              <Link to="/cheatsheets" className="font-semibold text-rust-600 underline underline-offset-2 hover:text-rust-500">cheat sheets</Link>{' '}
              when you need the full picture, not just the definition.
            </p>
          </div>
        </section>

        <div className="mx-auto deh-frame px-4 pb-16 sm:px-6">
          <DarkNewsletterBlock source="glossary_hub" />
        </div>
      </div>
    </>
  );
}

export default GlossaryHubPage;
