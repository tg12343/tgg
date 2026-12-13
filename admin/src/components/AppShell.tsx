"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BRAND } from "@/lib/brand";

const LANDING = BRAND.landingUrl.replace(/\/$/, "");
const PORTAL = BRAND.portalUrl.replace(/\/$/, "");

const NAV = [
  { href: "/", label: "Operations", match: (p: string) => p === "/" },
  { href: "/tracker", label: "Join tracker", match: (p: string) => p.startsWith("/tracker") },
];

export function AppShell({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}) {
  const pathname = usePathname() || "/";
  const router = useRouter();

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.replace("/login");
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="border-b border-line bg-white lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex h-full flex-col px-4 py-3.5 lg:px-5 lg:py-6">
          <Link href="/" prefetch className="min-w-0">
            <p className="font-display text-[15px] font-semibold tracking-tight text-ink">
              TG <span className="text-accent">Protection</span>
            </p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-ink-faint">Operations</p>
          </Link>
          <nav className="mt-4 flex gap-1 overflow-x-auto lg:mt-8 lg:flex-col lg:overflow-visible" aria-label="Admin">
            {NAV.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  className={`whitespace-nowrap rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                    active
                      ? "bg-accent-soft text-accent"
                      : "text-ink-soft hover:bg-bg hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-auto hidden pt-8 lg:block">
            <p className="mb-2 text-[10px] uppercase tracking-[0.14em] text-ink-faint">Apps</p>
            <a
              href={LANDING}
              className="block rounded-lg px-3 py-2 text-[13px] text-ink-soft hover:bg-bg hover:text-ink"
            >
              Website
            </a>
            <a
              href={PORTAL}
              className="block rounded-lg px-3 py-2 text-[13px] text-ink-soft hover:bg-bg hover:text-ink"
            >
              Portal
            </a>
            <button
              type="button"
              onClick={logout}
              className="mt-3 w-full rounded-lg px-3 py-2 text-left text-[13px] text-ink-soft hover:bg-bg hover:text-ink"
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur-md lg:hidden">
          <p className="truncate text-sm font-semibold text-ink">{title}</p>
          <button
            type="button"
            onClick={logout}
            className="shrink-0 text-[13px] text-ink-soft"
          >
            Sign out
          </button>
        </header>
        <main className="px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
          <div className="mx-auto max-w-6xl">
            <div className="mb-6 sm:mb-8">
              <h1 className="font-display text-[1.65rem] font-semibold tracking-tight text-ink sm:text-[1.85rem]">
                {title}
              </h1>
              {subtitle ? (
                <p className="mt-1 max-w-2xl text-sm text-ink-faint">{subtitle}</p>
              ) : null}
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
