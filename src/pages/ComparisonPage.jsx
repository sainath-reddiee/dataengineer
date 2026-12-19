// src/pages/ComparisonPage.jsx
import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import {
    ArrowLeft,
    CheckCircle,
    XCircle,
    Swords,
    Trophy,
    Scale,
    AlertCircle,
    ThumbsUp,
    ThumbsDown,
    ChevronRight,
    HelpCircle
} from 'lucide-react';

// Data
import { getComparison } from '../lib/pseo/comparisonLoader';
import { getAllComparisons } from '../lib/pseo/comparisonLoader';
import { getAllGlossaryTerms } from '@/lib/pseo/glossaryLoader';

// SEO Factories
import { generateComparisonMeta, generateComparisonCanonical } from '@/lib/pseo/metadataFactory';
import { SITE_CONFIG } from '@/lib/seoConfig';


// Linking Engine
import { getRelatedComparisons, getGlossaryTermsForTool } from '@/lib/pseo/linkingEngine';
import { getParkedSsgContent } from '@/utils/ssgArticle';
import { isAdSenseNoindexPath } from '@/data/adsenseQualityGate';

const renderMarkdown = (content) => {
    if (!content) return null;
    const html = marked.parse(content, { breaks: true, gfm: true });
    return <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }} />;
};

