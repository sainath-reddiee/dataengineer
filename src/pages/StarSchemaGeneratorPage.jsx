// src/pages/StarSchemaGeneratorPage.jsx (Batch T3/T4 · g1-sql-snowflake, staging)
import { useMemo, useState } from 'react';
import { Star } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { Field, SelectField, Presets, ErrorBox, CopyButton, CodeBlock, RelatedLinks, PrivacyNote, panelCls, inputCls } from '@/components/tools/ToolWidgets';
import { generateStarSchema } from '@/lib/tools/starSchema';
import useToolExample from '@/hooks/useToolExample';

const FAQ = [
  {
    "q": "What is grain in a star schema?",
    "a": "The exact meaning of one fact row: \"one row per order line\". Every measure and dimension key must be true at that grain, and it should be written in the model description."
  },
  {
    "q": "Why surrogate keys instead of natural keys?",
    "a": "Surrogate keys are stable when source systems change IDs, support Type 2 history (same customer, multiple rows), and join faster than long natural keys. Keep the natural key on the dimension for traceability."
  },
  {
    "q": "Fact table vs dimension table?",
    "a": "Facts hold measurable events at a declared grain with foreign keys; dimensions hold the descriptive context you filter and group by. If you sum it, it is probably a measure; if you filter by it, a dimension attribute."
  },
  {
    "q": "How do I handle late-arriving dimensions?",
    "a": "Point the fact at the unknown-member key (-1) and backfill when the dimension lands, or infer a placeholder dimension row. Never drop the fact row."
  },
  {
    "q": "Can I store averages in a fact?",
    "a": "Store the components (sum and count) and divide at query time. A stored average cannot roll up correctly across groups of different sizes."
  },
  {
    "q": "Star schema in dbt \u2014 what tests matter?",
    "a": "Unique/not-null on dimension surrogate keys, relationships from fact keys to dimensions, and a unique-combination test proving the fact grain. The generated YAML includes these."
  }
];
const PRESETS = [
  {
    "label": "E-commerce orders",
    "v": {
      "dialect": "snowflake",
      "factName": "fct_order_lines",
      "grain": "order line",
      "measures": "revenue, numeric, sum\nquantity, integer, sum\ndiscount_amount, numeric, sum",
      "dimensions": "customer: customer_name, segment, country\nproduct: product_name, category, brand\nchannel: channel_name, channel_group"
    }
  },
  {
    "label": "SaaS subscriptions",
    "v": {
      "dialect": "postgres",
      "factName": "fct_subscription_days",
      "grain": "subscription per day",
      "measures": "mrr, numeric, none\nactive_seats, integer, sum",
      "dimensions": "account: account_name, plan, industry\nregion: region_name, country"
    }
  },
  {
    "label": "Retail sales (BigQuery)",
    "v": {
      "dialect": "bigquery",
      "factName": "fct_sales",
      "grain": "receipt line",
      "measures": "sales_amount, numeric, sum\nunits, integer, sum\nunit_price, numeric, avg",
      "dimensions": "store: store_name, city, format\nproduct: product_name, department"
    }
  }
];

