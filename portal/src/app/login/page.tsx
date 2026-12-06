"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BRAND } from "@/lib/brand";

export default function PortalLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Login failed");
      router.replace("/");
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "Login failed");
    }
    setBusy(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-16">
      <div className="w-full max-w-md rounded-[1.5rem] border border-line bg-white p-7 shadow-[0_24px_60px_-40px_rgba(10,10,10,0.45)]">
        <p className="text-[10px] uppercase tracking-[0.18em] text-ink-faint">{BRAND.name}</p>
        <h1 className="font-display mt-2 text-2xl font-semibold tracking-tight">User portal</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Use the login sent to your Telegram after payment approval.
        </p>
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          {error ? (
            <p className="rounded-xl border border-danger-soft bg-danger-soft px-3 py-2 text-sm text-danger">
              {error}
            </p>
          ) : null}
          <label className="block space-y-1.5">
            <span className="text-xs uppercase tracking-[0.14em] text-ink-faint">Username</span>
            <input
              className="w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm outline-none ring-accent focus:ring-2"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs uppercase tracking-[0.14em] text-ink-faint">Password</span>
            <input
              type="password"
              className="w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm outline-none ring-accent focus:ring-2"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="mt-5 text-center text-xs text-ink-faint">
          No login yet?{" "}
          <a
            href={process.env.NEXT_PUBLIC_LANDING_URL || "https://tgprotection.com"}
            className="text-accent underline-offset-2 hover:underline"
          >
            Complete checkout
          </a>
        </p>
      </div>
    </div>
  );
}
