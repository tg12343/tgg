# Final architecture (locked — Node only)

Sports / news channel SaaS. No betting funnels.

## End product

1. Telegram bot: plan → pay → connect channel → auto-format posts (tagline + delete draft)
2. Always-on **Node.js** API on a VPS (not a laptop terminal)
3. One cloud DB (Supabase) for all customers
4. Next.js admin on **Vercel** (UI only)
5. Razorpay + optional AI rewrite later (via API, not browser)

## Locked stack

| Layer | Choice | Notes |
| --- | --- | --- |
| Bot + API | **Node.js (Express + TypeScript)** | Hostinger VPS only. No Docker required. |
| Database | **Supabase Postgres — single `users` table** | Final. Operators in `operators`. |
| Admin UI | **Next.js on Vercel** (GitHub deploy) | Calls Node API only. Never holds secret keys. |
| Domain / SSL (API) | `api.yourdomain.com` → VPS | Needed for Telegram webhook. |
| Payments (later) | Razorpay | Via Node API → same `users` row. |
| AI (later) | Via Node API | Keys on VPS `.env` only. |
| Telegram mode | polling → webhook after API domain | Same Node app. |

## What runs where

```
Admin browser                Telegram
     │                           │
     ▼                           ▼
 Vercel (Next.js admin)     api.yourdomain.com
     │                      (Nginx + Node on Hostinger VPS)
     │                           │
     └──────────► Express ◄──────┘
                     │
                     ▼
                Supabase cloud
```

**Hostinger VPS:** Node API + systemd + Nginx/SSL only.  
**Vercel:** Next.js admin.  
**Not on VPS:** Next.js, Docker, Supabase DB.

## Repo layout

```
src/          Express API + bot (config, tg, db, auth, botFlow, poller, server)
admin/        Next.js admin (Vercel)
supabase/     SQL schema / migrations
deploy/       systemd + nginx notes
scripts/      create-operator helper
```

## Security rules (do not break)

- `TELEGRAM_BOT_TOKEN`, `SUPABASE_SECRET_KEY`, `ADMIN_API_TOKEN`, AI keys → **VPS `.env` only**
- On Vercel set only `API_BASE_URL=https://api.yourdomain.com` (server-side)
- Next.js browser must **never** use the Supabase secret key
- Admin operators live in Supabase `operators` (separate from customer `users`)
- Admin UI → username/password → Node session cookie → BFF → API

## Explicit non-goals

- Do not keep a Python bot/API alongside Node
- Do not require Docker
- Do not host Next.js on the VPS unless you later choose to
- Do not put secrets in `NEXT_PUBLIC_*`
