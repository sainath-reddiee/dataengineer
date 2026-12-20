import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, Copy, Search, X } from 'lucide-react';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import { generateBreadcrumbs, SITE_CONFIG } from '@/lib/seoConfig';
import { getResolvedRelated } from '@/lib/pseo/corpusLoader';
import { groupLinks } from '@/lib/pseo/relatedLinks';
import DarkNewsletterBlock from '@/components/hybrid/DarkNewsletterBlock';
import { truncateMetaDescription, guideHubTitle, guideHubDescription, canonicalFor } from '@/lib/pseo/pageMeta';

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
const HOWTO_FILES = ['snowflake', 'dbt', 'bigquery', 'databricks', 'airflow', 'duckdb', 'spark', 'trino', 'kafka', 'postgres', 'duckdb-batch4', 'spark-batch4', 'trino-batch4'];

async function loadGuides(kind) {
  if (kind === 'errors' || kind === 'reference') {
    const chunks = await Promise.all(
      [kind, 'batch4'].map((f) => import(`@/data/pseo/${kind}/${f}.json`).then((m) => m.default).catch(() => []))
    );
    return chunks.flat();
  }
  const chunks = await Promise.all(
    HOWTO_FILES.map((p) => import(`@/data/pseo/howto/${p}.json`).then((m) => m.default).catch(() => []))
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
  trino: 'Trino', kafka: 'Kafka', postgres: 'Postgres', python: 'Python',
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

const CodeBlock = ({ example }) => { const [copied,setCopied]=useState(false); return (
  <figure className="my-6 overflow-hidden rounded-2xl border border-[#3A352E] bg-[#201D19]">
    {(example.title || example.language) && (
      <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[#3A352E] px-4 py-2.5">
        <span className="min-w-0 text-[13px] font-medium leading-snug text-[#F1EBE2] [overflow-wrap:anywhere]">{example.title}</span>
        <span className="flex shrink-0 items-center gap-2">{example.language && <span className="font-mono text-[11px] uppercase tracking-wide text-[#C98A6B]">{example.language}</span>}<button type="button" aria-label="Copy code" onClick={()=>{navigator.clipboard?.writeText(example.code||'');setCopied(true);setTimeout(()=>setCopied(false),1600);}} className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#3A352E] px-2.5 text-[12px] font-semibold text-[#F1EBE2]">{copied?<Check className="h-3.5 w-3.5"/>:<Copy className="h-3.5 w-3.5"/>}{copied?'Copied':'Copy'}</button></span>
      </figcaption>
    )}
    <div className="relative">
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-[#F1EBE2]">
        <code>{example.code}</code>
      </pre>
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-r from-transparent to-[#201D19]" />
    </div>
    {example.explanation && (
      <p className="border-t border-[#3A352E] px-4 py-3 text-[14px] leading-relaxed text-[#CFC7B8] [overflow-wrap:anywhere]">{example.explanation}</p>
    )}
  </figure>
); };

const SectionList = ({ heading, items, numbered = false }) =>
  items?.length ? (
    <section id={slugifyId(heading)} className="mt-12 scroll-mt-32 lg:scroll-mt-24">
      <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">{heading}</h2>
      {items.map((item, i) =>
        typeof item === 'string' ? (
          <p key={i} className="mt-3 text-[16px] leading-relaxed text-ink-body">{item}</p>
        ) : (
          <div key={i} className="mt-7 flex gap-4">
            {numbered && (
              <span aria-hidden="true" className="mt-0.5 shrink-0 font-mono text-[13px] font-bold text-rust-600">
                {String(i + 1).padStart(2, '0')}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="font-serif text-[20px] font-semibold leading-snug text-ink">{item.title}</h3>
              <p className="mt-2 whitespace-pre-line text-[16px] leading-relaxed text-ink-body [overflow-wrap:anywhere]">{item.body}</p>
              {item.code && <CodeBlock example={{ code: item.code }} />}
            </div>
          </div>
        )
      )}
    </section>
  ) : null;

const BulletSection = ({ heading, items }) =>
  items?.length ? (
    <section id={slugifyId(heading)} className="mt-12 scroll-mt-32 lg:scroll-mt-24">
      <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">{heading}</h2>
      <ul className="mt-4 space-y-2.5">
        {items.map((p, i) => (
          <li key={i} className="flex gap-3 text-[16px] leading-relaxed text-ink-body">
            <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-rust-500" />
            <span className="[overflow-wrap:anywhere]">{p}</span>
          </li>
        ))}
      </ul>
    </section>
  ) : null;

/* ------------------------------------- hub ------------------------------------- */

export const PseoGuideHubPage = ({ kind }) => {
  const [guides, setGuides] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [params,setParams]=useSearchParams();
  const searchQuery=params.get('q')||''; const sort=params.get('sort')||'platform';
  const selectedPlatforms=(params.get('platform')||'').split(',').filter(Boolean);
  const selectedFamilies=(params.get('family')||'').split(',').filter(Boolean);
  const selectedDifficulty=params.get('difficulty')||'';
  const setParam=(k,v)=>{const n=new URLSearchParams(params); if(v)n.set(k,v);else n.delete(k); setParams(n,{replace:true});};
  const setSearchQuery=(v)=>setParam('q',v);
  const toggle=(k,list,v)=>setParam(k,(list.includes(v)?list.filter(x=>x!==v):[...list,v]).join(','));
  useEffect(() => {
    setLoaded(false);
    loadGuides(kind).then((all) => { setGuides(all); setLoaded(true); });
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
    if (selectedFamilies.length) out = out.filter((g) => selectedFamilies.includes(familyOf(g)));
    if (selectedDifficulty) out = out.filter((g) => difficultyOf(g)===selectedDifficulty);
    if (searchQuery.trim()) { const q=searchQuery.toLowerCase();
      out=out.filter((g)=>`${g.title} ${g.shortAnswer||''} ${g.task||''} ${(g.keywords||[]).join(' ')} ${platformLabel(g.platform)}`.toLowerCase().includes(q)); }
    if(sort==='az') out=[...out].sort((a,b)=>a.title.localeCompare(b.title));
    if(sort==='newest') out=[...out].sort((a,b)=>String(b.lastUpdated).localeCompare(String(a.lastUpdated)));
    return out;
  }, [guides, searchQuery, params]);

  // Dense index grouped by platform, largest group first.
  const groups = useMemo(() => {
    const byKey = new Map();
    filtered.forEach((g) => {
      const key = platformKey(g.platform);
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push(g);
    });
    return [...byKey.entries()]
      .map(([key, items]) => ({ key, label: PLATFORM_LABELS[key] || key, items }))
      .sort((a, b) => b.items.length - a.items.length || a.label.localeCompare(b.label));
  }, [filtered]);

  const chipClass = (active) =>
    `inline-flex min-h-[44px] max-w-full flex-wrap items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-left text-[13px] font-semibold leading-snug transition-colors [overflow-wrap:anywhere] ${
      active
        ? 'border-ink bg-ink text-paper'
        : 'border-paper-500 bg-paper-50 text-ink-body hover:border-ink-faint hover:text-ink'
    }`;

  return (
    <>
      <MetaTags title={title} description={guideHubDescription(kind)}
        type="website" url={canonicalFor(`/${kind}`)} breadcrumbs={breadcrumbs} />
      <div className="bg-paper px-4 pb-16 pt-6 text-ink sm:px-6">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs breadcrumbs={breadcrumbs} />

          {/* A — Editorial hero */}
          <header className="mx-auto max-w-3xl pb-10 pt-8 text-center sm:pt-12">
            <p className="kicker">
              {KIND_LABEL[kind] || kind}{loaded ? ` · ${guides.length} guides` : ''}
            </p>
            <h1 className="mt-4 font-serif text-[38px] font-semibold leading-[1.08] tracking-tight text-ink sm:text-[52px]">{title}</h1>
            <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-ink-muted">
              {loaded ? `${guides.length} guides. ` : ''}Written from production practice — what breaks, what I check first, and the code I actually run.
            </p>
            <div className="relative mx-auto mt-8 max-w-xl text-left">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={loaded ? `Filter ${guides.length} ${KIND_LABEL[kind]?.toLowerCase() || kind} guides…` : 'Filter guides…'}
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

          {/* Platform filter chips with counts */}
          {loaded && platforms.length > 1 && (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by platform">
              <button onClick={() => setParam('platform','')} className={chipClass(!selectedPlatforms.length)} aria-pressed={!selectedPlatforms.length}>
                All <span className={!selectedPlatforms.length ? 'text-paper/70' : 'text-ink-faint'}>{guides.length}</span>
              </button>
              {platforms.map((p) => (
                <button
                  key={p.key}
                  onClick={() => toggle('platform',selectedPlatforms,p.key)}
                  className={chipClass(selectedPlatforms.includes(p.key))}
                  aria-pressed={selectedPlatforms.includes(p.key)}
                >
                  {p.label}
                  <span className={selectedPlatforms.includes(p.key) ? 'text-paper/70' : 'text-ink-faint'}>{p.count}</span>
                </button>
              ))}
            </div>
          )}

          {loaded && <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by task family">
            {FAMILIES.map(([f])=><button key={f} onClick={()=>toggle('family',selectedFamilies,f)} aria-pressed={selectedFamilies.includes(f)} className={chipClass(selectedFamilies.includes(f))}>{f}</button>)}
            {['Beginner','Intermediate','Advanced'].map(d=><button key={d} onClick={()=>setParam('difficulty',selectedDifficulty===d?'':d)} aria-pressed={selectedDifficulty===d} className={chipClass(selectedDifficulty===d)}>{d}</button>)}
            <label className="ml-auto text-[13px] font-semibold">Sort <select aria-label="Sort guides" value={sort} onChange={e=>setParam('sort',e.target.value==='platform'?'':e.target.value)} className="min-h-[44px] rounded-full border border-paper-500 bg-paper-50 px-3"><option value="platform">Platform</option><option value="az">A–Z</option><option value="newest">Newest</option></select></label>
          </div>}
          {loaded && (
            <p className="mt-5 font-mono text-[12px] uppercase tracking-wide text-ink-faint" aria-live="polite">
              Showing {filtered.length} of {guides.length}
              {selectedPlatforms.length ? ` · ${selectedPlatforms.map(k=>PLATFORM_LABELS[k]||k).join(', ')}` : ''}
              {searchQuery.trim() ? ` · “${searchQuery.trim()}”` : ''}
            </p>
          )}

          {/* C — Dense grouped index (rows stack on mobile) */}
          {!loaded ? (
            <div className="mt-3 overflow-hidden rounded-2xl border border-paper-500 bg-paper-50" aria-busy="true">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="border-b border-paper-500/70 px-5 py-4 last:border-b-0">
                  <div className="h-4 w-2/5 animate-pulse rounded bg-paper-400" />
                  <div className="mt-2 h-3.5 w-4/5 animate-pulse rounded bg-paper-300" />
                </div>
              ))}
              <span className="sr-only">Loading guides…</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="mt-3 rounded-2xl border border-paper-500 bg-paper-50 px-6 py-14 text-center">
              <Search className="mx-auto mb-4 h-10 w-10 text-ink-faint" aria-hidden="true" />
              <p className="text-[17px] text-ink-muted">No guides found matching "{searchQuery}"</p>
              <button
                onClick={() => setParams({},{replace:true})}
                className="mt-4 font-semibold text-rust-600 underline-offset-2 hover:underline"
              >
                Clear filters
              </button>
            </div>
          ) : (
            groups.map((group) => (
              <section key={group.key} className="mt-8 first:mt-3" aria-label={`${group.label} guides`}>
                <div className="flex items-baseline justify-between gap-4 pb-2">
                  <h2 className="font-serif text-[22px] font-semibold text-ink">{group.label}</h2>
                  <span className="font-mono text-[12px] uppercase tracking-wide text-ink-faint">
                    {group.items.length} {group.items.length === 1 ? 'guide' : 'guides'}
                  </span>
                </div>
                <div className="overflow-hidden rounded-2xl border border-paper-500 bg-paper-50">
                  <ul className="divide-y divide-paper-500/70">
                    {group.items.map((g) => (
                      <li key={g.slug}>
                        <Link
                          to={`/${kind}/${g.slug}`}
                          className="group grid grid-cols-[minmax(0,1fr)_28px] items-start gap-x-4 gap-y-1.5 px-4 py-4 transition-colors hover:bg-rust-50 focus-visible:bg-rust-50 sm:px-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)_28px] md:gap-x-6 md:py-5"
                        >
                          <span className="min-w-0 font-serif text-[16px] font-semibold leading-snug text-ink [overflow-wrap:anywhere] group-hover:text-rust-700">
                            {g.title}
                          </span>
                          <span className="col-span-2 min-w-0 text-[14px] leading-relaxed text-ink-muted [overflow-wrap:anywhere] md:col-span-1">
                            {g.shortAnswer}
                            <span className="mt-2 flex flex-wrap gap-1.5">{[familyOf(g),difficultyOf(g),`${g.steps?.length||0} steps`].map(x=><span key={x} className="rounded-full bg-paper-300 px-2 py-0.5 font-mono text-[11px] uppercase tracking-wide text-ink-muted">{x}</span>)}</span>
                            {g.codeExamples?.[0]?.code && <span className="mt-2 block truncate rounded-lg bg-[#201D19] px-3 py-2 font-mono text-[12px] text-[#F1EBE2]">{g.codeExamples[0].code.split('\n').find(Boolean)}</span>}
                            {g.errorMessage && (
                              <span className="mt-2 block whitespace-pre-wrap rounded-lg bg-[#201D19] px-3 py-2 font-mono text-[12px] leading-relaxed text-[#F1EBE2] [overflow-wrap:anywhere]">
                                {g.errorMessage}
                              </span>
                            )}
                          </span>
                          <ArrowRight
                            className="col-start-2 row-start-1 mt-1 h-4 w-4 shrink-0 text-ink-faint transition-all group-hover:translate-x-0.5 group-hover:text-rust-600 md:col-start-auto md:row-auto"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            ))
          )}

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
  useEffect(() => {
    loadGuides(kind).then((all) => {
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
    });
  }, [kind, slug]);

  if (missing) {
    return (
      <div className="bg-paper px-4 py-16 text-ink sm:px-6"><div className="mx-auto max-w-3xl">
        <h1 className="font-serif text-3xl font-semibold text-ink">Guide not found</h1>
        <p className="mt-3 text-ink-muted">Browse the <Link className="font-medium text-rust-600 underline underline-offset-2" to={`/${kind}`}>full list</Link>.</p>
      </div></div>
    );
  }
  if (!guide) return <div className="bg-paper px-4 py-16 text-ink-muted sm:px-6">Loading…</div>;

  const breadcrumbs = generateBreadcrumbs(`/${kind}/${slug}`, guide.title);
  const faqSchema = guide.faqs?.length ? {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: guide.faqs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
  } : null;

  const toc = [
    guide.causes?.length && 'Causes',
    guide.steps?.length && 'Steps',
    guide.fixes?.length && 'Fixes',
    guide.codeExamples?.length && 'Code examples',
    guide.pitfalls?.length && 'What breaks',
    guide.prevention?.length && 'Prevention',
    guide.faqs?.length && 'Frequently asked questions',
  ].filter(Boolean);

  const platform = platformLabel(guide.platform);
  const kindLabel = KIND_LABEL[kind] || kind;

  // Related order (v3): Articles first, then section siblings, then other
  // clusters. Same-kind resolved links are the relevance-ranked siblings;
  // the remaining clusters render after the sibling block.
  const relatedGroups = groupLinks(relatedLinks || []);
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

  const railHeading = 'font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-rust-600';
  const railLink = 'block py-1 text-[14px] leading-snug text-ink-body underline-offset-2 [overflow-wrap:anywhere] hover:text-rust-700 hover:underline';

  return (
    <>
      <MetaTags title={guide.title} description={truncateMetaDescription(guide.shortAnswer)}
        keywords={(guide.keywords || []).join(', ')}
        type="article" url={canonicalFor(`/${kind}/${slug}`)}
        author={SITE_CONFIG.author.name}
        publishedTime={guide.lastUpdated} modifiedTime={guide.lastUpdated}
        category={guide.platform} tags={guide.keywords || []}
        optimizeDescription={false}
        breadcrumbs={breadcrumbs} faqSchema={faqSchema} />
      <div className="bg-paper px-4 pb-16 pt-6 text-ink sm:px-6">
        {/* Content column + slim right rail (desktop). Mobile is a single
            column in DOM order: content, Articles, sibling disclosure,
            other clusters, newsletter. Rail is not sticky/floating. */}
        <div className="mx-auto grid max-w-7xl gap-x-12 lg:grid-cols-[minmax(0,1fr)_280px]">
          {/* Content */}
          <article className="min-w-0">
            {/* The one breadcrumb line — kicker merged in, never repeated.
                (Breadcrumb schema still ships via MetaTags above.) */}
            <nav aria-label="Breadcrumb" className="text-[14px] font-semibold">
              <Link to={`/${kind}`} className="text-rust-700 underline-offset-2 hover:underline">
                ← {kindLabel}
              </Link>
              <span className="text-rust-700"> · {platform}</span>
            </nav>
            <h1 className="mt-4 font-serif text-[34px] font-semibold leading-[1.12] tracking-tight text-ink [overflow-wrap:anywhere] sm:text-[44px]">{guide.title}</h1>
            <p className="mt-3 border-b border-paper-500/70 pb-5 text-sm text-ink-muted">
              By <Link to="/about" className="underline decoration-paper-600 underline-offset-2 hover:text-rust-600">{SITE_CONFIG.author.name}</Link>
              {guide.lastUpdated ? ` · Updated ${formatUpdated(guide.lastUpdated)}` : ''}
              {` · ${readMinutes(guide)} min read`}
            </p>

            <div className="mt-5 flex flex-wrap gap-2" aria-label="Guide summary">
              {[platform,familyOf(guide),difficultyOf(guide),`${guide.steps?.length||0} steps`,guide.codeExamples?.length?`${guide.codeExamples.length} code example${guide.codeExamples.length>1?'s':''}`:null].filter(Boolean).map(x=><span key={x} className="rounded-full border border-paper-500 bg-paper-50 px-3 py-1.5 text-[13px] font-semibold">{x}</span>)}
            </div>
            {/* TL;DR callout — above the fold, before any navigation lists */}
            <div className="mt-6 rounded-2xl border border-rust-200 bg-rust-50 px-5 py-4">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-rust-600">TL;DR</p>
              <p className="mt-2 text-[16px] leading-relaxed text-ink-body [overflow-wrap:anywhere]">{guide.shortAnswer}</p>
            </div>

            {guide.errorMessage && (
              <figure className="mt-6 overflow-hidden rounded-2xl border border-[#3A352E] bg-[#201D19]">
                <figcaption className="border-b border-[#3A352E] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wide text-[#C98A6B]">
                  The error
                </figcaption>
                <div className="relative">
                  <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-[#F1EBE2]"><code>{guide.errorMessage}</code></pre>
                  <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-r from-transparent to-[#201D19]" />
                </div>
              </figure>
            )}
            <p className="mt-7 whitespace-pre-line text-[17px] leading-[1.75] text-ink-body [overflow-wrap:anywhere]">{guide.intro}</p>

            <SectionList heading="Causes" items={guide.causes} />
            <SectionList heading="Steps" items={guide.steps} numbered />
            <SectionList heading="Fixes" items={guide.fixes} numbered />

            {guide.codeExamples?.length > 0 && (
              <section id="code-examples" className="mt-12 scroll-mt-32 lg:scroll-mt-24">
                <h2 className="border-t-2 border-ink pt-5 font-serif text-[26px] font-semibold text-ink">Code examples</h2>
                {guide.codeExamples.map((ex, i) => <CodeBlock key={i} example={ex} />)}
              </section>
            )}

            <BulletSection heading="What breaks" items={guide.pitfalls} />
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
          </article>

          {/* Right rail (desktop) / after-content stack (mobile) */}
          <aside className="mt-12 min-w-0 lg:mt-0 lg:self-start">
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
                <p className={railHeading}>More in {platform}</p>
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
                  to={`/${kind}`}
                  className="mt-2 block py-1 text-[14px] font-semibold text-rust-700 underline-offset-2 hover:underline"
                >
                  All {otherSiblings.length+1} {platform} guides →
                </Link>
              </nav>
            )}

            {/* Mobile siblings: collapsed disclosure after content */}
            {otherSiblings.length > 0 && (
              <details className="group mt-8 rounded-2xl border border-paper-500 bg-paper-50 lg:hidden">
                <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  <span>More in {platform} {kindLabel.toLowerCase()} ({otherSiblings.length+1} guides)</span>
                  <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-rust-600 transition-transform group-open:rotate-180" />
                </summary>
                <ul className="border-t border-paper-500/70 px-5 py-3">
                  {[guide,...otherSiblings].map((g) => (
                    <li key={g.slug}>
                      {g.slug === slug ? (
                        <span aria-current="page" className="block py-1.5 text-[14.5px] font-bold leading-snug text-rust-700 [overflow-wrap:anywhere]">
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

          {siblings.filter(g=>g.task&&g.task===guide.task&&g.slug!==slug).length>0 && <section className="mt-12 min-w-0 lg:col-start-1" aria-label="Same task on other platforms"><h2 className="border-t-2 border-ink pt-5 font-serif text-[24px] font-semibold">Same task, other platforms</h2><ul className="mt-3 flex flex-wrap gap-2">{siblings.filter(g=>g.task===guide.task&&g.slug!==slug).map(g=><li key={g.slug}><Link to={`/${kind}/${g.slug}`} className="inline-flex min-h-[44px] items-center rounded-full border border-paper-500 bg-paper-50 px-3.5 text-[14px] font-semibold hover:text-rust-700">{platformLabel(g.platform)}</Link></li>)}</ul></section>}
          {/* The one newsletter block, at the end of the content column */}
          <div className="mt-14 min-w-0 lg:col-start-1">
            <DarkNewsletterBlock source={`pseo_${kind}_detail`} />
          </div>
        </div>
      </div>
    </>
  );
};
