import { useEffect } from 'react';
import { subscribeScroll } from '../hooks/useLenisScroll';

/**
 * Global kinetic motion layer.
 *
 * - [data-split]       → heading is split into masked words that rise in with a stagger
 *                        when it scrolls into view. Nested spans (italic accents) are kept.
 * - [data-velocity]    → element skews with Lenis scroll velocity (springs back at rest).
 * - [data-scramble]    → leaf text decodes through random glyphs on hover.
 * - Tab-away title     → the document title changes while the tab is hidden.
 *
 * Only use [data-split] on headings whose text React never re-renders: the splitter
 * rewrites the heading's text nodes in place.
 */

const SCRAMBLE_GLYPHS = '!<>-_\\/[]{}—=+*^?#ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function splitWords(root: HTMLElement) {
  if (root.dataset.splitReady) return;
  root.dataset.splitReady = '1';

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode as Text);

  let wordIndex = 0;
  for (const node of textNodes) {
    const value = node.nodeValue ?? '';
    if (!value.trim()) continue;
    const frag = document.createDocumentFragment();
    for (const part of value.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        frag.appendChild(document.createTextNode(' '));
        continue;
      }
      const mask = document.createElement('span');
      mask.className = 'kw';
      const inner = document.createElement('span');
      inner.className = 'kw-i';
      inner.style.setProperty('--i', String(wordIndex++));
      inner.textContent = part;
      mask.appendChild(inner);
      frag.appendChild(mask);
    }
    node.parentNode?.replaceChild(frag, node);
  }
}

function scrambleText(el: HTMLElement) {
  if (el.dataset.scrambling === '1') return;
  const original = el.dataset.scrambleText ?? el.textContent ?? '';
  el.dataset.scrambleText = original;
  el.dataset.scrambling = '1';

  const duration = 520;
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    const revealCount = Math.floor(t * original.length);
    let out = '';
    for (let i = 0; i < original.length; i++) {
      const ch = original[i];
      if (i < revealCount || ch === ' ') out += ch;
      else out += SCRAMBLE_GLYPHS[(Math.random() * SCRAMBLE_GLYPHS.length) | 0];
    }
    el.textContent = out;
    if (t < 1) requestAnimationFrame(step);
    else {
      el.textContent = original;
      el.dataset.scrambling = '0';
    }
  };
  requestAnimationFrame(step);
}

export function useKineticMotion() {
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---------- Split headings + reveal ----------
    const revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-split-in');
            revealObserver.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.2, rootMargin: '0px 0px -6% 0px' }
    );

    const velocityEls = new Set<HTMLElement>();

    const scan = () => {
      document.querySelectorAll<HTMLElement>('[data-split]:not([data-split-ready])').forEach((el) => {
        splitWords(el);
        // data-split="manual": the owner adds .is-split-in itself (e.g. after a preloader).
        if (prefersReduced) el.classList.add('is-split-in');
        else if (el.dataset.split !== 'manual') revealObserver.observe(el);
      });
      document.querySelectorAll<HTMLElement>('[data-velocity]').forEach((el) => velocityEls.add(el));
      velocityEls.forEach((el) => {
        if (!el.isConnected) velocityEls.delete(el);
      });
    };
    scan();

    let scanQueued = false;
    const mo = new MutationObserver(() => {
      if (scanQueued) return;
      scanQueued = true;
      requestAnimationFrame(() => {
        scanQueued = false;
        scan();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });

    // ---------- Velocity skew ----------
    let targetSkew = 0;
    let skew = 0;
    let skewRaf = 0;
    const tickSkew = () => {
      skew += (targetSkew - skew) * 0.12;
      targetSkew *= 0.9;
      const s = Math.abs(skew) < 0.01 ? 0 : skew;
      velocityEls.forEach((el) => {
        el.style.transform = s === 0 ? '' : `skewY(${s.toFixed(2)}deg)`;
      });
      if (s !== 0 || Math.abs(targetSkew) > 0.01) {
        skewRaf = requestAnimationFrame(tickSkew);
      } else {
        skewRaf = 0;
      }
    };
    const unsubScroll = prefersReduced
      ? () => {}
      : subscribeScroll(({ velocity }) => {
          targetSkew = Math.max(-3.2, Math.min(3.2, velocity * -0.11));
          if (!skewRaf) skewRaf = requestAnimationFrame(tickSkew);
        });

    // ---------- Hover scramble ----------
    const onOver = (e: Event) => {
      if (prefersReduced) return;
      const target = e.target;
      if (!(target instanceof Element)) return;
      const host = target.closest<HTMLElement>('[data-scramble]');
      if (!host) return;
      const leaf = host.querySelector<HTMLElement>('[data-scramble-text-target]') ?? host;
      if (leaf.children.length > 0) return;
      scrambleText(leaf);
    };
    document.addEventListener('pointerover', onOver, { passive: true });

    // ---------- Tab-away title ----------
    let savedTitle = document.title;
    const onVisibility = () => {
      if (document.hidden) {
        savedTitle = document.title;
        document.title = 'Come back — the pixels miss you ✦';
      } else {
        document.title = savedTitle;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      mo.disconnect();
      revealObserver.disconnect();
      unsubScroll();
      cancelAnimationFrame(skewRaf);
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
}
