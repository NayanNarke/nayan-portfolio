import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Compass } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { WHAT_I_DO } from '../data/portfolio';
import { scrollToTarget } from '../hooks/useLenisScroll';
import { CapabilitiesOrbitCanvas } from './CapabilitiesOrbitCanvas';
import { MagneticButton } from './MagneticButton';

const CHAPTER_ARCS = [
  'STAGE I OF IX // EMPATHY & INTERACTION',
  'STAGE II OF IX // LIVING INTERFACES',
  'STAGE III OF IX // RESILIENT LOGIC',
  'STAGE IV OF IX // STRUCTURED MEMORY',
  'STAGE V OF IX // EMBEDDED INTELLIGENCE',
  'STAGE VI OF IX // EXPERIENTIAL PLAY',
  'STAGE VII OF IX // CINEMATIC EMOTION',
  'STAGE VIII OF IX // MARKET RESONANCE',
  'STAGE IX OF IX // UNIFIED EXECUTION',
];

export function ServicesShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const wheelRef = useRef<HTMLDivElement>(null);
  const dialRingRef = useRef<HTMLDivElement>(null);
  const active = WHAT_I_DO[activeIndex];
  const total = WHAT_I_DO.length;

  // Shortest-path orbital angle tracking so rotating from 09 -> 01 never spins backward 320°
  const angleStateRef = useRef({ targetDeg: 0, currentDeg: 0 });
  const dragRef = useRef({ active: false, startAngle: 0, startDeg: 0 });

  const selectSatellite = (idx: number) => {
    const normalized = ((idx % total) + total) % total;
    if (normalized === activeIndex) return;

    const stepDeg = 360 / total;
    const desiredMod = -normalized * stepDeg;
    const current = angleStateRef.current.targetDeg;
    // Compute shortest angular delta
    let delta = ((desiredMod - current) % 360 + 540) % 360 - 180;
    if (Math.abs(delta) < 0.01) delta = 0;

    angleStateRef.current.targetDeg = current + delta;
    soundEngine.playMorph(normalized);
    setActiveIndex(normalized);
  };

  // Smooth 60/120fps spring damping on the orbital dial rotation
  useEffect(() => {
    let rafId = 0;
    let prev = performance.now();

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;

      const st = angleStateRef.current;
      const diff = st.targetDeg - st.currentDeg;
      if (Math.abs(diff) > 0.02) {
        st.currentDeg += diff * (1 - Math.exp(-10 * dt));
        if (dialRingRef.current) {
          dialRingRef.current.style.transform = `rotate(${st.currentDeg.toFixed(2)}deg)`;
          // Counter-rotate each satellite pill so numerals stay upright
          const pills = dialRingRef.current.querySelectorAll<HTMLElement>('[data-sat-upright]');
          pills.forEach((p) => {
            p.style.transform = `rotate(${(-st.currentDeg).toFixed(2)}deg)`;
          });
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Drag-to-Spin the Orbital Astrolabe
  const getPointerAngle = (e: React.PointerEvent) => {
    const el = wheelRef.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    return (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
  };

  const onWheelDown = (e: React.PointerEvent) => {
    // Only initiate dial drag on outer ring (not clicking satellite buttons directly)
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = {
      active: true,
      startAngle: getPointerAngle(e),
      startDeg: angleStateRef.current.targetDeg,
    };
  };

  const onWheelMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    const cur = getPointerAngle(e);
    let delta = cur - dragRef.current.startAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const nextDeg = dragRef.current.startDeg + delta;
    angleStateRef.current.targetDeg = nextDeg;

    const stepDeg = 360 / total;
    const nearestIdx = ((Math.round(-nextDeg / stepDeg) % total) + total) % total;
    if (nearestIdx !== activeIndex) {
      soundEngine.playStageTick(nearestIdx);
      setActiveIndex(nearestIdx);
    }
  };

  const onWheelUp = () => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    // Snap cleanly to nearest satellite
    const stepDeg = 360 / total;
    angleStateRef.current.targetDeg = Math.round(angleStateRef.current.targetDeg / stepDeg) * stepDeg;
  };

  return (
    <section
      id="services"
      className="relative bg-[#EAE8E3] text-[#0D0D0C] py-24 md:py-36 px-6 md:px-14 border-t border-[#0D0D0C]/10 overflow-hidden"
    >
      <div className="mx-auto max-w-7xl">
        {/* Editorial Chapter Header */}
        <div className="reveal-clip flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-[#0D0D0C]/12 mb-14 md:mb-20">
          <div>
            <p className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#D95D24] mb-3">
              02 // WHAT I DO — THE 9-DISCIPLINE SYSTEM
            </p>
            <h2 data-split data-velocity className="font-display text-4xl sm:text-6xl lg:text-7xl font-semibold tracking-[-0.03em] leading-[0.92]">
              Anatomy of a{' '}
              <span className="font-serif italic font-normal text-[#D95D24]">
                complete build.
              </span>
            </h2>
          </div>

          <div className="max-w-md space-y-2">
            <p className="text-sm md:text-base text-[#0D0D0C]/75 leading-relaxed">
              Every digital product moves through nine connected crafts. Spin the
              orbital astrolabe or select any satellite to see how they interlock.
            </p>
            <p className="font-mono text-[10px] tracking-[0.22em] uppercase text-[#0D0D0C]/50">
              CLICK SATELLITE OR DRAG RING TO ROTATE
            </p>
          </div>
        </div>

        {/* Main Split: 360° Interactive Orbital Dial + Story Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* LEFT: 360° Interactive Orbital Astrolabe */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <div
              ref={wheelRef}
              onPointerDown={onWheelDown}
              onPointerMove={onWheelMove}
              onPointerUp={onWheelUp}
              onPointerLeave={onWheelUp}
              data-cursor="SPIN"
              className="relative w-[320px] h-[320px] sm:w-[440px] sm:h-[440px] xl:w-[490px] xl:h-[490px] flex items-center justify-center select-none touch-pan-y"
            >
              {/* Static Drafting Concentric Hairlines + North Spotlight Marker */}
              <div className="pointer-events-none absolute inset-4 rounded-full border border-[#0D0D0C]/12" />
              <div className="pointer-events-none absolute inset-12 rounded-full border border-dashed border-[#0D0D0C]/18" />

              {/* North Focal Aperture Indicator */}
              <div className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 flex flex-col items-center z-20">
                <span className="w-2.5 h-2.5 rotate-45 bg-[#D95D24]" />
                <span className="w-[1px] h-4 bg-[#D95D24]" />
              </div>

              {/* Rotating Orbital Ring with 9 Magnetic Satellite Nodes */}
              <div
                ref={dialRingRef}
                className="absolute inset-0 will-change-transform"
              >
                {WHAT_I_DO.map((item, idx) => {
                  const angleDeg = (idx / total) * 360 - 90;
                  const angleRad = (angleDeg * Math.PI) / 180;
                  const rPct = 44.5; // radius in % from center
                  const left = 50 + Math.cos(angleRad) * rPct;
                  const top = 50 + Math.sin(angleRad) * rPct;
                  const isActive = idx === activeIndex;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectSatellite(idx)}
                      data-cursor={item.index}
                      aria-label={`Select ${item.title}`}
                      style={{ left: `${left}%`, top: `${top}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 transition-all duration-300 ${
                        isActive ? 'scale-115' : 'hover:scale-110'
                      }`}
                    >
                      <span
                        data-sat-upright
                        className={`flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-full font-mono text-xs font-semibold border transition-all duration-300 shadow-sm ${
                          isActive
                            ? 'bg-[#D95D24] text-[#EAE8E3] border-[#D95D24] shadow-[0_8px_24px_rgba(217,93,36,0.4)]'
                            : 'bg-[#EAE8E3] text-[#0D0D0C] border-[#0D0D0C]/25 hover:border-[#D95D24] hover:text-[#D95D24]'
                        }`}
                      >
                        {item.index}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Center Live Physics Aperture */}
              <div className="relative z-10 w-[56%] h-[56%] rounded-full border border-[#0D0D0C]/15 bg-[#F4F2ED] shadow-inner overflow-hidden flex items-center justify-center">
                <CapabilitiesOrbitCanvas
                  activeIndex={activeIndex}
                  accentColor={active.accentColor}
                />
                {/* Center Micro Telemetry Ring */}
                <div className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-black/5" />
              </div>
            </div>
          </div>

          {/* RIGHT: Editorial Story Stage (No boxy card!) */}
          <div className="lg:col-span-6 space-y-7">
            <div className="flex items-center justify-between border-b border-[#0D0D0C]/12 pb-4">
              <span className="font-mono text-[11px] tracking-[0.24em] uppercase text-[#D95D24]">
                {CHAPTER_ARCS[activeIndex]}
              </span>
              <span className="font-mono text-xs text-[#0D0D0C]/45 tabular-nums">
                {active.index} / 09
              </span>
            </div>

            <div className="relative">
              {/* Oversized Background Ghost Index */}
              <span
                aria-hidden="true"
                className="pointer-events-none select-none font-display text-[6.5rem] sm:text-[8.5rem] font-semibold tracking-tighter leading-none text-[#0D0D0C]/[0.05] absolute -top-8 -left-2"
              >
                {active.index}
              </span>

              <div className="relative z-10 space-y-4 pt-4">
                <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#0D0D0C]/55 flex items-center gap-2">
                  <Compass className="w-3.5 h-3.5 text-[#D95D24]" />
                  {active.subtitle}
                </p>

                <h3 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-[-0.03em] text-[#0D0D0C] leading-[0.95]">
                  {active.title}
                </h3>

                <p className="text-base sm:text-lg md:text-xl text-[#0D0D0C]/80 leading-relaxed max-w-xl">
                  {active.description}
                </p>
              </div>
            </div>

            {/* Deliverable Pills */}
            <div className="flex flex-wrap gap-2 pt-1">
              {active.tags.map((tag) => (
                <span
                  key={tag}
                  onMouseEnter={() => soundEngine.playHover()}
                  className="font-mono text-xs px-4 py-1.5 rounded-full border border-[#0D0D0C]/20 text-[#0D0D0C]/85 hover:border-[#D95D24] hover:bg-[#D95D24] hover:text-[#EAE8E3] transition-colors"
                >
                  {tag}
                </span>
              ))}
            </div>

            {/* Orbit Navigation + Direct Quick Jump */}
            <div className="pt-6 border-t border-[#0D0D0C]/12 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <MagneticButton
                  onClick={() => selectSatellite(activeIndex - 1)}
                  cursorLabel="PREV"
                  ariaLabel="Previous capability"
                  className="w-11 h-11 rounded-full border border-[#0D0D0C]/20 hover:border-[#0D0D0C] hover:bg-[#0D0D0C] hover:text-[#EAE8E3] transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </MagneticButton>
                <MagneticButton
                  onClick={() => selectSatellite(activeIndex + 1)}
                  cursorLabel="NEXT"
                  ariaLabel="Next capability"
                  className="px-5 h-11 rounded-full bg-[#0D0D0C] text-[#EAE8E3] hover:bg-[#D95D24] font-mono text-xs uppercase tracking-[0.18em] gap-2 transition-colors"
                >
                  <span>Next Craft</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </MagneticButton>
              </div>

              <button
                type="button"
                onClick={() => scrollToTarget('#work')}
                data-cursor="WORK"
                className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#0D0D0C]/65 hover:text-[#D95D24] transition-colors underline underline-offset-4"
              >
                See these in shipped work ↓
              </button>
            </div>

            {/* Horizontal Story Progress Dots */}
            <div className="flex items-center gap-1.5 pt-2">
              {WHAT_I_DO.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectSatellite(idx)}
                    aria-label={`Jump to ${item.title}`}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      isActive
                        ? 'w-10 bg-[#D95D24]'
                        : 'w-3 bg-[#0D0D0C]/18 hover:bg-[#0D0D0C]/45'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
