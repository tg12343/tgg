"use client";

import { motion, useScroll } from "motion/react";

/** Thin top progress — no spring (avoids scroll lag). */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();

  return (
    <motion.div
      className="fixed inset-x-0 top-0 z-[60] h-[2px] origin-left bg-accent will-change-transform"
      style={{ scaleX: scrollYProgress }}
      aria-hidden
    />
  );
}
