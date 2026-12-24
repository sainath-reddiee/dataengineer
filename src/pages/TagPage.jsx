// src/pages/TagPage.jsx - COMPLETE NEW FILE
import { useParams, Link, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import RecentPosts from '@/components/RecentPosts';
import SponsorPlacement from '@/components/SponsorPlacement';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import { generateBreadcrumbs } from '@/lib/seoConfig';
import { THIN_TAG_SLUGS, isIndexableTag } from '@/data/thinTags';
import { usePostsByTag } from '@/hooks/useWordPress';
import { isAdSenseNoindexPath } from '@/data/adsenseQualityGate';
import { canonicalTagSlug, isMergedAwayTagSlug } from '@/data/tagMerges';

const TagPage = () => {
  const { tagSlug } = useParams();
  const { totalPosts, loading } = usePostsByTag(tagSlug, { per_page: 1 });

  // Convert slug to readable name (e.g., "data-engineering" -> "Data Engineering")
  const tagName = tagSlug
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  // Tag merges (24 Dec 2026): in-app navigation to a merged-away tag lands
  // on the canonical archive (direct hits 301 in _redirects).
  if (tagSlug && isMergedAwayTagSlug(tagSlug)) {
    return <Navigate to={`/tag/${canonicalTagSlug(tagSlug)}`} replace />;
  }

  if (tagSlug && THIN_TAG_SLUGS.has(tagSlug.toLowerCase())) {
    return <Navigate to="/articles" replace />;
  }

  if (!loading && !isIndexableTag({ slug: tagSlug, count: totalPosts })) {
    return <Navigate to="/articles" replace />;
  }

  return (
    <>
      <MetaTags
        title={`${tagName} Articles`}
        description={`Browse all articles tagged with ${tagName}. Expert data engineering tutorials and guides on ${tagName}.`}
        keywords={`${tagName}, data engineering, tutorials, ${tagSlug}`}
        type="website"
        noindex={isAdSenseNoindexPath(`/tag/${tagSlug}`)}
      />

      <div className="pt-4 pb-12">
        <div className="container deh-frame mx-auto px-6">
          <Breadcrumbs breadcrumbs={generateBreadcrumbs(`/tag/${tagSlug}`, `#${tagName}`)} />

          {/* Back Button */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-6"
          >
            <Button
              asChild
              variant="outline"
              className="border-2 border-blue-400/50 text-blue-300 hover:bg-blue-500/20 backdrop-blur-sm"
            >
              <Link to="/articles">
                <ArrowLeft className="mr-2 h-4 w-4" />
                All Articles
              </Link>
            </Button>
          </motion.div>

          {/* Header Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="text-center mb-12"
          >
            {/* Tag Icon */}
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full 
                          bg-gradient-to-br from-blue-600/20 to-purple-600/20 
                          backdrop-blur-sm border border-blue-400/30 mb-6">
              <Tag className="h-10 w-10 text-blue-400" />
            </div>

            {/* Title */}
            <h1 className="text-4xl md:text-5xl font-black mb-4">
              <span className="gradient-text">#{tagName}</span>
            </h1>

            {/* Description */}
            <p className="text-lg text-gray-300 max-w-2xl mx-auto leading-relaxed">
              Explore articles and tutorials tagged with <strong>{tagName}</strong>
            </p>

            {/* Tag Badge */}
            <div className="flex items-center justify-center mt-6">
              <div className="flex items-center space-x-2 text-sm text-gray-400 
                            bg-gray-800/30 px-4 py-2 rounded-full border border-blue-400/20">
                <Tag className="h-4 w-4 text-blue-400" />
                <span>Tag: {tagName}</span>
              </div>
            </div>
          </motion.div>

          <SponsorPlacement tags={[tagSlug]} slug={`tag-${tagSlug}`} />

          {/* Posts Grid */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <RecentPosts
              tag={tagSlug}
              initialLimit={12}
              showLoadMore={true}
              showViewToggle={true}
              title={`Articles tagged "${tagName}"`}
              showCategoryError={true}
            />
          </motion.div>

          {/* Explore More Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="mt-16 p-6 bg-gradient-to-r from-blue-900/20 to-purple-900/20 
                     backdrop-blur-sm border border-blue-400/20 rounded-2xl text-center"
          >
            <h3 className="text-xl font-bold mb-4 gradient-text">
              Explore More Content
            </h3>
            <p className="text-gray-300 mb-6">
              Can't find what you're looking for? Browse all articles or explore by category.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                asChild
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
              >
                <Link to="/articles">
                  Browse All Articles
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="border-blue-400/50 text-blue-300 hover:bg-blue-500/20"
              >
                <Link to="/">
                  Explore Categories
                </Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </div>
    </>
  );
};

export default TagPage;