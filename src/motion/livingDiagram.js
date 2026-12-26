// Living Diagram (concept-4, production): opt-in in-flow atlas of an
// article's chapters. Lazy chunk + lazy CSS, imported ONLY on Diagram
// opt-in or &diagram=1 — reading pays nothing. Nodes are derived
// verbatim from the chapter DOM (H2/registry heading, artifact kind,
// row counts / numbers only where the chapter itself carries them);
// nothing is authored or invented. Pan surface touch-action:pan-y
// (vertical page scroll passes; the mock's scroll trap is
// banned). Not persisted: no storage reads/writes here. Esc closes
// the diagram (capture-phase; a zoom modal above it wins). URLs
// are canonical and carry no mode: share/open is
// ?diagram=1&chapter=N#chapter-N; close removes diagram/chapter/hash.
// Reduced motion: instant camera, no packets, instant count-ups.
import './livingDiagram.css';
import { motionOff } from './haptics.js';
import { firstSentence } from '../utils/articleStory.js';

export const LIVING_DIAGRAM_MAX_NODES = 8;
const KIND_LABEL = {
  code: 'Code', table: 'Table', figure: 'Figure', list: 'List',
  numbers: 'By the numbers', kpi: 'By the numbers', bars: 'Chart', beat: 'In brief',
};
const pad2 = (n) => String(n).padStart(2, '0');
const $$ = (root, sel) => [...root.querySelectorAll(sel)];
const textOf = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
// Hung clipboard promise (permission prompt) must not swallow feedback.
const clipboardWrite = (text) => Promise.race([
  navigator.clipboard?.writeText(text) || Promise.reject(new Error('no clipboard')),
  new Promise((_, reject) => { setTimeout(() => reject(new Error('clipboard timeout')), 900); }),
]);

function sanitizeClone(node) {
  const clone = node.cloneNode(true);
  const strip = (el) => {
    for (const attr of [...el.attributes || []]) {
      const name = attr.name.toLowerCase();
      if (name === 'id' || name === 'name' || name === 'tabindex' || name === 'style'
        || name.startsWith('on') || name.startsWith('data-')) el.removeAttribute(attr.name);
    }
    el.classList?.remove('story-armed', 'stage-armed', 'is-inview', 'is-in',
      'ds-stage-layer', 'ds-active', 'ds-was', 'ds-next', 'inline-stage');
  };
  strip(clone);
  for (const el of $$(clone, '*')) strip(el);
  for (const el of $$(clone, 'script,style,iframe,object,embed,form,button,input,select,textarea,noscript,template')) el.remove();
  for (const a of $$(clone, 'a')) a.replaceWith(...a.childNodes);
  return clone;
}

// Verbatim numbers only: row/record counts and unit-bearing tokens
// that literally appear in the chapter's artifact or sentence.
function verbatimNumbers(haystack) {
  const out = [];
  const seen = new Set();
  const re = /(?:₹|\$|€|£)?\d[\d,]*(?:\.\d+)?(?:\s?(?:%|×|ms|GB|MB|TB|KB|rows?|records?|credits?|seconds?|minutes?))?/g;
  let m;
  while ((m = re.exec(haystack)) !== null && out.length < 4) {
    const display = m[0].trim();
    const bare = display.replace(/[₹$€£,\s]/g, '');
    if (/^(19|20)\d{2}$/.test(bare)) continue;
    if (!/[%×₹$€£]|GB|MB|TB|KB|rows?|records?|credits?|seconds?|minutes?|ms/.test(display)) continue;
    const value = Number(display.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(value) || seen.has(display)) continue;
    seen.add(display);
    const unit = (display.match(/(%|×|ms|GB|MB|TB|KB|rows?|records?|credits?|seconds?|minutes?)$/) || [])[1] || '';
    out.push({ value, display, unit });
  }
  return out;
}
const rowLabelOf = (numbers) => numbers.find((n) => /rows?|records?/.test(n.unit))?.display || '';

function chapterSentence(heading) {
  let node = heading?.nextElementSibling;
  while (node && !node.matches?.('[data-auto-story-heading]')) {
    if (node.tagName === 'P' && !node.classList.contains('article-chapter-kicker')) {
      const text = textOf(node);
      if (text.length >= 20) {
        const sentence = firstSentence(text);
        if (sentence.length <= 340) return sentence;
      }
    }
    node = node.nextElementSibling;
  }
  return '';
}

