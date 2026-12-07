#!/usr/bin/env node
// Unit checks for the admin Money Queue scoring (src/utils/moneyQueue.js).
//   node scripts/verifyMoneyQueue.js
import assert from 'node:assert/strict';
import { buildMoneyQueue, expectedCtr, slugFromUrl, OPPORTUNITY } from '../src/utils/moneyQueue.js';

const A = 'https://dataengineerhub.blog/articles/alpha/';
const B = 'https://dataengineerhub.blog/articles/beta/';
const row = (page, query, position, impressions, clicks) => ({
    page, query, position, impressions, clicks, ctr: clicks / impressions,
});

assert.equal(slugFromUrl(A), 'alpha');
assert.equal(slugFromUrl('https://dataengineerhub.blog/tools/x/'), null);
assert.ok(expectedCtr(1) > expectedCtr(5) && expectedCtr(5) > expectedCtr(15));

// Striking distance: position 12, 1000 impressions, 5 clicks.
let q = buildMoneyQueue([row(A, 'snowflake dynamic tables', 12, 1000, 5)]);
assert.equal(q.opportunities.length, 1);
assert.equal(q.opportunities[0].type, OPPORTUNITY.STRIKING);
assert.equal(q.opportunities[0].uplift, Math.round(1000 * expectedCtr(3) - 5));

// CTR gap: position 3 should earn ~11%, only earning 2%.
q = buildMoneyQueue([row(A, 'dbt incremental models', 3, 2000, 40)]);
assert.equal(q.opportunities[0].type, OPPORTUNITY.CTR_GAP);

// Healthy page: no opportunity.
q = buildMoneyQueue([row(A, 'airflow vs prefect', 2, 1000, 160)]);
assert.equal(q.opportunities.length, 0);

// Cannibalization: only the weaker page is flagged.
q = buildMoneyQueue([row(A, 'zero copy cloning', 9, 500, 8), row(B, 'zero copy cloning', 14, 400, 2)]);
const cannibal = q.opportunities.filter((o) => o.type === OPPORTUNITY.CANNIBAL);
assert.equal(cannibal.length, 1);
assert.equal(cannibal[0].page, B);

// Filters: low impressions and non-article pages are ignored.
q = buildMoneyQueue([row(A, 'rare', 12, 5, 0), row('https://dataengineerhub.blog/tools/x/', 'tool', 12, 900, 1)]);
assert.equal(q.opportunities.length, 0);

// Revenue maths and page ranking.
q = buildMoneyQueue(
    [row(A, 'q1', 12, 1000, 5), row(A, 'q2', 15, 800, 2), row(B, 'q3', 11, 100, 1)],
    { rpm: 4 }
);
assert.equal(q.pages[0].page, A);
assert.ok(q.pages[0].uplift > q.pages[1].uplift);
assert.ok(Math.abs(q.totals.extraRevenue - (q.totals.extraClicks / 1000) * 4) < 1e-9);

// Bad input does not throw.
assert.deepEqual(buildMoneyQueue(null).pages, []);

console.log('✅ moneyQueue scoring checks passed');
