// src/pages/ComparisonHubPage.jsx — Hub A filter rail (Batch 2).
// Facets: tool picker (?tool=&vs=, 126 canonical tools), category (?cat=),
// use case (?use=), verdict type (?verdict=) — multi-select, OR within a
// facet, AND across facets; search ?q= tokenised over toolA/toolB/verdict/
// winner/feature names; sort ?sort=useful|az|category. All state in URL.
// No counts/tallies in UI. Gate/meta/newsletter unchanged.
import { useState, useMemo, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import { ArrowRight, Search, X } from 'lucide-react';
import searchIndex from '@/data/searchIndex.json';
import { generateComparisonHubMeta, generateComparisonCanonical } from '@/lib/pseo/metadataFactory';
import { SITE_CONFIG } from '@/lib/seoConfig';
import { isAdSenseNoindexPath } from '@/data/adsenseQualityGate';
import { DarkNewsletterBlock } from '@/components/hybrid';
import FilterRail, { ActiveFilterChips } from '@/components/hybrid/FilterRail';
import { firstSentence } from '@/lib/u2CompareHowto';
import { useStoryLite } from '@/hooks/useStoryLite';
import {
  loadFacetMap, facetOptions, facetLabel, matchesQuery,
  paramList, withParam, toggleParam, passesFacet,
} from '@/lib/pseo/facetTags';


// Archive search/filter: bring the results into view after a change
// settles (debounced, so typing is not interrupted mid-word). Skips the
// first render (shared ?q= links keep their landing position), skips
// while a filter checkbox has focus (toggling inside the mobile panel
// must not yank the panel away), and no-ops when results are already
// in view. Results containers carry scroll-mt-24 for the sticky header.
function useScrollResultsIntoView(ref, signature) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    const t = setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      if (document.activeElement?.type === 'checkbox') return;
      const r = el.getBoundingClientRect();
      if (r.top >= 0 && r.top < window.innerHeight * 0.6) return;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    }, 500);
    return () => clearTimeout(t);
  }, [ref, signature]);
}

