// "Where this tool fits" panel. Driven by the lineage graph in toolsCatalog so
// every tool page links to what usually comes before and after it.
// While AdSense review mode is on it only links to tools that are indexable,
// so reviewers are not walked into the held-out inventory.
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { TOOLS, TOOL_STAGES, getToolLineage } from '@/data/toolsCatalog';
import { ADSENSE_REVIEW_MODE, isReviewAllowlistedTool } from '@/data/adsenseQualityGate';

function LinkList({ title, items }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">{title}</h3>
      <ul className="space-y-2">
        {items.map(({ tool, why }) => (
          <li key={tool.slug}>
            <Link
              to={`/tools/${tool.slug}`}
              className="block p-3 bg-slate-900/50 hover:bg-slate-900 border border-slate-700 hover:border-cyan-500 rounded-xl"
            >
              <span className="text-cyan-300 font-medium text-sm">{tool.title} &rarr;</span>
              <span className="block text-gray-400 text-xs mt-1">{why}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ToolLineage() {
  const { pathname } = useLocation();
  const match = pathname.match(/^\/tools\/([^/]+)\/?$/);
  if (!match) return null;
  const slug = match[1];
  const current = TOOLS.find((t) => t.slug === slug && !t.external);
  if (!current) return null;

  const allowed = (item) => !ADSENSE_REVIEW_MODE || isReviewAllowlistedTool(item.tool.slug);
  const { upstream, downstream } = getToolLineage(slug);
  const up = upstream.filter(allowed);
  const down = downstream.filter(allowed);
  if (!up.length && !down.length) return null;

  const stages = (current.stages || [])
    .map((id) => TOOL_STAGES.find((s) => s.id === id)?.label)
    .filter(Boolean);

  return (
    <aside aria-label="Where this tool fits in the data pipeline" className="max-w-5xl mx-auto px-4 pb-10">
      <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-6">
        <h2 className="text-2xl font-semibold text-white mb-1">Where this fits in your pipeline</h2>
        <p className="text-sm text-gray-400 mb-5">
          {stages.length > 0 && <>Stage: {stages.join(', ')}. </>}
          {up.length > 0 && down.length > 0
            ? 'Tools on the left usually come before this one; tools on the right use its output.'
            : up.length > 0
              ? 'These tools usually come before this one.'
              : 'These tools use its output.'}{' '}
          <Link to="/tools" className="text-cyan-300 hover:underline">See the full tool map</Link>.
        </p>
        <div className="grid md:grid-cols-[1fr_auto_1fr] gap-4 items-start">
          <LinkList title="Upstream: feeds this tool" items={up} />
          <div className="hidden md:flex items-center justify-center pt-8" aria-hidden="true">
            <div className="px-3 py-2 rounded-lg border border-cyan-700/60 bg-cyan-900/20 text-cyan-200 text-sm text-center max-w-[10rem]">
              {current.title}
            </div>
            <ArrowRight className="w-4 h-4 text-gray-500 ml-2" />
          </div>
          <LinkList title="Downstream: uses its output" items={down} />
        </div>
      </div>
    </aside>
  );
}
