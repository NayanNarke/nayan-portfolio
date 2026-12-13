import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { CustomCursor } from './components/CustomCursor';
import { LiveHud } from './components/LiveHud';
import { Footer } from './components/Footer';
import { Navbar, type AppRoute } from './components/Navbar';
import { ScrollSequenceHero } from './components/ScrollSequenceHero';
import { useDocumentMeta } from './hooks/useDocumentMeta';
import { scrollToTarget, useLenisScroll } from './hooks/useLenisScroll';
import { useRevealOnScroll } from './hooks/useRevealOnScroll';
import { useKineticMotion } from './motion/useKineticMotion';

// Lazy-load below-the-fold WebGL & interactive sections so Three.js (~535 KB) does not block initial Hero paint
const IdentityHorizontal = lazy(() =>
  import('./components/IdentityHorizontal').then((m) => ({ default: m.IdentityHorizontal }))
);
const ServicesShowcase = lazy(() =>
  import('./components/ServicesShowcase').then((m) => ({ default: m.ServicesShowcase }))
);
const ProjectsShowcase = lazy(() =>
  import('./components/ProjectsShowcase').then((m) => ({ default: m.ProjectsShowcase }))
);
const SkillsMarquee = lazy(() =>
  import('./components/SkillsMarquee').then((m) => ({ default: m.SkillsMarquee }))
);
const CreativeLabSection = lazy(() =>
  import('./components/CreativeLabSection').then((m) => ({ default: m.CreativeLabSection }))
);
const BeyondTechSection = lazy(() =>
  import('./components/BeyondTechSection').then((m) => ({ default: m.BeyondTechSection }))
);
const ContactSection = lazy(() =>
  import('./components/ContactSection').then((m) => ({ default: m.ContactSection }))
);
const SocialSection = lazy(() =>
  import('./components/SocialSection').then((m) => ({ default: m.SocialSection }))
);
const CookieBanner = lazy(() =>
  import('./components/CookieBanner').then((m) => ({ default: m.CookieBanner }))
);
const PrivacyPolicyPage = lazy(() =>
  import('./components/LegalAndStatusPages').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsConditionsPage = lazy(() =>
  import('./components/LegalAndStatusPages').then((m) => ({ default: m.TermsConditionsPage }))
);
const NotFoundPage = lazy(() =>
  import('./components/LegalAndStatusPages').then((m) => ({ default: m.NotFoundPage }))
);

function resolveRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/' || clean === '/index.html') return '/';
  if (clean === '/privacy') return '/privacy';
  if (clean === '/terms') return '/terms';
  return '/404';
}

function HomeMeta() {
  useDocumentMeta({
    title: 'Nayan Narke — Creative Technologist, Designer & Director',
    description:
      'Digital portfolio of Nayan Narke — Full-stack systems, 3D WebGL interfaces, UI/UX design, AI workflows, and brand storytelling.',
    path: '/',
  });
  return null;
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() => resolveRoute(window.location.pathname));
  const [cookieSettingsOpen, setCookieSettingsOpen] = useState(false);

  useLenisScroll();
  useRevealOnScroll();
  useKineticMotion();

  // Enforce HTTPS in production environments
  useEffect(() => {
    const isLocal =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.endsWith('.local');
    if (window.location.protocol === 'http:' && !isLocal) {
      window.location.replace(
        `https://${window.location.host}${window.location.pathname}${window.location.search}${window.location.hash}`
      );
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: '/' | '/privacy' | '/terms', hash?: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', `${path}${hash || ''}`);
      setRoute(path);
    }

    if (hash) {
      window.setTimeout(() => scrollToTarget(hash), 80);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  return (
    <main className="relative min-h-screen bg-[#0D0D0C] text-[#EAE8E3] overflow-x-clip">
      <CustomCursor />
      <div className="pointer-events-none fixed inset-0 z-[80] film-grain" />
      <Navbar route={route} onNavigate={navigate} />
      {route === '/' && <LiveHud />}

      {route === '/' && (
        <>
          <HomeMeta />
          <ScrollSequenceHero />
          <Suspense fallback={<div className="min-h-screen bg-[#0D0D0C]" />}>
            <IdentityHorizontal />
            <ServicesShowcase />
            <ProjectsShowcase />
            <SkillsMarquee />
            <CreativeLabSection />
            <BeyondTechSection />
            <ContactSection />
            <SocialSection />
          </Suspense>
        </>
      )}

      <Suspense fallback={<div className="min-h-[60vh] bg-[#0D0D0C]" />}>
        {route === '/privacy' && <PrivacyPolicyPage onNavigate={navigate} />}
        {route === '/terms' && <TermsConditionsPage onNavigate={navigate} />}
        {route === '/404' && <NotFoundPage onNavigate={navigate} />}
      </Suspense>

      <Footer
        route={route}
        onNavigate={navigate}
        onOpenCookieSettings={() => setCookieSettingsOpen(true)}
      />

      <Suspense fallback={null}>
        <CookieBanner
          onNavigateLegal={(path) => navigate(path)}
          forceOpen={cookieSettingsOpen}
          onCloseForceOpen={() => setCookieSettingsOpen(false)}
        />
      </Suspense>
    </main>
  );
}

export default App;
