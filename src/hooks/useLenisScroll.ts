import { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import { soundEngine } from '../audio/soundEngine';

export interface ScrollState {
  scrollY: number;
  velocity: number;
  progress: number;
}

type ScrollSubscriber = (state: ScrollState) => void;

const subscribers = new Set<ScrollSubscriber>();
let globalLenis: Lenis | null = null;

export function subscribeScroll(cb: ScrollSubscriber): () => void {
  subscribers.add(cb);
  return () => {
    subscribers.delete(cb);
  };
}

export function scrollToTarget(target: string | number) {
  soundEngine.playClick();
  if (globalLenis) {
    globalLenis.scrollTo(target, {
      duration: 1.25,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });
  } else if (typeof target === 'number') {
    window.scrollTo({ top: target, behavior: 'smooth' });
  } else {
    const el = document.querySelector(target);
    el?.scrollIntoView({ behavior: 'smooth' });
  }
}

export function useLenisScroll() {
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const unlockOnce = () => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });
    window.addEventListener('keydown', unlockOnce, { once: true, passive: true });

    const lenis = new Lenis({
      lerp: prefersReduced ? 1 : 0.085,
      smoothWheel: !prefersReduced,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.35,
    });

    globalLenis = lenis;

    const notify = () => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const state: ScrollState = {
        scrollY: lenis.scroll,
        velocity: lenis.velocity,
        progress: Math.min(1, Math.max(0, lenis.scroll / maxScroll)),
      };
      soundEngine.updateScroll(state.velocity, state.progress);
      subscribers.forEach((cb) => cb(state));
    };

    lenis.on('scroll', notify);

    const raf = (time: number) => {
      lenis.raf(time);
      rafRef.current = requestAnimationFrame(raf);
    };
    rafRef.current = requestAnimationFrame(raf);

    // Emit initial state
    notify();

    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lenis.destroy();
      globalLenis = null;
    };
  }, []);
}
