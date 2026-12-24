// U2 next-step ladder rungs (24 Dec 2026): Article -> Concept ->
// Interview/Practice -> Tool, in that order, on every article.
// Pure and shared: React (NextStepLadder.jsx) and the SSG script
// render identical rungs from the same curated map + tool registry,
// so shell and hydration agree. Missing curated picks fall back to
// the section front — the ladder always renders, never a dead end.
import { toolsForArticle } from '../data/toolArticleLinks.js';
import { articleCrossLinks } from '../data/articleCrossLinks.js';
import { TOOLS } from '../data/toolsCatalog.js';

const toolTitle = (slug) => TOOLS.find((t) => t.slug === slug)?.title || slug;

export function ladderRungs(slug, curated = []) {
  const first = (sections) => curated.find((l) => sections.includes(l.section));
  const article = first(['articles']);
  const concept = first(['concepts', 'glossary']);
  const toolItem = toolsForArticle(slug)[0];
  const crossTool = articleCrossLinks(slug).tools[0];
  const tool = toolItem
    ? {
        href: toolItem.href,
        title: toolTitle(toolItem.toolSlug),
        why: toolItem.blurb || 'Try the worked example in your browser.',
      }
    : crossTool
      ? {
          href: `${crossTool.href.replace(/\/$/, '')}?from=${slug}`,
          title: crossTool.anchor,
          why: 'Free, in your browser — nothing uploaded.',
        }
      : null;
  return [
    {
      kind: 'Article',
      href: article ? article.href : '/articles/',
      title: article ? article.title : 'More production notes',
      why: 'The deep read that sits next to this one.',
    },
    {
      kind: 'Concept',
      href: concept ? concept.href : '/concepts/',
      title: concept ? concept.title : 'The concept underneath',
      why: 'Pin down the idea this article leans on, in production order.',
    },
    {
      kind: 'Interview Prep',
      href: '/interview-prep/',
      title: 'Say it the way interviewers ask',
      why: 'Say-as-is answers, traps and drills — then drill it closed-book in Practice.',
    },
    tool
      ? { kind: 'Tool', ...tool }
      : {
          kind: 'Tool',
          href: '/tools/',
          title: 'Do the small job in the browser',
          why: 'Free on-device tools for the jobs that interrupt bigger ones.',
        },
  ];
}
