# SOPAN — Study Performance Engine

Offline-first, cloud-synced, multi-exam student productivity web app and installable PWA built in flat-file Vanilla HTML, CSS, and ES Modules (₹0 hosting & backend).

## Key Highlights (v8)
- **Strict Pure Black & Highlighted Green UI:** Zero neon, solid green primary buttons with bold black text, clean read-only Profile Showcase with dedicated edit toggle, and zero default emoji avatars (shows your uploaded photo or a minimal monochrome silhouette).
- **Single-Chapter 7-Step Pipeline:** Isolate one chapter at a time across 7 sequential steps (Read PYQs → Formula Sheet & Summary → Watch Lecture → Question Practice → Analyse Q&A → Error Notebook Log → Auto-Scheduled Revision) with interleaved subject rotation (`P → C → M` for JEE across Priority 1 → 2 → 3 → Others) and a 48-hour rotation prompt.
- **Multi-Exam Ready:** 100 official JEE chapters (5 tiers) plus 35+ Indian exam presets (NEET, CA, CFA, UPSC, SSC, RRB, Boards, College Semesters, Custom Exam), searchable subject database, and custom chapter creation.
- **Watch Pulse + Study Mirror:** Embedded YouTube lecture tracking + offline/coaching Study Mirror mode (`1x–2x`), 2-minute micro-rewards, and 50%/100% milestones.
- **Question Practice, Live Mock Arena & Regain-Style Focus Timer:** Score-based automatic Elo & Coins, Flow Combo streak audio scaling, negative-mark bleed analysis, standalone Focus Timer aggregating all study hours, and 5-Minute Night Recall.
- **8 Custom-Crest Leagues, 100 AI Pacers & 50-Item Store:** Exclusive Rival Duel overtake tracker inside Leagues, inspectable user & AI Pacer profiles, Trophy Road, full-screen League Promotion overlays, and 50 functional Store items (Crests, Visual Banners, Photo Frames, Titles, 6 Web Audio Sound Packs, and working Boosters).

## Deploy in 2 Steps (GitHub Pages / Cloudflare Pages / Vercel)
1. **Run SQL Once in Supabase:**
   - Open your Supabase Dashboard → **SQL Editor** → run `supabase_schema.sql` (safe to re-run; adds `study_seconds` and RLS/grants cleanly).
   - Under **Authentication → URL Configuration**, verify your live site URL (`https://bxdon8020.github.io/ascend-jee/` and `https://bxdon8020.github.io/ascend-jee/**`).
2. **Upload Files to Your Repository Root:**
   - Extract all files from `sopan-v8-complete.zip` directly into the **root** of `bxdon8020/ascend-jee` (alongside your existing `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `screenshot-wide.png`, and `screenshot-narrow.png`).
   - Your Supabase project URL and public publishable key are already configured in `sync.js` so users get instant Google Sign-In with zero setup screens.
