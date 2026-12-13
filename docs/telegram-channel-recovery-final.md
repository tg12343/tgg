# Telegram channel recovery — final conclusions

Saved: 2026-12-11

## Channel-only: what actually works

| Works for CHANNEL move? | Method |
|---|---|
| YES | Pin/post invite link on old channel (while live) |
| YES | Backup channel in parallel + cross-post |
| YES | Bot DM to users who pressed `/start` (`t.me/Bot?start=…`) |
| YES (partial/gray) | MTProto userbot DM with invite link (privacy must allow; same account that has the peer/hash; rate limits) |
| YES (small) | Same name/username search + website/external redirect |
| NO | Force-add DB users into a new channel |
| NO | Bot API access_hash harvest |
| NO | Tip Open / callback / reaction as DM unlock |
| NO for channel | Userbot “add member” into channel (groups only, privacy-dependent) |

## Core strategy (channel)

1. Before ban: live backup channel + pin move link on main
2. Before ban: grow `/start` list (deep-link buttons; tip Open alone does not count)
3. After ban: bot-broadcast to `bot_started`
4. Extras: search/name match, external links
5. Do not plan on mass channel force-add from DB

## Key technical facts

- Bot API `chat_member` has no `access_hash`
- `access_hash` is MTProto, per account/session — not portable across accounts
- Bot can DM only after user `/start` or private message to bot
- Channels ≠ groups: invite/join for channels; privacy-add applies mainly to groups

## Full option map

### A. Safe / production
1. Pin/post invite on old channel
2. Backup channel in parallel
3. Bot `/start` list + later bot DM
4. Same name / search / website

### B. Gray / partial
5. Userbot DM (same account that has peers; privacy limits; rate limits)
6. Userbot add to **group** only if privacy allows — not a channel solution

### C. Fantasy
- Bot harvests hashes for cold DM DB
- Hash from bot used by another human account
- Force-add all stored members into new channel
- Callback / tip Open / inline tricks unlock Bot DMs without Start
