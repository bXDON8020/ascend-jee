// SOPAN Seamless Public Cloud Engine (Supabase JS v2)
// Paste your public anon/publishable key below ONCE before deploying so public users never see any config prompt.

const SUPABASE_URL = 'https://gsrvnhfievcdrvccooqc.supabase.co';
const SUPABASE_PUBLIC_ANON_KEY = 'PASTE_YOUR_SUPABASE_PUBLIC_ANON_KEY_HERE';

export class CloudSyncManager {
  constructor({ onStatusChange, onRemoteState, onAuthChange }) {
    this.onStatusChange = onStatusChange;
    this.onRemoteState = onRemoteState;
    this.onAuthChange = onAuthChange;
    this.client = null;
    this.user = null;
    this.channel = null;
    this.status = 'local'; // 'local' | 'pending' | 'synced' | 'failed'
    this.lastError = '';
    this.pushTimer = null;
    this.isConfigured = Boolean(
      SUPABASE_URL &&
      SUPABASE_PUBLIC_ANON_KEY &&
      !SUPABASE_PUBLIC_ANON_KEY.includes('PASTE_YOUR')
    );
  }

  setStatus(status, err = '') {
    this.status = status;
    this.lastError = err;
    this.onStatusChange?.(status, err);
  }

  async init(getStateFn) {
    this.getStateFn = getStateFn;
    if (!this.isConfigured || !window.supabase) {
      this.setStatus('local', !this.isConfigured ? 'Offline / Local Mode' : 'Offline');
      return;
    }
    try {
      this.client = window.supabase.createClient(SUPABASE_URL.trim(), SUPABASE_PUBLIC_ANON_KEY.trim(), {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });

      const { data: { session } } = await this.client.auth.getSession();
      this.user = session?.user || null;
      this.onAuthChange?.(this.user);

      this.client.auth.onAuthStateChange(async (_event, sess) => {
        this.user = sess?.user || null;
        this.onAuthChange?.(this.user);
        if (this.user) {
          await this.autoSync(this.getStateFn?.());
          this.subscribeRealtime();
        } else {
          this.unsubscribeRealtime();
          this.setStatus('local');
        }
      });

      if (this.user) {
        await this.autoSync(this.getStateFn?.());
        this.subscribeRealtime();
      }
    } catch (e) {
      this.setStatus('failed', e.message || 'Cloud unavailable');
    }
  }

  async signInWithGoogle() {
    if (!this.client) throw new Error('Cloud login is not active yet. Add your public Supabase anon key in sync.js.');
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
    this.setStatus('local');
  }

  async deleteAccountData() {
    if (!this.client || !this.user) return;
    await this.client.from('sopan_feed_posts').delete().eq('user_id', this.user.id);
    await this.client.from('sopan_progress').delete().eq('user_id', this.user.id);
    await this.client.from('sopan_profiles').delete().eq('user_id', this.user.id);
    await this.signOut();
  }

