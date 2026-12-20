import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ChevronRight, Search } from 'lucide-react';
import data from '@/data/concepts.json';
import { DarkNewsletterBlock } from '@/components/hybrid';

function statusOf(n) {
  if (n.coming) return [`Coming ${n.coming}`, 'bg-amber-600'];
  if (n.status === 'primer' || n.url.startsWith('/concepts/')) return ['Primer live', 'bg-rust-500'];
  if (n.url.startsWith('/articles/')) return ['Article live', 'bg-emerald-700'];
  if (n.url.startsWith('/glossary/')) return ['Glossary only', 'bg-ink-faint'];
  return ['Guide live', 'bg-emerald-700'];
}
const steps = [
  ['Store it', 'Storage, formats and the warehouse/lakehouse choice underneath everything.'],
  ['Shape it', 'Architecture and modelling: grain, dimensions, vaults and contracts of shape.'],
  ['Move it', 'Ingestion, CDC and streaming without losing or duplicating rows.'],
  ['Build it', 'Transformation and orchestration: dbt, Airflow, assets and idempotent reruns.'],
  ['Govern & serve it', 'Catalog, lineage, semantic layer, BI and the cost of answering questions.'],
  ['Run it like a product', 'Performance, lifecycle, roles and AI on top of trusted data.'],
];

function Head({ title, desc, path, image }) {
  return (
    <Helmet>
      <title>{title} | DataEngineer Hub</title>
      <meta name="description" content={desc} />
      <link rel="canonical" href={`https://dataengineerhub.blog${path}`} />
      <meta name="robots" content="noindex, follow" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={desc} />
      <meta property="og:url" content={`https://dataengineerhub.blog${path}`} />
      {image && <meta property="og:image" content={`https://dataengineerhub.blog${image}`} />}
    </Helmet>
  );
}

export function ConceptsHubPage() {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('All');
  const counts = useMemo(() => {
    const c = { article: 0, primer: 0, coming: 0, glossary: 0 };
    data.nodes.forEach((n) => {
      const label = statusOf(n)[0];
      if (label.startsWith('Coming')) c.coming += 1;
      else if (label === 'Primer live') c.primer += 1;
      else if (label === 'Glossary only') c.glossary += 1;
      else c.article += 1;
    });
    return c;
  }, []);
  const filtered = data.nodes.filter((n) =>
    (group === 'All' || n.group === group) &&
    (n.name + ' ' + n.group).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="min-h-screen bg-paper text-ink">
      <Head title="Data Engineering Concepts: A Learning Path" desc="101 data engineering concepts as one production learning path, each linked to its deepest guide, primer or glossary entry." path="/concepts/" />
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">Concepts · 101 nodes</p>
        <h1 className="mt-4 max-w-3xl font-serif text-5xl font-semibold leading-[1.05]">Data engineering concepts, <em className="text-rust-500">in production order.</em></h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted">
          One map over the whole hub: every concept links to the page that already holds that intent —
          a production article, a primer, or the glossary definition. Honest status on every node.
        </p>
        <p className="mt-4 text-sm text-ink-muted">
          {counts.article} articles live · {counts.primer} primers live · {counts.coming} coming (Feb–Mar 2027, date on each) · {counts.glossary} glossary only
          {' '}· Essay version: <Link className="text-rust-600 underline" to="/articles/101-data-engineering-concepts-production-edition/">101 Concepts, Production Edition</Link>
        </p>

        <section aria-label="Learning path" className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map(([t, d], i) => (
            <div key={t} className="rounded-2xl border border-paper-500 bg-paper-50 p-6">
              <p className="font-mono text-xs font-bold text-rust-500">STEP {i + 1}</p>
              <h2 className="mt-2 font-serif text-2xl font-semibold">{t}</h2>
              <p className="mt-2 leading-relaxed text-ink-muted">{d}</p>
            </div>
          ))}
        </section>

        <section aria-label="Browse all concepts" className="mt-16">
          <h2 className="font-serif text-3xl font-semibold">Browse all 101</h2>
          <div className="relative mt-6 max-w-xl">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" />
            <label htmlFor="concept-search" className="sr-only">Search concepts</label>
            <input id="concept-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter concepts…"
              className="w-full rounded-2xl border border-paper-500 bg-paper-50 py-3 pr-4 text-ink focus:border-rust-500 focus:outline-none" style={{ paddingLeft: '3rem' }} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {['All', ...data.groups].map((g) => (
              <button key={g} onClick={() => setGroup(g)}
                className={`rounded-full border px-3 py-1.5 text-sm ${group === g ? 'border-rust-500 bg-rust-500 text-white' : 'border-paper-500 bg-paper-50 text-ink-muted'}`}>{g}</button>
            ))}
          </div>
          {data.groups.filter((g) => group === 'All' || g === group).map((g) => {
            const rows = filtered.filter((n) => n.group === g);
            if (!rows.length) return null;
            return (
              <div key={g} className="mt-10">
                <h3 className="font-serif text-2xl font-semibold">{g}</h3>
                <div className="mt-3 border-t-2 border-ink">
                  {rows.map((n) => {
                    const [label, dot] = statusOf(n);
                    const inner = (<>
                      <span className="font-mono text-sm text-ink-faint">{String(n.order).padStart(3, '0')}</span>
                      <span><span className="font-medium">{n.name}</span><span className="block text-sm text-ink-muted">{n.note}</span></span>
                      <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                        <span className={`h-2 w-2 rounded-full ${dot}`} />{label}
                      </span>
                    </>);
                    const cls = "grid gap-1 border-b border-paper-500 py-3 sm:grid-cols-[2.5rem_1fr_auto] sm:items-baseline sm:gap-4";
                    return n.coming
                      ? <div key={n.slug} className={cls}>{inner}</div>
                      : <Link key={n.slug} to={n.url} className={`${cls} hover:bg-paper-50`}>{inner}</Link>;
                  })}
                </div>
              </div>
            );
          })}
          {!filtered.length && <p className="mt-8 text-ink-muted">No concepts match that filter.</p>}
        </section>
        <div className="mt-16"><DarkNewsletterBlock /></div>
      </div>
    </div>
  );
}

