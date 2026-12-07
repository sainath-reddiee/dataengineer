// scripts/verifyPseoContent.js
// Quality checks for the glossary and comparison data in src/data/pseo.
// Run: node scripts/verifyPseoContent.js [--strict]
// Without --strict it prints a report and exits 0. With --strict any failure exits 1.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'pseo');
const strict = process.argv.includes('--strict');

// First-person experience claims we cannot verify for a single-author blog.
const FIRST_PERSON = /(?<![A-Za-z])I(?:'ve|'d|'m|'ll)?(?= [a-z])|\b(?:we|We|my|My|our|Our|us)\b|\bin my experience\b/;
const MIN_WORDS = 1200;
const MIN_FAQS = 6;

const words = (v) => {
    if (typeof v === 'string') return (v.match(/\w+/g) || []).length;
    if (Array.isArray(v)) return v.reduce((s, x) => s + words(x), 0);
    if (v && typeof v === 'object') return Object.values(v).reduce((s, x) => s + words(x), 0);
    return 0;
};

const texts = (v, out = []) => {
    if (typeof v === 'string') out.push(v);
    else if (Array.isArray(v)) v.forEach((x) => texts(x, out));
    else if (v && typeof v === 'object') Object.values(v).forEach((x) => texts(x, out));
    return out;
};

const problems = [];
let entries = 0;

for (const kind of ['glossary', 'comparisons']) {
    const dir = path.join(root, kind);
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
        let data;
        try {
            data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
        } catch (e) {
            problems.push(`${kind}/${file}: invalid JSON (${e.message})`);
            continue;
        }
        for (const e of data) {
            entries += 1;
            const id = `${kind}/${e.slug}`;
            if (words(e) < MIN_WORDS) problems.push(`${id}: only ${words(e)} words`);
            if (!Array.isArray(e.faqs) || e.faqs.length < MIN_FAQS) problems.push(`${id}: fewer than ${MIN_FAQS} FAQs`);
            const hit = texts(e).map((t) => t.match(FIRST_PERSON)).find(Boolean);
            if (hit) problems.push(`${id}: first-person claim near "${hit[0]}"`);
            if (kind === 'comparisons' && !/\|\s*-{3,}/.test(e.finalVerdict || '')) {
                problems.push(`${id}: finalVerdict has no decision table`);
            }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(e.lastUpdated || '')) problems.push(`${id}: bad lastUpdated`);
        }
    }
}

console.log(`${entries} pSEO entries checked, ${problems.length} problem(s)`);
const byType = {};
for (const p of problems) {
    const key = p.replace(/^[^:]+: /, '').replace(/[0-9]+/g, 'N').replace(/near ".*"/, 'near X');
    byType[key] = (byType[key] || 0) + 1;
}
console.log(byType);
if (strict) {
    problems.forEach((p) => console.log(' -', p));
    if (problems.length) process.exit(1);
}
