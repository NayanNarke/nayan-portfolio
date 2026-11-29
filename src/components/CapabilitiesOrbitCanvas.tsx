import { useEffect, useRef } from 'react';

interface CapabilitiesOrbitCanvasProps {
  activeIndex: number;
  accentColor: string;
}

export function CapabilitiesOrbitCanvas({
  activeIndex,
  accentColor,
}: CapabilitiesOrbitCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const indexRef = useRef(activeIndex);
  const colorRef = useRef(accentColor);

  useEffect(() => {
    indexRef.current = activeIndex;
    colorRef.current = accentColor;
  }, [activeIndex, accentColor]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let size = canvas.clientWidth || 340;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      size = canvas.clientWidth || 340;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let ptrX = size * 0.5;
    let ptrY = size * 0.5;
    let smoothX = ptrX;
    let smoothY = ptrY;

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      ptrX = e.clientX - r.left;
      ptrY = e.clientY - r.top;
    };
    canvas.addEventListener('pointermove', onMove, { passive: true });

    let isVisible = true;
    const io = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
      },
      { threshold: 0.02 }
    );
    io.observe(canvas);

    // Pre-allocated nodes for AI / Backend / Database / Swarm visualizations
    const swarm = Array.from({ length: 28 }, (_, i) => ({
      angle: (i / 28) * Math.PI * 2,
      radius: 0.2 + (i % 5) * 0.14,
      speed: (i % 2 === 0 ? 1 : -1) * (0.25 + (i % 4) * 0.12),
    }));

    let rafId = 0;
    let prev = performance.now();
    let t = 0;

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      const dt = Math.min((now - prev) / 1000, 0.04);
      prev = now;
      if (!isVisible) return;

      t += dt;
      const ease = 1 - Math.exp(-8 * dt);
      smoothX += (ptrX - smoothX) * ease;
      smoothY += (ptrY - smoothY) * ease;

      const cx = size * 0.5;
      const cy = size * 0.5;
      const maxR = size * 0.44;
      const mx = (smoothX - cx) / Math.max(1, maxR);
      const my = (smoothY - cy) / Math.max(1, maxR);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      // Clip cleanly to circular aperture
      ctx.beginPath();
      ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
      ctx.clip();

      const idx = indexRef.current;
      const accent = colorRef.current;

      if (idx === 0) {
        // 01 UI/UX Design: Golden-Ratio Silk Contours
        for (let i = 0; i < 14; i++) {
          const frac = i / 13;
          const y0 = cy - maxR * 0.72 + frac * maxR * 1.44;
          ctx.beginPath();
          ctx.strokeStyle = i % 3 === 0 ? accent : 'rgba(13,13,12,0.28)';
          ctx.lineWidth = i % 3 === 0 ? 1.8 : 0.9;
          for (let x = cx - maxR; x <= cx + maxR; x += 8) {
            const nx = (x - cx) / maxR;
            const y =
              y0 +
              Math.sin(nx * 4.5 + t * 1.6 + i * 0.35) * 18 +
              my * 28 * Math.exp(-Math.pow((x - smoothX) / 90, 2));
            if (x === cx - maxR) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else if (idx === 1) {
        // 02 Frontend Development: 3D Spring Lattice Grid
        const n = 9;
        const step = (maxR * 1.55) / (n - 1);
        const start = -maxR * 0.775;
        const pts: { x: number; y: number; hot: boolean }[][] = [];
        for (let r = 0; r < n; r++) {
          pts[r] = [];
          for (let c = 0; c < n; c++) {
            const bx = cx + start + c * step;
            const by = cy + start + r * step;
            const dx = bx - smoothX;
            const dy = by - smoothY;
            const d = Math.hypot(dx, dy);
            const push = Math.max(0, 1 - d / 110) * 20;
            const ang = Math.atan2(dy, dx);
            pts[r][c] = {
              x: bx + Math.cos(ang) * push + Math.sin(t * 2 + c * 0.5) * 3,
              y: by + Math.sin(ang) * push + Math.cos(t * 2 + r * 0.5) * 3,
              hot: d < 75,
            };
          }
        }
        ctx.strokeStyle = 'rgba(13,13,12,0.16)';
        ctx.lineWidth = 1;
        for (let r = 0; r < n; r++) {
          ctx.beginPath();
          for (let c = 0; c < n; c++) {
            if (c === 0) ctx.moveTo(pts[r][c].x, pts[r][c].y);
            else ctx.lineTo(pts[r][c].x, pts[r][c].y);
          }
          ctx.stroke();
        }
        for (let c = 0; c < n; c++) {
          ctx.beginPath();
          for (let r = 0; r < n; r++) {
            if (r === 0) ctx.moveTo(pts[r][c].x, pts[r][c].y);
            else ctx.lineTo(pts[r][c].x, pts[r][c].y);
          }
          ctx.stroke();
        }
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < n; c++) {
            const p = pts[r][c];
            ctx.fillStyle = p.hot ? accent : '#0D0D0C';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.hot ? 2.8 : 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (idx === 2) {
        // 03 Backend Development: Orbital Data Packet Pulses
        const rings = [0.28, 0.52, 0.78];
        rings.forEach((rf, rIdx) => {
          const r = maxR * rf;
          ctx.strokeStyle = 'rgba(13,13,12,0.16)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();

          const count = 3 + rIdx * 2;
          for (let k = 0; k < count; k++) {
            const a = (k / count) * Math.PI * 2 + t * (0.9 - rIdx * 0.25) + mx * 0.6;
            const px = cx + Math.cos(a) * r;
            const py = cy + Math.sin(a) * r;
            ctx.fillStyle = k % 2 === 0 ? accent : '#0D0D0C';
            ctx.beginPath();
            ctx.arc(px, py, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        });
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (idx === 3) {
        // 04 Database & Systems: Relational Hexagonal Matrix
        const layers = [0.32, 0.62, 0.88];
        layers.forEach((lf, li) => {
          const r = maxR * lf;
          const rot = t * (li % 2 === 0 ? 0.25 : -0.2) + mx * 0.4;
          ctx.beginPath();
          for (let s = 0; s <= 6; s++) {
            const a = (s / 6) * Math.PI * 2 + rot;
            const x = cx + Math.cos(a) * r;
            const y = cy + Math.sin(a) * r;
            if (s === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = li === 1 ? accent : 'rgba(13,13,12,0.28)';
          ctx.lineWidth = li === 1 ? 1.8 : 1;
          ctx.stroke();
        });
      } else if (idx === 4) {
        // 05 AI & AI Integration: Synaptic Neural Constellation
        const pts = swarm.map((s) => {
          const a = s.angle + t * s.speed + mx * 0.5;
          const r = maxR * s.radius * (1 + Math.sin(t * 2 + s.angle) * 0.08);
          return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
        });
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
            if (d < maxR * 0.52) {
              ctx.strokeStyle = `rgba(217, 93, 36, ${(1 - d / (maxR * 0.52)) * 0.45})`;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(pts[i].x, pts[i].y);
              ctx.lineTo(pts[j].x, pts[j].y);
              ctx.stroke();
            }
          }
        }
        pts.forEach((p, i) => {
          ctx.fillStyle = i % 3 === 0 ? accent : '#0D0D0C';
          ctx.beginPath();
          ctx.arc(p.x, p.y, i % 3 === 0 ? 3.4 : 2, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (idx === 5) {
        // 06 Creative Technology: Parametric Lissajous Interference
        for (let l = 0; l < 3; l++) {
          ctx.beginPath();
          ctx.strokeStyle = l === 0 ? accent : 'rgba(13,13,12,0.32)';
          ctx.lineWidth = l === 0 ? 1.8 : 1;
          for (let k = 0; k <= 180; k++) {
            const u = (k / 180) * Math.PI * 2;
            const x = cx + Math.sin(u * 3 + t + l * 0.4 + mx) * maxR * 0.72;
            const y = cy + Math.sin(u * 4 + t * 0.8 + l * 0.3 + my) * maxR * 0.72;
            if (k === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else if (idx === 6) {
        // 07 Video Production & Editing: Radial Cinema Waveform
        const bars = 48;
        for (let b = 0; b < bars; b++) {
          const a = (b / bars) * Math.PI * 2 - Math.PI / 2;
          const rIn = maxR * 0.34;
          const amp =
            maxR * 0.12 +
            Math.abs(Math.sin(t * 3.4 + b * 0.45 + mx * 2)) * maxR * 0.34;
          const x1 = cx + Math.cos(a) * rIn;
          const y1 = cy + Math.sin(a) * rIn;
          const x2 = cx + Math.cos(a) * (rIn + amp);
          const y2 = cy + Math.sin(a) * (rIn + amp);
          ctx.strokeStyle = b % 4 === 0 ? accent : 'rgba(13,13,12,0.65)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      } else if (idx === 7) {
        // 08 Digital Marketing & Content: Broadcast Ripples
        const ox = cx + mx * 24;
        const oy = cy + my * 24;
        for (let r = 0; r < 7; r++) {
          const rad = ((r * 26 + t * 44) % maxR) + 8;
          const alpha = Math.max(0, 1 - rad / maxR);
          ctx.strokeStyle = `rgba(217, 93, 36, ${alpha * 0.75})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(ox, oy, rad, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        // 09 Product Development: Unified Spinning Gyroscope
        for (let g = 0; g < 4; g++) {
          const rx = maxR * (0.35 + g * 0.14);
          const ry = rx * (0.42 + 0.35 * Math.abs(Math.sin(t * 0.6 + g)));
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t * (0.4 + g * 0.12) * (g % 2 === 0 ? 1 : -1) + mx * 0.5);
          ctx.strokeStyle = g === 0 ? accent : 'rgba(13,13,12,0.34)';
          ctx.lineWidth = g === 0 ? 1.8 : 1.1;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener('pointermove', onMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-cursor="PLAY"
      className="w-full h-full block rounded-full"
      aria-label="Circular capability physics visualization"
    />
  );
}
