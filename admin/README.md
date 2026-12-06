# Ind Protection Admin (Next.js)

Operator console. Talks only to FastAPI — **never** to Supabase with a secret key.

## Local

```bash
# terminal 1 — Python API
cd .. && ./start.sh

# terminal 2 — admin
cp .env.example .env.local
npm install
npm run dev
```

Open http://127.0.0.1:3000 — sign in with username/password.

One-time setup: run `supabase/operators.sql`, then:

```bash
cd .. && .venv/bin/python scripts/create_operator.py yourname
```

## Production (recommended)

Host this app on **Vercel via GitHub** — see `../deploy/VERCEL.md`.  
Python API stays on Hostinger VPS — see `../deploy/HOSTINGER.md`.

Vercel env: `API_BASE_URL=https://api.yourdomain.com`

## Pages

- `/login` — httpOnly cookie auth
- `/dashboard` — runtime + counts
- `/users` — customers
- `/channels` — revoke
