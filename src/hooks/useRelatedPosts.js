// src/hooks/useRelatedPosts.js — runtime static JSON via wordpressApi
// (Hostinger exit Phase 1). No wp-json content requests.
import { useState, useEffect } from 'react';
import wordpressApi from '../services/wordpressApi.js';

export function useRelatedPosts({ category, tags = [], excludeId, limit = 6 }) {
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let isMounted = true;
        async function fetchRelatedPosts() {
            if (!category && tags.length === 0) {
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                setError(null);
                const tagSlugs = tags.map(tag =>
                    typeof tag === 'string' ? tag : tag.slug || tag.name
                ).filter(Boolean);
                const related = await wordpressApi.getRelatedByCriteria({
                    categorySlug: category || null,
                    tagSlugs,
                    excludeId,
                    limit,
                });
                const transformedPosts = related.map(post => ({
                    id: post.id,
                    title: post.title || 'Untitled',
                    excerpt: (post.excerpt || '').substring(0, 150),
                    slug: post.slug,
                    date: post.date,
                    category: post.category || 'Uncategorized',
                    categorySlug: (post.category || 'uncategorized').toLowerCase().replace(/\s+/g, '-'),
                    tags: post.tags || [],
                    image: post.image || '',
                    readTime: post.readTime || '1 min read',
                }));
                if (isMounted) {
                    setPosts(transformedPosts);
                    setLoading(false);
                }
            } catch (err) {
                console.error('Error fetching related posts:', err);
                if (isMounted) {
                    setError(err.message);
                    setLoading(false);
                }
            }
        }
        fetchRelatedPosts();
        return () => { isMounted = false; };
    }, [category, tags, excludeId, limit]);

    return { posts, loading, error };
}
