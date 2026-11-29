export type ConsentChoice = 'accepted' | 'essential' | null;

const CONSENT_STORAGE_KEY = 'nayan_cookie_consent';
const GA_ID = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim() || '';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let initialized = false;

export function getStoredConsent(): ConsentChoice {
  try {
    const val = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (val === 'accepted' || val === 'essential') return val;
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function setStoredConsent(choice: Exclude<ConsentChoice, null>) {
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {
    // Ignore storage errors
  }
  if (choice === 'accepted') {
    initAnalytics();
  }
}

export function hasAnalyticsConfigured(): boolean {
  return /^G-[A-Z0-9]+$/i.test(GA_ID);
}

export function initAnalytics() {
  if (initialized || !hasAnalyticsConfigured()) return;
  if (getStoredConsent() !== 'accepted') return;

  initialized = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, {
    anonymize_ip: true,
    send_page_view: true,
  });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(script);
}

export function trackPageView(path: string, title: string) {
  if (!initialized || typeof window.gtag !== 'function') return;
  window.gtag('event', 'page_view', {
    page_path: path,
    page_title: title,
  });
}

export function trackConversion(
  eventName:
    | 'contact_form_submit'
    | 'contact_mailto_fallback'
    | 'email_copy'
    | 'project_case_open'
    | 'project_live_click'
    | 'social_click'
    | 'cta_start_project',
  params: Record<string, string | number> = {}
) {
  if (!initialized || typeof window.gtag !== 'function') return;
  window.gtag('event', eventName, params);
}
