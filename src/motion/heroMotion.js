// src/motion/heroMotion.js - hero cinema sync + ambient packets +
// card stagger (mixed-final Layer A, 24 Dec 2026).
//
// Route-split: imported by Hero.jsx, which only HomePage renders,
// so this ships in the lazy HomePage chunk and nowhere else.
//
// Cinema arming lives in the index.html head script (pre-paint,
// home path only, once per session: sessionStorage
// deh_hero_cinema_v1, never under reduced motion). It stamps
// window.__dehHeroCinemaAt and adds html.deh-hero-cinema; the CSS
// animations run on the static shell with no JS. When React
// replaces the shell, syncCinema() (called from a layout effect,
// before paint) publishes the elapsed time as --deh-hc-offset so
// the React hero joins the same timeline instead of replaying.
// SPA arrival home (no head-script arm): arm here, pre-paint,
// under the same session cap.
//
// Packets: 10 desktop / 6 mobile (<640px), traverse ~24-40s, peak
// opacity 0.5 at the edges damped to ~0.14 behind the headline.
// rAF runs only while the hero is on screen and the tab visible.
// Never built under reduced motion. Magnetic drift on the cards is
// the existing [data-magnetic] system (motion/ambient.js +
// ambient.css); this module only adds the stagger reveal and hands
// the transform back when it finishes.

const SESSION_KEY = 'deh_hero_cinema_v1';
const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function sessionSeen() {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) != null;
  } catch {
    return true; // storage unavailable: never arm, final state wins
  }
}

function markSession() {
  try {
    window.sessionStorage.setItem(SESSION_KEY, String(Date.now()));
  } catch {
    /* cap best-effort; arming already decided */
  }
}

// Arm (SPA arrival) or sync (direct landing) the cinema timeline.
// Must run before the React hero paints: Hero calls this from a
// layout effect.
function syncCinema() {
  const html = document.documentElement;
  if (reducedMotion()) {
    html.classList.remove('deh-hero-cinema');
    return;
  }
  if (!html.classList.contains('deh-hero-cinema')) {
    if (sessionSeen()) return; // already played this session
    markSession();
    window.__dehHeroCinemaAt = performance.now();
    html.classList.add('deh-hero-cinema');
  }
  const startedAt =
    typeof window.__dehHeroCinemaAt === 'number'
      ? window.__dehHeroCinemaAt
      : performance.now();
  const elapsed = Math.max(0, Math.round(performance.now() - startedAt));
  html.style.setProperty('--deh-hc-offset', `${elapsed}ms`);
}

function initPackets(hero) {
  const layer = hero.querySelector('.deh-hc-packets');
  const paths = [...hero.querySelectorAll('.deh-hc-curves path')];
  if (!layer || paths.length === 0 || layer.dataset.dehHcInit) return () => {};
  layer.dataset.dehHcInit = '1';

  let packets = [];
  let rafId = 0;
  let heroVisible = true;
  let lastT = 0;
  let heroW = 1;
  let heroH = 1;
  let resizeTimer = 0;

  const count = () => (window.innerWidth < 640 ? 6 : 10);

  function build() {
    layer.textContent = '';
    packets = [];
    const rect = hero.getBoundingClientRect();
    heroW = rect.width || 1;
    heroH = rect.height || 1;
    for (let i = 0; i < count(); i += 1) {
      const el = document.createElement('div');
      el.className = `deh-hc-packet${i % 3 === 0 ? ' deh-hc-small' : ''}`;
      layer.appendChild(el);
      const path = paths[i % paths.length];
      packets.push({
        el,
        path,
        len: path.getTotalLength(),
        t: (i * 0.6180339887 + (i % 4) * 0.07) % 1,
        // Traverse ~24-40s: ambient air, not a busy loop.
        speed: 0.025 + (((i * 37) % 10) / 10) * 0.017,
      });
    }
  }

  function place() {
    const sx = heroW / 1200;
    const sy = heroH / 640;
    for (const pk of packets) {
      const pt = pk.path.getPointAtLength(pk.t * pk.len);
      const x = pt.x * sx;
      const y = pt.y * sy;
      const fade = Math.min(1, Math.min(pk.t, 1 - pk.t) / 0.08);
      // Damp inside the central headline ellipse: whisper behind it.
      const dx = (x / heroW - 0.5) / 0.3;
      const dy = (y / heroH - 0.52) / 0.34;
      const damp =
        0.28 + 0.72 * Math.min(1, Math.max(0, (dx * dx + dy * dy - 0.55) / 0.9));
      pk.el.style.transform = `translate3d(${(x - 3).toFixed(1)}px, ${(y - 3).toFixed(1)}px, 0)`;
      pk.el.style.opacity = (0.5 * fade * damp).toFixed(3);
    }
  }

  function loop(t) {
    rafId = 0;
    if (!heroVisible || document.hidden) return; // paused: zero work
    const dt = Math.min(50, t - (lastT || t)) / 1000;
    lastT = t;
    for (const pk of packets) {
      pk.t += pk.speed * dt;
      if (pk.t > 1) pk.t -= 1;
    }
    place();
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (!rafId && heroVisible && !document.hidden) {
      lastT = 0;
      rafId = requestAnimationFrame(loop);
    }
  }

  build();
  place();
  start();

  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        heroVisible = entries[0].isIntersecting;
        if (heroVisible) start();
      },
      { threshold: 0.02 }
    );
    io.observe(hero);
  }
  const onVisibility = () => {
    if (!document.hidden) start();
  };
  document.addEventListener('visibilitychange', onVisibility);
  const onResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      build();
      place();
      start();
    }, 180);
  };
  window.addEventListener('resize', onResize, { passive: true });

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    io?.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('resize', onResize);
    window.clearTimeout(resizeTimer);
    layer.textContent = '';
    delete layer.dataset.dehHcInit;
  };
}

