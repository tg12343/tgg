"use client";

import { cn } from "@/lib/cn";

export function TgAvatar({
  label = "MD",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(145deg,#1a3d34,#0d7a5f)] font-display text-[11px] font-semibold text-white",
        className,
      )}
    >
      {label}
    </div>
  );
}

export function TgChannelHeader({
  title = "Match Desk",
  subtitle = "channel · protected",
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-black/5 bg-white/70 px-3.5 py-2.5 backdrop-blur-md">
      <TgAvatar />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-ink">{title}</p>
        <p className="truncate text-[11px] text-ink-faint">{subtitle}</p>
      </div>
      <div className="h-1.5 w-1.5 rounded-full bg-accent" />
    </div>
  );
}

export function ScoreStrip({ secured = false }: { secured?: boolean }) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl px-3.5 py-3",
        secured
          ? "bg-[linear-gradient(135deg,#0a0a0a_0%,#14352c_100%)]"
          : "bg-[linear-gradient(135deg,#1a1a1a_0%,#2a2a2a_100%)]",
      )}
    >
      <div className="absolute -right-5 -top-5 h-20 w-20 rounded-full bg-white/5 blur-xl" />
      <div className="relative flex items-center justify-between text-white">
        <div>
          <p className="text-[9px] font-medium tracking-[0.16em] text-white/45 uppercase">
            Live · 12.3 overs
          </p>
          <p className="mt-0.5 font-display text-base font-semibold tracking-tight">IND 48/2</p>
        </div>
        <div className="text-right">
          <p className="text-[9px] font-medium tracking-[0.16em] text-white/45 uppercase">vs</p>
          <p className="mt-0.5 font-display text-sm font-semibold text-white/80">AUS</p>
        </div>
      </div>
      {secured ? (
        <p className="relative mt-1.5 text-[10px] font-medium text-[#8fd4bd]">Protected update</p>
      ) : (
        <p className="relative mt-1.5 text-[10px] font-medium text-[#f0a090]">Risk signals detected</p>
      )}
    </div>
  );
}

/** Draft = unprotected feel — no detailed “how we clean” copy */
export function DirtyPost() {
  return (
    <div className="tg-bubble p-4">
      <ScoreStrip />
      <p className="mt-3.5 text-[15px] font-semibold leading-snug text-ink">IND vs AUS — Live Update</p>
      <p className="mt-2.5 text-[13px] leading-relaxed text-ink-soft">
        India batting after losing 2 early wickets in Mumbai. Kohli and Rahul trying to rebuild.
      </p>
      <p className="mt-2.5 rounded-lg border border-danger/15 bg-danger-soft px-2.5 py-2 text-[12.5px] leading-relaxed text-danger">
        Unsecured lines in this post — higher spam & report exposure.
      </p>
      <div className="mt-3.5 flex items-center justify-between text-[11px] text-ink-faint">
        <span>Live Desk</span>
        <span>10:42</span>
      </div>
    </div>
  );
}

/** Protected = still a normal-looking post — no method detail in the UI. */
export function CleanPost() {
  return (
    <div className="tg-bubble p-4">
      <ScoreStrip secured />
      <p className="mt-3.5 text-[15px] font-semibold leading-snug text-ink">IND vs AUS — Live Update</p>
      <p className="mt-2.5 text-[13px] leading-relaxed text-ink-soft">
        India batting after losing <span className="font-semibold text-ink">2 early wickets</span> in
        Mumbai.
      </p>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
        Kohli and Rahul are rebuilding the innings.
      </p>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
        Pitch helping seamers in the evening.
      </p>
      <div className="mt-3.5 flex items-center justify-between border-t border-line pt-3 text-[11px] text-ink-faint">
        <span>
          <span className="font-semibold text-accent">Protected</span>
          <span className="mx-1.5">·</span>
          Live Desk
        </span>
        <span>10:42</span>
      </div>
    </div>
  );
}

export function PhoneShell({
  children,
  className,
  label,
  tone,
}: {
  children: React.ReactNode;
  className?: string;
  label?: string;
  tone?: "before" | "after" | "neutral";
}) {
  return (
    <div className={cn("phone-shell relative", className)}>
      {label ? (
        <div
          className={cn(
            "absolute -top-3 left-4 z-10 rounded-lg px-2.5 py-1 text-[11px] font-semibold tracking-wide shadow-sm",
            tone === "before" && "bg-danger-soft text-danger",
            tone === "after" && "bg-accent-soft text-accent",
            (!tone || tone === "neutral") && "bg-white/90 text-ink-soft",
          )}
        >
          {label}
        </div>
      ) : null}
      <div className="phone-shell-inner overflow-hidden rounded-[1.85rem] border border-line-strong bg-[#1c1c1e] p-[7px]">
        <div className="overflow-hidden rounded-[1.45rem] bg-white">
          <div className="flex justify-center bg-[#1c1c1e] pb-1.5 pt-2">
            <div className="h-1.5 w-16 rounded-full bg-[#2c2c2e]" />
          </div>
          <div className="tg-screen min-h-[380px]">
            <TgChannelHeader />
            <div className="space-y-3 p-4">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FeedCard({
  title,
  body,
  time,
  protected: isProtected,
}: {
  title: string;
  body: string;
  time: string;
  protected?: boolean;
}) {
  return (
    <div className="tg-bubble p-3.5">
      <p className="text-[13px] font-semibold text-ink">{title}</p>
      <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">{body}</p>
      <div className="mt-2.5 flex items-center justify-between text-[10px] text-ink-faint">
        <span>{isProtected ? <span className="text-accent">Protected</span> : "Draft"}</span>
        <span>{time}</span>
      </div>
    </div>
  );
}
