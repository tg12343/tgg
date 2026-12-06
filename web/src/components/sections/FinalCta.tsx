"use client";

import { ParticleField } from "@/components/ParticleField";
import { BRAND } from "@/lib/brand";
import { motion } from "motion/react";

export function FinalCta() {
  return (
    <section
      id="contact"
      className="relative scroll-mt-24 overflow-hidden border-t border-line bg-[linear-gradient(180deg,#f5f5f2_0%,#e8f3ee_55%,#f5f5f2_100%)] px-5 py-20 md:px-8 md:py-32"
    >
      <div className="atmosphere" aria-hidden>
        <div className="orb orb-a" style={{ top: "-5%", right: "12%", opacity: 0.95 }} />
        <div className="orb orb-c" style={{ top: "40%", left: "20%", opacity: 0.8 }} />
        <div className="light-beam" style={{ opacity: 0.35 }} />
        <ParticleField count={36} />
      </div>

      <div className="relative mx-auto max-w-3xl text-center">
        <h2 className="font-display text-[2rem] font-bold tracking-tight text-ink md:text-5xl">
          Protect the channel.
          <br />
          Stay online.
        </h2>
        <p className="mx-auto mt-4 max-w-lg text-base text-ink-soft md:mt-5 md:text-lg">
          Pick a plan, complete payment, get access on Telegram. Questions? Message us anytime.
        </p>
        <div className="mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <motion.a
            href={BRAND.registerUrl}
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.98 }}
            className="inline-flex justify-center rounded-full bg-accent px-8 py-3.5 text-sm font-semibold text-white shadow-[0_20px_50px_-22px_rgba(13,122,95,0.75)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Get access
          </motion.a>
          <motion.a
            href={BRAND.contactTelegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.98 }}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-line-strong bg-white px-8 py-3.5 text-sm font-semibold text-ink shadow-sm transition hover:border-ink/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <TelegramGlyph />
            {BRAND.contactTelegramLabel}
          </motion.a>
        </div>
        <p className="mt-4 text-[13px] text-ink-faint">
          @{BRAND.contactUsername}
        </p>
      </div>
    </section>
  );
}

function TelegramGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path
        fill="currentColor"
        d="M19.05 4.91A9.82 9.82 0 0 0 12.04 2C6.55 2 2.1 6.45 2.1 11.94c0 1.75.46 3.45 1.33 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21h.01c5.49 0 9.94-4.45 9.94-9.94 0-2.66-1.04-5.16-2.94-7.03Zm-7.01 15.24h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.83 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.55-3.7 8.23-8.25 8.23Zm4.52-6.17c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.48-1.38-1.73-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.35-.77-1.84-.2-.49-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74 1.75.76 2.18.76 2.58.71.4-.05 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.23-.17-.48-.29Z"
      />
    </svg>
  );
}