export function ConceptDetailPage() {
  const { slug } = useParams();
  const node = data.nodes.find((n) => n.slug === slug);
  const primer = data.primers[slug];
  if (!node || !primer) {
    return <div className="mx-auto max-w-3xl px-4 py-16"><h1 className="font-serif text-4xl">Concept not found</h1><p className="mt-4"><Link className="text-rust-600 underline" to="/concepts/">Back to all concepts</Link></p></div>;
  }
  const idx = data.nodes.indexOf(node);
  const prev = data.nodes[idx - 1];
  const next = data.nodes[idx + 1];
  return (
    <div className="min-h-screen bg-paper text-ink">
      <Head title={primer.title} desc={node.note} path={`/concepts/${slug}/`} image={primer.hero} />
      <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
          <Link to="/" className="hover:text-rust-600">Home</Link><ChevronRight className="h-4 w-4" />
          <Link to="/concepts/" className="hover:text-rust-600">Concepts</Link><ChevronRight className="h-4 w-4" />
          <span>{node.group}</span>
        </nav>
        <p className="mt-8 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-rust-500">{node.group} · Concept {node.order} of 101</p>
        <h1 className="mt-3 font-serif text-5xl font-semibold leading-[1.05]">{primer.title}</h1>
        <p className="mt-4 text-sm text-ink-muted">By <Link className="text-rust-600 underline" to="/about/">Sainath Reddy</Link> · Updated 20 Dec 2026</p>
        <img src={primer.hero} alt={`${node.name} concept diagram`} className="mt-8 w-full rounded-2xl border border-paper-500" />
        <div className="prose-deh mt-8 space-y-5 text-[17px] leading-[1.75] text-ink-body [&_a]:text-rust-600 [&_a]:underline [&_code]:rounded [&_code]:bg-paper-300 [&_code]:px-1 [&_h2]:mt-10 [&_h2]:font-serif [&_h2]:text-3xl [&_h2]:font-semibold [&_h3]:mt-8 [&_h3]:font-serif [&_h3]:text-2xl [&_img]:w-full [&_img]:rounded-2xl [&_li]:ml-5 [&_li]:list-disc [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-ink [&_pre]:p-4 [&_pre]:text-paper [&_table]:block [&_table]:overflow-x-auto [&_td]:border [&_td]:border-paper-500 [&_td]:p-2 [&_th]:border [&_th]:border-paper-500 [&_th]:bg-paper-300 [&_th]:p-2 [&_th]:text-left"
          dangerouslySetInnerHTML={{ __html: primer.html }} />
        <nav aria-label="Concept path" className="mt-14 flex flex-wrap justify-between gap-4 border-t border-paper-500 pt-6">
          {prev ? <Link className="text-rust-600 underline" to={prev.url}>← {prev.name}</Link> : <span />}
          {next && <Link className="text-rust-600 underline" to={next.url}>{next.name} →</Link>}
        </nav>
        <div className="mt-14"><DarkNewsletterBlock /></div>
      </article>
    </div>
  );
}
