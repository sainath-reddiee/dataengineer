import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import data from '@/data/concepts.json';
import { DarkNewsletterBlock } from '@/components/hybrid';
import { GroupDiagram } from './AtlasDiagrams.jsx';
import { GROUP_META, HOOKS, STAGES, groupAnchor, resolveNode } from './atlasData.js';
import FilterRail, { ActiveFilterChips } from '@/components/hybrid/FilterRail';
import {
  loadFacetMap, facetOptions, facetLabel, matchesQuery,
  paramList, withParam, toggleParam, passesFacet,
} from '@/lib/pseo/facetTags';

/**
 * Concepts A — Production Atlas.
 * Editorial split hero with a linked system map, a learning-path ribbon,
 * then one chapter per group rendering every node from concepts.json.
 *
 * No counts, tallies, dates or status labels anywhere in this UI.
 * Chapter/stage numerals are reading order only.
 * Filter Rail Batch 1: URL state ?q=&chapter=&dest=&stage=&deeper=&sort=az
 * (OR within a facet, AND across). Destination + stage show on every card
 * before the click; chapters group the unfiltered index (static parity),
 * filtering or A–Z flattens to one grid.
 */

const Kicker = ({ children }) => (
  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">{children}</p>
);

/** One cell of the hero system map; the whole cell is the chapter link. */
function MapCell({ group, label, sub, hot = false, className = '' }) {
  return (
    <a
      href={`#${groupAnchor(group)}`}
      className={`group flex min-h-[64px] flex-col items-center justify-center rounded-xl border px-3 py-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500 ${
        hot
          ? 'border-rust-500 bg-rust-500 hover:bg-rust-600'
          : 'border-paper-500 bg-paper-50 hover:border-rust-500'
      } ${className}`}
    >
      <span className={`font-mono text-[13px] font-bold tracking-wide ${hot ? 'text-[#FAF8F4]' : 'text-ink group-hover:text-rust-600'}`}>
        {label}
      </span>
      {sub && (
        <span className={`mt-0.5 font-mono text-[11px] ${hot ? 'text-[#F3CDBB]' : 'text-ink-faint'}`}>{sub}</span>
      )}
    </a>
  );
}

const MapArrow = () => (
  <span aria-hidden="true" className="flex rotate-90 items-center justify-center font-bold text-rust-500 sm:rotate-0">
    →
  </span>
);

/**
 * The system every concept belongs to, as real linked HTML (not an SVG
 * picture): text stays legible at phone width and every box is a chapter
 * link. Flow stacks vertically on small screens.
 */
function SystemMap() {
  return (
    <div className="rounded-[22px] border border-paper-500 bg-gradient-to-br from-paper-50 via-paper to-rust-500/10 p-5 shadow-[0_24px_50px_rgba(90,55,15,0.10)] sm:p-6">
      <Kicker>The system every concept belongs to</Kicker>
      <div className="mt-5 grid grid-cols-1 items-stretch gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1.2fr_auto_1fr]">
        <div className="flex flex-col justify-center gap-2">
          <MapCell group="Ingestion, Movement & CDC" label="SOURCES" sub="apps · APIs" />
        </div>
        <MapArrow />
        <div className="flex flex-col justify-center gap-2">
          <MapCell group="Ingestion, Movement & CDC" label="INGESTION" sub="CDC · ELT" />
        </div>
        <MapArrow />
        <div className="flex flex-col gap-2">
          <MapCell group="Storage & Warehousing" label="BRONZE" sub="raw" />
          <MapCell group="Open Table & File Formats" label="SILVER" sub="cleaned" />
          <MapCell group="Data Modeling" label="GOLD" sub="gated" hot />
        </div>
        <MapArrow />
        <div className="flex flex-col justify-center gap-2">
          <MapCell group="Semantic Layer, OLAP & BI" label="SEMANTIC" sub="metrics" />
          <MapCell group="Semantic Layer, OLAP & BI" label="BI · AI" sub="dashboards" />
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <MapCell group="Data Modeling" label="MODELING" sub="grain · SCD" />
        <MapCell group="Transformation & Orchestration" label="ORCHESTRATE" sub="dbt · Airflow" />
        <MapCell group="Performance & Engine Internals" label="PERFORMANCE" sub="pruning" />
        <MapCell group="Practice, Role & Career" label="PRACTICE" sub="lifecycle" />
      </div>
      <a
        href={`#${groupAnchor('Management & Governance')}`}
        className="mt-2 block rounded-xl bg-ink px-4 py-4 text-center transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500"
      >
        <span className="block font-mono text-[13px] font-bold tracking-wide text-paper">
          GOVERNANCE &amp; QUALITY GATES — UNDER EVERY LAYER
        </span>
        <span className="mt-1 block font-mono text-[11px] leading-relaxed text-[#D8D2C4]">
          contracts · lineage · schema drift · checks before Gold
        </span>
      </a>
      <p className="mt-4 border-t border-dashed border-paper-500 pt-3 text-[13px] leading-relaxed text-ink-muted">
        Follow the map in flow order, then pick your layer. Each box opens its chapter below — storage
        at the base, governance under everything, metrics and AI only on gated Gold tables.
      </p>
    </div>
  );
}

