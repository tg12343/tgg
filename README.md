# TG Protection (Telegram channel SaaS)

Sports / news / analysis only. No betting funnels.

**Domains:** [deploy/DOMAINS.md](deploy/DOMAINS.md)  
**Architecture:** [ARCHITECTURE.md](ARCHITECTURE.md)  
**Hostinger VPS:** [deploy/HOSTINGER.md](deploy/HOSTINGER.md)  
**Vercel frontends:** [deploy/VERCEL.md](deploy/VERCEL.md)  
**Roadmap:** [ROADMAP.md](ROADMAP.md)

## Stack

- **Node.js (Express + TypeScript)** — bot + API (Hostinger VPS — no Docker)
- **Supabase** — one `users` table + `operators`
- **Next.js admin** — Vercel (`admin/`)
- Secrets stay on the VPS / login cookie — never in the browser

## Local run

```bash
cp .env.example .env   # fill secrets
npm install
./start.sh
# or: npm start
```

- Health: http://127.0.0.1:8000/health  

## Bot flow

1. `/start` → website (guests) or portal login (members)  
2. Pay on the website → connect Telegram after checkout  
3. After approval → portal credentials in Telegram  
4. **Add channel** (Post + Delete ON) → confirm in portal  
5. Post in the channel → protected rewrite + draft cleanup  


## Admin UI (Next.js)

```bash
cd admin
cp .env.example .env.local   # API_BASE_URL=http://127.0.0.1:8000
npm install
npm run dev
```

Open http://127.0.0.1:3000 — sign in with operator `admin` / `admin` (from `supabase/operators.sql`).

### Admin API

Header: `Authorization: Bearer <session>` or machine `X-Admin-Token: <ADMIN_API_TOKEN>`

- `POST /admin/auth/login` — username/password → session  
- `GET /admin/users` — customers  
- `GET /admin/channels` — channels  
- `DELETE /admin/channels/{chat_id}` — revoke + leave  

Create another operator:

```bash
npm run create-operator -- alice secretpass
```

## Telegram modes

| Mode | When |
| --- | --- |
| `TELEGRAM_MODE=polling` | Default local + VPS before domain |
| `TELEGRAM_MODE=webhook` | After HTTPS domain on Hostinger |

## Production

- Hosts: `tgprotection.com` · `tg7k2` · `hx4n` · `w3rm` — **deploy/DOMAINS.md**
- API: **deploy/HOSTINGER.md** (systemd + nginx + certbot, Node only)
- Frontends: **deploy/VERCEL.md** (GitHub → Vercel)

## Security

- Keep bot token / Supabase secret / admin token / AI keys on the server only  
- If a token leaked, revoke in BotFather / Supabase and update `.env`
