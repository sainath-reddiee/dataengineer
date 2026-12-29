// src/pages/PracticeHubPage.jsx
import { useMemo, useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { BookOpen, Boxes, Braces, Cable, Cloud, Code2, Database, Flame, Layers, Search, Link2, Check, ChevronDown, Sparkles, Table2, Workflow } from 'lucide-react';
import MetaTags from '@/components/SEO/MetaTags';
import Breadcrumbs from '@/components/SEO/Breadcrumbs';
import StreakBadge from '@/components/practice/StreakBadge';
import Newsletter from '@/components/Newsletter';
import FilterRail, { ActiveFilterChips } from '@/components/hybrid/FilterRail';
import { chipsFor, labelize, parseList, railGroups, railSearchInputClass, railSearchLabelClass, toggleValue, withList, withValue } from '@/lib/sectionsRevamp/facetState';
import { PRACTICE_TRACK_FACETS } from '@/data/sectionsRevamp/batch4Facets';
import { getAllQuizMeta, PRACTICE_TOTALS } from './practiceHubData';
import { prefetchQuiz } from '@/data/practice/loadTrack';
import { hubVisual } from '@/lib/hubVisuals';
import { useQuizStore } from '@/hooks/useQuizStore';
import { useStreak } from '@/hooks/useStreak';
import { useStoryLite } from '@/hooks/useStoryLite';
import { hubBreadcrumbs, getHubSchema, getFaqSchema } from '@/lib/practiceSeo';

// Categorized, anchored FAQ. `id` values are the URL fragment anchors.
const FAQ_CATEGORIES = [
  { id: 'general', label: 'General' },
  { id: 'scoring', label: 'Scoring & analysis' },
  { id: 'tracks', label: 'Tracks & content' },
  { id: 'account', label: 'Account & data' },
];

const FAQS = [
  // --- General ---
  {
    id: 'free',
    category: 'general',
    q: 'Are these practice tests free?',
    a: 'Yes — every practice test on Data Engineer Hub is completely free, with no signup required. Your progress is stored locally in your browser.',
  },
  {
    id: 'signup',
    category: 'general',
    q: 'Do I need to create an account?',
    a: 'No account is needed. Nothing is stored on our servers. Attempts, streaks, and best scores are kept in your browser\'s localStorage only.',
  },
  {
    id: 'mobile',
    category: 'general',
    q: 'Do practice tests work on mobile?',
    a: 'Yes. The quiz UI is responsive and works on phones and tablets. For long-form exam simulations, a larger screen (tablet or laptop) gives a more exam-realistic experience.',
  },
  {
    id: 'offline',
    category: 'general',
    q: 'Can I practice offline?',
    a: 'Once a quiz page has loaded, you can continue answering questions even if your network drops — the questions are included with the page. Your attempt will save to localStorage when you finish.',
  },

  // --- Scoring & analysis ---
  {
    id: 'scoring',
    category: 'scoring',
    q: 'How is my score calculated?',
    a: 'Each question contributes equally. Your score is the percentage of questions answered correctly in that attempt. Multi-select questions require all correct options selected (and no incorrect ones) to count as correct.',
  },
  {
    id: 'exam-match',
    category: 'scoring',
    q: 'How closely do these match the real certification exam?',
    a: 'For certification tracks, our questions are written to mirror the style, difficulty, and domain weighting of the official exam blueprint. Skill tracks (SQL, Python, Airflow, PySpark, Kafka, modeling) have no vendor exam and are scenario drills. Each question includes a detailed explanation and links to authoritative documentation. Expect the real exam to feel familiar in format but have its own question bank.',
  },
  {
    id: 'review',
    category: 'scoring',
    q: 'Can I review my past attempts?',
    a: 'Yes. All attempts are saved in your browser (localStorage). You can see your best score, most recent attempt date, and per-topic performance on each quiz page.',
  },
  {
    id: 'topic-breakdown',
    category: 'scoring',
    q: 'Do I see per-topic performance?',
    a: 'Yes. After finishing an attempt, the results screen breaks down your accuracy by topic/domain so you can see which areas to re-study. This is the fastest way to find your weak spots.',
  },
  {
    id: 'explanations',
    category: 'scoring',
    q: 'Do questions include explanations?',
    a: 'Yes. Every question has a detailed explanation of why the correct answer is correct — and usually why the common wrong answers are tempting. Links to official docs are provided where relevant.',
  },

  // --- Tracks & content ---
  {
    id: 'daily-challenge',
    category: 'tracks',
    q: 'Is there a daily challenge?',
    a: 'Practice every day to build a streak. Even one question per day keeps your streak alive. Your current streak and longest streak are shown at the top of the Practice hub.',
  },
  {
    id: 'which-exam',
    category: 'tracks',
    q: 'Which exams are covered?',
    a: 'Vendor-style tracks: SnowPro Core (COF-C02), SnowPro Specialty Gen AI (GES-C01), Databricks Data Engineer Associate, AWS Data Engineer Associate (DEA-C01), Microsoft Fabric Data Engineer (DP-700), Google Professional Data Engineer, and the dbt Analytics Engineering Certification. Skill tracks: Airflow, PySpark, Kafka, Python, SQL, and dimensional modeling. Questions are original scenarios, not exam dumps.',
  },
  {
    id: 'cheatsheets',
    category: 'tracks',
    q: 'Should I pair practice tests with the cheat sheets?',
    a: 'Yes. The Cheat Sheets section has reference material for every track. A typical flow: read the relevant cheat sheet → attempt a quiz → review explanations for missed questions → re-read the cheat sheet sections that came up.',
  },
  {
    id: 'interview-prep',
    category: 'tracks',
    q: 'What about interview prep (not certifications)?',
    a: 'For job-interview prep (not certification exams), use the Interview Prep Hub. It covers SQL, Snowflake, Databricks, AWS, Azure, dbt, Airflow, Python/PySpark, modeling, and system design with a 2-week study plan.',
  },

  // --- Account & data ---
  {
    id: 'reset',
    category: 'account',
    q: 'How do I reset my progress?',
    a: 'Clear your browser\'s site data for this domain (Settings → Privacy → Clear site data), or use your browser\'s devtools to remove the practice-related keys from localStorage. There is no server-side account to reset.',
  },
  {
    id: 'sync',
    category: 'account',
    q: 'Will my progress sync across devices?',
    a: 'No — because there is no account, your streak and history stay on the device you practice on. If you practice on a phone and a laptop, each device has its own progress.',
  },
  {
    id: 'share',
    category: 'account',
    q: 'Can I share my results?',
    a: 'Yes. The results page includes a share action that produces a link or shareable summary of your score. Shared results are static snapshots — they do not expose your local history.',
  },
  {
    id: 'privacy',
    category: 'account',
    q: 'Is any of my practice data sent to a server?',
    a: 'No practice content (attempts, scores, answers) is sent to our servers. The site uses standard analytics for page-level traffic, but your quiz interactions stay in your browser.',
  },
];

const PRACTICE_ICONS = {
  BookOpen,
  Boxes,
  Braces,
  Cable,
  Cloud,
  Code2,
  Database,
  Flame,
  Layers,
  Sparkles,
  Table2,
  Workflow,
};

const Icon = ({ name, className }) => {
  const Cmp = PRACTICE_ICONS[name] || BookOpen;
  return <Cmp className={className} />;
};

// FAQ item with accordion + anchor copy button
const FaqItem = ({ item, defaultOpen }) => {
  const [open, setOpen] = useState(!!defaultOpen);
  const [copied, setCopied] = useState(false);
  const detailsRef = useRef(null);

  useEffect(() => {
    if (defaultOpen && detailsRef.current) {
      detailsRef.current.open = true;
      setOpen(true);
    }
  }, [defaultOpen]);

  const copyAnchor = (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const url = `${window.location.origin}${window.location.pathname}#faq-${item.id}`;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(url);
      }
      window.history.replaceState(null, '', `#faq-${item.id}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <details
      ref={detailsRef}
      id={`faq-${item.id}`}
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="group bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 open:bg-slate-800/70 scroll-mt-20"
    >
      <summary className="cursor-pointer text-white font-medium list-none flex items-center justify-between gap-3">
        <span className="flex-1">{item.q}</span>
        <span className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={copyAnchor}
            title="Copy link to this answer"
            aria-label="Copy link to this answer"
            className="p-1 rounded hover:bg-slate-700/60 text-slate-400 hover:text-amber-300 transition-colors"
          >
            {copied ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
          </button>
          <ChevronDown className="w-4 h-4 text-amber-400 group-open:rotate-180 transition-transform" />
        </span>
      </summary>
      <p className="mt-3 text-gray-300 text-sm leading-relaxed">{item.a}</p>
    </details>
  );
};

const PracticeHubPage = () => {
  const quizzes = getAllQuizMeta();
  const [params, setParams] = useSearchParams();
  const { attempts, getBestScore } = useQuizStore();

  // Filter Rail state (URL): goal / provider / level / time / your status.
  const selections = {
    goal: parseList(params, 'goal'),
    provider: parseList(params, 'provider'),
    level: parseList(params, 'level'),
    time: parseList(params, 'time'),
    status: parseList(params, 'status'),
  };
  const trackQuery = params.get('q') || '';
  const trackSort = params.get('sort') || 'recommended';
  const facetOf = (q) => PRACTICE_TRACK_FACETS[q.slug] || {};
  const trackGroups = useMemo(() => {
    const values = { goal: new Set(), provider: new Set(), level: new Set(), time: new Set() };
    for (const q of quizzes) {
      const f = facetOf(q);
      if (f.goal) values.goal.add(f.goal);
      if (f.provider) values.provider.add(f.provider);
      if (f.level) values.level.add(f.level);
      if (f.timeBucket) values.time.add(f.timeBucket);
    }
    return [
      { id: 'goal', label: 'Goal', options: [...values.goal].sort().map((v) => ({ value: v, label: labelize(v) })) },
      { id: 'provider', label: 'Platform', options: [...values.provider].sort().map((v) => ({ value: v, label: v })) },
      { id: 'level', label: 'Level', options: [...values.level].sort().map((v) => ({ value: v, label: v })) },
      { id: 'time', label: 'Time', options: [...values.time].sort().map((v) => ({ value: v, label: labelize(v) })) },
      { id: 'status', label: 'Your status', options: [
        { value: 'not-attempted', label: 'Not attempted' },
        { value: 'attempted', label: 'Attempted' },
      ] },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const visibleQuizzes = useMemo(() => {
    const needle = trackQuery.trim().toLowerCase();
    const matched = quizzes.filter((q) => {
      const f = facetOf(q);
      if (selections.goal.length && !selections.goal.includes(f.goal)) return false;
      if (selections.provider.length && !selections.provider.includes(f.provider)) return false;
      if (selections.level.length && !selections.level.includes(f.level)) return false;
      if (selections.time.length && !selections.time.includes(f.timeBucket)) return false;
      if (selections.status.length) {
        const status = getBestScore(q.slug) != null ? 'attempted' : 'not-attempted';
        if (!selections.status.includes(status)) return false;
      }
      if (!needle) return true;
      const haystack = [q.shortTitle, q.title, q.provider, q.description, ...(f.topics || [])]
        .filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(needle);
    });
    if (trackSort === 'az') return [...matched].sort((a, b) => a.shortTitle.localeCompare(b.shortTitle));
    if (trackSort === 'shortest') {
      return [...matched].sort((a, b) => (facetOf(a).durationMinutes || 999) - (facetOf(b).durationMinutes || 999));
    }
    return matched;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, attempts]);
  const onTrackToggle = (groupId, value) =>
    setParams(withList(params, groupId, toggleValue(selections[groupId], value)), { replace: true });
  const clearTrackFilters = () => setParams(new URLSearchParams(), { replace: true });
  const chips = chipsFor(trackGroups, selections, onTrackToggle);
  const streak = useStreak(attempts);
  const crumbs = hubBreadcrumbs();
  const hubSchema = getHubSchema(quizzes);

  // FAQ schema uses the same FAQS array (backwards compatible — q/a keys).
  const faqSchema = getFaqSchema(FAQS);

  // --- FAQ state: category filter + search + deep-link support ---
  const [activeCat, setActiveCat] = useState('all');
  // Tier 1 story-lite: track cards stagger in, mock/FAQ sections rise.
  // Re-scan when filters change the card set; seen units never re-hide.
  const storyRef = useRef(null);
  useStoryLite(storyRef, [visibleQuizzes.length, activeCat]);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(null);

  // On mount: read URL hash, auto-scroll to matching FAQ and open it
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash;
    if (!hash || !hash.startsWith('#faq-')) return;
    const id = hash.replace('#faq-', '');
    const match = FAQS.find((f) => f.id === id);
    if (!match) return;
    setActiveCat('all');
    setOpenId(id);
    // give layout a tick
    const t = setTimeout(() => {
      const el = document.getElementById(`faq-${id}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => clearTimeout(t);
  }, []);

  const visibleFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQS.filter((f) => {
      if (activeCat !== 'all' && f.category !== activeCat) return false;
      if (!q) return true;
      return f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q);
    });
  }, [activeCat, query]);

  return (
    <>
      <MetaTags
        title="Free Certification Practice Tests - Snowflake, Fabric, GCP, dbt"
        description="Free practice exams for SnowPro, Databricks, AWS, Microsoft Fabric DP-700, Google Professional Data Engineer, and dbt, plus Airflow, Spark, Kafka, SQL, and modeling. Scenario questions, explanations, no signup."
        url="/practice"
        breadcrumbs={crumbs}
        faqSchema={faqSchema}
        
      />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(hubSchema)}</script>
      </Helmet>

      <div className="hub-cream min-h-screen">
        <div ref={storyRef} className="deh-frame mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
          <div className="mb-6">
            <Breadcrumbs breadcrumbs={crumbs} />
          </div>

          <header className="mb-10">
            <div className="flex flex-wrap items-center gap-3 mb-3">
              <StreakBadge current={streak.current} longest={streak.longest} />
            </div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em]">Practice · Free · No account</p>
            <h1 className="text-4xl md:text-6xl font-semibold mb-3 leading-[1.05] mt-3">
              Practice that explains the wrong answers too.
            </h1>
            <div className="hub-stats" aria-label="Practice at a glance">
              <div className="hub-stat"><b>{PRACTICE_TOTALS.tracks}</b><span>tracks</span></div>
              <div className="hub-stat"><b>{PRACTICE_TOTALS.questions.toLocaleString('en-IN')}</b><span>explained questions</span></div>
              <div className="hub-stat"><b>{PRACTICE_TOTALS.topics}</b><span>topic guides</span></div>
            </div>
            <div className="hub-chips" role="group" aria-label="Practice shelves">
              <button type="button" className="hub-shelf-chip" aria-pressed={!selections.goal.length} onClick={clearTrackFilters}>All tracks · {PRACTICE_TOTALS.tracks}</button>
              <button type="button" className="hub-shelf-chip" aria-pressed={selections.goal.includes('certification')} onClick={() => setParams(withList(params, 'goal', ['certification']), { replace: true })}>Certification · 7</button>
              <button type="button" className="hub-shelf-chip" aria-pressed={selections.goal.includes('skill-drill')} onClick={() => setParams(withList(params, 'goal', ['skill-drill']), { replace: true })}>Skill tracks · 8</button>
            </div>
            <p className="text-lg text-slate-300 max-w-3xl">
              Interactive, instantly-scored practice exams for data engineering certifications.
              Built with detailed explanations, topic-level analysis, and shareable results.
              No signup required. Weak on a topic first? Walk the{' '}
              <Link to="/concepts" className="font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-200">
                Concepts atlas
              </Link>{' '}
              in production order, then come back and test yourself.
            </p>
          </header>

          {/* Mobile: track search above Filters, never buried inside the
              disclosure; the rail copy below is desktop-only. Both write
              the same ?q=, so exactly one is visible at any width. */}
          <label className="relative mb-4 block lg:hidden">
            <span className="sr-only">Search tracks</span>
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={trackQuery}
              onChange={(e) => setParams(withValue(params, 'q', e.target.value), { replace: true })}
              placeholder="Search tracks and topics…"
              aria-label="Search tracks"
              className="w-full min-h-11 pl-9 pr-3 py-2 text-sm bg-slate-800/70 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
          </label>
          <div className="grid gap-6 mb-12">
            <FilterRail
              groups={railGroups(trackGroups, selections, onTrackToggle)}
              activeChips={chips}
              onClearAll={clearTrackFilters}
              sort={{
                value: trackSort,
                onChange: (v) => setParams(withValue(params, 'sort', v === 'recommended' ? '' : v), { replace: true }),
                options: [
                  { value: 'recommended', label: 'Recommended' },
                  { value: 'az', label: 'A–Z' },
                  { value: 'shortest', label: 'Shortest first' },
                ],
              }}
              variant="panel"
            >
              <div className="hidden lg:block">
                <label className={railSearchLabelClass}>
                  Search tracks
                  <input type="search" value={trackQuery} onChange={(e) => setParams(withValue(params, 'q', e.target.value), { replace: true })} placeholder="Search tracks and topics…" aria-label="Search tracks" className={`${railSearchInputClass} mt-2`} />
                </label>
              </div>
            </FilterRail>
            <div>
              <ActiveFilterChips chips={chips} onClearAll={clearTrackFilters} />
              {visibleQuizzes.length === 0 && (
                <p className="text-slate-300">
                  No tracks match these filters.{' '}
                  <button type="button" onClick={clearTrackFilters} className="underline">Clear filters</button>
                  {' '}to see every track.
                </p>
              )}
              <section data-story="stagger" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleQuizzes.map((q) => {
              const best = getBestScore(q.slug);
              const facet = facetOf(q);
              const isCert = facet.goal === 'certification';
              return (
                <Link
                  key={q.slug}
                  to={`/practice/${q.slug}`}
                  onMouseEnter={() => prefetchQuiz(q.slug)}
                  onFocus={() => prefetchQuiz(q.slug)}
                  className="hub-card group relative"
                >
                  <div className="hub-tile" style={{ '--hub-accent': hubVisual('practice', q.slug).accent, '--hub-tint': hubVisual('practice', q.slug).tint }} aria-hidden="true">
                    <span className="hub-glyph">{hubVisual('practice', q.slug).glyph}</span>
                    <span className="hub-bars"><i /><i /><i /></span>
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-wider text-white/80">
                      {isCert ? `${q.provider} · ${q.examCode}` : `Skill drill · ${q.provider}`}
                    </div>
                    <h2 className="text-xl font-bold text-white mt-1 leading-tight">
                      {q.shortTitle}
                    </h2>
                  </div>
                  <div>
                    <p className="hub-card-desc text-sm leading-relaxed mb-4">
                      {q.description}
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                      <div className="bg-slate-800/60 rounded px-2 py-1.5">
                        <div className="text-slate-500">Level</div>
                        <div className="text-slate-200 font-medium">{facet.level || q.difficulty}</div>
                      </div>
                      <div className="bg-slate-800/60 rounded px-2 py-1.5">
                        <div className="text-slate-500">Time</div>
                        <div className="text-slate-200 font-medium">{facet.timeBucket ? labelize(facet.timeBucket) : 'Self-paced'}</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                      <span className="text-sm text-slate-400">
                        {best != null ? `Best: ${best}%` : 'Not attempted yet'}
                      </span>
                      <span className="text-sm font-medium text-blue-300 group-hover:text-blue-200">
                        Start &rarr;
                      </span>
                    </div>
                    {isCert && (
                      <div className="mt-2 text-xs text-slate-500">
                        Timed mock exam on the track page — its length versus the exam is labelled there.
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
              </section>
            </div>
          </div>

          <section data-story aria-labelledby="mock-heading" className="mb-12 bg-slate-900/60 border border-slate-800 rounded-xl p-6">
            <h2 id="mock-heading" className="text-xl font-bold text-white mb-1">Timed mock exams</h2>
            <p className="text-sm text-slate-400 mb-4">
              Domain-weighted questions at exam pace, no feedback until you submit, then a full answer review. Where our bank is smaller than the exam, the mock is the whole bank and the track page says so — it is not a full-length replica.
            </p>
            <ul className="flex flex-wrap gap-3">
              {quizzes.filter((q) => q.kind === 'certification').map((q) => (
                <li key={q.slug}>
                  <Link
                    to={`/practice/${q.slug}/mock-exam/`}
                    onMouseEnter={() => prefetchQuiz(q.slug)}
                    onFocus={() => prefetchQuiz(q.slug)}
                    className="inline-flex items-center px-4 py-2 rounded-lg border border-slate-700 hover:border-blue-400 bg-slate-800/60 text-sm text-slate-200"
                  >
                    {q.shortTitle} mock exam &rarr;
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-slate-400">
              Prepping for interviews rather than a cert? Browse the{' '}
              <Link to="/interview-prep" className="text-blue-300 hover:text-blue-200 underline">interview prep tracks by stack</Link>
              {' '}— or <Link to="/interview-prep/snowflake" className="text-blue-300 hover:text-blue-200 underline">start with the Snowflake interview track</Link>.
            </p>
            <p className="mt-4 text-sm text-slate-400">
              Not sure what to study first? Follow a{' '}
              <Link to="/roadmaps" className="text-blue-300 hover:text-blue-200 underline">role roadmap</Link>.
            </p>
          </section>

          {/* FAQ section — collapsible, searchable, categorized, deep-linkable */}
          <section
            data-story
            id="faq"
            aria-labelledby="faq-heading"
            className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 md:p-8 scroll-mt-20"
          >
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-5">
              <div>
                <h2 id="faq-heading" className="text-2xl font-bold text-white mb-1">
                  Frequently Asked Questions
                </h2>
                <p className="text-sm text-slate-400">
                  Expand, search, or copy a direct link to any answer.
                </p>
              </div>
              <label className="relative w-full md:w-72" aria-label="Search FAQ">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search questions…"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-800/70 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                />
              </label>
            </div>

            {/* Category tabs */}
            <div className="flex flex-wrap gap-2 mb-5" role="tablist" aria-label="FAQ categories">
              <button
                type="button"
                role="tab"
                aria-selected={activeCat === 'all'}
                onClick={() => setActiveCat('all')}
                className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                  activeCat === 'all'
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                    : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                All
              </button>
              {FAQ_CATEGORIES.map((c) => {
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={activeCat === c.id}
                    onClick={() => setActiveCat(c.id)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                      activeCat === c.id
                        ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                        : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>

            {/* Accordion list */}
            {visibleFaqs.length === 0 ? (
              <p className="text-sm text-slate-400 italic py-4">
                No questions match &quot;{query}&quot;. Try a different term or clear the filter.
              </p>
            ) : (
              <div className="space-y-2">
                {visibleFaqs.map((f) => (
                  <FaqItem key={f.id} item={f} defaultOpen={openId === f.id} />
                ))}
              </div>
            )}
          </section>

          <Newsletter />
        </div>
      </div>
    </>
  );
};

export default PracticeHubPage;
