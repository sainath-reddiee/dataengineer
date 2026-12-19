// C5 — dbt Selection Syntax Builder. 100% client-side; URL prefill.
import { useMemo } from 'react';
import useToolExample from '@/hooks/useToolExample';
import { GitBranch } from 'lucide-react';
import ToolPageShell, { ToolWorkbench, ToolOutputPanel, CopyTextButton } from '@/components/tools/ToolPageShell';
import { TextField, SelectField, CheckField, Messages, usePrefilledState } from '@/components/tools/DbtAirflowCostToolBits';
import { buildDbtSelection, SELECTION_METHODS } from '@/lib/tools/dbtSelection';

const DEFAULTS = {
  command: 'build', method: 'model', value: 'fct_orders',
  upstream: true, upstreamDepth: '', downstream: true, downstreamDepth: '', atOperator: false,
  combine: 'none', method2: 'tag', value2: 'daily', upstream2: false, downstream2: false,
  exclude: '', statePath: '', defer: false, indirectSelection: '',
};
const PRESETS = [
  { id: 'model', label: 'Model + ancestors + descendants', values: DEFAULTS },
  { id: 'slim', label: 'Slim CI (state:modified+)', values: { ...DEFAULTS, method: 'state', value: 'modified', upstream: false, downstream: true, statePath: 'prod-artifacts', defer: true } },
  { id: 'tag', label: 'Tag ∩ path intersection', values: { ...DEFAULTS, method: 'tag', value: 'daily', upstream: false, downstream: false, combine: 'intersection', method2: 'path', value2: 'models/marts' } },
  { id: 'at', label: '@ operator subgraph', values: { ...DEFAULTS, value: 'stg_orders', upstream: false, downstream: false, atOperator: true } },
];
const FAQ = [
  { q: 'What is the difference between +model, model+ and @model?', a: '+model selects the model and all its ancestors (everything it depends on). model+ selects the model and all its descendants (everything that depends on it). @model selects the model, its descendants, and every ancestor of those descendants — the smallest subgraph that can actually build, which is why @ is the right operator when you want a runnable slice rather than a lineage slice.' },
  { q: 'Space or comma between selectors?', a: 'A space is union: tag:daily tag:finance selects anything with either tag. A comma with no space is intersection: tag:daily,path:models/marts selects only daily-tagged models under marts. The comma is the most-missed character in dbt selection — writing "tag:daily, path:models/marts" with a space after the comma changes the meaning entirely.' },
  { q: 'How does slim CI with state:modified work?', a: 'You save the production manifest.json as an artifact, then in CI run dbt build --select state:modified+ --state <artifact-dir> --defer. dbt compares the current project against that manifest, builds only changed nodes and their descendants, and defers unselected refs to the production relations so joins still resolve. Without --state the state: selector has nothing to compare against and errors.' },
  { q: 'Can I limit how far the graph operators reach?', a: 'Yes: 2+model takes ancestors up to two levels up, model+1 takes direct children only. Depth caps are useful in huge projects where +model pulls in hundreds of staging models you did not intend to rebuild — but remember a capped selection may not be buildable standalone, which is what --defer is for.' },
  { q: 'How do I exclude models from a selection?', a: 'Add --exclude with its own selector, for example --select tag:daily --exclude tag:flaky. Exclusion applies after selection and supports the same methods and graph operators. Prefer excluding by tag over naming models, so the exclusion survives renames.' },
  { q: 'Why did my selection match no nodes?', a: 'Usually a typo in a tag or path, a model that is disabled, or a state: comparison against a manifest from a different project. Run dbt list with the same --select to see the matched set without executing anything, and check the selection-criterion error guide linked below.' },
];