function StageRibbon() {
  return (
    <nav aria-label="Learning path" className="overflow-hidden rounded-[18px] border border-paper-500 bg-paper-50">
      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {STAGES.map((stage, i) => (
          <li key={stage.title} className="border-paper-500 [&:not(:first-child)]:border-t sm:[&:nth-child(2)]:border-t-0 lg:[&:nth-child(3)]:border-t-0 xl:[&:not(:first-child)]:border-l xl:[&:not(:first-child)]:border-t-0">
            <a
              href={`#${groupAnchor(stage.group)}`}
              className="group relative block h-full px-5 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-rust-500"
            >
              <span aria-hidden="true" className="font-serif text-xl italic text-rust-500">{i + 1}</span>
              <span aria-hidden="true" className="absolute right-4 top-4 font-bold text-rust-300 group-hover:text-rust-500">
                {i === STAGES.length - 1 ? '✓' : '→'}
              </span>
              <span className="mt-1 block font-serif text-[17px] font-semibold leading-snug text-ink group-hover:text-rust-600">
                {stage.title}
              </span>
              <span className="mt-1 block text-[12.5px] leading-relaxed text-ink-muted">{stage.promise}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function ConceptCard({ node, primers, facet, showChapter = false }) {
  const { primary, secondary } = resolveNode(node, primers);
  return (
    <article className="flex flex-col gap-2.5 rounded-[18px] border border-paper-500 bg-paper-50 p-5 transition-colors hover:border-rust-300">
      {(showChapter || facet?.stage) && (
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-rust-500">
          {showChapter ? node.group : ''}
          {showChapter && facet?.stage ? ' · ' : ''}
          {facet?.stage ? facetLabel(facet.stage) : ''}
        </p>
      )}
      <h3 className="font-serif text-[22px] font-semibold leading-tight">
        <Link
          to={primary.url}
          className="inline-flex min-h-[44px] items-center text-ink decoration-rust-500 decoration-2 underline-offset-4 hover:text-rust-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500"
        >
          {node.name}
        </Link>
      </h3>
      <p className="flex-1 text-[14.5px] leading-relaxed text-ink-muted">{HOOKS[node.slug] || node.note}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-paper-500 pt-3">
        <Link
          to={primary.url}
          aria-label={`${primary.label}: ${node.name}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-[13.5px] font-bold text-rust-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500"
        >
          {primary.label} <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
        {secondary.map((s) => (
          <Link
            key={s.url}
            to={s.url}
            aria-label={s.title || `${s.label}: ${node.name}`}
            className="text-[13px] font-semibold text-ink-muted underline-offset-4 hover:text-rust-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500"
          >
            {s.title || s.label}
          </Link>
        ))}
      </div>
    </article>
  );
}

/** Featured concept borrowed from option C, inside the Modeling chapter. */
function FeaturedCardinality({ node, primers }) {
  const { primary, secondary } = resolveNode(node, primers);
  return (
    <article className="mb-5 grid items-center gap-6 rounded-[22px] border border-paper-500 bg-gradient-to-br from-paper-50 via-paper to-rust-500/10 p-6 sm:p-7 lg:grid-cols-[1.05fr_0.95fr]">
      <div>
        <Kicker>Featured concept · Data Modeling</Kicker>
        <h3 className="mt-3 font-serif text-[32px] font-semibold leading-tight">
          <Link to={primary.url} className="text-ink hover:text-rust-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500">
            Cardinality: why your join just multiplied revenue
          </Link>
        </h3>
        <p className="mt-3 leading-relaxed text-ink-muted">
          The query was valid. The grain assumption underneath it was never written down. One-to-many
          fanout, the checks that catch it before Gold, and the dbt test that keeps it caught.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link
            to={primary.url}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-rust-500 px-5 py-2.5 text-[15px] font-bold text-[#FAF8F4] transition-colors hover:bg-rust-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500"
          >
            {primary.label} <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
          {secondary.map((s) => (
            <Link key={s.url} to={s.url} className="font-semibold text-rust-600 underline-offset-4 hover:underline">
              {s.title || s.label} →
            </Link>
          ))}
        </div>
      </div>
      <div>
        <GroupDiagram kind="fanout" />
        <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">
          One order, many items, one repeated measure. Aggregate to order grain first — or sum the
          item measure instead.
        </p>
      </div>
    </article>
  );
}

export function ProductionAtlas() {
  const [params, setParams] = useSearchParams();
  const [facetMap, setFacetMap] = useState(null);
  useEffect(() => {
    let live = true;
    loadFacetMap('concepts').then((m) => { if (live) setFacetMap(m); })
      .catch(() => { if (live) setFacetMap(new Map()); });
    return () => { live = false; };
  }, []);
  const q = params.get('q') || '';
  const sort = params.get('sort') === 'az' ? 'az' : 'production';
  const selChapter = paramList(params, 'chapter');
  const selDest = paramList(params, 'dest');
  const selStage = paramList(params, 'stage');
  const selDeeper = paramList(params, 'deeper');
  const fOf = (n) => facetMap?.get(n.slug) || null;
  const setParam = (key, value) => setParams(withParam(params, key, value), { replace: true });
  const toggle = (key, value) => setParams(toggleParam(params, key, value), { replace: true });
  const clearAll = () => setParams(new URLSearchParams(), { replace: true });

  const visible = useMemo(() => {
    const out = data.nodes.filter((n) => {
      const f = fOf(n);
      const deeper = [
        ...(f?.hasTool ? ['tool'] : []),
        ...(f?.hasHowto ? ['howto'] : []),
        ...(f?.hasDiagram ? ['diagram'] : []),
      ];
      return passesFacet(selChapter, [f?.chapter])
        && passesFacet(selDest, [f?.destinationType || resolveNode(n, data.primers).primary.kind])
        && passesFacet(selStage, [f?.stage])
        && passesFacet(selDeeper, deeper)
        && matchesQuery(`${n.name} ${n.group} ${HOOKS[n.slug] || ''} ${(f?.aliases || []).join(' ')}`, q);
    });
    return sort === 'az' ? [...out].sort((a, b) => a.name.localeCompare(b.name)) : out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facetMap, params, q, sort]);
  const filtering = Boolean(q.trim() || selChapter.length || selDest.length ||
    selStage.length || selDeeper.length);
  const flat = filtering || sort === 'az';
  const cardinality = data.nodes.find((n) => n.slug === 'cardinality');

  const railGroups = [
    { key: 'chapter', heading: 'Chapter', selected: selChapter,
      onToggle: (v) => toggle('chapter', v),
      // Production (chapter) order, not alphabetical.
      options: data.groups.map((g) => {
        const value = fOf(data.nodes.find((n) => n.group === g))?.chapter;
        return value ? { value, label: g } : null;
      }).filter(Boolean) },
    { key: 'dest', heading: 'Opens', selected: selDest,
      onToggle: (v) => toggle('dest', v),
      options: facetOptions(data.nodes, (n) => [fOf(n)?.destinationType]) },
    { key: 'stage', heading: 'Stage', selected: selStage,
      onToggle: (v) => toggle('stage', v),
      options: facetOptions(data.nodes, (n) => [fOf(n)?.stage]) },
    { key: 'deeper', heading: 'Go deeper', selected: selDeeper,
      onToggle: (v) => toggle('deeper', v),
      options: [
        { value: 'tool', label: 'Has a tool' },
        { value: 'howto', label: 'Has a how-to' },
        { value: 'diagram', label: 'Has a diagram' },
      ] },
  ];
  const chips = [
    ...selChapter.map((v) => ({ key: `chapter:${v}`, label: facetLabel(v), onRemove: () => toggle('chapter', v) })),
    ...selDest.map((v) => ({ key: `dest:${v}`, label: facetLabel(v), onRemove: () => toggle('dest', v) })),
    ...selStage.map((v) => ({ key: `stage:${v}`, label: facetLabel(v), onRemove: () => toggle('stage', v) })),
    ...selDeeper.map((v) => ({ key: `deeper:${v}`,
      label: { tool: 'Has a tool', howto: 'Has a how-to', diagram: 'Has a diagram' }[v] || v,
      onRemove: () => toggle('deeper', v) })),
  ];

  return (
    <div className="mx-auto deh-frame px-4 pb-4 pt-10 sm:px-6">
      {/* Hero */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-paper-500 pb-4">
        <Kicker>Concepts · The production atlas</Kicker>
        <p className="font-mono text-[12px] uppercase tracking-[0.08em] text-ink-muted">
          Snowflake · dbt · Airflow · SodaCL
        </p>
      </div>

      <div className="grid items-center gap-10 py-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12">
        <div>
          <h1 className="font-serif text-[42px] font-semibold leading-[1.05] sm:text-6xl">
            Concepts, in <em className="text-rust-500">production order.</em>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-muted">
            Every concept opens its deepest page — the mechanism, the diagram, the failure mode and
            the decision it forces, in the order they bite on a real Snowflake, dbt and Airflow
            estate. By{' '}
            <Link to="/about/" className="font-semibold text-rust-600 underline-offset-4 hover:underline">
              Sainath Reddy
            </Link>
            .
          </p>
          <div className="relative mt-7 max-w-xl">
            <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" />
            <label htmlFor="concept-search" className="sr-only">Search concepts</label>
            <input
              id="concept-search"
              type="search"
              value={q}
              onChange={(e) => setParam('q', e.target.value)}
              placeholder="Search concepts…"
              className="w-full rounded-2xl border border-paper-500 bg-paper-50 py-3.5 pr-4 text-[15px] text-ink shadow-[0_12px_32px_rgba(80,55,20,0.09)] placeholder:text-ink-faint focus:border-rust-500 focus:outline-none focus:ring-2 focus:ring-rust-500/30"
              style={{ paddingLeft: '3rem' }}
            />
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <a
              href={`#${groupAnchor(STAGES[0].group)}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-rust-500 px-6 py-3 text-[15px] font-bold text-[#FAF8F4] transition-colors hover:bg-rust-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500"
            >
              Start the learning path <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </a>
            <a
              href="#browse"
              className="inline-flex min-h-11 items-center rounded-xl border border-paper-500 bg-paper-50 px-6 py-3 text-[15px] font-bold text-ink transition-colors hover:border-rust-500 hover:text-rust-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500"
            >
              Browse by group
            </a>
          </div>
        </div>
        <SystemMap />
      </div>

      <StageRibbon />

      {/* Browse */}
      <section id="browse" aria-label="Browse concepts by group" className="scroll-mt-24">
        <div className="mt-14 border-t-[3px] border-ink pt-7">
          <Kicker>Browse by group</Kicker>
          <h2 className="mt-2.5 font-serif text-4xl font-semibold leading-tight">
            Chapters, not a link wall.
          </h2>
          <p className="mt-2.5 max-w-2xl leading-relaxed text-ink-muted">
            Open any concept and you land on the page that holds that intent — a production article,
            a primer, or the glossary definition.
          </p>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
          <FilterRail groups={railGroups} activeChips={chips} onClearAll={clearAll}
            sort={{ value: sort,
              options: [{ value: 'production', label: 'Production order' }, { value: 'az', label: 'A–Z' }],
              onChange: (v) => setParam('sort', v === 'production' ? '' : v) }} />
          <div className="min-w-0">
            <div className="mb-4"><ActiveFilterChips chips={chips} onClearAll={clearAll} /></div>
            <p aria-live="polite" className="sr-only">
              {filtering ? 'Showing matching concepts.' : 'Showing every concept.'}
            </p>
            {flat ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {visible.map((n) => (
                  <ConceptCard key={n.slug} node={n} primers={data.primers} facet={fOf(n)} showChapter />
                ))}
              </div>
            ) : data.groups.map((g, gi) => {
              const rows = visible.filter((n) => n.group === g);
              if (!rows.length) return null;
              // Featured Cardinality replaces its grid card — rendering both
              // gave 102 cards for 101 concepts (30 Dec rendered count).
              const featured = g === 'Data Modeling'
                ? rows.find((n) => n.slug === cardinality?.slug) || null
                : null;
              const gridRows = featured
                ? rows.filter((n) => n.slug !== featured.slug)
                : rows;
              const meta = GROUP_META[g] || {};
              return (
                <section key={g} id={groupAnchor(g)} aria-labelledby={`${groupAnchor(g)}-title`} className="scroll-mt-24">
                  <div className="mt-14 grid items-center gap-5 md:grid-cols-[72px_1fr_320px] md:gap-7 first:mt-0">
                    <span aria-hidden="true" className="font-serif text-5xl italic leading-none text-rust-500 md:text-6xl">
                      {String(gi + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <Kicker>{meta.short || g}</Kicker>
                      <h2 id={`${groupAnchor(g)}-title`} className="mt-1.5 font-serif text-[32px] font-semibold leading-tight">
                        {g}
                      </h2>
                      <p className="mt-2 max-w-2xl leading-relaxed text-ink-muted">{meta.promise}</p>
                    </div>
                    {meta.diagram && <GroupDiagram kind={meta.diagram} className="max-w-[420px] md:max-w-none" />}
                  </div>
                  <div className="mt-6">
                    {featured && (
                      <FeaturedCardinality node={featured} primers={data.primers} />
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                      {gridRows.map((n) => (
                        <ConceptCard key={n.slug} node={n} primers={data.primers} facet={fOf(n)} />
                      ))}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </div>

        {!visible.length && (
          <div className="mt-12 rounded-[18px] border border-paper-500 bg-paper-50 p-8 text-center">
            <p className="font-serif text-2xl font-semibold">Nothing matches that search.</p>
            <p className="mt-2 text-ink-muted">Try a shorter term — “grain”, “CDC”, “contract” — or clear the filters.</p>
            <button
              type="button"
              onClick={clearAll}
              className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-rust-500 px-5 py-2.5 font-bold text-[#FAF8F4] hover:bg-rust-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust-500"
            >
              Show every concept
            </button>
          </div>
        )}
      </section>

      <div className="mt-16">
        <DarkNewsletterBlock />
      </div>
    </div>
  );
}
