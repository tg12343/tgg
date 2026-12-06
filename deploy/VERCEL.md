# Vercel envs — after Hostinger `hx4n.tgprotection.com` is healthy

Three Vercel projects, same GitHub repo, different **Root Directory**: `web` | `portal` | `admin`.  
Attach custom domains (see `DOMAINS.md`).

## All three

| Name | Value |
| --- | --- |
| `API_BASE_URL` | `https://hx4n.tgprotection.com` |

## `web` → `tgprotection.com` (+ `www`)

| Name | Value |
| --- | --- |
| `BFF_SHARED_SECRET` | same as Hostinger |
| `NEXT_PUBLIC_PORTAL_URL` | `https://tg7k2.tgprotection.com` |
| `NEXT_PUBLIC_ADMIN_URL` | `https://w3rm.tgprotection.com` (optional; do not link on landing) |
| `NEXT_PUBLIC_LANDING_URL` | `https://tgprotection.com` |

## `portal` → `tg7k2.tgprotection.com`

| Name | Value |
| --- | --- |
| `BFF_SHARED_SECRET` | same as Hostinger |
| `ADMIN_API_TOKEN` | same as Hostinger |
| `SESSION_SECRET` | long random |
| `NEXT_PUBLIC_LANDING_URL` | `https://tgprotection.com` |
| `NEXT_PUBLIC_PORTAL_URL` | `https://tg7k2.tgprotection.com` |

## `admin` → `w3rm.tgprotection.com`

| Name | Value |
| --- | --- |
| `ADMIN_API_TOKEN` | same as Hostinger |
| `SESSION_SECRET` | long random |
| `NEXT_PUBLIC_LANDING_URL` | `https://tgprotection.com` |
| `NEXT_PUBLIC_PORTAL_URL` | `https://tg7k2.tgprotection.com` |
| `NEXT_PUBLIC_ADMIN_URL` | `https://w3rm.tgprotection.com` |

### Never on Vercel

`SUPABASE_*` · `TELEGRAM_BOT_TOKEN` · `OPENAI_API_KEY`