// Regular articles: H2 spine + tagged artifacts (articleAutoStory).
function regularChapters(doc) {
  const headings = $$(doc, '[data-auto-story-heading]')
    .sort((a, b) => Number(a.dataset.autoStoryHeading) - Number(b.dataset.autoStoryHeading));
  const artifacts = new Map($$(doc, '[data-auto-story-stage]')
    .map((el) => [Number(el.dataset.autoStoryStage), el]));
  return headings.map((heading, i) => {
    const n = i + 1;
    const artifact = artifacts.get(n) || null;
    const kind = artifact?.dataset.autoStoryKind || 'beat';
    const sentence = chapterSentence(heading);
    const artifactText = artifact ? textOf(artifact) : '';
    const numbers = verbatimNumbers(`${artifactText} ${sentence}`);
    const codeEl = kind === 'code' ? artifact?.querySelector('pre') || artifact : null;
    return {
      n, title: textOf(heading), kind, sentence, artifact,
      codeText: codeEl ? codeEl.textContent.trim() : '',
      numbers, rowLabel: rowLabelOf(numbers),
      anchor: heading.id ? `#${heading.id}` : `#chapter-${n}`,
      ghostWord: (textOf(heading) + ' ' + sentence + ' ' + artifactText)
        .match(/\b(duplicate|fanout|fan-out)\b/i)?.[1]?.toLowerCase() || '',
    };
  });
}

// Flagship/mini: registry chapters as rendered (richer stage DOM:
// tables, KPI counts with data-ds-count/display, bars).
function registryChapters(doc) {
  const chapters = $$(doc, '.deh-scrolly .ds-chapter');
  return chapters.map((chapter, i) => {
    const n = i + 1;
    const scope = chapter.closest('.deh-scrolly') || doc;
    const stage = scope.querySelector(`.ds-stage[data-ds-index="${i}"]`);
    const sentence = firstSentence(textOf(chapter.querySelector('.ds-body')));
    const kpis = stage ? $$(stage, '[data-ds-count]') : [];
    const numbers = kpis.length
      ? kpis.slice(0, 4).map((el) => ({
        value: Number(el.dataset.dsCount) || 0,
        display: el.dataset.dsDisplay || textOf(el),
        unit: '',
      })).filter((x) => x.display)
      : verbatimNumbers(`${stage ? textOf(stage) : ''} ${sentence}`);
    const kind = kpis.length ? 'kpi'
      : stage?.querySelector('table') ? 'table'
        : stage?.querySelector('pre,code') ? 'code'
          : stage?.querySelector('.ds-bar') ? 'bars' : 'beat';
    const codeEl = kind === 'code' ? stage.querySelector('pre') : null;
    return {
      n, title: textOf(chapter.querySelector('.ds-chapter-heading')), kind,
      sentence, artifact: stage, codeText: codeEl ? codeEl.textContent.trim() : '',
      numbers, rowLabel: rowLabelOf(numbers), anchor: `#chapter-${n}`,
      ghostWord: (textOf(chapter) + ' ' + (stage ? textOf(stage) : ''))
        .match(/\b(duplicate|fanout|fan-out)\b/i)?.[1]?.toLowerCase() || '',
    };
  });
}

// 3-8 nodes: chapters past the cap merge into the last node (titles
// listed verbatim in its card; share/read target its first chapter).
function capNodes(chapters) {
  if (chapters.length <= LIVING_DIAGRAM_MAX_NODES) return chapters;
  const head = chapters.slice(0, LIVING_DIAGRAM_MAX_NODES - 1);
  const tail = chapters.slice(LIVING_DIAGRAM_MAX_NODES - 1);
  return [...head, { ...tail[0], mergedTitles: tail.slice(1).map((c) => c.title) }];
}

let instance = null;

export function isLivingDiagramOpen() { return !!instance?.open; }

export function closeLivingDiagram() { instance?.close(); }

export function destroyLivingDiagram() { instance?.destroy(); instance = null; }

/**
 * Open (building on first open) or close the diagram in `host`.
 * opts: { surface: 'regular'|'registry', chapter?: number }
 * Returns true when open after the call.
 */
export function toggleLivingDiagram(host, opts = {}) {
  if (!host || typeof window === 'undefined') return false;
  if (instance && instance.host !== host) {
    // Host replaced under an open diagram (React innerHTML swap):
    // a toggle tap means CLOSE — rebuilding fresh would reopen it
    // and the button could never disable. forceOpen rebuilds open.
    if (instance.open && !opts.forceOpen) {
      instance.close();
      destroyLivingDiagram();
      return false;
    }
    destroyLivingDiagram();
  }
  if (!instance) instance = build(host, opts);
  if (!instance) return false;
  if (instance.open && !opts.forceOpen) instance.close();
  else instance.openAt(opts.chapter, !!opts.land, opts.invoker || null);
  return instance.open;
}

