// G5: Data dictionary generator — DDL in, Markdown/CSV/dbt schema.yml out.
// Parsing reuses the T1 shared parser at @/lib/ddlParse.
import { useMemo, useState } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { BookOpen } from 'lucide-react';
import ToolPageShell from '@/components/tools/ToolPageShell';
import { parseDDL } from '@/lib/ddlParse';
import { buildDictionary, DICTIONARY_EXAMPLE_DDL } from '@/lib/tools/dataDictionary';
import { ErrorBox, WarningList, OutputBlock, RelatedLinks, Stat, cardClass, inputClass, labelClass } from './dqSchemaShared';

const FAQ = [
  { q: 'Where do the descriptions come from?', a: 'From COMMENT clauses in your DDL, when present. Columns without a comment get an explicit TODO slot — never an invented description. A dictionary that guesses business meaning ("customer_id: the customer identifier") looks complete and teaches nothing; honest TODOs show exactly where a human still owes an explanation, and the counter at the top tracks the debt.' },
  { q: 'What does the dbt schema.yml include?', a: 'One model per table with a description slot that asks for the grain, a column entry per column, and tests derived from declared constraints: not_null where the DDL says NOT NULL, unique on single-column primary keys. Composite keys get not_null only, with a warning to add dbt_utils.unique_combination_of_columns — dbt has no built-in multi-column unique test to emit.' },
  { q: 'Which DDL dialects parse?', a: 'Snowflake, PostgreSQL, BigQuery and Databricks flavoured CREATE TABLE: quoted identifiers, schema-qualified names, parameterised and nested types, inline and table-level PRIMARY KEY / FOREIGN KEY / UNIQUE, defaults and comments. It is a structural parser, not a full SQL grammar — CHECK expressions and vendor table options surface as warnings rather than being silently dropped. CREATE TABLE AS SELECT has no column list and is rejected with that explanation.' },
  { q: 'Are inferred foreign keys marked?', a: 'Yes. Declared REFERENCES constraints are reported as FK; relationships guessed from naming (customer_id pointing at dim_customer) are labelled "FK (inferred)" in every output and counted in the warnings. Inference is a documentation aid, not a constraint — verify before publishing the dictionary to a catalog.' },
  { q: 'Markdown, CSV or YAML — which should I keep?', a: 'Markdown for humans (wiki, repo docs, onboarding), CSV for catalog/spreadsheet import, schema.yml for dbt projects where descriptions and tests live with the models. Generate all three from the same DDL so they cannot drift apart; regenerate on schema change instead of hand-editing copies.' },
  { q: 'Is my DDL uploaded?', a: 'No — parsing and generation run in this page. Schema names and column comments can be sensitive (they map your warehouse), which is exactly why this runs client-side. Nothing is stored or put in the URL.' },
];

