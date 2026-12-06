"use client";

import { useEffect } from "react";

/** Old pay URL — send users to the single /register checkout. */
export default function RegisterPayRedirect() {
  useEffect(() => {
    const q = typeof window !== "undefined" ? window.location.search : "";
    window.location.replace(`/register${q}`);
  }, []);

  return (
    <div className="flex min-h-full items-center justify-center bg-bg px-5 py-16 text-sm text-ink-soft">
      Redirecting to checkout…
    </div>
  );
}
