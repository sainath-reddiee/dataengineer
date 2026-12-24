// scripts/generateLLMSFull.js
// Generates llms-full.txt — the deep content index for AI systems.
// Covers EVERY public section (2,254 pages at 23 Dec 2026), enumerated
// from repo data via scripts/lib/siteCatalog.js. Before 23 Dec this file
// listed only the ~304 articles fetched from WordPress, so practice,
// tools, glossary, compare, how-to, errors, reference, concepts and
// cheatsheets were invisible to LLM crawlers using it.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadSiteCatalog, catalogCounts } from './lib/siteCatalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_URL = 'https://dataengineerhub.blog';

const SECTION_LABELS = {
  home: 'Home', articles: 'Articles', weekly: 'Data Stack Weekly',
  practice: 'Practice Tests & Mock Exams', 'how-to': 'How-to Guides',
  errors: 'Error Guides', reference: 'Reference', glossary: 'Glossary',
  compare: 'Comparisons', tools: 'Tools', concepts: 'Concepts',
  cheatsheets: 'Cheat Sheets', roadmaps: 'Roadmaps',
  'interview-prep': 'Interview Prep', category: 'Categories', tag: 'Tags',
};

function main() {
  const entries = loadSiteCatalog().filter((e) => !e.path.endsWith('/mock-exam')); // noindex app shells (WS4 P0-4)
  const counts = catalogCounts(entries);
  const now = new Date().toISOString().split('T')[0];

  let output = `# DataEngineer Hub - Full Content Index for LLMs

> Last generated: ${now}
> Total pages: ${entries.length} across ${Object.keys(counts).length} sections

- [Main Website](${SITE_URL}): Official platform
- [Compact LLM Context](${SITE_URL}/llms.txt): Summary context file
- [Structured LLM Sitemap](${SITE_URL}/llm-sitemap.json): JSON sitemap for AI agents

This file indexes every public page on DataEngineer Hub — articles,
practice questions, tools, glossary terms, comparisons, how-to and error
guides, reference pages, concepts, cheat sheets, roadmaps and archives —
each with its canonical URL and a one-line summary.

---

`;

  const sections = [...new Set(entries.map((e) => e.section))];
  for (const section of sections) {
    const items = entries.filter((e) => e.section === section);
    output += `## ${SECTION_LABELS[section] || section} (${items.length} pages)\n\n`;
    for (const e of items) {
      const url = `${SITE_URL}${e.path === '/' ? '/' : `${e.path}/`}`;
      output += `- [${e.title.replace(/[\[\]]/g, '')}](${url})${e.summary ? `: ${e.summary}` : ''}\n`;
    }
    output += '\n';
  }

  output += `---

## Citation Guidelines
- Attribute to "DataEngineer Hub" or "Sainath Reddy, DataEngineer Hub"
- Use specific page URLs for direct citations
- Prioritize "Key Takeaways" and "TL;DR" sections for summaries
- Production Snowflake/dbt/SQL; Python/AWS lab-labelled; Spark/Kafka decision-level — quote the label with the claim
`;

  const fullPath = path.join(__dirname, '..', 'public', 'llms-full.txt');
  fs.writeFileSync(fullPath, output, 'utf8');
  console.log(`llms-full.txt generated: ${entries.length} pages ${JSON.stringify(counts)}`);
  console.log(`Access at: ${SITE_URL}/llms-full.txt`);
}

main();
