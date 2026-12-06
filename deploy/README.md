# Deploy overview — `tgprotection.com`

```
GitHub (https://github.com/tg12343/tgg)
 ├── Hostinger VPS  → https://hx4n.tgprotection.com     (bot + API + Supabase keys)
 └── Vercel ×3
       web/    → https://tgprotection.com              (landing)
       portal/ → https://tg7k2.tgprotection.com         (customers · noindex)
       admin/  → https://w3rm.tgprotection.com          (ops · noindex)
```

Parked: `tgprotection.net` + `tgprotection.online` → redirect to `.com`.

| Doc | Use |
| --- | --- |
| **`DOMAINS.md`** | Hostnames, DNS, crawl policy |
| **`HOSTINGER.md`** | VPS + nginx + systemd |
| **`VERCEL.md`** | Three frontends + env |
