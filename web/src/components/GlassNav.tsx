"use client";

import { BrandMark } from "@/components/BrandMark";
import { BRAND, NAV_LINKS } from "@/lib/brand";
import { Menu, X } from "lucide-react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { useState } from "react";

export function GlassNav() {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    setScrolled(y > 24);
  });

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 md:px-6 md:pt-4">
      <header
        className={`pointer-events-auto glass-nav rise w-full max-w-5xl px-3 py-2 md:px-4 ${
          open ? "rounded-3xl" : "rounded-full"
        } ${scrolled ? "glass-nav-scrolled" : ""}`}
      >
        <div className="flex items-center justify-between gap-3">
          <a href="#" className="shrink-0 pl-2">
            <BrandMark />
          </a>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-ink-soft transition-colors hover:bg-black/[0.04] hover:text-ink"
              >
                {l.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <a
              href={BRAND.contactTelegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden rounded-full px-3 py-2 text-[12px] font-semibold text-ink-soft transition hover:bg-black/[0.04] hover:text-ink sm:inline-flex sm:text-[13px]"
            >
              @{BRAND.contactUsername}
            </a>
            <a
              href={BRAND.registerUrl}
              className="rounded-full bg-ink px-3.5 py-2 text-[12px] font-semibold text-white transition hover:bg-ink/90 sm:px-4 sm:text-[13px]"
            >
              Get access
            </a>
            <button
              type="button"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink md:hidden"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {open ? (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden md:hidden"
            >
              <div className="mt-2 space-y-1 border-t border-line px-2 pt-2 pb-1">
                {NAV_LINKS.map((l) => (
                  <a
                    key={l.href}
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className="block rounded-xl px-3 py-2.5 text-sm font-medium text-ink-soft hover:bg-black/[0.04] hover:text-ink"
                  >
                    {l.label}
                  </a>
                ))}
                <a
                  href={BRAND.contactTelegramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-accent hover:bg-accent-soft/50"
                >
                  @{BRAND.contactUsername}
                </a>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </header>
    </div>
  );
}
