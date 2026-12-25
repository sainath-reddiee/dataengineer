// src/components/TerminalIde.jsx - Terminal IDE hero (mixed-final
// Layer B, Phase 2, 24 Dec 2026; real file tabs 25 Dec 2026).
// Cream IDE on the ink cover, below the CTAs, above the byline.
// Imported by Hero.jsx only, so the component + terminal.css ride
// the lazy HomePage chunk.
//
// Final-state-first: the default render IS the rested run, so
// prerender, no-JS, reduced motion and save-data all show the
// finished IDE with zero layout shift (slot height is reserved in
// terminal.css; the SSG shell in index.html mirrors this markup
// with non-focusable span tabs). On a real load the terminal
// sequence replays once per session (sessionStorage
// deh-term-played), after the hero cinema, pausing offscreen or
// hidden; too-late mounts stay rested. Any tap or focus inside
// snaps the terminal to the rested state.
//
// Tabs are real controls (APG tab pattern, automatic activation,
// roving tabindex): role=tablist/tab/tabpanel, arrows/Home/End.
// Only the decorative chrome is aria-hidden (titlebar, terminal
// pane, status bar) — no focusable element sits inside an
// aria-hidden subtree; an sr-only summary covers the terminal run.
// Copy copies the active file. Default tab: models/orders.sql.
//
// Story order is the logical pipeline order: Airflow trigger ->
// dbt run -> Snowflake query -> Airflow success. Numbers reconcile:
// 1,240 + 980 + 760 = 2,980 orders; $184,200 + $142,600 + $109,400
// = $436,200. No dates, no undefined helpers.
import { useEffect, useRef, useState } from 'react';
import '../terminal.css';

// [kind, text]; kind: cmd (prompt + command), ok, dim, head, row,
// rest (bare prompt + cursor). This is the rested final state.
const FINAL_LINES = [
  ['cmd', 'airflow dags trigger orders_pipeline'],
  ['ok', '✓ DAG run queued · extract → dbt → check'],
  ['cmd', 'dbt run --select orders'],
  ['dim', '1 of 1 OK created sql table model orders [SUCCESS in 4.21s]'],
  ['ok', 'Done. PASS=1 WARN=0 ERROR=0 SKIP=0 TOTAL=1'],
  ['cmd', 'snowsql -q "select * from orders"'],
  ['head', 'REGION    ORDERS    REVENUE'],
  ['row', 'AMER       1,240    $184,200'],
  ['row', 'APAC         980    $142,600'],
  ['row', 'EMEA         760    $109,400'],
  ['ok', '✓ orders_pipeline succeeded · 3 rows · $436,200'],
  ['rest', ''],
];
const FINAL_STATUS = '✓ orders_pipeline succeeded';

// The three pipeline files, 7 lines each. A line is a list of
// tokens: a plain string, or [class, text] for syntax colour
// (k keyword, s string, n number, f function, c comment).
// copyText is derived from the same tokens, so Copy can never
// drift from what is on screen. short is the mobile tab label
// (all three tabs stay visible at 320px; the full path is the
// tab's aria-label and shows in the titlebar when active).
const plainText = (lines) =>
  lines
    .map((line) =>
      line.map((tok) => (Array.isArray(tok) ? tok[1] : tok)).join('')
    )
    .join('\n');
