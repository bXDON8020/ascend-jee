// SOPAN v10 Seamless Public Cloud Engine (Supabase JS v2 + Publishable Key)

const SUPABASE_URL = 'https://gsrvnhfievcdrvccooqc.supabase.co';
const SUPABASE_PUBLIC_KEY = 'sb_publishable_Xyi8G9LZGKoIdYX0iC4log_C-jtrzV-';

function clone(value) {
  try { return structuredClone(value); }
  catch { return JSON.parse(JSON.stringify(value)); }
}

function totalStudySeconds(state = {}) {
  const lectures = Object.values(state.lectures || {}).reduce((s, l) => s + Number(l?.watchedSec || 0), 0);
  const practice = (state.exercises || []).reduce((s, ex) =>
    s + (ex.questions || []).reduce((qs, q) => qs + Number(q?.solveSec || 0), 0), 0);
  const mocks = (state.mockTests || []).reduce((s, m) => s + Number(m?.timeMin || 0) * 60, 0);
  const focus = (state.focusSessions || []).reduce((s, f) => s + Number(f?.sec || 0), 0);
  return Math.max(0, Math.round(lectures + practice + mocks + focus));
}

function rankForXp(xp = 0) {
  const tiers = [
    [10000, 'Legend 3'],       [9800, 'Legend 2'],       [9600, 'Legend 1'],
    [9400,  'Grandmaster 3'],  [9050, 'Grandmaster 2'],  [8700, 'Grandmaster 1'],
    [8300,  'Elite Master 3'], [7900, 'Elite Master 2'], [7500, 'Elite Master 1'],
    [7100,  'Master 3'],       [6700, 'Master 2'],       [6300, 'Master 1'],
    [5900,  'Diamond 3'],      [5500, 'Diamond 2'],      [5100, 'Diamond 1'],
    [4700,  'Platinum 3'],     [4300, 'Platinum 2'],     [3900, 'Platinum 1'],
    [3500,  'Gold 3'],         [3150, 'Gold 2'],         [2800, 'Gold 1'],
    [2450,  'Silver 3'],       [2100, 'Silver 2'],       [1750, 'Silver 1'],
    [1400,  'Bronze 3'],       [1100, 'Bronze 2'],       [800,  'Bronze 1'],
    [500,   'Iron 3'],         [250,  'Iron 2'],         [0,    'Iron 1']
  ];
  return tiers.find(([min]) => Number(xp) >= min)?.[1] || 'Iron 1';
}

async function ensureSupabaseSdk() {
  if (window.supabase?.createClient) return;
  const stale = document.querySelector('script[data-sopan-supabase-sdk]');
  if (stale) stale.remove();
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
    script.async = true;
    script.dataset.sopanSupabaseSdk = 'true';
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error('Could not load Supabase SDK. Check your internet connection.'));
    };
    document.head.appendChild(script);
  });
  if (!window.supabase?.createClient) throw new Error('Supabase client unavailable.');
}

export class CloudSyncManager {
  constructor({ onStatusChange, onRemoteState, onAuthChange } = {}) {
    this.onStatusChange = onStatusChange;
    this.onRemoteState = onRemoteState;
    this.onAuthChange = onAuthChange;
    this.client = null;
    this.user = null;
    this.channel = null;
    this.authSub = null;
    this.status = 'local';
    this.lastError = '';
    this.pushTimer = null;
    this.getStateFn = null;
    this.getStreakFn = null;
  }

  setStatus(status, message = '') {
    this.status = status;
    this.lastError = message;
    this.onStatusChange?.(status, message);
  }

  async init(getStateFn, getStreakFn) {
    this.getStateFn = getStateFn;
    this.getStreakFn = getStreakFn;
    if (!navigator.onLine) {
      this.setStatus('local', 'Offline — saved locally');
      this.onAuthChange?.(null);
      return;
    }
    try {
      await ensureSupabaseSdk();
      this.client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });

      // Surface any OAuth error returned in query or hash
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
      const oauthErr = searchParams.get('error_description') || hashParams.get('error_description') || searchParams.get('error') || hashParams.get('error');
      if (oauthErr) {
        try { window.history.replaceState({}, document.title, window.location.origin + window.location.pathname); } catch {}
        throw new Error(`Google Sign-In failed: ${oauthErr}`);
      }

      const { data, error } = await this.client.auth.getSession();
      if (error) throw error;
      this.user = data?.session?.user || null;

      // Clean OAuth code/token from URL bar once Supabase has consumed it
      if (searchParams.has('code') || hashParams.has('access_token')) {
        try { window.history.replaceState({}, document.title, window.location.origin + window.location.pathname); } catch {}
      }

      this.onAuthChange?.(this.user);

      const { data: listener } = this.client.auth.onAuthStateChange(async (_event, session) => {
        this.user = session?.user || null;
        this.onAuthChange?.(this.user);
        if (this.user) {
          await this.autoSync(this.getStateFn?.());
          this.subscribeRealtime();
        } else {
          this.unsubscribeRealtime();
          this.setStatus('local', 'Signed out — progress saved locally');
        }
      });
      this.authSub = listener?.subscription || null;

      if (this.user) {
        await this.autoSync(this.getStateFn?.());
        this.subscribeRealtime();
      } else {
        this.setStatus('local', 'Local mode');
      }
    } catch (err) {
      this.onAuthChange?.(null);
      this.setStatus('failed', err?.message || 'Cloud unavailable');
    }
  }

  async signInWithGoogle() {
    if (!this.client) {
      await this.init(this.getStateFn, this.getStreakFn);
    }
    if (!this.client) throw new Error('Connect to the internet to sign in with Google.');
    const redirectTo = window.location.origin + window.location.pathname;
    const { error } = await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, queryParams: { prompt: 'select_account' } }
    });
    if (error) throw error;
  }

  async signOut() {
    if (!this.client) return;
    this.unsubscribeRealtime();
    await this.client.auth.signOut();
    this.user = null;
    this.onAuthChange?.(null);
    this.setStatus('local', 'Signed out');
  }

  schedulePush(state) {
    if (!this.client || !this.user) {
      this.setStatus('local', 'Saved locally');
      return;
    }
    if (!navigator.onLine) {
      this.setStatus('pending', 'Offline — will sync automatically');
      return;
    }
    const snapshot = clone(state);
    this.setStatus('pending', 'Syncing...');
    clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => this.pushState(snapshot), 750);
  }

  async pushState(state) {
    if (!this.client || !this.user || !navigator.onLine) return;
    try {
      const snapshot = clone(state);
      const now = snapshot.updatedAt || new Date().toISOString();

      const { error: progErr } = await this.client
        .from('sopan_progress')
        .upsert({ user_id: this.user.id, data: snapshot, updated_at: now }, { onConflict: 'user_id' });
      if (progErr) throw progErr;

      const prof = snapshot.profile || {};
      const streak = typeof this.getStreakFn === 'function' ? Number(this.getStreakFn() || 0) : 0;
      const payload = {
        user_id: this.user.id,
        nickname: prof.name || 'Aspirant',
        avatar: '',
        avatar_photo: (prof.avatarPhoto || '').slice(0, 60000),
        exam_id: prof.examId || 'jee-main',
        exam_name: prof.examName || 'JEE Main',
        state: prof.state || 'All India',
        district: prof.district || 'General',
        xp: Number(snapshot.xp || 500),
        coins: Number(snapshot.coins || 0),
        streak,
        study_seconds: totalStudySeconds(snapshot),
        rank_name: rankForXp(snapshot.xp || 500),
        active_banner: snapshot.store?.equippedBanner || 'bn-1',
        updated_at: now
      };

      let { error: profErr } = await this.client
        .from('sopan_profiles')
        .upsert(payload, { onConflict: 'user_id' });

      if (profErr && String(profErr.message || '').includes('study_seconds')) {
        delete payload.study_seconds;
        const retry = await this.client.from('sopan_profiles').upsert(payload, { onConflict: 'user_id' });
        profErr = retry.error;
      }
      if (profErr) throw profErr;

      this.setStatus('synced', 'Synced');
    } catch (err) {
      const msg = String(err?.message || 'Sync error');
      if (msg.toLowerCase().includes('permission denied')) {
        this.setStatus('failed', 'Database permission missing — run supabase_schema.sql in Supabase SQL Editor once.');
      } else {
        this.setStatus('failed', msg);
      }
    }
  }

  async autoSync(localState) {
    if (!this.client || !this.user || !navigator.onLine || !localState) return;
    this.setStatus('pending', 'Syncing...');
    try {
      const { data, error } = await this.client
        .from('sopan_progress')
        .select('data, updated_at')
        .eq('user_id', this.user.id)
        .maybeSingle();
      if (error) throw error;

      if (!data?.data || !Object.keys(data.data).length) {
        await this.pushState(localState);
        return;
      }
      const remote = data.data;
      const localTs = new Date(localState.updatedAt || 0).getTime();
      const remoteTs = new Date(data.updated_at || remote.updatedAt || 0).getTime();
      const localXp = Number(localState.xp || 0);
      const remoteXp = Number(remote.xp || 0);

      if (remoteXp > localXp || (remoteTs > localTs && remote.profile?.onboarded)) {
        this.onRemoteState?.(remote, false);
        this.setStatus('synced', 'Loaded latest from cloud');
      } else {
        await this.pushState(localState);
      }
    } catch (err) {
      const msg = String(err?.message || 'Sync failed');
      if (msg.toLowerCase().includes('permission denied')) {
        this.setStatus('failed', 'Database permission missing — run supabase_schema.sql in Supabase SQL Editor once.');
      } else {
        this.setStatus('failed', msg);
      }
    }
  }

  subscribeRealtime() {
    if (!this.client || !this.user || this.channel) return;
    this.channel = this.client
      .channel(`sopan-sync-${this.user.id}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'sopan_progress', filter: `user_id=eq.${this.user.id}`
      }, (payload) => {
        const remote = payload.new?.data;
        if (remote?.updatedAt) {
          this.onRemoteState?.(remote, true);
          this.setStatus('synced', 'Synced');
        }
      })
      .subscribe();
  }

  unsubscribeRealtime() {
    if (this.channel && this.client) {
      try { this.client.removeChannel(this.channel); } catch {}
    }
    this.channel = null;
  }

  async fetchLeaderboard() {
    if (!this.client || !navigator.onLine) return [];
    try {
      let res = await this.client
        .from('sopan_profiles')
        .select('user_id, nickname, avatar_photo, exam_name, state, district, xp, streak, rank_name, active_banner, study_seconds')
        .order('xp', { ascending: false })
        .limit(500);
      if (res.error) {
        res = await this.client
          .from('sopan_profiles')
          .select('user_id, nickname, avatar_photo, exam_name, state, district, xp, streak, rank_name, active_banner')
          .order('xp', { ascending: false })
          .limit(500);
      }
      return res.error ? [] : (res.data || []);
    } catch {
      return [];
    }
  }

  async submitFeedback({ senderName, examName, category, message }) {
    if (!this.client || !navigator.onLine) {
      throw new Error('You must be online to send feedback.');
    }
    const { error } = await this.client
      .from('sopan_feedback')
      .insert({
        user_id: this.user?.id || null,
        sender_name: senderName || 'Anonymous',
        exam_name: examName || 'General',
        category: category || 'Feedback',
        message
      });
    if (error) throw error;
    return true;
  }

  async deleteAccountData() {
    if (!this.client || !this.user) return;
    const uid = this.user.id;
    await this.client.from('sopan_progress').delete().eq('user_id', uid);
    await this.client.from('sopan_profiles').delete().eq('user_id', uid);
    await this.signOut();
  }
}