  schedulePush(state, rankName = 'Initiate', streak = 0) {
    if (!this.client || !this.user) {
      this.setStatus('local');
      return;
    }
    if (!navigator.onLine) {
      this.setStatus('pending', 'Offline — will auto-sync');
      return;
    }
    this.setStatus('pending', 'Saving...');
    clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => this.pushState(state, rankName, streak), 800);
  }

  async pushState(state, rankName = 'Initiate', streak = 0) {
    if (!this.client || !this.user || !navigator.onLine) return;
    try {
      const now = state.updatedAt || new Date().toISOString();
      const { error: err1 } = await this.client
        .from('sopan_progress')
        .upsert({ user_id: this.user.id, data: state, updated_at: now }, { onConflict: 'user_id' });
      if (err1) throw err1;

      await this.client
        .from('sopan_profiles')
        .upsert({
          user_id: this.user.id,
          nickname: state.profile?.nickname || 'Aspirant',
          avatar: state.profile?.avatar || '🎯',
          avatar_photo: (state.profile?.avatarPhoto || '').slice(0, 60000),
          exam_id: state.profile?.examId || 'jee-main',
          exam_name: state.profile?.examName || 'JEE Main',
          state: state.profile?.state || 'All India',
          district: state.profile?.district || 'General',
          xp: state.xp || 0,
          coins: state.coins || 0,
          streak: streak || 0,
          rank_name: rankName,
          active_banner: state.profile?.activeBanner || 'emerald',
          updated_at: now
        }, { onConflict: 'user_id' });

      this.setStatus('synced', 'Cloud synced');
    } catch (e) {
      this.setStatus('failed', e.message || 'Sync error');
    }
  }

  // Silent automatic merge — never bugs the user with conflict popups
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

      if (!data || !data.data || Object.keys(data.data).length === 0) {
        await this.pushState(localState);
        return;
      }
      const remote = data.data;
      const localTs = new Date(localState.updatedAt || 0).getTime();
      const remoteTs = new Date(data.updated_at || remote.updatedAt || 0).getTime();
      const localXp = localState.xp || 0;
      const remoteXp = remote.xp || 0;

      if (remoteXp > localXp || (remoteTs > localTs && remote.onboarded)) {
        this.onRemoteState?.(remote, false);
        this.setStatus('synced', 'Loaded from cloud');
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
      .channel('sopan-live-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sopan_progress', filter: `user_id=eq.${this.user.id}` },
        (payload) => {
          if (payload.new?.data) {
            this.onRemoteState?.(payload.new.data, true);
            this.setStatus('synced', 'Synced');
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

  // Public Leaderboard Fetch
  async fetchLeaderboard() {
    if (!this.client || !navigator.onLine) return [];
    try {
      const { data, error } = await this.client
        .from('sopan_profiles')
        .select('user_id, nickname, avatar, exam_name, state, district, xp, streak, rank_name')
        .order('xp', { ascending: false })
        .limit(100);
      if (error) return [];
      return data || [];
    } catch { return []; }
  }

  // Community Feed CRUD
  async fetchFeedPosts() {
    if (!this.client || !navigator.onLine) return [];
    try {
      const { data: posts, error } = await this.client
        .from('sopan_feed_posts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40);
      if (error || !posts) return [];
      const { data: comments } = await this.client
        .from('sopan_feed_comments')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(200);
      const byPost = {};
      (comments || []).forEach((c) => { (byPost[c.post_id] = byPost[c.post_id] || []).push(c); });
      return posts.map((p) => ({ ...p, comments: byPost[p.id] || [] }));
    } catch { return []; }
  }

  async publishFeedPost({ authorName, authorAvatar, examName, postType, caption, cardPayload }) {
    if (!this.client || !this.user || !navigator.onLine) return null;
    const { data, error } = await this.client
      .from('sopan_feed_posts')
      .insert({
        user_id: this.user.id,
        author_name: authorName,
        author_avatar: authorAvatar,
        exam_name: examName,
        post_type: postType,
        caption,
        card_payload: cardPayload || null
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async toggleFeedLike(post) {
    if (!this.client || !this.user) return;
    const arr = Array.isArray(post.liked_by) ? [...post.liked_by] : [];
    const idx = arr.indexOf(this.user.id);
    if (idx >= 0) arr.splice(idx, 1); else arr.push(this.user.id);
    await this.client
      .from('sopan_feed_posts')
      .update({ liked_by: arr, likes_count: arr.length })
      .eq('id', post.id);
  }

  async addFeedComment(postId, authorName, body) {
    if (!this.client || !this.user) return;
    await this.client
      .from('sopan_feed_comments')
      .insert({ post_id: postId, user_id: this.user.id, author_name: authorName, body });
  }

  // Live 1v1 Battleground
  async createBattleRoom(code, examName, subject, targetQ, hostName) {
    if (!this.client || !this.user) return null;
    const { data, error } = await this.client
      .from('sopan_battles')
      .insert({ room_code: code, exam_name: examName, subject, target_q: targetQ, host_id: this.user.id, host_name: hostName })
      .select().single();
    if (error) throw error;
    return data;
  }

  async joinBattleRoom(code, guestName) {
    if (!this.client || !this.user) return null;
    const { data, error } = await this.client
      .from('sopan_battles')
      .update({ guest_id: this.user.id, guest_name: guestName, status: 'active' })
      .eq('room_code', code)
      .select().single();
    if (error) throw error;
    return data;
  }

  async updateBattleScore(code, isHost, score, done) {
    if (!this.client || !this.user) return;
    const patch = isHost ? { host_score: score, host_done: done } : { guest_score: score, guest_done: done };
    await this.client.from('sopan_battles').update(patch).eq('room_code', code);
  }

  subscribeBattle(code, onUpdate) {
    if (!this.client) return null;
    return this.client
      .channel(`battle-${code}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'sopan_battles', filter: `room_code=eq.${code}` }, (p) => {
        if (p.new) onUpdate(p.new);
      })
      .subscribe();
  }

  // Public Feedback & Bug Reports -> saved to public.sopan_feedback
  async submitFeedback({ senderName, examName, category, message }) {
    if (!this.client || !navigator.onLine) {
      throw new Error('Cloud feedback is offline. Make sure your Supabase key is connected and you are online.');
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
}
