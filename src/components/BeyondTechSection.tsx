import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { BEYOND_TECH } from '../data/portfolio';
import { MagneticButton } from './MagneticButton';

/**
 * 06 // FIELD NOTES — life off the screen, told as a deck of paper notes on a dark desk.
 *
 * A spotlight follows the cursor across the desk. Drag the top note and throw it away
 * (or use the buttons / arrow keys) to read the next one. Each note draws its own
 * line illustration when it reaches the top. The next note's title stays blurred
 * until you throw: curiosity is the point of this chapter.
 */

const STAMP_ROTATIONS = [-9, 7, -4, 11];
const STACK_TILT = [-2.5, 3, -4, 2];

// ---------- Line illustrations (stroke-drawn when the note reaches the top) ----------
function NoteArt({ id, accent }: { id: string; accent: string }) {
  const ink = '#1B1A18';
  const common = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, pathLength: 1 };
  const art: Record<string, ReactElement> = {
    football: (
      <>
        <rect x="14" y="14" width="292" height="152" stroke={ink} strokeWidth="1.4" {...common} style={{ ['--k' as string]: 0 }} />
        <line x1="160" y1="14" x2="160" y2="166" stroke={ink} strokeWidth="1.2" {...common} style={{ ['--k' as string]: 1 }} />
        <circle cx="160" cy="90" r="26" stroke={ink} strokeWidth="1.2" {...common} style={{ ['--k' as string]: 2 }} />
        <rect x="14" y="52" width="40" height="76" stroke={ink} strokeWidth="1.2" {...common} style={{ ['--k' as string]: 3 }} />
        <rect x="266" y="52" width="40" height="76" stroke={ink} strokeWidth="1.2" {...common} style={{ ['--k' as string]: 3 }} />
        <path d="M70 140 C 120 40, 210 30, 262 82" stroke={accent} strokeWidth="2" {...common} style={{ ['--k' as string]: 4 }} />
        <circle cx="262" cy="82" r="6" stroke={accent} strokeWidth="2" {...common} style={{ ['--k' as string]: 5 }} />
      </>
    ),
    trekking: (
      <>
        {[0, 1, 2, 3, 4].map((i) => (
          <path
            key={i}
            d={`M${20 + i * 14} 160 C ${80 + i * 6} ${120 - i * 18}, ${120 + i * 4} ${70 - i * 8}, 162 ${40 + i * 14} S ${250 - i * 8} ${110 - i * 10}, ${300 - i * 14} 160`}
            stroke={ink}
            strokeWidth={1.1}
            {...common}
            style={{ ['--k' as string]: i }}
          />
        ))}
        <path d="M60 166 L 92 138 L 118 146 L 140 96 L 162 40" stroke={accent} strokeWidth="2" {...common} style={{ ['--k' as string]: 5 }} />
        <path d="M162 40 L 162 14 L 182 21 L 162 28" stroke={accent} strokeWidth="2" {...common} style={{ ['--k' as string]: 6 }} />
      </>
    ),
    swimming: (
      <>
        {[0, 1, 2, 3].map((i) => (
          <line key={i} x1="14" y1={30 + i * 40} x2="306" y2={30 + i * 40} stroke={ink} strokeWidth="1" {...common} style={{ ['--k' as string]: i * 0.5 }} />
        ))}
        {[14, 30, 48, 68].map((r, i) => (
          <circle key={r} cx="200" cy="90" r={r} stroke={i === 0 ? accent : ink} strokeWidth={i === 0 ? 2 : 1.2} {...common} style={{ ['--k' as string]: 2 + i }} />
        ))}
        <path d="M24 110 q 12 -10 24 0 t 24 0 t 24 0 t 24 0" stroke={accent} strokeWidth="2" {...common} style={{ ['--k' as string]: 6 }} />
      </>
    ),
    curiosity: (
      <>
        {[
          [40, 140, 90, 60],
          [90, 60, 150, 100],
          [150, 100, 210, 40],
          [210, 40, 270, 120],
          [150, 100, 270, 120],
        ].map(([x1, y1, x2, y2], i) => (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={ink} strokeWidth="1" {...common} style={{ ['--k' as string]: i * 0.7 }} />
        ))}
        {[
          [40, 140],
          [90, 60],
          [150, 100],
          [210, 40],
          [270, 120],
        ].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="4" stroke={ink} strokeWidth="1.4" {...common} style={{ ['--k' as string]: 1 + i * 0.6 }} />
        ))}
        <path d="M232 150 q 0 -22 22 -22 q 22 0 22 18 q 0 14 -16 20 q -6 3 -6 12" stroke={accent} strokeWidth="2.4" {...common} style={{ ['--k' as string]: 5 }} />
        <circle cx="254" cy="180" r="1.6" stroke={accent} strokeWidth="3" {...common} style={{ ['--k' as string]: 6 }} />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 320 190" className="note-art w-full h-auto" aria-hidden="true">
      {art[id] ?? art.curiosity}
    </svg>
  );
}

