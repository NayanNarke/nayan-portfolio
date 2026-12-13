import { useEffect, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { scrollToTarget, subscribeScroll } from '../hooks/useLenisScroll';

/**
 * 01 // ABOUT — "SCENE / TAKE".
 *
 * The section is shot through a camera viewfinder. A 9-blade iris diaphragm opens on
 * each act and closes between them like a film cut; while it is shut, a clapper slate
 * announces the next scene. Inside each scene a 35mm print of Nayan "develops" from an
 * over-exposed blank to a sharp image while focus racks in. The HUD (REC, timecode,
 * f-stop tied to the real aperture, ISO) keeps the whole thing feeling live.
 */

interface Scene {
  index: string;
  tag: string;
  word: string;
  headline: string;
  italic: string;
  body: string;
  metrics: string[];
  frame: string;
  accent: string;
  caption: string;
}

const SCENES: Scene[] = [
  {
    index: '01',
    tag: 'I imagine',
    word: 'IMAGINE',
    headline: 'Beyond writing',
    italic: 'code.',
    body: "I'm Nayan Narke — a Creative Technologist. Technology isn't just about writing code. It's about understanding problems, thinking creatively, and turning ideas into meaningful digital experiences.",
    metrics: ['Problem framing', 'Creative vision', '0-to-1 thinking'],
    frame: '/about/nayan-hoodie.webp',
    accent: '#D95D24',
    caption: 'The dreamer',
  },
  {
    index: '02',
    tag: 'I design & build',
    word: 'BUILD',
    headline: 'Full-stack craft',
    italic: 'in harmony.',
    body: 'Intuitive UI/UX, responsive 3D front-ends, resilient PHP & Node.js back-ends, REST APIs and structured MySQL & Oracle databases — engineered end to end.',
    metrics: ['UI/UX design', 'React & Three.js', 'PHP · Node · SQL'],
    frame: '/about/nayan-shirt.webp',
    accent: '#E5A03D',
    caption: 'The builder',
  },
  {
    index: '03',
    tag: 'I connect & create',
    word: 'CONNECT',
    headline: 'Intelligence',
    italic: 'meets motion.',
    body: 'From OpenAI & Gemini workflows to directing video, promotional storytelling and digital marketing — connecting every discipline so products resonate with real people.',
    metrics: ['AI integrations', 'Video production', 'Digital marketing'],
    frame: '/about/nayan-blazer.webp',
    accent: '#6FA8DC',
    caption: 'The partner',
  },
  {
    index: '04',
    tag: 'I explore',
    word: 'EXPLORE',
    headline: 'No single box',
    italic: 'contains craft.',
    body: "I don't limit creativity to one discipline. I enjoy the complete product journey — constantly learning, experimenting, and connecting disciplines to make ideas happen.",
    metrics: ['Complete product journey', 'Restless curiosity', 'Tech × business'],
    frame: '/frames/frame_293.webp',
    accent: '#9BD3AE',
    caption: 'Radiating outward',
  },
];

const F_STOPS = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22];
const BLADES = 9;
const FPS = 24;
const RUNTIME_S = 48;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function IdentityHorizontal() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRefs = useRef<(HTMLDivElement | null)[]>([]);
  const slateRef = useRef<HTMLDivElement>(null);
  const slateNumRef = useRef<HTMLSpanElement>(null);
  const slateTitleRef = useRef<HTMLSpanElement>(null);
  const tcRef = useRef<HTMLSpanElement>(null);
  const fstopRef = useRef<HTMLSpanElement>(null);
  const sceneLabelRef = useRef<HTMLSpanElement>(null);
  const dotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let sectionTop = 0;
    let scrollable = 1;
    let lastOpen = -1;
    let activeScene = -1;
    let slateScene = -1;
    let clacked = -1;

    // ---------- Iris diaphragm ----------
    const drawIris = (open: number) => {
      if (Math.abs(open - lastOpen) < 0.0005) return;
      lastOpen = open;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (open >= 0.999) return;

      const cx = w / 2;
      const cy = h / 2;
      const rMax = (Math.hypot(w, h) / 2 / Math.cos(Math.PI / BLADES)) * 1.04;
      const r = Math.max(0.5, rMax * open);
      const theta = -Math.PI / 2 + (1 - open) * 1.35;
      const L = rMax * 4;

      const v: [number, number][] = [];
      for (let k = 0; k < BLADES; k++) {
        const a = theta + (k / BLADES) * Math.PI * 2;
        v.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      // Ray leaving vertex k continues the edge (k-1 → k): blades tile the plane outside the hole.
      const dir = (k: number): [number, number] => {
        const [x1, y1] = v[(k - 1 + BLADES) % BLADES];
        const [x2, y2] = v[k];
        const len = Math.hypot(x2 - x1, y2 - y1) || 1;
        return [(x2 - x1) / len, (y2 - y1) / len];
      };

      for (let k = 0; k < BLADES; k++) {
        const k2 = (k + 1) % BLADES;
        const [ax, ay] = v[k];
        const [bx, by] = v[k2];
        const [dax, day] = dir(k);
        const [dbx, dby] = dir(k2);
        const grad = ctx.createLinearGradient(ax, ay, ax + dax * rMax, ay + day * rMax);
        const base = k % 2 === 0 ? 22 : 28;
        grad.addColorStop(0, `rgb(${base + 16}, ${base + 13}, ${base + 9})`);
        grad.addColorStop(1, `rgb(${base - 12}, ${base - 12}, ${base - 13})`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax + dax * L, ay + day * L);
        ctx.lineTo(bx + dbx * L, by + dby * L);
        ctx.lineTo(bx, by);
        ctx.closePath();
        ctx.fill();
      }

      // Blade edges catch the light
      ctx.lineWidth = 1;
      for (let k = 0; k < BLADES; k++) {
        const [ax, ay] = v[k];
        const [dx, dy] = dir(k);
        const g = ctx.createLinearGradient(ax, ay, ax + dx * rMax * 0.7, ay + dy * rMax * 0.7);
        g.addColorStop(0, 'rgba(229,160,61,0.55)');
        g.addColorStop(1, 'rgba(229,160,61,0)');
        ctx.strokeStyle = g;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax + dx * L, ay + dy * L);
        ctx.stroke();
      }

      // Lens-barrel vignette
      const vg = ctx.createRadialGradient(cx, cy, r * 0.9, cx, cy, rMax);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.65)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
    };

    // ---------- Scroll → story ----------
    const update = (scrollY: number) => {
      const p = clamp01((scrollY - sectionTop) / scrollable);
      const s = p * SCENES.length;
      const idx = Math.min(SCENES.length - 1, Math.floor(s));
      const t = Math.min(1, s - idx);

      // Iris opens at the head of each scene and closes at the tail (the last scene stays open).
      const isLast = idx === SCENES.length - 1;
      const openIn = smooth(0.02, 0.24, t);
      const closeOut = isLast ? 1 : 1 - smooth(0.8, 0.98, t);
      const open = Math.min(openIn, closeOut);
      drawIris(open);

      if (idx !== activeScene) {
        activeScene = idx;
        sceneRefs.current.forEach((el, i) => {
          if (el) el.style.visibility = i === idx ? 'visible' : 'hidden';
        });
        dotRefs.current.forEach((d, i) => d?.classList.toggle('is-active', i === idx));
        if (sceneLabelRef.current) sceneLabelRef.current.textContent = `SC ${SCENES[idx].index} · ${SCENES[idx].word}`;
      }

      // Scene internals: rack focus, print development, staggered text
      const sceneEl = sceneRefs.current[idx];
      if (sceneEl) {
        sceneEl.style.setProperty('--o', open.toFixed(3));
        sceneEl.style.setProperty('--dev', smooth(0.06, 0.36, t).toFixed(3));
        sceneEl.style.setProperty('--t', t.toFixed(3));
      }

      // Slate on the closed blades: announces what comes next
      const slateFor = t > 0.5 ? Math.min(SCENES.length - 1, idx + 1) : idx;
      const slateOpacity = 1 - smooth(0, 0.32, open);
      if (slateRef.current) {
        slateRef.current.style.opacity = slateOpacity.toFixed(3);
        slateRef.current.style.transform = `translate(-50%, -50%) scale(${(0.94 + slateOpacity * 0.06).toFixed(3)})`;
      }
      if (slateFor !== slateScene && slateNumRef.current && slateTitleRef.current) {
        slateScene = slateFor;
        slateNumRef.current.textContent = SCENES[slateFor].index;
        slateTitleRef.current.textContent = SCENES[slateFor].tag;
      }

      // Clapper tick at each cut
      if (open < 0.02 && t > 0.9 && !isLast && clacked !== idx) {
        clacked = idx;
        soundEngine.playStageTick(idx + 1);
      }

      // HUD
      if (tcRef.current) {
        const total = p * RUNTIME_S;
        const ss = Math.floor(total);
        const ff = Math.floor((total - ss) * FPS);
        tcRef.current.textContent = `00:00:${String(ss).padStart(2, '0')}:${String(ff).padStart(2, '0')}`;
      }
      if (fstopRef.current) {
        fstopRef.current.textContent = `f/${F_STOPS[Math.round((1 - open) * (F_STOPS.length - 1))]}`;
      }
      if (barRef.current) barRef.current.style.transform = `scaleX(${Math.max(0.02, p).toFixed(4)})`;
    };

    const measure = () => {
      sectionTop = section.getBoundingClientRect().top + window.scrollY;
      scrollable = Math.max(1, section.offsetHeight - window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      lastOpen = -1;
      update(window.scrollY);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(section);
    window.addEventListener('resize', measure, { passive: true });
    const unsub = subscribeScroll(({ scrollY }) => update(scrollY));

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      unsub();
    };
  }, []);

  const jumpToScene = (idx: number) => {
    const el = sectionRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    soundEngine.playMorph(idx);
    scrollToTarget(top + ((idx + 0.45) / SCENES.length) * scrollable);
  };

  return (
    <section id="identity" ref={sectionRef} className="relative h-[560vh] bg-[#050505] text-[#EAE8E3]" aria-label="About Nayan Narke">
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
        {/* ---------- Scenes (seen through the iris) ---------- */}
        {SCENES.map((scene, i) => (
          <div
            key={scene.index}
            ref={(el) => {
              sceneRefs.current[i] = el;
            }}
            className="scene absolute inset-0"
            style={{
              visibility: i === 0 ? 'visible' : 'hidden',
              ['--o' as string]: 0,
              ['--dev' as string]: 0,
              ['--t' as string]: 0,
            }}
          >
            <div
              className="absolute inset-0"
              style={{
                background: `radial-gradient(circle at 70% 45%, ${scene.accent}30, transparent 55%), radial-gradient(circle at 15% 85%, ${scene.accent}14, transparent 45%), #0B0A09`,
              }}
            />

            {/* Giant scene word, racking into focus */}
            <span
              aria-hidden="true"
              className="scene-word absolute left-1/2 top-1/2 font-display font-semibold leading-none tracking-[-0.05em] whitespace-nowrap"
              style={{ ['--accent' as string]: scene.accent }}
            >
              {scene.word}
            </span>

            <div className="relative h-full w-full flex flex-col lg:grid lg:grid-cols-12 gap-5 lg:gap-10 px-5 sm:px-10 lg:pl-20 lg:pr-16 pt-28 sm:pt-32 pb-28 lg:py-0 lg:items-center">
              {/* The print */}
              <figure className="scene-print-wrap lg:order-2 lg:col-span-4 lg:col-start-9 self-center w-[56vw] max-w-[230px] sm:max-w-[300px] lg:max-w-[380px] lg:w-full">
                <div className="scene-print relative bg-[#EAE8E3] p-2 pb-8 sm:p-3 sm:pb-11 shadow-[0_40px_90px_-20px_rgba(0,0,0,0.9)]">
                  <div className="relative aspect-[4/5] overflow-hidden bg-[#f2f2f0]">
                    <img src={scene.frame} alt={i < 3 ? `Nayan Narke — ${scene.caption.toLowerCase()}` : `Scene ${scene.index}: ${scene.caption}`} decoding="async" className="scene-img absolute inset-0 h-full w-full object-cover" />
                  </div>
                  <figcaption className="absolute bottom-2 sm:bottom-3.5 inset-x-3 flex items-center justify-between font-mono text-[9px] sm:text-[10px] tracking-[0.2em] uppercase text-[#0D0D0C]/70">
                    <span>{scene.caption}</span>
                    <span style={{ color: scene.accent }}>SC {scene.index}</span>
                  </figcaption>
                </div>
              </figure>

              {/* The story */}
              <div className="lg:order-1 lg:col-span-7 mt-auto lg:mt-0 space-y-3 sm:space-y-5 max-w-xl">
                <p className="scene-line font-mono text-[10px] sm:text-[11px] tracking-[0.28em] uppercase" style={{ ['--n' as string]: 0, color: scene.accent }}>
                  Scene {scene.index} — {scene.tag}
                </p>
                <h2 className="scene-line font-display text-[2.6rem] sm:text-6xl lg:text-7xl font-semibold tracking-[-0.035em] leading-[0.9]" style={{ ['--n' as string]: 1 }}>
                  {scene.headline}{' '}
                  <span className="font-serif italic font-normal" style={{ color: scene.accent }}>
                    {scene.italic}
                  </span>
                </h2>
                <p className="scene-line text-sm sm:text-base lg:text-lg text-[#EAE8E3]/80 leading-relaxed" style={{ ['--n' as string]: 2 }}>
                  {scene.body}
                </p>
                <div className="scene-line hidden sm:flex flex-wrap gap-2" style={{ ['--n' as string]: 3 }}>
                  {scene.metrics.map((m) => (
                    <span key={m} className="font-mono text-[11px] uppercase tracking-[0.14em] px-2.5 py-1 border border-white/15 text-[#EAE8E3]/80 bg-black/30">
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ))}

        {/* ---------- Iris diaphragm ---------- */}
        <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />

        {/* ---------- Clapper slate (visible while the iris is shut) ---------- */}
        <div ref={slateRef} aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 w-[82vw] max-w-[440px]" style={{ transform: 'translate(-50%, -50%)' }}>
          <div className="slate-sticks h-7 sm:h-9 mb-1" />
          <div className="border border-white/25 bg-[#0B0A09]/90 p-5 sm:p-6 font-mono uppercase">
            <div className="flex justify-between text-[9px] sm:text-[10px] tracking-[0.24em] text-[#EAE8E3]/50 pb-3 border-b border-white/10">
              <span>Prod · Nayan Narke</span>
              <span>Roll A</span>
            </div>
            <div className="grid grid-cols-3 divide-x divide-white/10 pt-4 text-center">
              <div>
                <p className="text-[9px] tracking-[0.24em] text-[#EAE8E3]/45">Scene</p>
                <span ref={slateNumRef} className="font-display text-4xl sm:text-5xl text-[#EAE8E3]">
                  01
                </span>
              </div>
              <div>
                <p className="text-[9px] tracking-[0.24em] text-[#EAE8E3]/45">Take</p>
                <span className="font-display text-4xl sm:text-5xl text-[#EAE8E3]">01</span>
              </div>
              <div>
                <p className="text-[9px] tracking-[0.24em] text-[#EAE8E3]/45">Roll</p>
                <span className="font-display text-4xl sm:text-5xl text-[#D95D24]">A</span>
              </div>
            </div>
            <p className="pt-4 text-center text-[11px] sm:text-xs tracking-[0.3em] text-[#E5A03D]">
              Next — <span ref={slateTitleRef}>I imagine</span>
            </p>
          </div>
        </div>

        {/* ---------- Viewfinder HUD ---------- */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-3 top-16 bottom-24 sm:inset-x-6 sm:top-20 sm:bottom-28 lg:left-14 lg:right-8">
          <span className="vf-corner left-0 top-0 border-l border-t" />
          <span className="vf-corner right-0 top-0 border-r border-t" />
          <span className="vf-corner left-0 bottom-0 border-l border-b" />
          <span className="vf-corner right-0 bottom-0 border-r border-b" />

          <div className="absolute top-3 left-3 sm:top-4 sm:left-5 flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] uppercase text-[#EAE8E3]/85">
            <span className="hud-blink h-2 w-2 rounded-full bg-red-500" /> Rec
            <span ref={tcRef} className="ml-1 sm:ml-2 tabular-nums text-[#EAE8E3]/70">
              00:00:00:00
            </span>
          </div>
          <div className="absolute top-3 right-3 sm:top-4 sm:right-5 flex items-center gap-3 font-mono text-[10px] tracking-[0.22em] uppercase text-[#EAE8E3]/70 tabular-nums">
            <span ref={fstopRef}>f/22</span>
            <span className="hidden sm:inline">ISO 400</span>
            <span className="hidden sm:inline">1/48</span>
          </div>

          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-10 w-10 border border-white/15 hidden lg:block" />
        </div>

        {/* ---------- Scene selector + reel progress ---------- */}
        <div className="absolute inset-x-0 bottom-0 z-10 px-5 sm:px-10 lg:pl-20 lg:pr-16 pb-5 sm:pb-7 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {SCENES.map((s, i) => (
                <button
                  key={s.index}
                  ref={(el) => {
                    dotRefs.current[i] = el;
                  }}
                  type="button"
                  onClick={() => jumpToScene(i)}
                  aria-label={`Jump to scene ${s.index}: ${s.tag}`}
                  className={`scene-dot h-9 px-2.5 sm:px-3 border border-white/15 bg-black/50 backdrop-blur-md font-mono text-[10px] tracking-[0.18em] uppercase text-[#EAE8E3]/60 transition-colors ${i === 0 ? 'is-active' : ''}`}
                >
                  {s.index}
                  <span className="hidden md:inline"> · {s.word}</span>
                </button>
              ))}
            </div>
            <span ref={sceneLabelRef} className="hidden sm:inline font-mono text-[10px] tracking-[0.24em] uppercase text-[#EAE8E3]/55 text-right">
              SC 01 · IMAGINE
            </span>
          </div>
          <div className="h-px w-full bg-white/12 overflow-hidden">
            <div ref={barRef} className="h-full w-full origin-left bg-[#D95D24]" style={{ transform: 'scaleX(0.02)' }} />
          </div>
        </div>
      </div>
    </section>
  );
}
