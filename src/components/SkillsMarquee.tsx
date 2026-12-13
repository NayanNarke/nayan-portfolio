import { useCallback, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { TECH_DOMAINS } from '../data/portfolio';
import { TechConstellation3D } from './TechConstellation3D';

const DOMAIN_STORIES: Record<string, { headline: string; summary: string }> = {
  all: {
    headline: 'Every layer connected.',
    summary:
      'Drag to orbit the 3D constellation, pull any node physically in space, or select a layer below to isolate how the stack interlocks.',
  },
  frontend: {
    headline: '60/120fps visual surface.',
    summary:
      'React, GSAP, Three.js, and modern CSS turning static layouts into responsive, living spatial interfaces.',
  },
  backend: {
    headline: 'Resilient core logic.',
    summary:
      'PHP, Node.js, REST APIs, authentication, CRUD pipelines, and role-based access control built for real-world scale.',
  },
  database: {
    headline: 'Structured relational memory.',
    summary:
      'Designing normalized schemas, queries, and stored procedures across MySQL, Oracle, and PL/SQL.',
  },
  ai: {
    headline: 'Embedded intelligence.',
    summary:
      'Wiring OpenAI and Gemini APIs, prompt engineering, and AI-assisted content workflows directly into products.',
  },
  creative: {
    headline: 'Craft, story & cinema.',
    summary:
      'UI/UX systems, visual identity, video editing, production storytelling, and generative AI image & video.',
  },
  infra: {
    headline: 'Shipped to the real world.',
    summary:
      'Production deployment, API integration, Git workflows, Vercel, cPanel, and ongoing live maintenance.',
  },
};

export function SkillsMarquee() {
  const [activeDomain, setActiveDomain] = useState<string>('all');
  const [hoveredTool, setHoveredTool] = useState<string | null>(null);

  const handleHoverTool = useCallback((tool: string | null) => {
    setHoveredTool(tool);
  }, []);

  const handleSelectDomain = useCallback((domainId: string) => {
    setActiveDomain(domainId);
  }, []);

  const story = DOMAIN_STORIES[activeDomain] ?? DOMAIN_STORIES.all;
  const activeDomainObj = TECH_DOMAINS.find((d) => d.id === activeDomain);
  const displayTools = activeDomainObj
    ? activeDomainObj.items
    : TECH_DOMAINS.flatMap((d) => d.items);

  return (
    <section
      id="stack"
      className="relative bg-[#0D0D0C] text-[#EAE8E3] py-24 md:py-36 px-6 md:px-14 border-t border-white/10 overflow-hidden"
    >
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="reveal-clip flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10 border-b border-white/10">
          <div>
            <p className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#D95D24] mb-4">
              04 // TECHNOLOGIES &amp; TOOLS — 3D CONSTELLATION
            </p>
            <h2 data-split data-velocity className="font-display text-4xl sm:text-6xl lg:text-7xl font-semibold tracking-[-0.03em] leading-[0.92]">
              Connected{' '}
              <span className="font-serif italic font-normal text-[#D95D24]">
                ecosystem.
              </span>
            </h2>
          </div>

          <div className="max-w-md space-y-2">
            <p className="text-sm sm:text-base text-[#EAE8E3]/75 leading-relaxed">
              {story.summary}
            </p>
            <p className="font-mono text-[10px] tracking-[0.22em] uppercase text-[#D95D24]">
              DRAG TO SPIN · GRAB NODES IN 3D · HOVER TO TRACE LINKS
            </p>
          </div>
        </div>

        {/* Full-Width Interactive 3D Force Constellation (No Cards!) */}
        <div className="relative my-4">
          <TechConstellation3D
            activeDomain={activeDomain}
            hoveredTool={hoveredTool}
            onHoverTool={handleHoverTool}
            onSelectDomain={handleSelectDomain}
          />

          {/* Subtle Live Telemetry Readout Floating Bottom-Right */}
          <div className="pointer-events-none flex items-center justify-between border-t border-white/10 pt-4 font-mono text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-[#EAE8E3]/55">
            <span>
              FOCUS // {hoveredTool ? hoveredTool.toUpperCase() : story.headline.toUpperCase()}
            </span>
            <span>{displayTools.length} ACTIVE NODES</span>
          </div>
        </div>

        {/* Editorial 6-Layer Switcher (Zero Cards) */}
        <div className="pt-8 space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playMorph(0);
                setActiveDomain('all');
              }}
              data-cursor="ALL"
              className={`px-4 py-2 rounded-full font-mono text-[11px] uppercase tracking-[0.16em] border transition-colors ${
                activeDomain === 'all'
                  ? 'bg-[#EAE8E3] text-[#0D0D0C] border-[#EAE8E3] font-semibold'
                  : 'border-white/15 text-[#EAE8E3]/65 hover:border-[#D95D24] hover:text-[#EAE8E3]'
              }`}
            >
              00 // Full Ecosystem
            </button>
            {TECH_DOMAINS.map((dom, idx) => (
              <button
                key={dom.id}
                type="button"
                onClick={() => {
                  soundEngine.playMorph(idx + 1);
                  setActiveDomain(dom.id);
                }}
                data-cursor="ISOLATE"
                className={`px-4 py-2 rounded-full font-mono text-[11px] uppercase tracking-[0.16em] border transition-colors ${
                  activeDomain === dom.id
                    ? 'bg-[#D95D24] text-[#0D0D0C] border-[#D95D24] font-semibold'
                    : 'border-white/15 text-[#EAE8E3]/65 hover:border-[#D95D24] hover:text-[#EAE8E3]'
                }`}
              >
                0{idx + 1} // {dom.label}
              </button>
            ))}
          </div>

          {/* Interactive Tool Index Strip synced bi-directionally with 3D Constellation */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 pt-2">
            {displayTools.map((tool, i) => {
              const isHot = hoveredTool === tool;
              return (
                <span key={tool} className="inline-flex items-center gap-5">
                  <button
                    type="button"
                    onMouseEnter={() => {
                      soundEngine.playHover();
                      setHoveredTool(tool);
                    }}
                    onMouseLeave={() => setHoveredTool(null)}
                    data-cursor="PING"
                    className={`font-display text-lg sm:text-xl transition-all duration-200 ${
                      isHot
                        ? 'text-[#D95D24] scale-105'
                        : 'text-[#EAE8E3]/70 hover:text-[#EAE8E3]'
                    }`}
                  >
                    {tool}
                  </button>
                  {i < displayTools.length - 1 && (
                    <span className="text-white/15 font-mono text-xs">/</span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
