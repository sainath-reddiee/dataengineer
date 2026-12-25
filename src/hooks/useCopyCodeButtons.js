// src/hooks/useCopyCodeButtons.js
import { useEffect } from 'react';
import { looksLikeSql, playgroundSqlHref } from '@/utils/looksLikeSql';
import { copyFeedback } from '@/motion/feedback';
import { copyText } from '@/utils/copyText';

function styleChip(el, extra = {}) {
  Object.assign(el.style, {
    position: 'absolute',
    top: '8px',
    padding: '4px 10px',
    fontSize: '12px',
    fontWeight: '600',
    color: '#DCD5C8',
    backgroundColor: '#2E2B26',
    border: '1px solid #4A453D',
    borderRadius: '4px',
    cursor: 'pointer',
    zIndex: '10',
    transition: 'all 0.15s ease',
    lineHeight: '1.4',
    minHeight: '44px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: '4.9rem',
    ...extra,
  });
}

function codeFromBlock(pre, figure) {
  const sources = figure?.querySelectorAll('.article-code-src');
  if (sources && sources.length) {
    return [...sources].map((node) => node.textContent.replace(/\u00a0/g, ' ')).join('\n');
  }
  return pre.querySelector('code')?.textContent || pre.textContent || '';
}

function bindCopy(button, readCode) {
  const label = button.textContent || 'Copy';
  let timer = 0;
  button.addEventListener('click', async () => {
    // Read at click time: the block may have been re-rendered or
    // edited since injection; never copy a stale snapshot.
    const ok = await copyText(readCode());
    window.clearTimeout(timer);
    button.textContent = ok ? 'Copied' : 'Copy failed';
    button.classList.toggle('is-copied', ok);
    button.setAttribute(
      'aria-label',
      ok ? 'Copied to clipboard' : 'Copy failed — select the code and copy manually'
    );
    if (ok) copyFeedback(button); // ripple + check-draw + copy haptic, success only
    timer = window.setTimeout(() => {
      button.textContent = label;
      button.classList.remove('is-copied');
      button.setAttribute('aria-label', 'Copy code to clipboard');
    }, 2000);
  });
}

/**
 * Injects Copy / Wrap / Run into every article code block.
 */
const useCopyCodeButtons = (dependency) => {
  useEffect(() => {
    if (!dependency) return undefined;

    const inject = () => {
      const container = document.querySelector('.article-content');
      if (!container) return;

      container.querySelectorAll('pre').forEach((pre) => {
        const figure = pre.closest('.article-code');
        const code = codeFromBlock(pre, figure);
        const langClass = `${pre.className} ${pre.querySelector('code')?.className || ''} ${figure?.getAttribute('data-lang') || ''}`;
        const actions = figure?.querySelector('.article-code-actions');
        const hasCopy = Boolean(
          pre.querySelector('.copy-code-btn') || figure?.querySelector('.copy-code-btn')
        );

        if (!hasCopy) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'copy-code-btn compact-control';
          button.textContent = 'Copy';
          button.setAttribute('aria-label', 'Copy code to clipboard');
          bindCopy(button, () => codeFromBlock(pre, figure));

          if (actions) {
            actions.appendChild(button);
          } else {
            pre.style.position = 'relative';
            styleChip(button, { right: '8px' });
            pre.appendChild(button);
          }
        }

        if (figure && actions && !figure.querySelector('.wrap-code-btn')) {
          const wrap = document.createElement('button');
          wrap.type = 'button';
          wrap.className = 'wrap-code-btn compact-control';
          wrap.textContent = 'Wrap';
          wrap.setAttribute('aria-label', 'Toggle line wrap');
          wrap.setAttribute('aria-pressed', 'false');
          wrap.addEventListener('click', () => {
            const on = figure.classList.toggle('is-wrap');
            wrap.textContent = on ? 'Scroll' : 'Wrap';
            wrap.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
          actions.appendChild(wrap);
        }

        const expand = figure?.querySelector('.article-code-expand');
        if (expand && !expand.dataset.bound) {
          expand.dataset.bound = '1';
          expand.setAttribute(
            'aria-expanded',
            figure.classList.contains('is-expanded') ? 'true' : 'false'
          );
          expand.addEventListener('click', () => {
            const on = figure.classList.toggle('is-expanded');
            const total = figure.getAttribute('data-lines') || '';
            expand.textContent = on ? 'Collapse code' : `Show all ${total} lines`;
            expand.setAttribute('aria-expanded', on ? 'true' : 'false');
          });
        }

        const hasRun = Boolean(
          pre.querySelector('.run-sql-btn') || figure?.querySelector('.run-sql-btn')
        );
        if (!hasRun && looksLikeSql(code, langClass)) {
          const run = document.createElement('a');
          run.className = 'run-sql-btn compact-control';
          run.textContent = 'Run SQL';
          run.href = playgroundSqlHref(code);
          run.setAttribute('aria-label', 'Run this SQL query in the browser SQL playground');
          run.addEventListener('click', () => {
            run.href = playgroundSqlHref(codeFromBlock(pre, figure));
          });
          if (actions) {
            actions.appendChild(run);
          } else {
            styleChip(run, {
              right: '88px',
              color: '#F0C6B2',
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
            });
            pre.appendChild(run);
          }
        }
      });
    };

    const rafId = window.requestAnimationFrame(inject);
    // The processed body can land (or be swapped) after this effect
    // runs, and code blocks can arrive late (lazy sections) — keep
    // observing for the effect's lifetime instead of disconnecting
    // once the first batch is covered. Watching <body> also covers
    // the container itself landing late. rAF-throttled, and inject()
    // is a no-op pass when every block already has its buttons.
    let observer = null;
    let scheduled = false;
    if ('MutationObserver' in window) {
      observer = new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        window.requestAnimationFrame(() => {
          scheduled = false;
          inject();
        });
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
      const container = document.querySelector('.article-content');
      if (container) {
        container.querySelectorAll('.copy-code-btn, .run-sql-btn, .wrap-code-btn').forEach((el) => el.remove());
      }
    };
  }, [dependency]);
};

export default useCopyCodeButtons;
