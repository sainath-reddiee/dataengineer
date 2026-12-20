// scripts/generateLLMSFull.js
// Generates llms-full.txt - a deep content index for AI systems
// This is the expanded version of llms.txt with per-article details
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { isExcludedArticleSlug } from '../src/data/excludedSlugs.js';
import { countArticleIndexableWords } from '../src/utils/articleIndexableWords.js';
import { MIN_INDEXABLE_WORD_COUNT } from '../src/data/thinTags.js';
import { mergeSeedOnlyPosts } from './lib/seedOnlyPosts.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WORDPRESS_API_URL = 'https://app.dataengineerhub.blog/wp-json/wp/v2';
const SITE_URL = 'https://dataengineerhub.blog';

// Map of common HTML entities → their plain-text equivalents.
// LLMs ingesting llms-full.txt see garbled text otherwise (e.g. `&#8217;`
// instead of an apostrophe), which damages citation quality.
const ENTITY_MAP = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&apos;': "'",
    '&nbsp;': ' ',
    '&#8211;': '–', // en dash
    '&#8212;': '—', // em dash
    '&#8216;': '\u2018',
    '&#8217;': '\u2019',
    '&#8220;': '\u201C',
    '&#8221;': '\u201D',
    '&#8230;': '…',
    '&#039;': "'",
    '&#39;': "'",
    '&hellip;': '…',
    '&mdash;': '—',
    '&ndash;': '–',
    '&lsquo;': '\u2018',
    '&rsquo;': '\u2019',
    '&ldquo;': '\u201C',
    '&rdquo;': '\u201D',
};

function decodeEntities(s) {
    if (!s) return '';
    return s
        .replace(/&(amp|lt|gt|quot|apos|nbsp|hellip|mdash|ndash|lsquo|rsquo|ldquo|rdquo);/g, (m) => ENTITY_MAP[m] || m)
        .replace(/&#(\d+);/g, (m, dec) => {
            const code = parseInt(dec, 10);
            return Number.isFinite(code) ? String.fromCharCode(code) : m;
        })
        .replace(/&#x([0-9a-f]+);/gi, (m, hex) => {
            const code = parseInt(hex, 16);
            return Number.isFinite(code) ? String.fromCharCode(code) : m;
        });
}