const FILES = [
  {
    id: 'pipeline', name: 'pipeline.py', short: 'pipeline.py', lang: 'Python',
    lines: [
      [['c', '# extract orders from the API into staging']],
      [['k', 'import'], ' requests'],
      [['k', 'from'], ' snowflake.connector ', ['k', 'import'], ' connect'],
      [['k', 'def'], ' ', ['f', 'load_orders'], '():'],
      ['    rows = requests.', ['f', 'get'], '(API_URL, timeout=', ['n', '30'], ').', ['f', 'json'], '()'],
      ['    ', ['k', 'with'], ' ', ['f', 'connect'], '(**SNOWFLAKE) ', ['k', 'as'], ' conn:'],
      ['        conn.', ['f', 'cursor'], '().', ['f', 'executemany'], '(INSERT_SQL, rows)'],
    ],
  },
  {
    id: 'orders', name: 'models/orders.sql', short: 'orders.sql', lang: 'SQL',
    lines: [
      [['c', '-- orders by region · last 90 days']],
      [['k', 'select'], ' region, ', ['f', 'count'], '(*) ', ['k', 'as'], ' orders,'],
      ['       ', ['f', 'sum'], '(amount) ', ['k', 'as'], ' revenue'],
      [['k', 'from'], ' {{ ', ['f', 'ref'], '(', ['s', "'stg_orders'"], ') }}'],
      [['k', 'where'], ' ordered_at >= ', ['f', 'current_date'], '() - ', ['n', '90']],
      ['  ', ['k', 'and'], ' status = ', ['s', "'completed'"]],
      [['k', 'group by'], ' region ', ['k', 'order by'], ' revenue ', ['k', 'desc']],
    ],
  },
  {
    id: 'dag', name: 'dags/orders_pipeline.py', short: 'dag.py', lang: 'Python',
    lines: [
      [['k', 'from'], ' airflow ', ['k', 'import'], ' DAG'],
      [['k', 'from'], ' airflow.operators.bash ', ['k', 'import'], ' BashOperator'],
      [['k', 'from'], ' airflow.operators.python ', ['k', 'import'], ' PythonOperator'],
      [['k', 'from'], ' pipeline ', ['k', 'import'], ' load_orders'],
      [['k', 'with'], ' ', ['f', 'DAG'], '(', ['s', '"orders_pipeline"'], ', schedule=', ['s', '"@daily"'], ') ', ['k', 'as'], ' dag:'],
      ['    extract = ', ['f', 'PythonOperator'], '(task_id=', ['s', '"extract"'], ', python_callable=load_orders)'],
      ['    extract >> ', ['f', 'BashOperator'], '(task_id=', ['s', '"dbt"'], ', bash_command=', ['s', '"dbt run --select orders"'], ')'],
    ],
  },
].map((file) => ({ ...file, copyText: plainText(file.lines) }));

