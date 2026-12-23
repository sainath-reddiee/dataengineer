import { lazy, Suspense } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, ArrowRight, ChevronRight } from 'lucide-react';
import data from '@/data/concepts.json';
import { DarkNewsletterBlock } from '@/components/hybrid';
import { ProductionAtlas } from '@/components/concepts/ProductionAtlas.jsx';
import { HOOKS, groupAnchor, resolveNode } from '@/components/concepts/atlasData.js';
import conceptWiring from '@/data/conceptWiring.json';
import conceptDepth from '@/data/conceptDepth.json';

const CuratedRelatedLinks = lazy(() => import('@/components/CuratedRelatedLinks'));

/**
 * /concepts/ hub (Production Atlas) and /concepts/:slug/ primers.
 * Public UI carries no counts, tallies, dates or status labels.
 * Indexable since the gate lift of 23 Dec 2026.
 *
 * Batch C canonical rule (23 Dec 2026): glossary = definition,
 * concept page = production decision (mechanism, where it bites, failure
 * mode, decision rule), article = deep dive. Concept titles/intros must
 * target the production-decision intent, never duplicate the glossary
 * definition intent. Depth content lives in src/data/conceptDepth.json
 * (slug -> {hook, html}); primers keep their long-form pages.
 */

function Head({ title, desc, path, image }) {
  return (
    <Helmet>
      <title>{title} | DataEngineer Hub</title>
      <meta name="description" content={desc} />
      <link rel="canonical" href={`https://dataengineerhub.blog${path}`} />
      <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={desc} />
      <meta property="og:url" content={`https://dataengineerhub.blog${path}`} />
      {image && <meta property="og:image" content={`https://dataengineerhub.blog${image}`} />}
    </Helmet>
  );
}

const WIRING_LABEL = { article: 'Read the article', 'how-to': 'Read the how-to', compare: 'Compare options', cheatsheets: 'Open the cheat sheet', reference: 'Read the reference', tool: 'Open the tool', errors: 'Fix the error', glossary: 'Glossary entry' };

// Concept group -> interview track (concept = production decision,
// track = how the same decision gets asked in a loop).
const GROUP_TRACK = {
  'Storage & Warehousing': ['snowflake', 'Snowflake interview track'],
  'Open Table & File Formats': ['spark-kafka', 'Spark, Kafka & Databricks interview track'],
  'Architectures & Stacks': ['system-design', 'System-design scenarios'],
  'Data Modeling': ['modelling-dq', 'Modelling & DQ interview track'],
  'Ingestion, Movement & CDC': ['snowflake', 'Snowflake interview track'],
  'Transformation & Orchestration': ['dbt', 'dbt interview track'],
  'Management & Governance': ['snowflake', 'Snowflake interview track'],
  'Semantic Layer, OLAP & BI': ['modelling-dq', 'Modelling & DQ interview track'],
  'Performance & Engine Internals': ['sql', 'SQL interview track'],
  'Practice, Role & Career': ['behavioural', 'Behavioural interview track'],
};