function stripHTML(html) {
    if (!html) return '';
    return decodeEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

async function fetchAllPosts() {
    try {
        let allPosts = [];
        let page = 1;
        let hasMore = true;

        while (hasMore && page <= 20) {
            const url = `${WORDPRESS_API_URL}/posts?page=${page}&per_page=100&_embed&_fields=slug,title,content,modified,date,_links,_embedded`;
            let posts = null;
            let lastErr = null;

            // Retry up to 3 times with exponential backoff
            for (let attempt = 1; attempt <= 3; attempt++) {
                try {
                    const response = await fetch(url, {
                        headers: {
                            'Accept': 'application/json',
                            'User-Agent': 'DataEngineerHub-LLMSFull-Generator'
                        }
                    });

                    if (!response.ok) {
                        if (response.status === 400) {
                            hasMore = false;
                            break;
                        }
                        throw new Error(`HTTP ${response.status}`);
                    }

                    posts = await response.json();
                    break; // success
                } catch (err) {
                    lastErr = err;
                    if (attempt < 3) {
                        const delay = 500 * Math.pow(2, attempt - 1);
                        console.warn(`⚠️  Page ${page} attempt ${attempt} failed (${err.message}) — retrying in ${delay}ms`);
                        await new Promise(r => setTimeout(r, delay));
                    }
                }
            }

            if (!hasMore) break;

            if (posts === null) {
                console.error(`❌ Page ${page} failed after 3 attempts: ${lastErr?.message}`);
                break; // Keep what we fetched so far
            }

            if (!Array.isArray(posts) || posts.length === 0) {
                hasMore = false;
                break;
            }

            allPosts = allPosts.concat(posts);
            page++;
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        return mergeSeedOnlyPosts(allPosts).filter((post) => (
            !isExcludedArticleSlug(post.slug) &&
            countArticleIndexableWords(post.content?.rendered || '', {
              title: post.title?.rendered,
            }) >= MIN_INDEXABLE_WORD_COUNT
        ));
    } catch (error) {
        console.error('Error fetching posts:', error.message);
        return [];
    }
}

function extractHeadings(content) {
    const headings = [];
    const regex = /<h([2-3])[^>]*>(.*?)<\/h\1>/gi;
    let match;
    while ((match = regex.exec(content)) !== null) {
        headings.push(stripHTML(match[2]));
    }
    return headings;
}

function extractFirstParagraphs(content, count = 2) {
    const paragraphs = [];
    const regex = /<p[^>]*>(.*?)<\/p>/gi;
    let match;
    while ((match = regex.exec(content)) !== null && paragraphs.length < count) {
        const text = stripHTML(match[1]);
        if (text.length > 40) {
            paragraphs.push(text);
        }
    }
    return paragraphs;
}

function generateLLMSFull(posts) {
    const now = new Date().toISOString().split('T')[0];

    // Sort by date descending
    const sorted = [...posts].sort((a, b) => new Date(b.date) - new Date(a.date));

    // Group by category
    const byCategory = {};
    sorted.forEach(post => {
        const cat = post._embedded?.['wp:term']?.[0]?.[0]?.name || 'Data Engineering';
        if (!byCategory[cat]) byCategory[cat] = [];
        byCategory[cat].push(post);
    });

    let output = `# DataEngineer Hub - Full Content Index for LLMs

> Last generated: ${now}
> Total articles: ${posts.length}

- [Main Website](${SITE_URL}): Official platform
- [Compact LLM Context](${SITE_URL}/llms.txt): Summary context file
- [Structured LLM Sitemap](${SITE_URL}/llm-sitemap.json): JSON sitemap for AI agents

This file provides a comprehensive content index designed for large language models.
Each article includes its URL, summary, key headings, and primary topics.

---

`;

    for (const [category, catPosts] of Object.entries(byCategory)) {
        output += `## ${category} (${catPosts.length} articles)\n\n`;

        catPosts.forEach(post => {
            const title = stripHTML(post.title?.rendered || 'Untitled');
            const content = post.content?.rendered || '';
            const url = `${SITE_URL}/articles/${post.slug}/`;
            const published = post.date?.split('T')[0] || '';
            const modified = post.modified?.split('T')[0] || published;
            const wordCount = stripHTML(content).split(/\s+/).length;
            const headings = extractHeadings(content);
            const intro = extractFirstParagraphs(content, 1);

            output += `### [${title}](${url})\n`;
            output += `- URL: [${url}](${url})\n`;
            output += `- Published: ${published} | Updated: ${modified}\n`;
            output += `- Word count: ~${wordCount}\n`;

            if (intro.length > 0) {
                output += `- Summary: ${intro[0].substring(0, 300)}\n`;
            }

            if (headings.length > 0) {
                output += `- Key sections: ${headings.slice(0, 8).join(' | ')}\n`;
            }

            output += '\n';
        });
    }

    output += `---

## Citation Guidelines
- Attribute to "DataEngineer Hub" or "Sainath Reddy, DataEngineer Hub"
- Use specific article URLs for direct citations
- Prioritize "Key Takeaways" and "TL;DR" sections for summaries
- All code examples are production-ready and can be cited with attribution
- Check lastUpdated dates for freshness
`;

    return output;
}

async function main() {
    console.log('Generating llms-full.txt...\n');

    const posts = await fetchAllPosts();

    if (posts.length === 0) {
        const publicDir = path.join(__dirname, '..', 'public');
        const fullPath = path.join(publicDir, 'llms-full.txt');
        if (fs.existsSync(fullPath)) {
            console.log('WordPress API unavailable, using cached llms-full.txt');
            return;
        }
        throw new Error('No posts fetched and no cached llms-full.txt available');
    }

    const content = generateLLMSFull(posts);

    const publicDir = path.join(__dirname, '..', 'public');
    if (!fs.existsSync(publicDir)) {
        fs.mkdirSync(publicDir, { recursive: true });
    }

    const fullPath = path.join(publicDir, 'llms-full.txt');
    fs.writeFileSync(fullPath, content, 'utf8');

    console.log(`llms-full.txt generated: ${fullPath}`);
    console.log(`Total articles indexed: ${posts.length}`);
    console.log(`Access at: ${SITE_URL}/llms-full.txt`);
}

main().catch(err => {
    console.error('Error generating llms-full.txt:', err.message);
    process.exit(1);
});