const TerminalIde = () => {
  // frame === null is the rested final state; during play it is
  // { lines, status } built up beat by beat.
  const [frame, setFrame] = useState(null);
  const [copied, setCopied] = useState(false);
  // Active file tab; orders.sql is the default, as in the shell.
  // switched gates the 120ms code crossfade so first paint (and
  // the shell -> React swap) never animates.
  const [activeIdx, setActiveIdx] = useState(1);
  const [switched, setSwitched] = useState(false);
  const rootRef = useRef(null);
  const tabRefs = useRef([]);
  const tokenRef = useRef(null);
  const visibleRef = useRef(true);
  // Survives StrictMode's simulated unmount so the remount can
  // restart a sequence whose session cap was already consumed.
  const playRef = useRef({ started: false, done: false });
  const copyTimer = useRef(0);
  const active = FILES[activeIdx];

  const snapToRest = () => {
    if (tokenRef.current) tokenRef.current.cancelled = true;
    playRef.current.done = true;
    setFrame(null);
  };

  const selectFile = (idx, focus = false) => {
    if (idx !== activeIdx) {
      setActiveIdx(idx);
      setSwitched(true);
      setCopied(false);
    }
    if (focus && tabRefs.current[idx]) tabRefs.current[idx].focus();
  };

  // APG tabs keyboard: arrows cycle, Home/End jump; selection
  // follows focus (automatic activation), so the focused tab is
  // always the active one and activeIdx is the right base.
  const onTabKeyDown = (e) => {
    let next = null;
    if (e.key === 'ArrowRight') next = (activeIdx + 1) % FILES.length;
    else if (e.key === 'ArrowLeft')
      next = (activeIdx + FILES.length - 1) % FILES.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = FILES.length - 1;
    if (next === null) return;
    e.preventDefault();
    selectFile(next, true);
  };

  useEffect(() => {
    const root = rootRef.current;
    if (!root || playRef.current.done) return undefined;

    if (!playRef.current.started) {
      // Gates: reduced motion, save-data, once per session. Storage
      // unavailable means final state wins (same rule as cinema).
      const reduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;
      const saveData = Boolean(
        navigator.connection && navigator.connection.saveData
      );
      // Too-late cutoff: the cinema stamp is set pre-paint on a
      // direct landing and by Hero's layout effect on SPA arrival,
      // both before this passive effect runs — so no stamp means
      // the cinema already played this session (hero rested; the
      // terminal must not replay alone), and a stamp >2.5s old
      // means late hydration (the rested SSG terminal has been on
      // screen; emptying it to retype is a yank). Either way stay
      // rested. The session cap below is still consumed, so a
      // later return this session cannot replay either.
      const stamp = window.__dehHeroCinemaAt;
      const tooLate =
        typeof stamp !== 'number' || performance.now() - stamp > 2500;
      let seen = true;
      try {
        seen = window.sessionStorage.getItem('deh-term-played') != null;
        if (!reduced && !saveData && !seen) {
          window.sessionStorage.setItem('deh-term-played', '1');
        }
      } catch {
        seen = true;
      }
      if (reduced || saveData || seen || tooLate) {
        playRef.current.done = true;
        return undefined;
      }
      playRef.current.started = true;
    }

    const token = { cancelled: false };
    tokenRef.current = token;
    const observer = new IntersectionObserver(
      (entries) => {
        visibleRef.current = entries[0].isIntersecting;
      },
      { threshold: 0.15 }
    );
    observer.observe(root);

    // Pausable clock: time only advances while the IDE is on
    // screen and the tab is visible.
    const wait = async (ms) => {
      let left = ms;
      while (left > 0 && !token.cancelled) {
        if (document.hidden || !visibleRef.current) {
          await new Promise((r) => setTimeout(r, 120));
        } else {
          const step = Math.min(left, 50);
          await new Promise((r) => setTimeout(r, step));
          left -= step;
        }
      }
      return !token.cancelled;
    };

    const run = async () => {
      // Start after the cinema headline lands: +950ms from the
      // cinema stamp (head script on direct landing, Hero layout
      // effect on SPA arrival). The gate above guarantees a fresh
      // stamp exists; there is no mount-relative fallback, which
      // is what replayed the terminal alone on session-seen loads.
      const stamp = window.__dehHeroCinemaAt;
      if (!(await wait(Math.max(0, stamp + 950 - performance.now())))) {
        return;
      }
      const lines = [];
      let status = 'typing…';
      const show = () => setFrame({ lines: [...lines], status });
      // Beats: t=type FINAL_LINES[i], p=push it, w=wait ms,
      // s=status only. Optional 3rd item sets the status bar.
      const ops = [
        ['t', 0], ['w', 350], ['p', 1, 'DAG run queued'], ['w', 700],
        ['t', 2, 'typing…'], ['s', 'running dbt…'], ['w', 500],
        ['p', 3], ['w', 260], ['p', 4, '✓ PASS=1 · 4.21s'], ['w', 900],
        ['t', 5, 'typing…'], ['s', 'querying Snowflake…'], ['w', 450],
        ['p', 6], ['w', 180], ['p', 7], ['w', 180], ['p', 8],
        ['w', 180], ['p', 9], ['w', 600], ['p', 10, FINAL_STATUS],
        ['w', 350],
      ];
      show();
      for (const [op, arg, nextStatus] of ops) {
        if (token.cancelled) return;
        if (nextStatus) status = nextStatus;
        if (op === 'w') {
          if (!(await wait(arg))) return;
        } else if (op === 's') {
          status = arg;
          show();
        } else if (op === 'p') {
          lines.push(FINAL_LINES[arg]);
          show();
        } else {
          const text = FINAL_LINES[arg][1];
          lines.push(['cmd', '']);
          for (let i = 1; i <= text.length; i += 1) {
            lines[lines.length - 1] = ['cmd', text.slice(0, i)];
            show();
            if (!(await wait(26))) return;
          }
        }
      }
      playRef.current.done = true;
      setFrame(null); // rested final state (adds the prompt line)
    };
    run();

    return () => {
      token.cancelled = true;
      observer.disconnect();
    };
  }, []);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(active.copyText);
      setCopied(true);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard denied: never fake success.
      setCopied(false);
    }
  };

  const lines = frame ? frame.lines : FINAL_LINES;
  const status = frame ? frame.status : FINAL_STATUS;

  return (
    <div
      ref={rootRef}
      className="deh-term-slot deh-hc-fade"
      style={{ '--deh-hc-delay': '940ms' }}
      data-playing={frame ? '' : undefined}
      data-tab-switched={switched ? '' : undefined}
      onPointerDown={snapToRest}
      onFocus={snapToRest}
    >
      <p className="deh-term-sr">
        Example pipeline files: pipeline.py extracts orders,
        models/orders.sql builds them with dbt, and
        dags/orders_pipeline.py orchestrates the run. Terminal
        summary: the Airflow orders_pipeline DAG is triggered, dbt
        builds the orders model successfully (PASS=1 in 4.21
        seconds), a Snowflake query returns orders and revenue for
        AMER, APAC and EMEA totalling $436,200, and the pipeline
        succeeds.
      </p>
      <div className="deh-term-ide">
        <div className="deh-term-title" aria-hidden="true">
          {['r', 'y', 'g'].map((c) => (
            <span key={c} className={`deh-term-dot deh-term-dot-${c}`} />
          ))}
          <span className="deh-term-path">
            dataengineerhub — <b>{active.name}</b>
          </span>
        </div>
        <div
          className="deh-term-tabbar"
          role="tablist"
          aria-label="Pipeline files"
          onKeyDown={onTabKeyDown}
        >
          {FILES.map((file, i) => (
            <button
              key={file.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`deh-term-tab-${file.id}`}
              aria-selected={i === activeIdx}
              aria-controls="deh-term-panel"
              aria-label={file.name}
              tabIndex={i === activeIdx ? 0 : -1}
              className={
                i === activeIdx
                  ? 'deh-term-tab deh-term-tab-on'
                  : 'deh-term-tab'
              }
              onClick={() => selectFile(i)}
            >
              <span className="deh-term-tab-full" aria-hidden="true">
                {file.name}
              </span>
              <span className="deh-term-tab-short" aria-hidden="true">
                {file.short}
              </span>
            </button>
          ))}
        </div>
        <div
          className="deh-term-editor"
          role="tabpanel"
          id="deh-term-panel"
          aria-labelledby={`deh-term-tab-${active.id}`}
          tabIndex={0}
        >
          <div className="deh-term-gutter" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <div key={n}>{n}</div>
            ))}
          </div>
          <div className="deh-term-code" key={active.id}>
            {active.lines.map((line, li) => (
              <div key={li} className="deh-term-code-line">
                {line.map((tok, ti) =>
                  Array.isArray(tok) ? (
                    <span key={ti} className={`deh-term-${tok[0]}`}>
                      {tok[1]}
                    </span>
                  ) : (
                    tok
                  )
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="deh-term-pane" aria-hidden="true">
          <div className="deh-term-head">
            <span className="deh-term-head-on">Terminal</span>
            <span className="deh-term-head-note">orders_pipeline</span>
          </div>
          <div className="deh-term-body">
            {lines.map(([kind, text], i) => (
              <div
                key={i}
                className={
                  kind === 'ok'
                    ? 'deh-term-line deh-term-ok'
                    : kind === 'dim' || kind === 'head'
                      ? 'deh-term-line deh-term-dim'
                      : 'deh-term-line'
                }
              >
                {kind === 'cmd' || kind === 'rest' ? (
                  <>
                    <span className="deh-term-prompt">~/hub ❯</span>{' '}
                    {text ? (
                      <span className="deh-term-cmd">{text}</span>
                    ) : null}
                    {kind === 'rest' ||
                    (frame && i === lines.length - 1) ? (
                      <span className="deh-term-cursor" />
                    ) : null}
                  </>
                ) : (
                  text
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="deh-term-status" aria-hidden="true">
          <span>⎇ main</span>
          <span>
            <span className="deh-term-run-dot" />
            {status}
          </span>
          <span className="deh-term-status-hide">
            dbt · Snowflake · Airflow
          </span>
          <span className="deh-term-status-sp" />
          <span className="deh-term-status-hide">Ln 7, Col 1</span>
          <span className="deh-term-status-hide">UTF-8</span>
          <span>{active.lang}</span>
        </div>
      </div>
      <button
        type="button"
        className={
          copied ? 'deh-term-copy deh-term-copy-done' : 'deh-term-copy'
        }
        aria-label={`Copy ${active.name}`}
        onClick={onCopy}
      >
        <span aria-hidden="true">{copied ? '✓' : '⧉'}</span>
        <span className="deh-term-copy-lbl">
          {copied ? 'Copied' : 'Copy'}
        </span>
      </button>
      <span className="deh-term-sr" aria-live="polite">
        {copied ? `Copied ${active.name}` : ''}
      </span>
    </div>
  );
};

export default TerminalIde;
