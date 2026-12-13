import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Instagram, Linkedin, Mail, Radio, Twitter } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { SOCIAL_LINKS } from '../data/portfolio';
import { trackConversion } from '../utils/analytics';
import { MagneticButton } from './MagneticButton';

/**
 * 08 // OPEN CHANNELS — the finale, as a radio tuner.
 *
 * Four stations sit on a frequency dial. Between stations the oscilloscope shows static;
 * on a station it locks into that channel's own clean waveform and the readout tunes in.
 * The dial scans by itself (always teasing the next station) until the visitor takes over
 * by moving or dragging across it, clicking a station, or using the arrow keys.
 */

const CHANNEL_ICONS = {
  instagram: Instagram,
  twitter: Twitter,
  linkedin: Linkedin,
  email: Mail,
} as const;

// Decorative FM frequencies for the four stations
const FREQUENCIES = ['92.7', '96.3', '101.1', '104.5'];
const STATION_NAMES = { instagram: 'Instagram', twitter: 'X', linkedin: 'LinkedIn', email: 'Email' } as const;
const DIAL_MIN = 88;
const DIAL_MAX = 108;
const LOCK_RADIUS = 0.055;

const stationPos = (i: number) => (Number(FREQUENCIES[i]) - DIAL_MIN) / (DIAL_MAX - DIAL_MIN);

