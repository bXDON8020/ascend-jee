# SOPAN — Study Performance Engine (v12)

Offline-first, cloud-synced, multi-exam student productivity web app and installable PWA built in flat-file Vanilla HTML, CSS, and ES Modules (₹0 hosting & backend).

## What's New in v12
- **Fresh White & Sky Blue Identity + Architectural Step Logo:** Clean White & Sky Blue primary palette (with optional Midnight Sky dark toggle in Settings) and new geometric ascending-step icons (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `favicon.svg`).
- **3-Way Offline Conflict Merging & Faster Cross-Device Sync:** Preserves timestamped study sessions, lectures, mocks, and focus logs across phone & laptop instead of overwriting by XP, plus 25-second active-tab sync and instant focus/wake sync.
- **Auto Google Name & Photo + Add Photo in Onboarding:** Automatically populates your Google display name (or email name) and Google photo, with manual photo upload right alongside your name.
- **Lecture Tracker Fixes:** Automatically detects YouTube video length via `getDuration()`, tracks live watched session time, supports manual custom minutes, and includes **Undo Last Watch** + **Reset Watched**.
- **Screen-Off Resilient Deep Focus Timer:** Uses persisted wall-clock epoch timestamps + Screen Wake Lock API so locking your phone or letting the screen time out never stops the timer.
- **Ordered Exam Catalog:** School & College exams (Class 11, Class 12, Class 10, College Semesters 1–8) → Entrances (JEE, NEET, BITSAT, GATE, CUET, CAT, CLAT) → SSC & Govt → CA & Professional → Custom.
- **RPG Player Levels + 30-Tier Leagues up to 15,000+ Elo + Inspectable User/Bot Statistics:** Separate Player Levels (`Lv. 1+`), 30 divisions up to `15,000+ Legend 3`, 76 Store items, Daily Login Rewards, interactive weekly `S M T W T F S` streak popover with gradual opacity fade, and full inspectable stats on every real user and AI Pacer profile.
- **FSRS / SM-2 Spaced Repetition:** Schedules revisions dynamically using stability, difficulty, retrievability %, accuracy, open mistakes, and days remaining to Last Prep Date (`Again / Hard / Good / Easy`).
- **Settings, Undo & Server-Validated Backend:** Local & Cloud Reset + Undo, clean `Synced ✓` / `Sync Now` state, `Permanently Delete Account` wired to an authenticated Supabase Edge Function (`supabase/functions/delete-account/index.ts`), server-validated reward RPC (`award_study_event` + `supabase/functions/award-progress/index.ts`), graceful in-app PWA update prompt, and About SOPAN positioned after Delete Account.

## Deploy Steps
1. **Run `supabase_schema.sql` Once in Supabase SQL Editor:** Safe additive migration — preserves all existing user data while adding `level`, `player_xp`, `stats_summary`, `undo_data`, and the `award_study_event` RPC.
2. **Deploy Edge Functions (Optional for Full Auth-User Deletion & Server Validation):**
   ```bash
   supabase functions deploy delete-account
   supabase functions deploy award-progress
   ```
3. **Upload Root Files to `bxdon8020/ascend-jee`:** Extract `sopan-v12-complete.zip` into the root of your GitHub repository (including the updated `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `favicon.svg`, and `creator-bg.jpg`).
