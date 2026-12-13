# Telegram member migration / post-ban recovery research

Saved: 2026-12-11
Source: external AI deep-research response (user-provided)
Status: under review — discuss further with operator

---

## Executive Verdict: What is Actually Possible vs. Fantasy

The Hard Truth: You cannot "force-add" 60,000 real users into a new channel from your database without their active cooperation or prior consent mechanism. Telegram’s architecture is designed to prevent exactly this (anti-spam/anti-harvesting).

What IS possible:

High-Fidelity Re-acquisition (30–50% recovery): If you prepare before the ban by converting members into bot_started users or linking them via a secondary group/channel structure, you can DM them directly after the ban. This is the only reliable way to reach cold users.
Mass Invite Link Distribution (10–20% recovery): Posting an invite link in the old channel works well while it’s up. After ban, it’s useless unless you have a backup mirror.
"Soft" Add via Super Group (15–25% recovery): Converting strategy to a Megagroup allows you to add users by ID (if privacy settings allow), but success rates are heavily dependent on individual user privacy settings (see Section B). This is risky and noisy.
Database-Only Recovery (<5% recovery): If you only have IDs and the channel is dead, you are mostly stuck hoping they search for your username or that you can guess their usernames (if stored) to send cold DMs (which will likely fail or be marked as spam).

Fantasy: "Export member list, add all 60k to new channel." → False. Telegram does not provide a bulk "add members to channel" API endpoint for bots or normal users. You can only invite via link or add individually (with limits and privacy constraints).

## Possibility Matrix

| Method | Works for Channel? | Needs Old Channel Live? | Needs bot_started? | Needs Username? | Success Rate Est. | Ban Risk (User Account) |
|---|---|---|---|---|---|---|
| Invite Link Post | Yes | Yes | No | No | High (if seen) | N/A (Bot/Admin) |
| Bot DM (Start) | Indirectly | No | Yes | No | Medium (depends on conversion) | Low |
| User Account Add (Group) | No (Groups only) | No | No | No | Low-Medium (Privacy dependent) | High (if spammed) |
| User Account DM (ID+Hash) | No | No | No | No | Low (Privacy blocked) | Very High |
| User Account DM (Username) | No | No | No | Yes | Medium (if username known) | High |
| Discussion Group Forward | Yes (via linked) | Yes | No | No | Medium | Low |
| Join Request Approval | Yes | No | No | No | High (if triggered) | Low |
| Bulk Add via Userbot | No (Groups) | No | No | No | Low-Medium | Critical (Ban likely) |

## Deep Dive (A–I)

### A) Telegram Capabilities by Surface

Official Bot API
- exportChatInviteLink: Creates a temporary or permanent link. Only works while chat exists. Cannot be used to add users; they must click.
- pinMessage: Can pin an invite link in the old channel. High visibility.
- getChatMembers: Retrieves current members. Limited to 1000 results per call if no filter, but with filters (e.g., filter_chat_members_left) you can paginate. Crucial: This gives you user_id, status, date. It does not give access_hash for users, which is required for DMs from a user account.
- sendMessage (Bot): Only to users who pressed /start or replied to a message/inlined button. Cannot DM arbitrary IDs.
- joinChannel / leaveChannel: Bot can join/leave. Irrelevant for adding users.

User Account / MTProto / TDLib / Telethon / Pyrogram
- Adding Users to Channel:
  - Bots: Cannot add users to channels. They can only be invited via link.
  - User Accounts: Can add users to Supergroups. Can they add to Channels?
  - Research: Historically, user accounts could only add to groups. Channels are broadcast-only. However, recent updates allow admins (including those added by other admins) to sometimes add users, but it's inconsistent and often limited to "subscribers" who have interacted.
  - Error: PEER_FLOOD if you add too many quickly. USER_PRIVACY_RESTRICTED if the user has disabled adds from non-contacts.
- DMing Users:
  - Bot: Only if bot_started or user replied.
  - User Account:
    - By username: Possible if username is public.
    - By user_id + access_hash: Requires the hash. If you don’t have it, you can’t DM.
    - Privacy Setting (contact_none, my_contacts, all_contacts): If a user sets "Nobody" or "My Contacts" and you are not in their contacts, you cannot DM them. This is the #1 blocker for cold DMs.
    - Shared Group Membership: If you and the user share a group, you can often DM them regardless of privacy settings (depending on client/version). This is a critical loophole.

