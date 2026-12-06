import { RegisterForm } from "@/components/RegisterForm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Get access — TG Protection",
  description: "Register for TG Protection. Submit your details to start checkout.",
};

export default function RegisterPage() {
  return (
    <div className="min-h-full bg-[linear-gradient(180deg,#f5f5f2_0%,#eaf3ef_45%,#f5f5f2_100%)]">
      <div className="mx-auto max-w-lg px-5 py-10 md:py-14">
        <Link href="/" className="text-sm font-semibold text-ink-soft transition hover:text-ink">
          ← Back to site
        </Link>
        <h1 className="font-display mt-4 text-2xl font-bold tracking-tight text-ink md:text-3xl">
          Get access
        </h1>
        <p className="mt-1 text-[14px] text-ink-soft">Details, then payment — same page.</p>
        <Suspense
          fallback={
            <div className="mt-8 h-64 animate-pulse rounded-2xl border border-line bg-white" />
          }
        >
          <RegisterForm />
        </Suspense>
      </div>
    </div>
  );
}
