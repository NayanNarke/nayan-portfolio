import { useEffect, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';

/**
 * Destructible particle wordmark.
 *
 * The name is sampled into thousands of particles that assemble as the footer
 * scrolls into view. The pointer pushes them aside like a force field; a click
 * detonates a shockwave that blows the letters apart before they spring home.
 * Particles glow saffron → gold in proportion to how far they are from home.
 */

const TEXT = 'NAYAN NARKE';
const PALETTE = ['#EAE8E3', '#F0B48A', '#E5A03D', '#D95D24'];

interface Particle {
  hx: number;
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export function ShatterWordmark() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let particles: Particle[] = [];
    let cssW = 0;
    let cssH = 0;
    let dpr = 1;
    let dot = 2;
    let inView = false;
    let rafId = 0;
    let disposed = false;
    let hasAssembled = false;

    const pointer = { x: -9999, y: -9999, active: false };

    const build = async () => {
      try {
        await document.fonts.load('600 120px "Clash Display"');
      } catch {
        // Fallback font is fine.
      }
      if (disposed) return;

      cssW = wrap.clientWidth;
      const fontSize = Math.max(44, cssW * 0.128);
      cssH = Math.round(fontSize * 1.02);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      canvas.style.height = `${cssH}px`;

      const step = cssW > 1100 ? 4 : cssW > 640 ? 3 : 2;
      dot = Math.max(1.4, step - 0.9);

      const off = document.createElement('canvas');
      off.width = cssW;
      off.height = cssH;
      const octx = off.getContext('2d', { willReadFrequently: true });
      if (!octx) return;
      octx.fillStyle = '#fff';
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.font = `600 ${fontSize}px "Clash Display", "Satoshi", sans-serif`;
      // Fit exactly to the available width
      const measured = octx.measureText(TEXT).width;
      const fit = Math.min(1, (cssW * 0.98) / measured);
      octx.font = `600 ${fontSize * fit}px "Clash Display", "Satoshi", sans-serif`;
      octx.fillText(TEXT, cssW / 2, cssH * 0.54);

      const img = octx.getImageData(0, 0, cssW, cssH).data;
      const next: Particle[] = [];
      for (let y = 0; y < cssH; y += step) {
        for (let x = 0; x < cssW; x += step) {
          if (img[(y * cssW + x) * 4 + 3] > 128) {
            const startScattered = !prefersReduced && !hasAssembled;
            next.push({
              hx: x,
              hy: y,
              x: startScattered ? Math.random() * cssW : x,
              y: startScattered ? cssH * (Math.random() * 2.2 - 0.6) : y,
              vx: 0,
              vy: 0,
            });
          }
        }
      }
      particles = next;
      draw();
      if (inView) start();
    };

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      // Bucket by displacement so we only switch fillStyle 4 times per frame.
      const buckets: Particle[][] = [[], [], [], []];
      for (const p of particles) {
        const d = Math.abs(p.x - p.hx) + Math.abs(p.y - p.hy);
        const b = d < 3 ? 0 : d < 26 ? 1 : d < 90 ? 2 : 3;
        buckets[b].push(p);
      }
      for (let b = 0; b < 4; b++) {
        if (!buckets[b].length) continue;
        ctx.fillStyle = PALETTE[b];
        for (const p of buckets[b]) ctx.fillRect(p.x, p.y, dot, dot);
      }
    };

    const simulate = () => {
      let energy = 0;
      const R = Math.max(70, cssW * 0.075);
      const R2 = R * R;
      for (const p of particles) {
        // Spring home
        p.vx += (p.hx - p.x) * 0.042;
        p.vy += (p.hy - p.y) * 0.042;

        // Pointer force field
        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < R2 && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const f = (1 - d / R) * 5.2;
            p.vx += (dx / d) * f;
            p.vy += (dy / d) * f;
          }
        }

        p.vx *= 0.84;
        p.vy *= 0.84;
        p.x += p.vx;
        p.y += p.vy;
        energy += Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.hx - p.x) * 0.05 + Math.abs(p.hy - p.y) * 0.05;
      }
      return energy / Math.max(1, particles.length);
    };

    const loop = () => {
      if (disposed || !inView) {
        rafId = 0;
        return;
      }
      const avgEnergy = simulate();
      draw();
      if (avgEnergy < 0.02 && !pointer.active) {
        // Fully settled: snap home and sleep until disturbed.
        for (const p of particles) {
          p.x = p.hx;
          p.y = p.hy;
          p.vx = p.vy = 0;
        }
        hasAssembled = true;
        draw();
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(loop);
    };

    const start = () => {
      if (prefersReduced) {
        draw();
        return;
      }
      if (!rafId) rafId = requestAnimationFrame(loop);
    };

    const toLocal = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const onMove = (e: PointerEvent) => {
      if (prefersReduced) return;
      const { x, y } = toLocal(e);
      pointer.x = x;
      pointer.y = y;
      pointer.active = true;
      start();
    };
    const onLeave = () => {
      pointer.active = false;
    };
    const onDown = (e: PointerEvent) => {
      if (prefersReduced) return;
      const { x, y } = toLocal(e);
      const blast = Math.max(260, cssW * 0.32);
      let hit = 0;
      for (const p of particles) {
        const dx = p.x - x;
        const dy = p.y - y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < blast) {
          const f = (1 - d / blast) * (30 + Math.random() * 26);
          const spin = (Math.random() - 0.5) * 0.9;
          p.vx += (dx / d) * f + -dy / d * f * spin;
          p.vy += (dy / d) * f + dx / d * f * spin - Math.random() * 6;
          hit++;
        }
      }
      soundEngine.unlock();
      soundEngine.playShatter(Math.min(1.3, hit / 1500 + 0.4));
      start();
    };

    canvas.addEventListener('pointermove', onMove, { passive: true });
    canvas.addEventListener('pointerleave', onLeave, { passive: true });
    canvas.addEventListener('pointerdown', onDown, { passive: true });

    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView) start();
      },
      { threshold: 0.15 }
    );
    io.observe(wrap);

    let lastW = 0;
    let resizeTimer = 0;
    const ro = new ResizeObserver(() => {
      const w = wrap.clientWidth;
      if (Math.abs(w - lastW) < 2) return;
      lastW = w;
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(build, 120);
    });
    ro.observe(wrap);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(resizeTimer);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, []);

  return (
    <div ref={wrapRef} className="relative w-full select-none">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Nayan Narke"
        data-cursor=""
        className="block w-full touch-pan-y"
      />
      <p className="mt-3 text-center font-mono text-[10px] tracking-[0.28em] uppercase text-[#EAE8E3]/45">
        Move through the name · Click to shatter it
      </p>
    </div>
  );
}
