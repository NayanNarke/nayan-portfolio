import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { BEYOND_TECH } from '../data/portfolio';
import { scrollToTarget, subscribeScroll } from '../hooks/useLenisScroll';
import { BeyondParticles3D } from './BeyondParticles3D';
import { MagneticButton } from './MagneticButton';

const PARTICLE_FORMS = [
  'GEODESIC SPHERE & TRAJECTORY',
  'TOPOGRAPHIC MOUNTAIN RIDGE',
  'HARMONIC WATER RIPPLE SURFACE',
  'PRISMATIC CRYSTAL & ORBITS',
];

export function BeyondTechSection() {
  const [activeIdx, setActiveIdx] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);
  const activeIdxRef = useRef(0);
  const manualLockUntilRef = useRef(0);
  const barRef = useRef<HTMLDivElement>(null);

  const selectChapter = (idx: number, fromScroll = false) => {
    const normalized = ((idx % BEYOND_TECH.length) + BEYOND_TECH.length) % BEYOND_TECH.length;
    if (!fromScroll) {
      manualLockUntilRef.current = performance.now() + 2500;
    }
    if (normalized !== activeIdxRef.current) {
      activeIdxRef.current = normalized;
      setActiveIdx(normalized);
      if (!fromScroll) {
        soundEngine.playMorph(normalized + 1);
      } else {
        soundEngine.playStageTick(normalized);
      }
    }
  };

  useEffect(() => {
    let sectionTop = 0;
    let scrollable = 1;
    let lastScrollY = window.scrollY;

    const measure = () => {
      const el = sectionRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      sectionTop = r.top + window.scrollY;
      scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    };
    measure();

    const ro = new ResizeObserver(measure);
    if (sectionRef.current) ro.observe(sectionRef.current);
    window.addEventListener('resize', measure, { passive: true });

    const unsub = subscribeScroll(({ scrollY }) => {
      if (window.innerWidth < 768) return;
      const scrollDelta = Math.abs(scrollY - lastScrollY);
      lastScrollY = scrollY;

      if (performance.now() < manualLockUntilRef.current && scrollDelta < 18) {
        return;
      }
      if (scrollY < sectionTop - 100 || scrollY > sectionTop + scrollable + 100) return;

      const rawP = Math.min(1, Math.max(0, (scrollY - sectionTop) / scrollable));
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${Math.max(0.04, rawP)})`;
      }
      const idx = Math.min(BEYOND_TECH.length - 1, Math.floor(rawP * BEYOND_TECH.length));
      selectChapter(idx, true);
    });

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      unsub();
    };
  }, []);

  const jumpChapter = (idx: number) => {
    const normalized = ((idx % BEYOND_TECH.length) + BEYOND_TECH.length) % BEYOND_TECH.length;
    selectChapter(normalized, false);
    const el = sectionRef.current;
    if (el && window.innerWidth >= 768) {
      const top = el.getBoundingClientRect().top + window.scrollY;
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const targetY = top + ((normalized + 0.18) / BEYOND_TECH.length) * scrollable;
      scrollToTarget(targetY);
    }
  };

  const active = BEYOND_TECH[activeIdx];

  return (
    <section
      id="beyond"
      ref={sectionRef}
      className="relative md:h-[320vh] bg-[#0D0D0C] text-[#EAE8E3] border-t border-white/10"
    >
      <div className="md:sticky md:top-0 min-h-screen md:h-screen flex flex-col justify-between overflow-hidden px-6 pt-24 pb-10 md:px-14 md:pt-24 md:pb-12">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/12 pb-4">
          <div className="flex items-center gap-3">
            <span
              className="w-2.5 h-2.5 rounded-full transition-colors duration-500"
              style={{ backgroundColor: active.accent }}
            />
            <span className="font-mono text-[10px] sm:text-[11px] tracking-[0.28em] uppercase text-[#EAE8E3]/80">
              06 // BEYOND TECHNOLOGY — LIFE OFF THE SCREEN
            </span>
          </div>
          <span className="font-mono text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-[#EAE8E3]/55">
            {PARTICLE_FORMS[activeIdx]} · {active.index} / 04
          </span>
        </div>

        {/* Clean Split: Human Story Left / 15,000-Particle Disintegration Sculpture Right (No Images!) */}
        <div className="my-auto py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* LEFT: Pure Narrative */}
          <div className="lg:col-span-5 space-y-6">
            <div className="flex items-baseline gap-4">
              <span
                className="font-display text-6xl sm:text-7xl font-semibold tracking-tighter leading-none transition-colors duration-500"
                style={{ color: active.accent }}
              >
                {active.index}
              </span>
              <span className="font-mono text-xs uppercase tracking-[0.24em] text-[#EAE8E3]/55">
                {active.subtitle}
              </span>
            </div>

            <h2 className="font-display text-5xl sm:text-6xl xl:text-7xl font-semibold tracking-[-0.03em] leading-[0.9] text-[#EAE8E3]">
              {active.title}
              <span
                className="font-serif italic font-normal"
                style={{ color: active.accent }}
              >
                .
              </span>
            </h2>

            <p className="text-base sm:text-lg md:text-xl text-[#EAE8E3]/80 leading-relaxed max-w-lg">
              {active.description}
            </p>

            {/* Controls & Disintegration Chapter Selector */}
            <div className="pt-4 space-y-5">
              <div className="flex items-center gap-2.5">
                <MagneticButton
                  onClick={() => jumpChapter(activeIdx - 1)}
                  cursorLabel="PREV"
                  ariaLabel="Previous chapter"
                  className="w-11 h-11 rounded-full border border-white/20 hover:border-[#D95D24] hover:text-[#D95D24] transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </MagneticButton>
                <MagneticButton
                  onClick={() => jumpChapter(activeIdx + 1)}
                  cursorLabel="NEXT"
                  ariaLabel="Next chapter"
                  className="px-5 h-11 rounded-full bg-[#EAE8E3] text-[#0D0D0C] hover:bg-[#D95D24] hover:text-[#EAE8E3] font-mono text-xs uppercase tracking-[0.18em] gap-2 transition-colors"
                >
                  <span>Disintegrate &amp; Morph</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </MagneticButton>
              </div>

              <div className="flex flex-wrap gap-2">
                {BEYOND_TECH.map((item, idx) => {
                  const isAct = idx === activeIdx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => jumpChapter(idx)}
                      data-cursor={item.index}
                      className={`px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] border transition-all duration-300 ${
                        isAct
                          ? 'bg-[#EAE8E3] text-[#0D0D0C] border-[#EAE8E3] font-semibold'
                          : 'border-white/15 text-[#EAE8E3]/60 hover:border-white/40 hover:text-[#EAE8E3]'
                      }`}
                    >
                      {item.index} · {item.title}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT: 15,000-Particle Spatial Disintegration Stage */}
          <div className="lg:col-span-7 relative">
            <BeyondParticles3D
              targetStage={activeIdx}
              accentColor={active.accent}
            />
            <div className="pointer-events-none flex items-center justify-between font-mono text-[10px] tracking-[0.22em] uppercase text-[#EAE8E3]/45 pt-2 border-t border-white/10">
              <span>SWEEP CURSOR TO SCATTER PARTICLES</span>
              <span>CLICK TO BURST</span>
            </div>
          </div>
        </div>

        {/* Scroll Progress Rail */}
        <div className="hidden md:block h-[1px] w-full bg-white/10 overflow-hidden">
          <div
            ref={barRef}
            className="h-full w-full origin-left bg-[#D95D24]"
            style={{ transform: 'scaleX(0.04)' }}
          />
        </div>
      </div>
    </section>
  );
}
