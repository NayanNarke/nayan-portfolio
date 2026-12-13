import { useEffect, useRef, useState } from 'react';
import { HERO_BEATS, TOTAL_FRAMES } from '../data/portfolio';
import { subscribeScroll } from '../hooks/useLenisScroll';

type DecodedFrame = ImageBitmap | HTMLImageElement;

function getFrameUrl(index: number): string {
  const padded = String(index + 1).padStart(3, '0');
  return `/frames/frame_${padded}.webp`;
}

async function decodeFrame(index: number): Promise<DecodedFrame> {
  const url = getFrameUrl(index);
  if (typeof createImageBitmap === 'function') {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Frame ${index} fetch failed`);
    const blob = await res.blob();
    return createImageBitmap(blob);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    img.onload = () => resolve(img);
    img.onerror = reject;
  });
}

function getFrameDimensions(frame: DecodedFrame): { w: number; h: number } {
  if (frame instanceof ImageBitmap) {
    return { w: frame.width, h: frame.height };
  }
  return { w: frame.naturalWidth || 1440, h: frame.naturalHeight || 810 };
}

function smoothStep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function beatEnvelope(p: number, start: number, end: number, fade = 0.055): number {
  if (p <= start - fade || p >= end + fade) return 0;
  const fadeIn = start === 0 ? 1 : smoothStep(start - fade, start + fade * 0.6, p);
  const fadeOut = end >= 0.99 ? 1 : 1 - smoothStep(end - fade * 0.6, end + fade, p);
  return Math.min(fadeIn, fadeOut);
}

export function ScrollSequenceHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const curtainRef = useRef<HTMLDivElement>(null);
  const frameCounterRef = useRef<HTMLSpanElement>(null);
  const progressRailRef = useRef<HTMLDivElement>(null);
  const beatRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [ready, setReady] = useState(false);
  const [loadPct, setLoadPct] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const frames: (DecodedFrame | null)[] = new Array(TOTAL_FRAMES).fill(null);

    let sectionTop = 0;
    let sectionScrollable = 1;
    let canvasW = window.innerWidth;
    let canvasH = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    let targetFrame = 0;
    let smoothFrame = 0;
    let lastDrawnFrame = -1;
    let forceRedraw = true;
    let currentScrollY = window.scrollY;
    let inView = true;

    const measureLayout = () => {
      const section = sectionRef.current;
      const canvas = canvasRef.current;
      if (!section || !canvas) return;

      const rect = section.getBoundingClientRect();
      sectionTop = rect.top + window.scrollY;
      sectionScrollable = Math.max(1, section.offsetHeight - window.innerHeight);

      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvasW = canvas.clientWidth || window.innerWidth;
      canvasH = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(canvasW * dpr);
      canvas.height = Math.round(canvasH * dpr);
      forceRedraw = true;
    };

    measureLayout();

    const resizeObserver = new ResizeObserver(measureLayout);
    if (sectionRef.current) resizeObserver.observe(sectionRef.current);
    window.addEventListener('resize', measureLayout, { passive: true });

    const updateTargetFromScroll = (scrollY: number) => {
      currentScrollY = scrollY;
      const rawP = (scrollY - sectionTop) / sectionScrollable;
      const clamped = Math.min(1, Math.max(0, rawP));
      targetFrame = clamped * (TOTAL_FRAMES - 1);
    };

    const unsubScroll = subscribeScroll(({ scrollY }) => {
      updateTargetFromScroll(scrollY);
    });

    const findBestFrame = (desiredIdx: number): DecodedFrame | null => {
      if (frames[desiredIdx]) return frames[desiredIdx];
      for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
        if (desiredIdx - offset >= 0 && frames[desiredIdx - offset]) {
          return frames[desiredIdx - offset];
        }
        if (desiredIdx + offset < TOTAL_FRAMES && frames[desiredIdx + offset]) {
          return frames[desiredIdx + offset];
        }
      }
      return null;
    };

    const drawFrameCover = (
      ctx: CanvasRenderingContext2D,
      frame: DecodedFrame,
      alpha = 1
    ) => {
      const { w: imgW, h: imgH } = getFrameDimensions(frame);
      const scale = Math.max(canvasW / imgW, canvasH / imgH) * 1.045;
      const drawW = imgW * scale;
      const drawH = imgH * scale;
      const dx = (canvasW - drawW) * 0.5;
      const dy = (canvasH - drawH) * 0.48;
      ctx.globalAlpha = alpha;
      ctx.drawImage(frame, dx, dy, drawW, drawH);
    };

    const keyframeIndices: number[] = [0];
    for (let i = 12; i < TOTAL_FRAMES; i += 12) keyframeIndices.push(i);
    if (!keyframeIndices.includes(TOTAL_FRAMES - 1)) keyframeIndices.push(TOTAL_FRAMES - 1);

    const remainingSet = new Set<number>();
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      if (!keyframeIndices.includes(i)) remainingSet.add(i);
    }

    const markLoaded = (idx: number, bmp: DecodedFrame) => {
      if (cancelled) {
        if (bmp instanceof ImageBitmap) bmp.close();
        return;
      }
      frames[idx] = bmp;
      if (Math.abs(idx - Math.round(smoothFrame)) <= 6) {
        forceRedraw = true;
      }
    };

    const runPreload = async () => {
      let keyDone = 0;
      await Promise.all(
        keyframeIndices.map(async (idx) => {
          try {
            const bmp = await decodeFrame(idx);
            markLoaded(idx, bmp);
          } catch {
            // Skip gracefully
          } finally {
            keyDone++;
            if (!cancelled) {
              setLoadPct(Math.round((keyDone / keyframeIndices.length) * 100));
            }
          }
        })
      );

      if (cancelled) return;
      forceRedraw = true;
      setReady(true);

      const pickNextNearest = (): number | null => {
        if (remainingSet.size === 0) return null;
        const focus = Math.round(targetFrame);
        let bestIdx = -1;
        let bestDist = Infinity;
        for (const candidate of remainingSet) {
          const d = Math.abs(candidate - focus);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = candidate;
          }
        }
        if (bestIdx !== -1) remainingSet.delete(bestIdx);
        return bestIdx === -1 ? null : bestIdx;
      };

      const worker = async () => {
        while (!cancelled) {
          const nextIdx = pickNextNearest();
          if (nextIdx === null) break;
          try {
            const bmp = await decodeFrame(nextIdx);
            markLoaded(nextIdx, bmp);
          } catch {
            // Continue queue
          }
        }
      };

      const workerCount =
        typeof navigator !== 'undefined' && navigator.hardwareConcurrency <= 4 ? 3 : 5;
      await Promise.all(Array.from({ length: workerCount }, () => worker()));
    };

    const safetyTimer = window.setTimeout(() => {
      if (!cancelled) setReady(true);
    }, 1800);

    runPreload();

    let rafId = 0;
    let prevNow = performance.now();

    const beatRanges: [number, number][] = [
      [0.0, 0.2],
      [0.23, 0.47],
      [0.5, 0.76],
      [0.79, 0.95],
    ];

    const renderLoop = (now: number) => {
      if (!inView || cancelled) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(renderLoop);
      const dt = Math.min((now - prevNow) / 1000, 0.05);
      prevNow = now;

      const diff = targetFrame - smoothFrame;
      if (Math.abs(diff) < 0.01) {
        smoothFrame = targetFrame;
      } else {
        const factor = 1 - Math.exp(-15 * dt);
        smoothFrame += diff * factor;
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', { alpha: false });
      const needsDraw = forceRedraw || Math.abs(smoothFrame - lastDrawnFrame) > 0.002;

      if (ctx && canvas && needsDraw) {
        const baseIdx = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.floor(smoothFrame)));
        const nextIdx = Math.min(TOTAL_FRAMES - 1, baseIdx + 1);
        const frac = smoothFrame - baseIdx;

        const baseFrame = findBestFrame(baseIdx);
        if (baseFrame) {
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.fillStyle = '#f2f2f0';
          ctx.fillRect(0, 0, canvasW, canvasH);

          drawFrameCover(ctx, baseFrame, 1);

          const isMoving = Math.abs(targetFrame - smoothFrame) > 0.03;
          const nextFrame = frames[nextIdx];
          if (isMoving && nextFrame && nextIdx !== baseIdx && frac > 0.08 && frac < 0.92) {
            drawFrameCover(ctx, nextFrame, frac);
          }

          ctx.restore();
          lastDrawnFrame = smoothFrame;
          forceRedraw = false;
        }
      }

      const progress = smoothFrame / (TOTAL_FRAMES - 1);

      if (frameCounterRef.current) {
        const frameNum = String(
          Math.min(TOTAL_FRAMES, Math.max(1, Math.round(smoothFrame) + 1))
        ).padStart(3, '0');
        frameCounterRef.current.textContent = `SEQ // ${frameNum} — ${TOTAL_FRAMES}`;
      }

      if (progressRailRef.current) {
        progressRailRef.current.style.transform = `scaleY(${Math.max(0.02, progress)})`;
      }

      if (curtainRef.current) {
        const curtainP = smoothStep(0.87, 0.995, progress);
        curtainRef.current.style.opacity = String(curtainP);
      }

      beatRanges.forEach(([start, end], idx) => {
        const el = beatRefs.current[idx];
        if (!el) return;
        const opacity = beatEnvelope(progress, start, end);
        el.style.opacity = String(opacity);
        const center = (start + end) * 0.5;
        const shiftY = idx === 0 ? -progress * 80 : (progress - center) * -55;
        el.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0)`;
        el.style.visibility = opacity > 0.01 ? 'visible' : 'hidden';
      });
    };

    updateTargetFromScroll(currentScrollY);
    rafId = requestAnimationFrame(renderLoop);

    const viewObserver = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView && rafId === 0 && !cancelled) {
          prevNow = performance.now();
          forceRedraw = true;
          rafId = requestAnimationFrame(renderLoop);
        }
      },
      { threshold: 0.01 }
    );
    if (sectionRef.current) viewObserver.observe(sectionRef.current);

    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
      cancelAnimationFrame(rafId);
      viewObserver.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('resize', measureLayout);
      unsubScroll();
      frames.forEach((f) => {
        if (f instanceof ImageBitmap) f.close();
      });
    };
  }, []);

  return (
    <section
      id="story"
      ref={sectionRef}
      className="relative h-[520vh] w-full bg-[#f2f2f0]"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          aria-label="Scroll-driven visual transformation of Nayan Narke"
        />

        {/* Subtle luminous studio edge feather */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, transparent 56%, rgba(234,232,227,0.5) 100%)',
          }}
        />

        {/* BEAT 01: Editorial Split Flanking Portrait */}
        <div
          ref={(el) => {
            beatRefs.current[0] = el;
          }}
          className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between px-6 pt-24 pb-8 md:px-14 md:pt-28 md:pb-12"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 items-end md:items-center gap-6 my-auto">
            <div className="md:col-span-5">
              <p className="font-mono text-[10px] tracking-[0.28em] uppercase text-[#0D0D0C]/55 mb-3">
                {HERO_BEATS[0].eyebrow}
              </p>
              <h1
                data-split="manual"
                style={{ ['--d' as string]: '0ms' }}
                className={`hero-title font-display text-5xl sm:text-7xl lg:text-[6.2rem] font-semibold tracking-[-0.035em] text-[#0D0D0C] leading-[0.88] ${
                  ready ? 'is-split-in' : ''
                }`}
              >
                {HERO_BEATS[0].titleLead}
                <br />
                <span className="font-serif italic font-normal text-[#D95D24]">
                  {HERO_BEATS[0].titleItalic}
                </span>
              </h1>
            </div>

            <div className="hidden md:block md:col-span-3" />

            <div className="md:col-span-4 md:text-right space-y-4">
              <div className="inline-flex flex-wrap md:justify-end gap-1.5">
                {['Design × Dev', 'AI × Video', 'Marketing × Product'].map((role) => (
                  <span
                    key={role}
                    className="px-3 py-1 rounded-full border border-[#0D0D0C]/15 text-[11px] font-mono uppercase tracking-[0.14em] text-[#0D0D0C]/80 bg-[#EAE8E3]/65 backdrop-blur-sm"
                  >
                    {role}
                  </span>
                ))}
              </div>
              <p className="text-xs md:text-sm font-medium text-[#0D0D0C]/80 max-w-xs md:ml-auto leading-relaxed">
                {HERO_BEATS[0].note}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#0D0D0C]/12 pt-4 text-[#0D0D0C]/70">
            <div className="flex items-center gap-3">
              <div className="w-5 h-8 rounded-full border border-[#0D0D0C]/30 flex justify-center pt-1.5">
                <div className="w-1 h-2 rounded-full bg-[#D95D24] animate-scroll-cue" />
              </div>
              <span className="font-mono text-[10px] tracking-[0.24em] uppercase">
                Scroll to unfold sequence · Click anywhere for sound
              </span>
            </div>
            <span className="hidden sm:inline font-mono text-[10px] tracking-[0.24em] uppercase">
              Creative Technologist
            </span>
          </div>
        </div>

        {/* BEAT 02: Pure Swiss Editorial Overlay (No boxy card) */}
        <div
          ref={(el) => {
            beatRefs.current[1] = el;
          }}
          style={{ opacity: 0, visibility: 'hidden' }}
          className="pointer-events-none absolute inset-x-0 bottom-10 md:bottom-16 z-10 px-6 md:px-14"
        >
          <div className="max-w-lg border-l-2 border-[#D95D24] pl-5 md:pl-7 py-1">
            <p className="font-mono text-[10px] tracking-[0.28em] uppercase text-[#D95D24] mb-2">
              {HERO_BEATS[1].eyebrow}
            </p>
            <h2 className="font-display text-3xl sm:text-5xl md:text-6xl font-semibold tracking-tight text-[#0D0D0C] leading-[0.92] mb-3">
              {HERO_BEATS[1].titleLead}{' '}
              <span className="font-serif italic font-normal text-[#0D0D0C]/75">
                {HERO_BEATS[1].titleItalic}
              </span>
            </h2>
            <p className="text-xs md:text-sm text-[#0D0D0C]/75 leading-relaxed max-w-md">
              {HERO_BEATS[1].subtitle}
            </p>
          </div>
        </div>

        {/* BEAT 03: Right Editorial Hairline Block */}
        <div
          ref={(el) => {
            beatRefs.current[2] = el;
          }}
          style={{ opacity: 0, visibility: 'hidden' }}
          className="pointer-events-none absolute inset-0 z-10 flex items-end md:items-center justify-end px-6 pb-12 md:px-14"
        >
          <div className="max-w-sm border-r-2 border-[#D95D24] pr-5 md:pr-7 text-right">
            <p className="font-mono text-[10px] tracking-[0.28em] uppercase text-[#D95D24] mb-2">
              {HERO_BEATS[2].eyebrow}
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[#0D0D0C] leading-[0.92] mb-3">
              {HERO_BEATS[2].titleLead}{' '}
              <span className="font-serif italic font-normal text-[#D95D24]">
                {HERO_BEATS[2].titleItalic}
              </span>
            </h2>
            <p className="text-xs md:text-sm text-[#0D0D0C]/75 leading-relaxed">
              {HERO_BEATS[2].subtitle}
            </p>
          </div>
        </div>

        {/* BEAT 04: Handoff into Carbon Ink + 3D World */}
        <div
          ref={(el) => {
            beatRefs.current[3] = el;
          }}
          style={{ opacity: 0, visibility: 'hidden' }}
          className="pointer-events-none absolute inset-x-0 bottom-12 md:bottom-16 z-20 px-6 md:px-14"
        >
          <div className="max-w-lg text-[#EAE8E3] mix-blend-difference">
            <p className="font-mono text-[10px] tracking-[0.28em] uppercase mb-2 opacity-80">
              {HERO_BEATS[3].eyebrow}
            </p>
            <h2 className="font-display text-4xl sm:text-6xl font-semibold tracking-tight leading-[0.9] mb-3">
              {HERO_BEATS[3].titleLead}{' '}
              <span className="font-serif italic font-normal">
                {HERO_BEATS[3].titleItalic}
              </span>
            </h2>
            <p className="text-xs md:text-sm opacity-80 leading-relaxed">
              {HERO_BEATS[3].subtitle}
            </p>
          </div>
        </div>

        {/* Telemetry Rail */}
        <div className="pointer-events-none hidden sm:flex flex-col items-end gap-3 absolute right-6 bottom-12 z-20 mix-blend-difference text-white">
          <span
            ref={frameCounterRef}
            className="font-mono text-[10px] tracking-[0.24em] uppercase opacity-75 tabular-nums"
          >
            SEQ // 001 — {TOTAL_FRAMES}
          </span>
          <div className="w-[1px] h-16 bg-white/25 overflow-hidden">
            <div
              ref={progressRailRef}
              className="w-full h-full bg-[#D95D24] origin-top"
              style={{ transform: 'scaleY(0.02)' }}
            />
          </div>
        </div>

        {/* Smooth atmospheric transition into Carbon Ink (#0D0D0C) */}
        <div
          ref={curtainRef}
          style={{ opacity: 0 }}
          className="pointer-events-none absolute inset-0 z-15 bg-gradient-to-b from-[#0D0D0C]/40 via-[#0D0D0C]/88 to-[#0D0D0C]"
        />

        {/* Exhibition Curtain Preloader */}
        <div
          className={`fixed inset-0 z-[70] bg-[#0D0D0C] text-[#EAE8E3] flex flex-col justify-between p-8 md:p-14 transition-transform duration-1000 ease-[cubic-bezier(0.77,0,0.175,1)] ${
            ready ? '-translate-y-full pointer-events-none' : 'translate-y-0'
          }`}
        >
          <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.24em] uppercase text-[#EAE8E3]/55">
            <span>NAYAN NARKE — PORTFOLIO</span>
            <span>LOADING FRAMES</span>
          </div>

          <div className="my-auto">
            <div className="mb-4 flex overflow-hidden font-display text-2xl md:text-4xl font-semibold tracking-tight" aria-label="Nayan Narke">
              {'NAYAN NARKE'.split('').map((ch, i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className="preloader-letter inline-block"
                  style={{ animationDelay: `${120 + i * 45}ms` }}
                >
                  {ch === ' ' ? '\u00A0' : ch}
                </span>
              ))}
              <span className="ml-3 self-end mb-1.5 font-serif italic font-normal text-base md:text-xl text-[#D95D24] preloader-letter" style={{ animationDelay: '700ms' }}>
                edition {new Date().getFullYear()}
              </span>
            </div>
            <div className="font-display text-[18vw] md:text-[13vw] font-semibold tracking-tighter leading-none tabular-nums">
              {String(loadPct).padStart(3, '0')}
              <span className="text-[#D95D24]">%</span>
            </div>
            <div className="mt-6 w-full h-[1px] bg-[#EAE8E3]/15 overflow-hidden">
              <div
                className="h-full bg-[#D95D24] transition-all duration-150 ease-out"
                style={{ width: `${loadPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.2em] uppercase text-[#EAE8E3]/45">
            <span>DEVELOPER · DESIGNER · DIRECTOR</span>
            <span>293 FRAMES // WEBP</span>
          </div>
        </div>
      </div>
    </section>
  );
}
