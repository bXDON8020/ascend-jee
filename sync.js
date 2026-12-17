// SOPAN v13 (Complete) Silent Real-Time Cloud Engine
// Hardened OAuth (Normalized PWA redirectTo + Explicit PKCE exchangeCodeForSession fallback + Init/Sync Mutex),
// User-Scoped 3-Way Merge, Friends, Challenges, Co-op, Referrals, Cloud Undo Fallback & Edge Account Deletion

import { getLevelInfo } from './data.js?v=14';
import {
  threeWayMergeState, loadSyncBaseSnapshot, saveSyncBaseSnapshot, clearSyncBaseSnapshot,
  getLastSignedInUid, setLastSignedInUid,
  saveCloudUndoFallback, loadCloudUndoFallback, createFreshState
} from './storage.js?v=14';

const SUPABASE_URL = 'https://gsrvnhfievcdrvccooqc.supabase.co';
const SUPABASE_PUBLIC_KEY = 'sb_publishable_Xyi8G9LZGKoIdYX0iC4log_C-jtrzV-';

function clone(value) {
  try { return structuredClone(value); }
  catch { return JSON.parse(JSON.stringify(value)); }
}

// Always normalize redirectTo so both /ascend-jee/ and /ascend-jee/index.html (installed PWA) match Supabase Redirect URLs
function getCleanRedirectUrl() {
  const cleanPath = window.location.pathname.replace(/\/index\.html$/i, '/');
  return window.location.origin + (cleanPath.endsWith('/') ? cleanPath : cleanPath + '/');
}

export function computePublicStatsSummary(state = {}) {
  const lecSec = Object.values(state.lectures || {}).reduce((s, l) => s + Number(l?.watchedSec || 0), 0);
  const allQ = (state.exercises || []).flatMap((ex) => ex.questions || []);
  const pracSec = allQ.reduce((s, q) => s + Number(q?.solveSec || 0), 0);
  const correct = allQ.filter((q) => q.result === 'correct').length;
  const wrong = allQ.filter((q) => q.result === 'incorrect').length;
  const accuracy = (correct + wrong) ? Math.round((correct / (correct + wrong)) * 100) : 0;
  const mockSec = (state.mockTests || []).reduce((s, m) => s + Number(m?.timeMin || 0) * 60, 0);
  const focusSec = (state.focusSessions || []).reduce((s, f) => s + Number(f?.sec || 0), 0);
  const bestMock = state.mockTests?.length ? Math.max(...state.mockTests.map((m) => Number(m.score || 0))) : null;
  const chaptersDone = Object.values(state.chapterSteps || {}).filter((s) => s?.completed).length;
  const revisionsDone = Object.values(state.revisions || {}).reduce((s, r) => s + (r?.history?.length || 0), 0);

  return {
    totalSec: Math.max(0, Math.round(lecSec + pracSec + mockSec + focusSec)),
    lecSec: Math.round(lecSec),
    pracSec: Math.round(pracSec),
    mockSec: Math.round(mockSec),
    focusSec: Math.round(focusSec),
    totalQ: allQ.length,
    accuracy,
    mocksCount: (state.mockTests || []).length,
    bestMock,
    chaptersDone,
    revisionsDone
  };
}

