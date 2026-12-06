import Link from "next/link";
import { BRAND } from "@/lib/brand";

const LANDING = BRAND.landingUrl.replace(/\/$/, "");

export function AppShell({
  children,
  title,
  subtitle,
  actions,
}: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-3.5">
          <Link href="/" className="min-w-0">
            <p className="font-display truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
              {BRAND.name}
            </p>
            <p className="text-[9px] uppercase tracking-[0.16em] text-ink-faint sm:text-[10px]">
              User portal
            </p>
          </Link>
          <nav className="flex shrink-0 items-center gap-1" aria-label="Apps">
            {actions}
            <a
              href={LANDING}
              className="rounded-full px-2.5 py-1.5 text-[13px] text-ink-soft transition hover:bg-accent-soft hover:text-ink sm:px-3 sm:text-sm"
            >
              Website
            </a>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-5 sm:py-8">
        <div className="mb-5 sm:mb-8">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {title}
          </h1>
          {subtitle ? <p className="mt-1 text-[13px] text-ink-soft sm:text-sm">{subtitle}</p> : null}
        </div>
        {children}
      </main>
    </div>
  );
}
