import { useCallback, useEffect, useState } from 'react';
import { BeyondTechSection } from './components/BeyondTechSection';
import { ContactSection } from './components/ContactSection';
import { CookieBanner } from './components/CookieBanner';
import { CreativeLabSection } from './components/CreativeLabSection';
import { CustomCursor } from './components/CustomCursor';
import { Footer } from './components/Footer';
import { IdentityHorizontal } from './components/IdentityHorizontal';
import {
  NotFoundPage,
  PrivacyPolicyPage,
  TermsConditionsPage,
} from './components/LegalAndStatusPages';
import { Navbar, type AppRoute } from './components/Navbar';
import { ProjectsShowcase } from './components/ProjectsShowcase';
import { ScrollSequenceHero } from './components/ScrollSequenceHero';
import { ServicesShowcase } from './components/ServicesShowcase';
import { SkillsMarquee } from './components/SkillsMarquee';
import { SocialSection } from './components/SocialSection';
import { useDocumentMeta } from './hooks/useDocumentMeta';
import { scrollToTarget, useLenisScroll } from './hooks/useLenisScroll';

import { useRevealOnScroll } from './hooks/useRevealOnScroll';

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

      {route === '/' && (
        <>
          <HomeMeta />
          <ScrollSequenceHero />
          <IdentityHorizontal />
          <ServicesShowcase />
          <ProjectsShowcase />
          <SkillsMarquee />
          <CreativeLabSection />
          <BeyondTechSection />
          <ContactSection />
          <SocialSection />
        </>
      )}

      {route === '/privacy' && <PrivacyPolicyPage onNavigate={navigate} />}
      {route === '/terms' && <TermsConditionsPage onNavigate={navigate} />}
      {route === '/404' && <NotFoundPage onNavigate={navigate} />}

      <Footer
        route={route}
        onNavigate={navigate}
        onOpenCookieSettings={() => setCookieSettingsOpen(true)}
      />

      <CookieBanner
        onNavigateLegal={(path) => navigate(path)}
        forceOpen={cookieSettingsOpen}
        onCloseForceOpen={() => setCookieSettingsOpen(false)}
      />
    </main>
  );
}

export default App;
