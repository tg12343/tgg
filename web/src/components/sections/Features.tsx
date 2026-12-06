"use client";

import {
  IconClock,
  IconFeed,
  IconLayers,
  IconLock,
  IconPulse,
  IconRadar,
  IconShield,
} from "@/components/FeatureIcons";
import { ParticleField } from "@/components/ParticleField";
import { Reveal } from "@/components/Reveal";
import { ScoreStrip } from "@/components/TelegramMock";
import { motion } from "motion/react";
import type { ReactNode } from "react";

const glass =
  "relative overflow-hidden rounded-[1.35rem] border border-white/12 bg-white/[0.07] p-5 transition hover:border-white/22 hover:bg-white/[0.11] md:bg-white/[0.06] md:p-6 md:backdrop-blur-sm";

export function Features() {
  return (
    <section
      id="features"
      className="relative scroll-mt-24 overflow-hidden border-t border-white/5 bg-[#0c1210] px-5 py-14 text-white md:px-8 md:py-24"
    >
      <div className="atmosphere opacity-55" aria-hidden>
        <div
          className="orb"
          style={{
            width: 520,
            height: 520,
            top: "-22%",
            right: "-4%",
            background: "radial-gradient(circle, rgba(13,122,95,0.42), transparent 70%)",
          }}
        />
        <div
          className="orb"
          style={{
            width: 380,
            height: 380,
            bottom: "-18%",
            left: "-8%",
            background: "radial-gradient(circle, rgba(13,122,95,0.28), transparent 70%)",
          }}
        />
        <ParticleField count={16} tone="dark" />
      </div>

      <div className="relative mx-auto max-w-6xl">
        <Reveal className="max-w-2xl">
          <h2 className="font-display text-[1.85rem] font-bold tracking-tight md:text-5xl">
            Protection that keeps you online
          </h2>
          <p className="mt-3 text-base text-white/60 md:mt-4 md:text-lg">
            Post like normal. We secure it. Your channel stays protected — method stays private.
          </p>
        </Reveal>

        <div className="mt-8 grid gap-3 md:mt-12 md:grid-cols-6 md:gap-4">
          <motion.article
            whileHover={{ y: -4, scale: 1.01 }}
            transition={{ type: "spring", stiffness: 320, damping: 24 }}
            className={`${glass} md:col-span-4`}
          >
            <Mark>
              <IconRadar className="h-5 w-5" />
            </Mark>
            <h3 className="font-display mt-4 text-xl font-bold md:mt-5">Added protection</h3>
            <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-white/60 md:text-[15px]">
              Every post gets an extra security layer so sports & news channels stay looking
              legitimate — and better shielded from ban pressure.
            </p>
            <div className="mt-5 flex flex-nowrap gap-1.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] md:mt-6 [&::-webkit-scrollbar]:hidden">
              {["Ban shield", "Secure posts", "Always on"].map((t) => (
                <span
                  key={t}
                  className="shrink-0 rounded-full border border-white/12 bg-white/8 px-2.5 py-1 text-[10px] font-semibold text-white/75 sm:text-[11px]"
                >
                  {t}
                </span>
              ))}
            </div>
          </motion.article>

          {(
            [
              {
                span: "md:col-span-2",
                icon: <IconShield className="h-5 w-5" />,
                title: "Secure conversion",
                body: "Your normal draft goes in. A secured, protected version goes live — without changing how you post.",
              },
              {
                span: "md:col-span-2",
                icon: <IconLayers className="h-5 w-5" />,
                title: "Private message layer",
                body: "Extra privacy around sensitive updates so the channel stays safer day to day.",
              },
            ] as const
          ).map((item) => (
            <motion.article
              key={item.title}
              whileHover={{ y: -4 }}
              className={`${glass} ${item.span}`}
            >
              <Mark>{item.icon}</Mark>
              <h3 className="font-display mt-4 text-lg font-bold md:mt-5">{item.title}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-white/60 md:text-[14px]">
                {item.body}
              </p>
            </motion.article>
          ))}

          <motion.article whileHover={{ y: -4 }} className={`${glass} border-dashed border-white/15 md:col-span-2`}>
            <Mark muted>
              <IconClock className="h-5 w-5" />
            </Mark>
            <h3 className="font-display mt-4 text-lg font-bold text-white/85 md:mt-5">
              Match-window cleanup
            </h3>
            <p className="mt-2 text-[13px] leading-relaxed text-white/50 md:text-[14px]">
              Planned: smarter cleanup when the match window ends.
            </p>
            <p className="mt-3 text-[10px] font-semibold tracking-[0.14em] text-white/35 uppercase">
              Coming soon
            </p>
          </motion.article>

          <motion.article whileHover={{ y: -4 }} className={`${glass} md:col-span-2`}>
            <div className="flex items-center justify-between">
              <Mark>
                <IconPulse className="h-5 w-5" />
              </Mark>
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#8fd4bd]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#8fd4bd]" />
                24×7
              </span>
            </div>
            <h3 className="font-display mt-4 text-lg font-bold md:mt-5">Always-on security</h3>
            <p className="mt-2 text-[13px] leading-relaxed text-white/60 md:text-[14px]">
              Connect once. Protection stays active while you post like normal.
            </p>
          </motion.article>

          <motion.article
            whileHover={{ y: -4 }}
            className={`${glass} border-white/18 bg-white/[0.08] md:col-span-3`}
          >
            <Mark>
              <IconLock className="h-5 w-5" />
            </Mark>
            <h3 className="font-display mt-4 text-lg font-bold md:mt-5">Private-channel ready</h3>
            <p className="mt-2 text-[13px] leading-relaxed text-white/60 md:text-[14px]">
              Works with invite-only communities and restricted setups you already run.
            </p>
            <div className="mt-5 max-w-xs opacity-95">
              <ScoreStrip secured />
            </div>
          </motion.article>

          <motion.article
            whileHover={{ y: -4 }}
            className={`${glass} flex flex-col justify-between md:col-span-3`}
          >
            <div>
              <Mark>
                <IconFeed className="h-5 w-5" />
              </Mark>
              <h3 className="font-display mt-4 text-lg font-bold md:mt-5">Legitimate feed first</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-white/60 md:text-[14px]">
                Match updates stay readable. The channel keeps looking like news — not a risky
                funnel.
              </p>
            </div>
            <p className="mt-5 text-[11px] font-semibold tracking-[0.14em] text-[#8fd4bd] uppercase md:mt-6">
              Sports · news · analysis
            </p>
          </motion.article>
        </div>
      </div>
    </section>
  );
}

function Mark({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return (
    <div
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border ${
        muted
          ? "border-white/10 text-white/40"
          : "border-white/15 bg-white/[0.04] text-[#8fd4bd]"
      }`}
    >
      {children}
    </div>
  );
}