export function SocialSection() {
  const [locked, setLocked] = useState<number | null>(0);
  const [lastLocked, setLastLocked] = useState(0);

  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dialRef = useRef<HTMLDivElement>(null);
  const needleRef = useRef<HTMLDivElement>(null);
  const freqRef = useRef<HTMLSpanElement>(null);
  const qualityRef = useRef<HTMLSpanElement>(null);

  const state = useRef({
    value: stationPos(0),
    target: stationPos(0),
    userControl: false,
    dragging: false,
    lockedIdx: 0 as number | null,
    nextScanAt: 0,
    scanIdx: 0,
  });

  const tuneTo = (idx: number, byUser = true) => {
    const s = state.current;
    s.target = stationPos(idx);
    if (byUser) s.userControl = true;
  };

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const dial = dialRef.current;
    if (!section || !canvas || !dial) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const s = state.current;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let inView = false;
    let raf = 0;
    let t = 0;
    let prev = performance.now();

    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(canvas);

    // ---- Dial input ----
    const valueFromEvent = (e: PointerEvent) => {
      const r = dial.getBoundingClientRect();
      return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    };
    const snapToNearest = () => {
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < FREQUENCIES.length; i++) {
        const d = Math.abs(stationPos(i) - s.target);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      if (bestD < 0.12) s.target = stationPos(best);
    };
    const onDialMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && !s.dragging) return;
      s.userControl = true;
      s.target = valueFromEvent(e);
    };
    const onDialDown = (e: PointerEvent) => {
      s.dragging = true;
      s.userControl = true;
      s.target = valueFromEvent(e);
      dial.setPointerCapture(e.pointerId);
    };
    const onDialUp = () => {
      s.dragging = false;
      snapToNearest();
    };
    const onDialLeave = () => {
      if (!s.dragging) snapToNearest();
    };
    dial.addEventListener('pointermove', onDialMove, { passive: true });
    dial.addEventListener('pointerdown', onDialDown);
    dial.addEventListener('pointerup', onDialUp);
    dial.addEventListener('pointercancel', onDialUp);
    dial.addEventListener('pointerleave', onDialLeave);

    // ---- Render loop ----
    const draw = (now: number) => {
      raf = inView ? requestAnimationFrame(draw) : 0;
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      t += dt;

      // Auto-scan: hop to the next station every few seconds until the visitor takes over.
      if (!s.userControl && !prefersReduced && now > s.nextScanAt) {
        s.scanIdx = (s.scanIdx + 1) % FREQUENCIES.length;
        s.target = stationPos(s.scanIdx);
        s.nextScanAt = now + 4200;
      }

      s.value += (s.target - s.value) * (1 - Math.exp(-(s.dragging ? 18 : 5) * dt));

      // Nearest station + signal quality
      let nearest = 0;
      let nearestD = Infinity;
      for (let i = 0; i < FREQUENCIES.length; i++) {
        const d = Math.abs(stationPos(i) - s.value);
        if (d < nearestD) {
          nearestD = d;
          nearest = i;
        }
      }
      const quality = Math.max(0, 1 - nearestD / (LOCK_RADIUS * 2.2));
      const newLock = nearestD < LOCK_RADIUS ? nearest : null;
      if (newLock !== s.lockedIdx) {
        s.lockedIdx = newLock;
        setLocked(newLock);
        if (newLock !== null) {
          setLastLocked(newLock);
          soundEngine.playMorph(newLock + 1);
        }
      }

      // Needle + readouts
      if (needleRef.current) needleRef.current.style.left = `${(s.value * 100).toFixed(3)}%`;
      if (freqRef.current) freqRef.current.textContent = (DIAL_MIN + s.value * (DIAL_MAX - DIAL_MIN)).toFixed(1);
      if (qualityRef.current) qualityRef.current.style.transform = `scaleX(${Math.max(0.03, quality).toFixed(3)})`;

      // ---- Oscilloscope ----
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Graticule
      ctx.strokeStyle = 'rgba(234,232,227,0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= w; x += w / 12) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = 0; y <= h; y += h / 6) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      const mid = h / 2;
      const amp = h * 0.32;
      const ch = SOCIAL_LINKS[nearest];
      const noiseAmt = 1 - quality;
      const ph = t * 3.2;

      // Each channel has its own signature waveform.
      const signal = (u: number) => {
        if (nearest === 0) return Math.sin(u * 18 + ph) * 0.7 + Math.sin(u * 54 + ph * 1.7) * 0.25;
        if (nearest === 1) return Math.sign(Math.sin(u * 14 + ph)) * 0.6 * Math.abs(Math.sin(u * 3 + ph * 0.3));
        if (nearest === 2) return (Math.abs((((u * 7 + ph * 0.25) % 1) + 1) % 1 - 0.5) * 4 - 1) * 0.65;
        return Math.sin(u * 22 + ph * 2) * Math.exp(-Math.pow((u - 0.5 - Math.sin(ph * 0.4) * 0.25) * 4, 2)) * 1.1;
      };

      const step = Math.max(2, Math.round(w / 360));
      const ys: number[] = [];
      for (let x = 0; x <= w; x += step) {
        const u = x / w;
        const envelope = Math.sin(Math.PI * u);
        const noise = (Math.random() * 2 - 1) * 0.9;
        ys.push(mid - (signal(u) * quality + noise * noiseAmt) * amp * envelope);
      }

      // Glow pass + crisp pass
      for (const pass of [0, 1]) {
        ctx.beginPath();
        ys.forEach((y, i) => (i === 0 ? ctx.moveTo(0, y) : ctx.lineTo(i * step, y)));
        if (pass === 0) {
          ctx.strokeStyle = quality > 0.05 ? `${ch.accent}55` : 'rgba(234,232,227,0.15)';
          ctx.lineWidth = 6;
        } else {
          ctx.strokeStyle = quality > 0.4 ? ch.accent : `rgba(234,232,227,${(0.35 + quality * 0.5).toFixed(2)})`;
          ctx.lineWidth = 1.6;
        }
        ctx.stroke();
      }

      // Static speckle between stations
      if (noiseAmt > 0.2) {
        ctx.fillStyle = `rgba(234,232,227,${(noiseAmt * 0.18).toFixed(3)})`;
        const n = Math.round(noiseAmt * 140);
        for (let i = 0; i < n; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView && !raf) {
          prev = performance.now();
          if (!s.nextScanAt) s.nextScanAt = prev + 3200;
          raf = requestAnimationFrame(draw);
        }
      },
      { threshold: 0.05 }
    );
    io.observe(section);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      dial.removeEventListener('pointermove', onDialMove);
      dial.removeEventListener('pointerdown', onDialDown);
      dial.removeEventListener('pointerup', onDialUp);
      dial.removeEventListener('pointercancel', onDialUp);
      dial.removeEventListener('pointerleave', onDialLeave);
    };
  }, []);

  const current = locked ?? lastLocked;
  const shown = SOCIAL_LINKS[current];
  const nextIdx = (current + 1) % SOCIAL_LINKS.length;
  const next = SOCIAL_LINKS[nextIdx];
  const Icon = CHANNEL_ICONS[shown.type];
  const isSearching = locked === null;

  const onDialKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      tuneTo(Math.min(SOCIAL_LINKS.length - 1, current + 1));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      tuneTo(Math.max(0, current - 1));
    }
  };

  return (
    <section
      id="social"
      ref={sectionRef}
      className="relative bg-[#0D0D0C] text-[#EAE8E3] py-24 md:py-32 px-6 md:px-14 border-t border-white/10 overflow-hidden"
    >
      {/* Ambient channel glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-[background] duration-1000"
        style={{
          background: `radial-gradient(900px circle at 50% 55%, ${shown.accent}${isSearching ? '0d' : '22'}, transparent 65%)`,
        }}
      />

      <div className="relative mx-auto max-w-7xl">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-12">
          <div>
            <p className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#D95D24] mb-5 inline-flex items-center gap-2">
              <Radio className="w-3.5 h-3.5" /> 08 // Open channels — tune in
            </p>
            <h2
              data-split
              className="font-display text-5xl sm:text-7xl xl:text-[6.6rem] font-semibold tracking-[-0.04em] leading-[0.86]"
            >
              Follow the{' '}
              <span className="font-serif italic font-normal text-[#D95D24]">journey.</span>
            </h2>
          </div>
          <p className="max-w-sm text-base text-[#EAE8E3]/65 leading-relaxed">
            Four frequencies, one signal. Move across the dial to tune in to wherever the story
            continues next.
          </p>
        </div>

        {/* Receiver */}
        <div className="relative border border-white/12 bg-[#0A0A09]/80">
          {/* Receiver top bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-7 py-3.5 border-b border-white/10 font-mono text-[10px] tracking-[0.24em] uppercase text-[#EAE8E3]/55">
            <span className="inline-flex items-center gap-2">
              <span
                className={`h-1.5 w-1.5 rounded-full ${isSearching ? 'bg-[#EAE8E3]/40 hud-blink' : ''}`}
                style={isSearching ? undefined : { backgroundColor: shown.accent }}
              />
              {isSearching ? 'Searching for signal…' : `Locked · ${shown.label}`}
            </span>
            <span className="inline-flex items-center gap-3">
              <span className="tabular-nums text-[#EAE8E3]">
                <span ref={freqRef}>{FREQUENCIES[0]}</span> MHz
              </span>
              <span className="h-[3px] w-16 bg-white/10 overflow-hidden" aria-hidden="true">
                <span
                  ref={qualityRef}
                  className="block h-full w-full origin-left transition-colors duration-500"
                  style={{ backgroundColor: shown.accent, transform: 'scaleX(1)' }}
                />
              </span>
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Oscilloscope */}
            <div className="lg:col-span-7 relative border-b lg:border-b-0 lg:border-r border-white/10">
              <canvas ref={canvasRef} className="block w-full h-[220px] sm:h-[300px]" aria-hidden="true" />
              <span
                aria-hidden="true"
                className="absolute left-5 bottom-4 font-mono text-[10px] tracking-[0.24em] uppercase text-[#EAE8E3]/35"
              >
                {isSearching ? 'Static' : `Waveform · ${shown.handle}`}
              </span>
            </div>

            {/* Now playing */}
            <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-8" aria-live="polite">
              <div className="space-y-4">
                <p className="font-mono text-[10px] tracking-[0.26em] uppercase text-[#EAE8E3]/45">
                  {isSearching ? 'Between stations' : 'Now playing'}
                </p>
                <div
                  key={shown.label}
                  className={`tune-in flex items-center gap-4 transition-[filter,opacity] duration-300 ${
                    isSearching ? 'opacity-40 blur-[3px]' : ''
                  }`}
                >
                  <span
                    className="w-12 h-12 rounded-full flex items-center justify-center shrink-0"
                    style={{ backgroundColor: shown.accent }}
                  >
                    <Icon className="w-5 h-5 text-[#0D0D0C]" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display text-3xl sm:text-5xl font-semibold tracking-[-0.03em] leading-none truncate">
                      {shown.label}
                    </h3>
                    <p className="font-mono text-xs tracking-[0.12em] text-[#EAE8E3]/70 mt-1.5 truncate">{shown.handle}</p>
                  </div>
                </div>
                <p
                  className={`text-sm sm:text-base text-[#EAE8E3]/75 leading-relaxed transition-opacity duration-300 ${
                    isSearching ? 'opacity-30' : ''
                  }`}
                >
                  {shown.tagline}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <MagneticButton
                  href={shown.href}
                  target={shown.type === 'email' ? undefined : '_blank'}
                  rel={shown.type === 'email' ? undefined : 'noopener noreferrer'}
                  onClick={() => trackConversion('social_click', { platform: shown.label })}
                  flair
                  flairColor={shown.accent}
                  ariaLabel={`Open ${shown.label}`}
                  className="gap-2 px-6 py-3.5 rounded-full bg-[#EAE8E3] text-[#0D0D0C] hover:text-[#EAE8E3] font-mono text-xs font-semibold uppercase tracking-[0.18em] transition-colors duration-300"
                >
                  <span>{shown.type === 'email' ? 'Send a signal' : 'Tune in'}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </MagneticButton>

                <button
                  type="button"
                  onClick={() => tuneTo(nextIdx)}
                  className="group text-right font-mono text-[10px] tracking-[0.22em] uppercase"
                >
                  <span className="block text-[#EAE8E3]/40">Next station · {FREQUENCIES[nextIdx]}</span>
                  <span className="block text-[#EAE8E3] group-hover:text-[#D95D24] transition-colors">
                    {next.label} →
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Frequency dial */}
          <div className="border-t border-white/10 px-5 sm:px-7 pt-7 pb-5">
            <div
              ref={dialRef}
              role="slider"
              tabIndex={0}
              aria-label="Channel tuner"
              aria-valuemin={1}
              aria-valuemax={SOCIAL_LINKS.length}
              aria-valuenow={current + 1}
              aria-valuetext={isSearching ? 'Between stations' : `${shown.label}, ${FREQUENCIES[current]} MHz`}
              onKeyDown={onDialKey}
              data-cursor=""
              className="relative h-16 touch-none select-none"
            >
              {/* Ticks */}
              <div className="absolute inset-x-0 bottom-6 flex justify-between items-end" aria-hidden="true">
                {Array.from({ length: 81 }, (_, i) => (
                  <span
                    key={i}
                    className="w-px bg-[#EAE8E3]"
                    style={{ height: i % 10 === 0 ? 18 : i % 5 === 0 ? 11 : 6, opacity: i % 10 === 0 ? 0.5 : 0.2 }}
                  />
                ))}
              </div>
              {/* Scale labels */}
              <div
                className="absolute inset-x-0 bottom-0 flex justify-between font-mono text-[9px] tracking-[0.14em] text-[#EAE8E3]/35 tabular-nums"
                aria-hidden="true"
              >
                {[88, 92, 96, 100, 104, 108].map((f) => (
                  <span key={f}>{f}</span>
                ))}
              </div>
              {/* Stations */}
              {SOCIAL_LINKS.map((ch, i) => (
                <button
                  key={ch.label}
                  type="button"
                  tabIndex={-1}
                  onClick={() => tuneTo(i)}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute -top-1 -translate-x-1/2 flex flex-col items-center gap-1 font-mono text-[9px] tracking-[0.16em] uppercase"
                  style={{ left: `${stationPos(i) * 100}%` }}
                  aria-label={`Tune to ${ch.label}`}
                >
                  <span
                    className={`whitespace-nowrap transition-colors ${locked === i ? '' : 'invisible sm:visible'}`}
                    style={{ color: locked === i ? ch.accent : 'rgba(234,232,227,0.5)' }}
                  >
                    {STATION_NAMES[ch.type]}
                  </span>
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: ch.accent, opacity: locked === i ? 1 : 0.45 }} />
                </button>
              ))}
              {/* Needle */}
              <div
                ref={needleRef}
                aria-hidden="true"
                className="pointer-events-none absolute top-4 bottom-4 w-[2px] -translate-x-1/2 bg-[#D95D24] shadow-[0_0_14px_rgba(217,93,36,0.9)]"
                style={{ left: `${stationPos(0) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Every channel, plainly listed */}
        <ul className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-white/10 border border-white/10">
          {SOCIAL_LINKS.map((ch, i) => {
            const ChIcon = CHANNEL_ICONS[ch.type];
            return (
              <li key={ch.label} className="bg-[#0D0D0C]">
                <a
                  href={ch.href}
                  target={ch.type === 'email' ? undefined : '_blank'}
                  rel={ch.type === 'email' ? undefined : 'noopener noreferrer'}
                  onMouseEnter={() => tuneTo(i)}
                  onFocus={() => tuneTo(i)}
                  onClick={() => trackConversion('social_click', { platform: ch.label })}
                  className="group flex items-center justify-between gap-3 px-4 py-4 font-mono text-[10px] sm:text-[11px] tracking-[0.16em] uppercase text-[#EAE8E3]/70 hover:text-[#EAE8E3] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <ChIcon className="w-3.5 h-3.5 shrink-0" style={{ color: ch.accent }} />
                    <span className="truncate">{ch.handle}</span>
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
              </li>
            );
          })}
        </ul>

        {/* Hand-off to the footer */}
        <p className="mt-16 flex items-center justify-center gap-3 text-center font-mono text-[10px] tracking-[0.28em] uppercase text-[#EAE8E3]/40">
          <span className="hidden sm:block h-px w-10 bg-white/20" />
          Signal continues below — try breaking the name
          <span className="hidden sm:block h-px w-10 bg-white/20" />
        </p>
      </div>
    </section>
  );
}