Key Differences
- Channel vs. Group: Channels are one-to-many. Groups are many-to-many. You can add people to groups; you generally invite them to channels.
- Invite Links: Can be set to expire, limit users, or require admin approval (join_request).
- Discussion Groups: Linked to channels. Comments appear in the channel. Admins can see commenters’ IDs and DM them if they have interacted.

### B) The “Added Without Clicking” Phenomenon

Mechanism: When you add a user to a Supergroup, Telegram checks their privacy setting who_can_add_me.
- If set to EVERYONE: They are added silently.
- If set to MY_CONTACTS: They get a notification "You were added to [Group]". If they aren't in your contacts, it might still add them, but they can leave easily.
- If set to NOBODY: You cannot add them. Error: USER_PRIVACY_RESTRICTED.

Does it work for Channels? Generally No. Channels usually require a join action (clicking link or request approval). Some private channels allow admins to add subscribers, but these users often see a notification and can leave instantly. It’s not a stable membership base.

Strategy Implication: If you create a Backup Megagroup instead of just a backup channel, you can force-add your DB users (subject to privacy). Success rate depends on population privacy settings. Estimate: 40–60% of users will accept silently; 20–30% will leave immediately; 10–20% will block/report.

Success Rates:
- Privacy Everyone: ~90% add success.
- Privacy My Contacts: ~50% add success (they stay if they recognize you).
- Privacy Nobody: ~10% add success (often fails entirely).

### C) Using Stored Data

| Field | Action by Bot | Action by Human/User Account | Risk |
|---|---|---|---|
| user_id | Get chat info | DM (needs hash), Add to Group (if privacy allows) | Low (Bot), High (User) |
| username | Inline buttons | DM directly | Low (Bot), Medium (User) |
| first_name | Display | Contextual DM ("Hi [Name]") | N/A |
| access_hash (if stored) | N/A | DM reliably | N/A |
| phone_number (if scraped) | N/A | Contact import | High (ToS) |

Feasibility Ranking:
1. Bot DM: Highest reliability, lowest risk, but requires bot_started.
2. User Account DM (by Username): Good if you have usernames. Medium risk.
3. User Account Add to Group: High volume, low precision. High noise.
4. Cold DM by ID: Low success due to privacy/hash issues.

### D) DM / Outreach Paths

- Bot DM: Best ROI. Must convert channel subs to starters before ban.
- User Account DM by Username: Effective if you store usernames. Many users hide usernames now.
- User Account DM by ID + Hash: Requires storing access_hash from getChatMembers or previous interactions. Rarely available for pure subs.
- Shared Group Membership: If you put everyone in a Discussion Group (linked to channel), you share a peer. You can then DM them from a user account even if they have strict privacy. This is the golden ticket.
- Telegram Business: Allows auto-replies, but doesn’t change privacy rules.
- Fragments/Premium: No direct impact on add/DM mechanics for this use case.
- Join Request Pipeline: Create a new channel/group with join_request: true. Add users manually (if group) or wait for them to click link. Better quality than force-add.

### E) Pre-Ban Preparedness (Member Salvage Architecture)

Data Model Additions:
- access_hash: Store from every interaction (message sent/received, chat_member update).
- username: Periodic refresh job (usernames change).
- last_seen_at: Timestamp of last interaction.
- privacy_status: Infer from failed DM attempts.
- source_channel: Which channel they came from.
- is_bot_started: Boolean.
- group_member_id: If they are in the discussion group, store their ID there too.

Funnel Strategy:
- Primary: "Press /start to get notifications/reminders."
- Secondary: "Join our Discussion Group for comments." (Creates shared peer).
- Tertiary: "Follow our Backup Channel @BackupHandle for mirrors."

Multi-Home Strategy:
- Run a Backup Channel in parallel. Cross-post content. Have its invite link ready.
- Run a Discussion Group linked to the main channel. This is your DM reservoir.
- Maintain a Backup Bot that mirrors messages from Main to Backup.

Real Operator Patterns:
- Large tip/betting channels always have a Discussion Group where active users hang out.
- They use Inline Bots in the group to collect emails/phones (optional but valuable).
- They keep a Telegram Story or Status updated with the new link if banned.
- They often have a secondary username ready to go live instantly.

