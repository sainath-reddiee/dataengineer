// src/components/TerminalIde.jsx - Terminal IDE hero (mixed-final
// Layer B, Phase 2, 24 Dec 2026; real file tabs 25 Dec 2026;
// per-tab terminal + Run replay 25 Dec 2026).
// Cream IDE on the ink cover, below the CTAs, above the byline.
// Imported by Hero.jsx only, so the component + terminal.css ride
// the lazy HomePage chunk.
import { useCallback, useEffect, useRef, useState } from 'react';
import '../terminal.css';
import { copyText as copyToClipboard } from '../utils/copyText';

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
    term: {
      note: 'stg_orders',
      status: '✓ 2,980 rows in staging',
      startStatus: 'loading orders…',
      stages: { 8: 'checking staging…' },
      lines: [
        ['cmd', 'python -c "import pipeline; pipeline.load_orders()"'],
        ['dim', 'load_orders() · API → stg_orders'],
        ['cmd', 'snowsql -q "select region, count(*) as orders from stg_orders group by region order by orders desc"'],
        ['head', 'REGION    ORDERS'],
        ['row', 'AMER       1,240'],
        ['row', 'APAC         980'],
        ['row', 'EMEA         760'],
        ['cmd', 'snowsql -q "select status, count(*) as orders from stg_orders group by status"'],
        ['head', 'STATUS       ORDERS'],
        ['row', 'completed     2,980'],
        ['ok', '✓ 2,980 in staging · ready for dbt'],
        ['rest', ''],
      ],
    },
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
    term: {
      note: 'orders',
      status: '✓ orders · PASS=1 · 4.21s',
      startStatus: 'compiling…',
      stages: { 3: 'running dbt…', 6: 'querying Snowflake…' },
      lines: [
        ['cmd', 'dbt compile --select orders'],
        ['dim', 'Compiled orders · stg_orders resolved'],
        ['cmd', 'dbt run --select orders'],
        ['dim', '1 of 1 OK created sql table model orders [SUCCESS in 4.21s]'],
        ['ok', 'Done. PASS=1 WARN=0 ERROR=0 SKIP=0 TOTAL=1'],
        ['cmd', 'snowsql -q "select * from orders order by revenue desc"'],
        ['head', 'REGION    ORDERS    REVENUE'],
        ['row', 'AMER       1,240    $184,200'],
        ['row', 'APAC         980    $142,600'],
        ['row', 'EMEA         760    $109,400'],
        ['ok', '✓ orders built · 2,980 orders · $436,200'],
        ['rest', ''],
      ],
    },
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
    term: {
      note: 'orders_pipeline',
      status: '✓ orders_pipeline succeeded',
      startStatus: 'listing tasks…',
      stages: { 6: 'extract running…', 9: 'dbt running…' },
      lines: [
        ['cmd', 'airflow tasks list orders_pipeline'],
        ['head', 'TASK_ID    OPERATOR'],
        ['row', 'extract    PythonOperator'],
        ['row', 'dbt        BashOperator'],
        ['cmd', 'airflow dags trigger orders_pipeline'],
        ['ok', '✓ DAG run queued · extract → dbt'],
        ['dim', 'extract · load_orders() → stg_orders'],
        ['ok', '✓ extract succeeded · 2,980 rows'],
        ['dim', 'dbt · dbt run --select orders'],
        ['ok', '✓ dbt succeeded · PASS=1 · 4.21s'],
        ['ok', '✓ orders_pipeline succeeded · $436,200'],
        ['rest', ''],
      ],
    },
  },
].map((file) => ({ ...file, copyText: plainText(file.lines) }));

const STAGGER = { cmd: 520, dim: 380, head: 260, row: 200, ok: 460 };

