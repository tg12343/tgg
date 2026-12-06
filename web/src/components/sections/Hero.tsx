"use client";

import { ParticleField } from "@/components/ParticleField";
import { CleanPost, DirtyPost, PhoneShell } from "@/components/TelegramMock";
import { BRAND } from "@/lib/brand";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<"before" | "after">("before");
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const yPhone = useTransform(scrollYProgress, [0, 1], [0, 36]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setMode((m) => (m === "before" ? "after" : "before"));
    }, 3800);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section ref={ref} className="relative overflow-hidden px-5 pb-14 pt-24 md:px-8 md:pb-28 md:pt-32">
      <div className="atmosphere z-0" aria-hidden>
        <div className="hero-spotlight" />
        <div className="light-beam" />
        <div className="light-beam light-beam-b" />
        <div className="orb orb-a" />
        <div className="orb orb-b" />
        <div className="orb orb-c" />
        <div className="section-mesh opacity-70" />
        <ParticleField count={48} />
        <div className="hero-vignette" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl">
        <div className="mx-auto max-w-3xl text-center">
          <p className="rise font-display text-xs font-bold tracking-[0.18em] text-accent uppercase md:text-sm">
            {BRAND.name}
          </p>
          <h1 className="rise rise-d1 font-display mt-4 text-[2.4rem] leading-[1.05] font-bold tracking-[-0.03em] text-ink sm:text-[2.85rem] md:mt-5 md:text-[4.75rem] md:leading-[1.02]">
            Protect your channel.
            <br />
            Stay online.
          </h1>
          <p className="rise rise-d2 mx-auto mt-4 max-w-xl text-base leading-relaxed text-ink/70 md:mt-5 md:text-xl">
            Post like normal. We convert it, secure it, and add protection — so your Telegram sports
            & news channel stays online and ban-aware.
          </p>
          <div className="rise rise-d3 mt-7 flex w-full flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:items-center md:mt-8 md:gap-3">
            <motion.a
              href={BRAND.registerUrl}
              whileHover={{ scale: 1.03, y: -1 }}
              whileTap={{ scale: 0.98 }}
              className="rounded-full bg-ink px-7 py-3.5 text-center text-sm font-semibold text-white shadow-[0_16px_40px_-20px_rgba(10,10,10,0.55)] transition hover:shadow-[0_20px_48px_-18px_rgba(10,10,10,0.65)]"
            >
              Get access
            </motion.a>
            <motion.a
              href={BRAND.contactTelegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              whileHover={{ scale: 1.03, y: -1 }}
              whileTap={{ scale: 0.98 }}
              className="rounded-full border border-line-strong bg-white px-7 py-3.5 text-center text-sm font-semibold text-ink shadow-sm transition hover:border-ink/25"
            >
              Contact on Telegram
            </motion.a>
          </div>
        </div>

        <div id="product" className="relative mt-12 scroll-mt-28 md:mt-16">
          {/* Desktop: large side-by-side */}
          <motion.div
            style={{ y: yPhone }}
            className="phone-in mx-auto hidden max-w-5xl gap-8 md:grid md:grid-cols-2"
          >
            <div className="w-full">
              <PhoneShell label="Draft" tone="before">
                <DirtyPost />
              </PhoneShell>
            </div>
            <div className="w-full">
              <PhoneShell label="Protected" tone="after">
                <CleanPost />
              </PhoneShell>
            </div>
          </motion.div>

          {/* Mobile: animated swap, larger phone */}
          <div className="mx-auto max-w-[340px] md:hidden">
            <div className="mb-4 flex justify-center gap-2">
              {(["before", "after"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                    mode === m
                      ? m === "before"
                        ? "bg-danger-soft text-danger"
                        : "bg-accent-soft text-accent"
                      : "bg-white text-ink-soft ring-1 ring-line"
                  }`}
                >
                  {m === "before" ? "Draft" : "Protected"}
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.35 }}
              >
                <PhoneShell
                  label={mode === "before" ? "Draft" : "Protected"}
                  tone={mode === "before" ? "before" : "after"}
                >
                  {mode === "before" ? <DirtyPost /> : <CleanPost />}
                </PhoneShell>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mx-auto mt-5 flex max-w-full flex-nowrap items-center justify-center gap-1 overflow-x-auto px-0.5 [-ms-overflow-style:none] [scrollbar-width:none] sm:mt-7 sm:gap-1.5 md:mt-8 [&::-webkit-scrollbar]:hidden">
            {["Added protection", "Secure posts", "Ban shield", "24×7 online"].map((t) => (
              <span
                key={t}
                className="shrink-0 rounded-full border border-white/70 bg-white/75 px-2 py-0.5 text-[9.5px] font-semibold leading-5 whitespace-nowrap text-ink-soft shadow-[0_8px_24px_-14px_rgba(10,10,10,0.35)] backdrop-blur-md sm:px-3 sm:py-1 sm:text-[11px] md:text-[12px]"
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
