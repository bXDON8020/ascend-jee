# SOPAN — Study Performance Engine

A GitHub Pages-ready, offline-first study tracker and performance platform. The project uses plain HTML, CSS and JavaScript modules, with IndexedDB/localStorage for local progress and optional Supabase authentication/cloud sync.

## Upload to your existing GitHub repository

1. Open **https://github.com/bXDON8020/ascend-jee**.
2. Download your existing repository as a backup first (Code → Download ZIP).
3. Extract this SOPAN ZIP on your device.
4. In the repository, replace the existing project files with the files and `icons/` folder from this ZIP. Keep the files at the repository root; do not upload the outer folder itself.
5. Commit the changes to the `main` branch.
6. In GitHub, open **Settings → Pages** and confirm the site is deployed from `main` and the root (`/`).

The GitHub Pages project URL should be `https://bxdon8020.github.io/ascend-jee/`.

## Supabase sign-in and cloud sync

SOPAN works locally without Supabase. To enable Google sign-in and multi-device sync:

1. Open the app, choose **Sign In to Sync**, and expand **Supabase Project Connection**.
2. Enter the Supabase project URL and the **anon/public/publishable** key. Do not use a `service_role` or secret key in a browser app.
3. Run `supabase_schema.sql` in the Supabase SQL Editor. The schema includes an `study_seconds` migration for the real-user study-hours leaderboard.
4. In Supabase Authentication settings, enable Google and add `https://bxdon8020.github.io/ascend-jee/` to the allowed Site URL and Redirect URLs.
5. In Google Cloud OAuth settings, add the Supabase callback URL shown by Supabase as an authorized redirect URI.

Supabase credentials are saved in this browser's local storage. Each device that uses cloud sync must be configured once. Keep your Supabase project URL and public key private where practical; never publish a secret/service-role key.

## Included functionality

- Chapter Map onboarding for first-time users and an isolated Active Chapter workspace.
- Seven-step chapter pipeline with sequential unlocking.
- Automatic P → C → M chapter rotation after 48 hours; unfinished progress remains saved and chapters can be reopened from the map.
- Question Practice, revision planning, mock tests, focus timer and overall statistics.
- Shared streak/coins/Elo HUD, leagues, 100 labelled AI pacers, and a study-hours leaderboard for signed-in users.
- YouTube lecture tracking that counts progress only while the player is actually playing; the reward cadence uses real elapsed watch time, not the selected playback speed.
- Black-and-green styling and installable PWA icons/cache.

## Local testing

Because the app uses JavaScript modules and a service worker, serve the directory over HTTP rather than opening `index.html` as a `file://` URL. For example, with Python installed:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Important notes

- The leaderboard's AI Pacers are generated simulated accounts and are labelled as such. Real-user rows appear after users sign in and their profile is synced.
- Existing users should keep their backup before replacing files. Browser-local progress remains in the browser; cloud sync requires Supabase configuration.
- If a deployed PWA appears stale, close installed tabs and reload the site once so the updated service worker can activate.


## Current scope / limitations

- The included chapter map is the supplied 100-chapter JEE syllabus dataset. The exam picker includes several other exam families and their subjects, but complete official chapter-by-chapter databases for every listed exam are not included yet.
- AI Pacers are simulated profiles with formula-driven progress, not real student accounts. Real student profiles appear only after Supabase is configured and those users sign in.
- Google login and real-user leaderboard data require the Supabase schema, project URL, public key and Google OAuth provider setup described above.
- Auto lecture tracking requires a loaded YouTube embed and counts playback movement while the player is playing. The browser may block audio until the user has interacted with the page at least once.