export function ComparisonHubPage() {
  const [params, setParams] = useSearchParams();
  const [facets, setFacets] = useState(null); // slug -> facets
  useEffect(() => { loadFacetMap('compare').then(setFacets).catch(() => setFacets(new Map())); }, []);

  const q = params.get('q') || '';
  const sort = params.get('sort') || 'useful';
  const tool = params.get('tool') || '';
  const vs = params.get('vs') || '';
  const cats = paramList(params, 'cat');
  const uses = paramList(params, 'use');
  const verdicts = paramList(params, 'verdict');
  const setParam = (k, v) => setParams(withParam(params, k, v), { replace: true });
  const toggle = (k, v) => setParams(toggleParam(params, k, v), { replace: true });

  const all = useMemo(() => searchIndex.comparisons.map((c) => ({
    slug: c.slug, toolA: c.toolA, toolB: c.toolB,
    category: c.category || 'data-engineering',
    shortVerdict: c.shortVerdict, winner: c.winner || 'It Depends',
    f: facets?.get(c.slug) || null,
  })), [facets]);

  // Tool picker catalogue: canonical slug -> label, popular = most head-to-heads.
  const tools = useMemo(() => {
    const bySlug = new Map();
    all.forEach((c) => (c.f?.tools || []).forEach((t) => {
      const entry = bySlug.get(t.slug) || { slug: t.slug, label: t.label, n: 0 };
      entry.n += 1; bySlug.set(t.slug, entry);
    }));
    return [...bySlug.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
  }, [all]);
  const toolLabel = (slug) => tools.find((t) => t.slug === slug)?.label || facetLabel(slug);
  const slugForLabel = (label) =>
    tools.find((t) => t.label.toLowerCase() === String(label).trim().toLowerCase())?.slug || '';

  const comparisons = useMemo(() => {
    let out = all.filter((c) => {
      const slugs = c.f?.toolSlugs || [];
      if (tool && !slugs.includes(tool)) return false;
      if (vs && !slugs.includes(vs)) return false;
      if (!passesFacet(cats, [c.f?.category || c.category])) return false;
      if (!passesFacet(uses, c.f?.useCase)) return false;
      if (!passesFacet(verdicts, [c.f?.verdictType])) return false;
      return matchesQuery(
        `${c.toolA} ${c.toolB} ${c.shortVerdict} ${c.winner} ${facetLabel(c.category)} ${(c.f?.featureNames || []).join(' ')}`, q);
    });
    if (sort === 'az') out = [...out].sort((a, b) => `${a.toolA} vs ${a.toolB}`.localeCompare(`${b.toolA} vs ${b.toolB}`));
    if (sort === 'category') out = [...out].sort((a, b) =>
      facetLabel(a.category).localeCompare(facetLabel(b.category)) ||
      `${a.toolA} vs ${a.toolB}`.localeCompare(`${b.toolA} vs ${b.toolB}`));
    return out; // 'useful' = source order (editorial), no fake popularity
  }, [all, q, sort, tool, vs, cats.join(), uses.join(), verdicts.join()]);

  const groups = [
    { key: 'cat', heading: 'Category', selected: cats, onToggle: (v) => toggle('cat', v),
      options: facetOptions(all, (c) => [c.f?.category || c.category]) },
    { key: 'use', heading: 'Use case', selected: uses, onToggle: (v) => toggle('use', v),
      options: facetOptions(all, (c) => c.f?.useCase) },
    { key: 'verdict', heading: 'Verdict type', selected: verdicts, onToggle: (v) => toggle('verdict', v),
      options: facetOptions(all, (c) => [c.f?.verdictType]) },
  ];
  const chips = [
    ...(tool ? [{ key: 'tool', label: toolLabel(tool), onRemove: () => setParam('tool', '') }] : []),
    ...(vs ? [{ key: 'vs', label: `vs ${toolLabel(vs)}`, onRemove: () => setParam('vs', '') }] : []),
    ...cats.map((v) => ({ key: `cat-${v}`, label: facetLabel(v), onRemove: () => toggle('cat', v) })),
    ...uses.map((v) => ({ key: `use-${v}`, label: facetLabel(v), onRemove: () => toggle('use', v) })),
    ...verdicts.map((v) => ({ key: `verdict-${v}`, label: facetLabel(v), onRemove: () => toggle('verdict', v) })),
  ];
  const clearAll = () => setParams(sort === 'useful' ? {} : { sort }, { replace: true });
  const resultsRef = useRef(null);
  useScrollResultsIntoView(resultsRef, params.toString());
  const storyRef = useRef(null);
  useStoryLite(storyRef, [comparisons.length, !!facets]);

  const meta = generateComparisonHubMeta(all.length);
  const canonical = generateComparisonCanonical();
  const noindex = isAdSenseNoindexPath('/compare');
  const breadcrumbSchema = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_CONFIG.url },
      { '@type': 'ListItem', position: 2, name: 'Comparisons', item: canonical },
    ],
  };

  const pickerInput = (paramKey, value, label, placeholder) => (
    <label className="block">
      <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-rust-600">{label}</span>
      <input list="compare-tools" defaultValue={value ? toolLabel(value) : ''} key={`${paramKey}-${value}`}
        placeholder={placeholder} aria-label={label}
        onChange={(e) => { const slug = slugForLabel(e.target.value); if (slug || !e.target.value) setParam(paramKey, slug); }}
        className="mt-2 min-h-[44px] w-full rounded-xl border border-paper-500 bg-paper px-3 text-[15px] text-ink placeholder:text-ink-faint focus:border-rust-500 focus:outline-none" />
    </label>
  );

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
        <meta property="og:site_name" content={SITE_CONFIG.name} />
        {!noindex && <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>}
      </Helmet>

      <div className="min-h-screen bg-paper text-ink">
        <div ref={storyRef} className="mx-auto deh-frame px-4 sm:px-6">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center pt-6 font-mono text-[12px] text-ink-faint">
            <Link to="/" className="text-ink-muted underline-offset-2 hover:text-rust-600 hover:underline">Home</Link>
            <span aria-hidden="true" className="mx-2">/</span>
            <span aria-current="page" className="text-ink-muted">Comparisons</span>
          </nav>

          {/* U2 T2: ink cover on the hub (section front), search inside it */}
          <header className="u2t2-cover">
            <div className="u2t2-mast"><span>Compare</span><span>Decisions, not feature lists</span></div>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
              <h1>Which tool, <em>for your situation?</em></h1>
              <p className="u2t2-standfirst">
                Every comparison opens with the verdict and the decision table —
                find your situation, that is your answer. The evidence follows.
              </p>
              <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[#C4BDB0]">
                Start with the{' '}
                <Link to="/articles">articles library</Link>{' '}
                for deep dives, pair these side-by-sides with our{' '}
                <Link to="/cheatsheets">cheat sheets</Link>{' '}
                for syntax reference, or use the{' '}
                <Link to="/glossary">glossary</Link>{' '}
                for concept lookups.
              </p>
            </motion.div>
            <div className="relative mt-8 max-w-xl text-left">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
              <input type="text" value={q} onChange={(e) => setParam('q', e.target.value)}
                placeholder="Filter comparisons…" aria-label="Search comparisons"
                className="w-full rounded-2xl border border-paper-500 bg-paper-50 py-3.5 pl-12 pr-11 text-[16px] text-ink placeholder:text-ink-faint focus:border-rust-500 focus:outline-none" />
              {q && (
                <button onClick={() => setParam('q', '')} aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-faint hover:text-ink">
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>
          </header>

          <ActiveFilterChips chips={chips} onClearAll={clearAll} />

          <div className="mt-4 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
            {/* [&_.bottom-0]:static — FilterRail's mobile sticky footer
                otherwise sticks to the viewport bottom and covers the
                active-filter chips/results scrolling beneath it. */}
            <div className="min-w-0 [&_.bottom-0]:static [&>*]:h-full">
            <FilterRail groups={groups} activeChips={chips} onClearAll={clearAll}
              sort={{ value: sort, onChange: (v) => setParam('sort', v === 'useful' ? '' : v),
                options: [
                  { value: 'useful', label: 'Most useful' },
                  { value: 'az', label: 'A–Z' },
                  { value: 'category', label: 'Category' },
                ] }}>
              {/* Tool picker: one tool = its head-to-heads, two = the pair */}
              <div className="space-y-4">
                {pickerInput('tool', tool, 'I use / I’m considering', 'Pick a tool…')}
                {pickerInput('vs', vs, 'Vs (optional)', 'Pick a rival…')}
                <datalist id="compare-tools">
                  {tools.map((t) => <option key={t.slug} value={t.label} />)}
                </datalist>
                <div className="flex flex-wrap gap-1.5">
                  {tools.slice(0, 8).map((t) => (
                    <button key={t.slug} type="button" aria-pressed={tool === t.slug}
                      onClick={() => setParam('tool', tool === t.slug ? '' : t.slug)}
                      className={`min-h-[36px] rounded-full border px-3 py-1 text-[13px] font-semibold ${tool === t.slug ? 'border-ink bg-ink text-paper' : 'border-paper-500 bg-paper text-ink-body hover:border-ink-faint'}`}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </FilterRail>
            </div>

            <main ref={resultsRef} className="min-w-0 scroll-mt-24 pb-4">
              {!facets ? (
                <div className="overflow-hidden rounded-2xl border border-paper-500 bg-paper-50" aria-busy="true">
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="border-b border-paper-500/70 px-5 py-4 last:border-b-0">
                      <div className="h-4 w-2/5 animate-pulse rounded bg-paper-400" />
                      <div className="mt-2 h-3.5 w-4/5 animate-pulse rounded bg-paper-300" />
                    </div>
                  ))}
                  <span className="sr-only">Loading comparisons…</span>
                </div>
              ) : comparisons.length === 0 ? (
                <div className="rounded-2xl border border-paper-500 bg-paper-50 px-6 py-14 text-center">
                  <Search className="mx-auto mb-4 h-10 w-10 text-ink-faint" aria-hidden="true" />
                  <p className="text-[17px] text-ink-muted">
                    {tool && vs
                      ? `No direct ${toolLabel(tool)} vs ${toolLabel(vs)} comparison yet.`
                      : 'No comparisons match those filters.'}
                  </p>
                  {tool && vs && (
                    <p className="mt-2 text-[15px] text-ink-muted">
                      <Link to="/contact" className="font-medium text-rust-600 underline-offset-2 hover:underline">Request it here</Link>
                      {' '}— or clear one tool to see each tool’s other head-to-heads.
                    </p>
                  )}
                  <button onClick={clearAll} className="mt-4 font-semibold text-rust-600 underline-offset-2 hover:underline">
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-paper-500 bg-paper-50">
                  <div aria-hidden="true"
                    className="hidden grid-cols-[minmax(180px,1.05fr)_minmax(0,1.7fr)_minmax(150px,0.9fr)_28px] gap-4 border-b border-paper-500 bg-paper-300 px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted md:grid">
                    <span>Comparison</span><span>Verdict</span><span>Category</span><span />
                  </div>
                  <ul data-story="stagger" className="divide-y divide-paper-500/70">
                    {comparisons.map((c) => (
                      <li key={c.slug}>
                        <Link to={`/compare/${c.slug}`}
                          className="group grid grid-cols-[minmax(0,1fr)_28px] items-start gap-x-4 gap-y-1.5 px-4 py-4 transition-colors hover:bg-rust-50 focus-visible:bg-rust-50 sm:px-5 md:grid-cols-[minmax(180px,1.05fr)_minmax(0,1.7fr)_minmax(150px,0.9fr)_28px] md:py-4">
                          <span className="min-w-0">
                            <span className="block font-serif text-[17px] font-semibold leading-snug text-ink [overflow-wrap:anywhere] group-hover:text-rust-700 md:text-[16px]">
                              {c.toolA}{' '}<span className="font-sans text-[13px] font-medium text-ink-faint">vs</span>{' '}{c.toolB}
                            </span>
                          </span>
                          <span className="col-span-2 min-w-0 text-[14px] leading-relaxed text-ink-muted [overflow-wrap:anywhere] md:col-span-1">
                            {firstSentence(c.shortVerdict)}
                            <span className="u2t2-pick mt-1.5 block text-[13.5px]"><span>Pick:</span> {c.winner}</span>
                          </span>
                          <span className="hidden md:block">
                            <span className="inline-block rounded-full border border-paper-500 bg-paper px-2.5 py-1 text-[12px] font-semibold leading-snug text-ink-body [overflow-wrap:anywhere]">
                              {facetLabel(c.category)}
                            </span>
                          </span>
                          <ArrowRight className="col-start-2 row-start-1 mt-1 h-4 w-4 shrink-0 text-ink-faint transition-all group-hover:translate-x-0.5 group-hover:text-rust-600 md:col-start-auto md:row-auto md:mt-0" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="mt-8 text-center text-[15px] text-ink-muted">
                Looking for a specific comparison?{' '}
                <Link to="/contact" className="font-medium text-rust-600 underline-offset-2 hover:underline">Request it here</Link>.
              </p>
            </main>
          </div>

          <div className="mb-16 mt-14">
            <DarkNewsletterBlock source="comparison_hub" />
          </div>
        </div>
      </div>
    </>
  );
}

export default ComparisonHubPage;
