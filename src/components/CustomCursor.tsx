import { useEffect, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';

/**
 * Liquid precision cursor.
 *
 * States (resolved from the element under the pointer):
 *  - default        → 36px hairline ring that stretches along its direction of travel
 *  - [data-stick]   → ring morphs onto the element's own box and border-radius
 *  - [data-cursor]  → ring grows into a saffron disc carrying a readable label
 *  - a / button     → ring swells slightly
 *  - input/textarea → ring collapses into a blinking-free I-beam
 * A soft saffron ribbon trails the pointer while it moves.
 */

type Mode = 'idle' | 'hover' | 'label' | 'stick' | 'text';

const TRAIL_POINTS = 22;

export function CustomCursor() {
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const pulseRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!isFinePointer) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    document.body.classList.add('has-custom-cursor');

    const ring = ringRef.current!;
    const dot = dotRef.current!;
    const labelEl = labelRef.current!;
    const pulseEl = pulseRef.current!;
    const trail = trailRef.current!;
    const tctx = trail.getContext('2d');

    let mouseX = -200;
    let mouseY = -200;
    let ringX = -200;
    let ringY = -200;
    let dotX = -200;
    let dotY = -200;
    let w = 36;
    let h = 36;
    let radius = 18;
    let stretch = 0;
    let angle = 0;
    let isPressed = false;
    let isHidden = true;

    let mode: Mode = 'idle';
    let stickEl: HTMLElement | null = null;
    let stickRadius = 0;
    let activeLabel = '';
    let lastHovered: Element | null = null;

    const trailPts: { x: number; y: number }[] = [];
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const sizeTrail = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      trail.width = Math.round(window.innerWidth * dpr);
      trail.height = Math.round(window.innerHeight * dpr);
    };
    sizeTrail();
    window.addEventListener('resize', sizeTrail, { passive: true });

    const setLabel = (text: string) => {
      if (text === activeLabel) return;
      activeLabel = text;
      labelEl.textContent = text;
    };

    const resolveTarget = (el: EventTarget | null) => {
      if (!(el instanceof Element)) return;
      const textField = el.closest<HTMLElement>('input:not([type="checkbox"]):not([type="radio"]):not([type="submit"]), textarea');
      const stick = el.closest<HTMLElement>('[data-stick]');
      const labeled = el.closest<HTMLElement>('[data-cursor]');
      const interactive = el.closest<HTMLElement>('a, button, [role="button"], select, label');

      const active = textField || stick || labeled || interactive;
      if (active && active !== lastHovered && !textField) soundEngine.playHover();
      lastHovered = active;

      if (textField) {
        mode = 'text';
        stickEl = null;
        setLabel('');
      } else if (stick) {
        mode = 'stick';
        if (stickEl !== stick) {
          stickRadius = parseFloat(getComputedStyle(stick).borderTopLeftRadius) || 0;
        }
        stickEl = stick;
        setLabel('');
      } else if (labeled && labeled.getAttribute('data-cursor')) {
        mode = 'label';
        stickEl = null;
        setLabel(labeled.getAttribute('data-cursor') || '');
      } else if (labeled || interactive) {
        mode = 'hover';
        stickEl = null;
        setLabel('');
      } else {
        mode = 'idle';
        stickEl = null;
        setLabel('');
      }
      ring.dataset.mode = mode;
    };

    const onMove = (e: PointerEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (isHidden) {
        isHidden = false;
        ringX = dotX = mouseX;
        ringY = dotY = mouseY;
        trailPts.length = 0;
        ring.style.opacity = '1';
        dot.style.opacity = '1';
      }
      resolveTarget(e.target);
    };

    // Elements under a still pointer can change while the page scrolls.
    const onScroll = () => {
      if (isHidden) return;
      resolveTarget(document.elementFromPoint(mouseX, mouseY));
    };

    const onDown = (e: PointerEvent) => {
      isPressed = true;
      soundEngine.unlock();
      if (e.target instanceof Element && e.target.closest('a, button, [role="button"]')) {
        soundEngine.playClick();
      }
      pulseEl.style.left = `${e.clientX}px`;
      pulseEl.style.top = `${e.clientY}px`;
      pulseEl.animate(
        [
          { transform: 'translate(-50%, -50%) scale(0.3)', opacity: 0.8 },
          { transform: 'translate(-50%, -50%) scale(2.8)', opacity: 0 },
        ],
        { duration: 560, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
      );
    };
    const onUp = () => {
      isPressed = false;
    };
    const onLeave = () => {
      isHidden = true;
      ring.style.opacity = '0';
      dot.style.opacity = '0';
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);

    let rafId = 0;
    let prev = performance.now();
    let trailWasDrawn = false;

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      const dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;

      // ---- Resolve where the ring wants to be ----
      let tx = mouseX;
      let ty = mouseY;
      let tw = 36;
      let th = 36;
      let tr = 18;

      if (mode === 'stick' && stickEl && stickEl.isConnected) {
        const r = stickEl.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        // Hug the element, with a slight lean toward the pointer.
        tx = cx + (mouseX - cx) * 0.12;
        ty = cy + (mouseY - cy) * 0.12;
        tw = r.width + 10;
        th = r.height + 10;
        tr = Math.min(stickRadius + 5, Math.min(tw, th) / 2);
      } else if (mode === 'label') {
        tw = th = 88;
        tr = 44;
      } else if (mode === 'hover') {
        tw = th = 56;
        tr = 28;
      } else if (mode === 'text') {
        tw = 2;
        th = 28;
        tr = 1;
      }

      if (isPressed) {
        tw *= 0.86;
        th *= 0.86;
      }

      const posEase = 1 - Math.exp(-(mode === 'stick' ? 20 : 15) * dt);
      const sizeEase = 1 - Math.exp(-16 * dt);
      const prevRingX = ringX;
      const prevRingY = ringY;
      ringX += (tx - ringX) * posEase;
      ringY += (ty - ringY) * posEase;
      w += (tw - w) * sizeEase;
      h += (th - h) * sizeEase;
      radius += (tr - radius) * sizeEase;

      const dotEase = 1 - Math.exp(-38 * dt);
      dotX += (mouseX - dotX) * dotEase;
      dotY += (mouseY - dotY) * dotEase;

      // ---- Velocity stretch (free-floating states only) ----
      const vx = (ringX - prevRingX) / Math.max(dt, 0.001);
      const vy = (ringY - prevRingY) / Math.max(dt, 0.001);
      const speed = Math.hypot(vx, vy);
      const canStretch = !prefersReduced && (mode === 'idle' || mode === 'hover');
      const targetStretch = canStretch ? Math.min(speed / 2600, 0.42) : 0;
      stretch += (targetStretch - stretch) * (1 - Math.exp(-12 * dt));
      if (speed > 40) angle = Math.atan2(vy, vx);

      ring.style.width = `${w.toFixed(2)}px`;
      ring.style.height = `${h.toFixed(2)}px`;
      ring.style.borderRadius = `${radius.toFixed(2)}px`;
      ring.style.transform =
        `translate3d(${ringX.toFixed(2)}px, ${ringY.toFixed(2)}px, 0) translate(-50%, -50%)` +
        (stretch > 0.004
          ? ` rotate(${angle.toFixed(3)}rad) scale(${(1 + stretch).toFixed(3)}, ${(1 - stretch * 0.55).toFixed(3)})`
          : '');

      const dotScale = mode === 'label' || mode === 'stick' || mode === 'text' ? 0 : isPressed ? 1.9 : 1;
      dot.style.transform = `translate3d(${dotX.toFixed(2)}px, ${dotY.toFixed(2)}px, 0) translate(-50%, -50%) scale(${dotScale})`;

      // ---- Saffron ribbon trail ----
      if (!tctx || prefersReduced) return;
      if (!isHidden) {
        trailPts.unshift({ x: dotX, y: dotY });
        if (trailPts.length > TRAIL_POINTS) trailPts.pop();
      } else if (trailPts.length) {
        trailPts.pop();
      }

      // Measure the ribbon length; skip drawing when the pointer is at rest.
      let len = 0;
      for (let i = 1; i < trailPts.length; i++) {
        len += Math.hypot(trailPts[i].x - trailPts[i - 1].x, trailPts[i].y - trailPts[i - 1].y);
      }
      if (len < 2) {
        if (trailWasDrawn) {
          tctx.clearRect(0, 0, trail.width, trail.height);
          trailWasDrawn = false;
        }
        return;
      }

      tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      tctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      tctx.lineCap = 'round';
      tctx.lineJoin = 'round';
      for (let i = 1; i < trailPts.length; i++) {
        const t = 1 - i / trailPts.length;
        tctx.strokeStyle = `rgba(217, 93, 36, ${(t * 0.55).toFixed(3)})`;
        tctx.lineWidth = Math.max(0.5, t * 5.5);
        tctx.beginPath();
        tctx.moveTo(trailPts[i - 1].x, trailPts[i - 1].y);
        tctx.lineTo(trailPts[i].x, trailPts[i].y);
        tctx.stroke();
      }
      trailWasDrawn = true;
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      document.body.classList.remove('has-custom-cursor');
      window.removeEventListener('resize', sizeTrail);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('scroll', onScroll);
      document.documentElement.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <>
      <canvas
        ref={trailRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[9996] h-screen w-screen hidden [@media(hover:hover)_and_(pointer:fine)]:block"
      />
      {/* Click shockwave */}
      <div
        ref={pulseRef}
        aria-hidden="true"
        style={{ opacity: 0 }}
        className="pointer-events-none fixed top-0 left-0 z-[9997] w-10 h-10 rounded-full border border-[#D95D24]"
      />
      {/* Precision dot */}
      <div
        ref={dotRef}
        aria-hidden="true"
        style={{ opacity: 0 }}
        className="pointer-events-none fixed top-0 left-0 z-[9999] w-2 h-2 rounded-full bg-[#D95D24] transition-opacity duration-200 will-change-transform"
      />
      {/* Liquid ring */}
      <div
        ref={ringRef}
        aria-hidden="true"
        data-mode="idle"
        style={{ opacity: 0, width: 36, height: 36 }}
        className="cursor-ring pointer-events-none fixed top-0 left-0 z-[9998] flex items-center justify-center will-change-transform"
      >
        <span
          ref={labelRef}
          className="font-mono text-[10px] font-semibold tracking-[0.2em] uppercase text-[#EAE8E3] select-none text-center leading-none"
        />
      </div>
    </>
  );
}