const ComparisonPage = () => {
    const { slug } = useParams();
    const navigate = useNavigate();
    const [comparison, setComparison] = useState(null);
    const [derivedData, setDerivedData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const loadData = async () => {
            try {
                setLoading(true);
                const data = await getComparison(slug);
                if (!data) {
                    navigate('/compare', { replace: true });
                    return;
                }

                // Calculate derived data SAFELY inside try-catch
                const meta = generateComparisonMeta(data);
                const canonical = generateComparisonCanonical(slug);

                // Load all data for linking engine
                const [allComparisons, allTerms] = await Promise.all([
                    getAllComparisons(),
                    getAllGlossaryTerms()
                ]);
                const relatedComparisons = getRelatedComparisons(slug, 3, { comparisons: allComparisons });
                const toolATerms = getGlossaryTermsForTool(data.toolA, 2, { terms: allTerms });
                const toolBTerms = getGlossaryTermsForTool(data.toolB, 2, { terms: allTerms });
                const crossLinkedTerms = [...toolATerms, ...toolBTerms].filter((t, i, arr) => arr.findIndex(x => x.slug === t.slug) === i);

                setComparison(data);
                setDerivedData({ meta, canonical, relatedComparisons, crossLinkedTerms });

            } catch (err) {
                console.error("Error loading comparison:", err);
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        if (slug) loadData();
    }, [slug, navigate]);

    const parkedSsgHtml = getParkedSsgContent(`/compare/${slug}`);
    if (((loading || !comparison || !derivedData) || error) && parkedSsgHtml) {
        return (
            <div className="pt-4 pb-12">
                <div className="container mx-auto px-6 max-w-4xl">
                    <div
                        className="seo-content"
                        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(parkedSsgHtml) }}
                    />
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 flex items-center justify-center p-4">
                <Helmet>
                    
                </Helmet>
                <div className="bg-red-500/10 border border-red-500 rounded-lg p-6 max-w-md">
                    <h2 className="text-red-400 text-xl font-bold mb-2">Error Loading Comparison</h2>
                    <p className="text-gray-300">Something went wrong while loading the content.</p>
                    <p className="text-xs text-gray-400 mt-4 font-mono">{error}</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="mt-6 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition"
                    >
                        Retry
                    </button>
                </div>
            </div>
        );
    }

    if (loading || !comparison || !derivedData) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500"></div>
            </div>
        );
    }

    const { meta, canonical } = derivedData;

    // Build BreadcrumbList + FAQPage JSON-LD (was previously missing — losing rich snippets)
    const breadcrumbSchema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_CONFIG.url },
            { '@type': 'ListItem', position: 2, name: 'Comparisons', item: `${SITE_CONFIG.url}/compare` },
            { '@type': 'ListItem', position: 3, name: `${comparison.toolA} vs ${comparison.toolB}`, item: canonical },
        ],
    };

    const faqSchema = Array.isArray(comparison.faqs) && comparison.faqs.length > 0 ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: comparison.faqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer },
        })),
    } : null;

    const ogImage = SITE_CONFIG.ogImage.url;
    const noindex = isAdSenseNoindexPath(`/compare/${slug}`);

    return (
        <>
            <Helmet>
                <title>{meta.title}</title>
                <meta name="description" content={meta.description} />
                <meta name="keywords" content={meta.keywords} />
                <link rel="canonical" href={canonical} />
                <meta name="robots" content={noindex ? 'noindex, follow' : 'index, follow, max-snippet:-1, max-image-preview:large'} />
                <meta property="og:title" content={meta.title} />
                <meta property="og:description" content={meta.description} />
                <meta property="og:type" content="article" />
                <meta property="og:url" content={canonical} />
                <meta property="og:image" content={ogImage} />
                <meta property="og:image:width" content={String(SITE_CONFIG.ogImage.width)} />
                <meta property="og:image:height" content={String(SITE_CONFIG.ogImage.height)} />
                <meta property="og:image:alt" content={`${comparison.toolA} vs ${comparison.toolB}`} />
                <meta property="og:site_name" content={SITE_CONFIG.name} />
                <meta property="og:locale" content="en_US" />
                {!noindex && <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>}
                {!noindex && faqSchema && <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>}
            </Helmet>

            <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900">
                {/* Breadcrumb */}
                <div className="bg-slate-800/80 border-b border-slate-700/50">
                    <div className="max-w-6xl mx-auto px-4 py-3">
                        <nav className="flex items-center gap-2 text-sm">
                            <Link to="/" className="text-gray-300 hover:text-white transition-colors">Home</Link>
                            <ChevronRight className="w-4 h-4 text-gray-500" />
                            <Link to="/compare" className="text-gray-300 hover:text-white transition-colors">Comparisons</Link>
                            <ChevronRight className="w-4 h-4 text-gray-500" />
                            <span className="text-blue-400 font-medium">{comparison.toolA} vs {comparison.toolB}</span>
                        </nav>
                    </div>
                </div>

                <div className="max-w-6xl mx-auto px-4 py-12">
                    <Link to="/compare" className="inline-flex items-center gap-2 text-purple-400 hover:text-purple-300 mb-8 transition-colors">
                        <ArrowLeft className="w-4 h-4" />
                        Back to Hub
                    </Link>

                    {/* Hero Section */}
                    <div className="text-center mb-16">
                        <div className="inline-flex items-center justify-center p-3 bg-blue-500/10 rounded-full mb-6 border border-blue-500/20">
                            <Swords className="w-8 h-8 text-blue-400" />
                        </div>
                        <h1 className="text-4xl md:text-6xl font-black text-white mb-6 tracking-tight">
                            {comparison.toolA} <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-blue-400">vs</span> {comparison.toolB}
                        </h1>
                        <p className="text-xl text-gray-300 max-w-3xl mx-auto leading-relaxed">
                            {comparison.shortVerdict}
                        </p>
                    </div>

                    {/* The Verdict Box */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-gradient-to-br from-purple-900/20 to-blue-900/20 border border-purple-500/30 rounded-3xl p-8 mb-16 relative overflow-hidden"
                    >
                        <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/10 blur-3xl rounded-full -mr-16 -mt-16" />
                        <h2 className="text-2xl font-bold text-white mb-4 flex items-center gap-3">
                            <Trophy className="w-6 h-6 text-yellow-400" />
                            The Verdict: {comparison.winner === 'Tie' || comparison.winner === 'It Depends' ? comparison.winner : `${comparison.winner} Wins`}
                        </h2>
                        <div className="prose prose-invert prose-lg max-w-none prose-p:text-gray-200">
                            {renderMarkdown(comparison.finalVerdict)}
                        </div>
                    </motion.div>

                    {/* Comparisons Grid */}
                    <div className="grid lg:grid-cols-2 gap-12 mb-16">
                        {/* Tool A Column */}
                        <div>
                            <div className="bg-slate-800/50 rounded-2xl p-6 border border-slate-700 h-full">
                                <h3 className="text-2xl font-bold text-white mb-6 border-b border-slate-700 pb-4 text-center">
                                    {comparison.toolA}
                                </h3>

                                <div className="mb-8">
                                    <h4 className="flex items-center gap-2 text-green-400 font-semibold mb-4">
                                        <ThumbsUp className="w-5 h-5" /> Pros
                                    </h4>
                                    <ul className="space-y-3">
                                        {comparison.pros.toolA.map((pro, i) => (
                                            <li key={i} className="flex items-start gap-3 text-gray-300">
                                                <CheckCircle className="w-5 h-5 text-green-500/50 flex-shrink-0" />
                                                {pro}
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <div>
                                    <h4 className="flex items-center gap-2 text-red-400 font-semibold mb-4">
                                        <ThumbsDown className="w-5 h-5" /> Cons
                                    </h4>
                                    <ul className="space-y-3">
                                        {comparison.cons.toolA.map((con, i) => (
                                            <li key={i} className="flex items-start gap-3 text-gray-300">
                                                <XCircle className="w-5 h-5 text-red-500/50 flex-shrink-0" />
                                                {con}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </div>

                        {/* Tool B Column */}
                        <div>
                            <div className="bg-slate-800/50 rounded-2xl p-6 border border-slate-700 h-full">
                                <h3 className="text-2xl font-bold text-white mb-6 border-b border-slate-700 pb-4 text-center">
                                    {comparison.toolB}
                                </h3>

                                <div className="mb-8">
                                    <h4 className="flex items-center gap-2 text-green-400 font-semibold mb-4">
                                        <ThumbsUp className="w-5 h-5" /> Pros
                                    </h4>
                                    <ul className="space-y-3">
                                        {comparison.pros.toolB.map((pro, i) => (
                                            <li key={i} className="flex items-start gap-3 text-gray-300">
                                                <CheckCircle className="w-5 h-5 text-green-500/50 flex-shrink-0" />
                                                {pro}
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <div>
                                    <h4 className="flex items-center gap-2 text-red-400 font-semibold mb-4">
                                        <ThumbsDown className="w-5 h-5" /> Cons
                                    </h4>
                                    <ul className="space-y-3">
                                        {comparison.cons.toolB.map((con, i) => (
                                            <li key={i} className="flex items-start gap-3 text-gray-300">
                                                <XCircle className="w-5 h-5 text-red-500/50 flex-shrink-0" />
                                                {con}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Feature Matrix */}
                    <div className="mb-16">
                        <h2 className="text-3xl font-bold text-white mb-8 text-center flex items-center justify-center gap-3">
                            <Scale className="w-8 h-8 text-purple-400" />
                            Feature Comparison
                        </h2>
                        <div className="overflow-x-auto bg-slate-900/50 rounded-2xl border border-slate-800">
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b border-slate-800 bg-slate-800/50">
                                        <th className="px-6 py-4 text-left text-gray-400 font-medium">Feature</th>
                                        <th className="px-6 py-4 text-left text-white font-bold w-1/3">{comparison.toolA}</th>
                                        <th className="px-6 py-4 text-left text-white font-bold w-1/3">{comparison.toolB}</th>
                                        <th className="px-6 py-4 text-left text-purple-400 font-bold">Winner</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/50">
                                    {comparison.features.map((feature, i) => (
                                        <tr key={i} className="hover:bg-slate-800/30 transition-colors">
                                            <td className="px-6 py-6 text-gray-300 font-medium">{feature.name}</td>
                                            <td className="px-6 py-6 text-gray-400">{feature.toolAValue}</td>
                                            <td className="px-6 py-6 text-gray-400">{feature.toolBValue}</td>
                                            <td className="px-6 py-6">
                                                <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${feature.winner === comparison.toolA
                                                    ? 'bg-blue-500/20 text-blue-300'
                                                    : feature.winner === comparison.toolB
                                                        ? 'bg-purple-500/20 text-purple-300'
                                                        : 'bg-gray-700 text-gray-300'
                                                    }`}>
                                                    {feature.winner}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Detailed Analysis / Intro */}
                    <article className="prose prose-invert prose-lg max-w-none mb-16">
                        <h3>Detailed Analysis</h3>
                        {renderMarkdown(comparison.intro)}
                    </article>

                    {/* Related Comparisons - Internal Linking */}
                    {derivedData.relatedComparisons?.length > 0 && (
                        <div className="mb-16">
                            <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
                                <Swords className="w-6 h-6 text-purple-400" />
                                Related Comparisons
                            </h2>
                            <div className="grid md:grid-cols-3 gap-4">
                                {derivedData.relatedComparisons.map((comp) => (
                                    <Link
                                        key={comp.slug}
                                        to={`/compare/${comp.slug}`}
                                        className="bg-slate-800/50 border border-slate-700 hover:border-purple-500/50 rounded-xl p-4 transition-all hover:scale-105"
                                    >
                                        <span className="text-purple-400 text-xs font-medium">{comp.category}</span>
                                        <h3 className="text-white font-semibold mt-1">
                                            {comp.toolA} vs {comp.toolB}
                                        </h3>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Related Glossary Terms - Cross Linking */}
                    {derivedData.crossLinkedTerms?.length > 0 && (
                        <div className="mb-16">
                            <h2 className="text-2xl font-bold text-white mb-6">📚 Learn More in the Glossary</h2>
                            <div className="flex flex-wrap gap-3">
                                {derivedData.crossLinkedTerms.map((t) => (
                                    <Link
                                        key={t.slug}
                                        to={`/glossary/${t.slug}`}
                                        className="px-4 py-2 bg-blue-500/10 border border-blue-500/30 rounded-full text-blue-300 text-sm hover:bg-blue-500/20 transition-colors"
                                    >
                                        {t.term}
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}

                    {[['Related How-To Guides', comparison.relatedHowto, '/how-to/'], ['Go Deeper', comparison.relatedArticles, '/articles/']].filter(([, items]) => items?.length > 0).map(([heading, items, prefix]) => (
                        <div key={heading} className="mb-16">
                            <h2 className="text-2xl font-bold text-white mb-6">{heading}</h2>
                            <ul className="space-y-2">
                                {items.map((s) => (
                                    <li key={s}><Link to={`${prefix}${s}`} className="text-purple-300 hover:text-purple-200 underline">{s.replace(/-/g, ' ')}</Link></li>
                                ))}
                            </ul>
                        </div>
                    ))}

                    {/* FAQs */}
                    {Array.isArray(comparison.faqs) && comparison.faqs.length > 0 && (
                        <div className="mb-16">
                            <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
                                <HelpCircle className="w-6 h-6 text-blue-400" />
                                Frequently Asked Questions
                            </h2>
                            <div className="space-y-3">
                                {comparison.faqs.map((faq, i) => (
                                    <details
                                        key={i}
                                        className="bg-slate-800/50 border border-slate-700 rounded-xl p-5 group open:border-purple-500/30 transition-colors"
                                    >
                                        <summary className="text-white font-semibold cursor-pointer flex items-start justify-between gap-4">
                                            <span className="flex-1">{faq.question}</span>
                                            <ChevronRight className="w-5 h-5 text-purple-400 flex-shrink-0 transform group-open:rotate-90 transition-transform" />
                                        </summary>
                                        <p className="text-gray-300 mt-3 leading-relaxed">{faq.answer}</p>
                                    </details>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Disclaimer */}
                    <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-xl p-4 flex items-start gap-3">
                        <AlertCircle className="w-5 h-5 text-yellow-500 mt-0.5 flex-shrink-0" />
                        <p className="text-sm text-yellow-500/80">
                            <strong>Note:</strong> Comparison data is based on features available as of {comparison.lastUpdated}.
                            Both tools evolve rapidly. We recommend trying both for your specific use case.
                        </p>
                    </div>

                </div>
            </div>
        </>
    );
}

export default ComparisonPage;
