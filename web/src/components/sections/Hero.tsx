"use client";

import { MagneticCta } from "@/components/MagneticCta";
import { ParticleField } from "@/components/ParticleField";
import { CleanPost, DirtyPost, PhoneShell } from "@/components/TelegramMock";
import { BRAND } from "@/lib/brand";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";

const FLOAT_CHIPS = [
  { id: "shield", label: "Ban shield", x: "8%", y: "18%", mode: "before" as const },
  { id: "secure", label: "Secure posts", x: "78%", y: "22%", mode: "after" as const },
  { id: "live", label: "24×7 online", x: "12%", y: "72%", mode: "after" as const },
  { id: "private", label: "Private-ready", x: "74%", y: "68%", mode: "before" as const },
] as const;

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<"before" | "after">("before");
  const [paused, setPaused] = useState(false);
  const [parallaxOn, setParallaxOn] = useState(false);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const yPhone = useTransform(scrollYProgress, [0, 1], [0, parallaxOn ? 48 : 0]);
  const yGlow = useTransform(scrollYProgress, [0, 1], [0, parallaxOn ? -28 : 0]);
  const opacityHero = useTransform(scrollYProgress, [0, 0.9], [1, parallaxOn ? 0.55 : 1]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px) and (pointer: fine)");
    const sync = () => setParallaxOn(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setMode((m) => (m === "before" ? "after" : "before"));
    }, 4200);
    return () => window.clearInterval(id);
  }, [paused]);

  function pickMode(next: "before" | "after") {
    setPaused(true);
    setMode(next);
    window.setTimeout(() => setPaused(false), 9000);
  }

  return (
    <section
      ref={ref}
      className="relative min-h-[100svh] overflow-hidden px-5 pb-16 pt-28 md:px-8 md:pb-28 md:pt-36"
    >
      <motion.div style={{ opacity: opacityHero }} className="atmosphere z-0" aria-hidden>
        <div className="hero-spotlight" />
        <div className="light-beam" />
        <div className="light-beam light-beam-b" />
        <motion.div style={{ y: yGlow }} className="orb orb-a" />
        <div className="orb orb-b" />
        <div className="orb orb-c" />
        <div className="section-mesh opacity-70" />
        <ParticleField count={22} />
        <div className="hero-vignette" />
      </motion.div>

      <div className="pointer-events-none absolute inset-0 z-[5] hidden lg:block" aria-hidden>
        {FLOAT_CHIPS.map((chip, i) => (
          <motion.button
            key={chip.id}
            type="button"
            className="pointer-events-auto absolute rounded-full border border-white/70 bg-white/55 px-3.5 py-1.5 text-[11px] font-semibold text-ink-soft shadow-[0_12px_40px_-18px_rgba(10,10,10,0.45)] backdrop-blur-xl transition hover:bg-white/80 hover:text-ink"
            style={{ left: chip.x, top: chip.y }}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              opacity: { delay: 0.45 + i * 0.06, duration: 0.45 },
            }}
            onClick={() => pickMode(chip.mode)}
          >
            {chip.label}
          </motion.button>
        ))}
      </div>

      <div className="relative z-10 mx-auto max-w-6xl">
        <div className="mx-auto max-w-3xl text-center">
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-xs font-bold tracking-[0.2em] text-accent uppercase md:text-sm"
          >
            {BRAND.name}
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="font-display mt-4 text-[2.55rem] leading-[1.02] font-bold tracking-[-0.035em] text-ink sm:text-[3.1rem] md:mt-5 md:text-[5rem] md:leading-[0.98]"
          >
            Protect your channel.
            <br />
            Stay online.
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-ink/65 md:mt-5 md:text-xl"
          >
            Post like normal. We convert it, secure it, and add protection — so your Telegram sports
            & news channel stays online and ban-aware.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="mt-8 flex w-full flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:items-center md:mt-9 md:gap-3"
          >
            <MagneticCta
              href={BRAND.registerUrl}
              className="rounded-full bg-ink px-8 py-3.5 text-center text-sm font-semibold text-white shadow-[0_18px_48px_-18px_rgba(10,10,10,0.55)]"
            >
              Get access
            </MagneticCta>
            <MagneticCta
              href={BRAND.contactTelegramUrl}
              external
              className="rounded-full border border-white/80 bg-white/60 px-8 py-3.5 text-center text-sm font-semibold text-ink shadow-[0_12px_40px_-24px_rgba(10,10,10,0.4)] backdrop-blur-xl transition hover:bg-white/85"
            >
              Contact on Telegram
            </MagneticCta>
          </motion.div>
        </div>

        <div id="product" className="relative mt-14 scroll-mt-28 md:mt-20">
          <div className="mb-5 flex justify-center gap-2">
            {(["before", "after"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => pickMode(m)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
                  mode === m
                    ? m === "before"
                      ? "bg-danger-soft text-danger shadow-sm"
                      : "bg-accent-soft text-accent shadow-sm"
                    : "border border-white/70 bg-white/50 text-ink-soft hover:bg-white/80"
                }`}
              >
                {m === "before" ? "Draft" : "Protected"}
              </button>
            ))}
          </div>

          <motion.div style={{ y: yPhone }} className="mx-auto hidden max-w-5xl gap-8 md:grid md:grid-cols-2">
            <motion.div
              animate={{
                scale: mode === "before" ? 1.02 : 0.97,
                opacity: mode === "before" ? 1 : 0.7,
              }}
              transition={{ duration: 0.45 }}
              className="cursor-pointer"
              onClick={() => pickMode("before")}
            >
              <PhoneShell label="Draft" tone="before">
                <DirtyPost />
              </PhoneShell>
            </motion.div>
            <motion.div
              animate={{
                scale: mode === "after" ? 1.02 : 0.97,
                opacity: mode === "after" ? 1 : 0.7,
              }}
              transition={{ duration: 0.45 }}
              className="cursor-pointer"
              onClick={() => pickMode("after")}
            >
              <PhoneShell label="Protected" tone="after">
                <CleanPost />
              </PhoneShell>
            </motion.div>
          </motion.div>

          <div className="mx-auto max-w-[340px] md:hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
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
        </div>
      </div>
    </section>
  );
}