export default function StarSchemaGeneratorPage() {
  const [v, setV] = useState(PRESETS[0].v);
  useToolExample('star-schema-generator', { v: (patch) => setV((prev) => ({ ...prev, ...patch })) });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const setCheck = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.checked }));
  const r = useMemo(() => generateStarSchema(v), [v]);
  return (
    <ToolPageShell
      slug="star-schema-generator"
      name="Star Schema Generator"
      seoTitle="Star Schema Generator \u2014 Fact & Dimension DDL + dbt YAML"
      seoDescription="Declare the grain, measures and dimensions and generate fact/dimension DDL with surrogate keys, unknown-member rows, dbt schema YAML and an example query."
      keywords="star schema generator, dimensional model example, fact dimension ddl, kimball star schema"
      icon={Star}
      intro="Grain first, columns second. Declare &quot;one row per \u2026&quot;, list measures and dimensions, and get fact/dimension DDL with surrogate keys, unknown-member rows, dbt tests YAML and a sanity-check query."
      guide={[
  {
    "h": "Grain is the contract",
    "p": [
      "The grain \u2014 one row per order line, per subscription-day, per receipt line \u2014 decides what every measure means and which dimensions are allowed. Revenue at order-line grain sums cleanly to order, customer and month; an order-level shipping fee stored on every line does not, and double-counts the moment someone sums it. Declaring grain before columns, as this form forces, prevents the most expensive class of dimensional modelling bug: measures that are true at different grains sharing one fact table.",
      "Additivity follows from grain. Sums roll up everywhere; averages must be stored as numerator and denominator; balances and MRR snapshots roll up across some dimensions but never across time. The generator flags avg and non-additive measures because those are the ones that produce plausible-looking wrong numbers."
    ]
  },
  {
    "h": "Surrogate keys, unknown members, conformed dimensions",
    "p": [
      "Dimensions carry a surrogate key (stable, meaningless, join-friendly) plus the natural business key, with effective_from/to and is_current for Type 2 history. Facts reference surrogate keys only, so a customer changing segment does not rewrite history. The unknown-member row (key -1) guarantees fact foreign keys never dangle when a dimension arrives late \u2014 late-arriving dimensions are a when, not an if.",
      "A dimension shared by two facts must be conformed: same table, same keys, same attribute definitions. dim_date and dim_customer reused across facts are what make cross-process questions (\"orders vs support tickets by segment\") answerable. Copy-pasted near-identical dimensions are how that ability quietly dies."
    ],
    "list": [
      "Degenerate dimensions (order number) can live on the fact.",
      "Junk dimensions collect low-cardinality flags instead of ten tiny dims.",
      "Test grain with a unique-combination test on fact keys in dbt."
    ]
  }
]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <Presets items={PRESETS} onPick={(p) => setV(p.v)} />
        <div className="grid gap-6 md:grid-cols-2">
          <div className={panelCls}>
            <h2 className="font-serif text-xl font-semibold text-ink">Model</h2>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Dialect" value={v.dialect} onChange={set('dialect')}><option value="snowflake">Snowflake</option><option value="postgres">Postgres</option><option value="bigquery">BigQuery</option></SelectField>
              <Field label="Fact table" value={v.factName} onChange={set('factName')} />
            </div>
            <Field label="Grain — one row per…" value={v.grain} onChange={set('grain')} hint="Required. Everything else must be true at this grain." />
            <label className="block"><span className="text-sm font-medium text-ink">Measures: name, type, aggregation</span>
              <textarea className={inputCls + ' font-mono'} rows={4} value={v.measures} onChange={set('measures')} spellCheck={false} /></label>
            <label className="block"><span className="text-sm font-medium text-ink">Dimensions: name: attr1, attr2</span>
              <textarea className={inputCls + ' font-mono'} rows={4} value={v.dimensions} onChange={set('dimensions')} spellCheck={false} /></label>
            <PrivacyNote />
          </div>
          <div className={panelCls} aria-live="polite">
            <h2 className="font-serif text-xl font-semibold text-ink">DDL &amp; dbt YAML</h2>
            <ErrorBox errors={r.errors} />
            {!r.errors?.length && (<>
              {r.warnings?.length > 0 && (<div className="rounded-xl border border-paper-600 bg-paper p-4 text-sm text-ink-muted"><p className="font-semibold text-ink">Worth knowing</p><ul className="mt-1 list-disc space-y-1 pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>)}
              <CodeBlock code={r.ddl} filename="star_schema.sql" />
              <h3 className="font-serif text-lg font-semibold text-ink">dbt schema.yml</h3>
              <CodeBlock code={r.dbtYaml} filename="schema.yml" />
              <h3 className="font-serif text-lg font-semibold text-ink">Sanity-check query</h3>
              <CodeBlock code={r.exampleQuery} />
            </>)}
          </div>
        </div>
        <RelatedLinks links={[
  {
    "href": "/tools/erd-generator",
    "label": "ERD Generator",
    "why": "visualise the resulting model"
  },
  {
    "href": "/tools/dbt-schema-generator",
    "label": "dbt Schema Generator",
    "why": "full schema.yml for the models"
  },
  {
    "href": "/tools/dbt-snapshot-scd2-generator",
    "label": "dbt Snapshot (SCD2) Generator",
    "why": "Type 2 dimension history"
  },
  {
    "href": "/tools/data-dictionary-generator",
    "label": "Data Dictionary Generator",
    "why": "document every column"
  }
]} />
      </div>
    </ToolPageShell>
  );
}
