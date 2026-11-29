import { useEffect } from 'react';

export function useRevealOnScroll() {
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -28px 0px' }
    );

    const observeAll = (root: ParentNode = document) => {
      root.querySelectorAll<HTMLElement>('.reveal-clip:not(.is-visible), .reveal-up:not(.is-visible)').forEach((el) => {
        observer.observe(el);
      });
    };

    observeAll();

    // Automatically observe sections mounted via React.lazy/Suspense
    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.addedNodes.length > 0) {
          observeAll();
          break;
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      mo.disconnect();
      observer.disconnect();
    };
  }, []);
}
