/* eslint-disable react-refresh/only-export-components -- exports helpers/hooks alongside components on purpose */
import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { List, ChevronDown, ChevronUp } from 'lucide-react';
import { MIN_CHAPTERS, selectStoryBeats } from '@/utils/articleStory';

/**
 * Extracts h2 and h3 headings from HTML content string.
 */
export function extractHeadings(html) {
  if (!html) return [];
  const regex = /<h([23])[^>]*id="([^"]*)"[^>]*>(.*?)<\/h[23]>/gi;
  const headings = [];
  let match;
  while ((match = regex.exec(html)) !== null) {
    headings.push({
      level: parseInt(match[1], 10),
      id: match[2],
      text: match[3].replace(/<[^>]*>/g, '').trim(),
    });
  }
  return headings;
}

/**
 * Injects id attributes into h2 and h3 tags in HTML content.
 */
export function injectHeadingIds(html) {
  if (!html) return html;
  let counter = 0;
  return html.replace(/<h([23])([^>]*)>(.*?)<\/h[23]>/gi, (match, level, attrs, content) => {
    if (/id="/.test(attrs)) return match;
    const text = content.replace(/<[^>]*>/g, '').trim();
    const id = text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .substring(0, 60) || `heading-${counter}`;
    counter++;
    return `<h${level}${attrs} id="${id}">${content}</h${level}>`;
  });
}

function stageLabel(index) {
  return String(index + 1).padStart(2, '0');
}

const TableOfContents = ({ headings = [], chapters = null, placement = 'both' }) => {
  const [activeId, setActiveId] = useState('');
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [marker, setMarker] = useState(null);
  const listRef = useRef(null);
  const markerReady = useRef(false);
  // H2 story spine: when chapters are extracted, rail/strip follow the
  // chapter list (utility/end-matter h2s excluded, numbers match the
  // in-body kickers). Below MIN_CHAPTERS the spine degrades and the
  // plain heading TOC below is the fallback.
  const spineChapters = Array.isArray(chapters) && chapters.length >= MIN_CHAPTERS ? chapters : null;
  const sections = useMemo(
    () => (spineChapters
      ? spineChapters.map((c) => ({ id: c.id, text: c.heading, level: 2, number: c.number, total: c.total }))
      : headings.filter((heading) => heading.level === 2)),
    [headings, spineChapters]
  );
  const beats = useMemo(() => (spineChapters ? selectStoryBeats(spineChapters) : []), [spineChapters]);
  const [showAllChapters, setShowAllChapters] = useState(false);

  useEffect(() => {
    if (sections.length === 0) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-80px 0px -60% 0px', threshold: 0.1 }
    );
    sections.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [sections]);

  useLayoutEffect(() => {
    if (placement === 'strip') return undefined;
    const list = listRef.current;
    if (!list || !activeId) return undefined;
    const link = list.querySelector(`[data-toc-id="${CSS.escape(activeId)}"]`);
    if (!link) return undefined;
    const top = link.offsetTop + Math.max(0, (link.offsetHeight - 7) / 2);
    setMarker({ top, animate: markerReady.current });
    markerReady.current = true;

    if (typeof window !== 'undefined' && !window.matchMedia('(min-width: 80rem)').matches) {
      return undefined;
    }
    const nav = list.closest('nav');
    if (!nav || nav.clientHeight < 40) return undefined;
    const navBox = nav.getBoundingClientRect();
    const linkBox = link.getBoundingClientRect();
    if (linkBox.top < navBox.top) {
      nav.scrollBy({ top: linkBox.top - navBox.top - 8, behavior: 'auto' });
    } else if (linkBox.bottom > navBox.bottom) {
      nav.scrollBy({ top: linkBox.bottom - navBox.bottom + 8, behavior: 'auto' });
    }
    return undefined;
  }, [activeId, sections, placement]);

  if (!spineChapters && sections.length < 3) return null;

  const jumpToHeading = (event, id, closeMobile = false) => {
    event.preventDefault();
    if (closeMobile) setIsCollapsed(true);
    const target = document.getElementById(id);
    if (target) {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      setActiveId(id);
    }
  };

  const showRail = placement === 'rail' || placement === 'both';
  const showStrip = placement === 'strip' || placement === 'both';

  return (
    <>
      {showRail && (
        <nav
          aria-label="Table of contents"
          className="article-toc-rail sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto"
        >
          <p className="article-toc-kicker">{spineChapters ? `Chapters · ${spineChapters.length}` : 'On this page'}</p>
          <div className="article-toc-track">
            {marker && (
              <span
                className={`article-toc-marker${marker.animate ? ' is-set' : ''}`}
                style={{ top: marker.top }}
                aria-hidden="true"
              />
            )}
            <ul ref={listRef} className="article-toc-list">
            {sections.map(({ id, text }, index) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  data-toc-id={id}
                  title={text}
                  aria-current={activeId === id ? 'location' : undefined}
                  onClick={(event) => jumpToHeading(event, id, false)}
                  className={activeId === id ? 'is-active' : undefined}
                >
                  <span className="article-toc-index">{stageLabel(index)}</span>
                  <span className="article-toc-label">{text}</span>
                </a>
              </li>
            ))}
            </ul>
          </div>
        </nav>
      )}

      {showStrip && spineChapters && (
        <nav
          aria-label={`The story in ${beats.length === 3 ? 'three' : 'four'} beats`}
          className="article-story-beats"
          data-story="beats"
          data-story-spine="beats"
        >
          <p className="article-story-beats-kicker">
            The story in {beats.length === 3 ? 'three' : 'four'} beats · {spineChapters.length} chapters
          </p>
          <ol className="article-story-beats-list">
            {beats.map((chapter) => (
              <li key={chapter.id}>
                <a
                  href={`#${chapter.id}`}
                  onClick={(event) => jumpToHeading(event, chapter.id, false)}
                  className="article-story-beat"
                >
                  <span className="article-story-beat-chapter">{chapter.label}</span>
                  <span className="article-story-beat-heading">{chapter.heading}</span>
                  {chapter.firstSentence && (
                    <span className="article-story-beat-sentence">{chapter.firstSentence}</span>
                  )}
                  {chapter.interactive && (
                    <span className="article-story-chip">
                      Interactive chapters{chapter.interactiveTitle ? `: ${chapter.interactiveTitle}` : ''}
                    </span>
                  )}
                </a>
              </li>
            ))}
          </ol>
          <div className="article-story-all">
            <button
              type="button"
              aria-expanded={showAllChapters}
              aria-controls="article-story-all-list"
              onClick={() => setShowAllChapters(!showAllChapters)}
              className="article-story-all-toggle"
            >
              All {spineChapters.length} chapters
              {showAllChapters ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            {showAllChapters && (
              <ul id="article-story-all-list" className="article-toc-strip-list">
                {spineChapters.map((chapter) => (
                  <li key={chapter.id}>
                    <a
                      href={`#${chapter.id}`}
                      onClick={(event) => jumpToHeading(event, chapter.id, false)}
                      className={activeId === chapter.id ? 'is-active' : undefined}
                    >
                      <span className="article-toc-index">{stageLabel(chapter.number - 1)}</span>
                      <span className="article-toc-label">{chapter.heading}</span>
                      {chapter.interactive && (
                        <span className="article-story-chip">Interactive chapters</span>
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </nav>
      )}

      {showStrip && !spineChapters && (
        <nav aria-label="Table of contents" className="article-toc-strip">
          <button
            type="button"
            aria-expanded={!isCollapsed}
            aria-controls="mobile-toc-list"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="article-toc-strip-toggle"
          >
            <span className="article-toc-strip-label">
              <List className="h-4 w-4 text-rust-500" aria-hidden="true" />
              On this page · {sections.length} sections
            </span>
            {isCollapsed ? (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          {!isCollapsed && (
            <ul id="mobile-toc-list" className="article-toc-strip-list">
              {sections.map(({ id, text }, index) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    onClick={(event) => jumpToHeading(event, id, true)}
                    className={activeId === id ? 'is-active' : undefined}
                  >
                    <span className="article-toc-index">{stageLabel(index)}</span>
                    <span className="article-toc-label">{text}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </nav>
      )}
    </>
  );
};

export default TableOfContents;
