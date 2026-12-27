import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, Copy, Search, X } from 'lucide-react';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import { generateBreadcrumbs, SITE_CONFIG } from '@/lib/seoConfig';
import { getResolvedRelated } from '@/lib/pseo/corpusLoader';
import { groupLinks } from '@/lib/pseo/relatedLinks';
import DarkNewsletterBlock from '@/components/hybrid/DarkNewsletterBlock';
import SkillGuideCard from '@/components/SkillGuideCard';
import FilterRail, { ActiveFilterChips } from '@/components/hybrid/FilterRail';
import { loadFacetMap, facetOptions, facetLabel, matchesQuery, paramList, withParam, toggleParam, passesFacet, FIX_TIME_ORDER } from '@/lib/pseo/facetTags';
import { truncateMetaDescription, guideHubTitle, guideHubDescription, canonicalFor, fitLongTitle } from '@/lib/pseo/pageMeta';
import { firstSentence, assignCodeToSteps, howtoContract, stripFirstSentence, dedupeFaqs } from '@/lib/u2CompareHowto';
import U2NextStepLadder from '@/components/U2NextStepLadder';
import { errorVerifyText, HUB_STANDFIRST } from '@/lib/u2t3.js';
import { copyText } from '@/utils/copyText';
import { getParkedSsgContent } from '@/utils/ssgArticle';
import { isChunkLoadError, reloadForStaleChunk } from '@/utils/chunkReload';
import DOMPurify from 'dompurify';
import { useStoryLite } from '@/hooks/useStoryLite';

// How-to task matrix + error-fix guides (pSEO Batch 1, 19 Dec 2026).
// Held noindex behind the AdSense gate (see adsenseQualityGate.js) until approval.
//
// Hybrid design (surface 4/6), presentation only — data loading, meta,
// noindex (via MetaTags/gate), links and related-resolution are unchanged:
//   hub    = A editorial hero + C dense index, grouped by platform,
//            filterable by platform chip + search (client-side, as data allows)
//   detail = v3 content-first (one breadcrumb, title + inline byline,
//            TL;DR above fold, slim desktop right rail, mobile sibling
//            disclosure after content, one dark Weekly block at the end;
//            nothing sticky/floating, no clamped/ellipsised text)
// Shared hybrid components did not exist yet when this was built, so these
// are implemented inline with Tailwind semantic tokens (paper/ink/rust).
const HOWTO_FILES = ['snowflake', 'dbt', 'bigquery', 'databricks', 'airflow', 'duckdb', 'spark', 'trino', 'kafka', 'postgres', 'sql', 'aws', 'duckdb-batch4', 'spark-batch4', 'trino-batch4'];

async function loadGuides(kind) {
  // Chunk failures PROPAGATE: swallowing them as [] made a stale-deploy
  // chunk 404 render as "Guide not found" for a guide that exists.
  // Callers route chunk errors to reloadForStaleChunk / retry.
  if (kind === 'errors' || kind === 'reference') {
    const chunks = await Promise.all(
      [kind, 'batch4'].map((f) => import(`@/data/pseo/${kind}/${f}.json`).then((m) => m.default))
    );
    return chunks.flat();
  }
  const chunks = await Promise.all(
    HOWTO_FILES.map((p) => import(`@/data/pseo/howto/${p}.json`).then((m) => m.default))
  );
  return chunks.flat();
}

const KIND_LABEL = { 'how-to': 'How-to', errors: 'Error fix', reference: 'Reference' };

// Display/grouping-only platform normalisation: the corpora mix casings and
// vendor prefixes ("Google BigQuery" vs "bigquery", "Apache Kafka" vs
// "Kafka"). Grouping by the raw value would split one platform into two
// index sections. Guide data itself is never rewritten.
const PLATFORM_ALIASES = {
  'google bigquery': 'bigquery',
  'apache spark': 'spark',
  'apache kafka': 'kafka',
  postgresql: 'postgres',
};
const PLATFORM_LABELS = {
  snowflake: 'Snowflake', dbt: 'dbt', bigquery: 'BigQuery', databricks: 'Databricks',
  airflow: 'Airflow', duckdb: 'DuckDB', spark: 'Spark', 'spark-sql': 'Spark SQL',
  trino: 'Trino', kafka: 'Kafka', postgres: 'Postgres', sql: 'SQL', aws: 'AWS', python: 'Python',
  'delta lake / databricks': 'Delta Lake / Databricks',
  'databricks / spark': 'Databricks / Spark',
};
const platformKey = (platform) => {
  const raw = String(platform || 'Other').trim().toLowerCase();
  return PLATFORM_ALIASES[raw] || raw;
};
const platformLabel = (platform) =>
  PLATFORM_LABELS[platformKey(platform)] || String(platform || 'Other');

const slugifyId = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const FAMILIES=[['Ingestion','ingest|load|copy|api|file|cdc|stream|kafka|connect'],['Modelling','scd|dimension|fact|star|model|snapshot|merge|upsert|deduplic'],['Quality','quality|test|valid|reconcil|anomal|null|duplicate'],['Governance','mask|security|row-level|access|policy|retention|tag'],['Performance','optimi|partition|cluster|slow|storage|cost|index'],['Operations','backfill|schedule|retry|monitor|schema|migrat|deploy']];
const familyOf=(g)=>{const s=`${g.task||''} ${g.title||''}`.toLowerCase();const f=FAMILIES.find(([,re])=>new RegExp(re).test(s));return f?f[0]:'Operations';};
const difficultyOf=(g)=>{const n=(g.steps?.length||0)+(g.codeExamples?.length||0)*2;return n>=11?'Advanced':n>=8?'Intermediate':'Beginner';};

/* ---------------------------------- shared bits ---------------------------------- */


// Tier 1 story-lite (src/hooks/useStoryLite.js + story-lite.css):
// useStoryLite(ref, deps) arms [data-story] descendants and reveals them
// on intersection; variants rise|pop|fade, stagger for a container's
// children. Markup is final-state-first: no-JS, SSG and reduced-motion
// readers see the complete content. The optional index adds a capped
// transition delay so a group already in view still sequences.
const storyProps = (kind, i = 0) => ({
  'data-story': kind,
  ...(i ? { style: { transitionDelay: `${Math.min(i, 7) * 70}ms` } } : {}),
});

// Copy morph: Copy/Copied labels stacked in one grid cell crossfade/slide
// (no width shift — min-width reserves the longer label), the check draws
// via the shared .qm-copy-btn.is-copied contract (query-motion.css), and
// motion-safe keeps it instant under prefers-reduced-motion. Feedback is
// shown only when copyText confirms the clipboard actually received it.
const CopyButton = ({ text, label = 'Copy code' }) => {
  const [state, setState] = useState('idle'); // idle | copied | failed
  const copied = state === 'copied';
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const onCopy = async () => {
    const ok = await copyText(text || '');
    setState(ok ? 'copied' : 'failed');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), ok ? 1600 : 3200);
  };
  const face = 'col-start-1 row-start-1 inline-flex items-center gap-1 motion-safe:transition motion-safe:duration-300';
  return (
    <button type="button" aria-label={label} onClick={onCopy} data-copied={copied || undefined}
      className={`qm-copy-btn inline-flex min-h-[44px] min-w-[84px] items-center justify-center rounded-full border px-2.5 text-[12px] font-semibold motion-safe:transition-colors ${copied ? 'is-copied border-[#5CB887]/70 text-[#BFE3CF]' : 'border-[#3A352E] text-[#F1EBE2]'}`}>
      <span aria-hidden="true" className="inline-grid">
        <span className={`${face} ${state !== 'idle' ? 'opacity-0 motion-safe:-translate-y-2' : 'opacity-100'}`}>
          <Copy className="h-3.5 w-3.5" />Copy
        </span>
        <span className={`${face} ${copied ? 'story-copy-swap opacity-100' : 'opacity-0 motion-safe:translate-y-2'}`}>
          <Check className="h-3.5 w-3.5" />Copied
        </span>
        <span className={`${face} ${state === 'failed' ? 'opacity-100' : 'opacity-0 motion-safe:translate-y-2'}`}>
          <X className="h-3.5 w-3.5" />Copy failed
        </span>
      </span>
      <span role="status" className="sr-only">{copied ? 'Copied to clipboard' : state === 'failed' ? 'Copy failed — select the text and copy manually' : ''}</span>
    </button>
  );
};

