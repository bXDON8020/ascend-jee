// SOPAN Cloud Sync — compatible with the current app.js interface.
// Supabase URL and public anon/publishable key are stored locally by storage.js.
// Never place a Supabase service_role key in a browser application.

import { loadCloudConfig, saveCloudConfig } from './storage.js';

function clone(value) {
  try { return structuredClone(value); }
  catch { return JSON.parse(JSON.stringify(value)); }
}

function totalStudySeconds(state = {}) {
  const lectures = Object.values(state.lectures || {}).reduce((sum, item) => sum + Number(item?.watchedSec || 0), 0);
  const practice = (state.exercises || []).reduce((sum, session) =>
    sum + (session.questions || []).reduce((qSum, q) => qSum + Number(q?.solveSec || 0), 0), 0);
  const mocks = (state.mockTests || []).reduce((sum, test) => sum + Number(test?.timeMin || 0) * 60, 0);
  const focus = (state.focusSessions || []).reduce((sum, session) => sum + Number(session?.sec || 0), 0);
  return Math.max(0, Math.round(lectures + practice + mocks + focus));
}

async function ensureSupabaseSdk() {
  if (window.supabase?.createClient) return;
  const existing = document.querySelector('script[data-sopan-supabase-sdk]');
  if (existing) existing.remove(); // a previous failed request must not block a retry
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
  if (!window.supabase?.createClient) throw new Error('Supabase SDK loaded but the client API was unavailable.');
}

function rankForXp(xp = 0) {
  const tiers = [
    [3800, 'Immortal Grandmaster'], [3200, 'Eclipse Overlord'],
    [2700, 'Apex Sovereign'], [2250, 'Phantom Striker'],
    [1850, 'Obsidian Sentinel'], [1500, 'Shadow Tactician'],
    [1200, 'Steel Vanguard'], [0, 'Iron Initiate']
  ];
  return tiers.find(([min]) => Number(xp) >= min)?.[1] || 'Iron Initiate';
}

export class CloudSyncManager {
  constructor({ onStatusChange, onRemoteState, onAuthChange, onConflict } = {}) {
    this.onStatusChange = onStatusChange;
    this.onRemoteState = onRemoteState;
    this.onAuthChange = onAuthChange;
    this.onConflict = onConflict;
    this.client = null;
    this.user = null;
    this.channel = null;
    this.authSubscription = null;
    this.status = 'local';
    this.lastError = '';
    this.pushTimer = null;
    this.config = loadCloudConfig();
  }

  getConfig() {
    return { ...this.config };
  }

  setStatus(status, message = '') {
    this.status = status;
    this.lastError = message;
    this.onStatusChange?.(status, message);
  }

  async saveConfigAndReconnect(url, key, state) {
    const supabaseUrl = String(url || '').trim().replace(/\/$/, '');
    const supabaseAnonKey = String(key || '').trim();
    if (!/^https:\/\/[\w.-]+/.test(supabaseUrl)) {
      throw new Error('Enter a valid HTTPS Supabase project URL.');
    }
    if (!supabaseAnonKey) {
      throw new Error('Enter the Supabase anon/publishable key. Do not use the service_role key.');
    }
    this.config = { supabaseUrl, supabaseAnonKey };
    saveCloudConfig(this.config);
    await this.disconnectClient();
    return this.init(state);
  }

  async disconnectClient() {
    clearTimeout(this.pushTimer);
    if (this.channel && this.client) {
      try { await this.client.removeChannel(this.channel); } catch {}
    }
    this.channel = null;
    if (this.authSubscription?.unsubscribe) {
      try { this.authSubscription.unsubscribe(); } catch {}
    }
    this.authSubscription = null;
    this.client = null;
    this.user = null;
  }

  async init(state) {
    this.config = loadCloudConfig();
    const { supabaseUrl, supabaseAnonKey } = this.config;
    if (!supabaseUrl || !supabaseAnonKey) {
      this.setStatus('local', 'Local mode — add Supabase credentials to enable Google sign-in and cloud sync.');
      this.onAuthChange?.(null);
      return;
    }
    try {
      await ensureSupabaseSdk();
      this.client = window.supabase.createClient(supabaseUrl, supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
      const { data, error } = await this.client.auth.getSession();
      if (error) throw error;
      this.user = data?.session?.user || null;
      this.onAuthChange?.(this.user);

      const { data: listener } = this.client.auth.onAuthStateChange(async (_event, session) => {
        this.user = session?.user || null;
        this.onAuthChange?.(this.user);
        if (this.user) {
          await this.autoSync(state);
          this.subscribeRealtime();
        } else {
          this.unsubscribeRealtime();
          this.setStatus('local', 'Signed out — progress remains saved on this device.');
        }
      });
      this.authSubscription = listener?.subscription || null;

      if (this.user) {
        await this.autoSync(state);
        this.subscribeRealtime();
      } else {
        this.setStatus('local', 'Ready for Google sign-in. Progress is saved locally.');
      }
    } catch (error) {
      this.onAuthChange?.(null);
      this.setStatus('failed', error?.message || 'Cloud connection failed.');
    }
  }

  async signInWithGoogle() {
    if (!this.client) {
      throw new Error('Cloud login is not configured. Add your Supabase URL and public anon/publishable key first.');
    }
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
    const { error } = await this.client.auth.signOut();
    if (error) throw error;
    this.user = null;
    this.onAuthChange?.(null);
    this.setStatus('local', 'Signed out — progress remains saved on this device.');
  }

  schedulePush(state) {
    if (!this.client || !this.user) {
      this.setStatus('local', 'Saved on this device. Sign in to enable cloud sync.');
      return;
    }
    if (!navigator.onLine) {
      this.setStatus('pending', 'Offline — changes will sync when connection returns.');
      return;
    }
    const snapshot = clone(state);
    this.setStatus('pending', 'Saving to cloud…');
    clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => this.pushState(snapshot), 700);
  }