const TerminalIde = () => {
  const [frame, setFrame] = useState(null);
  // 'idle' | 'copied' | 'failed' — failure gets its own honest label.
  const [copyState, setCopyState] = useState('idle');
  // Reduced-motion Run feedback: transient '✓ Done' on the button,
  // since the replay itself is (correctly) skipped.
  const [runDone, setRunDone] = useState(false);
  const [activeIdx, setActiveIdx] = useState(1);
  const [switched, setSwitched] = useState(false);
  const rootRef = useRef(null);
  const tabRefs = useRef([]);
  const tokenRef = useRef(null);
  // Init false: autoplay must not start (unseen) before the
  // IntersectionObserver first reports the terminal on screen.
  const visibleRef = useRef(false);
  const swipeRef = useRef(null);
  const playRef = useRef({ started: false, done: false });
  const copyTimer = useRef(0);
  const runTimer = useRef(0);
  const activeIdRef = useRef(FILES[1].id);
  const active = FILES[activeIdx];
  activeIdRef.current = active.id;
  const copied = copyState === 'copied';
  const playing = Boolean(frame && frame.tabId === active.id);

  const cancelPlay = useCallback(() => {
    if (tokenRef.current) tokenRef.current.cancelled = true;
  }, []);

  const snapToRest = useCallback(() => {
    cancelPlay();
    playRef.current.done = true;
    setFrame(null);
  }, [cancelPlay]);

  const startReplay = useCallback(
    async (file, delayMs = 0) => {
      cancelPlay();
      const token = { cancelled: false, capped: false };
      tokenRef.current = token;
      // Pausing while hidden/offscreen is capped at 10s total: past
      // that the replay snaps to rest instead of resuming stale
      // minutes later when the tab/terminal comes back.
      let pausedMs = 0;
      const wait = async (ms) => {
        let left = ms;
        while (left > 0 && !token.cancelled) {
          if (document.hidden || !visibleRef.current) {
            pausedMs += 120;
            if (pausedMs > 10000) {
              token.capped = true;
              return false;
            }
            await new Promise((r) => setTimeout(r, 120));
          } else {
            const step = Math.min(left, 50);
            await new Promise((r) => setTimeout(r, step));
            left -= step;
          }
        }
        return !token.cancelled;
      };
      try {
      if (delayMs > 0 && !(await wait(delayMs))) return;
      const { lines: finalLines, status: finalStatus } = file.term;
      const lines = [];
      let status = 'typing…';
      const show = () =>
        setFrame({ tabId: file.id, lines: [...lines], status });
      show();
      const primary = finalLines[0][1];
      lines.push(['cmd', '']);
      for (let i = 1; i <= primary.length; i += 1) {
        lines[lines.length - 1] = ['cmd', primary.slice(0, i)];
        show();
        if (!(await wait(24))) return;
      }
      status = file.term.startStatus;
      show();
      for (let i = 1; i < finalLines.length - 1; i += 1) {
        if (!(await wait(STAGGER[finalLines[i][0]] || 300))) return;
        if (file.term.stages[i]) status = file.term.stages[i];
        if (i === finalLines.length - 2) status = finalStatus;
        lines.push(finalLines[i]);
        show();
      }
      if (!(await wait(400))) return;
      playRef.current.done = true;
      setFrame(null); // rested final state (adds the prompt line)
      } finally {
        if (token.capped && tokenRef.current === token) {
          playRef.current.done = true;
          setFrame(null);
        }
      }
    },
    [cancelPlay]
  );

  const selectFile = (idx, focus = false) => {
    if (idx !== activeIdx) {
      cancelPlay();
      playRef.current.done = true;
      setFrame(null);
      setActiveIdx(idx);
      setSwitched(true);
      setCopyState('idle');
      setRunDone(false);
    }
    if (focus && tabRefs.current[idx]) tabRefs.current[idx].focus();
  };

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

  const onEditorPointerDown = (e) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    // A gesture starting on a scrollable code/terminal pane belongs
    // to that pane's own pan-x scroll, not the tab swipe.
    const scroller = e.target.closest?.('.deh-term-code, .deh-term-body');
    if (scroller && (scroller.scrollWidth > scroller.clientWidth
      || scroller.scrollHeight > scroller.clientHeight)) {
      swipeRef.current = null;
      return;
    }
    swipeRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onEditorPointerUp = (e) => {
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start || start.id !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(dy)) return;
    const next = Math.min(
      FILES.length - 1,
      Math.max(0, activeIdx + (dx < 0 ? 1 : -1))
    );
    selectFile(next);
  };

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    if (!('IntersectionObserver' in window)) {
      visibleRef.current = true;
      return () => cancelPlay();
    }
    const observer = new IntersectionObserver(
      (entries) => {
        visibleRef.current = entries[0].isIntersecting;
      },
      { threshold: 0.15 }
    );
    observer.observe(root);
    return () => {
      cancelPlay();
      observer.disconnect();
    };
  }, [cancelPlay]);

  useEffect(() => {
    if (playRef.current.done) return undefined;

    if (!playRef.current.started) {
      const reduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;
      const saveData = Boolean(
        navigator.connection && navigator.connection.saveData
      );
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

    const stamp = window.__dehHeroCinemaAt;
    startReplay(FILES[1], Math.max(0, stamp + 950 - performance.now()));
    return undefined;
  }, [startReplay]);

  useEffect(
    () => () => {
      window.clearTimeout(copyTimer.current);
      window.clearTimeout(runTimer.current);
    },
    []
  );

  const onRun = () => {
    if (playing) {
      // Finish, not Stop: this fast-forwards to the final output
      // (snapToRest), it does not halt the run mid-way.
      snapToRest();
      setRunDone(true);
      window.clearTimeout(runTimer.current);
      runTimer.current = window.setTimeout(() => setRunDone(false), 1800);
      return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // No replay under reduced motion, but Run must still answer:
      // output is already at rest, so confirm on the button + SR live.
      snapToRest();
      setRunDone(true);
      window.clearTimeout(runTimer.current);
      runTimer.current = window.setTimeout(() => setRunDone(false), 1800);
      return;
    }
    startReplay(active);
  };

  const onCopy = async () => {
    // Capture the file at click time: if the user switches tabs
    // while the clipboard write is in flight, the feedback must not
    // claim the newly shown file was copied.
    const file = active;
    const ok = await copyToClipboard(file.copyText);
    if (activeIdRef.current !== file.id) return;
    setCopyState(ok ? 'copied' : 'failed');
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopyState('idle'), 1800);
  };

  const lines = playing ? frame.lines : active.term.lines;
  const status = playing ? frame.status : active.term.status;

  return (
    <div
      ref={rootRef}
      className="deh-term-slot deh-hc-fade"
      style={{ '--deh-hc-delay': '940ms' }}
      data-playing={playing ? '' : undefined}
      data-tab-switched={switched ? '' : undefined}
    >
      <p className="deh-term-sr">
        Example pipeline files, each with its own terminal run:
        pipeline.py loads 2,980 completed orders from the API into
        stg_orders, models/orders.sql compiles and builds them
        with dbt (PASS=1 in 4.21 seconds) into orders by region
        totalling $436,200, and dags/orders_pipeline.py runs the
        extract and dbt tasks in Airflow and the orders_pipeline
        DAG succeeds.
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
          onFocus={snapToRest}
          onPointerDown={(e) => {
            snapToRest();
            onEditorPointerDown(e);
          }}
          onPointerUp={onEditorPointerUp}
          onPointerCancel={() => {
            swipeRef.current = null;
          }}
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
        <div className="deh-term-pane" aria-hidden="true" onPointerDown={snapToRest}>
          <div className="deh-term-head">
            <span className="deh-term-head-on">Terminal</span>
            <span className="deh-term-head-note">{active.term.note}</span>
          </div>
          <div className="deh-term-body" key={active.id}>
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
                    (playing && i === lines.length - 1) ? (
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
          <span className="deh-term-status-branch">⎇ main</span>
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
        <span aria-hidden="true">
          {copied ? '✓' : copyState === 'failed' ? '!' : '⧉'}
        </span>
        <span className="deh-term-copy-lbl">
          {copied ? 'Copied' : copyState === 'failed' ? 'Failed' : 'Copy'}
        </span>
      </button>
      <button
        type="button"
        className={
          playing ? 'deh-term-run deh-term-run-stop' : 'deh-term-run'
        }
        aria-label={
          playing
            ? `Finish ${active.name} replay — show final output`
            : `Run ${active.name}`
        }
        onClick={onRun}
      >
        <span aria-hidden="true">{playing ? '»' : runDone ? '✓' : '▶'}</span>
        <span>{playing ? 'Finish' : runDone ? 'Done' : 'Run'}</span>
      </button>
      <span className="deh-term-sr" aria-live="polite">
        {copied
          ? `Copied ${active.name}`
          : copyState === 'failed'
            ? `Copy failed for ${active.name}`
            : runDone
              ? `Finished ${active.name}; final output shown in the terminal`
              : ''}
      </span>
    </div>
  );
};

export default TerminalIde;
