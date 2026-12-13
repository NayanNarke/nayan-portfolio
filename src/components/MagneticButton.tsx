import { useRef, type ReactNode } from 'react';

interface MagneticProps {
  children: ReactNode;
  className?: string;
  strength?: number;
  onClick?: () => void;
  href?: string;
  target?: string;
  rel?: string;
  type?: 'button' | 'submit';
  cursorLabel?: string;
  ariaLabel?: string;
  /** Liquid fill that floods in from the side the pointer enters, and drains out where it leaves. */
  flair?: boolean;
  flairColor?: string;
  /** The cursor ring wraps the button's own shape (default on). */
  stick?: boolean;
  disabled?: boolean;
}

export function MagneticButton({
  children,
  className = '',
  strength = 0.28,
  onClick,
  href,
  target,
  rel,
  type = 'button',
  cursorLabel,
  ariaLabel,
  flair = false,
  flairColor = '#D95D24',
  stick = true,
  disabled,
}: MagneticProps) {
  const ref = useRef<HTMLElement>(null);
  const flairRef = useRef<HTMLSpanElement>(null);

  const placeFlair = (e: React.PointerEvent<HTMLElement>) => {
    const el = ref.current;
    const f = flairRef.current;
    if (!el || !f) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    // Diameter large enough to cover the whole button from any entry point.
    const size = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y)) * 2.1;
    f.style.left = `${x}px`;
    f.style.top = `${y}px`;
    f.style.width = `${size}px`;
    f.style.height = `${size}px`;
  };

  const handleEnter = (e: React.PointerEvent<HTMLElement>) => {
    if (!flair) return;
    placeFlair(e);
    const f = flairRef.current;
    if (f) f.style.transform = 'translate(-50%, -50%) scale(1)';
  };

  const handleMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    // Inner content drifts a little further than the shell: a sense of depth.
    el.style.setProperty('--mx', `${(dx * 0.35).toFixed(1)}px`);
    el.style.setProperty('--my', `${(dy * 0.35).toFixed(1)}px`);
  };

  const handleLeave = (e: React.PointerEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = 'translate3d(0, 0, 0)';
    el.style.setProperty('--mx', '0px');
    el.style.setProperty('--my', '0px');
    if (flair) {
      placeFlair(e);
      const f = flairRef.current;
      if (f) f.style.transform = 'translate(-50%, -50%) scale(0)';
    }
  };

  const commonProps = {
    className: `magnetic relative isolate inline-flex items-center justify-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
      flair ? 'overflow-hidden' : ''
    } ${className}`,
    onPointerEnter: handleEnter,
    onPointerMove: handleMove,
    onPointerLeave: handleLeave,
    'data-cursor': stick ? undefined : cursorLabel,
    'data-stick': stick ? '' : undefined,
    'aria-label': ariaLabel,
  };

  const flairEl = flair ? (
    <span
      ref={flairRef}
      aria-hidden="true"
      className="magnetic-flair pointer-events-none absolute -z-10 rounded-full"
      style={{ backgroundColor: flairColor, transform: 'translate(-50%, -50%) scale(0)' }}
    />
  ) : null;

  if (href) {
    return (
      <a
        ref={ref as React.RefObject<HTMLAnchorElement>}
        href={href}
        target={target}
        rel={rel}
        onClick={onClick}
        {...commonProps}
      >
        {flairEl}
        {children}
      </a>
    );
  }

  return (
    <button
      ref={ref as React.RefObject<HTMLButtonElement>}
      type={type}
      onClick={onClick}
      disabled={disabled}
      {...commonProps}
    >
      {flairEl}
      {children}
    </button>
  );
}
