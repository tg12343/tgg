export const BRAND = {
  name: "TG Protection",
  short: "TG",
  tagline: "Protect your channel. Stay online.",
  /** Checkout entry — step 1 of access flow */
  registerUrl: "/register",
  /** Support / sales contact (admin) */
  contactTelegramUrl: "https://t.me/protect_ur_tg",
  contactTelegramLabel: "Contact us on Telegram",
  contactUsername: "protect_ur_tg",
  /** Protection bot (checkout Start / channel add) */
  botUsername: "Tg_Protection_agent",
  /** Separate apps / future subdomains — not linked from landing */
  portalUrl: process.env.NEXT_PUBLIC_PORTAL_URL || "https://tg7k2.tgprotection.com",
  adminUrl: process.env.NEXT_PUBLIC_ADMIN_URL || "https://w3rm.tgprotection.com",
} as const;

export type PlanCode = "1ch" | "3ch" | "5ch" | "10ch" | "custom";

export const PLANS = [
  {
    code: "1ch" as const,
    name: "1 Channel",
    price: "$249",
    amount: 249,
    channels: 1,
    period: "/ 30 days",
    detail: "One live channel under protection.",
    highlight: false,
    cta: "Get access →",
  },
  {
    code: "3ch" as const,
    name: "3 Channels",
    price: "$699",
    amount: 699,
    channels: 3,
    period: "/ 30 days",
    detail: "Best for operators running a small network.",
    highlight: true,
    cta: "Get access →",
  },
  {
    code: "5ch" as const,
    name: "5 Channels",
    price: "$999",
    amount: 999,
    channels: 5,
    period: "/ 30 days",
    detail: "More coverage for growing operators.",
    highlight: false,
    cta: "Get access →",
  },
  {
    code: "10ch" as const,
    name: "10 Channels",
    price: "$1,799",
    amount: 1799,
    channels: 10,
    period: "/ 30 days",
    detail: "Full coverage. Same clean workflow.",
    highlight: false,
    cta: "Get access →",
  },
] as const;

export const CUSTOM_PLAN = {
  code: "custom" as const,
  name: "Custom",
  price: "Flexible",
  amount: 0,
  channels: 0,
  period: "/ 30 days",
  detail: "Choose how many channels you need. Price updates automatically.",
  highlight: false,
  cta: "Get access →",
} as const;

/** Price from channel count — matches published tiers, then ~$180/ch beyond 10. */
export function priceForChannels(n: number): number {
  const count = Math.max(0, Math.floor(n));
  if (count <= 0) return 0;
  if (count === 1) return 249;
  if (count <= 3) return 699;
  if (count <= 5) return 999;
  if (count <= 10) return 1799;
  return 180 * count;
}

export function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US")}`;
}

/** High-level benefits only — no method / backend detail. */
export const INCLUDED = [
  "Added protection on every post",
  "Secure conversion of normal posts",
  "Ban-aware channel shield",
  "Private message security layer",
  "Always-on protection bot",
  "Private / invite channel ready",
  "Secure payment · Telegram access",
  "30-day renewals · multi-channel plans",
] as const;

export const FAQ = [
  {
    q: "How do I start?",
    a: "Pick a plan, pay on the website. After approval you get login details on Telegram — then connect your channels. No channel link needed at checkout.",
  },
  {
    q: "What does protection do?",
    a: "You post like normal. We convert and secure the feed so the channel stays looking legitimate and better protected from ban and report risk. We don’t publish the full method.",
  },
  {
    q: "Will my posts still look normal?",
    a: "Yes. The goal is a clean, professional sports & news feed — secured in the background without changing how you work day to day.",
  },
  {
    q: "Do you change my post text?",
    a: "No. Your post stays as you wrote it — we convert and secure how it appears in the channel. Method stays private.",
  },
  {
    q: "How does payment work?",
    a: "After register, you get payment instructions. Once confirmed, login details go to the Telegram you provided.",
  },
  {
    q: "Private channels supported?",
    a: "Yes — most customers use private channels. After access: add the bot as admin (Post + Delete) → we lock the real chat ID. Public @username is optional.",
  },
  {
    q: "How do I contact you?",
    a: "Message @protect_ur_tg on Telegram — use Contact us on Telegram on this site.",
  },
] as const;

export const NAV_LINKS = [
  { href: "#product", label: "Product" },
  { href: "#story", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
  { href: "#contact", label: "Contact" },
] as const;