export default function DbtSelectionSyntaxBuilderPage() {
  const [form, setForm] = usePrefilledState(DEFAULTS);
  useToolExample('dbt-selection-syntax-builder', { form: (patch) => setForm((s) => ({ ...s, ...patch })) });
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const result = useMemo(() => buildDbtSelection(form), [form]);
  return (
    <ToolPageShell
      slug="dbt-selection-syntax-builder"
      name="dbt Selection Syntax Builder"
      seoTitle="dbt Selection Syntax Builder — --select, Graph Operators & Slim CI"
      seoDescription="Build dbt build --select commands with graph operators (+model, model+, @model), tag/path/state selectors, union vs intersection, exclude and slim-CI defer. Free, in-browser."
      keywords="dbt select syntax, dbt state:modified, dbt graph operators, dbt slim ci, dbt --select tag path, dbt defer"
      icon={GitBranch}
      intro="dbt selection syntax is compact to the point of cryptic: one comma changes union to intersection, and @ is not a typo. Pick the selector and operators here and get the exact command plus a plain-English reading of what it will run."
      presets={PRESETS.map((p) => ({ id: p.id, label: p.label, active: false, onSelect: () => setForm(p.values) }))}
      guide={[
        { h: 'The task moment: run exactly the right slice of the DAG', p: [
          'Every dbt user hits the same wall: the project has 400 models, you changed one staging model, and dbt build wants to rebuild the world. Selection syntax is the answer, but it is a small language with sharp edges — graph operators, method prefixes, union versus intersection punctuation, and state comparison against a saved manifest. Getting it wrong either runs far too much (slow CI, warehouse credits) or far too little (the changed model\'s children never rebuild, and stale marts ship).',
          'The builder makes the semantics visible. Choose a method — model name, tag:, path:, config.materialized:, state: — add upstream or downstream operators with optional depth caps, combine a second selector as union or intersection, and read back in plain English exactly which nodes the command selects before you paste it into CI.',
        ] },
        { h: 'Slim CI is selection syntax plus one artifact', p: [
          'The highest-value selection most teams never set up is state:modified+. Save the production manifest.json after each deploy, then CI builds only what changed plus its descendants, deferring unselected refs to production relations. A 40-minute full build becomes a 3-minute changed-slice build, and the selection is derived from the graph rather than maintained by hand. The preset above wires the full command, including --state and --defer, because state: without --state is the error everyone hits first.',
        ], list: [
          'Space = union, comma (no space) = intersection. Check punctuation before blaming dbt.',
          '@model when you need a buildable subgraph; +model+ when you need lineage context.',
          'Preview any selection with dbt list --select … before running it in CI.',
          'Exclude by tag, not by model name, so exclusions survive renames.',
        ] },
        { h: 'When selection syntax is the wrong tool', p: [
          'If the same selection is typed by three people every week, it belongs in a YAML selector (selectors.yml) with a name, not in shell history. And if you are selecting around a broken model permanently, fix or disable the model — an ever-growing --exclude list is technical debt with a CLI.',
        ] },
      ]}
      formula={{ title: 'Selection grammar', code: '[depth]+<method>:<value>+[depth]   graph operators around a selector\n@<selector>                        buildable subgraph\nA B                                union (space)\nA,B                                intersection (comma, no space)\n--exclude <selector>               subtract after selecting', note: 'state: selectors additionally require --state <dir with manifest.json>; --defer resolves unselected refs against it.' }}
      assumptions={[
        { label: 'Command', defaultValue: 'dbt build', changeWhen: 'You only want models (run), tests (test), or a preview (list).' },
        { label: 'Graph depth', defaultValue: 'Unlimited', changeWhen: 'Ancestors/descendants explode in a large project — cap with 2+model style depths.' },
        { label: 'State path', defaultValue: 'prod-artifacts', changeWhen: 'Your CI stores the production manifest somewhere else.' },
      ]}
      examples={[
        { tag: 'Blast radius', title: 'Rebuild a fact and everything around it', body: 'Model fct_orders with both operators on.', result: 'dbt build --select "+fct_orders+"', resultNote: 'Ancestors through sources, descendants through exposures.' },
        { tag: 'Slim CI', title: 'Only what changed since production', body: 'state:modified, downstream, --state and --defer.', result: 'dbt build --select "state:modified+" --state prod-artifacts --defer', resultNote: 'The standard slim-CI command.' },
        { tag: 'Intersection', title: 'Daily marts only', body: 'tag:daily intersected with path:models/marts.', result: 'dbt build --select "tag:daily,path:models/marts"', resultNote: 'Comma, no space — union would run far more.' },
      ]}
      faq={FAQ}
      relatedReading={[
        { kind: 'Article', title: 'dbt State Explained: state:modified, defer and CI Setup', href: '/articles/dbt-state-skip-unchanged-models' },
        { kind: 'How-to', title: 'How to Implement Slim CI with State Selection in dbt', href: '/how-to/how-to-implement-slim-ci-with-state-selection-in-dbt' },
        { kind: 'Cheat sheet', title: 'dbt Commands Cheat Sheet', href: '/cheatsheets/dbt-commands' },
        { kind: 'Errors', title: 'dbt Selection Criterion Does Not Match Any Enabled Nodes', href: '/errors/dbt-selection-criterion-does-not-match-any-enabled-nodes' },
      ]}
    >
      <ToolWorkbench
        inputTitle="Your selection"
        inputs={<>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="Command" value={form.command} onChange={set('command')} options={[['build', 'dbt build'], ['run', 'dbt run'], ['test', 'dbt test'], ['compile', 'dbt compile'], ['list', 'dbt list (preview)'], ['seed', 'dbt seed'], ['snapshot', 'dbt snapshot']]} />
            <SelectField label="Selector method" value={form.method} onChange={set('method')} options={SELECTION_METHODS} />
            <TextField label="Value" hint="Model name, tag, path, state value…" value={form.value} onChange={set('value')} mono />
            <SelectField label="Combine with second selector" value={form.combine} onChange={set('combine')} options={[['none', 'No second selector'], ['union', 'Union (space)'], ['intersection', 'Intersection (comma)']]} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <CheckField label="+ upstream (ancestors)" checked={form.upstream} onChange={set('upstream')} />
            <CheckField label="downstream + (descendants)" checked={form.downstream} onChange={set('downstream')} />
            <CheckField label="@ operator (buildable subgraph)" checked={form.atOperator} onChange={set('atOperator')} />
            <CheckField label="--defer to state manifest" checked={form.defer} onChange={set('defer')} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Upstream depth cap (optional)" value={form.upstreamDepth} onChange={set('upstreamDepth')} mono placeholder="2" />
            <TextField label="Downstream depth cap (optional)" value={form.downstreamDepth} onChange={set('downstreamDepth')} mono placeholder="1" />
          </div>
          {form.combine !== 'none' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField label="Second method" value={form.method2} onChange={set('method2')} options={SELECTION_METHODS} />
              <TextField label="Second value" value={form.value2} onChange={set('value2')} mono />
              <CheckField label="Second: + upstream" checked={form.upstream2} onChange={set('upstream2')} />
              <CheckField label="Second: downstream +" checked={form.downstream2} onChange={set('downstream2')} />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="--exclude selector (optional)" value={form.exclude} onChange={set('exclude')} mono placeholder="tag:flaky" />
            <TextField label="--state directory (for state:/defer)" value={form.statePath} onChange={set('statePath')} mono placeholder="prod-artifacts" />
            <SelectField label="--indirect-selection (tests)" value={form.indirectSelection} onChange={set('indirectSelection')} options={[['', 'Default (eager)'], ['eager', 'eager'], ['cautious', 'cautious'], ['buildable', 'buildable'], ['empty', 'empty']]} />
          </div>
          <Messages errors={result.errors} warnings={result.warnings} />
        </>}
        output={
          <ToolOutputPanel
            title="Command"
            headline={result.command || 'Fix the inputs'}
            subline={result.reading || undefined}
            actions={<CopyTextButton label="Copy command" getText={() => result.command} />}
          >
            <p className="text-sm leading-relaxed text-[#B8B0A0]">Preview before running: swap <span className="font-mono">build</span> for <span className="font-mono">list</span> to print the matched nodes without executing anything.</p>
          </ToolOutputPanel>
        }
      />
    </ToolPageShell>
  );
}
