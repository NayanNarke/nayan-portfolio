import { useCallback, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { LAB_EXPERIMENTS, LAB_TOPICS } from '../data/portfolio';
import { FluidLabShader } from './FluidLabShader';

export function CreativeLabSection() {
  const [activeIdx, setActiveIdx] = useState(0);
  const coordRef = useRef<HTMLSpanElement>(null);
  const active = LAB_EXPERIMENTS[activeIdx];

  const handleTelemetry = useCallback((nx: number, ny: number) => {
    if (coordRef.current) {
      coordRef.current.textContent = `PTR // ${nx.toFixed(2)} · ${ny.toFixed(2)}`;
    }
  }, []);

  const selectMode = (idx: number) => {
    if (idx !== activeIdx) {
      soundEngine.playMorph(idx + 2);
      setActiveIdx(idx);
    }
  };

  return (
    <section
      id="lab"
      onPointerDown={() => soundEngine.playThreadPluck(0.95, false)}
      className="relative min-h-[94vh] w-full bg-[#EAE8E3] text-[#0D0D0C] border-t border-[#0D0D0C]/10 overflow-hidden flex flex-col justify-between px-6 pt-24 pb-10 md:px-14 md:pt-28 md:pb-12"
    >
      {/* Full-Viewport Interactive GLSL Shader Playground */}
      <FluidLabShader mode={active.mode} onPointerTelemetry={handleTelemetry} />

      {/* Top Architectural Bar */}
      <div className="pointer-events-none relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-[#0D0D0C]/15 pb-4">
        <div className="flex items-center gap-3">
          <span className="w-2 h-2 rounded-full bg-[#D95D24] animate-subtle-pulse" />
          <span className="font-mono text-[10px] sm:text-[11px] tracking-[0.28em] uppercase text-[#0D0D0C]/80">
            05 // CREATIVE LAB — INTERACTIVE SHADER SANDBOX
          </span>
        </div>

        <div className="flex items-center gap-4 font-mono text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-[#0D0D0C]/65">
          <span ref={coordRef} className="tabular-nums">
            PTR // 0.62 · 0.50
          </span>
          <span className="hidden sm:inline text-[#D95D24]">
            MOVE &amp; CLICK ANYWHERE
          </span>
        </div>
      </div>

      {/* Center Floating Editorial Story (Zero Boxes!) */}
      <div className="pointer-events-none relative z-10 my-auto py-12 max-w-2xl space-y-6">
        <p className="font-mono text-xs tracking-[0.24em] uppercase text-[#D95D24]">
          MODE 0{activeIdx + 1} // {active.tag}
        </p>

        <h2 data-split data-velocity className="font-display text-5xl sm:text-7xl lg:text-8xl font-semibold tracking-[-0.035em] leading-[0.88] text-[#0D0D0C]">
          Curiosity{' '}
          <span className="font-serif italic font-normal text-[#D95D24]">
            sandbox.
          </span>
        </h2>

        <p className="text-base sm:text-lg md:text-xl text-[#0D0D0C]/85 leading-relaxed max-w-xl">
          A space for experiments, ideas and things I build out of curiosity. Not every
          experiment needs a client or a business objective—some exist to push what
          browsers, AI, and motion can feel like.
        </p>

        <p className="font-mono text-xs text-[#0D0D0C]/70">
          ACTIVE SHADER: {active.description}
        </p>

        {/* Unboxed Exploration Stream */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#0D0D0C]/75">
          {LAB_TOPICS.map((topic, i) => (
            <span
              key={topic}
              onMouseEnter={() => soundEngine.playHover()}
              className="inline-flex items-center gap-4 hover:text-[#D95D24] transition-colors"
            >
              <span>{topic}</span>
              {i < LAB_TOPICS.length - 1 && (
                <span className="text-[#D95D24]">·</span>
              )}
            </span>
          ))}
        </div>
      </div>

      {/* Bottom Interactive Shader Mode Dock */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#0D0D0C]/15 pt-5">
        <div className="flex flex-wrap gap-2">
          {LAB_EXPERIMENTS.map((exp, idx) => {
            const isAct = idx === activeIdx;
            return (
              <button
                key={exp.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  selectMode(idx);
                }}
                data-cursor="SWITCH"
                className={`px-4 py-2.5 rounded-full font-mono text-[11px] uppercase tracking-[0.16em] border transition-all duration-300 backdrop-blur-md ${
                  isAct
                    ? 'bg-[#0D0D0C] text-[#EAE8E3] border-[#0D0D0C]'
                    : 'bg-[#EAE8E3]/70 text-[#0D0D0C]/80 border-[#0D0D0C]/20 hover:border-[#D95D24] hover:text-[#D95D24]'
                }`}
              >
                0{idx + 1} // {exp.title}
              </button>
            );
          })}
        </div>

        <span className="pointer-events-none font-mono text-[10px] tracking-[0.22em] uppercase text-[#0D0D0C]/55">
          GLSL FRAGMENT PLAYGROUND
        </span>
      </div>
    </section>
  );
}