  async pushState(state) {
    if (!this.client || !this.user) return;
    if (!navigator.onLine) {
      this.setStatus('pending', 'Offline — changes will sync when connection returns.');
      return;
    }
    try {
      const snapshot = clone(state);
      const now = snapshot.updatedAt || new Date().toISOString();
      const { error: progressError } = await this.client
        .from('sopan_progress')
        .upsert({ user_id: this.user.id, data: snapshot, updated_at: now }, { onConflict: 'user_id' });
      if (progressError) throw progressError;

      const profile = snapshot.profile || {};
      const payload = {
        user_id: this.user.id,
        nickname: profile.name || 'Aspirant',
        avatar: snapshot.store?.equippedAvatar || '🎯',
        avatar_photo: (profile.avatarPhoto || '').slice(0, 60000),
        exam_id: profile.examId || 'jee-main',
        exam_name: profile.examName || 'JEE Main',
        state: profile.state || 'All India',
        district: profile.district || 'General',
        xp: Number(snapshot.xp || 0),
        coins: Number(snapshot.coins || 0),
        streak: Number(snapshot.streak || 0),
        rank_name: rankForXp(snapshot.xp || 0),
        active_banner: profile.activeBanner || 'emerald',
        study_seconds: totalStudySeconds(snapshot),
        updated_at: now
      };
      const { error: profileError } = await this.client
        .from('sopan_profiles')
        .upsert(payload, { onConflict: 'user_id' });
      if (profileError) throw profileError;
      this.setStatus('synced', 'Cloud sync complete.');
    } catch (error) {
      this.setStatus('failed', error?.message || 'Could not sync progress.');
    }
  }

  async autoSync(localState) {
    if (!this.client || !this.user || !navigator.onLine || !localState) return;
    this.setStatus('pending', 'Checking cloud progress…');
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
      const localTime = new Date(localState.updatedAt || 0).getTime();
      const cloudTime = new Date(data.updated_at || data.data.updatedAt || 0).getTime();
      if (cloudTime > localTime) {
        this.onRemoteState?.(data.data, false);
        this.setStatus('synced', 'Loaded the latest cloud progress.');
      } else {
        await this.pushState(localState);
      }
    } catch (error) {
      this.setStatus('failed', error?.message || 'Could not load cloud progress.');
    }
  }

  async syncNow(state) {
    if (!this.client || !this.user) {
      this.setStatus('local', 'Sign in to sync this device.');
      return;
    }
    await this.pushState(state);
  }

  subscribeRealtime() {
    if (!this.client || !this.user || this.channel) return;
    this.channel = this.client
      .channel(`sopan-progress-${this.user.id}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'sopan_progress', filter: `user_id=eq.${this.user.id}`
      }, (payload) => {
        const remote = payload.new?.data;
        if (remote && remote.updatedAt) {
          this.onRemoteState?.(remote, true);
          this.setStatus('synced', 'Received an update from another signed-in device.');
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
      let result = await this.client.from('sopan_profiles')
        .select('user_id, nickname, avatar, exam_name, state, district, xp, streak, rank_name, study_seconds')
        .order('xp', { ascending: false }).limit(500);
      // Backward compatibility when the optional study_seconds migration has not run yet.
      if (result.error) {
        result = await this.client.from('sopan_profiles')
          .select('user_id, nickname, avatar, exam_name, state, district, xp, streak, rank_name')
          .order('xp', { ascending: false }).limit(500);
      }
      if (result.error) return [];
      return result.data || [];
    } catch { return []; }
  }

  async deleteAccountData() {
    if (!this.client || !this.user) return;
    const userId = this.user.id;
    const { error } = await this.client.from('sopan_progress').delete().eq('user_id', userId);
    if (error) throw error;
    const { error: profileError } = await this.client.from('sopan_profiles').delete().eq('user_id', userId);
    if (profileError) throw profileError;
    await this.signOut();
  }
}
