import { useEffect, useRef } from 'react';

interface KineticFieldCanvasProps {
  mode: number;
  accentColor: string;
}

export function KineticFieldCanvas({ mode, accentColor }: KineticFieldCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  const colorRef = useRef(accentColor);

  useEffect(() => {
    modeRef.current = mode;
    colorRef.current = accentColor;
  }, [mode, accentColor]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = canvas.clientWidth || 460;
    let h = canvas.clientHeight || 460;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      w = canvas.clientWidth || 460;
      h = canvas.clientHeight || 460;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let ptrX = w * 0.5;
    let ptrY = h * 0.5;
    let smoothX = ptrX;
    let smoothY = ptrY;

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      ptrX = e.clientX - rect.left;
      ptrY = e.clientY - rect.top;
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

    let rafId = 0;
    let prev = performance.now();
    let t = 0;

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      const dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;
      if (!isVisible) return;

      t += dt;
      const ease = 1 - Math.exp(-8 * dt);
      smoothX += (ptrX - smoothX) * ease;
      smoothY += (ptrY - smoothY) * ease;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const m = modeRef.current;
      const accent = colorRef.current;

      if (m === 0) {
        // Mode 0: Engineering Spring-Lattice Field
        const cols = 13;
        const rows = 13;
        const pad = 36;
        const stepX = (w - pad * 2) / (cols - 1);
        const stepY = (h - pad * 2) / (rows - 1);

        const pts: { x: number; y: number }[][] = [];
        for (let r = 0; r < rows; r++) {
          pts[r] = [];
          for (let c = 0; c < cols; c++) {
            const bx = pad + c * stepX;
            const by = pad + r * stepY;
            const dx = bx - smoothX;
            const dy = by - smoothY;
            const dist = Math.hypot(dx, dy);
            const push = Math.max(0, 1 - dist / 140) * 26;
            const wave = Math.sin(t * 2.1 + c * 0.45 + r * 0.45) * 4;
            const ang = Math.atan2(dy, dx);
            pts[r][c] = {
              x: bx + Math.cos(ang) * push + wave,
              y: by + Math.sin(ang) * push + wave,
            };
          }
        }

        ctx.strokeStyle = 'rgba(13, 13, 12, 0.14)';
        ctx.lineWidth = 1;
        for (let r = 0; r < rows; r++) {
          ctx.beginPath();
          for (let c = 0; c < cols; c++) {
            const p = pts[r][c];
            if (c === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
          ctx.stroke();
        }
        for (let c = 0; c < cols; c++) {
          ctx.beginPath();
          for (let r = 0; r < rows; r++) {
            const p = pts[r][c];
            if (r === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
          ctx.stroke();
        }

        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const p = pts[r][c];
            const dist = Math.hypot(p.x - smoothX, p.y - smoothY);
            const hot = dist < 95;
            ctx.fillStyle = hot ? accent : '#0D0D0C';
            ctx.beginPath();
            ctx.arc(p.x, p.y, hot ? 2.8 : 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (m === 1) {
        // Mode 1: Silk Topographic Bezier Contours
        const lines = 18;
        const influenceY = (smoothY / h - 0.5) * 70;
        for (let i = 0; i < lines; i++) {
          const frac = i / (lines - 1);
          const yBase = 48 + frac * (h - 96);
          ctx.beginPath();
          ctx.lineWidth = i % 4 === 0 ? 1.8 : 0.9;
          ctx.strokeStyle = i % 4 === 0 ? accent : 'rgba(13, 13, 12, 0.28)';

          for (let x = 24; x <= w - 24; x += 10) {
            const nx = (x - w * 0.5) / w;
            const y =
              yBase +
              Math.sin(nx * 5.2 + t * 1.4 + i * 0.35) * 22 +
              Math.cos(nx * 2.8 - t * 0.9 + i * 0.2) * 14 +
              influenceY * Math.exp(-Math.pow((x - smoothX) / 140, 2));
            if (x === 24) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else if (m === 2) {
        // Mode 2: Cinema Timecode Acoustic Spectrum
        const bars = 42;
        const padX = 36;
        const usableW = w - padX * 2;
        const barW = usableW / bars;
        const midY = h * 0.5;
        const focus = (smoothX - padX) / Math.max(1, usableW);

        for (let i = 0; i < bars; i++) {
          const u = i / (bars - 1);
          const prox = Math.exp(-Math.pow((u - focus) * 4.5, 2));
          const amp =
            24 +
            Math.abs(Math.sin(t * 3.1 + i * 0.38)) * (h * 0.24) +
            prox * (h * 0.14);
          const x = padX + i * barW + barW * 0.25;
          ctx.fillStyle = prox > 0.35 ? accent : 'rgba(13, 13, 12, 0.72)';
          ctx.fillRect(x, midY - amp * 0.5, Math.max(2, barW * 0.48), amp);
        }

        // Playhead hairline
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(smoothX, 28);
        ctx.lineTo(smoothX, h - 28);
        ctx.stroke();
      } else {
        // Mode 3: Orbital Strategic Vector Constellation
        const cx = w * 0.5 + (smoothX - w * 0.5) * 0.08;
        const cy = h * 0.5 + (smoothY - h * 0.5) * 0.08;
        const nodes: { x: number; y: number }[] = [];
        const rings = [58, 108, 158];

        rings.forEach((radius, rIdx) => {
          ctx.strokeStyle = 'rgba(13, 13, 12, 0.14)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.stroke();

          const count = 4 + rIdx * 2;
          for (let j = 0; j < count; j++) {
            const ang = (j / count) * Math.PI * 2 + t * (0.42 - rIdx * 0.14);
            nodes.push({
              x: cx + Math.cos(ang) * radius,
              y: cy + Math.sin(ang) * radius,
            });
          }
        });

        ctx.strokeStyle = 'rgba(13, 13, 12, 0.12)';
        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
            if (d < 120) {
              ctx.beginPath();
              ctx.moveTo(nodes[i].x, nodes[i].y);
              ctx.lineTo(nodes[j].x, nodes[j].y);
              ctx.stroke();
            }
          }
        }

        nodes.forEach((n, idx) => {
          ctx.fillStyle = idx % 3 === 0 ? accent : '#0D0D0C';
          ctx.beginPath();
          ctx.arc(n.x, n.y, idx % 3 === 0 ? 4.2 : 2.5, 0, Math.PI * 2);
          ctx.fill();
        });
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
      data-cursor="INTERACT"
      className="w-full h-full block"
      aria-label="Interactive generative discipline canvas"
    />
  );
}
