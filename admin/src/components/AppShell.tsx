import Link from "next/link";
import { BRAND } from "@/lib/brand";

const LANDING = BRAND.landingUrl.replace(/\/$/, "");
const PORTAL = BRAND.portalUrl.replace(/\/$/, "");

export function AppShell({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[42vh] bg-[radial-gradient(ellipse_70%_60%_at_50%_-10%,rgba(13,122,95,0.12),transparent_70%)]"
        aria-hidden
      />
      <header className="sticky top-0 z-20 border-b border-white/60 bg-white/70 backdrop-blur-xl">
        <div className="relative mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-5 sm:py-3.5">
          <Link href="/" className="min-w-0">
            <p className="font-display truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
              <span className="text-ink">TG</span>{" "}
              <span className="text-accent">Protection</span>
            </p>
            <p className="text-[9px] uppercase tracking-[0.16em] text-ink-faint sm:text-[10px]">
              Ops
            </p>
          </Link>
          <nav className="flex shrink-0 flex-wrap items-center justify-end gap-0.5 sm:gap-1" aria-label="Apps">
            <Link
              href="/"
              className="rounded-full px-2 py-1.5 text-[12px] text-ink-soft transition hover:bg-accent-soft hover:text-ink sm:px-3 sm:text-sm"
            >
              Dashboard
            </Link>
            <Link
              href="/tracker"
              className="rounded-full px-2 py-1.5 text-[12px] text-ink-soft transition hover:bg-accent-soft hover:text-ink sm:px-3 sm:text-sm"
            >
              Tracker
            </Link>
            <a
              href={LANDING}
              className="rounded-full px-2 py-1.5 text-[12px] text-ink-soft transition hover:bg-accent-soft hover:text-ink sm:px-3 sm:text-sm"
            >
              Website
            </a>
            <a
              href={PORTAL}
              className="rounded-full px-2 py-1.5 text-[12px] text-ink-soft transition hover:bg-accent-soft hover:text-ink sm:px-3 sm:text-sm"
            >
              Portal
            </a>
            <span className="rounded-full bg-accent-soft px-2 py-1.5 text-[12px] font-semibold text-accent sm:px-3 sm:text-sm">
              Admin
            </span>
          </nav>
        </div>
      </header>
      <main className="relative mx-auto max-w-5xl px-4 py-6 sm:px-5 sm:py-8">
        <div className="mb-5 sm:mb-8">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1 max-w-xl text-[13px] text-ink-faint sm:text-sm">{subtitle}</p>
          ) : null}
        </div>
        {children}
      </main>
    </div>
  );
}
