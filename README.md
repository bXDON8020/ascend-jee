# SOPAN — Study Performance Engine (v10)

Offline-first, cloud-synced, multi-exam student productivity web app and installable PWA built in flat-file Vanilla HTML, CSS, and ES Modules (₹0 hosting & backend).

## What's New in v10
- **First-Open & Global Sign-In:** New visitors immediately see a clean **Sign in by Google** welcome screen (with Guest/Local option), plus a compact **Sign in** button in the top HUD on both mobile and desktop whenever signed out (hidden once signed in).
- **Auto Exam Pattern + Custom Pattern Editor:** Mock Test Arena no longer clutters launch with Marking Scheme or Subject Order dropdowns—it automatically applies your chosen exam's official marking scheme and question pattern, with a clean **Edit Pattern** button right at the side (and inside Settings) to customize marks, duration, per-subject question counts, and attempt order for any exam.
- **30-Tier Vertical League Ladder (10 Ranks × 3 Divisions up to 10,000+ Elo):** `Iron 1–3`, `Bronze 1–3`, `Silver 1–3`, `Gold 1–3`, `Platinum 1–3`, `Diamond 1–3`, `Master 1–3`, `Elite Master 1–3`, `Grandmaster 1–3`, and `Legend 1–3` displayed in a crisp vertical sequence on the right side of the Leagues tab, paired with the Leaderboard on the left.
- **About SOPAN Creator Background:** Subtle low-opacity creator portrait (`creator-bg.jpg`) integrated into the About SOPAN card.

## Deploy to GitHub Pages
1. Extract all 13 files from `sopan-v10-complete.zip` (including `creator-bg.jpg`) into the root of `bxdon8020/ascend-jee`.
2. Ensure `supabase_schema.sql` has been run once in your Supabase Dashboard → **SQL Editor**.
3. Reload `https://bxdon8020.github.io/ascend-jee/` once GitHub Pages finishes publishing.