/** Batch B wiring: Articles-first extra links + siblings + prev/next. */
function ConceptWiring({ node }) {
  const entry = conceptWiring.wiring[node.slug] || {};
  const extra = [entry.article, entry.reference, entry.practical].filter(Boolean);
  const idx = data.nodes.indexOf(node);
  const prev = data.nodes[idx - 1];
  const next = data.nodes[idx + 1];
  const siblings = data.nodes.filter((n) => n.group === node.group && n.slug !== node.slug).slice(0, 2);
  return (
    <>
      {(extra.length > 0 || GROUP_TRACK[node.group]) && (
        <aside className="mt-10 rounded-[18px] border border-paper-500 bg-paper-50 p-6">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">Keep exploring</p>
          <ul className="mt-3 space-y-2">
            {GROUP_TRACK[node.group] && (
              <li>
                <Link className="font-semibold text-rust-600 underline" to={`/interview-prep/${GROUP_TRACK[node.group][0]}/`}>
                  Interview angle: {GROUP_TRACK[node.group][1]}
                </Link>
              </li>
            )}
            {extra.map((l) => (
              <li key={l.url}>
                <Link className="font-semibold text-rust-600 underline" to={l.url}>
                  {WIRING_LABEL[l.kind] || 'Read more'}: {l.title}
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      )}
      {siblings.length > 0 && (
        <nav aria-label="Sibling concepts" className="mt-8">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">More in {node.group}</p>
          <ul className="mt-3 space-y-2">
            {siblings.map((s) => (
              <li key={s.slug}><Link className="font-semibold text-rust-600 underline" to={`/concepts/${s.slug}/`}>{s.name}</Link></li>
            ))}
          </ul>
        </nav>
      )}
      <nav aria-label="Concept path" className="mt-10 flex flex-wrap justify-between gap-4 border-t border-paper-500 pt-6">
        {prev ? (
          <Link className="inline-flex items-center gap-2 font-semibold text-rust-600 underline-offset-4 hover:underline" to={`/concepts/${prev.slug}/`}>
            <ArrowLeft aria-hidden="true" className="h-4 w-4" /> {prev.name}
          </Link>
        ) : <span />}
        {next && (
          <Link className="inline-flex items-center gap-2 font-semibold text-rust-600 underline-offset-4 hover:underline" to={`/concepts/${next.slug}/`}>
            {next.name} <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        )}
      </nav>
    </>
  );
}

export function ConceptsHubPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <Head
        title="Data Engineering Concepts: The Production Atlas"
        desc="Data engineering concepts in production order — storage, modeling, ingestion, orchestration, governance and the semantic layer — each opening its article, primer or glossary entry."
        path="/concepts/"
      />
      <ProductionAtlas />
    </div>
  );
}

export function ConceptDetailPage() {
  const { slug } = useParams();
  const node = data.nodes.find((n) => n.slug === slug);
  const primer = data.primers[slug];
  if (!node) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="font-serif text-4xl font-semibold">Concept not found</h1>
        <p className="mt-4">
          <Link className="font-semibold text-rust-600 underline" to="/concepts/">
            Back to the Production Atlas
          </Link>
        </p>
      </div>
    );
  }

  const depth = conceptDepth[slug];
  if (!primer && depth) {
    const { primary, secondary } = resolveNode(node, data.primers);
    return (
      <div className="min-h-screen bg-paper text-ink">
        <Head title={`${node.name} in Production: Failure Modes & Decision Rules`} desc={depth.hook} path={`/concepts/${slug}/`} />
        <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            <Link to="/" className="hover:text-rust-600">Home</Link>
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
            <Link to="/concepts/" className="hover:text-rust-600">Concepts</Link>
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
            <Link to={`/concepts/#${groupAnchor(node.group)}`} className="hover:text-rust-600">{node.group}</Link>
          </nav>
          <p className="mt-8 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">{node.group}</p>
          <h1 className="mt-3 font-serif text-5xl font-semibold leading-[1.05]">{node.name} in production</h1>
          <p className="mt-4 text-sm text-ink-muted">
            By <Link className="font-semibold text-rust-600 underline" to="/about/">Sainath Reddy</Link>
          </p>
          <p className="mt-5 text-lg leading-relaxed text-ink-muted">{depth.hook}</p>
          <div
            className="prose-deh mt-8 space-y-5 text-[17px] leading-[1.75] text-ink-body [&_a]:text-rust-600 [&_a]:underline [&_code]:rounded [&_code]:bg-paper-300 [&_code]:px-1 [&_h2]:mt-10 [&_h2]:font-serif [&_h2]:text-3xl [&_h2]:font-semibold [&_h3]:mt-8 [&_h3]:font-serif [&_h3]:text-2xl [&_li]:ml-5 [&_li]:list-disc [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-ink [&_pre]:p-4 [&_pre]:text-paper [&_table]:block [&_table]:overflow-x-auto [&_td]:border [&_td]:border-paper-500 [&_td]:p-2 [&_th]:border [&_th]:border-paper-500 [&_th]:bg-paper-300 [&_th]:p-2 [&_th]:text-left"
            dangerouslySetInnerHTML={{ __html: depth.html }}
          />
          <h2 className="mt-10 font-serif text-2xl font-semibold">Go deeper</h2>
          <ul className="mt-4 space-y-2">
            <li><Link className="font-semibold text-rust-600 underline" to={primary.url}>{primary.label}: {node.name}</Link></li>
            {secondary.map((s) => (
              <li key={s.url}><Link className="font-semibold text-rust-600 underline" to={s.url}>{s.title || s.label}</Link></li>
            ))}
          </ul>
          <ConceptWiring node={node} />
          <div className="mt-14"><DarkNewsletterBlock /></div>
        </article>
      </div>
    );
  }

  if (!primer) {
    const { primary, secondary } = resolveNode(node, data.primers);
    return (
      <div className="min-h-screen bg-paper text-ink">
        <Head title={`${node.name} — Data Engineering Concept`} desc={HOOKS[node.slug] || node.note} path={`/concepts/${slug}/`} />
        <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">{node.group}</p>
          <h1 className="mt-3 font-serif text-5xl font-semibold leading-[1.05]">{node.name}</h1>
          <p className="mt-5 text-lg leading-relaxed text-ink-muted">{HOOKS[node.slug] || node.note}</p>
          <p className="mt-4 leading-relaxed text-ink-body">{node.note}</p>
          <h2 className="mt-10 font-serif text-2xl font-semibold">Go deeper</h2>
          <ul className="mt-4 space-y-2">
            <li><Link className="font-semibold text-rust-600 underline" to={primary.url}>{primary.label}: {node.name}</Link></li>
            {secondary.map((s) => (
              <li key={s.url}><Link className="font-semibold text-rust-600 underline" to={s.url}>{s.title || s.label}</Link></li>
            ))}
          </ul>
          <ConceptWiring node={node} />
          <p className="mt-8"><Link className="font-semibold text-rust-600 underline" to="/concepts/">Back to the Production Atlas</Link></p>
        </article>
      </div>
    );
  }

  const { secondary } = resolveNode(node, data.primers);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Head title={primer.title} desc={HOOKS[node.slug] || node.note} path={`/concepts/${slug}/`} image={primer.hero} />
      <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
          <Link to="/" className="hover:text-rust-600">Home</Link>
          <ChevronRight aria-hidden="true" className="h-4 w-4" />
          <Link to="/concepts/" className="hover:text-rust-600">Concepts</Link>
          <ChevronRight aria-hidden="true" className="h-4 w-4" />
          <Link to={`/concepts/#${groupAnchor(node.group)}`} className="hover:text-rust-600">
            {node.group}
          </Link>
        </nav>

        <p className="mt-8 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">
          {node.group}
        </p>
        <h1 className="mt-3 font-serif text-5xl font-semibold leading-[1.05]">{primer.title}</h1>
        <p className="mt-4 text-sm text-ink-muted">
          By{' '}
          <Link className="font-semibold text-rust-600 underline" to="/about/">
            Sainath Reddy
          </Link>
        </p>
        {HOOKS[node.slug] && (
          <p className="mt-5 text-lg leading-relaxed text-ink-muted">{HOOKS[node.slug]}</p>
        )}
        <img
          src={primer.hero}
          alt={`${node.name} concept diagram`}
          className="mt-8 w-full rounded-2xl border border-paper-500"
        />
        <div
          className="prose-deh mt-8 space-y-5 text-[17px] leading-[1.75] text-ink-body [&_a]:text-rust-600 [&_a]:underline [&_code]:rounded [&_code]:bg-paper-300 [&_code]:px-1 [&_h2]:mt-10 [&_h2]:font-serif [&_h2]:text-3xl [&_h2]:font-semibold [&_h3]:mt-8 [&_h3]:font-serif [&_h3]:text-2xl [&_img]:w-full [&_img]:rounded-2xl [&_li]:ml-5 [&_li]:list-disc [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-ink [&_pre]:p-4 [&_pre]:text-paper [&_table]:block [&_table]:overflow-x-auto [&_td]:border [&_td]:border-paper-500 [&_td]:p-2 [&_th]:border [&_th]:border-paper-500 [&_th]:bg-paper-300 [&_th]:p-2 [&_th]:text-left"
          dangerouslySetInnerHTML={{ __html: primer.html }}
        />

        {secondary.length > 0 && (
          <aside className="mt-12 rounded-[18px] border border-paper-500 bg-paper-50 p-6">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">
              Go deeper
            </p>
            {secondary.map((s) => (
              <p key={s.url} className="mt-3">
                <Link
                  to={s.url}
                  className="inline-flex items-center gap-2 font-serif text-xl font-semibold text-ink hover:text-rust-600"
                >
                  {s.title || `${s.label}: ${node.name}`} <ArrowRight aria-hidden="true" className="h-5 w-5 text-rust-500" />
                </Link>
              </p>
            ))}
          </aside>
        )}

        <Suspense fallback={null}>
          <CuratedRelatedLinks
            sourcePath={`/concepts/${slug}/`}
            excludeHrefs={secondary.map((s) => s.url)}
          />
        </Suspense>

        <ConceptWiring node={node} />
        <div className="mt-14">
          <DarkNewsletterBlock />
        </div>
      </article>
    </div>
  );
}
