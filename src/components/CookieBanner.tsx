import { useEffect, useState } from 'react';
import { Cookie, ShieldCheck, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { getStoredConsent, initAnalytics, setStoredConsent } from '../utils/analytics';

interface CookieBannerProps {
  onNavigateLegal: (path: '/privacy' | '/terms') => void;
  forceOpen?: boolean;
  onCloseForceOpen?: () => void;
}

export function CookieBanner({
  onNavigateLegal,
  forceOpen = false,
  onCloseForceOpen,
}: CookieBannerProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const stored = getStoredConsent();
    if (stored === 'accepted') {
      initAnalytics();
    } else if (stored === null) {
      const timer = window.setTimeout(() => setVisible(true), 1200);
      return () => window.clearTimeout(timer);
    }
  }, []);

  const isShown = visible || forceOpen;
  if (!isShown) return null;

  const choose = (choice: 'accepted' | 'essential') => {
    soundEngine.playClick();
    setStoredConsent(choice);
    setVisible(false);
    onCloseForceOpen?.();
  };

  return (
    <aside
      role="dialog"
      aria-label="Cookie and analytics preferences"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-[95] sm:max-w-md border border-white/20 bg-[#121210]/95 backdrop-blur-xl text-[#EAE8E3] p-5 shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#D95D24]">
          <Cookie className="w-3.5 h-3.5" />
          <span>PRIVACY &amp; TELEMETRY</span>
        </div>
        <button
          type="button"
          onClick={() => choose('essential')}
          aria-label="Use essential storage only and close banner"
          className="text-[#EAE8E3]/70 hover:text-[#EAE8E3] transition-colors p-0.5"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs sm:text-sm text-[#EAE8E3]/85 leading-relaxed mb-4">
        This portfolio uses essential session storage for the live visitor counter and
        optional anonymized analytics to understand engagement. Read the{' '}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onNavigateLegal('/privacy');
          }}
          className="underline decoration-[#D95D24] underline-offset-4 text-[#EAE8E3] hover:text-[#D95D24] transition-colors"
        >
          Privacy Policy
        </button>
        .
      </p>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => choose('accepted')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D95D24] hover:bg-[#EAE8E3] hover:text-[#0D0D0C] text-[#EAE8E3] font-mono text-[10px] font-semibold uppercase tracking-[0.18em] transition-colors"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Accept All</span>
        </button>
        <button
          type="button"
          onClick={() => choose('essential')}
          className="px-4 py-2 rounded-full border border-white/25 hover:border-[#EAE8E3] text-[#EAE8E3]/90 font-mono text-[10px] uppercase tracking-[0.18em] transition-colors"
        >
          Essential Only
        </button>
      </div>
    </aside>
  );
}