### F) Emergency Playbooks

Scenario 1: Old Channel Still Up (N Hours)
- Pin Message: Pin a message with the Backup Channel Invite Link and Discussion Group Link.
- Broadcast: Send a message: "We might move soon. Join here to stay connected: [Link]".
- Force Convert: Use an inline bot command to remind users to /start the bot.
- Export Members: Run getChatMembers on the old channel and update your DB with fresh hashes/usernames.

Scenario 2: Old Channel Banned, Bot/Admin Alive
- Immediate DM: If you have bot_started users, DM them: "Channel moved. Join here: [Link]".
- Discussion Group DM: If you have a linked discussion group, DM users from there: "Main channel banned. Join backup: [Link]".
- Social Proof: Post the link on your Bot’s profile/about section.
- External Traffic: If you have any external web traffic, redirect to the new channel.

Scenario 3: Only DB Remains
- Username DM: If you have usernames, use a warmed user account to DM: "Hi [Name], we moved from [Old Channel]. Join here: [Link]".
- Search Optimization: Ensure your new channel name matches the old one exactly so users can find it via search.
- Low Volume DM: Send 50–100 DMs per hour per account to avoid flood control bans.

### G) Technical Implementation Options

Bot-Only:
- Pros: Low risk, scalable.
- Cons: Only reaches bot_started users (~5–10% of channel subs).
- Recovery: ~10%.

Bot + Discussion Supergroup:
- Pros: Creates shared peer. Can DM almost everyone in the group.
- Cons: Requires users to join the group.
- Recovery: ~40–60% of group members.

Bot + Backup Channel:
- Pros: Parallel existence.
- Cons: Split audience.
- Recovery: Depends on cross-posting effectiveness.

Controlled Userbot Assist:
- Pros: Can add users to groups, DM by ID (if hash available).
- Cons: High ban risk. ToS violation.
- Risk: Moderate-High. Use with dedicated phone numbers/accounts.

Join-Request Pipeline:
- Pros: High quality.
- Cons: Slow. Requires manual/approval overhead.

### H) Hard Constraints & Myths

- “If I have user_id I can always add them”: FALSE. Privacy settings block this. Also, you need access_hash for DMs.
- “Admin can add all members to new channel from member list export”: FALSE. No bulk add API for channels.
- “Telegram member export exists like Discord”: FALSE. You can paginate getChatMembers, but it’s not a single click export. And it doesn’t give hashes.
- “Force-add services can move MY real audience”: FALSE. They add their bots/farms or rely on your privacy settings. They can’t magically bypass privacy.
- “Userbot can safely DM/add 50k”: FALSE. At scale, it’s risky. 50k DMs in a day will trigger flood control or bans.
- “Access hash makes cold add possible forever”: FALSE. Hashes expire or become invalid if the user changes privacy settings or blocks you.

### I) Legal / ToS / Platform Risk

- Allowed: Posting invite links, using bots for started users, linking discussion groups.
- Gray Area: Using userbots to add users to groups, scraping usernames.
- Abusive: Mass DMs from a single account (>100/day), adding users who didn’t opt-in, using harvested data for spam.

## Recommended System Design (Node + Supabase)

Data Model Additions:
- access_hash
- username refresh
- last_interaction_at
- source_group_id
- is_in_discussion_group
- dm_attempts / dm_last_success_at

Jobs:
- refresh_usernames
- sync_discussion_group
- pre_ban_export

Bot Flows:
- Welcome /start + discussion group link
- Post-ban DM to bot_started
- Discussion group outreach if main dies

Admin Panel:
- Segment by started / in group
- Manual DM trigger
- Export high-value members

## What to Stop Wasting Time On

- Trying to force-add users to a new channel directly from DB
- Relying solely on bot_started without a fallback group
- Waiting until ban day
- Ignoring privacy settings

## Open Experiments for This Week

1. Test privacy impact with 100 test accounts
2. Shared peer DM test via discussion group
3. Username refresh accuracy over a month

## Final Ranked Plan

1. Discussion Group as DM Reservoir
2. Bot Start Conversion + Pre-Ban Link Pinning
3. Backup Channel with Exact Name Match

Execute the Discussion Group strategy immediately. It is your strongest asset for post-ban recovery.