function rankForXp(xp = 0) {
  const tiers = [
    [15000, 'Legend 3'],       [14750, 'Legend 2'],       [14500, 'Legend 1'],
    [14150, 'Grandmaster 3'],  [13750, 'Grandmaster 2'],  [13300, 'Grandmaster 1'],
    [12800, 'Elite Master 3'], [12250, 'Elite Master 2'], [11700, 'Elite Master 1'],
    [11100, 'Master 3'],       [10450, 'Master 2'],       [9800,  'Master 1'],
    [9150,  'Diamond 3'],      [8500,  'Diamond 2'],      [7850,  'Diamond 1'],
    [7200,  'Platinum 3'],     [6550,  'Platinum 2'],     [5900,  'Platinum 1'],
    [5300,  'Gold 3'],         [4700,  'Gold 2'],         [4100,  'Gold 1'],
    [3550,  'Silver 3'],       [3000,  'Silver 2'],       [2500,  'Silver 1'],
    [2000,  'Bronze 3'],       [1550,  'Bronze 2'],       [1100,  'Bronze 1'],
    [700,   'Iron 3'],         [350,   'Iron 2'],         [0,     'Iron 1']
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
  constructor({ onStatusChange, onRemoteState, onAuthChange, onSocialUpdate } = {}) {
    this.onStatusChange = onStatusChange;
    this.onRemoteState = onRemoteState;
    this.onAuthChange = onAuthChange;
    this.onSocialUpdate = onSocialUpdate;
    this.client = null;
    this.user = null;
    this.channel = null;
    this.authSub = null;
    this.initPromise = null;
    this.syncInFlight = null;
    this.status = 'local';
    this.lastError = '';
    this.pushTimer = null;
    this.pollTimer = null;
    this.isPushing = false;
    this.hasPendingLocalWrite = false;
    this.lastSyncMs = 0;
    this.getStateFn = null;
    this.getStreakFn = null;
  }

  setStatus(status, message = '') {
    this.status = status;
    this.lastError = message;
    this.onStatusChange?.(status, message);
  }

  init(getStateFn, getStreakFn) {
    this.getStateFn = getStateFn;
    this.getStreakFn = getStreakFn;
    if (this.initPromise) return this.initPromise;
    this.initPromise = this._doInit().finally(() => {
      if (!this.client) this.initPromise = null;
    });
    return this.initPromise;
  }

  async _doInit() {
    if (!navigator.onLine) {
      this.setStatus('local', 'Offline');
      this.onAuthChange?.(null);
      return;
    }
    try {
      await ensureSupabaseSdk();
      this.client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });

      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
      const oauthCode = searchParams.get('code');
      const isOAuthCallback = Boolean(oauthCode || hashParams.has('access_token'));
      const oauthErr = searchParams.get('error_description') || hashParams.get('error_description') || searchParams.get('error') || hashParams.get('error');
      if (oauthErr) {
        try { window.history.replaceState({}, document.title, window.location.origin + window.location.pathname); } catch {}
        throw new Error(`Google Sign-In failed: ${oauthErr}`);
      }

      let { data, error } = await this.client.auth.getSession();
      if (error) throw error;
      this.user = data?.session?.user || null;

      // Explicit PKCE fallback if Supabase auto-detection hasn't consumed ?code= yet
      if (!this.user && oauthCode && typeof this.client.auth.exchangeCodeForSession === 'function') {
        try {
          const exRes = await this.client.auth.exchangeCodeForSession(oauthCode);
          if (exRes?.data?.session?.user) this.user = exRes.data.session.user;
        } catch {}
      }

      // Final short settle window for hash/PKCE callback
      if (!this.user && isOAuthCallback) {
        this.user = await new Promise((resolve) => {
          let done = false;
          const timer = setTimeout(() => { if (!done) { done = true; resolve(null); } }, 2200);
          const { data: tmp } = this.client.auth.onAuthStateChange((_ev, sess) => {
            if (sess?.user && !done) {
              done = true;
              clearTimeout(timer);
              try { tmp?.subscription?.unsubscribe(); } catch {}
              resolve(sess.user);
            }
          });
        });
      }

      if (isOAuthCallback) {
        try { window.history.replaceState({}, document.title, window.location.origin + window.location.pathname); } catch {}
      }

      this.onAuthChange?.(this.user);

      // Register auth listener AFTER initial session resolution so INITIAL_SESSION never double-triggers autoSync
      let initialUserResolved = this.user?.id || null;
      const { data: listener } = this.client.auth.onAuthStateChange(async (event, session) => {
        const nextUid = session?.user?.id || null;
        this.user = session?.user || null;
        this.onAuthChange?.(this.user);
        if (this.user) {
          const isNewSignIn = event === 'SIGNED_IN' && nextUid !== initialUserResolved;
          initialUserResolved = nextUid;
          if (isNewSignIn) {
            await this.autoSync(this.getStateFn?.());
          }
          this.subscribeRealtime();
          this.startPeriodicSync();
        } else {
          initialUserResolved = null;
          this.unsubscribeRealtime();
          this.stopPeriodicSync();
          this.setStatus('local', 'Signed out');
        }
      });
      this.authSub = listener?.subscription || null;

      if (this.user) {
        await this.autoSync(this.getStateFn?.());
        this.subscribeRealtime();
        this.startPeriodicSync();
      } else {
        this.setStatus('local', 'Local mode');
      }
    } catch (err) {
      this.onAuthChange?.(null);
      this.setStatus('failed', err?.message || 'Cloud unavailable');
    }
  }

  startPeriodicSync() {
    this.stopPeriodicSync();
    this.pollTimer = setInterval(() => {
      if (!document.hidden && navigator.onLine && this.user && !this.isPushing && !this.hasPendingLocalWrite) {
        this.autoSync(this.getStateFn?.(), true);
      }
    }, 18000);
  }

  stopPeriodicSync() {
    clearInterval(this.pollTimer);
    this.pollTimer = null;
  }

  async signInWithGoogle() {
    if (!this.client) await this.init(this.getStateFn, this.getStreakFn);
    if (!this.client) throw new Error('Connect to the internet to sign in with Google.');
    const redirectTo = getCleanRedirectUrl();
    const { error } = await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, queryParams: { prompt: 'select_account' } }
    });
    if (error) throw error;
  }

  async signOut() {
    clearTimeout(this.pushTimer);
    this.pushTimer = null;
    this.hasPendingLocalWrite = false;
    this.unsubscribeRealtime();
    this.stopPeriodicSync();
    await clearSyncBaseSnapshot();
    if (this.client) {
      try {
        // Race remote signOut against 2s timeout + local scope so Sign-Out NEVER hangs even on flaky connections
        await Promise.race([
          this.client.auth.signOut({ scope: 'local' }),
          new Promise((res) => setTimeout(res, 2000))
        ]);
      } catch {}
    }
    this.user = null;
    this.onAuthChange?.(null);
    this.setStatus('local', 'Signed out');
  }

  schedulePush(state, immediate = false) {
    if (!this.client || !this.user) {
      this.setStatus('local', 'Saved locally');
      return;
    }
    this.hasPendingLocalWrite = true;
    if (!navigator.onLine) {
      this.setStatus('pending', 'Offline');
      return;
    }
    const snapshot = clone(state);
    this.setStatus('pending', 'Syncing...');
    clearTimeout(this.pushTimer);
    if (immediate) {
      this.pushState(snapshot);
    } else {
      this.pushTimer = setTimeout(() => this.pushState(snapshot), 400);
    }
  }

  async reportRewardEvent(eventId, eventType, eloDelta, coinDelta, levelXpDelta) {
    if (!this.client || !this.user || !navigator.onLine) return;
    try {
      await this.client.rpc('award_study_event', {
        p_event_id: String(eventId || `ev-${Date.now()}`).slice(0, 120),
        p_event_type: String(eventType || 'study').slice(0, 60),
        p_elo_delta: Math.round(Number(eloDelta) || 0),
        p_coin_delta: Math.round(Number(coinDelta) || 0),
        p_level_xp_delta: Math.round(Number(levelXpDelta) || 0)
      });
    } catch {}
  }

  async pushState(state) {
    if (!this.client || !this.user || !navigator.onLine) return false;
    this.isPushing = true;
    try {
      const snapshot = clone(state);
      const now = snapshot.updatedAt || new Date().toISOString();

      const { error: progErr } = await this.client
        .from('sopan_progress')
        .upsert({ user_id: this.user.id, data: snapshot, updated_at: now }, { onConflict: 'user_id' });
      if (progErr) throw progErr;

      const prof = snapshot.profile || {};
      const streak = typeof this.getStreakFn === 'function' ? Number(this.getStreakFn() || 0) : 0;
      const lvlInfo = getLevelInfo(snapshot.playerXp || 0);
      const statsSummary = computePublicStatsSummary(snapshot);

      const payload = {
        user_id: this.user.id,
        nickname: prof.name || 'Aspirant',
        college_name: prof.collegeName || '',
        referral_code: prof.referralCode || '',
        avatar: '',
        avatar_photo: (prof.avatarPhoto || '').slice(0, 60000),
        exam_id: prof.examId || 'jee-main',
        exam_name: prof.examName || 'JEE Main',
        state: prof.state || 'Tripura',
        district: prof.district || 'North Tripura',
        xp: Number(snapshot.xp || 500),
        level: lvlInfo.level,
        player_xp: lvlInfo.playerXp,
        coins: Number(snapshot.coins || 0),
        streak,
        study_seconds: statsSummary.totalSec,
        rank_name: rankForXp(snapshot.xp || 500),
        active_banner: snapshot.store?.equippedBanner || 'bn-1',
        stats_summary: statsSummary,
        updated_at: now
      };

      let { error: profErr } = await this.client
        .from('sopan_profiles')
        .upsert(payload, { onConflict: 'user_id' });

      if (profErr && /column|college_name|referral_code|stats_summary|player_xp|level|study_seconds/i.test(String(profErr.message || ''))) {
        const legacyPayload = {
          user_id: payload.user_id, nickname: payload.nickname, avatar: '',
          avatar_photo: payload.avatar_photo, exam_id: payload.exam_id, exam_name: payload.exam_name,
          state: payload.state, district: payload.district, xp: payload.xp, coins: payload.coins,
          streak: payload.streak, rank_name: payload.rank_name, active_banner: payload.active_banner,
          updated_at: payload.updated_at
        };
        const retry = await this.client.from('sopan_profiles').upsert(legacyPayload, { onConflict: 'user_id' });
        profErr = retry.error;
      }
      if (profErr) throw profErr;

      await saveSyncBaseSnapshot(snapshot, this.user.id);
      setLastSignedInUid(this.user.id);
      this.hasPendingLocalWrite = false;
      this.lastSyncMs = Date.now();
      this.setStatus('synced', 'Synced');
      return true;
    } catch (err) {
      const msg = String(err?.message || 'Sync error');
      if (msg.toLowerCase().includes('permission denied')) {
        this.setStatus('failed', 'Run supabase_schema.sql in Supabase SQL Editor once to enable sync.');
      } else {
        this.setStatus('failed', msg);
      }
      return false;
    } finally {
      this.isPushing = false;
    }
  }

  autoSync(localState, silent = false) {
    if (this.syncInFlight) return this.syncInFlight;
    this.syncInFlight = this._doAutoSync(localState, silent).finally(() => {
      this.syncInFlight = null;
    });
    return this.syncInFlight;
  }

  async _doAutoSync(localState, silent = false) {
    if (!this.client || !this.user || !navigator.onLine || !localState) return;
    if (!silent) this.setStatus('pending', 'Syncing...');
    try {
      const { data, error } = await this.client
        .from('sopan_progress')
        .select('data, updated_at')
        .eq('user_id', this.user.id)
        .maybeSingle();
      if (error) throw error;

      const prevUid = getLastSignedInUid();
      const switchedAccount = Boolean(prevUid && prevUid !== this.user.id);

      if (!data?.data || !Object.keys(data.data).length) {
        if (switchedAccount) {
          const fresh = createFreshState();
          setLastSignedInUid(this.user.id);
          await this.onRemoteState?.(fresh, { isBrandNewSwitch: true });
          await this.pushState(this.getStateFn?.() || fresh);
        } else {
          await this.pushState(localState);
        }
        return;
      }

      const remote = data.data;
      if (switchedAccount) {
        await saveSyncBaseSnapshot(remote, this.user.id);
        setLastSignedInUid(this.user.id);
        await this.onRemoteState?.(remote, { isBrandNewSwitch: false });
        this.setStatus('synced', 'Synced');
        return;
      }

      const localTs = new Date(localState.updatedAt || 0).getTime();
      const remoteTs = new Date(data.updated_at || remote.updatedAt || 0).getTime();

      if (silent && Math.abs(remoteTs - localTs) < 1200 && !this.hasPendingLocalWrite) {
        this.setStatus('synced', 'Synced');
        return;
      }

      const base = await loadSyncBaseSnapshot(this.user.id);
      const merged = threeWayMergeState(base, localState, remote);

      const changedLocally = JSON.stringify(merged) !== JSON.stringify(localState);
      const changedRemotely = JSON.stringify(merged) !== JSON.stringify(remote);

      if (changedLocally) {
        await this.onRemoteState?.(merged, { isBrandNewSwitch: false });
      }
      if (changedRemotely || !base || this.hasPendingLocalWrite) {
        await this.pushState(merged);
      } else {
        await saveSyncBaseSnapshot(merged, this.user.id);
        setLastSignedInUid(this.user.id);
        this.lastSyncMs = Date.now();
        this.setStatus('synced', 'Synced');
      }
    } catch (err) {
      const msg = String(err?.message || 'Sync failed');
      if (msg.toLowerCase().includes('permission denied')) {
        this.setStatus('failed', 'Run supabase_schema.sql in Supabase SQL Editor once to enable sync.');
      } else {
        this.setStatus('failed', msg);
      }
    }
  }

  async resetCloudData(currentState) {
    if (!this.client || !this.user || !navigator.onLine) {
      throw new Error('Sign in and connect to the internet to reset cloud data.');
    }
    const { data: existing } = await this.client
      .from('sopan_progress')
      .select('data')
      .eq('user_id', this.user.id)
      .maybeSingle();

    const undoBackup = existing?.data && Object.keys(existing.data).length ? existing.data : clone(currentState);
    await saveCloudUndoFallback(undoBackup);

    const fresh = createFreshState();
    fresh.profile.name = currentState.profile?.name || '';
    fresh.profile.avatarPhoto = currentState.profile?.avatarPhoto || '';
    fresh.profile.collegeName = currentState.profile?.collegeName || '';
    fresh.profile.onboarded = Boolean(currentState.profile?.onboarded);

    const now = new Date().toISOString();
    let { error } = await this.client
      .from('sopan_progress')
      .upsert({ user_id: this.user.id, data: fresh, undo_data: undoBackup, updated_at: now }, { onConflict: 'user_id' });

    if (error && String(error.message || '').includes('undo_data')) {
      const retry = await this.client
        .from('sopan_progress')
        .upsert({ user_id: this.user.id, data: fresh, updated_at: now }, { onConflict: 'user_id' });
      error = retry.error;
    }
    if (error) throw error;
    await this.pushState(fresh);
    return fresh;
  }

  async undoCloudData() {
    if (!this.client || !this.user || !navigator.onLine) {
      throw new Error('Sign in and connect to the internet to undo cloud data.');
    }
    let restored = null;
    try {
      const { data, error } = await this.client
        .from('sopan_progress')
        .select('undo_data')
        .eq('user_id', this.user.id)
        .maybeSingle();
      if (!error && data?.undo_data && Object.keys(data.undo_data).length) restored = clone(data.undo_data);
    } catch {}
    if (!restored) restored = await loadCloudUndoFallback();
    if (!restored) throw new Error('No cloud undo snapshot found.');
    restored.updatedAt = new Date().toISOString();
    await this.pushState(restored);
    return restored;
  }

  subscribeRealtime() {
    if (!this.client || !this.user || this.channel) return;
    this.channel = this.client
      .channel(`sopan-sync-${this.user.id}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'sopan_progress', filter: `user_id=eq.${this.user.id}`
      }, async (payload) => {
        if (this.isPushing || this.hasPendingLocalWrite) return;
        const remote = payload.new?.data;
        if (remote?.updatedAt) {
          const base = await loadSyncBaseSnapshot(this.user.id);
          const merged = threeWayMergeState(base, this.getStateFn?.(), remote);
          await saveSyncBaseSnapshot(merged, this.user.id);
          await this.onRemoteState?.(merged, { isBrandNewSwitch: false });
          this.setStatus('synced', 'Synced');
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sopan_friendships' }, () => { this.onSocialUpdate?.(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sopan_challenges' }, () => { this.onSocialUpdate?.(); })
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
        .select('user_id, nickname, college_name, referral_code, avatar_photo, exam_name, state, district, xp, level, player_xp, streak, rank_name, active_banner, study_seconds, stats_summary')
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
    } catch { return []; }
  }

  // ===== SOCIAL: FRIENDS, CHALLENGES, CO-OP & REFERRALS =====
  async searchProfiles(query = '') {
    if (!this.client || !navigator.onLine) return [];
    const q = String(query || '').trim();
    if (!q) return [];
    try {
      let res = await this.client
        .from('sopan_profiles')
        .select('user_id, nickname, college_name, referral_code, avatar_photo, exam_name, state, district, xp, level, streak, study_seconds, stats_summary')
        .or(`nickname.ilike.%${q}%,referral_code.ilike.%${q}%,college_name.ilike.%${q}%`)
        .limit(20);
      if (res.error) {
        res = await this.client
          .from('sopan_profiles')
          .select('user_id, nickname, avatar_photo, exam_name, state, district, xp, streak')
          .ilike('nickname', `%${q}%`)
          .limit(20);
      }
      return res.error ? [] : (res.data || []).filter((u) => u.user_id !== this.user?.id);
    } catch { return []; }
  }

  async fetchFriendships() {
    if (!this.client || !this.user || !navigator.onLine) return [];
    try {
      const { data, error } = await this.client
        .from('sopan_friendships')
        .select('*')
        .or(`requester_id.eq.${this.user.id},addressee_id.eq.${this.user.id}`)
        .order('updated_at', { ascending: false });
      return error ? [] : (data || []);
    } catch { return []; }
  }

  async sendFriendRequest(targetUserId, myName, targetName) {
    if (!this.client || !this.user) throw new Error('Sign in with Google to add online friends.');
    const { error } = await this.client
      .from('sopan_friendships')
      .upsert({
        requester_id: this.user.id,
        addressee_id: targetUserId,
        requester_name: myName || 'Aspirant',
        addressee_name: targetName || 'Friend',
        status: 'pending',
        updated_at: new Date().toISOString()
      }, { onConflict: 'requester_id,addressee_id' });
    if (error) throw error;
    return true;
  }

  async respondFriendRequest(friendshipId, status) {
    if (!this.client || !this.user) return false;
    const { error } = await this.client
      .from('sopan_friendships')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', friendshipId);
    if (error) throw error;
    return true;
  }

  async removeFriendship(friendshipId) {
    if (!this.client || !this.user) return false;
    const { error } = await this.client
      .from('sopan_friendships')
      .delete()
      .eq('id', friendshipId);
    if (error) throw error;
    return true;
  }

  async updateFriendshipCoop(friendshipId, patch) {
    if (!this.client || !this.user) return false;
    const { error } = await this.client
      .from('sopan_friendships')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', friendshipId);
    if (error) throw error;
    return true;
  }

  async fetchChallenges() {
    if (!this.client || !this.user || !navigator.onLine) return [];
    try {
      const { data, error } = await this.client
        .from('sopan_challenges')
        .select('*')
        .or(`challenger_id.eq.${this.user.id},opponent_id.eq.${this.user.id}`)
        .order('updated_at', { ascending: false })
        .limit(50);
      return error ? [] : (data || []);
    } catch { return []; }
  }

  async createPeerChallenge({ opponentId, opponentName, myName, type, title, targetValue, rewardCoins = 80 }) {
    if (!this.client || !this.user) throw new Error('Sign in with Google to send live challenges.');
    const { data, error } = await this.client
      .from('sopan_challenges')
      .insert({
        challenger_id: this.user.id,
        opponent_id: opponentId,
        challenger_name: myName || 'Aspirant',
        opponent_name: opponentName || 'Friend',
        challenge_type: type || 'questions',
        title,
        target_value: targetValue || 20,
        reward_coins: rewardCoins,
        status: 'pending'
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async updateChallengeRow(challengeId, patch) {
    if (!this.client || !this.user) return false;
    const { error } = await this.client
      .from('sopan_challenges')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', challengeId);
    if (error) throw error;
    return true;
  }

  async redeemReferralCode(code, myName) {
    if (!this.client || !this.user) throw new Error('Sign in with Google to redeem a referral code.');
    const clean = String(code || '').trim().toUpperCase();
    if (!clean) throw new Error('Enter a valid referral code.');
    const { error } = await this.client
      .from('sopan_referrals')
      .insert({ referrer_code: clean, referred_user_id: this.user.id, referred_name: myName || 'Aspirant' });
    if (error) {
      if (String(error.message || '').toLowerCase().includes('duplicate')) {
        throw new Error('You have already redeemed a referral code.');
      }
      throw error;
    }
    return true;
  }

  async fetchMyReferralCount(myCode) {
    if (!this.client || !myCode || !navigator.onLine) return 0;
    try {
      const { count, error } = await this.client
        .from('sopan_referrals')
        .select('id', { count: 'exact', head: true })
        .eq('referrer_code', myCode);
      return error ? 0 : (count || 0);
    } catch { return 0; }
  }

  async submitFeedback({ senderName, examName, category, message }) {
    if (!this.client || !navigator.onLine) throw new Error('You must be online to send feedback.');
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
    if (!this.client || !this.user) return { authDeleted: false };
    let authDeleted = false;
    try {
      const { data: sessData } = await this.client.auth.getSession();
      const token = sessData?.session?.access_token;
      if (token) {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/delete-account`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'apikey': SUPABASE_PUBLIC_KEY
          }
        });
        if (res.ok) authDeleted = true;
      }
    } catch {}

    if (!authDeleted) {
      const uid = this.user.id;
      try { await this.client.from('sopan_progress').delete().eq('user_id', uid); } catch {}
      try { await this.client.from('sopan_profiles').delete().eq('user_id', uid); } catch {}
    }
    await this.signOut();
    return { authDeleted };
  }
}
