# Domains — `tgprotection.com` (+ parked backups)

**Live brand:** `tgprotection.com`  
**Park / redirect only:** `tgprotection.net`, `tgprotection.online` → `https://tgprotection.com`

Non-generic hostnames (not `api` / `portal` / `admin` / `login`).  
Unpaid visitors should not learn these from the public site — bot DMs portal after approval; staff bookmark admin.

| Role | Hostname | Host |
| --- | --- | --- |
| Landing (public, SEO OK) | `tgprotection.com` · `www` | Vercel `web` |
| User app (noindex) | `tg7k2.tgprotection.com` | Vercel `portal` |
| API / bot backend (noindex) | `hx4n.tgprotection.com` | Hostinger |
| Ops console (noindex) | `w3rm.tgprotection.com` | Vercel `admin` |

## DNS (when cutting over)

| Type | Name | Value |
| --- | --- | --- |
| A / ALIAS | `@` | Vercel (landing) |
| CNAME | `www` | Vercel |
| CNAME | `tg7k2` | Vercel portal project |
| CNAME | `w3rm` | Vercel admin project |
| A | `hx4n` | Hostinger VPS IP |

## Env after cutover

```env
# Hostinger
WEB_BASE_URL=https://tgprotection.com
PORTAL_BASE_URL=https://tg7k2.tgprotection.com
# clients call API as https://hx4n.tgprotection.com

# Vercel web / portal / admin
API_BASE_URL=https://hx4n.tgprotection.com
NEXT_PUBLIC_PORTAL_URL=https://tg7k2.tgprotection.com
NEXT_PUBLIC_ADMIN_URL=https://w3rm.tgprotection.com
```

## Crawl / index policy

| Surface | Google |
| --- | --- |
| Landing | Allow (sales page) |
| `tg7k2` portal | `robots.txt` disallow + `noindex` |
| `w3rm` admin | `robots.txt` disallow + `noindex` |
| `hx4n` API | `X-Robots-Tag: noindex, nofollow` |

Obscure hostnames reduce casual discovery; they do **not** replace strong passwords, rate limits, and BFF secrets.
