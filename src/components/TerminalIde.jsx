// src/components/TerminalIde.jsx - Terminal IDE hero (mixed-final
// Layer B, Phase 2, 24 Dec 2026). Cream IDE on the ink cover, below
// the CTAs, above the byline. Imported by Hero.jsx only, so the
// component + terminal.css ride the lazy HomePage chunk.
//
// Final-state-first: the default render IS the rested run, so
// prerender, no-JS, reduced motion and save-data all show the
// finished IDE with zero layout shift (slot height is reserved in
// terminal.css; the SSG shell in index.html mirrors this markup).
// On a real load the sequence replays once per session
// (sessionStorage deh-term-played, set when play starts), starting
// after the hero cinema (~+950ms from its stamp), pausing while
// offscreen or the tab is hidden. Too-late mounts stay rested:
// no cinema stamp this session (cinema already seen, so the hero
// is rested and the terminal must not replay alone) or mounting
// >2.5s after the stamp (late hydration would empty the rested
// SSG terminal the reader already saw and retype it). Any tap or
// focus inside snaps to the rested state. Tabs are visual only
// (the whole IDE is
// aria-hidden behind an sr-only summary); Copy is the one real
// control and lives outside the aria-hidden subtree.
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

const TerminalIde = () => {
  // frame === null is the rested final state; during play it is
  // { lines, status } built up beat by beat.
  const [frame, setFrame] = useState(null);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef(null);
  const codeRef = useRef(null);
  const tokenRef = useRef(null);
  const visibleRef = useRef(true);
  // Survives StrictMode's simulated unmount so the remount can
  // restart a sequence whose session cap was already consumed.
  const playRef = useRef({ started: false, done: false });
  const copyTimer = useRef(0);

  const snapToRest = () => {
    if (tokenRef.current) tokenRef.current.cancelled = true;
    playRef.current.done = true;
    setFrame(null);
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
      const text = codeRef.current
        ? codeRef.current.innerText.trim()
        : '';
      await navigator.clipboard.writeText(text);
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
      onPointerDown={snapToRest}
      onFocus={snapToRest}
    >
      <p className="deh-term-sr">
        Terminal summary: the Airflow orders_pipeline DAG is triggered,
        dbt builds the orders model successfully (PASS=1 in 4.21
        seconds), a Snowflake query returns orders and revenue for
        AMER, APAC and EMEA totalling $436,200, and the pipeline
        succeeds.
      </p>
      <div className="deh-term-ide" aria-hidden="true">
        <div className="deh-term-title">
          {['r', 'y', 'g'].map((c) => (
            <span key={c} className={`deh-term-dot deh-term-dot-${c}`} />
          ))}
          <span className="deh-term-path">
            dataengineerhub — <b>models/orders.sql</b>
          </span>
        </div>
        <div className="deh-term-tabbar">
          {['pipeline.py', 'models/orders.sql', 'dags/orders_pipeline.py'].map(
            (tab, i) => (
              <span
                key={tab}
                className={
                  i === 1 ? 'deh-term-tab deh-term-tab-on' : 'deh-term-tab'
                }
              >
                {tab}
              </span>
            )
          )}
        </div>
        <div className="deh-term-editor">
          <div className="deh-term-gutter">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <div key={n}>{n}</div>
            ))}
          </div>
          <div className="deh-term-code" ref={codeRef}>
            <div className="deh-term-code-line"><span className="deh-term-c">-- orders by region · last 90 days</span></div>
            <div className="deh-term-code-line"><span className="deh-term-k">select</span> region, <span className="deh-term-f">count</span>(*) <span className="deh-term-k">as</span> orders,</div>
            <div className="deh-term-code-line">       <span className="deh-term-f">sum</span>(amount) <span className="deh-term-k">as</span> revenue</div>
            <div className="deh-term-code-line"><span className="deh-term-k">from</span> {'{{'} <span className="deh-term-f">ref</span>(<span className="deh-term-s">'stg_orders'</span>) {'}}'}</div>
            <div className="deh-term-code-line"><span className="deh-term-k">where</span> ordered_at &gt;= <span className="deh-term-f">current_date</span>() - <span className="deh-term-n">90</span></div>
            <div className="deh-term-code-line">  <span className="deh-term-k">and</span> status = <span className="deh-term-s">'completed'</span></div>
            <div className="deh-term-code-line"><span className="deh-term-k">group by</span> region <span className="deh-term-k">order by</span> revenue <span className="deh-term-k">desc</span></div>
          </div>
        </div>
        <div className="deh-term-pane">
          <div className="deh-term-head">
            <span className="deh-term-head-on">Terminal</span>
            <span>Problems 0</span>
            <span>Output</span>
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
        <div className="deh-term-status">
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
          <span>SQL</span>
        </div>
      </div>
      <button
        type="button"
        className={
          copied ? 'deh-term-copy deh-term-copy-done' : 'deh-term-copy'
        }
        aria-label="Copy orders.sql"
        onClick={onCopy}
      >
        <span aria-hidden="true">{copied ? '✓' : '⧉'}</span>
        <span className="deh-term-copy-lbl">
          {copied ? 'Copied' : 'Copy'}
        </span>
      </button>
      <span className="deh-term-sr" aria-live="polite">
        {copied ? 'Copied' : ''}
      </span>
    </div>
  );
};

export default TerminalIde;
