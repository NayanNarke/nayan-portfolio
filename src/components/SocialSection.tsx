import { useState } from 'react';
import { ArrowUpRight, Instagram, Linkedin, Mail, Twitter } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { SOCIAL_LINKS } from '../data/portfolio';
import { trackConversion } from '../utils/analytics';

const CHANNEL_ICONS = {
  instagram: Instagram,
  twitter: Twitter,
  linkedin: Linkedin,
  email: Mail,
} as const;

export function SocialSection() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  return (
    <section
      id="social"
      className="relative bg-[#0D0D0C] text-[#EAE8E3] py-24 md:py-32 px-6 md:px-14 border-t border-white/10 overflow-hidden"
    >
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="reveal-clip flex flex-col md:flex-row md:items-end justify-between gap-6 pb-12 border-b border-white/12 mb-2">
          <div>
            <p className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#D95D24] mb-4">
              08 // SOCIAL CHANNELS — STAY CONNECTED
            </p>
            <h2 className="font-display text-4xl sm:text-6xl lg:text-7xl font-semibold tracking-[-0.03em] leading-[0.92]">
              Follow the{' '}
              <span className="font-serif italic font-normal text-[#D95D24]">
                journey.
              </span>
            </h2>
          </div>

          <p className="text-sm sm:text-base text-[#EAE8E3]/65 max-w-md leading-relaxed">
            Daily builds, visual reels, AI experiments, and direct conversations across
            Instagram, X, LinkedIn, and Email.
          </p>
        </div>

        {/* Full-Width Interactive Curtain-Wipe Social Bands */}
        <div className="divide-y divide-white/12 border-b border-white/12">
          {SOCIAL_LINKS.map((item, idx) => {
            const Icon = CHANNEL_ICONS[item.type];
            const isHovered = hoveredIdx === idx;

            return (
              <a
                key={item.label}
                href={item.href}
                target={item.type === 'email' ? undefined : '_blank'}
                rel={item.type === 'email' ? undefined : 'noopener noreferrer'}
                onMouseEnter={() => {
                  soundEngine.playMorph(idx + 1);
                  setHoveredIdx(idx);
                }}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => {
                  soundEngine.playClick();
                  trackConversion('social_click', { platform: item.label });
                }}
                data-cursor="FOLLOW"
                className="group relative block overflow-hidden py-8 sm:py-11 px-3 sm:px-6 transition-colors duration-300"
              >
                {/* Rising Full-Bleed Accent Curtain on Hover */}
                <div
                  className="pointer-events-none absolute inset-0 origin-bottom transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                  style={{
                    backgroundColor: item.accent,
                    transform: isHovered ? 'scaleY(1)' : 'scaleY(0)',
                  }}
                />

                {/* Foreground Content */}
                <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  {/* Index + Icon + Platform */}
                  <div className="md:col-span-5 flex items-center gap-5">
                    <span
                      className={`font-mono text-xs tracking-[0.2em] transition-colors duration-300 ${
                        isHovered ? 'text-[#0D0D0C]/80' : 'text-[#7A756D]'
                      }`}
                    >
                      {item.index}
                    </span>

                    <div
                      className={`w-11 h-11 rounded-full border flex items-center justify-center transition-all duration-300 ${
                        isHovered
                          ? 'border-[#0D0D0C] bg-[#0D0D0C] text-[#EAE8E3] scale-110'
                          : 'border-white/20 text-[#EAE8E3]/85'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    <h3
                      className={`font-display text-3xl sm:text-5xl font-semibold tracking-tight transition-all duration-300 ${
                        isHovered
                          ? 'text-[#0D0D0C] translate-x-2'
                          : 'text-[#EAE8E3]'
                      }`}
                    >
                      {item.label}
                    </h3>
                  </div>

                  {/* Center Tagline (replaced smoothly on hover by kinetic marquee) */}
                  <div className="md:col-span-4 overflow-hidden">
                    {isHovered ? (
                      <div className="flex w-max animate-[marqueeLeft_10s_linear_infinite] font-mono text-xs font-semibold tracking-[0.2em] uppercase text-[#0D0D0C]">
                        <span className="mr-8">{item.marqueeText}</span>
                        <span className="mr-8">{item.marqueeText}</span>
                      </div>
                    ) : (
                      <p className="text-xs sm:text-sm text-[#EAE8E3]/75 truncate">
                        {item.tagline}
                      </p>
                    )}
                  </div>

                  {/* Right Handle + Magnetic Launch Circle */}
                  <div className="md:col-span-3 flex items-center md:justify-end gap-4">
                    <span
                      className={`font-mono text-xs sm:text-sm tracking-wide transition-colors duration-300 ${
                        isHovered ? 'text-[#0D0D0C] font-semibold' : 'text-[#EAE8E3]/80'
                      }`}
                    >
                      {item.handle}
                    </span>
                    <span
                      className={`w-10 h-10 rounded-full border flex items-center justify-center flex-shrink-0 transition-all duration-300 ${
                        isHovered
                          ? 'border-[#0D0D0C] bg-[#0D0D0C] text-[#EAE8E3] rotate-45'
                          : 'border-white/20 text-[#EAE8E3]/70'
                      }`}
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </span>
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