const CodeBlock = ({ example, storyIndex }) => (
  <>
    <figure {...(storyIndex != null ? storyProps('pop', storyIndex) : {})}
      className="deh-codeblock my-6 overflow-hidden rounded-2xl border border-[#3A352E] bg-[#201D19]">
      <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[#3A352E] px-4 py-2.5">
        <span className="min-w-0 text-[13px] font-medium leading-snug text-[#F1EBE2] [overflow-wrap:anywhere]">{example.title || 'Code'}</span>
        <span className="flex shrink-0 items-center gap-2">{example.language && <span className="font-mono text-[11px] uppercase tracking-wide text-[#C98A6B]">{example.language}</span>}<CopyButton text={example.code || ''} /></span>
      </figcaption>
      {/* Wrap, never clip: every character visible without sideways
          scrolling (owner SCD page, 26 Dec 2026). Copy stays exact. */}
      <pre className="article-code-pre overflow-x-auto whitespace-pre-wrap p-4 font-mono text-[13px] leading-relaxed text-[#F1EBE2] [overflow-wrap:break-word] [word-break:break-word]">
        <code className="whitespace-pre-wrap [overflow-wrap:anywhere]">{example.code}</code>
      </pre>
    </figure>
    {example.explanation && (
      <p className="-mt-2 hyphens-none text-[15px] leading-relaxed text-ink-body [overflow-wrap:anywhere]">{example.explanation}</p>
    )}
  </>
);

const SectionList = ({ heading, items, numbered = false, story, storyOffset = 0 }) =>
  items?.length ? (
    <section id={slugifyId(heading)} className="mt-12 scroll-mt-32 lg:scroll-mt-24">
      <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">{heading}</h2>
      {items.map((item, i) =>
        typeof item === 'string' ? (
          <p key={i} {...(story ? storyProps(story, storyOffset + i) : {})} className="mt-3 text-[16px] leading-relaxed text-ink-body">{item}</p>
        ) : (
          <div key={i} {...(story ? storyProps(story, storyOffset + i) : {})} className="mt-7 flex gap-4">
            {numbered && (
              <span aria-hidden="true" className="mt-0.5 shrink-0 font-mono text-[13px] font-medium text-rust-600">
                {String(i + 1).padStart(2, '0')}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="font-serif text-[20px] font-semibold leading-snug text-ink">{item.title}</h3>
              <p className="mt-2 whitespace-pre-line text-[16px] leading-relaxed text-ink-body [overflow-wrap:anywhere]">{item.body}</p>
              {item.code && <CodeBlock example={{ code: item.code, language: item.language || item.codeLanguage, title: item.codeTitle }} />}
            </div>
          </div>
        )
      )}
    </section>
  ) : null;

const BulletSection = ({ heading, items, story, storyOffset = 0 }) =>
  items?.length ? (
    <section id={slugifyId(heading)} className="mt-12 scroll-mt-32 lg:scroll-mt-24">
      <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">{heading}</h2>
      <ul className="mt-4 space-y-2.5">
        {items.map((p, i) => (
          <li key={i} {...(story ? storyProps(story, storyOffset + i) : {})} className="flex gap-3 text-[16px] leading-relaxed text-ink-body">
            <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-rust-500" />
            <span className="[overflow-wrap:anywhere]">{p}</span>
          </li>
        ))}
      </ul>
    </section>
  ) : null;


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

/* ------------------------------------- hub ------------------------------------- */

export const PseoGuideHubPage = ({ kind }) => {
  const [guides, setGuides] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [params,setParams]=useSearchParams();
  const searchQuery=params.get('q')||''; const sort=params.get('sort')||'platform';
  const selectedPlatforms=(params.get('platform')||'').split(',').filter(Boolean);
  const selectedFamilies=(params.get('family')||'').split(',').filter(Boolean);
  const selectedDifficulty=params.get('difficulty')||'';
  const [facetMap,setFacetMap]=useState(null);
  useEffect(()=>{ if(kind==='errors'||kind==='reference') loadFacetMap(kind).then(setFacetMap).catch(()=>setFacetMap(new Map())); },[kind]);
  const fOf=(g)=>facetMap?.get(g.slug)||null;
  const selType=paramList(params,'type'), selSeverity=paramList(params,'severity'),
        selFix=paramList(params,'fix'), selTopic=paramList(params,'topic'),
        selLoss=params.get('loss')==='1';
  const setParam=(k,v)=>{const n=new URLSearchParams(params); if(v)n.set(k,v);else n.delete(k); setParams(n,{replace:true});};
  const setSearchQuery=(v)=>setParam('q',v);
  const toggle=(k,list,v)=>setParam(k,(list.includes(v)?list.filter(x=>x!==v):[...list,v]).join(','));
  useEffect(() => {
    setLoaded(false);
    loadGuides(kind).then((all) => { setGuides(all); setLoaded(true); })
      .catch((err) => { if (isChunkLoadError(err)) reloadForStaleChunk(); setLoaded(true); });
  }, [kind]);
  const title = guideHubTitle(kind);
  const breadcrumbs = generateBreadcrumbs(`/${kind}`, title);

  const platforms = useMemo(() => {
    const counts = new Map();
    guides.forEach((g) => {
      const key = platformKey(g.platform);
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return [...counts.entries()]
      .map(([key, count]) => ({ key, count, label: PLATFORM_LABELS[key] || key }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [guides]);

  const filtered = useMemo(() => {
    let out = guides;
    if (selectedPlatforms.length) out = out.filter((g) => selectedPlatforms.includes(platformKey(g.platform)));
    if (kind==='how-to' && selectedFamilies.length) out = out.filter((g) => selectedFamilies.includes(familyOf(g)));
    if (kind==='how-to' && selectedDifficulty) out = out.filter((g) => difficultyOf(g)===selectedDifficulty);
    if (kind==='errors') out = out.filter((g)=>{ const f=fOf(g);
      return passesFacet(selType,[f?.errorType,...(f?.secondaryErrorTypes||[])])
        && passesFacet(selSeverity,[f?.severity]) && passesFacet(selFix,[f?.fixTime])
        && (!selLoss || f?.dataLossRisk); });
    if (kind==='reference') out = out.filter((g)=>{ const f=fOf(g);
      return passesFacet(selType,[f?.type]) && passesFacet(selTopic,[f?.topic]); });
    if (searchQuery.trim()) out=out.filter((g)=>{ const f=fOf(g);
      return matchesQuery(`${g.title} ${g.shortAnswer||''} ${g.task||''} ${(g.keywords||[]).join(' ')} ${platformLabel(g.platform)} ${g.errorMessage||''} ${g.errorMessageSource||''} ${(f?.searchTerms||[]).join(' ')} ${(f?.functionNameCandidates||[]).join(' ')}`, searchQuery); });
    if(sort==='az') out=[...out].sort((a,b)=>a.title.localeCompare(b.title));
    if(sort==='fastest') out=[...out].sort((a,b)=>(FIX_TIME_ORDER[fOf(a)?.fixTime]??9)-(FIX_TIME_ORDER[fOf(b)?.fixTime]??9)||a.title.localeCompare(b.title));
    if(kind==='how-to' && sort==='newest') out=[...out].sort((a,b)=>String(b.lastUpdated).localeCompare(String(a.lastUpdated)));
    return out;
  }, [guides, searchQuery, params, facetMap]);

  // Dense index grouped by platform, largest group first.
  const groups = useMemo(() => {
    const byKey = new Map();
    filtered.forEach((g) => {
      const key = platformKey(g.platform);
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push(g);
    });
    if (sort==='az'||sort==='fastest') return [{ key:'all', label:'', items:filtered }];
    return [...byKey.entries()]
      .map(([key, items]) => ({ key, label: PLATFORM_LABELS[key] || key, items }))
      .sort((a, b) => b.items.length - a.items.length || a.label.localeCompare(b.label));
  }, [filtered, sort]);

  const resultsRef = useRef(null);
  useScrollResultsIntoView(resultsRef, params.toString());
  const storyRef = useRef(null);
  useStoryLite(storyRef, [filtered.length, loaded]);

  return (
    <>
      <MetaTags title={title} description={guideHubDescription(kind)}
        type="website" url={canonicalFor(`/${kind}`)} breadcrumbs={breadcrumbs} />
      <div className="bg-paper px-4 pb-16 pt-6 text-ink sm:px-6 lg:px-0">
        <div ref={storyRef} className="mx-auto deh-frame">
          <Breadcrumbs breadcrumbs={breadcrumbs} />

          {/* U2 T2: ink cover on the how-to hub (section front);
              errors/reference keep the editorial hero until T3 */}
          {kind === 'how-to' ? (
            <header className="u2t2-cover">
              <div className="u2t2-mast"><span>How-to</span><span>Result first, code in-step</span></div>
              <h1>Guides that end with <em>something working.</em></h1>
              <p className="u2t2-standfirst">
                Every guide opens with the result, what you need before you start,
                and the decision to make first — then numbered steps with the
                code inside the step that needs it.
              </p>
              <div className="relative mt-8 max-w-xl text-left">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
                <input type="text" value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter guides…" aria-label={`Search ${title}`}
                  className="w-full rounded-2xl border border-paper-500 bg-paper-50 py-3.5 pl-12 pr-11 text-[16px] text-ink placeholder:text-ink-faint focus:border-rust-500 focus:outline-none" />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-faint hover:text-ink">
                    <X className="h-5 w-5" />
                  </button>
                )}
              </div>
            </header>
          ) : (
          <header className="mx-auto max-w-3xl pb-10 pt-8 text-center sm:pt-12">
            <p className="kicker">
              {KIND_LABEL[kind] || kind}
            </p>
            <h1 className="mt-4 font-serif text-[38px] font-semibold leading-[1.08] tracking-tight text-ink sm:text-[52px]">{title}</h1>
            <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-ink-muted">
              {HUB_STANDFIRST[kind] || 'Written from production practice — what breaks, what I check first, and the code I actually run.'}
            </p>
            <div className="relative mx-auto mt-8 max-w-xl text-left">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={kind==='errors' ? 'Paste an error message or code…' : kind==='reference' ? 'Search functions, commands, syntax…' : 'Filter guides…'}
                aria-label={`Search ${title}`}
                className="w-full rounded-2xl border border-paper-500 bg-paper-50 py-3.5 pl-12 pr-11 text-[16px] text-ink shadow-[0_10px_30px_rgba(80,55,20,0.08)] placeholder:text-ink-faint focus:border-rust-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-faint transition-colors hover:text-ink"
                >
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>
          </header>
          )}

          {!loaded && (
            <div className="overflow-hidden rounded-2xl border border-paper-500 bg-paper-50" aria-busy="true">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="border-b border-paper-500/70 px-5 py-4 last:border-b-0">
                  <div className="h-4 w-2/5 animate-pulse rounded bg-paper-400" />
                  <div className="mt-2 h-3.5 w-4/5 animate-pulse rounded bg-paper-300" />
                </div>
              ))}
              <span className="sr-only">Loading guides…</span>
            </div>
          )}
          {loaded && (() => {
            const tog = (k, v) => setParams(toggleParam(params, k, v), { replace: true });
            const facetGroups = [
              { key: 'platform', heading: 'Platform', selected: selectedPlatforms,
                onToggle: (v) => tog('platform', v),
                options: platforms.map((p) => ({ value: p.key, label: p.label })) },
              ...(kind === 'how-to' ? [
                { key: 'family', heading: 'Task family', selected: selectedFamilies,
                  onToggle: (v) => tog('family', v),
                  options: FAMILIES.map(([f]) => ({ value: f, label: f })) },
                { key: 'difficulty', heading: 'Difficulty',
                  selected: selectedDifficulty ? [selectedDifficulty] : [],
                  onToggle: (v) => setParam('difficulty', selectedDifficulty === v ? '' : v),
                  options: ['Beginner', 'Intermediate', 'Advanced'].map((d) => ({ value: d, label: d })) },
              ] : []),
              ...(kind === 'errors' ? [
                { key: 'type', heading: 'Error type', selected: selType, onToggle: (v) => tog('type', v),
                  options: facetOptions(guides, (g) => [fOf(g)?.errorType]) },
                { key: 'severity', heading: 'Severity', selected: selSeverity, onToggle: (v) => tog('severity', v),
                  options: facetOptions(guides, (g) => [fOf(g)?.severity]) },
                { key: 'fix', heading: 'Fix time', selected: selFix, onToggle: (v) => tog('fix', v),
                  options: facetOptions(guides, (g) => [fOf(g)?.fixTime]) },
                { key: 'loss', heading: 'Risk', selected: selLoss ? ['data-loss'] : [],
                  onToggle: () => setParam('loss', selLoss ? '' : '1'),
                  options: [{ value: 'data-loss', label: 'Data-loss risk in the quick fix' }] },
              ] : []),
              ...(kind === 'reference' ? [
                { key: 'type', heading: 'Type', selected: selType, onToggle: (v) => tog('type', v),
                  options: facetOptions(guides, (g) => [fOf(g)?.type]) },
                { key: 'topic', heading: 'Topic', selected: selTopic, onToggle: (v) => tog('topic', v),
                  options: facetOptions(guides, (g) => [fOf(g)?.topic]) },
              ] : []),
            ];
            const chips = facetGroups.flatMap((gr) => gr.selected.map((v) => ({
              key: `${gr.key}-${v}`,
              label: gr.options.find((o) => o.value === v)?.label || facetLabel(v),
              onRemove: () => gr.onToggle(v),
            })));
            const sortOptions = kind === 'errors'
              ? [{ value: 'platform', label: 'Most useful' }, { value: 'fastest', label: 'Fastest fix' }, { value: 'az', label: 'A–Z' }]
              : kind === 'reference'
              ? [{ value: 'platform', label: 'Most useful' }, { value: 'az', label: 'A–Z' }]
              : [{ value: 'platform', label: 'Platform' }, { value: 'az', label: 'A–Z' }, { value: 'newest', label: 'Newest' }];
            const rowPills = (g) => { const f = fOf(g);
              if (kind === 'how-to') return [familyOf(g), difficultyOf(g)];
              if (kind === 'errors') return [f?.errorType && facetLabel(f.errorType),
                f?.severity && facetLabel(f.severity),
                f?.fixTime && `Fix: ${facetLabel(f.fixTime).toLowerCase()}`,
                f?.dataLossRisk && 'Data-loss risk'].filter(Boolean);
              return [f?.type && facetLabel(f.type), f?.topic && facetLabel(f.topic),
                ...(f?.functionNameCandidates || [])].filter(Boolean); };
            return (<>
              <ActiveFilterChips chips={chips} onClearAll={() => setParams({}, { replace: true })} />
              <div className="mt-4 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
                {/* [&_.bottom-0]:static — FilterRail's mobile sticky footer
                    otherwise sticks to the viewport bottom and covers the
                    active-filter chips/results scrolling beneath it. */}
                <div className="min-w-0 [&_.bottom-0]:static [&>*]:h-full">
                <FilterRail groups={facetGroups} activeChips={chips}
                  onClearAll={() => setParams({}, { replace: true })}
                  sort={{ value: sort, options: sortOptions,
                    onChange: (v) => setParam('sort', v === 'platform' ? '' : v) }} />
                </div>
                <div ref={resultsRef} className="min-w-0 scroll-mt-24">
                  {filtered.length === 0 ? (
                    <div className="rounded-2xl border border-paper-500 bg-paper-50 px-6 py-14 text-center">
                      <Search className="mx-auto mb-4 h-10 w-10 text-ink-faint" aria-hidden="true" />
                      <p className="text-[17px] text-ink-muted">No guides match those filters.</p>
                      <p className="mt-2 text-ink-muted">Shorten the pasted message to its core phrase — or start from <Link className="font-semibold text-rust-600 underline" to="/articles">Articles</Link> or <Link className="font-semibold text-rust-600 underline" to="/concepts">Concepts</Link>.</p>
                      <button onClick={() => setParams({}, { replace: true })}
                        className="mt-4 font-semibold text-rust-600 underline-offset-2 hover:underline">Clear filters</button>
                    </div>
                  ) : groups.map((group) => (
                    <section key={group.key} className="mt-8 first:mt-0" aria-label={group.label ? `${group.label} guides` : 'Guides'}>
                      {group.label && <h2 className="pb-2 font-serif text-[22px] font-semibold text-ink">{group.label}</h2>}
                      <div className="overflow-hidden rounded-2xl border border-paper-500 bg-paper-50">
                        <ul data-story="stagger" className="divide-y divide-paper-500/70">
                          {group.items.map((g) => (
                            <li key={g.slug}>
                              <Link to={`/${kind}/${g.slug}`}
                                className="group grid grid-cols-[minmax(0,1fr)_28px] items-start gap-x-4 gap-y-1.5 px-4 py-4 transition-colors hover:bg-rust-50 focus-visible:bg-rust-50 sm:px-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)_28px] md:gap-x-6 md:py-5">
                                <span className="min-w-0 font-serif text-[16px] font-semibold leading-snug text-ink [overflow-wrap:anywhere] group-hover:text-rust-700">{g.title}</span>
                                <span className="col-span-2 min-w-0 text-[14px] leading-relaxed text-ink-muted [overflow-wrap:anywhere] md:col-span-1">
                                  {kind === 'how-to' ? firstSentence(g.shortAnswer) : g.shortAnswer}
                                  <span className="mt-2 flex flex-wrap gap-1.5">
                                    {rowPills(g).map((x) => <span key={x} className="rounded-full bg-paper-300 px-2 py-0.5 font-mono text-[11px] uppercase tracking-wide text-ink-muted">{x}</span>)}
                                  </span>
                                  {g.errorMessage && (
                                    <span className="mt-2 block max-w-full overflow-x-auto whitespace-pre rounded-lg bg-[#201D19] px-3 py-2 font-mono text-[12px] leading-relaxed text-[#F1EBE2] [overflow-wrap:normal] [word-break:normal]">{g.errorMessage}</span>
                                  )}
                                </span>
                                <ArrowRight className="col-start-2 row-start-1 mt-1 h-4 w-4 shrink-0 text-ink-faint transition-all group-hover:translate-x-0.5 group-hover:text-rust-600 md:col-start-auto md:row-auto" aria-hidden="true" />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </section>
                  ))}
                </div>
              </div>
            </>);
          })()}

          <div className="mt-14">
            <DarkNewsletterBlock source={`pseo_${kind}_hub`} />
          </div>
        </div>
      </div>
    </>
  );
};

/* ----------------------------------- detail ----------------------------------- */

// Detail v3 (owner-approved 19 Dec 2026, content-first): one breadcrumb line
// (← How-to · Airflow), title + inline byline immediately, TL;DR above the
// fold, no metadata table, no sibling pills before content, no scroll-hint
// text, nothing floating/sticky. Mobile: Articles first after content, then
// a collapsed "More in X (N guides)" disclosure of plain text links, then
// other clusters, then the one newsletter. Desktop: slim right rail with
// TOC, Articles first, 3 siblings + "All N →", then other clusters — all
// plain text links. Content itself is never trimmed.
const formatUpdated = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  if (!match) return value;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${Number(match[3])} ${months[Number(match[2]) - 1]} ${match[1]}`;
};

const readMinutes = (guide) => {
  const collect = (value) => {
    if (!value) return '';
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) return value.map(collect).join(' ');
    if (typeof value === 'object') return Object.values(value).map(collect).join(' ');
    return '';
  };
  const words = collect([
    guide.shortAnswer, guide.intro, guide.causes, guide.steps, guide.fixes,
    guide.codeExamples, guide.pitfalls, guide.prevention, guide.faqs,
  ]).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
};

export const PseoGuidePage = ({ kind }) => {
  const { slug } = useParams();
  const [guide, setGuide] = useState(null);
  const [siblings, setSiblings] = useState([]);
  const [relatedLinks, setRelatedLinks] = useState(null);
  const [missing, setMissing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [facetMap, setFacetMap] = useState(null);
  const [guideLinks, setGuideLinks] = useState(null);
  const storyRef = useRef(null);
  useStoryLite(storyRef, [kind, slug, guide?.slug]);
  useEffect(() => {
    if (kind === 'how-to' || kind === 'errors') {
      import('@/data/pseo/howtoErrorsLinks.js')
        .then((m) => setGuideLinks(m.HOWTO_ERRORS_LINKS))
        .catch(() => setGuideLinks(null));
    }
  }, [kind]);
  useEffect(() => { if (kind === 'errors' || kind === 'reference') loadFacetMap(kind).then(setFacetMap).catch(() => setFacetMap(new Map())); }, [kind]);
  const guideFacets = facetMap?.get(slug) || null;
  useEffect(() => {
    // Slug/kind change: never show the previous guide (or its missing
    // state) under the new URL while the corpus loads.
    setGuide(null);
    setMissing(false);
    setLoadError(false);
    setSiblings([]);
    setRelatedLinks(null);
    let cancelled = false;
    loadGuides(kind).then((all) => {
      if (cancelled) return;
      const found = all.find((g) => g.slug === slug);
      if (found) {
        setGuide(found);
        // Same-platform siblings from the corpus already loaded for this
        // page (no extra fetch). v3 shows them only after the content
        // (mobile disclosure) or in the desktop right rail — never as
        // pills before the title/TL;DR.
        setSiblings(all);
        getResolvedRelated(kind, slug).then(setRelatedLinks).catch(() => setRelatedLinks([]));
      } else setMissing(true);
    }).catch((err) => {
      if (cancelled) return;
      // Stale chunk after a deploy: one reload fetches fresh chunks.
      // If reload is window-blocked (already tried), show retry —
      // never "not found" for a load failure.
      if (isChunkLoadError(err) && reloadForStaleChunk()) return;
      setLoadError(true);
    });
    return () => { cancelled = true; };
  }, [kind, slug, retryTick]);

  if (missing || loadError || !guide) {
    // Parked SSG prose (cold load) stays on screen with its real H1;
    // otherwise a skeleton H1 from the slug — never a blank/title-less
    // page, and MetaTags keeps title/canonical correct throughout.
    const parked = getParkedSsgContent(`/${kind}/${slug}`);
    const slugTitle = String(slug || '').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    return (
      <>
        <MetaTags title={missing ? 'Guide not found' : fitLongTitle(slugTitle)}
          description={guideHubDescription(kind)}
          type="article" url={canonicalFor(`/${kind}/${slug}`)}
          breadcrumbs={generateBreadcrumbs(`/${kind}/${slug}`, missing ? 'Guide not found' : slugTitle)} />
        <div className="bg-paper px-4 py-16 text-ink sm:px-6"><div className="mx-auto max-w-3xl">
          {parked && !missing ? (
            <div className="seo-content" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(parked) }} />
          ) : (
            <>
              <h1 className="font-serif text-3xl font-semibold text-ink">
                {missing ? 'Guide not found' : slugTitle}
              </h1>
              {loadError ? (
                <p className="mt-3 text-ink-muted">
                  This guide failed to load.{' '}
                  <button type="button" className="min-h-11 font-medium text-rust-600 underline underline-offset-2"
                    onClick={() => { try { sessionStorage.removeItem('chunk_reload_at'); } catch { /* ignore */ } setRetryTick((n) => n + 1); }}>
                    Retry
                  </button>
                  {' '}or browse the <Link className="font-medium text-rust-600 underline underline-offset-2" to={`/${kind}`}>full list</Link>.
                </p>
              ) : missing ? (
                <p className="mt-3 text-ink-muted">Browse the <Link className="font-medium text-rust-600 underline underline-offset-2" to={`/${kind}`}>full list</Link>.</p>
              ) : (
                <p className="mt-3 text-ink-muted" role="status">Loading…</p>
              )}
            </>
          )}
        </div></div>
      </>
    );
  }

  const breadcrumbs = generateBreadcrumbs(`/${kind}/${slug}`, guide.title);
  const faqSchema = guide.faqs?.length ? {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: dedupeFaqs(guide.faqs, [guide.shortAnswer, guide.intro].filter(Boolean).join(' ')).map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
  } : null;

  const contract = kind === 'how-to' ? howtoContract(guide, platformLabel(guide.platform)) : null;
  // "Decide first" already shows the intro's opening sentence; the
  // Why-this-approach section starts from the next sentence.
  const whyIntro = kind === 'how-to' ? stripFirstSentence(guide.intro, contract?.decideFirst) : guide.intro;
  // Reference decision table shows each step's first sentence; the
  // Syntax section keeps the remainder so rows are not repeated as H3s.
  const syntaxSteps = kind === 'reference'
    ? (guide.steps || []).map((st) => ({ ...st, body: stripFirstSentence(st.body, firstSentence(st.body)) })).filter((st) => st.body)
    : guide.steps;
  const visibleFaqs = dedupeFaqs(guide.faqs, [guide.shortAnswer, guide.intro].filter(Boolean).join(' '));
  const toc = (kind === 'how-to'
    ? [
        guide.steps?.length && 'Steps',
        whyIntro && 'Why this approach',
        guide.pitfalls?.length && 'What breaks',
        visibleFaqs.length && 'Frequently asked questions',
      ]
    : kind === 'errors'
    ? [guide.fixes?.length && 'Fixes', guide.codeExamples?.length && 'Code examples', 'Verify',
       guide.causes?.length && 'Causes', guide.prevention?.length && 'Prevention',
       visibleFaqs.length && 'Frequently asked questions']
    : kind === 'reference'
    ? [guide.codeExamples?.length && 'Code examples', guide.steps?.length && 'Syntax & examples',
       guide.pitfalls?.length && 'What breaks', visibleFaqs.length && 'Frequently asked questions']
    : [guide.causes?.length && 'Causes', guide.steps?.length && 'Steps',
       guide.fixes?.length && 'Fixes', guide.codeExamples?.length && 'Code examples',
       guide.pitfalls?.length && 'What breaks', guide.prevention?.length && 'Prevention',
       visibleFaqs.length && 'Frequently asked questions']).filter(Boolean);
  const codeByStep = kind === 'how-to' ? assignCodeToSteps(guide.steps, guide.codeExamples) : [];

  const platform = platformLabel(guide.platform);
  const kindLabel = KIND_LABEL[kind] || kind;

  // Related order (v3): Articles first, then section siblings, then other
  // clusters. Same-kind resolved links are the relevance-ranked siblings;
  // the remaining clusters render after the sibling block.
  const overlay = guideLinks?.byPage?.[`${kind}:${slug}`] || {};
  const mergedRelated = [
    ...(relatedLinks || []),
    ...(overlay.related || [])
      .filter((l) => !(relatedLinks || []).some((r) => r.href === l.href))
      .map((l) => ({ cluster: l.cluster, slug: l.href, title: l.anchor, href: l.href, score: 0 })),
  ];
  const relatedGroups = groupLinks(mergedRelated);
  const articleGroup = relatedGroups.find((g) => g.cluster === 'articles');
  const otherGroups = relatedGroups.filter((g) => g.cluster !== 'articles' && g.cluster !== kind);
  const rankedSiblingSlugs = (relatedGroups.find((g) => g.cluster === kind)?.links || [])
    .map((link) => link.slug);
  const otherSiblings = siblings.filter((g) => g.slug !== slug && platformKey(g.platform)===platformKey(guide.platform));
  const railSiblings = [
    ...rankedSiblingSlugs
      .map((s) => otherSiblings.find((g) => g.slug === s))
      .filter(Boolean),
    ...otherSiblings.filter((g) => !rankedSiblingSlugs.includes(g.slug)),
  ].slice(0, 3);

  const railHeading = 'font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-rust-600';
  const railLink = 'block py-1 text-[14px] leading-snug text-ink-body underline-offset-2 [overflow-wrap:anywhere] hover:text-rust-700 hover:underline';

  return (
    <>
      <MetaTags title={fitLongTitle(guide.title)} description={truncateMetaDescription(guide.shortAnswer)}
        keywords={(guide.keywords || []).join(', ')}
        type="article" url={canonicalFor(`/${kind}/${slug}`)}
        author={SITE_CONFIG.author.name}
        publishedTime={guide.lastUpdated} modifiedTime={guide.lastUpdated}
        category={guide.platform} tags={guide.keywords || []}
        optimizeDescription={false}
        breadcrumbs={breadcrumbs} faqSchema={faqSchema} />
      <div className="bg-paper px-4 pb-16 pt-6 text-ink sm:px-6 lg:px-0 lg:pb-8">
        {/* Content column + slim right rail (desktop). Mobile is a single
            column in DOM order: content, Articles, sibling disclosure,
            other clusters, newsletter. Rail is not sticky/floating. */}
        <div className="mx-auto grid grid-cols-1 deh-frame deh-frame--7xl gap-x-12 lg:grid-cols-[minmax(0,1fr)_288px] lg:gap-x-14">
          {/* Content */}
          <article ref={storyRef} data-story-root="" className="deh-reading order-1 min-w-0 lg:col-start-1 lg:row-start-1">
            {/* The one breadcrumb line — kicker merged in, never repeated.
                (Breadcrumb schema still ships via MetaTags above.) */}
            <nav aria-label="Breadcrumb" className="text-[14px] font-semibold text-rust-700 dark:text-[#E8936F]">
              <Link to={`/${kind}`} className="underline-offset-2 hover:underline">
                ← {kindLabel}
              </Link>
              <span aria-hidden="true" className="mx-2 font-normal text-ink-faint">/</span>
              <Link to={`/${kind}?platform=${guideFacets?.platform || platformKey(guide.platform)}`} className="underline-offset-2 hover:underline">{guideFacets?.platformLabel || platform}</Link>
            </nav>
            <h1 className="mt-4 font-serif text-[34px] font-semibold leading-[1.12] tracking-tight text-ink [overflow-wrap:anywhere] sm:text-[44px]">{guide.title}</h1>
            <p className="mt-3 border-b border-paper-500/70 pb-5 text-sm text-ink-muted">
              By <Link to="/about" className="underline decoration-paper-600 underline-offset-2 hover:text-rust-600">{SITE_CONFIG.author.name}</Link>
              {kind === 'how-to' && guide.lastUpdated ? ` · Updated ${formatUpdated(guide.lastUpdated)}` : ''}
              {` · ${readMinutes(guide)} min read`}
            </p>

            <div className="mt-5 flex flex-wrap gap-2" aria-label="Guide summary">
              {(kind === 'how-to'
                ? [platform, familyOf(guide), difficultyOf(guide)]
                : kind === 'errors'
                ? [guideFacets?.platformLabel || platform, guideFacets?.errorType && facetLabel(guideFacets.errorType),
                   guideFacets?.severity && facetLabel(guideFacets.severity),
                   guideFacets?.fixTime && `Fix: ${facetLabel(guideFacets.fixTime).toLowerCase()}`,
                   guideFacets?.dataLossRisk && 'Data-loss risk in the quick fix']
                : [guideFacets?.platformLabel || platform, guideFacets?.type && facetLabel(guideFacets.type),
                   guideFacets?.topic && facetLabel(guideFacets.topic)]
              ).filter(Boolean).map(x=><span key={x} className="rounded-full border border-paper-500 bg-paper-50 px-3 py-1.5 text-[13px] font-semibold">{x}</span>)}
            </div>
{kind === 'errors' ? (<>
            {guide.errorMessage && (
              <figure {...storyProps('pop', 0)} className="deh-codeblock mt-6 overflow-hidden rounded-2xl border border-[#3A352E] bg-[#201D19]">
                <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[#3A352E] px-4 py-2.5">
                  <span className="font-mono text-[11px] font-medium uppercase tracking-wide text-[#C98A6B]">The error</span>
                  <CopyButton text={guide.errorMessage || ''} label="Copy error message" />
                </figcaption>
                <div className="relative">
                  <pre className="article-code-pre overflow-x-auto whitespace-pre-wrap p-4 font-mono text-[13px] leading-relaxed text-[#F1EBE2] [overflow-wrap:anywhere] [word-break:break-word]"><code className="whitespace-pre-wrap [overflow-wrap:anywhere]">{guide.errorMessage}</code></pre>
                </div>
                {guide.errorMessageSource && (
                  <p className="border-t border-[#3A352E] px-4 py-3 text-[13px] leading-relaxed text-[#CFC7B8] [overflow-wrap:anywhere]">{guide.errorMessageSource}</p>
                )}
              </figure>
            )}
            {kind === 'errors' ? (
              <div {...storyProps('rise', 1)} className="u2-fixfirst">
                <span className="u2-kicker">Fix first — the short version</span>
                <p>{guide.shortAnswer}</p>
              </div>
            ) : (
              <div className="u2-pullquote mt-6">
                <p className="u2-kicker">{kind === 'reference' ? 'Verdict — syntax in one breath' : 'TL;DR'}</p>
                <p className="u2-pullquote-text">{guide.shortAnswer}</p>
              </div>
            )}
            {overlay.sameTask?.length > 0 && (
              <nav aria-label="Same task in other platforms" className="mt-4 flex flex-wrap items-center gap-2 text-[14px]">
                <span className="font-semibold text-ink-muted">Same task in:</span>
                {overlay.sameTask.map((l) => (
                  <Link key={l.href} to={l.href.replace(/\/$/, '')} title={l.anchor}
                    className="inline-flex min-h-[36px] items-center rounded-full border border-paper-500 bg-paper-50 px-3 font-semibold hover:text-rust-700">
                    {l.platform}
                  </Link>
                ))}
              </nav>
            )}

            <SectionList heading="Fixes" items={guide.fixes} numbered story="rise" storyOffset={2} />
            {guide.codeExamples?.length > 0 && (
              <section id="code-examples" className="mt-12 scroll-mt-32 lg:scroll-mt-24">
                <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">Code examples</h2>
                {guide.codeExamples.map((ex, i) => <CodeBlock key={i} example={ex} storyIndex={i} />)}
              </section>
            )}

            {kind === 'errors' && (
              <section id="verify" {...storyProps('rise', 0)} className="u2-verify scroll-mt-32 lg:scroll-mt-24" aria-label="Verify the fix">
                <span className="u2-kicker">Verify — you are done when</span>
                <p>{errorVerifyText(guide)}</p>
              </section>
            )}
            <SectionList heading="Causes" items={guide.causes} story="fade" />
            <p className="mt-7 whitespace-pre-line text-[17px] leading-[1.75] text-ink-body [overflow-wrap:anywhere]">{whyIntro}</p>

            {overlay.inBody?.length > 0 && (
              <aside aria-label="Try it and go deeper" className="mt-6 rounded-2xl border border-paper-500 bg-paper-50 px-5 py-4">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-rust-600">
                  {overlay.inBody.some((l) => l.cluster === 'tools') ? 'Try it · Go deeper' : 'Go deeper'}
                </p>
                <ul className="mt-2 space-y-1.5">
                  {overlay.inBody.map((l) => (
                    <li key={l.href} className="text-[15.5px] leading-snug">
                      <Link to={l.href.replace(/\/$/, '')} className="font-semibold text-rust-700 underline-offset-2 [overflow-wrap:anywhere] hover:underline">
                        {l.anchor}
                      </Link>
                      {l.cluster === 'tools' && <span className="text-ink-muted"> — free tool, runs in your browser</span>}
                    </li>
                  ))}
                </ul>
              </aside>
            )}

            <BulletSection heading="Prevention" items={guide.prevention} story="fade" />
            {visibleFaqs.length > 0 && (
              <section id="frequently-asked-questions" className="mt-12 scroll-mt-32 lg:scroll-mt-24">
                <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">Frequently asked questions</h2>
                {visibleFaqs.map((f, i) => (
                  <div key={i} className="mt-6">
                    <h3 className="font-serif text-[19px] font-semibold leading-snug text-ink">{f.question}</h3>
                    <p className="mt-1.5 text-[16px] leading-relaxed text-ink-body [overflow-wrap:anywhere]">{f.answer}</p>
                  </div>
                ))}
              </section>
            )}
</>) : kind === 'reference' ? (<>
            {kind === 'errors' ? (
              <div {...storyProps('rise', 1)} className="u2-fixfirst">
                <span className="u2-kicker">Fix first — the short version</span>
                <p>{guide.shortAnswer}</p>
              </div>
            ) : (
              <div className="u2-pullquote mt-6">
                <p className="u2-kicker">{kind === 'reference' ? 'Verdict — syntax in one breath' : 'TL;DR'}</p>
                <p className="u2-pullquote-text">{guide.shortAnswer}</p>
              </div>
            )}
            {kind === 'reference' && guide.steps?.length > 0 && (
              <div className="u2-table-frame u2-verdict">
                <table>
                  <caption className="u2-kicker">Decision table — what each form is for</caption>
                  <tbody data-story="stagger">
                    {guide.steps.map((st) => (
                      <tr key={st.title}><th scope="row">{st.title}</th>
                        <td>{String(st.body || '').split(/(?<=[.!?])\s/)[0]}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {overlay.sameTask?.length > 0 && (
              <nav aria-label="Same task in other platforms" className="mt-4 flex flex-wrap items-center gap-2 text-[14px]">
                <span className="font-semibold text-ink-muted">Same task in:</span>
                {overlay.sameTask.map((l) => (
                  <Link key={l.href} to={l.href.replace(/\/$/, '')} title={l.anchor}
                    className="inline-flex min-h-[36px] items-center rounded-full border border-paper-500 bg-paper-50 px-3 font-semibold hover:text-rust-700">
                    {l.platform}
                  </Link>
                ))}
              </nav>
            )}

            {guide.codeExamples?.length > 0 && (
              <section id="code-examples" className="mt-12 scroll-mt-32 lg:scroll-mt-24">
                <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">Code examples</h2>
                {guide.codeExamples.map((ex, i) => <CodeBlock key={i} example={ex} storyIndex={i} />)}
              </section>
            )}

            <SectionList heading={kind === 'reference' ? 'Syntax & examples' : 'Steps'} items={syntaxSteps} numbered={kind !== 'reference'} story="rise" />
            <BulletSection heading="What breaks" items={guide.pitfalls} />
            <p className="mt-7 whitespace-pre-line text-[17px] leading-[1.75] text-ink-body [overflow-wrap:anywhere]">{guide.intro}</p>

            {overlay.inBody?.length > 0 && (
              <aside aria-label="Try it and go deeper" className="mt-6 rounded-2xl border border-paper-500 bg-paper-50 px-5 py-4">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-rust-600">
                  {overlay.inBody.some((l) => l.cluster === 'tools') ? 'Try it · Go deeper' : 'Go deeper'}
                </p>
                <ul className="mt-2 space-y-1.5">
                  {overlay.inBody.map((l) => (
                    <li key={l.href} className="text-[15.5px] leading-snug">
                      <Link to={l.href.replace(/\/$/, '')} className="font-semibold text-rust-700 underline-offset-2 [overflow-wrap:anywhere] hover:underline">
                        {l.anchor}
                      </Link>
                      {l.cluster === 'tools' && <span className="text-ink-muted"> — free tool, runs in your browser</span>}
                    </li>
                  ))}
                </ul>
              </aside>
            )}

            {guide.faqs?.length > 0 && (
              <section id="frequently-asked-questions" className="mt-12 scroll-mt-32 lg:scroll-mt-24">
                <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">Frequently asked questions</h2>
                {guide.faqs.map((f, i) => (
                  <div key={i} className="mt-6">
                    <h3 className="font-serif text-[19px] font-semibold leading-snug text-ink">{f.question}</h3>
                    <p className="mt-1.5 text-[16px] leading-relaxed text-ink-body [overflow-wrap:anywhere]">{f.answer}</p>
                  </div>
                ))}
              </section>
            )}
</>) : (<>
            {kind === 'how-to' ? (
              <>
                {/* U2 T2: result as standfirst, then the contract strip */}
                <p className="u2t2-standfirst [overflow-wrap:anywhere]">{guide.shortAnswer}</p>
                <div className="u2t2-contract" aria-label="Result and prerequisites">
                  <div>
                    <p className="u2t2-kicker">You&rsquo;ll end with</p>
                    <p>{contract.result}</p>
                  </div>
                  <div>
                    <p className="u2t2-kicker">Before you start</p>
                    <p>{contract.prerequisites}.</p>
                  </div>
                  <div>
                    <p className="u2t2-kicker">Decide first</p>
                    <p>{contract.decideFirst}</p>
                  </div>
                </div>
              </>
            ) : kind === 'errors' ? (
              <div {...storyProps('rise', 1)} className="u2-fixfirst">
                <span className="u2-kicker">Fix first — the short version</span>
                <p>{guide.shortAnswer}</p>
              </div>
            ) : (
              <div className="u2-pullquote mt-6">
                <p className="u2-kicker">{kind === 'reference' ? 'Verdict — syntax in one breath' : 'TL;DR'}</p>
                <p className="u2-pullquote-text">{guide.shortAnswer}</p>
              </div>
            )}
            {overlay.sameTask?.length > 0 && (
              <nav aria-label="Same task in other platforms" className="mt-4 flex flex-wrap items-center gap-2 text-[14px]">
                <span className="font-semibold text-ink-muted">Same task in:</span>
                {overlay.sameTask.map((l) => (
                  <Link key={l.href} to={l.href.replace(/\/$/, '')} title={l.anchor}
                    className="inline-flex min-h-[36px] items-center rounded-full border border-paper-500 bg-paper-50 px-3 font-semibold hover:text-rust-700">
                    {l.platform}
                  </Link>
                ))}
              </nav>
            )}

            {guide.errorMessage && (
              <figure {...storyProps('pop', 0)} className="deh-codeblock mt-6 overflow-hidden rounded-2xl border border-[#3A352E] bg-[#201D19]">
                <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[#3A352E] px-4 py-2.5">
                  <span className="font-mono text-[11px] font-medium uppercase tracking-wide text-[#C98A6B]">The error</span>
                  <CopyButton text={guide.errorMessage || ''} label="Copy error message" />
                </figcaption>
                <div className="relative">
                  <pre className="article-code-pre overflow-x-auto whitespace-pre-wrap p-4 font-mono text-[13px] leading-relaxed text-[#F1EBE2] [overflow-wrap:anywhere] [word-break:break-word]"><code className="whitespace-pre-wrap [overflow-wrap:anywhere]">{guide.errorMessage}</code></pre>
                </div>
                {guide.errorMessageSource && (
                  <p className="border-t border-[#3A352E] px-4 py-3 text-[13px] leading-relaxed text-[#CFC7B8] [overflow-wrap:anywhere]">{guide.errorMessageSource}</p>
                )}
              </figure>
            )}
            {kind !== 'how-to' && (
              <p className="mt-7 whitespace-pre-line text-[17px] leading-[1.75] text-ink-body [overflow-wrap:anywhere]">{guide.intro}</p>
            )}

            {kind !== 'how-to' && overlay.inBody?.length > 0 && (
              <aside aria-label="Try it and go deeper" className="mt-6 rounded-2xl border border-paper-500 bg-paper-50 px-5 py-4">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-rust-600">
                  {overlay.inBody.some((l) => l.cluster === 'tools') ? 'Try it · Go deeper' : 'Go deeper'}
                </p>
                <ul className="mt-2 space-y-1.5">
                  {overlay.inBody.map((l) => (
                    <li key={l.href} className="text-[15.5px] leading-snug">
                      <Link to={l.href.replace(/\/$/, '')} className="font-semibold text-rust-700 underline-offset-2 [overflow-wrap:anywhere] hover:underline">
                        {l.anchor}
                      </Link>
                      {l.cluster === 'tools' && <span className="text-ink-muted"> — free tool, runs in your browser</span>}
                    </li>
                  ))}
                </ul>
              </aside>
            )}

            {kind === 'how-to' ? (
              <>
                {/* U2 T2: numbered steps on a checkpoint spine, copyable
                    code inside its step, intro essay after the steps */}
                <section id="steps" className="mt-12 scroll-mt-32 lg:scroll-mt-24">
                  <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">Steps</h2>
                  <ol className="u2t2-steps">
                    {(guide.steps || []).map((step, i) => (
                      <li key={i} {...storyProps('rise')} className="u2t2-step">
                        <h3>{step.title}</h3>
                        <p className="mt-2 whitespace-pre-line text-[16px] leading-relaxed text-ink-body [overflow-wrap:anywhere]">{step.body}</p>
                        {(codeByStep[i] || []).map((ex, j) => <CodeBlock key={j} example={ex} />)}
                        <p className="u2t2-checkpoint">
                          <b>Checkpoint</b>{' · '}
                          {i + 1 < guide.steps.length
                            ? `next: ${guide.steps[i + 1].title}`
                            : `you land at: ${contract.landing}`}
                        </p>
                      </li>
                    ))}
                  </ol>
                </section>

                {whyIntro && (
                  <section id="why-this-approach" className="mt-12 scroll-mt-32 lg:scroll-mt-24">
                    <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">Why this approach</h2>
                    <p className="mt-4 whitespace-pre-line text-[17px] leading-[1.75] text-ink-body [overflow-wrap:anywhere]">{guide.intro}</p>
                    {overlay.inBody?.length > 0 && (
                      <aside aria-label="Try it and go deeper" className="mt-6 rounded-2xl border border-paper-500 bg-paper-50 px-5 py-4">
                        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-rust-600">
                          {overlay.inBody.some((l) => l.cluster === 'tools') ? 'Try it · Go deeper' : 'Go deeper'}
                        </p>
                        <ul className="mt-2 space-y-1.5">
                          {overlay.inBody.map((l) => (
                            <li key={l.href} className="text-[15.5px] leading-snug">
                              <Link to={l.href.replace(/\/$/, '')} className="font-semibold text-rust-700 underline-offset-2 [overflow-wrap:anywhere] hover:underline">
                                {l.anchor}
                              </Link>
                              {l.cluster === 'tools' && <span className="text-ink-muted"> — free tool, runs in your browser</span>}
                            </li>
                          ))}
                        </ul>
                      </aside>
                    )}
                  </section>
                )}

                {guide.pitfalls?.length > 0 && (
                  <section id="what-breaks" className="mt-12 scroll-mt-32 lg:scroll-mt-24">
                    <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">What breaks</h2>
                    <ol className="u2t2-pitfalls">
                      {guide.pitfalls.map((pitfall, i) => (
                        <li key={i}><span className="[overflow-wrap:anywhere]">{pitfall}</span></li>
                      ))}
                    </ol>
                  </section>
                )}
              </>
            ) : (
              <>
                <SectionList heading="Causes" items={guide.causes} />
                <SectionList heading={kind === 'reference' ? 'Syntax & examples' : 'Steps'} items={syntaxSteps} numbered={kind !== 'reference'} story="rise" />
                <SectionList heading="Fixes" items={guide.fixes} numbered />
                {guide.codeExamples?.length > 0 && (
                  <section id="code-examples" className="mt-12 scroll-mt-32 lg:scroll-mt-24">
                    <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">Code examples</h2>
                    {guide.codeExamples.map((ex, i) => <CodeBlock key={i} example={ex} storyIndex={i} />)}
                  </section>
                )}
                <BulletSection heading="What breaks" items={guide.pitfalls} />
              </>
            )}

            <BulletSection heading="Prevention" items={guide.prevention} />
            {guide.faqs?.length > 0 && (
              <section id="frequently-asked-questions" className="mt-12 scroll-mt-32 lg:scroll-mt-24">
                <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">Frequently asked questions</h2>
                {guide.faqs.map((f, i) => (
                  <div key={i} className="mt-6">
                    <h3 className="font-serif text-[19px] font-semibold leading-snug text-ink">{f.question}</h3>
                    <p className="mt-1.5 text-[16px] leading-relaxed text-ink-body [overflow-wrap:anywhere]">{f.answer}</p>
                  </div>
                ))}
              </section>
            )}

</>)}
            {/* One next-step ladder for every kind (how-to, reference,
                errors) — replaces the old errors/reference-only
                go-deeper ladder so detail pages never stack two. */}
          </article>

          <div className="order-2 min-w-0 lg:col-span-2 lg:row-start-2">
            <U2NextStepLadder kind={kind} links={mergedRelated} />
          </div>

          {/* Right rail (desktop) / after-content stack (mobile) */}
          <aside className="order-3 mt-12 min-w-0 lg:col-start-2 lg:row-start-1 lg:mt-0 lg:self-start">
            {toc.length > 0 && (
              <nav aria-label="On this page" className="hidden lg:block">
                <p className={railHeading}>On this page</p>
                <ul className="mt-2">
                  {toc.map((heading) => (
                    <li key={heading}>
                      <a href={`#${slugifyId(heading)}`} className={railLink}>
                        {heading}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}

            {articleGroup && (
              <section aria-label="Read next — Articles" className="border-t border-paper-500/70 pt-6 lg:mt-8">
                <h2 className={railHeading}>Read next — Articles</h2>
                <ul className="mt-3 space-y-3">
                  {articleGroup.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        to={link.href.replace(/\/$/, '')}
                        className="block font-serif text-[17px] font-semibold leading-snug text-ink underline-offset-2 [overflow-wrap:anywhere] hover:text-rust-700 hover:underline lg:text-[15.5px]"
                      >
                        {link.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Desktop siblings: 3 plain text links + All N */}
            {railSiblings.length > 0 && (
              <nav aria-label={`More in ${platform}`} className="mt-8 hidden border-t border-paper-500/70 pt-6 lg:block">
                <p className={railHeading}>More in{' '}{platform}</p>
                <ul className="mt-2">
                  {railSiblings.map((g) => (
                    <li key={g.slug}>
                      <Link to={`/${kind}/${g.slug}`} className={railLink}>
                        {g.title}
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link
                  to={`/${kind}?platform=${guideFacets?.platform || platformKey(guide.platform)}`}
                  className="mt-2 block py-1 text-[14px] font-semibold text-rust-700 underline-offset-2 hover:underline"
                >
                  All {guideFacets?.platformLabel || platform} guides →
                </Link>
              </nav>
            )}

            {/* Mobile siblings: collapsed disclosure after content */}
            {otherSiblings.length > 0 && (
              <details className="group mt-8 rounded-2xl border border-paper-500 bg-paper-50 lg:hidden">
                <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  <span>More in{' '}{guideFacets?.platformLabel || platform}{' '}{kindLabel.toLowerCase()}</span>
                  <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-rust-600 transition-transform group-open:rotate-180" />
                </summary>
                <ul className="border-t border-paper-500/70 px-5 py-3">
                  {[guide,...otherSiblings].map((g) => (
                    <li key={g.slug}>
                      {g.slug === slug ? (
                        <span aria-current="page" className="block py-1.5 text-[14.5px] font-semibold leading-snug text-rust-700 [overflow-wrap:anywhere]">
                          {g.title}
                        </span>
                      ) : (
                        <Link to={`/${kind}/${g.slug}`} className="block py-1.5 text-[14.5px] leading-snug text-ink-body underline-offset-2 [overflow-wrap:anywhere] hover:text-rust-700 hover:underline">
                          {g.title}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {otherGroups.map((group) => (
              <section key={group.cluster} aria-label={group.heading} className="mt-8 border-t border-paper-500/70 pt-6">
                <h2 className={railHeading}>{group.heading}</h2>
                <ul className="mt-2">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link to={link.href.replace(/\/$/, '')} className={railLink}>
                        {link.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </aside>

          {(() => { const sameTopic = kind === 'reference' && guideFacets?.crossDialectKey
              ? siblings.filter((g) => g.slug !== slug && facetMap?.get(g.slug)?.crossDialectKey === guideFacets.crossDialectKey)
              : [];
            return sameTopic.length > 0 && (
              <section className="order-4 mt-12 min-w-0 lg:col-span-2" aria-label="Same topic on other platforms">
                <h2 className="border-t-2 border-ink pt-5 font-serif text-[24px] font-semibold">Same topic, other dialects</h2>
                <ul className="mt-3 flex flex-wrap gap-2">{sameTopic.map((g) => <li key={g.slug}><Link to={`/${kind}/${g.slug}`} className="inline-flex min-h-[44px] items-center rounded-full border border-paper-500 bg-paper-50 px-3.5 text-[14px] font-semibold hover:text-rust-700">{facetMap?.get(g.slug)?.platformLabel || platformLabel(g.platform)}</Link></li>)}</ul>
              </section>); })()}
          {/* "Run this with your agent" skill card (verified pairs only,
              renders nothing otherwise), then the one newsletter block. */}
          <div className="order-5 mt-14 min-w-0 lg:col-span-2 lg:mt-2">
            <SkillGuideCard path={`/${kind}/${slug}/`} className="mb-10" />
            <div>
              <DarkNewsletterBlock source={`pseo_${kind}_detail`} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
