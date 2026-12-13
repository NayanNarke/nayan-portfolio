import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Eye, Mail } from 'lucide-react';
import { ShatterWordmark } from './ShatterWordmark';
import { soundEngine } from '../audio/soundEngine';
import { scrollToTarget } from '../hooks/useLenisScroll';
import type { AppRoute } from './Navbar';

const COUNTER_HIT_URL = 'https://abacus.jasoncameron.dev/hit/nayannarke-in/visits';
const COUNTER_GET_URL = 'https://abacus.jasoncameron.dev/get/nayannarke-in/visits';
const LOCAL_STORAGE_KEY = 'nayan_portfolio_visits';
const SESSION_FLAG_KEY = 'nayan_portfolio_counted';

interface FooterProps {
  route: AppRoute;
  onNavigate: (path: '/' | '/privacy' | '/terms', hash?: string) => void;
  onOpenCookieSettings: () => void;
}

export function Footer({ route, onNavigate, onOpenCookieSettings }: FooterProps) {
  const [timeStr, setTimeStr] = useState('');
  const [visitorCount, setVisitorCount] = useState<number | null>(null);
  const [displayCount, setDisplayCount] = useState(0);
  const footerRef = useRef<HTMLElement>(null);

  // Live IST clock
  useEffect(() => {
    const updateClock = () => {
      try {
        setTimeStr(
          new Intl.DateTimeFormat('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
          }).format(new Date())
        );
      } catch {
        setTimeStr('IST');
      }
    };
    updateClock();
    const id = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Persistent Visitor Counter (global Abacus hit API + offline localStorage fallback)
  useEffect(() => {
    let cancelled = false;

    const resolveVisits = async () => {
      const alreadyCounted = sessionStorage.getItem(SESSION_FLAG_KEY) === '1';
      try {
        const endpoint = alreadyCounted ? COUNTER_GET_URL : COUNTER_HIT_URL;
        const res = await fetch(endpoint, { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as { value?: number };
          if (typeof data.value === 'number' && !cancelled) {
            sessionStorage.setItem(SESSION_FLAG_KEY, '1');
            localStorage.setItem(LOCAL_STORAGE_KEY, String(data.value));
            setVisitorCount(data.value);
            return;
          }
        }
      } catch {
        // Offline fallback below
      }

      const prevLocal = Number(localStorage.getItem(LOCAL_STORAGE_KEY) || '0');
      const nextLocal = alreadyCounted ? Math.max(1, prevLocal) : prevLocal + 1;
      sessionStorage.setItem(SESSION_FLAG_KEY, '1');
      localStorage.setItem(LOCAL_STORAGE_KEY, String(nextLocal));
      if (!cancelled) setVisitorCount(nextLocal);
    };

    resolveVisits();
    return () => {
      cancelled = true;
    };
  }, []);

  // Smooth odometer count-up when footer enters view
  useEffect(() => {
    if (visitorCount === null) return;
    const el = footerRef.current;
    if (!el) return;

    let started = false;
    let rafId = 0;

    const runRoll = () => {
      if (started) return;
      started = true;
      const startTime = performance.now();
      const duration = 900;
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setDisplayCount(Math.round(eased * visitorCount));
        if (t < 1) rafId = requestAnimationFrame(step);
      };
      rafId = requestAnimationFrame(step);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          runRoll();
          io.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    io.observe(el);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
    };
  }, [visitorCount]);

  return (
    <footer
      ref={footerRef}
      className="relative bg-[#090908] text-[#EAE8E3] border-t border-white/15 pt-16 pb-10 px-6 md:px-14 overflow-hidden"
    >
      <div className="mx-auto max-w-7xl space-y-10">
        {/* Top Row: Signature + Direct Links + Live Visitor Telemetry */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-end pb-10 border-b border-white/15">
          <div className="md:col-span-6 space-y-3">
            <p className="font-mono text-[10px] tracking-[0.26em] uppercase text-[#D95D24]">
              CREATIVE TECHNOLOGIST // EDITION {new Date().getFullYear()}
            </p>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                if (route !== '/') onNavigate('/');
                else scrollToTarget(0);
              }}
              data-cursor="TOP"
              className="text-left group"
            >
              <h2 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.03em] text-[#EAE8E3] group-hover:text-[#D95D24] transition-colors">
                NAYAN{' '}
                <span className="font-serif italic font-normal text-[#D95D24]">
                  Narke
                </span>
              </h2>
            </button>
            <p className="font-mono text-[11px] tracking-[0.16em] uppercase text-[#EAE8E3]/75">
              Design × Development × AI × Video × Marketing × Business
            </p>
          </div>

          <div className="md:col-span-6 flex flex-wrap md:justify-end items-center gap-3">
            {/* Live Visitor Counter Pill */}
            <div className="inline-flex items-center gap-3 px-4 py-2.5 border border-white/20 bg-white/[0.04] font-mono text-xs tracking-[0.18em] uppercase">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              <Eye className="w-3.5 h-3.5 text-[#D95D24]" aria-hidden="true" />
              <span className="text-[#EAE8E3]/80">VISITORS</span>
              <span className="text-[#EAE8E3] font-semibold tabular-nums">
                {visitorCount === null ? '—' : displayCount.toLocaleString()}
              </span>
            </div>

            <a
              href="mailto:narke.nayan027@gmail.com"
              data-cursor="MAIL"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-white/20 hover:border-[#D95D24] hover:text-[#D95D24] font-mono text-xs tracking-[0.16em] uppercase transition-colors"
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Email</span>
            </a>

            <a
              href="https://www.instagram.com/nayan__027_"
              target="_blank"
              rel="noopener noreferrer"
              data-cursor="OPEN"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-white/20 hover:border-[#D95D24] hover:text-[#D95D24] font-mono text-xs tracking-[0.16em] uppercase transition-colors"
            >
              <span>Instagram</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>

            <a
              href="https://x.com/nayan_narke"
              target="_blank"
              rel="noopener noreferrer"
              data-cursor="OPEN"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-white/20 hover:border-[#D95D24] hover:text-[#D95D24] font-mono text-xs tracking-[0.16em] uppercase transition-colors"
            >
              <span>X</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Legal & Bottom Metadata Row */}
        <div className="flex flex-col lg:flex-row items-center justify-between gap-4 font-mono text-[11px] tracking-[0.16em] uppercase text-[#EAE8E3]/75">
          <p>© {new Date().getFullYear()} NAYAN NARKE — ALL RIGHTS RESERVED</p>

          <nav aria-label="Footer Legal Navigation" className="flex flex-wrap items-center justify-center gap-5">
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                soundEngine.playClick();
                onNavigate('/privacy');
              }}
              className="hover:text-[#D95D24] transition-colors"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                soundEngine.playClick();
                onNavigate('/terms');
              }}
              className="hover:text-[#D95D24] transition-colors"
            >
              Terms &amp; Conditions
            </a>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenCookieSettings();
              }}
              className="hover:text-[#D95D24] transition-colors uppercase"
            >
              Cookie Settings
            </button>
          </nav>

          <div className="flex items-center gap-6">
            <span className="text-[#EAE8E3]/90 tabular-nums">INDIA // {timeStr} IST</span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                if (route !== '/') onNavigate('/');
                else scrollToTarget('#story');
              }}
              data-cursor="TOP"
              className="hover:text-[#D95D24] transition-colors"
            >
              TOP ↑
            </button>
          </div>
        </div>
      </div>

      {/* Signature: destructible particle wordmark */}
      <div className="mt-16 md:mt-20 -mx-6 md:-mx-14 px-2 md:px-6 lg:px-12">
        <ShatterWordmark />
      </div>
    </footer>
  );
}
