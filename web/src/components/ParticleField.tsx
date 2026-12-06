"use client";

import { useEffect, useRef } from "react";

type Particle = {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  a: number;
  pulse: number;
};

/**
 * Lightweight dust field. Off on mobile / reduced motion; pauses when off-screen.
 */
export function ParticleField({
  className = "",
  count = 28,
  tone = "light",
}: {
  className?: string;
  count?: number;
  tone?: "light" | "dark";
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    if (reduce || mobile) {
      canvas.style.display = "none";
      return;
    }

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let raf = 0;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let visible = true;
    const particles: Particle[] = [];

    const color =
      tone === "dark"
        ? { fill: "143, 212, 189" }
        : { fill: "13, 122, 95" };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = parent.clientWidth;
      h = parent.clientHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const seed = () => {
      particles.length = 0;
      const budget = Math.min(count, Math.floor((w * h) / 28000));
      const n = Math.max(10, Math.min(budget, 28));
      for (let i = 0; i < n; i++) {
        particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.7 + Math.random() * 1.4,
          vx: (Math.random() - 0.5) * 0.18,
          vy: -0.06 - Math.random() * 0.16,
          a: 0.14 + Math.random() * 0.28,
          pulse: Math.random() * Math.PI * 2,
        });
      }
    };

    const draw = () => {
      if (!visible) {
        raf = 0;
        return;
      }
      ctx.clearRect(0, 0, w, h);
      // No O(n²) link lines — dots only
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.pulse += 0.01;
        if (p.y < -8) p.y = h + 8;
        if (p.y > h + 8) p.y = -8;
        if (p.x < -8) p.x = w + 8;
        if (p.x > w + 8) p.x = -8;
        const alpha = p.a * (0.7 + 0.3 * Math.sin(p.pulse));
        ctx.beginPath();
        ctx.fillStyle = `rgba(${color.fill}, ${alpha})`;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = window.requestAnimationFrame(draw);
    };

    resize();
    seed();
    draw();

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !raf) raf = window.requestAnimationFrame(draw);
      },
      { threshold: 0.05 },
    );
    io.observe(canvas);

    const onResize = () => {
      resize();
      seed();
    };
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      io.disconnect();
    };
  }, [count, tone]);

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      aria-hidden
    />
  );
}
