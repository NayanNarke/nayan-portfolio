import { useEffect, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { PROCESS_STEPS } from '../data/portfolio';
import { subscribeScroll } from '../hooks/useLenisScroll';

export function ProcessTimeline() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const stepCounterRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let sectionTop = 0;
    let scrollable = 1;
    let maxTranslate = 0;
    let currentX = 0;
    let targetX = 0;
    let rafId = 0;
    let prevNow = performance.now();
    let lastStep = -1;

    const measure = () => {
      const section = sectionRef.current;
      const track = trackRef.current;
      if (!section || !track) return;

      if (window.innerWidth < 768) {
        track.style.transform = 'none';
        maxTranslate = 0;
        return;
      }

      const rect = section.getBoundingClientRect();
      sectionTop = rect.top + window.scrollY;
      scrollable = Math.max(1, section.offsetHeight - window.innerHeight);
      maxTranslate = Math.max(0, track.scrollWidth - window.innerWidth + 80);
    };

    measure();
    const ro = new ResizeObserver(measure);
    if (sectionRef.current) ro.observe(sectionRef.current);
    if (trackRef.current) ro.observe(trackRef.current);
    window.addEventListener('resize', measure, { passive: true });

    const unsub = subscribeScroll(({ scrollY }) => {
      if (window.innerWidth < 768) return;
      const p = Math.min(1, Math.max(0, (scrollY - sectionTop) / scrollable));
      targetX = -p * maxTranslate;

      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${Math.max(0.03, p)})`;
      }

      const stepIdx = Math.min(
        PROCESS_STEPS.length - 1,
        Math.floor(p * PROCESS_STEPS.length)
      );
      if (stepCounterRef.current) {
        stepCounterRef.current.textContent = `${PROCESS_STEPS[stepIdx].index} — ${PROCESS_STEPS[stepIdx].title}`;
      }
      if (p > 0.02 && p < 0.98 && stepIdx !== lastStep) {
        lastStep = stepIdx;
        soundEngine.playStageTick(stepIdx);
      }
    });

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (window.innerWidth < 768) return;
      const dt = Math.min((now - prevNow) / 1000, 0.05);
      prevNow = now;

      const diff = targetX - currentX;
      if (Math.abs(diff) < 0.2) {
        if (currentX !== targetX) {
          currentX = targetX;
          if (trackRef.current) {
            trackRef.current.style.transform = `translate3d(${currentX.toFixed(1)}px, 0, 0)`;
          }
        }
        return;
      }
      currentX += diff * (1 - Math.exp(-12 * dt));
      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${currentX.toFixed(1)}px, 0, 0)`;
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', measure);
      unsub();
    };
  }, []);

  return (
    <section
      id="process"
      ref={sectionRef}
      className="relative bg-[#151412] text-[#EAE8E3] md:h-[290vh] border-t border-white/10"
    >
      <div className="md:sticky md:top-0 md:h-screen flex flex-col justify-between overflow-hidden py-20 md:py-24">
        {/* Top Architectural Header */}
        <div className="px-6 md:px-14 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#D95D24] mb-3">
              05 // MY PROCESS (01 — 08)
            </p>
            <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-semibold tracking-[-0.03em] leading-[0.95]">
              How ideas become{' '}
              <span className="font-serif italic font-normal text-[#D95D24]">
                living systems.
              </span>
            </h2>
          </div>

          <div className="hidden md:flex items-center gap-4 font-mono text-xs tracking-[0.22em] uppercase text-[#EAE8E3]/65">
            <span>STAGE</span>
            <span
              ref={stepCounterRef}
              className="px-3.5 py-1.5 border border-[#D95D24]/50 text-[#D95D24] bg-[#D95D24]/10"
            >
              01 — IDEA
            </span>
          </div>
        </div>

        {/* Horizontal Kinetic Monoliths */}
        <div
          ref={trackRef}
          className="flex flex-col md:flex-row gap-6 md:gap-8 px-6 md:px-14 my-10 md:my-0 items-stretch md:items-center will-change-transform"
        >
          {PROCESS_STEPS.map((step) => (
            <article
              key={step.index}
              onMouseEnter={() => soundEngine.playHover()}
              className="group flex-shrink-0 w-full md:w-[34vw] lg:w-[27vw] min-h-[250px] md:h-[48vh] border border-white/12 bg-[#0D0D0C]/85 p-7 md:p-8 flex flex-col justify-between hover:border-[#D95D24] transition-colors duration-300"
            >
              <div className="flex items-start justify-between">
                <span className="font-display text-5xl md:text-6xl font-semibold tracking-tighter text-white/15 group-hover:text-[#D95D24] transition-colors duration-500">
                  {step.index}
                </span>
                <span className="font-mono text-[10px] tracking-[0.24em] uppercase text-[#EAE8E3]/45">
                  PHASE // {step.index}
                </span>
              </div>

              <div className="space-y-3">
                <h3 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#EAE8E3]">
                  {step.title}
                </h3>
                <p className="text-sm md:text-base text-[#EAE8E3]/70 leading-relaxed group-hover:text-[#EAE8E3]/90 transition-colors">
                  {step.summary}
                </p>
              </div>
            </article>
          ))}
        </div>

        {/* Horizontal Progress Ruler */}
        <div className="hidden md:block px-14">
          <div className="flex justify-between font-mono text-[10px] tracking-[0.22em] text-[#EAE8E3]/40 mb-2">
            {PROCESS_STEPS.map((s) => (
              <span key={s.index}>
                {s.index} {s.title}
              </span>
            ))}
          </div>
          <div className="h-[2px] w-full bg-white/10 overflow-hidden">
            <div
              ref={barRef}
              className="h-full w-full origin-left bg-[#D95D24]"
              style={{ transform: 'scaleX(0.03)' }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

