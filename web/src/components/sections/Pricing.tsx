"use client";

import { Reveal } from "@/components/Reveal";
import { BRAND, CUSTOM_PLAN, INCLUDED, PLANS } from "@/lib/brand";
import { Check } from "lucide-react";
import { motion } from "motion/react";

const CARDS = [...PLANS, CUSTOM_PLAN] as const;

export function Pricing() {
  return (
    <section
      id="pricing"
      className="relative scroll-mt-24 overflow-hidden border-t border-line bg-bg-elevated/80 px-5 py-16 md:px-8 md:py-24"
    >
      <div className="atmosphere pointer-events-none opacity-60" aria-hidden>
        <div className="orb orb-b" style={{ opacity: 0.45 }} />
        <div className="section-mesh opacity-50" />
      </div>
      <div className="relative mx-auto max-w-6xl">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-[1.85rem] font-bold tracking-tight text-ink md:text-5xl">
            Simple pricing
          </h2>
          <p className="mt-3 text-base text-ink-soft md:mt-4 md:text-lg">
            30 days of added protection. Renew anytime. More channels, same secure workflow.
          </p>
        </Reveal>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 md:mt-14 md:gap-5 lg:grid-cols-3 xl:grid-cols-5">
          {CARDS.map((p, i) => (
            <motion.a
              key={p.code}
              href={`${BRAND.registerUrl}?plan=${p.code}`}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-8%" }}
              transition={{ delay: i * 0.05, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -6, scale: 1.015 }}
              whileTap={{ scale: 0.985 }}
              className={`group flex min-h-[280px] flex-col rounded-[1.5rem] border px-5 py-7 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:px-6 md:py-8 ${
                p.highlight
                  ? "border-ink bg-ink text-white shadow-[0_36px_80px_-34px_rgba(12,12,12,0.65)] lg:-translate-y-2"
                  : "border-line bg-white text-ink shadow-[0_18px_48px_-30px_rgba(10,10,10,0.22)] hover:border-ink/20 hover:shadow-[0_24px_56px_-28px_rgba(10,10,10,0.32)] md:border-white/70 md:bg-white/85 md:backdrop-blur-sm"
              }`}
            >
              {p.highlight ? (
                <span className="mb-3 w-fit rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white/85">
                  Most chosen
                </span>
              ) : (
                <span className="mb-3 block h-[26px]" aria-hidden />
              )}
              <p
                className={`text-sm font-semibold tracking-wide ${
                  p.highlight ? "text-white/70" : "text-ink-soft"
                }`}
              >
                {p.name}
              </p>
              <p className="font-display mt-3 text-3xl font-bold tracking-tight md:text-4xl">
                {p.price}
                {p.period ? (
                  <span
                    className={`ml-1 text-sm font-medium ${
                      p.highlight ? "text-white/55" : "text-ink-soft"
                    }`}
                  >
                    {p.period}
                  </span>
                ) : null}
              </p>
              <p
                className={`mt-3 flex-1 text-[14px] leading-relaxed md:text-[15px] ${
                  p.highlight ? "text-white/75" : "text-ink-soft"
                }`}
              >
                {p.detail}
              </p>
              <span
                className={`mt-6 inline-flex text-sm font-semibold ${
                  p.highlight ? "text-white" : "text-accent"
                }`}
              >
                {p.cta}
              </span>
            </motion.a>
          ))}
        </div>

        <div className="mt-8 rounded-[1.5rem] border border-line bg-white p-6 md:mt-10 md:p-8">
          <h3 className="font-display text-lg font-bold text-ink md:text-xl">What’s included</h3>
          <p className="mt-1 text-sm text-ink-soft">
            Same toolkit on every plan — only channel count changes.
          </p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {INCLUDED.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-[14px] text-ink-soft">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <Check size={12} strokeWidth={3} />
                </span>
                <span className="text-ink/80">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
