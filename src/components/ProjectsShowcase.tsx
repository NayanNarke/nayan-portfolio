import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, ArrowUpRight, Lock, Sparkles, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { PROJECTS, type ProjectItem } from '../data/portfolio';
import { scrollToTarget, subscribeScroll } from '../hooks/useLenisScroll';
import { MagneticButton } from './MagneticButton';

/**
 * 03 // CASE FILES — "THE TUNNEL".
 *
 * Scrolling flies a camera forward through 3D space. The five case files hang in the
 * dark at increasing depth: far ones are tiny and unreadable, they grow as you approach,
 * and each one's dossier opens when you are level with it, before it rushes past.
 * A warp field streaks with scroll speed; the HUD counts down the distance to the next
 * file. At the end of the tunnel waits a sealed door: file 06, still classified.
 */

const N = PROJECTS.length;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export function ProjectsShowcase() {
  const [modalProject, setModalProject] = useState<ProjectItem | null>(null);

  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const warpRef = useRef<HTMLCanvasElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const numeralRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const dossierRefs = useRef<(HTMLDivElement | null)[]>([]);
  const doorRef = useRef<HTMLDivElement>(null);
  const finaleRef = useRef<HTMLDivElement>(null);
  const hudStatusRef = useRef<HTMLSpanElement>(null);
  const hudDistRef = useRef<HTMLSpanElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const markRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const geomRef = useRef({ gap: 1400, travel: 1 });

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const warp = warpRef.current;
    if (!section || !stage || !warp) return;
    const wctx = warp.getContext('2d');
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let isWide = vw >= 1024;
    let gap = 1400;
    let travel = 1;
    let sectionTop = 0;
    let scrollable = 1;
    let focusedIdx = -1;
    let velocity = 0;
    let camZ = 0;

    const measure = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      isWide = vw >= 1024;
      gap = isWide ? 1500 : 1150;
      travel = (N + 0.62) * gap;
      geomRef.current = { gap, travel };
      section.style.height = `${Math.round((N + 1.4) * vh * (isWide ? 1.05 : 0.95))}px`;
      sectionTop = section.getBoundingClientRect().top + window.scrollY;
      scrollable = Math.max(1, section.offsetHeight - vh);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      warp.width = Math.round(warp.clientWidth * dpr);
      warp.height = Math.round(warp.clientHeight * dpr);
      wctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
      update(window.scrollY);
    };

    /** Place an element in the 3D world, fading it in from the fog and out as it passes the lens. */
    const place = (el: HTMLElement | null, x: number, y: number, z: number, extra = '') => {
      if (!el) return 0;
      const fogIn = clamp01((z + 5200) / 3200);
      const passOut = 1 - clamp01((z - 120) / 520);
      const opacity = Math.min(fogIn, passOut);
      if (opacity <= 0.002 || z > 900) {
        el.style.visibility = 'hidden';
        return 0;
      }
      el.style.visibility = 'visible';
      el.style.opacity = opacity.toFixed(3);
      el.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) ${extra}`;
      return opacity;
    };

    const update = (scrollY: number) => {
      const p = clamp01((scrollY - sectionTop) / scrollable);
      camZ = p * travel;

      // Opening title hangs just ahead of the lens
      place(titleRef.current, 0, 0, -250 + camZ);

      let best = -1;
      let bestFocus = 0;
      PROJECTS.forEach((_, i) => {
        const side = i % 2 === 0 ? -1 : 1;
        const z = -(i + 1) * gap + camZ;
        const x = isWide ? side * vw * 0.17 : 0;
        const y = isWide ? 0 : -vh * 0.16;
        const ry = isWide ? side * -9 * clamp01(-z / 2500) : 0;
        place(cardRefs.current[i], x, y, z, `rotateY(${ry.toFixed(2)}deg)`);
        place(numeralRefs.current[i], isWide ? side * vw * 0.27 : vw * 0.16, isWide ? -vh * 0.26 : -vh * 0.36, z - 520);

        const focus = clamp01(1 - Math.abs(z + 60) / 620);
        if (focus > bestFocus) {
          bestFocus = focus;
          best = i;
        }

        const dossier = dossierRefs.current[i];
        if (dossier) {
          const f = Math.pow(focus, 1.3);
          dossier.style.opacity = f.toFixed(3);
          dossier.style.visibility = f > 0.01 ? 'visible' : 'hidden';
          dossier.style.pointerEvents = f > 0.55 ? 'auto' : 'none';
          dossier.style.transform = `translate3d(0, ${((1 - f) * 34).toFixed(1)}px, 0)`;
        }
      });

      // The sealed door at the end of the tunnel
      const doorZ = -(N + 1) * gap + camZ;
      place(doorRef.current, 0, isWide ? 0 : -vh * 0.06, doorZ);
      if (finaleRef.current) {
        const f = clamp01((p - 0.9) / 0.08);
        finaleRef.current.style.opacity = f.toFixed(3);
        finaleRef.current.style.pointerEvents = f > 0.6 ? 'auto' : 'none';
        finaleRef.current.style.transform = `translate3d(0, ${((1 - f) * 24).toFixed(1)}px, 0)`;
      }

      // Which file comes next (for the HUD countdown)
      let upcoming = -1;
      for (let i = 0; i < N; i++) {
        const z = -(i + 1) * gap + camZ;
        if (z < -380) {
          upcoming = i;
          break;
        }
      }

      if (bestFocus > 0.35 && best !== focusedIdx) {
        focusedIdx = best;
        soundEngine.playStageTick(best);
        markRefs.current.forEach((m, i) => m?.classList.toggle('is-active', i === best));
      }

      if (hudStatusRef.current && hudDistRef.current) {
        if (bestFocus > 0.35) {
          hudStatusRef.current.textContent = `Inside file ${PROJECTS[best].index} · ${PROJECTS[best].title}`;
          hudDistRef.current.textContent = '0 m';
        } else if (upcoming >= 0) {
          const dist = Math.max(0, Math.round((-(-(upcoming + 1) * gap + camZ) - 60) * 0.85));
          hudStatusRef.current.textContent = `Approaching file ${PROJECTS[upcoming].index} · ${PROJECTS[upcoming].title}`;
          hudDistRef.current.textContent = `${dist.toLocaleString('en-IN')} m`;
        } else {
          hudStatusRef.current.textContent = 'Approaching file 06 · Classified';
          hudDistRef.current.textContent = '— m';
        }
      }
      if (railRef.current) railRef.current.style.transform = `scaleX(${Math.max(0.02, p).toFixed(4)})`;
    };

    // ---- Warp field: streaks that stretch with scroll speed ----
    const stars = Array.from({ length: 240 }, () => ({
      x: (Math.random() * 2 - 1) * 1.4,
      y: (Math.random() * 2 - 1) * 1.4,
      z: Math.random(),
    }));
    let raf = 0;
    let inView = false;
    let prev = performance.now();
    const drawWarp = (now: number) => {
      raf = inView ? requestAnimationFrame(drawWarp) : 0;
      if (!wctx) return;
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const w = warp.clientWidth;
      const h = warp.clientHeight;
      const cx = w / 2;
      const cy = h / 2;
      const speed = 0.05 + Math.min(2.4, Math.abs(velocity) * 0.05);
      velocity *= 0.92;
      wctx.clearRect(0, 0, w, h);
      wctx.lineCap = 'round';
      for (const s of stars) {
        const prevZ = s.z;
        s.z -= speed * dt;
        if (s.z <= 0.02) {
          s.x = (Math.random() * 2 - 1) * 1.4;
          s.y = (Math.random() * 2 - 1) * 1.4;
          s.z = 1;
          continue;
        }
        const k = Math.min(w, h) * 0.5;
        const x1 = cx + (s.x / s.z) * k;
        const y1 = cy + (s.y / s.z) * k;
        const x0 = cx + (s.x / Math.min(1, prevZ + speed * 0.06)) * k;
        const y0 = cy + (s.y / Math.min(1, prevZ + speed * 0.06)) * k;
        const a = Math.min(0.85, (1 - s.z) * 0.9);
        wctx.strokeStyle = `rgba(234, 232, 227, ${a.toFixed(3)})`;
        wctx.lineWidth = Math.max(0.6, (1 - s.z) * 2);
        wctx.beginPath();
        wctx.moveTo(x0, y0);
        wctx.lineTo(x1, y1);
        wctx.stroke();
      }
    };

    const io = new IntersectionObserver(
      ([e]) => {
        inView = e.isIntersecting;
        if (inView && !raf && !prefersReduced) {
          prev = performance.now();
          raf = requestAnimationFrame(drawWarp);
        }
      },
      { threshold: 0 }
    );
    io.observe(section);

    measure();
    const settle = window.setTimeout(measure, 700);
    const ro = new ResizeObserver(() => {
      sectionTop = section.getBoundingClientRect().top + window.scrollY;
    });
    ro.observe(document.body);
    window.addEventListener('resize', measure, { passive: true });
    const unsub = subscribeScroll(({ scrollY, velocity: v }) => {
      velocity = v;
      update(scrollY);
    });

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(settle);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('resize', measure);
      unsub();
    };
  }, []);

  // ---- Case story modal: scroll lock + Escape ----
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
    setModalProject(proj);
  };

  const flyTo = (i: number) => {
    const section = sectionRef.current;
    if (!section) return;
    const { gap, travel } = geomRef.current;
    const p = clamp01(((i + 1) * gap - 60) / travel);
    const top = section.getBoundingClientRect().top + window.scrollY;
    const scrollable = Math.max(1, section.offsetHeight - window.innerHeight);
    soundEngine.playMorph(i);
    scrollToTarget(top + p * scrollable);
  };

  return (
    <section id="work" ref={sectionRef} className="relative bg-[#070706] text-[#EAE8E3]" style={{ height: '760vh' }}>
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
        {/* Depth haze */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: 'radial-gradient(circle at 50% 50%, rgba(217,93,36,0.12), transparent 45%), radial-gradient(circle at 50% 50%, #12110F 0%, #050504 70%)' }}
        />
        <canvas ref={warpRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />

        {/* ---------- The 3D world ---------- */}
        <div ref={stageRef} className="absolute inset-0" style={{ perspective: '1000px', perspectiveOrigin: '50% 50%' }}>
          <div className="absolute inset-0" style={{ transformStyle: 'preserve-3d' }}>
            {/* Opening title */}
            <div ref={titleRef} className="tunnel-item absolute left-1/2 top-1/2 w-[92vw] max-w-5xl text-center">
              <p className="font-mono text-[10px] sm:text-[11px] tracking-[0.3em] uppercase text-[#D95D24] mb-5">03 // Selected projects — five case files</p>
              <h2 className="font-display text-[3.2rem] sm:text-8xl lg:text-[9rem] font-semibold tracking-[-0.045em] leading-[0.84]">
                Shipped <span className="font-serif italic font-normal text-[#D95D24]">flagships.</span>
              </h2>
              <p className="mt-6 font-mono text-[10px] sm:text-xs tracking-[0.26em] uppercase text-[#EAE8E3]/55">Scroll to fly in — files are waiting in the dark</p>
            </div>

            {PROJECTS.map((project, i) => (
              <span
                key={`${project.id}-num`}
                ref={(el) => {
                  numeralRefs.current[i] = el;
                }}
                aria-hidden="true"
                className="tunnel-item tunnel-numeral absolute left-1/2 top-1/2 font-display font-semibold leading-none tracking-[-0.06em]"
                style={{ visibility: 'hidden', ['--accent' as string]: project.accent }}
              >
                {project.index}
              </span>
            ))}

            {PROJECTS.map((project, i) => (
              <div
                key={project.id}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                className="tunnel-item absolute left-1/2 top-1/2 w-[84vw] sm:w-[70vw] lg:w-[44vw]"
                style={{ visibility: 'hidden' }}
              >
                <button
                  type="button"
                  onClick={() => openModal(project)}
                  data-cursor="OPEN FILE"
                  aria-label={`Open the ${project.title} case story`}
                  className="group relative block w-full aspect-[16/10] overflow-hidden border border-white/15 bg-[#121210] text-left shadow-[0_60px_140px_-30px_rgba(0,0,0,0.95)]"
                >
                  <img src={project.image} alt={`${project.title} — ${project.category}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 bg-black/70 backdrop-blur-md border border-white/15 font-mono text-[9px] sm:text-[10px] tracking-[0.22em] uppercase">
                    File {project.index} · {project.year}
                  </span>
                  <span className="absolute bottom-3 left-3 right-3 flex items-center justify-between font-mono text-[9px] sm:text-[10px] tracking-[0.22em] uppercase">
                    <span style={{ color: project.accent }}>{project.category}</span>
                    <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                  <span className="pointer-events-none absolute inset-0 border-2 opacity-60" style={{ borderColor: `${project.accent}55` }} />
                </button>
              </div>
            ))}

            {/* The sealed door */}
            <div ref={doorRef} className="tunnel-item absolute left-1/2 top-1/2 w-[70vw] sm:w-[46vw] lg:w-[30vw] aspect-[3/4]" style={{ visibility: 'hidden' }} aria-hidden="true">
              <div className="tunnel-door relative h-full w-full border border-[#D95D24]/60 flex flex-col items-center justify-center gap-4">
                <Lock className="w-8 h-8 text-[#D95D24]" />
                <span className="font-display text-[22vw] sm:text-[14vw] lg:text-[9vw] font-semibold leading-none tracking-[-0.06em] text-transparent [-webkit-text-stroke:1px_rgba(234,232,227,0.55)]">06</span>
                <span className="font-mono text-[10px] tracking-[0.3em] uppercase text-[#EAE8E3]/70">Classified</span>
              </div>
            </div>
          </div>
        </div>

        {/* ---------- Dossiers (2D, open when level with a file) ---------- */}
        {PROJECTS.map((project, i) => {
          const sideRight = i % 2 === 0; // card sits left on desktop → dossier on the right
          return (
            <div
              key={`${project.id}-dossier`}
              ref={(el) => {
                dossierRefs.current[i] = el;
              }}
              className={`absolute z-20 inset-x-4 bottom-20 sm:inset-x-10 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 lg:w-[34vw] lg:max-w-md ${
                sideRight ? 'lg:left-auto lg:right-14' : 'lg:right-auto lg:left-20'
              }`}
              style={{ opacity: 0, visibility: 'hidden' }}
            >
              <div className="bg-[#0B0A09]/80 backdrop-blur-xl border border-white/10 p-4 sm:p-5 lg:p-7 space-y-3 lg:space-y-4 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)]">
                <p className="font-mono text-[10px] tracking-[0.24em] uppercase" style={{ color: project.accent }}>
                  {project.role}
                </p>
                <h3 className="font-display text-3xl sm:text-4xl lg:text-6xl font-semibold tracking-[-0.035em] leading-[0.92]">{project.title}</h3>
                <p className="text-sm text-[#EAE8E3]/80 leading-relaxed line-clamp-3 lg:line-clamp-none">{project.description}</p>
                <ul className="hidden lg:block space-y-1.5 pt-1">
                  {project.highlights.map((h) => (
                    <li key={h} className="flex items-center gap-2 text-sm text-[#EAE8E3]/85">
                      <span className="h-1 w-1 shrink-0 rounded-full" style={{ backgroundColor: project.accent }} />
                      {h}
                    </li>
                  ))}
                </ul>
                <div className="hidden sm:flex flex-wrap gap-1.5">
                  {project.stack.map((t) => (
                    <span key={t} className="font-mono text-[10px] uppercase tracking-[0.14em] px-2 py-1 border border-white/15 text-[#EAE8E3]/75">
                      {t}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => openModal(project)}
                    className="px-4 py-2.5 rounded-full border border-white/20 hover:border-[#D95D24] hover:text-[#D95D24] font-mono text-[10px] uppercase tracking-[0.18em] transition-colors"
                  >
                    Case story
                  </button>
                  <a
                    href={project.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-cursor="LIVE"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#EAE8E3] text-[#0D0D0C] font-mono text-[10px] uppercase tracking-[0.18em] hover:bg-[#D95D24] hover:text-[#EAE8E3] transition-colors"
                  >
                    Visit live <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          );
        })}

        {/* ---------- Finale: the tunnel continues with the visitor's project ---------- */}
        <div ref={finaleRef} className="absolute z-20 inset-x-0 bottom-20 sm:bottom-24 flex flex-col items-center gap-4 px-6 text-center" style={{ opacity: 0 }}>
          <p className="max-w-md text-sm sm:text-base text-[#EAE8E3]/80">The next flagship is still being written. The brief could be yours.</p>
          <MagneticButton
            onClick={() => scrollToTarget('#contact')}
            flair
            className="gap-2 px-6 py-3.5 rounded-full bg-[#EAE8E3] text-[#0D0D0C] hover:text-[#EAE8E3] font-mono text-xs font-semibold uppercase tracking-[0.18em] transition-colors duration-300"
          >
            <span>Open file 06</span>
            <ArrowRight className="w-4 h-4" />
          </MagneticButton>
        </div>

        {/* ---------- HUD ---------- */}
        <div className="pointer-events-none absolute z-30 top-20 sm:top-24 inset-x-4 sm:inset-x-10 lg:left-20 lg:right-14 flex items-center justify-between gap-3 font-mono text-[10px] tracking-[0.22em] uppercase">
          <span className="hidden sm:inline text-[#EAE8E3]/55">03 // Depth run</span>
          <span className="flex items-center gap-2 min-w-0 text-[#EAE8E3]/85">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D95D24] animate-subtle-pulse" />
            <span ref={hudStatusRef} className="truncate">
              Approaching file 01 · {PROJECTS[0].title}
            </span>
          </span>
          <span ref={hudDistRef} className="shrink-0 tabular-nums text-[#D95D24]">
            — m
          </span>
        </div>

        <div className="absolute z-30 bottom-6 sm:bottom-8 inset-x-4 sm:inset-x-10 lg:left-20 lg:right-14 space-y-2.5">
          <div className="flex items-center justify-between">
            {PROJECTS.map((p, i) => (
              <button
                key={p.id}
                ref={(el) => {
                  markRefs.current[i] = el;
                }}
                type="button"
                onClick={() => flyTo(i)}
                aria-label={`Fly to ${p.title}`}
                className="tunnel-mark font-mono text-[10px] tracking-[0.18em] uppercase text-[#EAE8E3]/45 hover:text-[#EAE8E3] transition-colors"
              >
                {p.index}
                <span className="hidden lg:inline"> · {p.title}</span>
              </button>
            ))}
            <span className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#D95D24]/70">06</span>
          </div>
          <div className="h-px w-full bg-white/12 overflow-hidden">
            <div ref={railRef} className="h-full w-full origin-left bg-[#D95D24]" style={{ transform: 'scaleX(0.02)' }} />
          </div>
        </div>
      </div>

      {/* Case story modal */}
      {modalProject &&
        createPortal(
          <div
            data-lenis-prevent
            role="dialog"
            aria-modal="true"
            aria-label={`${modalProject.title} case story`}
            className="case-modal fixed inset-0 z-[9000] bg-[#0D0D0C]/95 backdrop-blur-2xl flex items-center justify-center p-3 sm:p-8"
            onClick={() => {
              soundEngine.playClick();
              setModalProject(null);
            }}
          >
            <div
              data-lenis-prevent
              className="relative w-full max-w-6xl border border-white/15 bg-[#121210] text-[#EAE8E3] shadow-2xl max-h-[92svh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-20 flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-white/10 bg-[#121210]/95 backdrop-blur-md">
                <span className="font-mono text-[10px] sm:text-xs tracking-[0.24em] uppercase text-[#D95D24] truncate">
                  Case file // {modalProject.index} — {modalProject.category}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setModalProject(null);
                  }}
                  data-cursor="CLOSE"
                  aria-label="Close case story"
                  className="shrink-0 p-2 rounded-full border border-white/20 hover:border-[#D95D24] hover:text-[#D95D24] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-7 bg-[#0B0B0A] p-4 sm:p-8 flex items-center border-b lg:border-b-0 lg:border-r border-white/10">
                  <div className="w-full aspect-[16/9] overflow-hidden border border-white/10">
                    <img src={modalProject.image} alt={modalProject.title} className="w-full h-full object-cover" />
                  </div>
                </div>

                <div className="lg:col-span-5 p-5 sm:p-9 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <p className="font-mono text-xs uppercase tracking-[0.2em]" style={{ color: modalProject.accent }}>
                      {modalProject.role} · {modalProject.year}
                    </p>
                    <h3 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[0.95]">{modalProject.title}</h3>
                    <p className="text-sm sm:text-base text-[#EAE8E3]/80 leading-relaxed">{modalProject.description}</p>
                    <div className="pt-3 border-t border-white/10 space-y-2.5">
                      <p className="font-mono text-[10px] tracking-[0.24em] uppercase text-[#EAE8E3]/45">Key contributions</p>
                      {modalProject.highlights.map((h) => (
                        <div key={h} className="flex items-center gap-2.5 text-sm text-[#EAE8E3]/90">
                          <Sparkles className="w-3.5 h-3.5 flex-shrink-0" style={{ color: modalProject.accent }} />
                          <span>{h}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-5 pt-4 border-t border-white/10">
                    <div className="space-y-2">
                      <p className="font-mono text-[10px] tracking-[0.24em] uppercase text-[#EAE8E3]/45">Technologies &amp; areas</p>
                      <div className="flex flex-wrap gap-1.5">
                        {modalProject.stack.map((tech) => (
                          <span key={tech} className="font-mono text-[11px] px-2.5 py-1 border border-white/15 text-[#EAE8E3]/85">
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>
                    <MagneticButton
                      href={modalProject.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      flair
                      className="w-full py-3.5 px-6 rounded-full bg-[#EAE8E3] text-[#0D0D0C] hover:text-[#EAE8E3] font-mono text-xs font-semibold uppercase tracking-[0.18em] gap-2 transition-colors duration-300"
                    >
                      <span>Visit live platform</span>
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
