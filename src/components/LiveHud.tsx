import { useEffect, useRef } from 'react';
import { subscribeScroll } from '../hooks/useLenisScroll';

const SECTIONS: { id: string; label: string }[] = [
  { id: 'story', label: '00 Prologue' },
  { id: 'identity', label: '01 About' },
  { id: 'services', label: '02 Craft' },
  { id: 'work', label: '03 Work' },
  { id: 'stack', label: '04 Stack' },
  { id: 'lab', label: '05 Lab' },
  { id: 'beyond', label: '06 Beyond' },
  { id: 'contact', label: '07 Contact' },
  { id: 'social', label: '08 Social' },
];

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#*+';

/**
 * Fixed left-edge telemetry rail: live IST clock, current chapter (decoded on change),
 * and a scroll-velocity meter. Blends with `difference` so it reads on light and dark sections.
 */
export function LiveHud() {
  const clockRef = useRef<HTMLSpanElement>(null);
  const sectionRef = useRef<HTMLSpanElement>(null);
  const meterRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---- Clock ----
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const tick = () => {
      if (clockRef.current) clockRef.current.textContent = `${fmt.format(new Date())} IST`;
    };
    tick();
    const clockTimer = window.setInterval(tick, 1000);

    // ---- Current section with decode transition ----
    let currentLabel = '';
    let decodeRaf = 0;
    const decodeTo = (label: string) => {
      const el = sectionRef.current;
      if (!el) return;
      cancelAnimationFrame(decodeRaf);
      if (prefersReduced) {
        el.textContent = label;
        return;
      }
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / 600);
        const shown = Math.floor(t * label.length);
        let out = '';
        for (let i = 0; i < label.length; i++) {
          out += i < shown || label[i] === ' ' ? label[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
        el.textContent = out;
        if (t < 1) decodeRaf = requestAnimationFrame(step);
      };
      decodeRaf = requestAnimationFrame(step);
    };

    const resolveSection = (scrollY: number) => {
      const probe = scrollY + window.innerHeight * 0.5;
      let label = SECTIONS[0].label;
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (el && el.offsetTop <= probe) label = s.label;
      }
      if (label !== currentLabel) {
        currentLabel = label;
        decodeTo(label);
      }
    };

    // ---- Velocity meter ----
    let meter = 0;
    let target = 0;
    let meterRaf = 0;
    const animateMeter = () => {
      meter += (target - meter) * 0.15;
      target *= 0.92;
      if (meterRef.current) meterRef.current.style.transform = `scaleY(${Math.max(0.04, meter).toFixed(3)})`;
      if (meter > 0.005 || target > 0.005) meterRaf = requestAnimationFrame(animateMeter);
      else meterRaf = 0;
    };

    const unsub = subscribeScroll(({ scrollY, velocity }) => {
      resolveSection(scrollY);
      target = Math.min(1, Math.abs(velocity) / 40);
      if (!meterRaf) meterRaf = requestAnimationFrame(animateMeter);
    });
    resolveSection(window.scrollY);

    return () => {
      window.clearInterval(clockTimer);
      cancelAnimationFrame(decodeRaf);
      cancelAnimationFrame(meterRaf);
      unsub();
    };
  }, []);

  return (
    <aside
      aria-hidden="true"
      className="pointer-events-none fixed left-4 top-1/2 -translate-y-1/2 z-[60] hidden lg:flex flex-col items-center gap-4 mix-blend-difference text-white"
    >
      <span className="h-14 w-[2px] bg-white/20 overflow-hidden flex items-end">
        <span
          ref={meterRef}
          className="block h-full w-full bg-[#D95D24] origin-bottom"
          style={{ transform: 'scaleY(0.04)' }}
        />
      </span>
      <span className="hud-rail font-mono text-[10px] tracking-[0.28em] uppercase whitespace-nowrap flex items-center gap-3">
        <span className="inline-flex items-center gap-2">
          <span className="hud-blink inline-block h-1.5 w-1.5 rounded-full bg-[#D95D24]" />
          LIVE
        </span>
        <span className="opacity-40">/</span>
        <span ref={clockRef} className="tabular-nums opacity-80">
          --:--:-- IST
        </span>
        <span className="opacity-40">/</span>
        <span ref={sectionRef} className="opacity-90">
          00 Prologue
        </span>
        <span className="opacity-40">/</span>
        <span className="opacity-70">India · Open to projects</span>
      </span>
    </aside>
  );
}
