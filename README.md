# SOPAN — Prepare with Purpose. Rise with Performance.

Public, offline-first, cloud-synced multi-exam student productivity web app & installable PWA.

## 3-Step Launch Checklist (Free / Rs. 0)

1. **Run SQL in Supabase:**
   - Open your Supabase Dashboard -> **SQL Editor** -> paste `supabase_schema.sql` -> click **Run**.
2. **Paste your Public Anon Key ONCE (so users never see any setup box):**
   - Open `sync.js` and replace `PASTE_YOUR_SUPABASE_PUBLIC_ANON_KEY_HERE` on line 5 with your Supabase **anon / publishable** key (never `service_role`).
   - Check `SUPABASE_URL` on line 4 matches your Supabase project URL.
3. **Host Free (Cloudflare Pages / Vercel / GitHub Pages):**
   - Upload all files inside `sopan-app/` (including `icons/` and `.nojekyll`) to your GitHub repository.
   - Connect the repo to **Cloudflare Pages** or **Vercel** (or enable GitHub Pages).
   - In Supabase -> **Authentication -> URL Configuration**, add your live URL to **Site URL** and **Redirect URLs** (`https://your-site/**`).

## Build Auto-Updating Android APK (Optional, Free)
- Paste your live root URL into `https://www.pwabuilder.com` -> Package for Android (TWA).
- Upload `assetlinks.json` into `.well-known/assetlinks.json` in your repo.
- Future website edits auto-update installed phones whenever you bump `CACHE_NAME` in `sw.js`.