export default function DataDictionaryGeneratorPage() {
  const [ddl, setDdl] = useState(DICTIONARY_EXAMPLE_DDL);
  useToolExample('data-dictionary-generator', { ddl: setDdl });
  const parsed = useMemo(() => parseDDL(ddl), [ddl]);
  const result = useMemo(
    () => (parsed.tables.length ? buildDictionary(parsed.tables) : { errors: parsed.errors, warnings: [] }),
    [parsed],
  );

  return (
    <ToolPageShell
      slug="data-dictionary-generator"
      name="Data Dictionary Generator — DDL to Markdown, CSV & dbt schema.yml"
      seoTitle="Generate a Data Dictionary From DDL — Markdown, CSV and dbt schema.yml"
      seoDescription="Paste CREATE TABLE DDL (Snowflake, PostgreSQL, BigQuery, Databricks) and get a data dictionary: Markdown with description slots, CSV for catalog import, and dbt schema.yml with not_null/unique tests from your constraints."
      keywords="generate data dictionary from ddl, data dictionary template, dbt schema.yml generator, column descriptions ddl comment"
      icon={BookOpen}
      intro="Your DDL already knows the types, keys and nullability — this turns it into a publishable dictionary in three formats at once: Markdown for humans, CSV for catalogs, dbt schema.yml for the repo. COMMENTs become descriptions; gaps stay honest TODOs."
      guide={[
        {
          h: 'A dictionary is a contract with the next engineer',
          p: [
            'Undocumented tables get reverse-engineered from queries, and every reverse-engineering invents slightly different semantics: is amount gross or net, does status include refunds, is one row an order or an order line? A data dictionary settles those questions once, next to the schema. The mechanical half — column, type, nullable, keys, references, default — should never be typed by hand, because hand-typed dictionaries drift from the DDL within a quarter. Generate that half; spend human effort only on the descriptions, starting with the grain sentence for each table.',
            'That is why undocumented columns are TODOs with a counter, not plausible filler. "TODO" is actionable; "the customer identifier" is wallpaper. If your DDL carries COMMENT clauses, they flow straight into all three outputs — one more reason to comment columns at creation time, where the knowledge is freshest.',
          ],
        },
        {
          h: 'Three outputs, one source',
          p: [
            'Markdown suits wikis and repo docs. CSV suits catalog imports and the spreadsheet a governance team will inevitably request. The dbt schema.yml is the one that pays rent: descriptions render in dbt docs, and the not_null/unique tests derived from your constraints run in CI, so the dictionary is enforced rather than aspirational. Composite primary keys are the honest exception — dbt needs dbt_utils for combination uniqueness, and the generator says so instead of emitting a test that does not exist.',
            'Regenerate on every schema change and diff the output in review. A dictionary diff in a pull request is often where a reviewer first notices a renamed column or a quietly dropped NOT NULL.',
          ],
        },
        {
          h: 'What this does not do',
          p: ['It documents structure, not lineage, freshness or ownership — those belong in your catalog and data contracts. It also cannot tell you whether a column is still used; pair the dictionary with query-history analysis before deprecating anything. Structure first, then usage, then deletion.'],
        },
      ]}
      faq={FAQ}
    >
      <div className="space-y-6">
        <section className={`${cardClass} space-y-4`} aria-label="DDL input">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setDdl(DICTIONARY_EXAMPLE_DDL)} className="rounded-lg border border-paper-600 bg-paper px-3 py-2 text-sm font-medium text-ink hover:border-rust-400">Load example</button>
            <span className="text-xs text-ink-muted">In-browser only · Snowflake / PostgreSQL / BigQuery / Databricks DDL</span>
          </div>
          <label className={labelClass}>
            CREATE TABLE DDL (one or more tables)
            <textarea rows={12} value={ddl} onChange={(e) => setDdl(e.target.value)} className={`${inputClass} font-mono`} spellCheck={false} />
          </label>
        </section>

        <ErrorBox errors={result.errors} />
        <WarningList warnings={[...(parsed.warnings || []), ...(result.warnings || [])]} title="Documentation gaps & parser notes" />

        {!result.errors?.length && (
          <>
            <div className="grid grid-cols-3 gap-3">
              <Stat label="Tables" value={result.tableCount} />
              <Stat label="Columns" value={result.columnCount} />
              <Stat label="Undocumented columns" value={result.undocumented} sub="TODO description slots" />
            </div>
            <OutputBlock title="Markdown dictionary" text={result.markdown} filename="data-dictionary.md" />
            <OutputBlock title="dbt schema.yml" text={result.dbtYaml} filename="schema.yml" />
            <OutputBlock title="CSV (catalog / spreadsheet import)" text={result.csv} filename="data-dictionary.csv" />
          </>
        )}

        <RelatedLinks links={[
          { to: '/articles/data-contracts-schema-brekage-guide', label: 'Data contracts & schema breakage guide', why: 'enforcing what the dictionary documents' },
          { to: '/glossary/data-catalog', label: 'Data catalog (glossary)', why: 'where dictionaries live at scale' },
          { to: '/glossary/data-contracts', label: 'Data contracts (glossary)', why: 'from documentation to enforceable agreement' },
          { to: '/tools/erd-generator', label: 'ERD Generator from DDL', why: 'the diagram view of the same DDL' },
          { to: '/tools/dbt-schema-generator', label: 'dbt Schema Generator', why: 'scaffold models around these tables' },
        ]} />
      </div>
    </ToolPageShell>
  );
}