export function BeyondTechSection() {
  // order[0] is the note on top of the deck
  const [order, setOrder] = useState<number[]>(() => BEYOND_TECH.map((_, i) => i));
  const [thrown, setThrown] = useState(0);
  const [peeked, setPeeked] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const busyRef = useRef(false);
  const dragRef = useRef<{ id: number; x: number; y: number; t: number; dx: number; dy: number; vx: number } | null>(null);

  const top = order[0];
  const nextIdx = order[1];
  const active = BEYOND_TECH[top];
  const next = BEYOND_TECH[nextIdx];
  const deckComplete = thrown > 0 && thrown % BEYOND_TECH.length === 0;

  // Spotlight that follows the pointer across the desk
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--sx', `${e.clientX - r.left}px`);
      el.style.setProperty('--sy', `${e.clientY - r.top}px`);
    };
    el.addEventListener('pointermove', onMove, { passive: true });
    return () => el.removeEventListener('pointermove', onMove);
  }, []);

  /** Fly the top card off the desk, then send it to the bottom of the deck. */
  const throwTop = useCallback(
    (dir: 1 | -1 = 1, fromX = 0, fromY = 0, fromRot = 0, vy = 0) => {
      if (busyRef.current) return;
      const card = cardRefs.current[order[0]];
      if (!card) return;
      busyRef.current = true;
      setPeeked(false);
      soundEngine.playThreadPluck(1.1);
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const finish = () => {
        // Hide while the card is re-parked at the back of the deck, then fade it in there.
        card.style.transition = 'none';
        card.style.opacity = '0';
        card.style.transform = '';
        setOrder((o) => [...o.slice(1), o[0]]);
        setThrown((n) => n + 1);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            card.style.transition = '';
            card.style.opacity = '';
            busyRef.current = false;
          })
        );
      };
      if (reduced) {
        finish();
        return;
      }
      const endX = dir * (window.innerWidth * 0.75);
      const endY = fromY + vy * 220 - 80;
      const anim = card.animate(
        [
          { transform: `translate3d(${fromX}px, ${fromY}px, 0) rotate(${fromRot}deg)`, opacity: 1 },
          { transform: `translate3d(${endX}px, ${endY}px, 0) rotate(${dir * 38}deg)`, opacity: 0 },
        ],
        { duration: 620, easing: 'cubic-bezier(0.3, 0.6, 0.3, 1)', fill: 'forwards' }
      );
      anim.onfinish = () => {
        finish();
        anim.cancel();
      };
    },
    [order]
  );

  /** Bring the bottom note back to the top. */
  const recall = useCallback(() => {
    if (busyRef.current) return;
    soundEngine.playMorph(2);
    setOrder((o) => [o[o.length - 1], ...o.slice(0, -1)]);
  }, []);

  // Keyboard: arrows when the section is in view
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    let inView = false;
    const io = new IntersectionObserver(([e]) => (inView = e.isIntersecting), { threshold: 0.5 });
    io.observe(el);
    const onKey = (e: KeyboardEvent) => {
      if (!inView) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') throwTop(1);
      if (e.key === 'ArrowLeft') recall();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      io.disconnect();
      window.removeEventListener('keydown', onKey);
    };
  }, [throwTop, recall]);

  // ---------- Drag-to-throw ----------
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>, id: number) => {
    if (id !== order[0] || busyRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.style.transition = 'none';
    dragRef.current = { id, x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, dy: 0, vx: 0 };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const now = performance.now();
    const ndx = e.clientX - d.x;
    const ndy = e.clientY - d.y;
    d.vx = (ndx - d.dx) / Math.max(1, now - d.t);
    d.t = now;
    d.dx = ndx;
    d.dy = ndy;
    e.currentTarget.style.transform = `translate3d(${ndx}px, ${ndy}px, 0) rotate(${ndx * 0.06}deg)`;
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    const card = e.currentTarget;
    card.style.transition = '';
    const fling = Math.abs(d.dx) > 130 || Math.abs(d.vx) > 0.7;
    if (fling) {
      throwTop(d.dx >= 0 ? 1 : -1, d.dx, d.dy, d.dx * 0.06, 0);
    } else {
      card.style.transform = '';
      if (Math.abs(d.dx) < 4 && Math.abs(d.dy) < 4) throwTop(1);
    }
  };

  return (
    <section
      id="beyond"
      ref={sectionRef}
      className="field-desk relative min-h-screen overflow-hidden bg-[#0D0D0C] text-[#EAE8E3] border-t border-white/10 px-6 md:px-14 py-24 md:py-32"
    >
      <div className="relative mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-10 items-center">
        {/* Narrative column */}
        <div className="lg:col-span-5 space-y-8">
          <div className="flex items-center gap-3">
            <span className="h-2 w-2 rounded-full transition-colors duration-700" style={{ backgroundColor: active.accent }} />
            <p className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#EAE8E3]/70">
              06 // Beyond technology — field notes
            </p>
          </div>

          <h2
            data-split
            className="font-display text-5xl sm:text-7xl xl:text-[6.4rem] font-semibold tracking-[-0.04em] leading-[0.86]"
          >
            Life off the{' '}
            <span className="font-serif italic font-normal text-[#D95D24]">screen.</span>
          </h2>

          <p className="max-w-md text-base sm:text-lg text-[#EAE8E3]/70 leading-relaxed">
            Not every idea starts at a keyboard. These are notes from the places I recharge.
            Throw a note off the desk to read the next one.
          </p>

          {/* Note counter */}
          <div className="flex items-end gap-6 pt-2">
            <div className="font-display font-semibold leading-none tracking-[-0.05em] text-7xl sm:text-8xl tabular-nums">
              <span key={top} className="inline-block note-count" style={{ color: active.accent }}>
                {active.index}
              </span>
              <span className="text-[#EAE8E3]/25 text-3xl sm:text-4xl align-top ml-2">/0{BEYOND_TECH.length}</span>
            </div>
            <div className="pb-2 font-mono text-[10px] tracking-[0.24em] uppercase text-[#EAE8E3]/55 space-y-1">
              <p>Notes read · {Math.min(thrown, BEYOND_TECH.length)}/{BEYOND_TECH.length}</p>
              <p>{deckComplete ? 'Deck complete — shuffled back' : 'Drag · Throw · ← →'}</p>
            </div>
          </div>

          {/* Up next — blurred until thrown or hovered */}
          <button
            type="button"
            onMouseEnter={() => setPeeked(true)}
            onMouseLeave={() => setPeeked(false)}
            onFocus={() => setPeeked(true)}
            onBlur={() => setPeeked(false)}
            onClick={() => throwTop(1)}
            data-cursor="PEEK"
            className="group w-full max-w-md text-left border-t border-b border-white/12 py-4 flex items-center justify-between gap-4"
            aria-label={`Next note: ${next.title}`}
          >
            <span className="font-mono text-[10px] tracking-[0.26em] uppercase text-[#EAE8E3]/45">Next note</span>
            <span
              className="font-display text-2xl sm:text-3xl font-semibold tracking-tight transition-[filter,opacity] duration-500"
              style={{ filter: peeked ? 'blur(0px)' : 'blur(9px)', opacity: peeked ? 1 : 0.7 }}
            >
              {next.title}
            </span>
            <ArrowRight className="w-4 h-4 text-[#D95D24] transition-transform duration-300 group-hover:translate-x-1" />
          </button>

          <div className="flex items-center gap-3">
            <MagneticButton
              onClick={recall}
              ariaLabel="Bring back the previous note"
              className="w-12 h-12 rounded-full border border-white/20 hover:border-[#D95D24] hover:text-[#D95D24] transition-colors"
            >
              {deckComplete ? <RotateCcw className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            </MagneticButton>
            <MagneticButton
              onClick={() => throwTop(1)}
              flair
              className="gap-2 px-6 h-12 rounded-full bg-[#EAE8E3] text-[#0D0D0C] hover:text-[#EAE8E3] font-mono text-xs font-semibold uppercase tracking-[0.18em] transition-colors duration-300"
            >
              <span>Throw this note</span>
              <ArrowRight className="w-4 h-4" />
            </MagneticButton>
          </div>
        </div>

        {/* The desk + deck */}
        <div className="lg:col-span-7 relative flex items-center justify-center min-h-[560px] sm:min-h-[620px]">
          {/* Desk marks */}
          <span aria-hidden="true" className="absolute left-4 top-6 font-mono text-[10px] tracking-[0.26em] uppercase text-[#EAE8E3]/30">
            Desk // notebook {new Date().getFullYear()}
          </span>
          <span aria-hidden="true" className="absolute right-4 bottom-6 font-mono text-[10px] tracking-[0.26em] uppercase text-[#EAE8E3]/30">
            Throw → to turn the page
          </span>

          <div className="relative w-[300px] h-[440px] sm:w-[360px] sm:h-[500px]">
            {BEYOND_TECH.map((note, id) => {
              const depth = order.indexOf(id);
              const isTop = depth === 0;
              return (
                <div
                  key={note.id}
                  ref={(el) => {
                    cardRefs.current[id] = el;
                  }}
                  onPointerDown={(e) => onPointerDown(e, id)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  data-cursor={isTop ? 'THROW' : undefined}
                  aria-hidden={!isTop}
                  className={`field-note absolute inset-0 select-none touch-none ${isTop ? 'is-top cursor-grab active:cursor-grabbing' : 'pointer-events-none'}`}
                  style={{
                    zIndex: BEYOND_TECH.length - depth,
                    ['--depth' as string]: depth,
                    ['--tilt' as string]: `${STACK_TILT[id % STACK_TILT.length]}deg`,
                  }}
                >
                  <div className="field-note-paper h-full w-full p-6 sm:p-7 flex flex-col justify-between text-[#1B1A18]">
                    <div className="flex items-start justify-between font-mono text-[10px] tracking-[0.22em] uppercase text-[#1B1A18]/60">
                      <span>Field note № {note.index}</span>
                      <span>{note.subtitle}</span>
                    </div>

                    <NoteArt id={note.id} accent={note.accent} />

                    <div className="space-y-3">
                      <h3 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.035em] leading-[0.9]">
                        {note.title}
                        <span className="font-serif italic font-normal" style={{ color: note.accent }}>
                          .
                        </span>
                      </h3>
                      <p className="font-serif text-[15px] sm:text-base leading-snug text-[#1B1A18]/80">{note.description}</p>
                    </div>

                    {/* Rubber stamp */}
                    <span
                      aria-hidden="true"
                      className="field-stamp absolute right-6 bottom-28 sm:bottom-32 w-20 h-20 rounded-full border-2 flex items-center justify-center text-center font-mono text-[8px] font-semibold tracking-[0.16em] uppercase leading-tight"
                      style={{
                        color: note.accent,
                        borderColor: note.accent,
                        ['--stamp-rot' as string]: `${STAMP_ROTATIONS[id % STAMP_ROTATIONS.length]}deg`,
                      }}
                    >
                      Off
                      <br />
                      screen
                      <br />№ {note.index}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
