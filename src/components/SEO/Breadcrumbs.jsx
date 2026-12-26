// src/components/SEO/Breadcrumbs.jsx
import { Link } from 'react-router-dom';

/**
 * Breadcrumbs Component
 * A quiet text trail ("Home / Articles / Title"), not a boxed widget.
 * Note: BreadcrumbList JSON-LD is injected by MetaTags.jsx to avoid duplicates.
 */
const Breadcrumbs = ({ breadcrumbs, className = '' }) => {
    if (!breadcrumbs || breadcrumbs.length <= 1) return null;

    return (
        <nav aria-label="Breadcrumb" className={`min-w-0 font-mono text-[12px] text-ink-faint ${className}`}>
            <ol className="relative z-10 -my-3 flex min-w-0 flex-wrap items-center">
                {breadcrumbs.map((crumb, index) => {
                    const isLast = index === breadcrumbs.length - 1;

                    return (
                        <li key={crumb.url} className={`min-w-0 max-w-full flex-nowrap items-center ${isLast ? 'hidden sm:flex' : 'flex'}`}>
                            {index > 0 && <span className="mx-2 text-ink-faint" aria-hidden="true">/</span>}

                            {isLast ? (
                                <span className="min-w-0 truncate text-ink-muted" aria-current="page">
                                    {crumb.name}
                                </span>
                            ) : (
                                <Link
                                    to={crumb.url.replace('https://dataengineerhub.blog', '') || '/'}
                                    className="inline-flex min-h-11 shrink-0 items-center text-ink-muted underline-offset-2 transition-colors hover:text-rust-600 hover:underline"
                                >
                                    {crumb.name}
                                </Link>
                            )}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
};

export default Breadcrumbs;
