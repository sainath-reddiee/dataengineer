// Focus Reader (Concept D, owner pick 26 Dec 2026): book measure,
// bottom status (% · chapter · min left), chapter drawer, Aa
// settings (size/typeface/spacing/measure/page incl. sepia),
// Focus hides chrome. Mounts once in App on article/detail
// routes; reads chapters from the rendered H2 spine so every
// detail type inherits with zero per-template work. Magazine
// identity, Read/Diagram, newsletter and guest chip untouched.
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { applyTheme } from '@/hooks/useTheme';

const DETAIL_RE = /^\/(articles|how-to|compare|concepts|glossary|cheatsheets|errors|reference|guides|announcements)\/[^/]+\/?$/;
const STORE_KEY = 'deh-focus-reader';
const DEFAULTS = { fs: 19, face: 'serif', lh: 1.78, measure: '64ch', page: 'site' };

function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORE_KEY) || '{}') };
  } catch { return { ...DEFAULTS }; }
}

function chapterHeadings() {
  const scope = document.querySelector('.article-content, .article-body, main article, main');
  if (!scope) return [];
  return [...scope.querySelectorAll('h2')]
    .filter((h) => h.textContent.trim().length > 2 && h.getClientRects().length)
    .filter((h) => !/^(faq|frequently asked|related|keep exploring|next step|about the author)/i
      .test(h.textContent.trim()));
}

