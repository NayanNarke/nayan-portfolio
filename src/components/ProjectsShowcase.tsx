import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, Sparkles, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { PROJECTS, type ProjectItem } from '../data/portfolio';
import { MagneticButton } from './MagneticButton';

export function ProjectsShowcase() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [expandedMobileIdx, setExpandedMobileIdx] = useState<number>(0);
  const [modalProject, setModalProject] = useState<ProjectItem | null>(null);

  const portalRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const listWrapRef = useRef<HTMLDivElement>(null);
  const hoveredRef = useRef<number | null>(null);
  const wakePortalRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    hoveredRef.current = hoveredIdx;
    wakePortalRef.current?.();
  }, [hoveredIdx]);

  // Smooth spring physics for floating hover image portal (idles at 0 CPU when hidden)
  useEffect(() => {
    const isFine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!isFine) return;

    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.5;
    let curX = targetX;
    let curY = targetY;
    let prevX = targetX;
    let tiltDeg = 0;
    let scale = 0;
    let rafId = 0;
    let prevNow = performance.now();

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const tick = (now: number) => {
      const dt = Math.min((now - prevNow) / 1000, 0.04);
      prevNow = now;

      const easePos = 1 - Math.exp(-11 * dt);
      const easeScale = 1 - Math.exp(-13 * dt);

      curX += (targetX - curX) * easePos;
      curY += (targetY - curY) * easePos;

      const vx = (curX - prevX) / Math.max(0.001, dt);
      prevX = curX;
      const targetTilt = Math.max(-7, Math.min(7, vx * 0.0045));
      tiltDeg += (targetTilt - tiltDeg) * (1 - Math.exp(-9 * dt));

      const activeIdx = hoveredRef.current;
      const targetScale = activeIdx !== null ? 1 : 0;
      scale += (targetScale - scale) * easeScale;

      const portal = portalRef.current;
      if (portal) {
        if (scale < 0.02 && targetScale === 0) {
          portal.style.opacity = '0';
          portal.style.visibility = 'hidden';
          rafId = 0;
          return;
        }
        portal.style.visibility = 'visible';
        portal.style.opacity = String(Math.min(1, scale * 1.15));
        const halfW = 240;
        const halfH = 135;
        const clampedX = Math.max(halfW + 24, Math.min(window.innerWidth - halfW - 24, curX));
        const clampedY = Math.max(halfH + 84, Math.min(window.innerHeight - halfH - 24, curY));
        portal.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)}) rotate(${tiltDeg.toFixed(2)}deg)`;
      }

      if (trackRef.current && activeIdx !== null) {
        trackRef.current.style.transform = `translate3d(0, -${activeIdx * 100}%, 0)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    wakePortalRef.current = () => {
      if (rafId === 0) {
        prevNow = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    return () => {
      wakePortalRef.current = null;
      if (rafId !== 0) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  // Lock background scroll & handle Escape while Case Study curtain is open
  useEffect(() => {
    if (!modalProject) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalProject(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [modalProject]);

  const openModal = (proj: ProjectItem) => {
    soundEngine.playClick();
    setHoveredIdx(null);
    setModalProject(proj);
  };

  return (
    <section
      id="work"
      className="relative bg-[#0D0D0C] text-[#EAE8E3] py-24 md:py-36 px-6 md:px-14 border-t border-white/10"
    >
      <div className="mx-auto max-w-7xl">
        {/* Clean Section Header */}
        <div className="reveal-clip flex flex-col md:flex-row md:items-end justify-between gap-6 pb-12 border-b border-white/12 mb-4">
          <div>
            <p className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#D95D24] mb-4">
              03 // SELECTED PROJECTS (01 — 05)
            </p>
            <h2 className="font-display text-4xl sm:text-6xl lg:text-7xl font-semibold tracking-[-0.03em] leading-[0.92]">
              Shipped{' '}
              <span className="font-serif italic font-normal text-[#D95D24]">
                flagships.
              </span>
            </h2>
          </div>

          <div className="max-w-md space-y-2">
            <p className="text-sm sm:text-base text-[#EAE8E3]/70 leading-relaxed">
              Hover any project line to reveal its live visual portal—click to open the
              full case story and dedicated breakdown.
            </p>
            <p className="font-mono text-[10px] tracking-[0.24em] uppercase text-[#D95D24]">
              HOVER ROW TO REVEAL · CLICK FOR FULL CASE STORY
            </p>
          </div>
        </div>

        {/* Clean Unobstructed Editorial Index Rows (Image appears ONLY on hover!) */}
        <div
          ref={listWrapRef}
          onMouseLeave={() => setHoveredIdx(null)}
          className="divide-y divide-white/12 border-b border-white/12"
        >
          {PROJECTS.map((project, idx) => {
            const isHovered = hoveredIdx === idx;
            const isMobileOpen = expandedMobileIdx === idx;

            return (
              <div
                key={project.id}
                onMouseEnter={() => {
                  if (hoveredIdx !== idx) {
                    soundEngine.playMorph(idx);
                    setHoveredIdx(idx);
                  }
                }}
                className="group relative py-8 sm:py-10 md:py-12 transition-colors duration-300 hover:bg-white/[0.02]"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center px-2 sm:px-4">
                  {/* Left: Index + Monumental Title */}
                  <div
                    onClick={() => openModal(project)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openModal(project);
                      }
                    }}
                    data-cursor="CASE STORY"
                    className="lg:col-span-6 flex items-baseline gap-5 sm:gap-7 cursor-pointer"
                  >
                    <span
                      className="font-mono text-xs sm:text-sm tracking-[0.2em] transition-colors duration-300"
                      style={{ color: isHovered ? project.accent : '#7A756D' }}
                    >
                      {project.index}
                    </span>

                    <div className="space-y-1.5 min-w-0">
                      <h3 className="font-display text-3xl sm:text-5xl xl:text-6xl font-semibold tracking-[-0.03em] text-[#EAE8E3] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-3">
                        <span className="text-roll">
                          <span className="text-roll-inner">
                            <span className="block">{project.title}</span>
                            <span
                              className="block font-serif italic font-normal"
                              style={{ color: project.accent }}
                            >
                              {project.title}
                            </span>
                          </span>
                        </span>
                      </h3>
                      <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-[#EAE8E3]/50">
                        {project.category} · {project.role}
                      </p>
                    </div>
                  </div>

                  {/* Middle: Clean Dedicated Text Summary & Tech */}
                  <div className="lg:col-span-4 space-y-2.5">
                    <p className="text-sm text-[#EAE8E3]/70 leading-relaxed line-clamp-2 group-hover:text-[#EAE8E3]/95 transition-colors">
                      {project.description}
                    </p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#EAE8E3]/70 group-hover:text-[#EAE8E3]/90 transition-colors">
                      {project.stack.slice(0, 4).map((tech, tIdx) => (
                        <span key={tech} className="inline-flex items-center gap-3">
                          <span>{tech}</span>
                          {tIdx < Math.min(3, project.stack.length - 1) && (
                            <span className="text-[#D95D24]">·</span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Right: Separate Action Controls */}
                  <div className="lg:col-span-2 flex items-center lg:justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedMobileIdx(idx);
                        openModal(project);
                      }}
                      data-cursor="STORY"
                      className="px-4 py-2 rounded-full border border-white/20 hover:border-[#D95D24] hover:text-[#D95D24] font-mono text-[10px] uppercase tracking-[0.18em] transition-colors"
                    >
                      Case Story
                    </button>

                    <a
                      href={project.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-cursor="LIVE"
                      aria-label={`Visit ${project.title} live website`}
                      className="w-10 h-10 rounded-full border border-white/20 flex items-center justify-center text-[#EAE8E3]/80 hover:bg-[#EAE8E3] hover:text-[#0D0D0C] hover:border-[#EAE8E3] transition-all duration-300"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                  </div>
                </div>

                {/* Mobile Inline Clean Image Preview (never overlaps text!) */}
                <div className="mt-5 px-2 lg:hidden">
                  {isMobileOpen ? (
                    <div
                      onClick={() => openModal(project)}
                      className="aspect-[16/9] w-full overflow-hidden border border-white/15 bg-[#121210]"
                    >
                      <img
                        src={project.image}
                        alt={project.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playMorph(idx);
                        setExpandedMobileIdx(idx);
                      }}
                      className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D95D24]"
                    >
                      Tap to preview visual ↓
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating Cursor-Following Image Portal (Visible ONLY on Desktop Hover!) */}
      {createPortal(
        <div
          ref={portalRef}
          style={{ opacity: 0, visibility: 'hidden' }}
          className="pointer-events-none fixed top-0 left-0 z-[75] w-[480px] h-[270px] overflow-hidden shadow-[0_30px_90px_rgba(0,0,0,0.85)] border border-white/20 bg-[#0D0D0C] will-change-transform hidden lg:block"
          aria-hidden="true"
        >
          <div
            ref={trackRef}
            className="w-full h-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
          >
            {PROJECTS.map((proj) => (
              <div key={proj.id} className="w-full h-full relative">
                <img
                  src={proj.image}
                  alt={`${proj.title} — ${proj.category} visual showcase`}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-3 left-3 px-3 py-1 bg-[#0D0D0C]/85 backdrop-blur-md border border-white/15 font-mono text-[10px] tracking-[0.2em] uppercase text-[#EAE8E3]">
                  {proj.index} // CLICK TO EXPLORE
                </div>
              </div>
            ))}
          </div>
        </div>,
        document.body
      )}

      {/* Split-Screen Case Story Curtain (Dedicated Visual Half + Dedicated Text Half, ZERO Overlap!) */}
      {modalProject &&
        createPortal(
          <div
            data-lenis-prevent
            className="fixed inset-0 z-[9000] bg-[#0D0D0C]/95 backdrop-blur-2xl flex items-center justify-center p-4 sm:p-8"
            onClick={() => {
              soundEngine.playClick();
              setModalProject(null);
            }}
          >
            <div
              data-lenis-prevent
              className="relative w-full max-w-6xl border border-white/15 bg-[#121210] text-[#EAE8E3] shadow-2xl max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Top Modal Header */}
              <div className="sticky top-0 z-20 flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#121210]/95 backdrop-blur-md">
                <span className="font-mono text-xs tracking-[0.24em] uppercase text-[#D95D24]">
                  CASE STUDY // {modalProject.index} — {modalProject.category}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setModalProject(null);
                  }}
                  data-cursor="CLOSE"
                  aria-label="Close case study"
                  className="p-2 rounded-full border border-white/20 hover:border-[#D95D24] hover:text-[#D95D24] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Clean Split: Dedicated Unobstructed Image Left / Dedicated Text Content Right */}
              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-7 bg-[#0B0B0A] p-5 sm:p-8 flex items-center border-b lg:border-b-0 lg:border-r border-white/10">
                  <div className="w-full aspect-[16/9] overflow-hidden border border-white/10">
                    <img
                      src={modalProject.image}
                      alt={modalProject.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="lg:col-span-5 p-6 sm:p-9 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <p
                      className="font-mono text-xs uppercase tracking-[0.2em]"
                      style={{ color: modalProject.accent }}
                    >
                      {modalProject.role} · {modalProject.year}
                    </p>
                    <h3 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[0.95]">
                      {modalProject.title}
                    </h3>
                    <p className="text-sm sm:text-base text-[#EAE8E3]/80 leading-relaxed">
                      {modalProject.description}
                    </p>

                    <div className="pt-3 border-t border-white/10 space-y-2.5">
                      <p className="font-mono text-[10px] tracking-[0.24em] uppercase text-[#EAE8E3]/45">
                        KEY CONTRIBUTIONS
                      </p>
                      {modalProject.highlights.map((h) => (
                        <div
                          key={h}
                          className="flex items-center gap-2.5 text-sm text-[#EAE8E3]/90"
                        >
                          <Sparkles
                            className="w-3.5 h-3.5 flex-shrink-0"
                            style={{ color: modalProject.accent }}
                          />
                          <span>{h}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-5 pt-4 border-t border-white/10">
                    <div className="space-y-2">
                      <p className="font-mono text-[10px] tracking-[0.24em] uppercase text-[#EAE8E3]/45">
                        TECHNOLOGIES &amp; AREAS
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {modalProject.stack.map((tech) => (
                          <span
                            key={tech}
                            className="font-mono text-[11px] px-2.5 py-1 border border-white/15 text-[#EAE8E3]/85"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>

                    <MagneticButton
                      href={modalProject.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      cursorLabel="LAUNCH"
                      className="w-full py-3.5 px-6 rounded-full bg-[#EAE8E3] text-[#0D0D0C] hover:bg-[#D95D24] hover:text-[#EAE8E3] font-mono text-xs font-semibold uppercase tracking-[0.18em] gap-2 transition-colors duration-300"
                    >
                      <span>Visit Live Platform</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </MagneticButton>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
