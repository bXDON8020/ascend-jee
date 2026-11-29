# ASCEND — JEE Preparation & Performance PWA
**Prepare with Purpose. Rise with Performance.**

An offline-first, cloud-synced Progressive Web App (PWA) for JEE Main preparation, built for **Android 15** and **Windows 11**.

## Files Included
- `index.html` — Main app entry point
- `styles.css` — Dark/Light themes, unlockable accents, responsive desktop & mobile layouts
- `data.js` — Verified JEE Main syllabus, preserved priority tiers, Physics → Chemistry → Mathematics rotation
- `storage.js` — Offline-first IndexedDB storage + legacy JSON migration
- `sync.js` — Supabase JS v2 Google OAuth + real-time cloud sync (`public.jee_quest_progress`)
- `app.js` — Full application logic (Dashboard, Chapter Map, Lecture, PYQ & Boss Arena, Chapter Study, Revision Arena, Mock Tests, Statistics & Study Calendar)
- `manifest.json` & `sw.js` — Installable PWA configuration and offline asset caching
- `icons/` — 192px, 512px, and maskable PNG app icons
- `supabase_schema.sql` — SQL schema & Row Level Security policies

## Quick Deployment (Free HTTPS via GitHub Pages)
1. Create a **new public GitHub repository** (e.g., `ascend-jee`) for a fresh start.
2. Unzip `ascend-jee-pwa.zip` and upload all files inside `ascend-jee-pwa/` (including the `icons/` folder) to the root of the repository.
3. Open **Settings → Pages**, set **Deploy from a branch** → `main` → `/ (root)` → **Save**.
4. Wait ~1 minute for your HTTPS URL: `https://<YOUR-USERNAME>.github.io/ascend-jee/`.

## Connect Your Existing Supabase Project (`lggghsqmapwojtkgxcrl`)
1. In Supabase Dashboard → **Authentication → URL Configuration**:
   - Set **Site URL** to `https://<YOUR-USERNAME>.github.io/ascend-jee/`
   - Add `https://<YOUR-USERNAME>.github.io/ascend-jee/**` to **Redirect URLs**.
2. In **Authentication → Providers → Google**, verify Google is enabled with callback `https://lggghsqmapwojtkgxcrl.supabase.co/auth/v1/callback`.
3. In **SQL Editor**, run `supabase_schema.sql` if you haven't already verified RLS and Realtime on `public.jee_quest_progress`.
4. Copy your **anon / publishable key** from **Project Settings → API** (NEVER copy `service_role`).
5. Open your hosted ASCEND URL, click **☁️ Cloud Sync → Supabase Project Connection**, paste the anon key, click **Save Cloud Settings**, and click **Continue with Google**.

## Install as an App
- **Android 15 (Chrome):** Open your GitHub Pages URL → tap the `⋮` menu → **Install app** (or **Add to Home screen**).
- **Windows 11 (Chrome / Edge):** Open the URL → click the **Install icon** in the address bar (or the **📲 Install** button in the sidebar).
