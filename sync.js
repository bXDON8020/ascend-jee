// ASCEND Cloud Sync Engine (Supabase JS v2 + Google OAuth + public.jee_quest_progress)
// Uses ONLY the public anon/publishable key. Never stores service_role keys.

import { loadCloudConfig, saveCloudConfig } from './storage.js';

export class CloudSyncManager {
  constructor({ onStatusChange, onRemoteState, onAuthChange, onConflict }) {
    this.onStatusChange = onStatusChange;
    this.onRemoteState = onRemoteState;
    this.onAuthChange = onAuthChange;
    this.onConflict = onConflict;
    this.client = null;
    this.user = null;
    this.channel = null;
    this.status = 'local'; // 'local' | 'pending' | 'synced' | 'failed'
    this.lastError = '';
    this.pushTimer = null;
  }

  setStatus(status, err = '') {
    this.status = status;
    this.lastError = err;
    this.onStatusChange?.(status, err);
  }

  getConfig() {
    return loadCloudConfig();
  }

  async init(currentLocalState) {
    const cfg = loadCloudConfig();
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase) {
      this.setStatus('local', !window.supabase ? 'Offline / Supabase SDK not loaded' : 'Add anon key to enable cloud sync');
      return;
    }

    try {
      this.client = window.supabase.createClient(cfg.supabaseUrl.trim(), cfg.supabaseAnonKey.trim(), {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });

      const { data: { session } } = await this.client.auth.getSession();
      this.user = session?.user || null;
      this.onAuthChange?.(this.user);

      this.client.auth.onAuthStateChange(async (_event, sess) => {
        this.user = sess?.user || null;
        this.onAuthChange?.(this.user);
        if (this.user) {
          await this.syncNow(currentLocalState, true);
          this.subscribeRealtime();
        } else {
          this.unsubscribeRealtime();
          this.setStatus('local');
        }
      });

      if (this.user) {
        await this.syncNow(currentLocalState, true);
        this.subscribeRealtime();
      } else {
        this.setStatus('local');
      }
    } catch (e) {
      this.setStatus('failed', e.message || 'Cloud init failed');
    }
  }

  async saveConfigAndReconnect(url, anonKey, currentLocalState) {
    if (anonKey.includes('service_role')) {
      throw new Error('Never paste a service_role secret key! Use only the public anon/publishable key.');
    }
    saveCloudConfig({ supabaseUrl: url.trim(), supabaseAnonKey: anonKey.trim() });
    this.unsubscribeRealtime();
    await this.init(currentLocalState);
  }

  async signInWithGoogle() {
    if (!this.client) throw new Error('Save your Supabase URL and public anon key first.');
    const redirectTo = window.location.origin + window.location.pathname;
    const { error } = await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo }
    });
    if (error) throw error;
  }

  async signOut() {
    if (!this.client) return;
    this.unsubscribeRealtime();
    await this.client.auth.signOut();
    this.user = null;
    this.onAuthChange?.(null);
    this.setStatus('local');
  }

  schedulePush(state) {
    if (!this.client || !this.user) {
      this.setStatus('local');
      return;
    }
    if (!navigator.onLine) {
      this.setStatus('pending', 'Offline — will sync automatically when reconnected');
      return;
    }
    this.setStatus('pending', 'Syncing...');
    clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => this.pushState(state), 900);
  }

  async pushState(state) {
    if (!this.client || !this.user) return;
    if (!navigator.onLine) {
      this.setStatus('pending', 'Offline — queued for sync');
      return;
    }
    try {
      const payload = {
        user_id: this.user.id,
        data: state,
        updated_at: state.updatedAt || new Date().toISOString()
      };
      const { error } = await this.client
        .from('jee_quest_progress')
        .upsert(payload, { onConflict: 'user_id' });
      if (error) throw error;
      this.setStatus('synced', `Synced at ${new Date().toLocaleTimeString()}`);
    } catch (e) {
      this.setStatus('failed', e.message || 'Upload failed');
    }
  }

  async syncNow(localState, isInitial = false) {
    if (!this.client || !this.user) {
      this.setStatus('local');
      return;
    }
    if (!navigator.onLine) {
      this.setStatus('pending', 'Offline — saved locally');
      return;
    }
    this.setStatus('pending', 'Checking cloud...');
    try {
      const { data, error } = await this.client
        .from('jee_quest_progress')
        .select('data, updated_at')
        .eq('user_id', this.user.id)
        .maybeSingle();

      if (error) throw error;

      // Case 1: Cloud row is empty -> push local state
      if (!data || !data.data || Object.keys(data.data).length === 0) {
        await this.pushState(localState);
        return;
      }

      const remoteState = data.data;
      const localHasActivity = (localState.xp || 0) > 0 || (localState.exercises?.length || 0) > 0 || (localState.mockTests?.length || 0) > 0 || Object.keys(localState.lectures || {}).length > 0;
      const remoteHasActivity = (remoteState.xp || 0) > 0 || (remoteState.exercises?.length || 0) > 0 || (remoteState.mockTests?.length || 0) > 0 || Object.keys(remoteState.lectures || {}).length > 0;

      // Case 2: Local is fresh/empty and cloud has data -> adopt cloud immediately
      if (!localHasActivity && remoteHasActivity) {
        this.onRemoteState?.(remoteState);
        this.setStatus('synced', 'Loaded from cloud');
        return;
      }

      const localTs = new Date(localState.updatedAt || 0).getTime();
      const remoteTs = new Date(data.updated_at || remoteState.updatedAt || 0).getTime();

      if (Math.abs(remoteTs - localTs) < 2000) {
        this.setStatus('synced', 'Up to date');
        return;
      }

      // Case 3: Initial sign-in when BOTH local and cloud have different progress -> ask user safely
      if (isInitial && localHasActivity && remoteHasActivity && localTs !== remoteTs) {
        this.onConflict?.(localState, remoteState);
        return;
      }

      if (remoteTs > localTs) {
        this.onRemoteState?.(remoteState);
        this.setStatus('synced', 'Updated from cloud');
      } else {
        await this.pushState(localState);
      }
    } catch (e) {
      this.setStatus('failed', e.message || 'Sync error');
    }
  }

  subscribeRealtime() {
    if (!this.client || !this.user || this.channel) return;
    this.channel = this.client
      .channel('ascend-progress-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'jee_quest_progress', filter: `user_id=eq.${this.user.id}` },
        (payload) => {
          if (payload.new && payload.new.data) {
            this.onRemoteState?.(payload.new.data, true);
            this.setStatus('synced', 'Live synced');
          }
        }
      )
      .subscribe();
  }

  unsubscribeRealtime() {
    if (this.channel && this.client) {
      this.client.removeChannel(this.channel);
      this.channel = null;
    }
  }
}
