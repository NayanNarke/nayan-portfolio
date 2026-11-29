import { useEffect, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';

export function CustomCursor() {
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const pulseRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!isFinePointer) return;

    document.body.classList.add('has-custom-cursor');

    let targetX = -100;
    let targetY = -100;
    let currentX = -100;
    let currentY = -100;
    let dotX = -100;
    let dotY = -100;
    let scale = 1;
    let targetScale = 1;
    let activeLabel = '';
    let lastHoveredEl: Element | null = null;
    let isPressed = false;
    let isHidden = true;

    const ring = ringRef.current;
    const dot = dotRef.current;
    const labelEl = labelRef.current;
    const pulseEl = pulseRef.current;

    const updateCursorTarget = (el: EventTarget | null) => {
      if (!(el instanceof Element)) return;
      const cursorZone = el.closest<HTMLElement>('[data-cursor]');
      const interactive = el.closest<HTMLElement>('a, button, input, textarea, [role="button"]');
      const activeTarget = cursorZone || interactive;

      if (activeTarget && activeTarget !== lastHoveredEl) {
        soundEngine.playHover();
      }
      lastHoveredEl = activeTarget;

      if (cursorZone) {
        const text = cursorZone.getAttribute('data-cursor') || '';
        if (text !== activeLabel) {
          activeLabel = text;
          if (labelEl) labelEl.textContent = text;
        }
        targetScale = text ? 2.65 : 1.65;
      } else if (interactive) {
        if (activeLabel !== '') {
          activeLabel = '';
          if (labelEl) labelEl.textContent = '';
        }
        targetScale = 1.55;
      } else {
        if (activeLabel !== '') {
          activeLabel = '';
          if (labelEl) labelEl.textContent = '';
        }
        targetScale = 1;
      }
    };

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (isHidden) {
        isHidden = false;
        currentX = targetX;
        currentY = targetY;
        dotX = targetX;
        dotY = targetY;
        if (ring) ring.style.opacity = '1';
        if (dot) dot.style.opacity = '1';
      }
      updateCursorTarget(e.target);
    };

    const onDown = (e: PointerEvent) => {
      isPressed = true;
      soundEngine.unlock();
      if (e.target instanceof Element && e.target.closest('a, button, [role="button"]')) {
        soundEngine.playClick();
      }
      if (pulseEl) {
        pulseEl.style.left = `${e.clientX}px`;
        pulseEl.style.top = `${e.clientY}px`;
        pulseEl.animate(
          [
            { transform: 'translate(-50%, -50%) scale(0.3)', opacity: 0.75 },
            { transform: 'translate(-50%, -50%) scale(2.4)', opacity: 0 },
          ],
          { duration: 480, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
        );
      }
    };
    const onUp = () => {
      isPressed = false;
    };
    const onLeave = () => {
      isHidden = true;
      if (ring) ring.style.opacity = '0';
      if (dot) dot.style.opacity = '0';
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    let rafId = 0;
    let prev = performance.now();

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      const dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;

      const ringEase = 1 - Math.exp(-16 * dt);
      const dotEase = 1 - Math.exp(-32 * dt);

      currentX += (targetX - currentX) * ringEase;
      currentY += (targetY - currentY) * ringEase;
      dotX += (targetX - dotX) * dotEase;
      dotY += (targetY - dotY) * dotEase;

      const finalTargetScale = isPressed ? targetScale * 0.82 : targetScale;
      scale += (finalTargetScale - scale) * (1 - Math.exp(-18 * dt));

      if (ring) {
        ring.style.transform = `translate3d(${currentX.toFixed(1)}px, ${currentY.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
        if (activeLabel) {
          ring.classList.add('is-labeled');
        } else {
          ring.classList.remove('is-labeled');
        }
      }

      if (dot) {
        const dotScale = activeLabel ? 0 : isPressed ? 1.8 : 1;
        dot.style.transform = `translate3d(${dotX.toFixed(1)}px, ${dotY.toFixed(1)}px, 0) translate(-50%, -50%) scale(${dotScale})`;
      }
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      document.body.classList.remove('has-custom-cursor');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <>
      {/* Click Ripple Ring */}
      <div
        ref={pulseRef}
        style={{ opacity: 0 }}
        className="pointer-events-none fixed top-0 left-0 z-[9997] w-10 h-10 rounded-full border border-[#D95D24]"
      />
      {/* Precision inner pointer dot */}
      <div
        ref={dotRef}
        style={{ opacity: 0 }}
        className="pointer-events-none fixed top-0 left-0 z-[9999] w-2 h-2 rounded-full bg-[#D95D24] transition-opacity duration-200 will-change-transform"
      />
      {/* Outer inertia reticle */}
      <div
        ref={ringRef}
        style={{ opacity: 0 }}
        className="pointer-events-none fixed top-0 left-0 z-[9998] w-9 h-9 rounded-full border border-white/60 mix-blend-difference flex items-center justify-center transition-[opacity,background-color,border-color] duration-200 will-change-transform [&.is-labeled]:bg-[#D95D24] [&.is-labeled]:border-[#D95D24] [&.is-labeled]:mix-blend-normal"
      >
        <span
          ref={labelRef}
          className="font-mono text-[4.5px] font-semibold tracking-[0.18em] uppercase text-[#EAE8E3] select-none text-center leading-none"
        />
      </div>
    </>
  );
}
