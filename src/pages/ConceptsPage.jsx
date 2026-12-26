import { lazy, Suspense, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import data from '@/data/concepts.json';
import { DarkNewsletterBlock } from '@/components/hybrid';
import { ProductionAtlas } from '@/components/concepts/ProductionAtlas.jsx';
import { HOOKS, groupAnchor, resolveNode } from '@/components/concepts/atlasData.js';
import conceptWiring from '@/data/conceptWiring.json';
import conceptDepth from '@/data/conceptDepth.json';
import { reorderConceptHtml } from '@/lib/u2t3.js';
import { conceptTitle, truncateMetaDescription } from '@/lib/pseo/pageMeta';
import { U2Ladder, U2CanonicalTable, U2ModelStrip } from '@/components/U2Ladder.jsx';
import { useStoryLite } from '@/hooks/useStoryLite.js';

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
  const description = truncateMetaDescription(desc);
  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={`https://dataengineerhub.blog${path}`} />
      <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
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

/** Batch B wiring as the U2 go-deeper ladder + siblings + prev/next. */
function ConceptWiring({ node, primary, secondary }) {
  const entry = conceptWiring.wiring[node.slug] || {};
  const extra = [entry.article, entry.reference, entry.practical].filter(Boolean);
  const idx = data.nodes.indexOf(node);
  const prev = data.nodes[idx - 1];
  const next = data.nodes[idx + 1];
  const siblings = data.nodes.filter((n) => n.group === node.group && n.slug !== node.slug).slice(0, 2);
  const kindChip = { article: 'Article', 'how-to': 'How-to', compare: 'Compare', cheatsheets: 'Cheat sheet', reference: 'Reference', tool: 'Tool', errors: 'Error fix', glossary: 'Definition' };
  const rungs = [
    ...(primary ? [{ kind: kindChip[primary.kind] || 'Deep dive', title: `${primary.label}: ${node.name}`, href: primary.url, why: 'The deepest page for this concept.' }] : []),
    ...extra.map((l) => ({ kind: kindChip[l.kind] || 'Next', title: l.title, href: l.url, why: WIRING_LABEL[l.kind] || 'Keep exploring.' })),
    ...(secondary || []).map((l) => ({ kind: kindChip[l.kind] || 'Next', title: l.title || `${l.label}: ${node.name}`, href: l.url })),
    ...(GROUP_TRACK[node.group] ? [{ kind: 'Practice', title: GROUP_TRACK[node.group][1], href: `/interview-prep/${GROUP_TRACK[node.group][0]}/`, why: 'How this decision gets asked in a loop.' }] : []),
  ];
  return (
    <>
      <U2Ladder rungs={rungs} />
      {siblings.length > 0 && (
        <nav aria-label="Sibling concepts" className="mt-8" data-story="rise">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-rust-500">More in {node.group}</p>
          <ul className="mt-3 space-y-2" data-story="stagger">
            {siblings.map((s) => (
              <li key={s.slug}><Link className="font-semibold text-rust-600 underline" to={`/concepts/${s.slug}/`}>{s.name}</Link></li>
            ))}
          </ul>
        </nav>
      )}
      <nav aria-label="Concept path" className="mt-10 flex flex-wrap justify-between gap-4 border-t border-paper-500 pt-6" data-story="fade">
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
  const storyRef = useRef(null);
  useStoryLite(storyRef);
  return (
    <div ref={storyRef} className="min-h-screen bg-paper text-ink">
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
  const storyRef = useRef(null);
  useStoryLite(storyRef, [slug]);
  const node = data.nodes.find((n) => n.slug === slug);
  const primer = data.primers[slug];
  if (!node) {
    return (
      <div ref={storyRef} className="mx-auto max-w-3xl px-4 py-16" data-story="rise">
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
      <div ref={storyRef} className="min-h-screen bg-paper text-ink">
        <Head title={conceptTitle(node.name)} desc={depth.hook} path={`/concepts/${slug}/`} />
        <article className="deh-concept-article mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center font-mono text-[12px] text-ink-faint" data-story="fade">
            <Link to="/" className="text-ink-muted underline-offset-2 hover:text-rust-600 hover:underline">Home</Link>
            <span aria-hidden="true" className="mx-2">/</span>
            <Link to="/concepts/" className="text-ink-muted underline-offset-2 hover:text-rust-600 hover:underline">Concepts</Link>
            <span aria-hidden="true" className="mx-2">/</span>
            <Link to={`/concepts/#${groupAnchor(node.group)}`} className="text-ink-muted underline-offset-2 hover:text-rust-600 hover:underline">{node.group}</Link>
          </nav>
          <p className="mt-8 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-rust-500">{node.group}</p>
          <h1 className="mt-3 font-serif text-4xl font-semibold leading-[1.08] sm:text-5xl sm:leading-[1.05]">{node.name} in production</h1>
          <p className="mt-4 text-sm text-ink-muted">
            By <Link className="font-semibold text-rust-600 underline" to="/about/">Sainath Reddy</Link>
          </p>
          <p className="u2-standfirst mt-5" data-story="rise">{depth.hook}</p>
          <div data-story="rise" dangerouslySetInnerHTML={{ __html: reorderConceptHtml(depth.html).tldrHtml }} />
          <U2CanonicalTable here="concept" links={{ article: primary.kind === 'article' ? primary.url : undefined, glossary: secondary.find((x) => x.kind === 'glossary')?.url }} />
          <U2ModelStrip headings={reorderConceptHtml(depth.html).headings} />
          <div
            className="prose-deh mt-8 space-y-5 text-[17px] leading-[1.75] text-ink-body [&_a]:text-rust-600 [&_a]:underline [&_code]:rounded [&_code]:bg-paper-300 [&_code]:px-[0.3em] [&_code]:py-[0.08em] [&_code]:font-mono [&_code]:text-[0.88em] [&_h2]:mt-10 [&_h2]:font-serif [&_h2]:text-3xl [&_h2]:font-semibold [&_h3]:mt-8 [&_h3]:font-serif [&_h3]:text-2xl [&_li]:ml-5 [&_li]:list-disc [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-ink [&_pre]:p-4 [&_pre]:font-mono [&_pre]:text-[13px] [&_pre]:leading-relaxed [&_pre]:text-paper [&_strong]:font-semibold [&_strong]:text-ink [&_table]:block [&_table]:overflow-x-auto [&_table]:tabular-nums [&_td]:border [&_td]:border-paper-500 [&_td]:p-2 [&_th]:border [&_th]:border-paper-500 [&_th]:bg-paper-300 [&_th]:p-2 [&_th]:text-left [&_th]:font-semibold"
            dangerouslySetInnerHTML={{ __html: reorderConceptHtml(depth.html).bodyHtml }}
          />
          <ConceptWiring node={node} primary={primary} secondary={secondary} />
          <div className="deh-wide mt-14" data-story="rise"><DarkNewsletterBlock /></div>
        </article>
      </div>
    );
  }

  if (!primer) {
    const { primary, secondary } = resolveNode(node, data.primers);
    return (
      <div ref={storyRef} className="min-h-screen bg-paper text-ink">
        <Head title={`${node.name} — Data Engineering Concept`} desc={HOOKS[node.slug] || node.note} path={`/concepts/${slug}/`} />
        <article className="deh-concept-article mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-rust-500">{node.group}</p>
          <h1 className="mt-3 font-serif text-4xl font-semibold leading-[1.08] sm:text-5xl sm:leading-[1.05]">{node.name}</h1>
          <p className="mt-5 text-lg leading-relaxed text-ink-muted" data-story="rise">{HOOKS[node.slug] || node.note}</p>
          <p className="mt-4 leading-relaxed text-ink-body" data-story="rise">{node.note}</p>
          <U2CanonicalTable here="concept" />
          <ConceptWiring node={node} primary={primary} secondary={secondary} />
          <p className="mt-8" data-story="fade"><Link className="font-semibold text-rust-600 underline" to="/concepts/">Back to the Production Atlas</Link></p>
        </article>
      </div>
    );
  }

  const { secondary } = resolveNode(node, data.primers);

  return (
    <div ref={storyRef} className="min-h-screen bg-paper text-ink">
      <Head title={primer.title} desc={HOOKS[node.slug] || node.note} path={`/concepts/${slug}/`} image={primer.hero} />
      <article className="deh-concept-article mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center font-mono text-[12px] text-ink-faint" data-story="fade">
          <Link to="/" className="text-ink-muted underline-offset-2 hover:text-rust-600 hover:underline">Home</Link>
          <span aria-hidden="true" className="mx-2">/</span>
          <Link to="/concepts/" className="text-ink-muted underline-offset-2 hover:text-rust-600 hover:underline">Concepts</Link>
          <span aria-hidden="true" className="mx-2">/</span>
          <Link to={`/concepts/#${groupAnchor(node.group)}`} className="text-ink-muted underline-offset-2 hover:text-rust-600 hover:underline">
            {node.group}
          </Link>
        </nav>

        <p className="mt-8 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-rust-500">
          {node.group}
        </p>
        <h1 className="mt-3 font-serif text-4xl font-semibold leading-[1.08] sm:text-5xl sm:leading-[1.05]">{primer.title}</h1>
        <p className="mt-4 text-sm text-ink-muted">
          By{' '}
          <Link className="font-semibold text-rust-600 underline" to="/about/">
            Sainath Reddy
          </Link>
        </p>
        {HOOKS[node.slug] && (
          <p className="mt-5 text-lg leading-relaxed text-ink-muted" data-story="rise">{HOOKS[node.slug]}</p>
        )}
        <U2CanonicalTable here="concept" links={{ glossary: secondary.find((x) => x.kind === 'glossary')?.url }} />
        <img
          data-story="pop"
          src={primer.hero}
          alt={`${node.name} concept diagram`}
          className="mt-8 w-full rounded-2xl border border-paper-500"
        />
        <div
          className="prose-deh mt-8 space-y-5 text-[17px] leading-[1.75] text-ink-body [&_a]:text-rust-600 [&_a]:underline [&_code]:rounded [&_code]:bg-paper-300 [&_code]:px-[0.3em] [&_code]:py-[0.08em] [&_code]:font-mono [&_code]:text-[0.88em] [&_h2]:mt-10 [&_h2]:font-serif [&_h2]:text-3xl [&_h2]:font-semibold [&_h3]:mt-8 [&_h3]:font-serif [&_h3]:text-2xl [&_img]:w-full [&_img]:rounded-2xl [&_li]:ml-5 [&_li]:list-disc [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-ink [&_pre]:p-4 [&_pre]:font-mono [&_pre]:text-[13px] [&_pre]:leading-relaxed [&_pre]:text-paper [&_strong]:font-semibold [&_strong]:text-ink [&_table]:block [&_table]:overflow-x-auto [&_table]:tabular-nums [&_td]:border [&_td]:border-paper-500 [&_td]:p-2 [&_th]:border [&_th]:border-paper-500 [&_th]:bg-paper-300 [&_th]:p-2 [&_th]:text-left [&_th]:font-semibold"
          dangerouslySetInnerHTML={{ __html: reorderConceptHtml(primer.html).html }}
        />


        <Suspense fallback={null}>
          <CuratedRelatedLinks
            sourcePath={`/concepts/${slug}/`}
            excludeHrefs={secondary.map((s) => s.url)}
          />
        </Suspense>

        <ConceptWiring node={node} secondary={secondary} />
        <div className="deh-wide mt-14" data-story="rise">
          <DarkNewsletterBlock />
        </div>
      </article>
    </div>
  );
}