export function openLivingDiagram(host, opts = {}) {
  return toggleLivingDiagram(host, { ...opts, forceOpen: true });
}

function build(host, opts) {
  const doc = host.ownerDocument;
  const surface = opts.surface === 'registry' ? 'registry' : 'regular';
  const chapters = surface === 'registry' ? registryChapters(doc) : regularChapters(doc);
  const nodes = capNodes(chapters.filter((c) => c.title));
  if (nodes.length < 3) return null;
  const total = chapters.length;

  host.replaceChildren();
  const root = doc.createElement('div');
  root.className = 'ld';
  root.dataset.livingDiagram = surface;
  root.innerHTML = '<div class="ld-bar"><p class="ld-kicker">◈ Living diagram</p>'
    + '<button type="button" data-ld-replay aria-pressed="false">▶ Replay</button>'
    + '<button type="button" data-ld-zoom-out aria-label="Zoom out">−</button>'
    + '<button type="button" data-ld-zoom-in aria-label="Zoom in">+</button>'
    + '<button type="button" data-ld-reset>Reset</button>'
    + '<button type="button" data-ld-close>Close</button></div>'
    + '<div class="ld-viewport" data-ld-viewport tabindex="0" role="group" '
    + 'aria-label="Chapter diagram. Drag sideways to pan, pinch or plus and minus to zoom, '
    + 'arrow keys move between chapters, Escape closes.">'
    + '<div class="ld-world" data-ld-world></div></div>'
    + '<nav class="ld-minimap" aria-label="Diagram chapters">'
    + '<span class="ld-minimap-label">Chapters</span></nav>'
    + '<div class="ld-card" data-ld-card></div>';
  host.append(root);
  const viewport = root.querySelector('[data-ld-viewport]');
  const world = root.querySelector('[data-ld-world]');
  const minimap = root.querySelector('.ld-minimap');
  const card = root.querySelector('[data-ld-card]');
  const replayBtn = root.querySelector('[data-ld-replay]');

  // Layout: zigzag atlas. Mobile uses a tighter step so ~2 nodes and
  // the connecting edge read at once; horizontal drag pans the rest.
  let positions = [];
  let worldW = 0;
  const NODE_W = 198; const NODE_H = 106; const WORLD_H = 292;
  function layout() {
    const step = window.innerWidth < 640 ? 168 : 224;
    positions = nodes.map((_, i) => ({ x: 24 + i * step, y: i % 2 ? 168 : 18 }));
    worldW = 24 + (nodes.length - 1) * step + NODE_W + 40;
    world.style.width = `${worldW}px`;
    world.style.height = `${WORLD_H}px`;
    renderWorld();
  }
  function renderWorld() {
    world.replaceChildren();
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'ld-edges');
    svg.setAttribute('width', String(worldW));
    svg.setAttribute('height', String(WORLD_H));
    svg.setAttribute('aria-hidden', 'true');
    for (let i = 0; i + 1 < nodes.length; i += 1) {
      const a = positions[i]; const b = positions[i + 1];
      const x1 = a.x + NODE_W; const y1 = a.y + NODE_H / 2;
      const x2 = b.x; const y2 = b.y + NODE_H / 2;
      const d = `M ${x1} ${y1} C ${x1 + 44} ${y1}, ${x2 - 44} ${y2}, ${x2} ${y2}`;
      for (const cls of ['ld-edge', 'ld-packet']) {
        const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('class', cls);
        path.setAttribute('d', d);
        svg.append(path);
      }
      // Edge label only where the target chapter carries data.
      const label = nodes[i + 1].rowLabel || '';
      if (label) {
        const span = doc.createElement('span');
        span.className = 'ld-edge-label';
        span.textContent = label;
        span.style.left = `${(x1 + x2) / 2}px`;
        span.style.top = `${(y1 + y2) / 2}px`;
        world.append(span);
      }
    }
    world.prepend(svg);
    nodes.forEach((node, i) => {
      if (node.ghostWord) {
        const ghost = doc.createElement('div');
        ghost.className = 'ld-ghost';
        ghost.setAttribute('aria-hidden', 'true');
        ghost.style.left = `${positions[i].x + 22}px`;
        ghost.style.top = `${positions[i].y + 22}px`;
        const tag = doc.createElement('span');
        tag.textContent = node.ghostWord;
        ghost.append(tag);
        world.append(ghost);
      }
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'ld-node';
      btn.dataset.ldNode = String(i);
      btn.style.left = `${positions[i].x}px`;
      btn.style.top = `${positions[i].y}px`;
      btn.setAttribute('aria-label', `Chapter ${node.n}: ${node.title}`);
      const meta = [KIND_LABEL[node.kind] || KIND_LABEL.beat, node.rowLabel,
        node.mergedTitles?.length ? `+${node.mergedTitles.length} chapters` : '']
        .filter(Boolean).join(' · ');
      btn.innerHTML = `<span class="ld-node-num">CH ${pad2(node.n)}/${pad2(total)}</span>`
        + '<span class="ld-node-title"></span>'
        + `<span class="ld-node-meta"></span>`;
      btn.querySelector('.ld-node-title').textContent = node.title;
      btn.querySelector('.ld-node-meta').textContent = meta;
      btn.addEventListener('click', () => { if (!dragMoved) select(i, { camera: true }); });
      world.append(btn);
    });
    syncSelection();
  }
  const dots = nodes.map((node, i) => {
    const dot = doc.createElement('button');
    dot.type = 'button';
    dot.className = 'ld-dot';
    dot.textContent = String(node.n);
    dot.setAttribute('aria-label', `Chapter ${node.n}: ${node.title}`);
    dot.addEventListener('click', () => select(i, { camera: true }));
    minimap.append(dot);
    return dot;
  });

  // Camera: scale floors at 0.8 (14px world type -> 11.2px floor).
  const cam = { x: 0, y: 0, s: 0.95 };
  let selected = 0;
  let dragMoved = false;
  function applyCam(animate = false) {
    const vw = viewport.clientWidth; const vh = viewport.clientHeight;
    cam.s = Math.min(2, viewport.clientWidth / NODE_W, Math.max(0.8, cam.s));
    // Loose bounds: every node (incl. first/last, top/bottom zigzag)
    // must be centreable — the old 24/12 clamps left edge nodes
    // off-centre and clipped on phone (25 Dec).
    cam.x = Math.min(vw - 80, Math.max(80 - worldW * cam.s, cam.x));
    cam.y = Math.min(vh - 60, Math.max(60 - WORLD_H * cam.s, cam.y));
    viewport.scrollLeft = 0; viewport.scrollTop = 0;
    world.classList.toggle('is-animating', animate && !motionOff());
    world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.s})`;
    root.dataset.ldScale = cam.s.toFixed(3);
  }
  function cameraTo(i, animate = true) {
    const p = positions[i];
    cam.x = viewport.clientWidth / 2 - (p.x + NODE_W / 2) * cam.s;
    cam.y = viewport.clientHeight / 2 - (p.y + NODE_H / 2) * cam.s;
    applyCam(animate);
  }
  function resetCamera(animate = true) {
    cam.s = window.innerWidth < 640 ? 0.95 : 0.9;
    cameraTo(selected, animate);
  }
  // Toolbar/keyboard zoom centres the SELECTED node (viewport-centre
  // zoom centred whatever happened to be mid-screen, not the detail
  // card's chapter — live defect). Pinch/wheel keep pointer centre.
  function zoomSelected(factor) {
    const p = positions[selected];
    zoomBy(factor, cam.x + (p.x + NODE_W / 2) * cam.s,
      cam.y + (p.y + NODE_H / 2) * cam.s);
    cameraTo(selected);
  }
  function zoomBy(factor, cx, cy) {
    const rect = viewport.getBoundingClientRect();
    const px = cx ?? rect.width / 2; const py = cy ?? rect.height / 2;
    const next = Math.min(2, viewport.clientWidth / NODE_W, Math.max(0.8, cam.s * factor));
    cam.x = px - ((px - cam.x) / cam.s) * next;
    cam.y = py - ((py - cam.y) / cam.s) * next;
    cam.s = next;
    applyCam(false);
  }

  function syncSelection() {
    $$(world, '.ld-node').forEach((el, i) => {
      el.classList.toggle('is-selected', i === selected);
      if (i === selected) el.setAttribute('aria-current', 'true');
      else el.removeAttribute('aria-current');
    });
    dots.forEach((dot, i) => {
      dot.classList.toggle('is-selected', i === selected);
      if (i === selected) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
  }

  let countRaf = 0;
  function countUp() {
    cancelAnimationFrame(countRaf);
    const els = $$(card, '.ld-num');
    if (!els.length) return;
    if (motionOff()) { els.forEach((el) => { el.textContent = el.dataset.display; }); return; }
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 700);
      const eased = 1 - (1 - t) ** 3;
      for (const el of els) {
        const value = Number(el.dataset.value) || 0;
        const display = el.dataset.display || '';
        if (t >= 1) { el.textContent = display; continue; }
        const decimals = (display.match(/\.(\d+)/) || [])[1]?.length || 0;
        const num = (value * eased).toLocaleString('en-IN', {
          minimumFractionDigits: decimals, maximumFractionDigits: decimals,
        });
        el.textContent = display.replace(/[\d,]+(?:\.\d+)?/, num);
      }
      if (t < 1) countRaf = requestAnimationFrame(tick);
    };
    countRaf = requestAnimationFrame(tick);
  }

  function status(text) {
    const el = card.querySelector('.ld-status');
    if (el) el.textContent = text;
  }
  function renderCard() {
    const node = nodes[selected];
    card.replaceChildren();
    const kicker = doc.createElement('p');
    kicker.className = 'ld-card-kicker';
    kicker.textContent = `Chapter ${pad2(node.n)}/${pad2(total)} · ${KIND_LABEL[node.kind] || KIND_LABEL.beat}`;
    const title = doc.createElement('p');
    title.className = 'ld-card-title';
    title.textContent = node.title;
    card.append(kicker, title);
    const cloneOk = node.artifact && node.kind !== 'numbers' && node.kind !== 'beat'
      && node.artifact.querySelectorAll('*').length <= 4000;
    if (cloneOk) {
      const wrap = doc.createElement('div');
      wrap.className = 'ld-card-artifact';
      wrap.append(sanitizeClone(node.artifact));
      card.append(wrap);
    } else if (node.sentence) {
      const p = doc.createElement('p');
      p.className = 'ld-card-sentence';
      p.textContent = node.sentence;
      card.append(p);
    }
    if (node.mergedTitles?.length) {
      const ul = doc.createElement('ul');
      ul.className = 'ld-merged';
      for (const t of node.mergedTitles) {
        const li = doc.createElement('li');
        li.textContent = t;
        ul.append(li);
      }
      card.append(ul);
    }
    if (node.numbers.length) {
      const nums = doc.createElement('div');
      nums.className = 'ld-card-nums';
      for (const num of node.numbers) {
        const p = doc.createElement('p');
        const strong = doc.createElement('span');
        strong.className = 'ld-num';
        strong.dataset.value = String(num.value);
        strong.dataset.display = num.display;
        strong.textContent = num.display;
        const label = doc.createElement('span');
        label.className = 'ld-num-label';
        label.textContent = 'from this chapter';
        p.append(strong, label);
        nums.append(p);
      }
      card.append(nums);
    }
    const actions = doc.createElement('div');
    actions.className = 'ld-card-actions';
    const mkBtn = (label, fn) => {
      const b = doc.createElement('button');
      b.type = 'button'; b.textContent = label;
      b.addEventListener('click', fn);
      actions.append(b);
      return b;
    };
    if (node.codeText) {
      mkBtn('Copy code', () => {
        clipboardWrite(node.codeText)
          .then(() => status('Code copied')).catch(() => status('Copy unavailable'));
      });
    }
    if (node.numbers.length || node.codeText) {
      mkBtn('Run (simulated)', () => {
        root.classList.add('is-running');
        countUp();
        status('Simulated run — numbers are this chapter’s own, nothing executed.');
        setTimeout(() => root.classList.remove('is-running'), motionOff() ? 0 : 1000);
      });
    }
    mkBtn('Share chapter', () => {
      const chapter = effectiveChapter();
      const url = `${window.location.origin}${window.location.pathname}`
        + `?diagram=1&chapter=${chapter}#chapter-${chapter}`;
      clipboardWrite(url)
        .then(() => status('Chapter link copied')).catch(() => status(url));
    });
    const read = doc.createElement('a');
    read.href = chapterOverride ? `#chapter-${chapterOverride}` : node.anchor;
    read.textContent = 'Read chapter';
    read.addEventListener('click', (event) => {
      // Read chapter: close the diagram and land on the chapter in
      // Read. preventDefault keeps the hashchange path (which would
      // re-enter through the controller) out of it; the href stays
      // as the no-handler fallback anchor.
      event.preventDefault();
      const chapter = effectiveChapter();
      const target = doc.querySelector(`[data-auto-story-heading="${chapter}"]`)
        || $$(doc, '.deh-scrolly .ds-chapter')[chapter - 1]
        || doc.getElementById((node.anchor || '').replace(/^#/, ''))
        || doc.getElementById(`chapter-${chapter}`);
      api.close();
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('mode');
        url.searchParams.delete('diagram');
        url.searchParams.set('chapter', String(chapter));
        url.hash = `chapter-${chapter}`;
        window.history.replaceState(null, '', url);
      } catch { /* file:// */ }
      doc.dispatchEvent(new CustomEvent('deh-chapter-change', {
        detail: { chapter, source: 'diagram', explicit: true },
      }));
      if (!target?.isConnected) return;
      const land = () => {
        const top = target.getBoundingClientRect().top;
        if (Math.abs(top - 96) <= 10) return;
        window.scrollTo({
          top: Math.max(0, Math.round(top + window.scrollY - 96)),
          behavior: 'instant',
        });
      };
      const far = Math.abs(target.getBoundingClientRect().top) > window.innerHeight * 1.2;
      if (motionOff() || far) {
        land();
        requestAnimationFrame(land); // host collapse may shift layout
      } else {
        window.scrollTo({
          top: Math.max(0, Math.round(
            target.getBoundingClientRect().top + window.scrollY - 96)),
          behavior: 'smooth',
        });
      }
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });
    actions.append(read);
    card.append(actions);
    const st = doc.createElement('p');
    st.className = 'ld-status';
    st.setAttribute('role', 'status');
    card.append(st);
    countUp();
  }
  // Merged tail: opening/syncing at a chapter past the cap keeps
  // that chapter as the effective (URL/share/sync) chapter even
  // though the selected node is the merged last node.
  let chapterOverride = null;
  const effectiveChapter = () => Math.min(total, Math.max(1, chapterOverride || nodes[selected].n));
  function select(i, { camera = true, chapter = null, silent = false } = {}) {
    selected = Math.min(nodes.length - 1, Math.max(0, i));
    const ch = Number(chapter);
    chapterOverride = Number.isFinite(ch) && ch > nodes[selected].n
      && nodes[selected].mergedTitles?.length
      ? Math.min(total, Math.floor(ch)) : null;
    syncSelection();
    renderCard();
    if (camera) cameraTo(selected);
    if (api.open && !silent) {
      syncUrl(true);
      doc.dispatchEvent(new CustomEvent('deh-chapter-change', {
        detail: { chapter: effectiveChapter(), source: 'diagram', explicit: true },
      }));
    }
  }
  // External chapter changes -> diagram: EXPLICIT only (dot nav /
  // Read-chapter landings). Prose scroll sweeps are non-explicit
  // and must never move an explicit diagram selection — nearest
  // chapter is used only to choose the chapter at initial open.
  // Applied silently (camera only, no page scroll, no re-dispatch).
  const onChapterChange = (e) => {
    if (!api.open || e.detail?.source === 'diagram' || !e.detail?.explicit) return;
    const ch = Number(e.detail?.chapter);
    if (!Number.isFinite(ch) || ch < 1) return;
    select(Math.floor(ch) - 1, { chapter: ch, silent: true });
    syncUrl(true);
  };
  doc.addEventListener('deh-chapter-change', onChapterChange);
  // URL is state, canonical and mode-free: open/select write
  // ?diagram=1&chapter=N#chapter-N; close removes diagram, any
  // legacy mode, the chapter param and a #chapter-N hash, so no
  // residue survives Close/Esc/toggle-off/Read. (The explicit
  // "Read chapter" action re-writes its landing after close.)
  // replaceState: no hashchange, so deeplink landing never
  // re-fires from our own writes.
  function syncUrl(open) {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('mode');
      if (open) {
        url.searchParams.set('diagram', '1');
        url.searchParams.set('chapter', String(effectiveChapter()));
        url.hash = `chapter-${effectiveChapter()}`;
      } else {
        url.searchParams.delete('diagram');
        url.searchParams.delete('chapter');
        if (/^#chapter-\d+$/.test(url.hash)) url.hash = '';
      }
      window.history.replaceState(null, '', url);
    } catch { /* file:// */ }
  }

  // Replay: steps nodes with camera follow; stops AT the last node
  // and resets its label (mock edge bug: replay ran past the end /
  // stayed armed). Pressing again restarts from chapter 1.
  let replayTimer = 0;
  function stopReplay() {
    clearInterval(replayTimer); replayTimer = 0;
    replayBtn.textContent = '▶ Replay';
    replayBtn.setAttribute('aria-pressed', 'false');
  }
  function toggleReplay() {
    if (replayTimer) { stopReplay(); return; }
    if (selected >= nodes.length - 1) select(0);
    replayBtn.textContent = '■ Stop';
    replayBtn.setAttribute('aria-pressed', 'true');
    replayTimer = setInterval(() => {
      if (selected >= nodes.length - 1) { stopReplay(); return; }
      select(selected + 1);
      if (selected >= nodes.length - 1) stopReplay();
    }, motionOff() ? 900 : 1500);
  }
  replayBtn.addEventListener('click', toggleReplay);
  root.querySelector('[data-ld-zoom-in]').addEventListener('click', () => zoomSelected(1.2));
  root.querySelector('[data-ld-zoom-out]').addEventListener('click', () => zoomSelected(1 / 1.2));
  root.querySelector('[data-ld-reset]').addEventListener('click', () => resetCamera());
  root.querySelector('[data-ld-close]').addEventListener('click', () => api.close());

  // Pan (horizontal drag; vertical touch scrolls the page via
  // touch-action:pan-y and arrives as pointercancel) + pinch zoom.
  const pointers = new Map();
  let pinchDist = 0;
  viewport.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
    dragMoved = false;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    }
    // No capture yet: capturing on pointerdown retargets the click
    // to the viewport and node taps never fire (desktop defect).
  });
  viewport.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x; const dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { ...prev, x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const rect = viewport.getBoundingClientRect();
      if (pinchDist > 0) zoomBy(dist / pinchDist, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top);
      pinchDist = dist;
      dragMoved = true;
      return;
    }
    if (Math.hypot(e.clientX - prev.sx, e.clientY - prev.sy) > 6) {
      if (!dragMoved) viewport.setPointerCapture?.(e.pointerId);
      dragMoved = true;
    }
    if (dragMoved) {
      viewport.classList.add('is-panning');
      cam.x += dx;
      // Mouse/pen pan both axes; touch vertical is page scroll.
      if (e.pointerType !== 'touch') cam.y += dy;
      applyCam(false);
    }
  });
  const endPointer = (e) => {
    pointers.delete(e.pointerId);
    if (!pointers.size) {
      viewport.classList.remove('is-panning');
      setTimeout(() => { dragMoved = false; }, 0);
    }
  };
  viewport.addEventListener('pointerup', endPointer);
  viewport.addEventListener('pointercancel', endPointer);
  viewport.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return; // plain wheel = page scroll
    e.preventDefault();
    const rect = viewport.getBoundingClientRect();
    zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - rect.left, e.clientY - rect.top);
  }, { passive: false });

  viewport.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'ArrowRight') { e.preventDefault(); select(selected + 1); }
    else if (k === 'ArrowLeft') { e.preventDefault(); select(selected - 1); }
    else if (k === 'ArrowDown') { e.preventDefault(); cam.y -= 48; applyCam(true); }
    else if (k === 'ArrowUp') { e.preventDefault(); cam.y += 48; applyCam(true); }
    else if (k === '+' || k === '=') { e.preventDefault(); zoomSelected(1.2); }
    else if (k === '-' || k === '_') { e.preventDefault(); zoomSelected(1 / 1.2); }
    else if (k === '0') { e.preventDefault(); resetCamera(); }
  });
  // Esc closes the diagram: capture phase + stopPropagation keeps
  // controller/scrolly bubble handlers from also acting on it.
  const onEsc = (e) => {
    if (e.key !== 'Escape' || !api.open) return;
    // Zoom modal is topmost: do NOT stopPropagation — the zoom's
    // own bubble-phase Esc handler (controller / ScrollyStory)
    // closes zoom only and the diagram stays open.
    if (doc.querySelector('.auto-story-zoom, .ds-overlay')) return;
    e.stopPropagation();
    api.close();
  };
  window.addEventListener('keydown', onEsc, true);
  const onResize = () => { if (api.open) { layout(); cameraTo(selected, false); } };
  window.addEventListener('resize', onResize, { passive: true });

  let invoker = null;
  // Place preservation when the host sits above the viewport
  // (opened deep in the article): compensate the layout shift on
  // the first chapter heading at/below the viewport top.
  const captureAnchor = () => {
    if (host.getBoundingClientRect().top >= 0) return null;
    for (const el of $$(doc, '[data-auto-story-heading], .ds-chapter')) {
      const top = el.getBoundingClientRect().top;
      if (top >= 0) return { el, top };
    }
    return null;
  };
  const restoreAnchor = (anchor) => {
    if (!anchor?.el.isConnected) return;
    const delta = anchor.el.getBoundingClientRect().top - anchor.top;
    if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
  };
  // Close anchor: first chapter heading BELOW the host. Closing
  // collapses ~host-height above it; without compensation that
  // content jumps up by the host height. Compensate ONLY when
  // the host top is above the viewport (reader deep in prose,
  // mode bar offscreen): the below-host content is the visible
  // place to keep. When the host top is in view the reader just
  // tapped Read/Diagram at the mode bar — the bar is the place,
  // it must not move; compensating toward a heading thousands
  // of px below the fold scrolls the page up (clamped at 0) and
  // throws the bar offscreen for only partial heading keeping.
  // Below-host content collapsing up into view is the visible,
  // expected motion there.
  const captureCloseAnchor = () => {
    const hostRect = host.getBoundingClientRect();
    for (const el of $$(doc, '[data-auto-story-heading], .ds-chapter')) {
      const top = el.getBoundingClientRect().top;
      if (top < hostRect.bottom - 2) continue;
      if (hostRect.top < 0) return { el, top };
      return null;
    }
    return null;
  };
  const api = {
    host, open: false,
    openAt(chapter, land = false, invokerEl = null) {
      if (invokerEl) invoker = invokerEl;
      const anchor = api.open || land ? null : captureAnchor();
      host.hidden = false;
      host.classList.add('is-open');
      api.open = true;
      layout();
      const target = Math.min(total, Number(chapter));
      const valid = Number.isFinite(target) && target >= 1;
      const idx = valid
        ? Math.min(nodes.length - 1, Math.floor(target) - 1) : selected;
      cam.s = window.innerWidth < 640 ? 0.95 : 0.9;
      select(idx, { camera: false, chapter: valid ? target : null });
      cameraTo(idx, false);
      syncToggles(true, false); // select() already wrote the URL
      restoreAnchor(anchor);
      // Only a deeplink land scrolls the diagram into view; a
      // manual open deep in the article preserves the reader's
      // place (anchor compensation above), never yanks to the top.
      if (land) {
        let cancelled = false;
        const onGesture = () => { cancelled = true; };
        window.addEventListener('wheel', onGesture, { passive: true, once: true });
        window.addEventListener('touchmove', onGesture, { passive: true, once: true });
        const landDiagram = () => {
          if (!cancelled && api.open) {
            host.scrollIntoView({ block: 'start', behavior: 'instant' });
          }
        };
        landDiagram();
        requestAnimationFrame(landDiagram);
        [350, 900, 1800].forEach((d) => setTimeout(landDiagram, d));
        setTimeout(() => {
          window.removeEventListener('wheel', onGesture);
          window.removeEventListener('touchmove', onGesture);
        }, 2000);
      }
    },
    close() {
      // Idempotent resync: a Close/Esc after any pressed/boot desync
      // must still clear fill/aria/URL, never early-return stuck on.
      if (!api.open) { syncToggles(false); return; }
      const anchor = captureCloseAnchor();
      stopReplay();
      api.open = false;
      host.classList.remove('is-open');
      host.hidden = true;
      syncToggles(false);
      restoreAnchor(anchor);
      const back = invoker?.isConnected && invoker.getClientRects().length
        ? invoker
        : $$(doc, '[data-living-diagram-toggle]').find((b) => b.getClientRects().length);
      back?.focus({ preventScroll: true });
    },
    destroy() {
      stopReplay();
      cancelAnimationFrame(countRaf);
      window.removeEventListener('keydown', onEsc, true);
      window.removeEventListener('resize', onResize);
      doc.removeEventListener('deh-chapter-change', onChapterChange);
      host.replaceChildren();
      host.classList.remove('is-open');
      host.hidden = true;
      doc.documentElement.classList.remove('deh-boot-diagram');
      syncToggles(false, false);
    },
  };
  function syncToggles(on, url = true) {
    for (const btn of $$(doc, '[data-living-diagram-toggle]')) {
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', String(on));
    }
    // Exactly one pressed: Read is the inverse of Diagram.
    for (const btn of $$(doc, '[data-auto-mode="read"]')) {
      btn.classList.toggle('is-on', !on);
      btn.setAttribute('aria-pressed', String(!on));
    }
    // Stacking contract: body.deh-diagram-open lets CSS keep any
    // pinned chrome from overlapping the diagram toolbar/canvas/
    // selected node or the mode buttons on phone.
    doc.body.classList.toggle('deh-diagram-open', on);
    // Boot class fills the toggle pre-engine; it must follow the
    // real open state or the button stays filled after close.
    doc.documentElement.classList.toggle('deh-boot-diagram', on);
    if (url) syncUrl(on);
    doc.dispatchEvent(new CustomEvent('deh-living-diagram', { detail: { open: on, host } }));
  }
  layout();
  select(0, { camera: false });
  return api;
}

export default toggleLivingDiagram;
