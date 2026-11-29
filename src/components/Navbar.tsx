import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { scrollToTarget, subscribeScroll } from '../hooks/useLenisScroll';
import { trackConversion } from '../utils/analytics';
import { MagneticButton } from './MagneticButton';

const NAV_LINKS = [
  { label: 'About', href: '#identity' },
  { label: 'Craft', href: '#services' },
  { label: 'Work', href: '#work' },
  { label: 'Stack', href: '#stack' },
  { label: 'Lab', href: '#lab' },
  { label: 'Social', href: '#social' },
];

export type AppRoute = '/' | '/privacy' | '/terms' | '/404';

interface NavbarProps {
  route: AppRoute;
  onNavigate: (path: '/' | '/privacy' | '/terms', hash?: string) => void;
}

export function Navbar({ route, onNavigate }: NavbarProps) {
  const [tone, setTone] = useState<'light' | 'dark'>('light');
  const [audioActive, setAudioActive] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    return soundEngine.subscribe(setAudioActive);
  }, []);

  useEffect(() => {
    if (route !== '/') {
      setTone('dark');
      return;
    }

    let currentTone: 'light' | 'dark' = 'light';

    const updateTone = (scrollY: number) => {
      const servicesEl = document.getElementById('services');
      const workEl = document.getElementById('work');
      const labEl = document.getElementById('lab');
      const beyondEl = document.getElementById('beyond');
      const contactEl = document.getElementById('contact');
      const socialEl = document.getElementById('social');
      const heroEnd = window.innerHeight * 4.55;

      let nextTone: 'light' | 'dark' = 'dark';
      if (scrollY < heroEnd) {
        nextTone = 'light';
      } else if (servicesEl && workEl && scrollY >= servicesEl.offsetTop - 80 && scrollY < workEl.offsetTop - 80) {
        nextTone = 'light';
      } else if (labEl && beyondEl && scrollY >= labEl.offsetTop - 80 && scrollY < beyondEl.offsetTop - 80) {
        nextTone = 'light';
      } else if (contactEl && socialEl && scrollY >= contactEl.offsetTop - 80 && scrollY < socialEl.offsetTop - 80) {
        nextTone = 'light';
      }

      if (nextTone !== currentTone) {
        currentTone = nextTone;
        setTone(nextTone);
      }
    };

    return subscribeScroll(({ scrollY, progress }) => {
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress})`;
      }
      if (pctRef.current) {
        pctRef.current.textContent = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;
      }
      updateTone(scrollY);
    });
  }, [route]);

  const handleNavClick = (hash: string) => {
    setMobileMenuOpen(false);
    if (route !== '/') {
      onNavigate('/', hash);
    } else {
      scrollToTarget(hash);
    }
  };

  const handleLogoClick = () => {
    setMobileMenuOpen(false);
    if (route !== '/') {
      onNavigate('/');
    } else {
      scrollToTarget(0);
    }
  };

  const isLight = tone === 'light' && route === '/';

  return (
    <header className="fixed top-4 left-0 right-0 z-50 px-4 md:px-10 pointer-events-none">
      <nav
        aria-label="Primary Navigation"
        className={`mx-auto max-w-6xl rounded-full px-4 md:px-6 py-2.5 flex items-center justify-between pointer-events-auto transition-all duration-500 backdrop-blur-xl border ${
          isLight
            ? 'bg-[#EAE8E3]/82 border-[#0D0D0C]/15 text-[#0D0D0C] shadow-[0_8px_32px_rgba(13,13,12,0.06)]'
            : 'bg-[#0D0D0C]/82 border-[#EAE8E3]/15 text-[#EAE8E3] shadow-[0_8px_32px_rgba(0,0,0,0.45)]'
        }`}
      >
        <MagneticButton
          onClick={handleLogoClick}
          strength={0.2}
          cursorLabel="HOME"
          ariaLabel="Nayan Narke — Return to top"
          className="flex items-center gap-3 text-left group"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#D95D24] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#D95D24]" />
          </span>
          <span className="font-display font-semibold tracking-tight text-sm md:text-base">
            NAYAN<span className="font-normal opacity-65">.NARKE</span>
          </span>
        </MagneticButton>

        <ul className="hidden lg:flex items-center gap-0.5">
          {NAV_LINKS.map((item) => (
            <li key={item.href}>
              <button
                type="button"
                onClick={() => handleNavClick(item.href)}
                className={`group px-3 py-1.5 rounded-full font-mono text-[11px] uppercase tracking-[0.18em] transition-colors ${
                  isLight
                    ? 'text-[#0D0D0C]/85 hover:text-[#0D0D0C]'
                    : 'text-[#EAE8E3]/85 hover:text-[#EAE8E3]'
                }`}
              >
                <span className="text-roll h-4 leading-4">
                  <span className="text-roll-inner">
                    <span className="block">{item.label}</span>
                    <span className="block text-[#D95D24]">{item.label}</span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2 md:gap-2.5">
          <button
            type="button"
            onClick={() => soundEngine.toggle()}
            data-cursor={audioActive ? 'MUTE' : 'AUDIO'}
            aria-label={audioActive ? 'Mute portfolio soundscape' : 'Enable portfolio soundscape'}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border font-mono text-[10px] uppercase tracking-[0.16em] transition-colors ${
              isLight
                ? 'border-[#0D0D0C]/20 text-[#0D0D0C]/85 hover:border-[#D95D24]'
                : 'border-[#EAE8E3]/20 text-[#EAE8E3]/85 hover:border-[#D95D24]'
            }`}
          >
            <span className="flex items-end gap-[2px] h-3" aria-hidden="true">
              <span
                className={`w-[2px] h-full origin-bottom bg-[#D95D24] ${
                  audioActive ? 'animate-eq-1' : 'scale-y-30 opacity-60'
                }`}
              />
              <span
                className={`w-[2px] h-full origin-bottom bg-[#D95D24] ${
                  audioActive ? 'animate-eq-2' : 'scale-y-50 opacity-60'
                }`}
              />
              <span
                className={`w-[2px] h-full origin-bottom bg-[#D95D24] ${
                  audioActive ? 'animate-eq-3' : 'scale-y-25 opacity-60'
                }`}
              />
              <span
                className={`w-[2px] h-full origin-bottom bg-[#D95D24] ${
                  audioActive ? 'animate-eq-4' : 'scale-y-40 opacity-60'
                }`}
              />
            </span>
            <span className="hidden sm:inline">{audioActive ? 'Sound' : 'Audio'}</span>
          </button>

          {route === '/' && (
            <span
              ref={pctRef}
              className="hidden md:inline font-mono text-[10px] tracking-[0.2em] opacity-75 tabular-nums"
            >
              00%
            </span>
          )}

          <MagneticButton
            onClick={() => {
              trackConversion('cta_start_project');
              handleNavClick('#contact');
            }}
            cursorLabel="TALK"
            className={`group gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-medium tracking-wide transition-colors duration-300 ${
              isLight
                ? 'bg-[#0D0D0C] text-[#EAE8E3] hover:bg-[#D95D24]'
                : 'bg-[#EAE8E3] text-[#0D0D0C] hover:bg-[#D95D24] hover:text-[#EAE8E3]'
            }`}
          >
            <span className="hidden sm:inline">Start Project</span>
            <span className="sm:hidden">Contact</span>
            <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </MagneticButton>

          {/* Responsive Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setMobileMenuOpen((prev) => !prev);
            }}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className={`lg:hidden p-2 rounded-full border transition-colors ${
              isLight
                ? 'border-[#0D0D0C]/20 text-[#0D0D0C] hover:border-[#D95D24]'
                : 'border-[#EAE8E3]/20 text-[#EAE8E3] hover:border-[#D95D24]'
            }`}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          className={`lg:hidden mx-auto max-w-6xl mt-2 rounded-2xl border p-5 pointer-events-auto backdrop-blur-2xl shadow-2xl ${
            isLight
              ? 'bg-[#EAE8E3]/95 border-[#0D0D0C]/15 text-[#0D0D0C]'
              : 'bg-[#0D0D0C]/95 border-[#EAE8E3]/15 text-[#EAE8E3]'
          }`}
        >
          <div className="grid grid-cols-2 gap-2 pb-4 border-b border-current/15">
            {NAV_LINKS.map((item) => (
              <button
                key={item.href}
                type="button"
                onClick={() => handleNavClick(item.href)}
                className="text-left px-3 py-2.5 rounded-lg font-mono text-xs uppercase tracking-[0.18em] hover:bg-[#D95D24] hover:text-[#EAE8E3] transition-colors"
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 font-mono text-[11px] uppercase tracking-[0.16em]">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                soundEngine.playClick();
                onNavigate('/privacy');
              }}
              className="opacity-80 hover:text-[#D95D24] transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                soundEngine.playClick();
                onNavigate('/terms');
              }}
              className="opacity-80 hover:text-[#D95D24] transition-colors"
            >
              Terms &amp; Conditions
            </button>
          </div>
        </div>
      )}

      {/* Hairline progress track */}
      {route === '/' && (
        <div className="mx-auto max-w-5xl mt-1.5 h-[1px] overflow-hidden opacity-75">
          <div
            ref={progressBarRef}
            className="h-full w-full origin-left bg-[#D95D24]"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
      )}
    </header>
  );
}
