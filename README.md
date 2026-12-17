# SOPAN v13 Complete (Half 1 + Half 2)

Offline-first, cloud-synced, multi-exam study performance engine & PWA built in flat-file Vanilla HTML, CSS, and ES Modules.

## What's Included in Half 2 (Combined with All Half 1 Features)
- **Hardened Auth & Sync:** Normalized PWA `redirectTo`, explicit PKCE `exchangeCodeForSession` fallback, single-flight `init` & `autoSync` mutexes (zero duplicate sync races), offline-safe `signOut({ scope: 'local' })`, and Service Worker bypass for OAuth `?code=` callbacks.
- **7 Website Themes (#11):** White & Sky Blue, Midnight Sky, Pure Obsidian, Mint Focus, Slate Indigo, Warm Paper, and Cyber Graphite in Settings.
- **Expanded 108-Item Store & Exam Goal Themes (#7, #27):** 8 categories (`Exam Themes`, `Banners`, `Card Styles`, `Frames`, `Crests`, `Titles`, `Sound Packs`, `Boosters`) with cheap, medium, expensive, elite, and mythic tiers, exam-specific goal background patterns, Profile Card Styles, and permanent unlock ownership.
- **Detailed Error Log Book (#16):** Log and edit errors with chapter, question source/reference, concept/subtopic, severity, mistake tags, and custom fix notes, with search & chapter filter.
- **Daily & Weekly Quests (#17):** Tabbed Daily Quests & Weekly Quests on the Command Center with progress bars and Coin + Level XP payouts.
- **Friends, Direct 1v1 Challenges, Co-op Streaks & Referrals (#20, #21, #25, #26):** New **Friends & Co-op** tab with live user search, friend requests (accept/decline), peer-to-peer study challenges, cooperative study streaks & shared goals, and personal referral codes with rewards.
- **Clear `[BOT]` Leaderboard Identification (#24):** Unmistakable `[BOT] AI PACER` badge, `AI ·` name prefix, and distinct row border on all AI pacers vs. `REAL USER` profiles.
- **Share with Friends & Formal About SOPAN (#12, #13):** One-tap Share/Copy/WhatsApp invite in Settings, and a refined formal **About SOPAN** section placed cleanly after Permanently Delete Account.

## Deploy Steps (Zero Data Loss)
1. **Run `supabase_schema.sql` Once in Supabase SQL Editor:** 100% additive migration — preserves all existing user progress while enabling `sopan_friendships`, `sopan_challenges`, `sopan_referrals`, `college_name`, and `referral_code`.
2. **Extract `sopan-v13-complete.zip`** into the root of `bxdon8020/ascend-jee` and push.
