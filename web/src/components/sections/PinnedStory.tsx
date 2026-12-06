"use client";

import { ParticleField } from "@/components/ParticleField";
import { CleanPost, DirtyPost, PhoneShell } from "@/components/TelegramMock";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";

const STAGES = [
  {
    n: "01",
    title: "Connect",
    body: "Connect your Telegram channel with the required permissions.",
  },
  {
    n: "02",
    title: "Post normally",
    body: "Keep posting sports and news updates as usual — nothing changes in your workflow.",
  },
  {
    n: "03",
    title: "Stay protected",
    body: "We convert and secure each post in the background. Channel stays online and ban-aware.",
  },
] as const;

const AUTO_MS = 4200;
const RESUME_MS = 8000;

export function PinnedStory() {
  const [stage, setStage] = useState(0);
  const reduce = useReducedMotion();
  const pauseUntil = useRef(0);
  const sectionRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(true);

  const selectStage = useCallback((i: number, pause = true) => {
    setStage(i);
    if (pause) pauseUntil.current = Date.now() + RESUME_MS;
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduce || !inView) return;
    const id = window.setInterval(() => {
      if (Date.now() < pauseUntil.current) return;
      setStage((s) => (s + 1) % STAGES.length);
    }, AUTO_MS);
    return () => window.clearInterval(id);
  }, [reduce, inView]);

  const phoneTransition = reduce
    ? { duration: 0 }
    : { duration: 0.3, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <section
      ref={sectionRef}
      id="story"
      className="relative scroll-mt-24 overflow-hidden border-t border-line px-5 py-14 md:px-8 md:py-24"
    >
      <div className="atmosphere" aria-hidden>
        <div className="orb orb-story-a" />
        <div className="orb orb-story-b" />
        <div className="section-mesh" />
        <ParticleField count={32} />
      </div>

      <div className="relative mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <p className="font-display text-sm font-bold tracking-[0.16em] text-accent uppercase">
            How it works
          </p>
          <h2 className="font-display mt-3 text-[1.75rem] font-bold tracking-tight text-ink md:text-4xl">
            From connect to protected — without leaving Telegram.
          </h2>
        </div>

        <div className="mt-10 grid items-start gap-8 md:mt-12 md:grid-cols-2 md:gap-14">
          <div className="space-y-3" role="tablist" aria-label="How it works steps">
            {STAGES.map((s, i) => {
              const active = stage === i;
              return (
                <button
                  key={s.n}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectStage(i)}
                  onMouseEnter={() => {
                    if (
                      typeof window !== "undefined" &&
                      window.matchMedia("(min-width: 768px)").matches
                    ) {
                      selectStage(i);
                    }
                  }}
                  className={`relative w-full overflow-hidden rounded-2xl border p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:p-5 ${
                    active
                      ? "border-accent/25 bg-white shadow-[0_18px_44px_-26px_rgba(13,122,95,0.45)] ring-1 ring-accent/15"
                      : "border-line bg-white/55 hover:border-ink/10 hover:bg-white/90"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="story-active-bar"
                      className="absolute inset-y-3 left-0 w-[3px] rounded-full bg-accent"
                      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 32 }}
                    />
                  )}
                  <div className="flex items-start gap-3 md:gap-4">
                    <span
                      className={`font-display text-sm font-bold tracking-[0.14em] ${
                        active ? "text-accent" : "text-ink-faint"
                      }`}
                    >
                      {s.n}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3
                        className={`font-display text-base font-bold md:text-lg ${
                          active ? "text-ink" : "text-ink/70"
                        }`}
                      >
                        {s.title}
                      </h3>
                      <p
                        className={`mt-1 text-[13px] leading-relaxed md:text-[14px] ${
                          active ? "text-ink-soft" : "text-ink/55"
                        }`}
                      >
                        {s.body}
                      </p>
                      {active && !reduce && (
                        <span className="mt-3 block h-[2px] overflow-hidden rounded-full bg-accent/15">
                          <motion.span
                            key={stage}
                            className="block h-full origin-left rounded-full bg-accent"
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{ duration: AUTO_MS / 1000, ease: "linear" }}
                          />
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}

            <div className="flex items-center gap-2 pt-1 pl-1" aria-hidden>
              {STAGES.map((s, i) => (
                <button
                  key={s.n}
                  type="button"
                  aria-label={`Go to step ${i + 1}`}
                  onClick={() => selectStage(i)}
                  className={`h-1.5 rounded-full transition-all ${
                    stage === i ? "w-6 bg-accent" : "w-1.5 bg-ink/15 hover:bg-ink/30"
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="md:sticky md:top-28">
            <div className="mx-auto w-full max-w-[300px] sm:max-w-[340px] md:max-w-[380px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={stage}
                  initial={reduce ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? undefined : { opacity: 0, y: -8 }}
                  transition={phoneTransition}
                >
                  <StagePhone stage={stage} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function StagePhone({ stage }: { stage: number }) {
  if (stage === 0) {
    return (
      <PhoneShell label="Connect" tone="neutral">
        <div className="tg-bubble p-4">
          <p className="text-[14px] font-semibold text-ink">Add bot as admin</p>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
            Permissions: Post messages · Delete messages
          </p>
          <div className="mt-4 space-y-2">
            <div className="h-2 rounded-full bg-black/5">
              <div className="h-2 w-2/3 rounded-full bg-accent" />
            </div>
            <div className="rounded-xl bg-accent-soft px-3 py-2.5 text-[12px] font-medium text-accent">
              TG Protection connected
            </div>
          </div>
        </div>
      </PhoneShell>
    );
  }

  if (stage === 1) {
    return (
      <PhoneShell label="Posting" tone="before">
        <DirtyPost />
      </PhoneShell>
    );
  }

  return (
    <PhoneShell label="Protected" tone="after">
      <CleanPost />
    </PhoneShell>
  );
}