// Card stagger: JS-armed only. Cards ship in final state; arming
// happens in the same layout effect as cinema sync, before paint,
// so nothing flashes. Once per card; classes are removed after the
// reveal so [data-magnetic] owns the transform again.
function initStagger() {
  const cards = [...document.querySelectorAll('[data-deh-stagger]')];
  if (cards.length === 0) return () => {};
  const timers = [];
  for (const card of cards) {
    const i = Number.parseInt(card.dataset.dehStagger, 10) || 0;
    card.style.setProperty('--deh-hc-i', String(Math.min(i, 5)));
    card.classList.add('deh-hc-armed');
  }
  const reveal = (card) => {
    if (card.classList.contains('deh-hc-in')) return;
    card.classList.add('deh-hc-in');
    const i = Number.parseInt(card.dataset.dehStagger, 10) || 0;
    timers.push(
      window.setTimeout(
        () => card.classList.remove('deh-hc-armed', 'deh-hc-in'),
        850 + Math.min(i, 5) * 110 + 60
      )
    );
  };
  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            reveal(entry.target);
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08 }
    );
    cards.forEach((card) => io.observe(card));
  } else {
    cards.forEach(reveal);
  }
  // Failsafe: nothing stays hidden if the observer misbehaves.
  timers.push(
    window.setTimeout(() => {
      for (const card of cards) {
        if (card.getBoundingClientRect().top < window.innerHeight) reveal(card);
      }
    }, 2600)
  );
  return () => {
    io?.disconnect();
    timers.forEach((t) => window.clearTimeout(t));
    for (const card of cards) {
      card.classList.remove('deh-hc-armed', 'deh-hc-in');
    }
  };
}

// Editorial Cinema: rule-draw reveals + lead parallax (JS-armed,
// transform/opacity only, IO once, failsafe, +-14px rAF passive).
function initCinemaSections() {
  const heads = [...document.querySelectorAll('[data-deh-reveal]')];
  heads.forEach((el) => el.classList.add('deh-rv-armed'));
  const reveal = (el) => el.classList.add('deh-rv-in');
  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { heads.forEach((h) => { if (h.getBoundingClientRect().top < window.innerHeight) reveal(h); }); io.unobserve(e.target); }
    }), { threshold: 0.12 });
    heads.forEach((el) => io.observe(el));
  } else heads.forEach(reveal);
  const timer = window.setTimeout(() => heads.forEach((el) => {
    if (el.getBoundingClientRect().top < window.innerHeight) reveal(el);
  }), 2600);
  const px = [...document.querySelectorAll('[data-deh-parallax]')];
  let raf = 0;
  const update = () => {
    raf = 0;
    const vh = window.innerHeight || 1;
    for (const el of px) {
      const r = el.getBoundingClientRect();
      const y = Math.max(-14, Math.min(14, -((r.top + r.height / 2 - vh / 2) / vh) * 28));
      el.style.setProperty('--deh-px', `${y.toFixed(1)}px`);
    }
  };
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
  if (px.length) {
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
  }
  return () => {
    io?.disconnect();
    window.clearTimeout(timer);
    if (raf) cancelAnimationFrame(raf);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    heads.forEach((el) => el.classList.remove('deh-rv-armed', 'deh-rv-in'));
    px.forEach((el) => el.style.removeProperty('--deh-px'));
  };
}

export function initHeroMotion(hero) {
  if (!hero || typeof window === 'undefined') return () => {};
  syncCinema();
  if (reducedMotion()) return () => {}; // instant final state, silently
  const stopPackets = initPackets(hero);
  const stopStagger = initStagger();
  const stopCinema = initCinemaSections();
  return () => {
    stopPackets();
    stopStagger();
    stopCinema();
  };
}

export default initHeroMotion;
