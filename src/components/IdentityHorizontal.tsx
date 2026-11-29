import { useEffect, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { scrollToTarget, subscribeScroll } from '../hooks/useLenisScroll';
import { CreativeTechnologistStage } from './CreativeTechnologistStage';

interface StoryChapter {
  index: string;
  tag: string;
  headline: string;
  italic: string;
  body: string;
  metrics: string[];
  formation: string;
}

const STORY_CHAPTERS: StoryChapter[] = [
  {
    index: '01',
    tag: 'ACT I // I IMAGINE',
    headline: 'Beyond writing',
    italic: 'code.',
    body: "I'm Nayan Narke — a Creative Technologist. I believe technology isn't just about writing code. It's about understanding problems, thinking creatively, and turning ideas into meaningful digital experiences.",
    metrics: ['Problem Framing', 'Creative Vision', '0-to-1 Thinking'],
    formation: 'CURIOSITY NEBULA',
  },
  {
    index: '02',
    tag: 'ACT II // I DESIGN & BUILD',
    headline: 'Full-stack craft',
    italic: 'in harmony.',
    body: 'My work spans intuitive UI/UX design, responsive 3D frontend architectures, resilient PHP & Node.js backends, REST APIs, and structured MySQL & Oracle databases — engineered end to end.',
    metrics: ['UI/UX Design', 'React & Three.js', 'PHP · Node · SQL'],
    formation: 'ARCHITECTURAL MATRIX',
  },
  {
    index: '03',
    tag: 'ACT III // I CONNECT & CREATE',
    headline: 'Intelligence',
    italic: 'meets motion.',
    body: 'From integrating OpenAI & Gemini workflows to directing video production, promotional storytelling, and digital marketing — connecting every discipline so products resonate with real people.',
    metrics: ['AI Integrations', 'Video Production', 'Digital Marketing'],
    formation: 'NEURAL HARMONICS',
  },
  {
    index: '04',
    tag: 'ACT IV // I EXPLORE',
    headline: 'No single box',
    italic: 'contains craft.',
    body: "I don't like limiting creativity to a single discipline. I enjoy being part of the complete product journey — constantly learning, experimenting, and connecting disciplines to make ideas happen.",
    metrics: ['Complete Product Journey', 'Restless Curiosity', 'Tech × Business'],
    formation: 'UNIFIED ASTROLABE',
  },
];

function chapterEnvelope(stage: number, idx: number): number {
  const dist = Math.abs(stage - idx);
  if (dist >= 0.82) return 0;
  const t = 1 - dist / 0.82;
  return t * t * (3 - 2 * t);
}

export function IdentityHorizontal() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageProgressRef = useRef(0);
  const chapterRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const formationRef = useRef<HTMLSpanElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let sectionTop = 0;
    let scrollable = 1;
    let lastActiveChapter = -1;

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
      const rawP = Math.min(1, Math.max(0, (scrollY - sectionTop) / scrollable));
      const stage = rawP * (STORY_CHAPTERS.length - 1);
      stageProgressRef.current = stage;

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${Math.max(0.02, rawP)})`;
      }

      const activeIdx = Math.min(
        STORY_CHAPTERS.length - 1,
        Math.max(0, Math.round(stage))
      );

      if (formationRef.current) {
        formationRef.current.textContent = `3D // ${STORY_CHAPTERS[activeIdx].formation}`;
      }

      if (scrollY > sectionTop && scrollY < sectionTop + scrollable && activeIdx !== lastActiveChapter) {
        if (lastActiveChapter !== -1) {
          soundEngine.playStageTick(activeIdx);
        }
        lastActiveChapter = activeIdx;
      }

      STORY_CHAPTERS.forEach((_, idx) => {
        const el = chapterRefs.current[idx];
        if (el) {
          const op = chapterEnvelope(stage, idx);
          const dy = (stage - idx) * -42;
          el.style.opacity = String(op);
          el.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0)`;
          el.style.pointerEvents = op > 0.45 ? 'auto' : 'none';
          el.style.visibility = op > 0.01 ? 'visible' : 'hidden';
        }
        const dot = dotRefs.current[idx];
        if (dot) {
          if (idx === activeIdx) {
            dot.classList.add('is-active');
          } else {
            dot.classList.remove('is-active');
          }
        }
      });
    });

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      unsub();
    };
  }, []);

  const jumpToChapter = (idx: number) => {
    const el = sectionRef.current;
    if (!el) return;
    const sectionTop = el.getBoundingClientRect().top + window.scrollY;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetY = sectionTop + (idx / (STORY_CHAPTERS.length - 1)) * scrollable;
    soundEngine.playMorph(idx);
    scrollToTarget(targetY);
  };

  return (
    <section
      id="identity"
      ref={sectionRef}
      className="relative h-[360vh] bg-[#0D0D0C] text-[#EAE8E3] border-t border-white/10"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden flex flex-col justify-between">
        {/* Full-Bleed Interactive 14,000-Particle 3D Morphing Universe */}
        <CreativeTechnologistStage stageProgressRef={stageProgressRef} />

        {/* Subtle Vignette for Editorial Contrast */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 60% 45%, transparent 25%, rgba(13,13,12,0.72) 100%)',
          }}
        />

        {/* Top Architectural Bar */}
        <div className="pointer-events-none relative z-10 flex items-center justify-between px-6 pt-24 md:px-14 md:pt-24">
          <div className="flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-[#D95D24] animate-subtle-pulse" />
            <span className="font-mono text-[10px] sm:text-[11px] tracking-[0.26em] uppercase text-[#EAE8E3]/80">
              01 // ABOUT ME — CREATIVE TECHNOLOGIST
            </span>
          </div>

          <span
            ref={formationRef}
            className="hidden sm:inline font-mono text-[10px] tracking-[0.24em] uppercase text-[#D95D24] px-3 py-1 border border-[#D95D24]/35 bg-[#0D0D0C]/60 backdrop-blur-md"
          >
            3D // CURIOSITY NEBULA
          </span>
        </div>

        {/* Center-Left Stacked Story Chapters (Crossfade + Parallax on Scroll) */}
        <div className="pointer-events-none relative z-10 flex-1 flex items-center px-6 md:px-14">
          <div className="relative w-full max-w-2xl min-h-[280px] sm:min-h-[320px] flex items-center">
            {STORY_CHAPTERS.map((chap, idx) => (
              <div
                key={chap.index}
                ref={(el) => {
                  chapterRefs.current[idx] = el;
                }}
                style={{
                  opacity: idx === 0 ? 1 : 0,
                  visibility: idx === 0 ? 'visible' : 'hidden',
                }}
                className="absolute inset-x-0 space-y-5"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-[#D95D24] font-semibold tracking-[0.22em]">
                    {chap.index}
                  </span>
                  <span className="h-[1px] w-8 bg-[#D95D24]/60" />
                  <span className="font-mono text-[10px] sm:text-[11px] tracking-[0.26em] uppercase text-[#EAE8E3]/65">
                    {chap.tag}
                  </span>
                </div>

                <h2 className="font-display text-4xl sm:text-6xl lg:text-7xl font-semibold tracking-[-0.03em] leading-[0.9] text-[#EAE8E3]">
                  {chap.headline}{' '}
                  <span className="font-serif italic font-normal text-[#D95D24]">
                    {chap.italic}
                  </span>
                </h2>

                <p className="text-sm sm:text-base md:text-lg text-[#EAE8E3]/85 leading-relaxed max-w-xl bg-[#0D0D0C]/45 backdrop-blur-sm p-4 border-l-2 border-[#D95D24]">
                  {chap.body}
                </p>

                <div className="flex flex-wrap gap-2 pt-1">
                  {chap.metrics.map((m) => (
                    <span
                      key={m}
                      className="font-mono text-[10px] sm:text-[11px] px-3 py-1 border border-white/15 bg-[#0D0D0C]/65 text-[#EAE8E3]/85 backdrop-blur-sm"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Interactive Chapter Selector & Progress Rail */}
        <div className="relative z-10 px-6 pb-8 md:px-14 md:pb-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {STORY_CHAPTERS.map((chap, idx) => (
                <button
                  key={chap.index}
                  ref={(el) => {
                    dotRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => jumpToChapter(idx)}
                  data-cursor="JUMP"
                  className={`group flex items-center gap-2 px-3.5 py-2 border font-mono text-[10px] tracking-[0.18em] uppercase transition-all duration-300 backdrop-blur-md ${
                    idx === 0 ? 'is-active' : ''
                  } border-white/15 bg-[#0D0D0C]/70 text-[#EAE8E3]/60 hover:border-[#D95D24]/60 hover:text-[#EAE8E3] [&.is-active]:border-[#D95D24] [&.is-active]:bg-[#D95D24] [&.is-active]:text-[#0D0D0C] [&.is-active]:font-semibold`}
                >
                  <span>{chap.index}</span>
                  <span className="hidden sm:inline">{chap.formation.split(' ')[0]}</span>
                </button>
              ))}
            </div>

            <span className="font-mono text-[10px] tracking-[0.22em] uppercase text-[#EAE8E3]/55">
              MOVE CURSOR TO SWIRL · CLICK FOR SHOCKWAVE
            </span>
          </div>

          <div className="h-[1px] w-full bg-white/12 overflow-hidden">
            <div
              ref={progressBarRef}
              className="h-full w-full origin-left bg-[#D95D24]"
              style={{ transform: 'scaleX(0.02)' }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
