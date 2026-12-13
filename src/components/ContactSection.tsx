import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  Send,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { scrollToTarget } from '../hooks/useLenisScroll';
import { trackConversion } from '../utils/analytics';
import { MagneticButton } from './MagneticButton';

const SCOPES = [
  'Web & 3D',
  'Full-Stack App',
  'AI Integration',
  'UI/UX Design',
  'Video & Motion',
  'Product Build',
];

const CONTACT_EMAIL = 'narke.nayan027@gmail.com';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface FieldErrors {
  name?: string;
  email?: string;
  message?: string;
}

export function ContactSection() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [botTrap, setBotTrap] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<string[]>(['Web & 3D']);
  const [copied, setCopied] = useState(false);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{
    type: 'success' | 'error';
    text: string;
    showMailto?: boolean;
  } | null>(null);

  const mountedAtRef = useRef<number>(Date.now());
  const lastSubmitAtRef = useRef<number>(0);

  useEffect(() => {
    mountedAtRef.current = Date.now();
  }, []);

  const toggleScope = (scope: string) => {
    soundEngine.playClick();
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleCopyEmail = async () => {
    soundEngine.playMorph(4);
    trackConversion('email_copy');
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      window.location.href = `mailto:${CONTACT_EMAIL}`;
    }
  };

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (name.trim().length < 2) {
      next.name = 'Please enter at least 2 characters for your name.';
    }
    if (!EMAIL_RE.test(email.trim())) {
      next.email = 'Please enter a valid email address so I can reply.';
    }
    if (message.trim().length < 10) {
      next.message = 'Please share at least 10 characters about your project or idea.';
    }
    return next;
  };

  const buildMailtoHref = () => {
    const scopesText = selectedScopes.length ? selectedScopes.join(', ') : 'General Inquiry';
    const subject = encodeURIComponent(
      `[${scopesText}] Inquiry from ${name.trim() || 'Portfolio Visitor'}`
    );
    const body = encodeURIComponent(
      `Name: ${name.trim()}\nEmail: ${email.trim()}\nFocus: ${scopesText}\n\n${message.trim()}`
    );
    return `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus(null);

    // 1. Honeypot & bot-timing check (no CAPTCHA needed)
    if (botTrap.trim() !== '') {
      setStatus({
        type: 'success',
        text: 'Thank you — transmission received.',
      });
      return;
    }

    if (Date.now() - mountedAtRef.current < 1500) {
      setStatus({
        type: 'error',
        text: 'Please take a moment to review your message before submitting.',
      });
      return;
    }

    if (Date.now() - lastSubmitAtRef.current < 15000) {
      setStatus({
        type: 'error',
        text: 'Signal just sent — please wait 15 seconds before sending another message.',
      });
      return;
    }

    // 2. Client-side validation
    const fieldErrors = validate();
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) {
      soundEngine.playClick();
      return;
    }

    soundEngine.playMorph(6);
    const accessKey = (import.meta.env.VITE_WEB3FORMS_ACCESS_KEY as string | undefined)?.trim();

    // 3. Direct HTTPS delivery when Web3Forms key is configured in env
    if (accessKey) {
      setSubmitting(true);
      try {
        const res = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            access_key: accessKey,
            subject: `[Portfolio] ${selectedScopes.join(', ') || 'General'} — ${name.trim()}`,
            from_name: name.trim(),
            name: name.trim(),
            email: email.trim(),
            scopes: selectedScopes.join(', ') || 'General',
            message: message.trim(),
            botcheck: '',
          }),
        });

        const data = (await res.json()) as { success?: boolean; message?: string };
        if (res.ok && data.success) {
          lastSubmitAtRef.current = Date.now();
          trackConversion('contact_form_submit', {
            scopes: selectedScopes.join(', '),
          });
          setName('');
          setEmail('');
          setMessage('');
          setErrors({});
          setStatus({
            type: 'success',
            text: `Transmission delivered straight to ${CONTACT_EMAIL}. Expect a reply soon.`,
          });
        } else {
          throw new Error(data.message || 'Mail service returned an error.');
        }
      } catch {
        setStatus({
          type: 'error',
          text: 'Could not reach the automated mail relay right now. Use direct email below so nothing gets lost.',
          showMailto: true,
        });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // 4. Clean mailto fallback if VITE_WEB3FORMS_ACCESS_KEY has not been added yet
    lastSubmitAtRef.current = Date.now();
    trackConversion('contact_mailto_fallback');
    window.location.href = buildMailtoHref();
    setStatus({
      type: 'success',
      text: `Opening your email client addressed to ${CONTACT_EMAIL}. If no app opened, click the email link below.`,
      showMailto: true,
    });
  };

  return (
    <section
      id="contact"
      className="relative bg-[#EAE8E3] text-[#0D0D0C] py-24 md:py-36 px-6 md:px-14 border-t border-[#0D0D0C]/10 overflow-hidden"
    >
      <div className="mx-auto max-w-7xl">
        {/* Top Architectural Header + Spinning Circular Studio Seal */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end pb-14 border-b border-[#0D0D0C]/15">
          <div className="lg:col-span-8 space-y-6 reveal-clip">
            <p className="font-mono text-[11px] font-medium tracking-[0.28em] uppercase text-[#B94612]">
              07 // LET&apos;S CREATE SOMETHING
            </p>

            <h2 data-split data-velocity className="font-display text-4xl sm:text-7xl xl:text-[5.8rem] font-semibold tracking-[-0.035em] leading-[0.88] text-[#0D0D0C]">
              Turn an idea into{' '}
              <span className="font-serif italic font-normal text-[#B94612]">
                something real.
              </span>
            </h2>

            <p className="font-mono text-xs tracking-[0.18em] uppercase text-[#0D0D0C]/80">
              Design × Development × AI × Video × Marketing × Business
            </p>

            <p className="text-base sm:text-lg text-[#0D0D0C]/85 leading-relaxed max-w-2xl">
              Have an idea, a project, an opportunity or something interesting
              you&apos;d like to build? Select a discipline below and send a direct
              transmission.
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {SCOPES.map((scope) => {
                const active = selectedScopes.includes(scope);
                return (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => toggleScope(scope)}
                    data-cursor={active ? 'ACTIVE' : 'SELECT'}
                    aria-pressed={active}
                    className={`px-4 py-2 rounded-full font-mono text-[11px] uppercase tracking-[0.15em] border transition-all duration-300 ${
                      active
                        ? 'bg-[#0D0D0C] text-[#EAE8E3] border-[#0D0D0C]'
                        : 'border-[#0D0D0C]/30 text-[#0D0D0C]/85 hover:border-[#B94612] hover:text-[#B94612]'
                    }`}
                  >
                    {active ? '✦ ' : ''}
                    {scope}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Rotating Studio Stamp + Copy / Clickable Email */}
          <div className="lg:col-span-4 flex flex-col lg:items-end justify-between gap-6">
            <button
              type="button"
              onClick={handleCopyEmail}
              data-cursor="COPY"
              aria-label="Copy Nayan Narke email address"
              className="group relative w-44 h-44 sm:w-48 sm:h-48 flex items-center justify-center self-start lg:self-end cursor-pointer"
            >
              <svg
                viewBox="0 0 200 200"
                aria-hidden="true"
                className="w-full h-full animate-[spin_22s_linear_infinite] group-hover:[animation-duration:8s] transition-all"
              >
                <defs>
                  <path
                    id="studio-seal-path"
                    d="M 100, 100 m -74, 0 a 74,74 0 1,1 148,0 a 74,74 0 1,1 -148,0"
                  />
                </defs>
                <circle
                  cx="100"
                  cy="100"
                  r="94"
                  fill="none"
                  stroke="rgba(13,13,12,0.18)"
                  strokeWidth="1"
                />
                <text
                  fill="#0D0D0C"
                  fontSize="11.2"
                  fontFamily="IBM Plex Mono, monospace"
                  letterSpacing="3.4"
                >
                  <textPath href="#studio-seal-path">
                    CREATIVE TECHNOLOGIST · DESIGN × DEV × AI ·
                  </textPath>
                </text>
              </svg>

              <span className="absolute inset-11 rounded-full bg-[#0D0D0C] text-[#EAE8E3] group-hover:bg-[#D95D24] flex flex-col items-center justify-center transition-colors duration-300 shadow-xl">
                {copied ? (
                  <>
                    <Check className="w-5 h-5 text-emerald-400 mb-1" />
                    <span className="font-mono text-[9px] tracking-[0.2em] uppercase">
                      COPIED
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 mb-1 transition-transform group-hover:scale-110" />
                    <span className="font-mono text-[9px] tracking-[0.2em] uppercase">
                      COPY MAIL
                    </span>
                  </>
                )}
              </span>
            </button>

            <div className="lg:text-right space-y-1.5">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-emerald-800 font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                AVAILABLE FOR COLLABORATIONS
              </div>
              <div>
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  data-cursor="MAIL"
                  className="inline-flex items-center gap-1.5 font-mono text-xs text-[#0D0D0C] underline decoration-[#B94612]/50 underline-offset-4 hover:text-[#B94612] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{CONTACT_EMAIL}</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Open-Canvas Conversational Brief + Giant Magnetic CTA */}
        <form onSubmit={handleSubmit} noValidate className="pt-14 space-y-10">
          {/* Anti-bot honeypot field (invisible to humans, left blank) */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="contact-company-website">Leave this field empty</label>
            <input
              id="contact-company-website"
              type="text"
              name="botcheck"
              tabIndex={-1}
              autoComplete="off"
              value={botTrap}
              onChange={(e) => setBotTrap(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-14">
            <div>
              <label
                htmlFor="contact-name"
                className="block font-mono text-[11px] font-medium uppercase tracking-[0.24em] text-[#0D0D0C]/80 mb-2"
              >
                01 / What&apos;s your name?
              </label>
              <input
                id="contact-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'contact-name-error' : undefined}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                placeholder="Your full name"
                className={`w-full bg-transparent border-b-2 py-3.5 text-xl sm:text-2xl font-display text-[#0D0D0C] placeholder-[#0D0D0C]/40 focus:outline-none transition-colors ${
                  errors.name
                    ? 'border-red-700'
                    : 'border-[#0D0D0C]/25 focus:border-[#D95D24]'
                }`}
              />
              {errors.name && (
                <p id="contact-name-error" role="alert" className="mt-2 font-mono text-xs text-red-700">
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="contact-email"
                className="block font-mono text-[11px] font-medium uppercase tracking-[0.24em] text-[#0D0D0C]/80 mb-2"
              >
                02 / Where can I reply?
              </label>
              <input
                id="contact-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'contact-email-error' : undefined}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                placeholder="you@domain.com"
                className={`w-full bg-transparent border-b-2 py-3.5 text-xl sm:text-2xl font-display text-[#0D0D0C] placeholder-[#0D0D0C]/40 focus:outline-none transition-colors ${
                  errors.email
                    ? 'border-red-700'
                    : 'border-[#0D0D0C]/25 focus:border-[#D95D24]'
                }`}
              />
              {errors.email && (
                <p id="contact-email-error" role="alert" className="mt-2 font-mono text-xs text-red-700">
                  {errors.email}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-9">
              <label
                htmlFor="contact-message"
                className="block font-mono text-[11px] font-medium uppercase tracking-[0.24em] text-[#0D0D0C]/80 mb-2"
              >
                03 / Tell me about your vision
              </label>
              <textarea
                id="contact-message"
                name="message"
                rows={3}
                required
                aria-invalid={Boolean(errors.message)}
                aria-describedby={errors.message ? 'contact-message-error' : undefined}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (errors.message) setErrors((prev) => ({ ...prev, message: undefined }));
                }}
                placeholder="Project scope, timeline, or collaboration goal..."
                className={`w-full bg-transparent border-b-2 py-3.5 text-xl sm:text-2xl font-display text-[#0D0D0C] placeholder-[#0D0D0C]/40 focus:outline-none transition-colors resize-none ${
                  errors.message
                    ? 'border-red-700'
                    : 'border-[#0D0D0C]/25 focus:border-[#D95D24]'
                }`}
              />
              {errors.message && (
                <p id="contact-message-error" role="alert" className="mt-2 font-mono text-xs text-red-700">
                  {errors.message}
                </p>
              )}
            </div>

            <div className="lg:col-span-3 flex lg:justify-end">
              <MagneticButton
                type="submit"
                strength={0.42}
                flair
                cursorLabel={submitting ? 'SENDING' : 'SEND'}
                className="group w-36 h-36 sm:w-40 sm:h-40 rounded-full bg-[#0D0D0C] text-[#EAE8E3] flex-col gap-2 font-mono text-xs uppercase tracking-[0.2em] shadow-[0_20px_50px_rgba(13,13,12,0.22)] transition-colors duration-300"
              >
                <Send className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1" />
                <span>{submitting ? 'Sending...' : 'Send Signal'}</span>
              </MagneticButton>
            </div>
          </div>

          {status && (
            <div
              role="status"
              aria-live="polite"
              className={`p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs ${
                status.type === 'success'
                  ? 'border-emerald-800/35 bg-emerald-950/10 text-emerald-900'
                  : 'border-red-800/35 bg-red-950/10 text-red-900'
              }`}
            >
              <div className="flex items-start sm:items-center gap-2.5">
                {status.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-700" />
                ) : (
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-700" />
                )}
                <span>{status.text}</span>
              </div>

              {status.showMailto && (
                <a
                  href={buildMailtoHref()}
                  className="inline-flex items-center gap-1.5 underline underline-offset-4 font-semibold whitespace-nowrap hover:text-[#B94612]"
                >
                  <span>Open Email App</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          <div className="pt-8 border-t border-[#0D0D0C]/15 flex flex-wrap items-center justify-between gap-4">
            <span className="font-mono text-[10px] tracking-[0.22em] uppercase text-[#0D0D0C]/75">
              OPEN FOR MEANINGFUL BUILDS &amp; COLLABORATIONS
            </span>
            <button
              type="button"
              onClick={() => scrollToTarget('#social')}
              data-cursor="SOCIAL"
              className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.18em] text-[#0D0D0C] hover:text-[#B94612] transition-colors"
            >
              <span>Explore Social Channels</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
