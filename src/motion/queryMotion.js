const has = (e, c) => e.classList.contains(c);
const IO = typeof IntersectionObserver !== 'undefined' ? IntersectionObserver : null;
const $$ = (r, s) => [...r.querySelectorAll(s)];
import { motionOff as RM } from './haptics.js';
import { countUp } from './storyLite.js';
export { copyFeedback, answerFeedback } from './feedback.js';

const LANG = /sql|snowflake|bigquery|postgres|mysql|duckdb|sqlite/i;
const START = /^\s*(select|with|create|insert|update|delete|merge|copy)\b/i;
const textOf = (f) => {
  const s = $$(f, '.article-code-src');
  return s.length
    ? s.map((n) => n.textContent).join('\n').replace(/\u00a0/g, ' ')
    : f.querySelector('pre')?.textContent || '';
};

const fmtIN = (v, dec) => v.toLocaleString('en-IN', {
  minimumFractionDigits: dec, maximumFractionDigits: dec,
});

export function initQueryMotion(root = document) {
  // Reset restored horizontal scroll on long code (empty-looking panel).
  $$(root, '.article-code.is-long pre').forEach((pre) => {
    if (pre.scrollLeft && pre.getBoundingClientRect().top > 0) {
      pre.scrollLeft = 0;
    }
  });
  const undo = [];
  const timers = new Set();
  const later = (fn, ms) => {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  };
  const clearTimers = () => { timers.forEach(clearTimeout); timers.clear(); };

  const candidates = $$(root, '.article-code').filter((f) => {
    if (f.dataset.qmType === 'off' || has(f, 'is-long')) return false;
    if (Number(f.dataset.lines || 99) > 14) return false;
    const text = textOf(f);
    if (!text || text.length > 700) return false;
    return LANG.test(f.dataset.lang || '') || START.test(text) || f.dataset.qmType === 'force';
  });
  const fig = candidates[0] || null;

  const rowsOf = (table) => {
    const body = $$(table, 'tbody tr');
    return body.length ? body : $$(table, ':scope > tr');
  };
  let result = null;
  if (fig) {
    let sib = fig.nextElementSibling;
    for (let i = 0; i < 3 && sib && !result; i += 1, sib = sib.nextElementSibling) {
      if (sib.hasAttribute?.('data-qm-result')) result = sib;
      else result = sib.querySelector?.('[data-qm-result]') || null;
    }
  }
  // Auto-detect: no authored [data-qm-result], but a real table
  // right after the animated code block IS its result — rows
  // materialize and the pill reports the table's actual row count.
  // Guards: within the next 3 siblings, stop at a heading / another
  // code block / list / quote (new topic, not output); an intervening
  // short paragraph ("Output:") is allowed. A table already owned
  // by story-lite ([data-story] ancestor) or with no body rows is
  // left alone. The marker is runtime-only and removed on cleanup,
  // so authored coverage counts never see it.
  if (fig && !result) {
    let sib = fig.nextElementSibling;
    for (let i = 0; i < 3 && sib && !result; i += 1, sib = sib.nextElementSibling) {
      if (/^(H[1-6]|UL|OL|BLOCKQUOTE|HR)$/.test(sib.tagName)
        || has(sib, 'article-code')) break;
      const table = sib.tagName === 'TABLE' ? sib : sib.querySelector?.('table');
      if (!table) continue;
      if (table.closest('[data-story]') || !rowsOf(table).length) break;
      result = sib.tagName === 'TABLE' ? table : sib;
      result.dataset.qmResult = 'auto';
      undo.push(() => { delete result.dataset.qmResult; });
    }
  }
  const resultTable = result
    ? (result.tagName === 'TABLE' ? result : result.querySelector('table'))
    : null;
  const markedRows = fig?.dataset.qmRows
    ? parseInt(fig.dataset.qmRows, 10)
    : resultTable
      ? rowsOf(resultTable).length
      : null;
  const doneLabel = markedRows ? `Done · ${markedRows} rows` : 'Done';

  let pill = null;
  let pillLabel = null;
  const setPill = (state, label) => {
    if (!pill) return;
    pill.dataset.state = state;
    pillLabel.textContent = label;
  };
  if (fig && !fig.querySelector('.qm-pill')) {
    pill = document.createElement('span');
    pill.className = 'qm-pill';
    pill.setAttribute('aria-hidden', 'true');
    pill.innerHTML = '<span class="qm-pill-dot"></span><span class="qm-pill-label">Ready</span>';
    pillLabel = pill.querySelector('.qm-pill-label');
    (fig.querySelector('.article-code-actions')
      || fig.querySelector('.article-code-bar')
      || fig).prepend(pill);
    undo.push(() => pill.remove());
  } else if (fig) {
    pill = fig.querySelector('.qm-pill');
    pillLabel = pill.querySelector('.qm-pill-label');
  }

  const revealResult = () => {
    if (!result) return;
    const counts = $$(result, '[data-qm-count]');
    const show = () => {
      result.classList.add('qm-in');
      counts.forEach((el) => countUp(el, undo));
    };
    // Armed below the fold (code finished above it): hold the row
    // reveal + counts until the reader actually reaches the result,
    // instead of animating unseen. Unarmed/in-view: show now.
    if (has(result, 'qm-armed') && IO
      && result.getBoundingClientRect().top > window.innerHeight) {
      const done = () => {
        resultIO.disconnect();
        window.removeEventListener('scroll', onJump);
        show();
      };
      // Anchor jump past the result crosses no IO threshold.
      const onJump = () => {
        if (result.getBoundingClientRect().top < 0) done();
      };
      const resultIO = new IO((es) => {
        if (es.some((e) => e.isIntersecting)) done();
      }, { threshold: 0, rootMargin: '0px 0px -8% 0px' });
      resultIO.observe(result);
      window.addEventListener('scroll', onJump, { passive: true });
      undo.push(() => {
        resultIO.disconnect();
        window.removeEventListener('scroll', onJump);
      });
    } else {
      show();
    }
  };

  if (RM() || !IO) {
    setPill('done', doneLabel);
    if (result) result.classList.add('qm-in');
    return () => { clearTimers(); undo.forEach((f) => f()); };
  }

  if (result && result.getBoundingClientRect().top > window.innerHeight * 0.85) {
    result.classList.add('qm-armed');
    if (resultTable) {
      rowsOf(resultTable).forEach((tr, i) => {
        tr.style.setProperty('--qm-i', Math.min(i, 7));
      });
    }
    undo.push(() => result.classList.remove('qm-armed', 'qm-in'));
  }

  const standalone = $$(root, '[data-qm-count],[data-qm-bar],[data-qm-schema],[data-qm-result]')
    .filter((el) => el !== result && !(result && result.contains(el)));
  // Armed-but-unrevealed standalone elements. IO alone cannot
  // reveal one jumped past (anchor click, fling): below->above
  // viewport crosses no threshold, so no callback fires and it
  // stays hidden/zeroed. A scroll sweep reveals passed elements
  // instantly (counts snap to final).
  const pending = new Set();
  const revealSolo = (el, instant = false) => {
    if (!pending.delete(el)) return;
    soloIO.unobserve(el);
    el.classList.add('qm-in');
    const counts = el.hasAttribute('data-qm-count')
      ? [el, ...$$(el, '[data-qm-count]')]
      : $$(el, '[data-qm-count]');
    for (const n of counts) {
      if (instant && n.dataset.qmFinal !== undefined) {
        n.dataset.qmCounted = '1';
        n.textContent = n.dataset.qmFinal;
      } else {
        countUp(n, undo);
      }
    }
    if (!pending.size) {
      for (const ev of ['scroll', 'resize']) window.removeEventListener(ev, onScroll);
    }
  };
  const sweepPassed = () => {
    // top < 0: reader at/past its start (fully above, or tall
    // element that never reached the 0.35 ratio).
    for (const el of [...pending]) {
      if (el.getBoundingClientRect().top < 0) revealSolo(el, true);
    }
  };
  let sweepQueued = false;
  const onScroll = () => {
    if (sweepQueued) return;
    sweepQueued = true;
    requestAnimationFrame(() => { sweepQueued = false; sweepPassed(); });
  };
  const soloIO = new IO((es) => {
    for (const e of es) {
      if (e.isIntersecting) revealSolo(e.target);
    }
  }, { threshold: 0.35, rootMargin: '0px 0px -8% 0px' });
  standalone.forEach((el) => {
    // In view / above viewport at arm time: never arm, final
    // state stands (instant reveal, counts untouched).
    if (el.getBoundingClientRect().top <= window.innerHeight) return;
    el.classList.add('qm-armed');
    if (el.hasAttribute('data-qm-count')) {
      if (el.dataset.qmFinal === undefined) el.dataset.qmFinal = el.textContent;
      const raw = String(el.dataset.qmCount || '').replace(/,/g, '');
      const dec = el.dataset.qmDecimals !== undefined
        ? parseInt(el.dataset.qmDecimals, 10) || 0
        : (raw.split('.')[1] || '').length;
      el.style.minWidth = `${el.dataset.qmFinal.length}ch`;
      el.textContent = `${el.dataset.qmPrefix || ''}${fmtIN(0, dec)}${el.dataset.qmSuffix || ''}`;
    }
    const table = el.tagName === 'TABLE' ? el : el.querySelector?.('table');
    if (table) {
      rowsOf(table).forEach((tr, i) => tr.style.setProperty('--qm-i', Math.min(i, 7)));
    }
    if (el.hasAttribute('data-qm-schema')) {
      $$(el, 'path,line').forEach((p) => p.setAttribute('pathLength', '1'));
    }
    pending.add(el);
    soloIO.observe(el);
    undo.push(() => {
      el.classList.remove('qm-armed', 'qm-in');
      delete el.dataset.qmCounted;
      if (el.dataset.qmFinal !== undefined) {
        el.textContent = el.dataset.qmFinal;
        delete el.dataset.qmFinal;
      }
    });
  });
  if (pending.size) {
    for (const ev of ['scroll', 'resize']) {
      window.addEventListener(ev, onScroll, { passive: true });
    }
    sweepPassed(); // arm-time check: anything already passed
  }
  undo.push(() => {
    soloIO.disconnect();
    pending.clear();
    for (const ev of ['scroll', 'resize']) window.removeEventListener(ev, onScroll);
  });

  if (!fig) return () => { clearTimers(); undo.forEach((f) => f()); };

  const force = fig.dataset.qmType === 'force';
  const rect = fig.getBoundingClientRect();
  let state = 'idle'; // idle -> playing -> done
  let clone = null;

  const finishAll = () => {
    if (state === 'done') return;
    state = 'done';
    clearTimers();
    if (clone) { clone.remove(); clone = null; }
    fig.classList.remove('qm-armed', 'qm-host');
    fig.classList.add('qm-final');
    fig.onpointerdown = null;
    document.removeEventListener('visibilitychange', onHide);
    setPill('done', doneLabel);
    revealResult();
  };
  const onHide = () => { if (document.hidden && state === 'playing') finishAll(); };

  const running = () => {
    if (state !== 'playing') return;
    setPill('running', 'Running…');
    later(finishAll, 450);
  };

  const startTyping = () => {
    if (state !== 'playing') return;
    const pre = fig.querySelector('pre');
    const text = textOf(fig);
    // Never type over long code (clone is short-SQL only; re-check).
    if (has(fig, 'is-long') || Number(fig.dataset.lines || 0) > 14
      || text.length > 700) { later(running, 60); return; }
    setPill('writing', 'Writing…');
    if (!pre || has(fig, 'is-wrap') || pre.scrollWidth > pre.clientWidth + 1) {
      later(running, 60);
      return;
    }
    fig.classList.add('qm-host');
    clone = document.createElement('div');
    clone.className = 'qm-type';
    clone.setAttribute('aria-hidden', 'true');
    clone.style.top = `${pre.offsetTop}px`;
    clone.style.height = `${pre.offsetHeight}px`;
    clone.innerHTML = '<span></span><span class="qm-cursor"></span>';
    fig.append(clone);
    const out = clone.firstChild;
    const ticks = Math.min(64, Math.max(16, Math.ceil(text.length / 4)));
    const step = Math.ceil(text.length / ticks);
    let i = 0;
    const tick = () => {
      if (state !== 'playing') return;
      i += step;
      out.textContent = text.slice(0, i);
      if (i >= text.length) {
        out.textContent = text;
        clone.classList.add('qm-done');
        const c = clone;
        later(() => { c.remove(); if (clone === c) clone = null; }, 340);
        running();
        return;
      }
      later(tick, 28);
    };
    later(tick, 28);
    later(() => { if (state === 'playing') finishAll(); }, 2400); // failsafe
  };

  const play = () => {
    if (state !== 'idle') return;
    state = 'playing';
    fig.classList.add('qm-seq');
    document.addEventListener('visibilitychange', onHide);
    fig.onpointerdown = () => finishAll(); // any tap finishes at once
    const chips = fig.querySelectorAll('.qm-chip').length;
    later(startTyping, chips ? (chips - 1) * 400 + 550 : 0);
    later(() => { if (state === 'playing') finishAll(); }, 5200); // failsafe
  };

  if (!force && (rect.bottom < 0 || rect.top < window.innerHeight)) {
    state = 'done';
    fig.classList.add('qm-final');
    setPill('done', doneLabel);
    revealResult();
    return () => { clearTimers(); undo.forEach((f) => f()); };
  }

  fig.classList.add('qm-armed');
  setPill('ready', 'Ready');
  const seqIO = new IO((es) => {
    for (const e of es) {
      if (state === 'idle' && e.isIntersecting && (e.intersectionRatio >= 0.35 || force)) {
        play();
      } else if (state === 'playing' && !e.isIntersecting) {
        finishAll(); // scroll-away finishes behind the reader
      }
    }
  }, { threshold: [0, 0.35] });
  seqIO.observe(fig);
  let resultIO = null;
  if (result && has(result, 'qm-armed')) {
    resultIO = new IO((es) => {
      if (es.some((e) => e.isIntersecting) && state !== 'done') finishAll();
    }, { threshold: 0.2 });
    resultIO.observe(result);
  }
  undo.push(() => {
    seqIO.disconnect();
    resultIO?.disconnect();
    document.removeEventListener('visibilitychange', onHide);
    fig.onpointerdown = null;
    fig.classList.remove('qm-armed', 'qm-seq', 'qm-final', 'qm-host');
    clone?.remove();
  });

  return () => { clearTimers(); undo.forEach((f) => f()); };
}
