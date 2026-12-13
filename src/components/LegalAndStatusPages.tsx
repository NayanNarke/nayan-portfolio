import { ArrowLeft, ArrowUpRight, Mail } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { MagneticButton } from './MagneticButton';

interface PageNavProps {
  onNavigate: (path: '/' | '/privacy' | '/terms') => void;
}

export function PrivacyPolicyPage({ onNavigate }: PageNavProps) {
  useDocumentMeta({
    title: 'Privacy Policy — Nayan Narke Portfolio',
    description:
      'Privacy policy detailing how contact form inquiries, essential browser storage, and optional anonymized analytics are handled on Nayan Narke’s portfolio.',
    path: '/privacy',
  });

  const year = new Date().getFullYear();

  return (
    <section className="min-h-screen bg-[#0D0D0C] text-[#EAE8E3] pt-32 pb-24 px-6 md:px-14">
      <article className="mx-auto max-w-4xl space-y-12">
        <div className="space-y-5 pb-10 border-b border-white/15">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-[#D95D24] hover:text-[#EAE8E3] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Portfolio</span>
          </button>

          <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#EAE8E3]/70">
            LEGAL DOCUMENTATION // EFFECTIVE {year}
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-semibold tracking-[-0.03em]">
            Privacy{' '}
            <span className="font-serif italic font-normal text-[#D95D24]">Policy</span>
          </h1>
          <p className="text-base text-[#EAE8E3]/80 leading-relaxed max-w-2xl">
            Transparency matters. Here is how information is collected, processed, and
            protected when you explore this portfolio or reach out for work.
          </p>
        </div>

        <div className="space-y-9 text-[#EAE8E3]/85 leading-relaxed">
          <div className="space-y-2.5">
            <h2 className="font-display text-2xl font-semibold text-[#EAE8E3]">
              1. Information You Provide Voluntarily
            </h2>
            <p className="text-sm sm:text-base">
              When you submit the project inquiry form, only your name, email address,
              selected focus disciplines, and project message are transmitted solely so I
              can respond to your request. No data is sold, rented, or shared with third-party
              advertisers.
            </p>
          </div>

          <div className="space-y-2.5">
            <h2 className="font-display text-2xl font-semibold text-[#EAE8E3]">
              2. Browser Storage &amp; Essential Telemetry
            </h2>
            <p className="text-sm sm:text-base">
              Essential browser storage (<code className="font-mono text-[#D95D24]">sessionStorage</code>{' '}
              and <code className="font-mono text-[#D95D24]">localStorage</code>) is used
              to prevent duplicate increments on the live visitor counter within the same
              browsing session and to remember your cookie preference.
            </p>
          </div>

          <div className="space-y-2.5">
            <h2 className="font-display text-2xl font-semibold text-[#EAE8E3]">
              3. Optional Analytics (Consent-Gated)
            </h2>
            <p className="text-sm sm:text-base">
              Google Analytics (when configured) is strictly disabled until you explicitly
              select &ldquo;Accept All&rdquo; in the privacy banner. You can change or revoke
              your preference at any time via the Cookie Settings link in the footer.
            </p>
          </div>

          <div className="space-y-2.5">
            <h2 className="font-display text-2xl font-semibold text-[#EAE8E3]">
              4. External Links &amp; Security
            </h2>
            <p className="text-sm sm:text-base">
              Shipped project links and social channels point to external domains with their
              own privacy policies. All connections to this portfolio enforce HTTPS transport
              encryption and standard security headers.
            </p>
          </div>

          <div className="space-y-3 pt-4 border-t border-white/15">
            <h2 className="font-display text-2xl font-semibold text-[#EAE8E3]">
              5. Data Deletion &amp; Contact
            </h2>
            <p className="text-sm sm:text-base">
              To request deletion of any inquiry or ask privacy-related questions, email{' '}
              <a
                href="mailto:narke.nayan027@gmail.com"
                className="inline-flex items-center gap-1.5 text-[#D95D24] underline underline-offset-4 hover:text-[#EAE8E3] transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>narke.nayan027@gmail.com</span>
              </a>
              .
            </p>
          </div>
        </div>
      </article>
    </section>
  );
}

export function TermsConditionsPage({ onNavigate }: PageNavProps) {
  useDocumentMeta({
    title: 'Terms & Conditions — Nayan Narke Portfolio',
    description:
      'Terms and conditions governing use of Nayan Narke’s creative technology portfolio, project case studies, and intellectual property.',
    path: '/terms',
  });

  const year = new Date().getFullYear();

  return (
    <section className="min-h-screen bg-[#0D0D0C] text-[#EAE8E3] pt-32 pb-24 px-6 md:px-14">
      <article className="mx-auto max-w-4xl space-y-12">
        <div className="space-y-5 pb-10 border-b border-white/15">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-[#D95D24] hover:text-[#EAE8E3] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Portfolio</span>
          </button>

          <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#EAE8E3]/70">
            TERMS OF USE // EDITION {year}
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-semibold tracking-[-0.03em]">
            Terms &amp;{' '}
            <span className="font-serif italic font-normal text-[#D95D24]">
              Conditions
            </span>
          </h1>
          <p className="text-base text-[#EAE8E3]/80 leading-relaxed max-w-2xl">
            By accessing and browsing this website, you agree to the guidelines below.
          </p>
        </div>

        <div className="space-y-9 text-[#EAE8E3]/85 leading-relaxed">
          <div className="space-y-2.5">
            <h2 className="font-display text-2xl font-semibold text-[#EAE8E3]">
              1. Intellectual Property
            </h2>
            <p className="text-sm sm:text-base">
              All custom WebGL shaders, interactive experiments, visual sequences, copy, and
              source code presented on this site belong to Nayan Narke unless explicitly
              credited to client organizations featured in case studies.
            </p>
          </div>

          <div className="space-y-2.5">
            <h2 className="font-display text-2xl font-semibold text-[#EAE8E3]">
              2. Client Case Studies
            </h2>
            <p className="text-sm sm:text-base">
              Brand names, logos, and platform references (such as Sansun Fitness, Apna
              Naturatecus, DV Global Management, Techspark Software, and VanLink) are
              displayed solely to document delivered engineering, creative, and marketing work.
            </p>
          </div>

          <div className="space-y-2.5">
            <h2 className="font-display text-2xl font-semibold text-[#EAE8E3]">
              3. Acceptable Use &amp; Inquiries
            </h2>
            <p className="text-sm sm:text-base">
              Submitting automated spam, scraping private contact routes, or attempting to
              disrupt site availability is prohibited. Project engagements are governed by
              separate written client agreements.
            </p>
          </div>

          <div className="space-y-2.5">
            <h2 className="font-display text-2xl font-semibold text-[#EAE8E3]">
              4. Disclaimer &amp; Contact
            </h2>
            <p className="text-sm sm:text-base">
              This site is provided &ldquo;as is&rdquo; for informational and showcase purposes.
              For licensing or collaboration questions, write to{' '}
              <a
                href="mailto:narke.nayan027@gmail.com"
                className="text-[#D95D24] underline underline-offset-4 hover:text-[#EAE8E3] transition-colors"
              >
                narke.nayan027@gmail.com
              </a>
              .
            </p>
          </div>
        </div>
      </article>
    </section>
  );
}

export function NotFoundPage({ onNavigate }: { onNavigate: (path: '/') => void }) {
  useDocumentMeta({
    title: '404 — Page Not Found | Nayan Narke',
    description: 'The requested page could not be found on Nayan Narke’s portfolio.',
    path: window.location.pathname || '/404',
    noIndex: true,
  });

  return (
    <section className="min-h-[85vh] bg-[#0D0D0C] text-[#EAE8E3] flex items-center justify-center px-6 md:px-14 pt-28 pb-20">
      <div className="mx-auto max-w-3xl text-center space-y-8">
        <p className="font-mono text-xs uppercase tracking-[0.28em] text-[#D95D24]">
          SIGNAL LOST // ERROR 404
        </p>

        <h1 className="font-display text-7xl sm:text-9xl font-semibold tracking-[-0.04em] leading-none text-[#EAE8E3]">
          404<span className="text-[#D95D24]">.</span>
        </h1>

        <p className="text-base sm:text-lg text-[#EAE8E3]/75 max-w-xl mx-auto leading-relaxed">
          That route drifted off the radar. Return to the main exhibition to explore
          interactive 3D builds, shipped flagships, and the creative lab.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <MagneticButton
            onClick={() => onNavigate('/')}
            cursorLabel="HOME"
            flair
            flairColor="#EAE8E3"
            className="px-7 py-3.5 rounded-full bg-[#D95D24] text-[#EAE8E3] hover:text-[#0D0D0C] font-mono text-xs font-semibold uppercase tracking-[0.18em] gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return Home</span>
          </MagneticButton>

          <a
            href="mailto:narke.nayan027@gmail.com"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-white/25 hover:border-[#D95D24] text-[#EAE8E3] hover:text-[#D95D24] font-mono text-xs uppercase tracking-[0.18em] transition-colors"
          >
            <span>Report Broken Link</span>
            <ArrowUpRight className="w-4 h-4" />
          </a>
        </div>
      </div>
    </section>
  );
}
