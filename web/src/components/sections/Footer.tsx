import { BrandMark } from "@/components/BrandMark";
import { BRAND, NAV_LINKS } from "@/lib/brand";

export function Footer() {
  return (
    <footer className="border-t border-line bg-white px-5 py-12 md:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 md:flex-row md:items-start md:justify-between">
        <div>
          <BrandMark />
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-ink-soft">
            Added protection for Telegram sports & news channels. Post normally. Stay secure. Stay
            online.
          </p>
          <a
            href={BRAND.contactTelegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-2 rounded-full border border-line bg-bg px-4 py-2 text-[13px] font-semibold text-ink transition hover:border-accent/30 hover:text-accent"
          >
            <TelegramGlyph />
            Contact on Telegram
          </a>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Footer">
          {NAV_LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-sm font-medium text-ink-soft transition hover:text-ink"
            >
              {l.label}
            </a>
          ))}
          <a
            href={BRAND.registerUrl}
            className="text-sm font-semibold text-ink transition hover:text-accent"
          >
            Get access
          </a>
          <a
            href={BRAND.contactTelegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-semibold text-ink transition hover:text-accent"
          >
            @{BRAND.contactUsername}
          </a>
        </nav>
      </div>
      <p className="mx-auto mt-10 max-w-6xl text-[12px] text-ink-faint">
        © 2026 {BRAND.name}. Not affiliated with Telegram.
      </p>
    </footer>
  );
}

function TelegramGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#2AABEE]" aria-hidden>
      <path
        fill="currentColor"
        d="M19.05 4.91A9.82 9.82 0 0 0 12.04 2C6.55 2 2.1 6.45 2.1 11.94c0 1.75.46 3.45 1.33 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21h.01c5.49 0 9.94-4.45 9.94-9.94 0-2.66-1.04-5.16-2.94-7.03Zm-7.01 15.24h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.83 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.55-3.7 8.23-8.25 8.23Zm4.52-6.17c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.48-1.38-1.73-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.35-.77-1.84-.2-.49-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74 1.75.76 2.18.76 2.58.71.4-.05 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.23-.17-.48-.29Z"
      />
    </svg>
  );
}
