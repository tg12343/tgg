/** Minimal geometric marks — product UI, not generic icon-pack chips. */

type IconProps = { className?: string };

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function IconRadar({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="2.25" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="5.5" {...stroke} opacity={0.9} />
      <circle cx="12" cy="12" r="9" {...stroke} opacity={0.45} />
      <path d="M12 3v2.5M21 12h-2.5M12 21v-2.5M3 12h2.5" {...stroke} opacity={0.7} />
    </svg>
  );
}

export function IconShield({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d="M12 3.5 19 6.5v5.2c0 4.4-2.9 7.7-7 9.3-4.1-1.6-7-4.9-7-9.3V6.5L12 3.5Z"
        {...stroke}
      />
      <path d="M9.2 12.1 11.1 14l3.7-4.2" {...stroke} />
    </svg>
  );
}

export function IconLayers({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect x="7.5" y="7.5" width="11" height="11" rx="1.5" {...stroke} />
      <path d="M5.5 16.5V6.2A1.7 1.7 0 0 1 7.2 4.5h10.3" {...stroke} />
    </svg>
  );
}

export function IconClock({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="8.25" {...stroke} />
      <path d="M12 7.5V12l3.2 2" {...stroke} />
    </svg>
  );
}

export function IconPulse({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M3.5 12h3.2l2-5.5 3.6 11 2.4-5.5H20.5" {...stroke} />
    </svg>
  );
}

export function IconLock({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect x="6.5" y="10.5" width="11" height="8.5" rx="1.75" {...stroke} />
      <path d="M9 10.5V8.2a3 3 0 0 1 6 0v2.3" {...stroke} />
      <circle cx="12" cy="14.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconFeed({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M5 7.5h14M5 12h10M5 16.5h12" {...stroke} />
      <circle cx="18.5" cy="12" r="1.35" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconEye({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" {...stroke} />
      <circle cx="12" cy="12" r="2.5" {...stroke} />
    </svg>
  );
}

export function IconTap({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M9 11.5V7.2a2.2 2.2 0 0 1 4.4 0V14" {...stroke} />
      <path d="M13.4 14v-1.8a1.8 1.8 0 0 1 3.6 0V15" {...stroke} />
      <path d="M17 15v-.8a1.5 1.5 0 0 1 3 0V16c0 3.2-2.2 5.5-5.8 5.5H12c-3.3 0-5.5-1.6-6.8-4.2L4 14.2" {...stroke} />
    </svg>
  );
}
