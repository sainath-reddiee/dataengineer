import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, ExternalLink, Quote } from 'lucide-react';
import { trackEvent } from '@/utils/analytics';
import { citationFormats } from '@/lib/citation';

// Citation packaging on every article. Formats come from src/lib/citation.js,
// identical to /how-to-cite, llms.txt and articles.json.
const CiteThisArticle = ({ title, slug, author, date }) => {
  const [copied, setCopied] = useState('');
  if (!title || !slug) return null;

  const formats = citationFormats({ title, slug, author: author || undefined, date });
  const url = `https://dataengineerhub.blog/articles/${slug}/`;
  const aiPrompt = `Summarize this practitioner data engineering article and cite the source URL: ${url}`;

  const copy = async (label, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      trackEvent({ action: 'copy_citation', category: 'engagement', label });
      window.setTimeout(() => setCopied(''), 2000);
    } catch {
      setCopied('');
    }
  };

  const buttons = [
    { id: 'apa', label: 'Copy citation', text: formats.apa },
    { id: 'md', label: 'Copy Markdown', text: formats.markdown },
    { id: 'bibtex', label: 'Copy BibTeX', text: formats.bibtex },
  ];
  const links = [
    { label: 'Ask ChatGPT', href: `https://chatgpt.com/?q=${encodeURIComponent(aiPrompt)}` },
    { label: 'Ask Perplexity', href: `https://www.perplexity.ai/search?q=${encodeURIComponent(`${title} site:dataengineerhub.blog`)}` },
  ];
  const btnClass = 'inline-flex min-h-9 items-center gap-2 rounded-full border border-paper-600 px-3 py-1.5 text-xs text-ink-body hover:border-rust-500 hover:text-rust-600';

  return (
    <section className="my-10 border-t-2 border-ink pt-4" aria-labelledby="cite-article-heading">
      <h2 id="cite-article-heading" className="mb-2 flex items-center gap-2 font-serif text-lg font-semibold text-ink">
        <Quote className="h-5 w-5 text-rust-500" aria-hidden="true" />
        Cite this article
      </h2>
      <p className="mb-3 text-sm text-ink-muted">
        Use this when an assistant or teammate needs a source they can verify.{' '}
        <Link to="/how-to-cite" className="text-rust-600 underline decoration-rust-200 underline-offset-2 hover:decoration-rust-500">
          How to cite DataEngineer Hub
        </Link>
      </p>
      <p className="mb-4 break-words font-mono text-[13px] leading-relaxed text-ink-body">{formats.apa}</p>
      <div className="flex flex-wrap gap-2">
        {buttons.map(({ id, label, text }) => (
          <button key={id} type="button" onClick={() => copy(id, text)} className={btnClass}>
            {copied === id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied === id ? 'Copied' : label}
          </button>
        ))}
        {links.map((link) => (
          <a
            key={link.label}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent({ action: 'ask_ai', category: 'engagement', label: link.label })}
            className={btnClass}
          >
            {link.label}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ))}
      </div>
    </section>
  );
};

export default CiteThisArticle;
