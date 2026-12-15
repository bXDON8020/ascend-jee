# SOPAN — Study Performance Engine (v9)

Offline-first, cloud-synced, multi-exam student productivity web app and installable PWA built in flat-file Vanilla HTML, CSS, and ES Modules (₹0 hosting & backend).

## Important: One-Time Supabase SQL Step (Fixes "permission denied for table sopan_progress")
If you see `permission denied for table sopan_progress` when signed in with Google:
1. Open your Supabase Dashboard (`gsrvnhfievcdrvccooqc`) → **SQL Editor** → **New Query**.
2. Paste the entire contents of `supabase_schema.sql` and click **Run**.
3. Under **Authentication → URL Configuration**, ensure `https://bxdon8020.github.io/ascend-jee/` and `https://bxdon8020.github.io/ascend-jee/**` are whitelisted.

## What's New in v9
- **Direct Active Chapter Entry & First-Time Starting Chapter Picker:** Opens straight into your active chapter's 7-step pipeline; new users choose their starting chapter right after setup.
- **Dual Exam Dates & Click-Only Stage/Attempt Setup:** Separate **Last Prep Date** (finish syllabus, e.g. Jan 10) and **Final Exam Date** (after PYQ sprint, e.g. Jan 20), with clickable Stage & Attempt presets.
- **17 Leagues up to 10,000+ Elo (`Iron I` → `Legend`) & Balanced Pacing:** Realistic Elo/Coin gains (`+1 Elo · +2 Coins` per 5m lecture watch, `5m` and `10m` lecture watch checkpoints) so climbing leagues feels genuinely earned.
- **Consistent Streak Milestones (Zero Shields):** Consecutive daily streaks unlock automatic Coin + Elo milestone rewards at 3, 7, 14, 21, and 30+ days.
- **Flexible Live Mock Arena:** Preset question counts (`75`, `54`, `90`, `180`, `100`) plus custom per-subject question targets with no artificial cap per subject.
- **Full Settings Hub Restored:** Dedicated Settings tab with Cloud Sync controls, JSON Export/Import, Reset Local Data with warning, Bug Report / Contact form, About SOPAN, and protected Account Deletion in the Danger Zone.