export default function FocusReader() {
  const { pathname } = useLocation();
  const isDetail = DETAIL_RE.test(pathname);
  const [settings, setSettings] = useState(loadSettings);
  const [drawer, setDrawer] = useState(false);
  const [aa, setAa] = useState(false);
  const [focus, setFocus] = useState(false);
  const [chapters, setChapters] = useState([]);
  const [title, setTitle] = useState('');
  const [progress, setProgress] = useState({ pct: 0, chapter: 0, minLeft: 0 });
  const headingsRef = useRef([]);
  const wordsRef = useRef(0);

  // Apply settings as CSS vars + page theme. Sepia is a reader
  // page, not a site theme: it tints the article surface only
  // via html.deh-reader-sepia (dark site theme wins if chosen).
  useEffect(() => {
    if (!isDetail) return undefined;
    const root = document.documentElement;
    root.style.setProperty('--deh-reader-fs', `${settings.fs}px`);
    root.style.setProperty('--deh-reader-lh', String(settings.lh));
    root.style.setProperty('--deh-reader-measure', settings.measure);
    root.classList.toggle('deh-reader-sans', settings.face === 'sans');
    root.classList.toggle('deh-reader-sepia', settings.page === 'sepia');
    // Page default 'site': never clobber the site theme. Only an
    // explicit reader choice touches dark, synced to deh-theme.
    if (settings.page === 'dark' || settings.page === 'light') {
      // applyTheme (not a bare class toggle) so theme-color meta,
      // color-scheme, static toggle aria and ThemeToggle instances
      // all follow the reader page choice.
      try { localStorage.setItem('deh-theme', settings.page); } catch { /* private */ }
      if (root.classList.contains('dark') !== (settings.page === 'dark')) {
        applyTheme(settings.page);
      }
    }
    try { localStorage.setItem(STORE_KEY, JSON.stringify(settings)); } catch { /* private */ }
    return () => {
      root.classList.remove('deh-reader-sans', 'deh-reader-sepia');
    };
  }, [settings, isDetail]);

  useEffect(() => {
    document.body.classList.toggle('deh-focus', focus && isDetail);
    return () => document.body.classList.remove('deh-focus');
  }, [focus, isDetail]);

  // Chapters + progress, resilient to hydration body swaps.
  useEffect(() => { setDrawer(false); setAa(false); setFocus(false); }, [pathname]);
  useEffect(() => {
    if (!isDetail) return undefined;
    let raf = 0;
    let lastScanKey = '';
    const scan = () => {
      const heads = chapterHeadings();
      const texts = heads.map((h) => h.textContent.replace(/\s+/g, ' ').trim()
        .replace(/^Chapter \d+(?: of \d+)?\s*/i, ''));
      const key = texts.join('|');
      headingsRef.current = heads;
      wordsRef.current = (document.querySelector('.article-content, main')?.textContent || '').split(/\s+/).length;
      if (key === lastScanKey) return;
      lastScanKey = key;
      setChapters(texts);
      setTitle(document.querySelector('h1')?.textContent.replace(/\s+/g, ' ').trim() || '');
    };
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
      const heads = headingsRef.current;
      let cur = 0;
      heads.forEach((h, i) => { if (h.getBoundingClientRect().top < innerHeight * 0.4) cur = i; });
      const words = wordsRef.current;
      const mins = Math.max(1, Math.round(words / 210));
      const next = {
        pct: Math.round(p * 100),
        chapter: cur,
        minLeft: p >= 0.99 ? 0 : Math.max(1, Math.round(mins * (1 - p))),
      };
      setProgress((prev) => (prev.pct === next.pct
        && prev.chapter === next.chapter && prev.minLeft === next.minLeft ? prev : next));
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(update); };
    scan(); update();
    // Debounced, and ignore our own reader chrome mutations —
    // scanning on every DOM change thrashes long suites/pages.
    let moTimer = 0;
    const mo = new MutationObserver((records) => {
      const external = records.some((r) => !r.target.closest?.(
        '.deh-reader-status,.deh-reader-drawer,.deh-reader-aa'));
      if (!external) return;
      clearTimeout(moTimer);
      moTimer = setTimeout(() => { scan(); queue(); }, 350);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    const onKey = (e) => {
      if (e.key === 'Escape') { setDrawer(false); setAa(false); setFocus(false); }
    };
    addEventListener('keydown', onKey);
    return () => {
      mo.disconnect();
      removeEventListener('scroll', queue);
      removeEventListener('resize', queue);
      removeEventListener('keydown', onKey);
      cancelAnimationFrame(raf);
    };
  }, [isDetail, pathname]);

  if (!isDetail) return null;

  const seg = (key, options) => (
    <div className="deh-reader-seg" role="group">
      {options.map(([value, label]) => (
        <button key={String(value)} type="button"
          aria-pressed={settings[key] === value}
          onClick={() => setSettings((s) => ({ ...s, [key]: value }))}>{label}</button>
      ))}
    </div>
  );

  return (
    <>
      {drawer && (
        <button type="button" className="deh-reader-scrim" aria-label="Close chapters"
          onClick={() => setDrawer(false)} />
      )}
      <aside className={`deh-reader-drawer${drawer ? ' is-open' : ''}`}
        aria-label="Chapters" aria-hidden={!drawer}>
        <div className="deh-reader-drawer-head">
          <span className="deh-reader-kicker">Contents</span>
          <p className="deh-reader-drawer-title">{title}</p>
          <p className="deh-reader-drawer-meta">
            {chapters.length} chapters · {progress.pct}% read
            {progress.minLeft ? ` · ~${progress.minLeft} min left` : ' · Finished'}
          </p>
          <button type="button" className="deh-reader-close" aria-label="Close chapters"
            onClick={() => setDrawer(false)}>✕</button>
        </div>
        <nav className="deh-reader-toc">
          {chapters.map((text, i) => (
            <button key={`${i}-${text}`} type="button"
              className={`${i === progress.chapter ? 'is-current' : ''}${i < progress.chapter ? ' is-done' : ''}`}
              onClick={() => {
                setDrawer(false);
                headingsRef.current[i]?.scrollIntoView({
                  behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                });
              }}>
              <span className="deh-reader-toc-n">{String(i + 1).padStart(2, '0')}{i < progress.chapter ? ' ✓' : ''}</span>
              <span>{text}</span>
            </button>
          ))}
          {chapters.length === 0 && <p className="deh-reader-empty">No chapters on this page.</p>}
        </nav>
      </aside>

      {aa && (
        <button type="button" className="deh-reader-scrim" aria-label="Close reading settings"
          onClick={() => setAa(false)} />
      )}
      {aa && (
        <section className="deh-reader-aa" aria-label="Reading settings">
          <h3>Reading settings</h3>
          <button type="button" className="deh-reader-close deh-reader-aa-close" aria-label="Close reading settings"
            onClick={() => setAa(false)}>✕</button>
          <div className="deh-reader-row"><span>Font size</span>
            {seg('fs', [[17, 'A−'], [19, 'A'], [21, 'A+'], [23, 'A++']])}</div>
          <div className="deh-reader-row"><span>Typeface</span>
            {seg('face', [['serif', 'Serif'], ['sans', 'Sans']])}</div>
          <div className="deh-reader-row"><span>Line spacing</span>
            {seg('lh', [[1.6, 'Tight'], [1.78, 'Calm'], [1.95, 'Airy']])}</div>
          <div className="deh-reader-row"><span>Measure</span>
            {seg('measure', [['56ch', 'Narrow'], ['64ch', 'Book'], ['74ch', 'Wide']])}</div>
          <div className="deh-reader-row"><span>Page</span>
            <div className="deh-reader-swatches">
              {[['light', 'Light page'], ['sepia', 'Sepia page'], ['dark', 'Dark page']]
                .map(([value, label]) => (
                  <button key={value} type="button" aria-label={label}
                    className={`deh-reader-sw is-${value}`}
                    aria-pressed={settings.page === value}
                    onClick={() => setSettings((s) => ({ ...s, page: value }))} />
                ))}
            </div></div>
          <p className="deh-reader-note">Applies instantly, saved on this device.</p>
        </section>
      )}

      <footer className="deh-reader-status" aria-label="Reading progress">
        <button type="button" className="deh-reader-chip"
          aria-label="Open chapters" aria-expanded={drawer}
          onClick={() => { setDrawer((d) => !d); setAa(false); }}>☰<span className="deh-reader-chip-long"> Chapters</span></button>
        <span className="deh-reader-pct">{progress.pct}%</span>
        <div className="deh-reader-track" role="slider" aria-label="Reading progress"
          aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress.pct} tabIndex="0"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const p = (e.clientX - r.left) / r.width;
            scrollTo({
              top: p * (document.documentElement.scrollHeight - innerHeight),
              behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
            });
          }}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
            e.preventDefault();
            scrollBy({ top: (e.key === 'ArrowRight' ? 1 : -1) * innerHeight * 0.9 });
          }}>
          <span style={{ width: `${progress.pct}%` }} />
        </div>
        <span className="deh-reader-where">
          {chapters.length
            ? `Chapter ${progress.chapter + 1} of ${chapters.length} · ${chapters[progress.chapter] || ''}`
            : ''}
        </span>
        <span className="deh-reader-left">
          {progress.minLeft ? `~${progress.minLeft} min left` : 'Finished ✓'}
        </span>
        <button type="button" className="deh-reader-chip" aria-label="Reading settings"
          aria-expanded={aa}
          onClick={() => { setAa((a) => !a); setDrawer(false); }}>Aa</button>
        <button type="button" className="deh-reader-chip" aria-pressed={focus}
          onClick={() => setFocus((f) => !f)}>Focus</button>
      </footer>

      {focus && (
        <button type="button" className="deh-reader-exit-focus"
          onClick={() => setFocus(false)}>Exit focus ✕</button>
      )}
    </>
  );
}
