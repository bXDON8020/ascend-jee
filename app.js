import {
  CAMPAIGN_START, JEE_PACE_SEC_PER_Q, EXAM_CATALOG, MASTER_SUBJECTS,
  PIPELINE_STEPS, SUBJECT_ORDERS, MISTAKE_REASONS, MARKING_SCHEMES,
  LEAGUES, STORE_CATEGORIES, STORE_ITEMS, SYLLABUS_CHAPTERS,
  getPcmRotationQueue, generateAiPacers
} from './data.js';
import {
  createFreshState, mergeWithDefaults, loadLocalState, saveLocalState
} from './storage.js';
import { CloudSyncManager } from './sync.js';

let state = createFreshState();
let currentView = 'dashboard';
let pendingConflict = null;

// Live Question Practice memory
let activeSession = null;
let timerInterval = null;
let qStartMs = 0, qPausedTotalMs = 0, qPauseStartMs = 0, qIsPaused = false;
let qSelectedReasons = new Set();
let qCombo = 0;

// Live Mock Test Arena memory
let activeMock = null;
let mockTimerInterval = null;
let mockRemainingSec = 0;
let mockPaused = false;

// Lecture Watch Pulse memory
let ytPlayer = null;
let watchPulseInterval = null;
let watchPulseRunning = false;
let watchPulseAccumSec = 0;

// Standalone Focus Timer memory
let focusInterval = null;
let focusRunning = false;
let focusElapsedSec = 0;
let focusLabel = 'Deep Study Session';

// Leaderboard UI state
let lbMetric = 'elo';        // 'elo' | 'hours'
let lbScope = 'overall';     // 'overall' | 'my_exam' | 'state' | 'district'
let lbEntity = 'all';        // 'all' | 'real' | 'bots'
let lbBracketOnly = true;
let onlineLeaderboard = [];
let leaderboardFetchedAt = 0;
let leaderboardFetchPending = false;
let rotationCheckInterval = null;

// Store UI state
let activeStoreCat = 'Avatars';

// Chapter Map filters
let mapFilter = { search: '', subject: 'All', priority: 'All' };

// Momentum Banner
let momentumBanner = null;

const syncManager = new CloudSyncManager({
  onStatusChange: (status, msg) => updateSyncUI(status, msg),
  onAuthChange: () => {
    updateAuthVisibility();
    if (!document.getElementById('cloudModal').hidden) renderCloudModal();
  },
  onRemoteState: async (remote, isLive = false) => {
    state = mergeWithDefaults(remote);
    await saveLocalState(state);
    renderAll();
    if (isLive) showToast('Synced latest update from cloud.');
  },
  onConflict: (localSt, remoteSt) => {
    pendingConflict = { localSt, remoteSt };
    showConflictModal(localSt, remoteSt);
  }
});

// ================= PERMANENT SOUND ENGINE (Built-in, Cannot Be Off) =================
let audioCtx = null;
function playSound(type = 'tick') {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const pack = state.store?.equippedSound || 'Classic Chime';
    const oscType = pack === 'Tactical Click' ? 'triangle' : pack === 'Synth Pulse' ? 'sawtooth' : 'sine';
    const notes = type === 'triumph' ? [523.25, 659.25, 783.99, 1046.5]
                : type === 'error'   ? [240, 180]
                : [659.25, 987.77];
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = oscType;
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.001, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.075, now + i * 0.055 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.2);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.22);
    });
  } catch {}
}

function celebrate(text = '', anchorEl = null, big = false) {
  playSound(big ? 'triumph' : 'tick');
  let x = window.innerWidth / 2, y = window.innerHeight * 0.3;
  if (anchorEl?.getBoundingClientRect) {
    const r = anchorEl.getBoundingClientRect();
    x = r.left + r.width / 2; y = r.top + r.height / 2;
  }
  const count = big ? 18 : 9;
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('span');
    dot.className = 'spark-dot';
    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.3;
    const dist = (big ? 56 : 32) + Math.random() * 20;
    dot.style.left = `${x}px`; dot.style.top = `${y}px`;
    dot.style.background = i % 2 === 0 ? '#22c55e' : '#f5f5f5';
    dot.style.setProperty('--dx', `${Math.cos(ang) * dist}px`);
    dot.style.setProperty('--dy', `${Math.sin(ang) * dist}px`);
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 650);
  }
  if (text) {
    const f = document.createElement('div');
    f.className = 'float-xp';
    f.textContent = text;
    f.style.left = `${x}px`; f.style.top = `${Math.max(44, y - 14)}px`;
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 920);
  }
}

// ================= HELPERS =================
function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function addDaysKey(days) {
  const d = new Date(); d.setDate(d.getDate() + days); return todayKey(d);
}
function fmtTime(sec) {
  const neg = sec < 0, s = Math.abs(Math.floor(sec || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const base = h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return neg ? `-${base}` : base;
}
function fmtHrs(sec) {
  const h = (sec || 0) / 3600;
  return h >= 10 ? `${h.toFixed(1)}h` : `${h.toFixed(2)}h`;
}
function esc(str = '') {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function uid(p = 'id') { return `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(t._tid); t._tid = setTimeout(() => { t.hidden = true; }, 3200);
}
function pushNotification(title, body) {
  state.notifications = state.notifications || [];
  state.notifications.unshift({ id: uid('ntf'), title, body, ts: new Date().toISOString(), read: false });
  if (state.notifications.length > 40) state.notifications = state.notifications.slice(0, 40);
}
function getChapter(id) {
  return SYLLABUS_CHAPTERS.find((c) => c.id === id) || SYLLABUS_CHAPTERS[0];
}
function getChapterStepState(chId) {
  if (!state.chapterSteps[chId]) state.chapterSteps[chId] = { steps: [false, false, false, false, false, false, false], completed: false };
  return state.chapterSteps[chId];
}
function getCountdownInfo() {
  const now = new Date();
  const targetStr = state.profile?.targetDate || '2027-01-13';
  const end = new Date(`${targetStr}T23:59:59`);
  const remaining = Math.max(0, Math.ceil((end - now) / 86400000));
  return { remaining, targetStr };
}
function getLeagueInfo(elo) {
  let idx = 0;
  for (let i = 0; i < LEAGUES.length; i++) if (elo >= LEAGUES[i].minElo) idx = i;
  const cur = LEAGUES[idx];
  const next = LEAGUES[idx + 1] || { name: 'Max Tier', minElo: cur.minElo + 500, crest: '🏆' };
  const pct = Math.min(100, Math.round(((elo - cur.minElo) / Math.max(1, next.minElo - cur.minElo)) * 100));
  return { ...cur, idx, next, pct, needed: Math.max(0, next.minElo - elo) };
}
function getPaceBadge(avgSec) {
  if (!avgSec || avgSec <= 0) return { label: 'No pace data', cls: '' };
  if (avgSec <= 120) return { label: `Fast (${fmtTime(avgSec)}/Q)`, cls: 'green' };
  if (avgSec <= JEE_PACE_SEC_PER_Q) return { label: `On Pace (${fmtTime(avgSec)}/Q)`, cls: 'green' };
  return { label: `Slow (${fmtTime(avgSec)}/Q vs 2:24)`, cls: 'del' };
}

// Automatic Performance Elo & Coin Awards (Elo is NEVER manual)
function awardPerformance(eloDelta, coinAmt, reason = '', anchorEl = null, big = false, uniqueId = null) {
  if (uniqueId && state.awardedXpIds[uniqueId]) return false;
  if (uniqueId) state.awardedXpIds[uniqueId] = new Date().toISOString();
  const prevLeague = getLeagueInfo(state.xp).name;
  state.xp = Math.max(100, state.xp + eloDelta);
  state.coins = Math.max(0, state.coins + coinAmt);
  const newLeague = getLeagueInfo(state.xp).name;
  if (newLeague !== prevLeague && eloDelta > 0) {
    pushNotification('League Promoted!', `You climbed into ${newLeague} (${state.xp} Elo).`);
  }
  const label = `${eloDelta >= 0 ? '+' : ''}${eloDelta} Elo${coinAmt ? ` · +${coinAmt} 🪙` : ''}`;
  celebrate(label, anchorEl, big);
  if (reason) showToast(`${reason} (${label})`);
  return true;
}

function logActivity(type, title, chapterId = '') {
  state.activityLog.push({ id: uid('act'), type, title, chapterId, ts: new Date().toISOString() });
  if (state.activityLog.length > 1000) state.activityLog = state.activityLog.slice(-1000);
  updateStreakShields();
}

function computeStreak() {
  const days = new Set(state.activityLog.map((a) => todayKey(new Date(a.ts))));
  (state.streakMeta?.shieldUsedDates || []).forEach((d) => days.add(d));
  if (!days.size) return 0;
  let s = 0; const d = new Date();
  if (!days.has(todayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(todayKey(d))) { s++; d.setDate(d.getDate() - 1); }
  return s;
}

function updateStreakShields() {
  const s = computeStreak();
  const milestones = Math.floor(s / 3);
  if (milestones > (state.streakMeta.lastShieldDayCount || 0)) {
    const gained = milestones - (state.streakMeta.lastShieldDayCount || 0);
    state.streakMeta.shields = Math.min(5, (state.streakMeta.shields || 0) + gained);
    state.streakMeta.lastShieldDayCount = milestones;
    pushNotification('3-Day Streak Cycle Complete', `Earned +${gained} Streak Shield.`);
    celebrate('🛡️ +1 Shield!', null, true);
  }
}

function getStudyTimeBreakdown() {
  const lecSec = Object.values(state.lectures).reduce((s, l) => s + (l.watchedSec || 0), 0);
  const pracSec = state.exercises.reduce((s, e) => s + e.questions.reduce((qs, q) => qs + (q.solveSec || 0), 0), 0);
  const mockSec = state.mockTests.reduce((s, m) => s + ((m.timeMin || 0) * 60), 0);
  const manualSec = (state.focusSessions || []).reduce((s, f) => s + (f.sec || 0), 0) + (focusRunning ? focusElapsedSec : 0);
  return { lecSec, pracSec, mockSec, manualSec, totalSec: lecSec + pracSec + mockSec + manualSec };
}

function calculateAutoRevisionDate(chId) {
  const cd = getCountdownInfo();
  const qs = state.exercises.filter((e) => e.chapterId === chId).flatMap((e) => e.questions);
  const c = qs.filter((q) => q.result === 'correct').length, inc = qs.filter((q) => q.result === 'incorrect').length;
  const acc = (c + inc) ? Math.round((c / (c + inc)) * 100) : 70;
  const openM = state.mistakes.filter((m) => m.chapterId === chId && m.status !== 'resolved').length;
  let days = acc >= 85 && openM <= 1 ? 6 : acc >= 70 ? 4 : 2;
  if (cd.remaining <= 10) days = Math.min(days, 2);
  else if (cd.remaining <= 20) days = Math.min(days, 3);
  return { dateKey: addDaysKey(days), days, acc, openM };
}

function getNextPcmChapter(excludeId = '') {
  const queue = getPcmRotationQueue();
  for (const ch of queue) {
    if (ch.id === excludeId) continue;
    if (!getChapterStepState(ch.id).completed) return ch;
  }
  return queue[0];
}

// Rotate an unfinished chapter after 48 hours, in the configured P → C → M queue.
// The old chapter remains in the map with its progress intact and can be reopened.
function checkAutomaticChapterRotation() {
  const active = SYLLABUS_CHAPTERS.find((c) => c.id === state.activeChapterId);
  if (!active) return false;
  const progress = getChapterStepState(active.id);
  if (progress.completed) return false;
  if (!state.chapterStartedAt[active.id]) {
    state.chapterStartedAt[active.id] = new Date().toISOString();
    commitState();
    return false;
  }
  const startedAt = state.chapterStartedAt[active.id];
  if ((Date.now() - new Date(startedAt).getTime()) < 48 * 60 * 60 * 1000) return false;

  const next = getNextPcmChapter(active.id);
  if (!next || next.id === active.id || getChapterStepState(next.id).completed) {
    state.chapterStartedAt[active.id] = new Date().toISOString();
    commitState();
    return false;
  }

  state.activeChapterId = next.id;
  state.chapterStartedAt[next.id] ||= new Date().toISOString();
  const firstOpen = getChapterStepState(next.id).steps.findIndex((done) => !done);
  state.activeStep = firstOpen < 0 ? 6 : firstOpen;
  pushNotification('Subject rotation', `${active.subject} chapter paused with progress saved. Now rotating to ${next.subject}: ${next.name}.`);
  momentumBanner = {
    title: '48-hour rotation',
    subtitle: `Your ${active.name} progress is saved. Next up: ${next.subject} — ${next.name}.`
  };
  commitState();
  renderGlobalHud();
  return true;
}

// Auto-Tracked Daily Bounties (Progress fills automatically; Coin claim is manual; NO manual Elo)
function getTodayBounties() {
  const tk = todayKey();
  if (!state.bounties[tk]) {
    state.bounties[tk] = [
      { id: 'b-q15', key: 'pyqs', title: 'Solve 15 Questions in Question Practice', target: 15, rewardCoins: 60, claimed: false },
      { id: 'b-m20', key: 'mins', title: 'Log 20+ Minutes of Lecture or Focus', target: 20, rewardCoins: 45, claimed: false }
    ];
  }
  const todayPyqs = state.exercises
    .filter((e) => todayKey(new Date(e.createdAt)) === tk)
    .reduce((s, e) => s + e.questions.length, 0);
  const todayFocusMins = Math.round(
    (state.focusSessions || []).filter((f) => todayKey(new Date(f.ts)) === tk).reduce((s, f) => s + f.sec, 0) / 60
  ) + state.activityLog.filter((a) => a.type === 'lecture' && todayKey(new Date(a.ts)) === tk).length * 5;

  return state.bounties[tk].map((b) => {
    const progress = b.key === 'pyqs' ? todayPyqs : todayFocusMins;
    return { ...b, progress, ready: progress >= b.target };
  });
}

function getCombinedLeaderboard() {
  const userExam = state.profile.examName || 'JEE Main';
  const bots = generateAiPacers(userExam);
  const myUserId = syncManager.user?.id;
  const realUsers = (onlineLeaderboard || [])
    .filter((p) => p.user_id && p.user_id !== myUserId)
    .map((p) => ({
      id: p.user_id,
      name: p.nickname || 'Aspirant',
      exam: p.exam_name || 'Other',
      state: p.state || 'All India',
      district: p.district || 'General',
      elo: Number(p.xp || 0),
      studySec: Number(p.study_seconds || 0),
      isMe: false,
      isBot: false
    }));
  const me = {
    id: 'me',
    name: state.profile.name || 'You',
    exam: userExam,
    state: state.profile.state || 'Tripura',
    district: state.profile.district || 'North Tripura',
    elo: state.xp,
    studySec: getStudyTimeBreakdown().totalSec,
    isMe: true,
    isBot: false
  };
  let list = [...bots, ...realUsers, me];
  if (lbEntity === 'real') list = list.filter((x) => !x.isBot);
  else if (lbEntity === 'bots') list = list.filter((x) => x.isBot);

  if (lbScope === 'my_exam') list = list.filter((x) => x.exam === userExam);
  else if (lbScope === 'state') list = list.filter((x) => x.state === me.state);
  else if (lbScope === 'district') list = list.filter((x) => x.district === me.district);

  list.sort((a, b) => lbMetric === 'elo' ? b.elo - a.elo : b.studySec - a.studySec);
  return list.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

function refreshOnlineLeaderboard() {
  if (!syncManager.user || !navigator.onLine || leaderboardFetchPending) return;
  if (Date.now() - leaderboardFetchedAt < 45000) return;
  if (typeof syncManager.fetchLeaderboard !== 'function') return;
  leaderboardFetchPending = true;
  syncManager.fetchLeaderboard().then((rows) => {
    onlineLeaderboard = Array.isArray(rows) ? rows : [];
    leaderboardFetchedAt = Date.now();
    if (currentView === 'leagues') renderLeagues(document.getElementById('viewContainer'));
  }).catch(() => {
    leaderboardFetchedAt = Date.now();
  }).finally(() => {
    leaderboardFetchPending = false;
  });
}

async function commitState() {
  await saveLocalState(state);
  syncManager.schedulePush(state);
  renderGlobalHud();
}

// ================= GLOBAL HUD & SHELL =================
function updateAuthVisibility() {
  const signedIn = Boolean(syncManager.user);
  document.getElementById('sidebarSignInBtn').hidden = signedIn;
  document.getElementById('openCloudModalBtn').hidden = !signedIn;
}

function renderGlobalHud() {
  const ch = getChapter(state.activeChapterId);
  const subjShort = ch.subject === 'Physics' ? 'PHY' : ch.subject === 'Chemistry' ? 'CHEM' : 'MATH';
  document.getElementById('hudAvatar').textContent = state.store?.equippedAvatar || '⚡';
  document.getElementById('hudName').textContent = state.profile.name || 'Aspirant';
  document.getElementById('hudExam').textContent = `${state.profile.examName} · ${state.profile.attemptLabel}`;
  document.getElementById('hudActiveChapter').textContent = ch.name;
  document.getElementById('hudActiveSubject').textContent = subjShort;
  document.getElementById('hudStreakVal').textContent = `${computeStreak()}d`;
  document.getElementById('hudCoinsVal').textContent = state.coins;
  document.getElementById('hudXpVal').textContent = `${state.xp} Elo`;

  const unread = (state.notifications || []).filter((n) => !n.read).length;
  const badge = document.getElementById('notifBadge');
  badge.textContent = unread;
  badge.hidden = unread === 0;

  // Ghost Pacer Bar
  const lb = getCombinedLeaderboard();
  const meIdx = lb.findIndex((x) => x.isMe);
  const bar = document.getElementById('ghostPacerBar');
  if (meIdx > 0) {
    const ahead = lb[meIdx - 1];
    const diffElo = Math.max(1, ahead.elo - state.xp);
    bar.innerHTML = `
      <span>🎯 <strong>Rank #${meIdx + 1}</strong> · Next Pacer: <strong>${esc(ahead.name)}</strong> (#${ahead.rank} · ${esc(ahead.exam)})</span>
      <span class="mono" style="color:var(--green)">${diffElo} Elo to overtake</span>
    `;
  } else if (meIdx === 0) {
    bar.innerHTML = `<span>👑 <strong>Rank #1</strong> — Leading your current bracket!</span><span class="mono" style="color:var(--green)">Defend #1</span>`;
  } else {
    bar.innerHTML = `<span>🏆 <strong>${esc(getLeagueInfo(state.xp).name)}</strong> · ${state.xp} Elo</span><span class="mono" style="color:var(--green)">${getCountdownInfo().remaining}d to exam</span>`;
  }
}

function updateSyncUI(status, msg = '') {
  const dot = document.getElementById('syncDot'), lbl = document.getElementById('syncLabel');
  dot.className = 'sync-dot ' + (status === 'synced' ? 'synced' : status === 'pending' ? 'pending' : status === 'failed' ? 'failed' : '');
  lbl.textContent = { local: 'Saved locally', pending: 'Syncing...', synced: 'Synced', failed: 'Sync failed' }[status] || 'Saved locally';
  lbl.title = msg || lbl.textContent;
  updateAuthVisibility();
}

function setView(view) {
  if (currentView === 'workspace' && view !== 'workspace') stopWatchPulse();
  currentView = view;
  document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  document.getElementById('mobileMoreSheet').hidden = true;
  renderView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function activateChapter(chId, resetStep = true) {
  state.activeChapterId = chId;
  if (!state.chapterStartedAt[chId]) state.chapterStartedAt[chId] = new Date().toISOString();
  if (resetStep) {
    const firstOpen = getChapterStepState(chId).steps.findIndex((x) => !x);
    state.activeStep = firstOpen === -1 ? 6 : firstOpen;
  }
  commitState();
  setView('workspace');
}

function renderView() {
  const el = document.getElementById('viewContainer');
  if (currentView === 'dashboard') renderDashboard(el);
  else if (currentView === 'workspace') renderWorkspace(el);
  else if (currentView === 'chapters') renderChapterMap(el);
  else if (currentView === 'practice') renderPracticeTab(el);
  else if (currentView === 'revision') renderRevisionTab(el);
  else if (currentView === 'mocks') renderMockTests(el);
  else if (currentView === 'timer') renderFocusTimer(el);
  else if (currentView === 'leagues') renderLeagues(el);
  else if (currentView === 'store') renderStore(el);
  else if (currentView === 'stats') renderOverallStats(el);
}

function renderAll() {
  updateAuthVisibility();
  renderGlobalHud();
  renderView();
}

// ================= 1. DASHBOARD =================
function renderDashboard(el) {
  const cd = getCountdownInfo();
  const league = getLeagueInfo(state.xp);
  const ch = getChapter(state.activeChapterId);
  const nextCh = getNextPcmChapter(ch.id);
  const streak = computeStreak();
  const cycleDay = streak === 0 ? 0 : ((streak - 1) % 3) + 1;
  const bounties = getTodayBounties();
  const doneCount = SYLLABUS_CHAPTERS.filter((c) => getChapterStepState(c.id).completed).length;

  el.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <div>
          <h2>Command Center — SOPAN</h2>
          <div class="small muted">${esc(state.profile.examName)} (${esc(state.profile.attemptLabel)}) · Target: ${esc(cd.targetStr)}</div>
        </div>
        <span class="badge green">${league.crest} ${esc(league.name)} · ${state.xp} Elo</span>
      </div>

      <div class="grid-4 mb-2">
        <div class="stat-card"><div class="label">Day Countdown</div><div class="val" style="color:var(--green)">${cd.remaining}d</div><div class="sub">Until ${esc(cd.targetStr)}</div></div>
        <div class="stat-card"><div class="label">League Rating</div><div class="val">${state.xp}</div><div class="sub">${league.needed} Elo to ${esc(league.next.name)}</div></div>
        <div class="stat-card"><div class="label">Chapters Cleared</div><div class="val">${doneCount} / 100</div><div class="sub">P→C→M Priority Rotation</div></div>
        <div class="stat-card"><div class="label">Total Study Time</div><div class="val">${fmtHrs(getStudyTimeBreakdown().totalSec)}</div><div class="sub">Auto + Focus Timer</div></div>
      </div>

      <div class="grid-2">
        <div class="stat-card">
          <div class="row space-between"><span class="label">3-Day Streak Cycle</span><span class="small muted">🛡️ ${state.streakMeta.shields || 0} Shields</span></div>
          <div class="streak-3-row">
            <div class="streak-pip ${cycleDay >= 1 ? 'lit' : ''}">🔥 Day 1</div>
            <div class="streak-pip ${cycleDay >= 2 ? 'lit' : ''}">🔥 Day 2</div>
            <div class="streak-pip ${cycleDay >= 3 ? 'lit' : ''}">🛡️ Day 3</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="row space-between"><span class="label">League Progress</span><span class="small muted">${league.pct}%</span></div>
          <div class="small mt-1"><strong>${league.crest} ${esc(league.name)}</strong> → ${esc(league.next.name)}</div>
          <div class="progress-bar mt-1"><span style="width:${league.pct}%"></span></div>
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="panel">
        <div class="panel-header"><h3>⚡ Active Chapter & P→C→M Queue</h3><button class="btn btn-secondary btn-sm" id="dashMapBtn">Chapter Map</button></div>
        <div class="stat-card mb-1">
          <div class="label">Currently Active (${esc(ch.priority)})</div>
          <div style="font-weight:750;font-size:16px;margin:4px 0">${esc(ch.name)}</div>
          <div class="small muted mb-1">Step ${(state.activeStep || 0) + 1} of 7: ${esc(PIPELINE_STEPS[state.activeStep || 0].short)}</div>
          <div class="row">
            <button class="btn btn-sm" id="dashResumeBtn">Continue Active Chapter →</button>
            <button class="btn btn-secondary btn-sm" id="dashPracBtn">⚔️ Practice</button>
          </div>
        </div>
        <div class="stat-card">
          <div class="label">Next in P → C → M Rotation</div>
          <div class="small mt-1"><strong>${esc(nextCh.name)}</strong> (${esc(nextCh.subject)} · ${esc(nextCh.priority)})</div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h3>🎯 Daily Bounties (Auto-Tracked · Manual Coin Claim)</h3></div>
        ${bounties.map((b) => `
          <div class="stat-card mb-1">
            <div class="row space-between">
              <div class="small"><strong>${esc(b.title)}</strong><div class="muted">${Math.min(b.progress, b.target)} / ${b.target}</div></div>
              <button class="btn btn-sm ${b.claimed ? 'btn-secondary' : ''}" data-claim-bounty="${b.id}" ${(!b.ready || b.claimed) ? 'disabled' : ''}>
                ${b.claimed ? '✓ Claimed' : b.ready ? `Claim +${b.rewardCoins} 🪙` : `Locked (${b.rewardCoins} 🪙)`}
              </button>
            </div>
            <div class="progress-bar mt-1"><span style="width:${Math.min(100, Math.round((b.progress / b.target) * 100))}%"></span></div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  el.querySelector('#dashMapBtn').onclick = () => setView('chapters');
  el.querySelector('#dashResumeBtn').onclick = () => setView('workspace');
  el.querySelector('#dashPracBtn').onclick = () => setView('practice');
  el.querySelectorAll('[data-claim-bounty]').forEach((btn) => {
    btn.onclick = () => {
      const tk = todayKey();
      const item = (state.bounties[tk] || []).find((x) => x.id === btn.dataset.claimBounty);
      if (!item || item.claimed) return;
      item.claimed = true;
      state.coins += item.rewardCoins;
      celebrate(`+${item.rewardCoins} 🪙`, btn, true);
      showToast(`Bounty claimed: +${item.rewardCoins} Coins!`);
      commitState(); renderDashboard(el);
    };
  });
}

// ================= 2. ACTIVE CHAPTER WORKSPACE (7-Step Sequential Pipeline) =================
function stopWatchPulse() {
  clearInterval(watchPulseInterval); watchPulseInterval = null; watchPulseRunning = false;
  if (ytPlayer?.destroy) { try { ytPlayer.destroy(); } catch {} }
  ytPlayer = null;
}
function extractYtId(url = '') {
  const m = String(url).match(/(?:youtube\.com\/(?:watch\?v=|live\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}
function loadYtApi() {
  return new Promise((resolve) => {
    if (window.YT?.Player) return resolve();
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(); };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
    }
  });
}

function renderWorkspace(el) {
  stopWatchPulse();
  checkAutomaticChapterRotation();
  const ch = getChapter(state.activeChapterId);
  const st = getChapterStepState(ch.id);
  const stepIdx = state.activeStep ?? 0;
  const stepDef = PIPELINE_STEPS[stepIdx];
  const nextPcm = getNextPcmChapter(ch.id);


  const exs = state.exercises.filter((e) => e.chapterId === ch.id);
  const allQ = exs.flatMap((e) => e.questions);
  const cCount = allQ.filter((q) => q.result === 'correct').length;
  const iCount = allQ.filter((q) => q.result === 'incorrect').length;
  const acc = (cCount + iCount) ? Math.round((cCount / (cCount + iCount)) * 100) : null;
  const avgSec = allQ.length ? Math.round(allQ.reduce((s, q) => s + (q.solveSec || 0), 0) / allQ.length) : 0;
  const lec = state.lectures[ch.id] || { totalSec: 3600, watchedSec: 0, speed: 1.5, mode: 'auto', ytUrl: '', ytId: '', halfClaimed: false, fullClaimed: false };
  const openMistakes = state.mistakes.filter((m) => m.chapterId === ch.id && m.status !== 'resolved');

  let mainHtml = '', rightStatsHtml = '';

  if (stepIdx === 0 || stepIdx === 1) {
    mainHtml = `
      <div class="panel">
        <div class="panel-header">
          <div><span class="badge green">Step ${stepIdx + 1} of 7</span><h2 class="mt-1">${esc(stepDef.title)} — ${esc(ch.name)}</h2></div>
          ${st.steps[stepIdx] ? '<span class="badge green">✓ Done</span>' : ''}
        </div>
        <p class="muted">${esc(stepDef.desc)}</p>
        <button class="btn btn-lg mt-1" id="completeSimpleStepBtn">${st.steps[stepIdx] ? 'Next Step →' : '✓ Mark Step Complete'}</button>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Pipeline Progress</div><div class="val">${st.steps.filter(Boolean).length} / 7</div></div>
      <div class="stat-card"><div class="label">Days Left</div><div class="val">${getCountdownInfo().remaining}d</div></div>
    `;
  } else if (stepIdx === 2) {
    const lecPct = lec.totalSec > 0 ? Math.min(100, Math.round((lec.watchedSec / lec.totalSec) * 100)) : 0;
    mainHtml = `
      <div class="panel">
        <div class="panel-header">
          <div><span class="badge green">Step 3 of 7 · Watch Pulse</span><h2 class="mt-1">Watch Lecture — ${esc(ch.name)}</h2></div>
          <div class="row">
            <button class="btn btn-sm ${lec.mode === 'auto' ? '' : 'btn-secondary'}" id="modeAutoBtn">Auto</button>
            <button class="btn btn-sm ${lec.mode === 'manual' ? '' : 'btn-secondary'}" id="modeManualBtn">Manual</button>
          </div>
        </div>
        <div class="row mb-2">
          <input type="text" id="lecYtUrl" placeholder="Paste YouTube lecture link..." value="${esc(lec.ytUrl || '')}" style="flex:1" />
          <button class="btn btn-secondary" id="loadYtBtn">▶ Load Video</button>
        </div>
        ${lec.ytId ? `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:10px;margin-bottom:14px;border:1px solid var(--border);background:#000"><div id="ytPlayerMount" style="position:absolute;top:0;left:0;width:100%;height:100%"></div></div>` : ''}
        <div class="grid-3 mb-2">
          <label class="field">Duration (min)<input type="number" id="lecDurMin" min="5" max="900" value="${Math.round((lec.totalSec || 3600) / 60)}" /></label>
          <label class="field">Playback Speed
            <select id="lecSpeed">${[1, 1.25, 1.5, 1.75, 2].map((sp) => `<option value="${sp}" ${(lec.speed || 1.5) === sp ? 'selected' : ''}>${sp}x</option>`).join('')}</select>
          </label>
          <div class="field">Auto Watch Pulse<button class="btn ${watchPulseRunning ? 'btn-danger' : ''}" id="togglePulseBtn">${watchPulseRunning ? '⏸ Pause Pulse' : '▶ Start Pulse'}</button></div>
        </div>
        <div class="progress-bar mb-1"><span id="lecProgFill" style="width:${lecPct}%"></span></div>
        <div class="row space-between small muted mb-2">
          <span id="lecWatchLabel">Watched: ${fmtTime(lec.watchedSec)} / ${fmtTime(lec.totalSec)} (${lecPct}%)</span>
          <span>50%: ${lec.halfClaimed ? '✓' : 'Locked'} · 100%: ${lec.fullClaimed ? '✓' : 'Locked'}</span>
        </div>
        ${lec.mode === 'manual' ? `
          <div class="row mb-2">
            <button class="btn btn-secondary btn-sm" id="add15mBtn">+15m Watched</button>
            <button class="btn btn-secondary btn-sm" id="add30mBtn">+30m Watched</button>
            <button class="btn btn-sm" id="markFullLecBtn">✓ Complete Full Lecture</button>
          </div>
        ` : ''}
        <button class="btn" id="nextFromLecBtn" ${st.steps[2] ? '' : 'disabled'}>Proceed to Question Practice →</button>
        ${st.steps[2] ? '' : '<div class="small muted mt-1">Complete the lecture to unlock the next step. Manual mode can log verified progress.</div>'}
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Lecture Progress</div><div class="val">${lecPct}%</div><div class="sub">${fmtTime(lec.watchedSec)} watched</div></div>
      <div class="stat-card mb-1"><div class="label">50% Milestone</div><div class="val" style="font-size:15px">${lec.halfClaimed ? '✓ Earned' : '🔒 +75 Elo'}</div></div>
      <div class="stat-card"><div class="label">100% Milestone</div><div class="val" style="font-size:15px">${lec.fullClaimed ? '✓ Earned' : '🔒 +150 Elo'}</div></div>
    `;
  } else if (stepIdx === 3) {
    mainHtml = `
      <div class="panel">
        <div class="panel-header"><div><span class="badge green">Step 4 of 7</span><h2 class="mt-1">Question Practice — ${esc(ch.name)}</h2></div></div>
        <p class="muted small">Launch the dedicated Question Practice Arena for <strong>${esc(ch.name)}</strong> to earn score-based Elo and Coins.</p>
        <div class="row mt-2">
          <button class="btn btn-lg" id="launchPracticeBtn">Open Question Practice →</button>
        </div>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Chapter Questions</div><div class="val">${allQ.length}</div><div class="sub">${cCount}C · ${iCount}W</div></div>
      <div class="stat-card"><div class="label">Accuracy</div><div class="val">${acc === null ? '—' : acc + '%'}</div><div class="sub">Bleed: -${iCount}</div></div>
    `;
  } else if (stepIdx === 4) {
    const pace = getPaceBadge(avgSec);
    mainHtml = `
      <div class="panel">
        <div class="panel-header"><div><span class="badge green">Step 5 of 7</span><h2 class="mt-1">Analyse Questions & Answers</h2></div><span class="badge ${pace.cls}">${pace.label}</span></div>
        <div class="grid-3 mb-2">
          <div class="stat-card"><div class="label">Accuracy</div><div class="val">${acc === null ? '—' : acc + '%'}</div></div>
          <div class="stat-card"><div class="label">Negative Bleed</div><div class="val" style="color:#a3a3a3">-${iCount}</div></div>
          <div class="stat-card"><div class="label">Avg Speed</div><div class="val">${fmtTime(avgSec)}</div></div>
        </div>
        <button class="btn btn-lg" id="completeAnalyseBtn">✓ Analysis Complete → Error Notebook</button>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Sessions</div><div class="val">${exs.length}</div></div>
      <div class="stat-card"><div class="label">Open Errors</div><div class="val">${openMistakes.length}</div></div>
    `;
  } else if (stepIdx === 5) {
    mainHtml = `
      <div class="panel">
        <div class="panel-header"><div><span class="badge green">Step 6 of 7</span><h2 class="mt-1">Error Notebook Log — ${esc(ch.name)}</h2></div><span class="badge del">${openMistakes.length} open</span></div>
        ${openMistakes.length ? openMistakes.map((m) => `
          <div class="row space-between" style="padding:9px 12px;background:var(--panel-2);border:1px solid var(--border);border-radius:8px;margin-bottom:7px">
            <div class="small"><strong>Q${m.qNum}</strong> · ${fmtTime(m.solveSec)} ${m.reasons?.length ? '· ' + esc(m.reasons.join(', ')) : ''}</div>
            <button class="btn btn-sm" data-resolve-m="${m.id}">✓ Resolved</button>
          </div>
        `).join('') : '<p class="muted small">No open errors for this chapter.</p>'}
        <div class="row mt-2">
          <input type="text" id="manualErrInput" placeholder="Log an error pattern..." style="flex:1" />
          <button class="btn btn-secondary" id="addManualErrBtn">+ Log</button>
        </div>
        <div class="row mt-2">
          <button class="btn btn-lg" id="finishViaErrorBtn">✓ Complete Error Log & Finish Chapter</button>
          <button class="btn btn-secondary" id="goStep7Btn" ${openMistakes.length ? 'disabled title="Resolve logged errors before continuing"' : ''}>Continue to Revision →</button>
        </div>
      </div>
    `;
    rightStatsHtml = `<div class="stat-card"><div class="label">Next P→C→M</div><div class="val" style="font-size:15px">${esc(nextPcm.name)}</div><div class="sub">${esc(nextPcm.subject)} · ${esc(nextPcm.priority)}</div></div>`;
  } else {
    const autoRev = calculateAutoRevisionDate(ch.id);
    const curRev = state.revisions[ch.id]?.nextDate || autoRev.dateKey;
    mainHtml = `
      <div class="panel">
        <div class="panel-header"><div><span class="badge green">Step 7 of 7 · Auto-Calculated</span><h2 class="mt-1">Schedule Revision Date</h2></div></div>
        <div class="stat-card mb-2">
          <div class="label">Recommended Revision</div>
          <div class="val" style="color:var(--green)">${autoRev.dateKey} (in ${autoRev.days} days)</div>
          <div class="sub">Based on ${getCountdownInfo().remaining}d remaining, ${autoRev.acc}% accuracy, and ${autoRev.openM} open errors.</div>
        </div>
        <label class="field mb-2">Revision Date<input type="date" id="revDateInput" value="${curRev}" /></label>
        <button class="btn btn-lg" id="confirmRevFinishBtn">✓ Lock Revision & Rotate to ${esc(nextPcm.name)}</button>
      </div>
    `;
    rightStatsHtml = `<div class="stat-card"><div class="label">Next Rotating Chapter</div><div class="val" style="font-size:15px">${esc(nextPcm.name)}</div><div class="sub">${esc(nextPcm.subject)} · ${esc(nextPcm.priority)}</div></div>`;
  }

  el.innerHTML = `
    ${momentumBanner ? `
      <div class="momentum-banner">
        <div class="row space-between">
          <div><strong>✓ ${esc(momentumBanner.title)}</strong><div class="small muted">${esc(momentumBanner.subtitle)}</div></div>
          <button class="btn btn-secondary btn-sm" id="dismissMomBtn">✕</button>
        </div>
      </div>
    ` : ''}

    <div class="pipeline-rail">
      ${PIPELINE_STEPS.map((s) => {
        const firstOpenStep = st.steps.findIndex((done) => !done);
        const lastUnlocked = firstOpenStep < 0 ? 6 : firstOpenStep;
        const locked = s.idx > lastUnlocked;
        return `
          <button class="pipe-node ${stepIdx === s.idx ? 'active' : ''} ${st.steps[s.idx] ? 'done' : ''}" data-pipe-step="${s.idx}" ${locked ? 'disabled title="Complete the current step first"' : ''}>
            <span class="pipe-num">${st.steps[s.idx] ? '✓' : s.idx + 1}</span>
            <span>${esc(s.short)}</span>
          </button>
        `;
      }).join('')}
    </div>

    <div class="workspace-grid">
      <div>${mainHtml}</div>
      <div class="panel">
        <div class="panel-header"><h3>Step Stats</h3><span class="badge green">${esc(ch.priority)}</span></div>
        ${rightStatsHtml}
      </div>
    </div>
  `;

  el.querySelectorAll('[data-pipe-step]').forEach((b) => { b.onclick = () => { state.activeStep = +b.dataset.pipeStep; commitState(); renderWorkspace(el); }; });
  const disMom = el.querySelector('#dismissMomBtn'); if (disMom) disMom.onclick = () => { momentumBanner = null; renderWorkspace(el); };

  if (stepIdx === 0 || stepIdx === 1) {
    el.querySelector('#completeSimpleStepBtn').onclick = (e) => {
      if (!st.steps[stepIdx]) {
        st.steps[stepIdx] = true;
        awardPerformance(30, 15, `${stepDef.short} complete`, e.currentTarget, false, `step-${ch.id}-${stepIdx}`);
        logActivity('step', `${stepDef.short} — ${ch.name}`, ch.id);
      }
      state.activeStep = stepIdx + 1;
      commitState(); renderWorkspace(el);
    };
  } else if (stepIdx === 2) {
    const saveLec = () => { state.lectures[ch.id] = lec; commitState(); };
    el.querySelector('#modeAutoBtn').onclick = () => { lec.mode = 'auto'; saveLec(); renderWorkspace(el); };
    el.querySelector('#modeManualBtn').onclick = () => { lec.mode = 'manual'; saveLec(); renderWorkspace(el); };
    el.querySelector('#lecDurMin').onchange = (e) => { lec.totalSec = Math.max(300, (+e.target.value || 60) * 60); saveLec(); renderWorkspace(el); };
    el.querySelector('#lecSpeed').onchange = (e) => {
      lec.speed = +e.target.value;
      try { ytPlayer?.setPlaybackRate?.(lec.speed); } catch {}
      saveLec();
    };
    el.querySelector('#loadYtBtn').onclick = () => {
      const raw = el.querySelector('#lecYtUrl').value.trim(), id = extractYtId(raw);
      if (!id) return showToast('Enter a valid YouTube URL.');
      lec.ytUrl = raw; lec.ytId = id; saveLec(); renderWorkspace(el);
    };
    const checkChests = (anchor) => {
      const pct = lec.totalSec > 0 ? (lec.watchedSec / lec.totalSec) * 100 : 0;
      if (pct >= 50 && !lec.halfClaimed) {
        lec.halfClaimed = true;
        awardPerformance(75, 30, '50% Lecture Milestone', anchor, true);
        logActivity('lecture', `50% Lecture — ${ch.name}`, ch.id);
      }
      if (pct >= 98 && !lec.fullClaimed) {
        lec.fullClaimed = true; st.steps[2] = true;
        awardPerformance(150, 60, '100% Lecture Complete', anchor, true);
        logActivity('lecture', `Completed Lecture — ${ch.name}`, ch.id);
      }
    };
    el.querySelector('#togglePulseBtn').onclick = (e) => {
      if (watchPulseRunning) {
        clearInterval(watchPulseInterval); watchPulseInterval = null; watchPulseRunning = false;
        renderWorkspace(el);
      } else {
        if (!ytPlayer?.getPlayerState || !window.YT?.PlayerState) {
          showToast('Load the YouTube lecture and wait for it to appear before starting Auto Watch.');
          return;
        }
        watchPulseRunning = true;
        let lastMediaTime = null;
        e.currentTarget.textContent = '⏸ Pause Pulse';
        e.currentTarget.className = 'btn btn-danger';
        watchPulseInterval = setInterval(() => {
          const isPlaying = ytPlayer && ytPlayer.getPlayerState() === window.YT.PlayerState.PLAYING;
          if (isPlaying) {
            const mediaTime = Number(ytPlayer.getCurrentTime?.() || 0);
            let playbackAdvanced = false;
            if (lastMediaTime !== null) {
              const mediaDelta = mediaTime - lastMediaTime;
              // Ignore seeks, buffering and timeline jumps; count only plausible playback movement.
              if (mediaDelta > 0 && mediaDelta <= Math.max(2.6, (lec.speed || 1) * 1.35)) {
                lec.watchedSec = Math.min(lec.totalSec, (lec.watchedSec || 0) + mediaDelta);
                playbackAdvanced = true;
              }
            }
            lastMediaTime = mediaTime;
            if (!playbackAdvanced) return;
            watchPulseAccumSec += 1; // reward cadence is real elapsed watch time, not playback speed
            if (watchPulseAccumSec >= 120) {
              watchPulseAccumSec -= 120;
              awardPerformance(15, 5, '2 minutes of verified lecture watching');
              logActivity('lecture', `Watched ${ch.name}`, ch.id);
            }
            checkChests(null);
            state.lectures[ch.id] = lec;
            saveLocalState(state);
            renderGlobalHud();
            const pct = Math.min(100, Math.round((lec.watchedSec / lec.totalSec) * 100));
            const fill = document.getElementById('lecProgFill');
            const lbl = document.getElementById('lecWatchLabel');
            if (fill) fill.style.width = `${pct}%`;
            if (lbl) lbl.textContent = `Watched: ${fmtTime(lec.watchedSec)} / ${fmtTime(lec.totalSec)} (${pct}%)`;
          } else {
            lastMediaTime = null;
          }
        }, 1000);
      }
    };
    const add15 = el.querySelector('#add15mBtn'); if (add15) add15.onclick = (e) => { lec.watchedSec = Math.min(lec.totalSec, (lec.watchedSec || 0) + 900); awardPerformance(25, 10, '+15m Watched', e.currentTarget); checkChests(e.currentTarget); saveLec(); renderWorkspace(el); };
    const add30 = el.querySelector('#add30mBtn'); if (add30) add30.onclick = (e) => { lec.watchedSec = Math.min(lec.totalSec, (lec.watchedSec || 0) + 1800); awardPerformance(50, 20, '+30m Watched', e.currentTarget); checkChests(e.currentTarget); saveLec(); renderWorkspace(el); };
    const fullB = el.querySelector('#markFullLecBtn'); if (fullB) fullB.onclick = (e) => { lec.watchedSec = lec.totalSec; checkChests(e.currentTarget); saveLec(); renderWorkspace(el); };
    el.querySelector('#nextFromLecBtn').onclick = () => { state.activeStep = 3; commitState(); renderWorkspace(el); };
    if (lec.ytId) {
      loadYtApi().then(() => {
        const mount = document.getElementById('ytPlayerMount');
        if (mount) ytPlayer = new window.YT.Player('ytPlayerMount', {
          videoId: lec.ytId,
          playerVars: { rel: 0, modestbranding: 1 },
          events: { onReady: (event) => { try { event.target.setPlaybackRate(lec.speed || 1); } catch {} } }
        });
      });
    }
  } else if (stepIdx === 3) {
    el.querySelector('#launchPracticeBtn').onclick = () => setView('practice');
  } else if (stepIdx === 4) {
    el.querySelector('#completeAnalyseBtn').onclick = (e) => {
      st.steps[4] = true;
      awardPerformance(35, 15, 'Analysis Complete', e.currentTarget, false, `step-${ch.id}-4`);
      logActivity('step', `Analysed Q&A — ${ch.name}`, ch.id);
      state.activeStep = 5; commitState(); renderWorkspace(el);
    };
  } else if (stepIdx === 5) {
    el.querySelectorAll('[data-resolve-m]').forEach((b) => {
      b.onclick = () => {
        const m = state.mistakes.find((x) => x.id === b.dataset.resolveM);
        if (m) { m.status = 'resolved'; awardPerformance(20, 10, 'Error Resolved', b); logActivity('revision', `Resolved error in ${ch.name}`, ch.id); commitState(); renderWorkspace(el); }
      };
    });
    el.querySelector('#addManualErrBtn').onclick = () => {
      const txt = el.querySelector('#manualErrInput').value.trim(); if (!txt) return;
      state.mistakes.push({ id: uid('ms'), chapterId: ch.id, qNum: openMistakes.length + 1, solveSec: 0, reasons: [txt], status: 'open', createdAt: new Date().toISOString() });
      commitState(); renderWorkspace(el);
    };
    el.querySelector('#goStep7Btn').onclick = () => {
      if (openMistakes.length) return showToast('Resolve the chapter errors before scheduling revision.');
      st.steps[5] = true;
      state.activeStep = 6;
      commitState(); renderWorkspace(el);
    };
    el.querySelector('#finishViaErrorBtn').onclick = (e) => {
      st.steps[5] = true; st.completed = true;
      awardPerformance(100, 40, `${ch.name} Completed!`, e.currentTarget, true, `ch-done-${ch.id}`);
      logActivity('complete', `Completed ${ch.name}`, ch.id);
      momentumBanner = { title: `${ch.name} Completed!`, subtitle: `Auto-loaded next P→C→M chapter: ${nextPcm.name}.` };
      activateChapter(nextPcm.id, true);
    };
  } else {
    el.querySelector('#confirmRevFinishBtn').onclick = (e) => {
      const dt = el.querySelector('#revDateInput').value || addDaysKey(4);
      state.revisions[ch.id] = { nextDate: dt, history: state.revisions[ch.id]?.history || [] };
      st.steps[6] = true; st.completed = true;
      awardPerformance(120, 50, `${ch.name} Mastered & Scheduled!`, e.currentTarget, true, `ch-revdone-${ch.id}`);
      logActivity('complete', `Scheduled revision & finished ${ch.name}`, ch.id);
      momentumBanner = { title: `${ch.name} Complete!`, subtitle: `Revision locked for ${dt}. Rotated to ${nextPcm.name}.` };
      activateChapter(nextPcm.id, true);
    };
  }
}

// ================= 3. CHAPTER MAP =================
function renderChapterMap(el) {
  const filtered = SYLLABUS_CHAPTERS.filter((c) => {
    if (mapFilter.subject !== 'All' && c.subject !== mapFilter.subject) return false;
    if (mapFilter.priority !== 'All' && c.priority !== mapFilter.priority) return false;
    if (mapFilter.search && !c.name.toLowerCase().includes(mapFilter.search.toLowerCase())) return false;
    return true;
  });
  el.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <div><h2>Chapter Map (100 Official Chapters)</h2><div class="small muted">Select a chapter to isolate it in Active Chapter.</div></div>
        <span class="badge green">${filtered.length} shown</span>
      </div>
      <div class="grid-3 mb-2">
        <input type="text" id="mapSearch" placeholder="Search chapter..." value="${esc(mapFilter.search)}" />
        <select id="mapSubj">${['All', 'Physics', 'Chemistry', 'Mathematics'].map((s) => `<option ${mapFilter.subject === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
        <select id="mapPrio">${['All', 'Priority 1', 'Priority 2', 'Priority 3', 'Others', 'JEE Main Deleted'].map((p) => `<option ${mapFilter.priority === p ? 'selected' : ''}>${p}</option>`).join('')}</select>
      </div>
      ${filtered.map((c) => {
        const st = getChapterStepState(c.id);
        return `
          <div class="chapter-row ${c.id === state.activeChapterId ? 'selected' : ''}" data-pick-ch="${c.id}">
            <div>
              <div class="row" style="gap:7px">
                <strong>${esc(c.name)}</strong>
                <span class="badge">${esc(c.subject)}</span>
                <span class="badge ${c.priority === 'JEE Main Deleted' ? 'del' : 'green'}">${esc(c.priority)}</span>
                ${st.completed ? '<span class="badge green">✓ Done</span>' : ''}
              </div>
              <div class="small muted mt-1">Pipeline: ${st.steps.filter(Boolean).length} / 7</div>
            </div>
            <button class="btn btn-sm">${c.id === state.activeChapterId ? 'Active →' : 'Focus →'}</button>
          </div>
        `;
      }).join('')}
    </div>
  `;
  el.querySelector('#mapSearch').oninput = (e) => { mapFilter.search = e.target.value; renderChapterMap(el); };
  el.querySelector('#mapSubj').onchange = (e) => { mapFilter.subject = e.target.value; renderChapterMap(el); };
  el.querySelector('#mapPrio').onchange = (e) => { mapFilter.priority = e.target.value; renderChapterMap(el); };
  el.querySelectorAll('[data-pick-ch]').forEach((r) => { r.onclick = () => activateChapter(r.dataset.pickCh, true); });
}

// ================= 4. STANDALONE QUESTION PRACTICE TAB =================
function getActiveElapsedSec() {
  return Math.max(0, ((qIsPaused ? qPauseStartMs : Date.now()) - qStartMs - qPausedTotalMs) / 1000);
}
function startQTimer() {
  clearInterval(timerInterval);
  qStartMs = Date.now(); qPausedTotalMs = 0; qPauseStartMs = 0; qIsPaused = false; qSelectedReasons = new Set();
  timerInterval = setInterval(updateArenaTimerDisplay, 200);
}
function updateArenaTimerDisplay() {
  const disp = document.getElementById('arenaTimerVal'), stEl = document.getElementById('arenaTimerStatus');
  if (!disp || !activeSession) return;
  const elapsed = getActiveElapsedSec();
  if (activeSession.mode === 'countdown') {
    const rem = activeSession.targetSec - elapsed;
    disp.textContent = rem >= 0 ? fmtTime(rem) : `+${fmtTime(Math.abs(rem))}`;
    disp.className = 'timer-display' + (rem < 0 ? ' overtime' : qIsPaused ? ' paused' : '');
    if (stEl) stEl.textContent = qIsPaused ? 'PAUSED' : rem < 0 ? 'OVERTIME' : `Target ${fmtTime(activeSession.targetSec)}`;
  } else {
    disp.textContent = fmtTime(elapsed);
    disp.className = 'timer-display' + (qIsPaused ? ' paused' : '');
    if (stEl) stEl.textContent = qIsPaused ? 'PAUSED' : 'Stopwatch';
  }
}

async function finishQpSession() {
  clearInterval(timerInterval);
  if (activeSession?.questions?.length) {
    state.exercises.push(activeSession);
    const ch = getChapter(activeSession.chapterId);
    const c = activeSession.questions.filter((q) => q.result === 'correct').length;
    const inc = activeSession.questions.filter((q) => q.result === 'incorrect').length;
    // Score-based Elo & Coins
    const eloGain = Math.max(10, (c * 4) - (inc * 2));
    const coinGain = (c * 2) + (inc === 0 && c >= 5 ? 25 : 0);
    getChapterStepState(ch.id).steps[3] = true;
    state.activeStep = 4;
    awardPerformance(eloGain, coinGain, `Practice Complete (${c}C / ${inc}W)`, null, true);
    logActivity('practice', `${ch.name}: ${c}C/${inc}W`, ch.id);
  }
  activeSession = null; qCombo = 0;
  await commitState();
}

function renderPracticeTab(el) {
  const ch = getChapter(state.activeChapterId);
  const allQ = state.exercises.filter((e) => e.chapterId === ch.id).flatMap((e) => e.questions);
  const cCount = allQ.filter((q) => q.result === 'correct').length;
  const iCount = allQ.filter((q) => q.result === 'incorrect').length;
  const acc = (cCount + iCount) ? Math.round((cCount / (cCount + iCount)) * 100) : null;

  if (activeSession) {
    const qNum = activeSession.questions.length + 1;
    el.innerHTML = `
      <div class="workspace-grid">
        <div class="panel ${qCombo >= 3 ? 'flow-glow' : ''}">
          <div class="panel-header">
            <div>
              <span class="badge green">Question Practice</span>
              ${qCombo >= 3 ? `<span class="badge green">🔥 ${qCombo}× Flow</span>` : ''}
              <h2 class="mt-1">${esc(ch.name)} — Q${qNum} of ${activeSession.totalQ}</h2>
            </div>
            <div class="row">
              <button class="btn btn-secondary btn-sm" id="pauseQBtn">${qIsPaused ? '▶ Resume' : '⏸ Pause'}</button>
              <button class="btn btn-danger btn-sm" id="finishQBtn">Finish</button>
            </div>
          </div>
          <div id="arenaTimerVal" class="timer-display">00:00</div>
          <div id="arenaTimerStatus" class="small muted" style="text-align:center"></div>
          <div class="arena-actions">
            <button class="btn btn-lg" id="markCorrectBtn">✓ Correct (+4)</button>
            <button class="btn btn-danger btn-lg" id="markIncorrectBtn">✕ Incorrect (-1)</button>
            <button class="btn btn-secondary btn-lg" id="markSkipBtn">⏭ Skip</button>
          </div>
          <div class="row mt-1" style="gap:6px">
            ${MISTAKE_REASONS.map((r) => `<button type="button" class="btn btn-sm ${qSelectedReasons.has(r) ? '' : 'btn-secondary'}" data-reason="${esc(r)}">${esc(r)}</button>`).join('')}
          </div>
        </div>
        <div class="panel">
          <h3>Live Session</h3>
          <div class="stat-card mt-1 mb-1"><div class="label">Recorded</div><div class="val">${activeSession.questions.length} / ${activeSession.totalQ}</div></div>
          <div class="stat-card"><div class="label">Flow Combo</div><div class="val" style="color:var(--green)">${qCombo}×</div></div>
        </div>
      </div>
    `;
    updateArenaTimerDisplay();
    el.querySelectorAll('[data-reason]').forEach((b) => { b.onclick = () => { if (qSelectedReasons.has(b.dataset.reason)) qSelectedReasons.delete(b.dataset.reason); else qSelectedReasons.add(b.dataset.reason); renderPracticeTab(el); }; });
    el.querySelector('#pauseQBtn').onclick = () => {
      if (!qIsPaused) { qIsPaused = true; qPauseStartMs = Date.now(); }
      else { qIsPaused = false; qPausedTotalMs += Date.now() - qPauseStartMs; }
      renderPracticeTab(el);
    };
    const recordQ = async (res, btn) => {
      const solveSec = Math.round(getActiveElapsedSec());
      if (res === 'correct') { qCombo++; celebrate('+4', btn, false); }
      else { qCombo = 0; playSound('error'); }
      activeSession.questions.push({ qNum, result: res, solveSec, reasons: [...qSelectedReasons] });
      if (res === 'incorrect') {
        state.mistakes.push({ id: uid('ms'), chapterId: ch.id, qNum, solveSec, reasons: [...qSelectedReasons], status: 'open', createdAt: new Date().toISOString() });
      }
      if (activeSession.questions.length >= activeSession.totalQ) { await finishQpSession(); return setView('workspace'); }
      startQTimer(); renderPracticeTab(el);
    };
    el.querySelector('#markCorrectBtn').onclick = (e) => recordQ('correct', e.currentTarget);
    el.querySelector('#markIncorrectBtn').onclick = (e) => recordQ('incorrect', e.currentTarget);
    el.querySelector('#markSkipBtn').onclick = (e) => recordQ('unattempted', e.currentTarget);
    el.querySelector('#finishQBtn').onclick = async () => { await finishQpSession(); setView('workspace'); };
    return;
  }

  const recent = state.exercises.slice(-6).reverse();
  el.innerHTML = `
    <div class="workspace-grid">
      <div>
        <div class="panel">
          <div class="panel-header"><h2>⚔️ Question Practice — ${esc(ch.name)}</h2><span class="badge green">Score-Based Elo</span></div>
          <div class="grid-3 mb-2">
            <label class="field">Total Questions<input type="number" id="qpTotal" min="1" max="150" value="15" /></label>
            <label class="field">Timer Mode<select id="qpMode"><option value="countdown">Countdown</option><option value="stopwatch">Stopwatch</option></select></label>
            <label class="field">Target / Q (sec)<input type="number" id="qpTarget" min="30" max="600" value="120" /></label>
          </div>
          <button class="btn btn-lg" id="startQpBtn">▶ Start Practice Session</button>
        </div>

        <div class="panel">
          <h3>Recent Sessions</h3>
          ${recent.length ? recent.map((ex) => {
            const c = ex.questions.filter((q) => q.result === 'correct').length;
            const inc = ex.questions.filter((q) => q.result === 'incorrect').length;
            const acc = (c + inc) ? Math.round((c / (c + inc)) * 100) : 0;
            const avg = ex.questions.length ? Math.round(ex.questions.reduce((s, q) => s + (q.solveSec || 0), 0) / ex.questions.length) : 0;
            const pace = getPaceBadge(avg);
            return `
              <div class="row space-between" style="padding:10px 12px;background:var(--panel-2);border:1px solid var(--border);border-radius:10px;margin-top:8px">
                <div><strong>${esc(getChapter(ex.chapterId).name)}</strong> · ${ex.questions.length} Qs</div>
                <div class="row">
                  <span class="badge green">${acc}% acc</span>
                  <span class="badge del">Bleed: -${inc}</span>
                  <span class="badge ${pace.cls}">${pace.label}</span>
                </div>
              </div>
            `;
          }).join('') : '<p class="small muted mt-1">No sessions recorded yet.</p>'}
        </div>
      </div>

      <div class="panel">
        <h3>Practice Stats</h3>
        <div class="stat-card mt-1 mb-1"><div class="label">Chapter Qs</div><div class="val">${allQ.length}</div></div>
        <div class="stat-card mb-1"><div class="label">Accuracy</div><div class="val">${acc === null ? '—' : acc + '%'}</div></div>
        <div class="stat-card"><div class="label">Elo Formula</div><div class="small muted mt-1">+(Correct × 4) − (Wrong × 2)<br>Coins: Correct × 2 (+25 zero-bleed)</div></div>
      </div>
    </div>
  `;
  el.querySelector('#startQpBtn').onclick = () => {
    qCombo = 0;
    activeSession = {
      id: uid('ex'), chapterId: ch.id, subject: ch.subject,
      totalQ: Math.max(1, +el.querySelector('#qpTotal').value || 15),
      mode: el.querySelector('#qpMode').value,
      targetSec: Math.max(30, +el.querySelector('#qpTarget').value || 120),
      createdAt: new Date().toISOString(), questions: []
    };
    startQTimer(); renderPracticeTab(el);
  };
}

// ================= 5. STANDALONE REVISION TAB =================
function renderRevisionTab(el) {
  const tk = todayKey();
  const scheduled = SYLLABUS_CHAPTERS
    .filter((c) => state.revisions[c.id]?.nextDate)
    .sort((a, b) => state.revisions[a.id].nextDate.localeCompare(state.revisions[b.id].nextDate));
  const openMistakes = state.mistakes.filter((m) => m.status !== 'resolved');

  el.innerHTML = `
    <div class="workspace-grid">
      <div>
        <div class="panel">
          <div class="panel-header">
            <h2>🔁 Spaced Revision Schedule</h2>
            <button class="btn btn-sm" id="autoSchedActiveBtn">+ Auto-Schedule Active Chapter</button>
          </div>
          ${scheduled.length ? scheduled.map((c) => {
            const rev = state.revisions[c.id], overdue = rev.nextDate < tk;
            return `
              <div class="row space-between" style="padding:10px 12px;background:var(--panel-2);border:1px solid var(--border);border-radius:10px;margin-bottom:8px">
                <div><strong>${esc(c.name)}</strong> <span class="badge ${overdue ? 'del' : 'green'}">${overdue ? 'Overdue' : rev.nextDate}</span></div>
                <button class="btn btn-sm" data-rev-done="${c.id}">✓ Revised (+40 Elo)</button>
              </div>
            `;
          }).join('') : '<p class="small muted">No revisions scheduled yet.</p>'}
        </div>

        <div class="panel">
          <h3>Mistake Notebook (${openMistakes.length} open)</h3>
          ${openMistakes.length ? openMistakes.slice().reverse().map((m) => `
            <div class="row space-between" style="padding:10px 12px;background:var(--panel-2);border:1px solid var(--border);border-radius:10px;margin-top:8px">
              <div class="small"><strong>${esc(getChapter(m.chapterId).name)}</strong> · Q${m.qNum} ${m.reasons?.length ? '· ' + esc(m.reasons.join(', ')) : ''}</div>
              <button class="btn btn-sm" data-fix-m="${m.id}">✓ Resolved</button>
            </div>
          `).join('') : '<p class="small muted mt-1">Mistake Notebook is clear.</p>'}
        </div>
      </div>

      <div class="panel">
        <h3>Revision Stats</h3>
        <div class="stat-card mt-1 mb-1"><div class="label">Scheduled</div><div class="val">${scheduled.length}</div></div>
        <div class="stat-card"><div class="label">Open Mistakes</div><div class="val" style="color:#a3a3a3">${openMistakes.length}</div></div>
      </div>
    </div>
  `;

  el.querySelector('#autoSchedActiveBtn').onclick = () => {
    const id = state.activeChapterId, auto = calculateAutoRevisionDate(id);
    state.revisions[id] = { nextDate: auto.dateKey, history: state.revisions[id]?.history || [] };
    commitState(); renderRevisionTab(el);
  };
  el.querySelectorAll('[data-rev-done]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.revDone, rev = state.revisions[id];
      rev.history = rev.history || []; rev.history.push({ at: new Date().toISOString() });
      rev.nextDate = addDaysKey(5);
      awardPerformance(40, 20, `Revised ${getChapter(id).name}`, b);
      logActivity('revision', `Revised ${getChapter(id).name}`, id);
      commitState(); renderRevisionTab(el);
    };
  });
  el.querySelectorAll('[data-fix-m]').forEach((b) => {
    b.onclick = () => {
      const m = state.mistakes.find((x) => x.id === b.dataset.fixM);
      if (m) { m.status = 'resolved'; awardPerformance(20, 10, 'Mistake resolved', b); commitState(); renderRevisionTab(el); }
    };
  });
}

// ================= 6. LIVE MOCK TEST ARENA (Like Question Practice: Timer + C/W/U + Sounds + Score-Based Elo/Coins) =================
function stopMockTimer() { clearInterval(mockTimerInterval); mockTimerInterval = null; }

function renderMockTests(el) {
  const subjects = state.profile.subjects?.length ? state.profile.subjects : ['Physics', 'Chemistry', 'Mathematics'];

  if (activeMock) {
    const m = activeMock;
    const totalDone = Object.values(m.bySubj).reduce((s, x) => s + x.c + x.w + x.u, 0);
    const curSubj = m.bySubj[m.activeSubj];
    el.innerHTML = `
      <div class="workspace-grid">
        <div class="panel">
          <div class="panel-header">
            <div><span class="badge green">LIVE MOCK ARENA</span><h2 class="mt-1">${esc(m.name)} — Q${totalDone + 1}</h2></div>
            <div class="row">
              <button class="btn btn-secondary btn-sm" id="mockPauseBtn">${mockPaused ? '▶ Resume' : '⏸ Pause'}</button>
              <button class="btn btn-danger btn-sm" id="mockSubmitBtn">Submit Mock Test</button>
            </div>
          </div>

          <div id="mockTimerDisp" class="timer-display">${fmtTime(mockRemainingSec)}</div>

          <div class="row mb-2" style="justify-content:center">
            ${subjects.map((s) => `<button class="btn btn-sm ${m.activeSubj === s ? '' : 'btn-secondary'}" data-mock-subj="${esc(s)}">${esc(s)} (${m.bySubj[s].c + m.bySubj[s].w + m.bySubj[s].u})</button>`).join('')}
          </div>

          <div class="arena-actions">
            <button class="btn btn-lg" id="mockCorrectBtn">✓ Correct (+${m.pos})</button>
            <button class="btn btn-danger btn-lg" id="mockWrongBtn">✕ Incorrect (${m.neg})</button>
            <button class="btn btn-secondary btn-lg" id="mockSkipBtn">⏭ Unattempted (0)</button>
          </div>
        </div>

        <div class="panel">
          <h3>Live Scoreboard</h3>
          <div class="stat-card mt-1 mb-1"><div class="label">${esc(m.activeSubj)}</div><div class="val">${curSubj.c}C · ${curSubj.w}W · ${curSubj.u}U</div></div>
          <div class="stat-card"><div class="label">Total Logged</div><div class="val">${totalDone} / ${m.totalQ}</div></div>
        </div>
      </div>
    `;

    el.querySelectorAll('[data-mock-subj]').forEach((b) => { b.onclick = () => { activeMock.activeSubj = b.dataset.mockSubj; renderMockTests(el); }; });
    el.querySelector('#mockPauseBtn').onclick = () => { mockPaused = !mockPaused; renderMockTests(el); };
    const markMock = (kind, btn) => {
      const s = activeMock.bySubj[activeMock.activeSubj];
      s[kind]++;
      if (kind === 'c') celebrate(`+${activeMock.pos}`, btn, false);
      else if (kind === 'w') playSound('error');
      else playSound('tick');
      renderMockTests(el);
    };
    el.querySelector('#mockCorrectBtn').onclick = (e) => markMock('c', e.currentTarget);
    el.querySelector('#mockWrongBtn').onclick = (e) => markMock('w', e.currentTarget);
    el.querySelector('#mockSkipBtn').onclick = (e) => markMock('u', e.currentTarget);
    el.querySelector('#mockSubmitBtn').onclick = async () => {
      stopMockTimer();
      const c = Object.values(activeMock.bySubj).reduce((s, x) => s + x.c, 0);
      const w = Object.values(activeMock.bySubj).reduce((s, x) => s + x.w, 0);
      const u = Object.values(activeMock.bySubj).reduce((s, x) => s + x.u, 0);
      const score = c * activeMock.pos + w * activeMock.neg;
      const maxMarks = activeMock.totalQ * activeMock.pos;
      const timeMin = Math.max(1, Math.round((activeMock.durationSec - mockRemainingSec) / 60));
      state.mockTests.push({
        id: uid('mk'), name: activeMock.name, subjectOrder: activeMock.subjectOrder,
        score, maxMarks, correct: c, incorrect: w, unattempted: u, neg: activeMock.neg,
        timeMin, dateIso: new Date().toISOString()
      });
      // Score-based Elo + Coins (attempting gives base 40 coins + score bonus)
      const eloGain = Math.max(20, Math.round((Math.max(0, score) / Math.max(1, maxMarks)) * 250));
      const coinGain = 40 + Math.max(0, Math.round(score / 5));
      awardPerformance(eloGain, coinGain, `Mock Submitted: ${score}/${maxMarks}`, null, true);
      logActivity('mock', `${activeMock.name}: ${score}/${maxMarks}`);
      activeMock = null;
      await commitState();
      renderMockTests(el);
    };
    return;
  }

  const mocks = state.mockTests.slice().reverse();
  const best = state.mockTests.length ? Math.max(...state.mockTests.map((m) => m.score)) : null;

  el.innerHTML = `
    <div class="workspace-grid">
      <div>
        <div class="panel">
          <div class="panel-header"><h2>📝 Live Mock Test Arena</h2>${best !== null ? `<span class="badge green">Best: ${best}</span>` : ''}</div>
          <div class="grid-3 mb-2">
            <label class="field">Mock Name<input type="text" id="mkName" placeholder="e.g. Full Mock #1" value="Full Mock #${mocks.length + 1}" /></label>
            <label class="field">Duration (min)<input type="number" id="mkDur" min="15" max="360" value="180" /></label>
            <label class="field">Total Questions<input type="number" id="mkTotalQ" min="10" max="200" value="75" /></label>
          </div>
          <div class="grid-2 mb-2">
            <label class="field">Marking Scheme<select id="mkScheme">${Object.values(MARKING_SCHEMES).map((s) => `<option value="${s.id}">${esc(s.label)}</option>`).join('')}</select></label>
            <label class="field">Subject Order<select id="mkOrder">${SUBJECT_ORDERS.map((o) => `<option>${esc(o)}</option>`).join('')}</select></label>
          </div>
          <button class="btn btn-lg" id="launchMockBtn">▶ Launch Live Mock Test</button>
        </div>

        <div class="panel">
          <h3>Mock History (${mocks.length})</h3>
          ${mocks.length ? `
            <div class="table-wrap mt-1">
              <table>
                <thead><tr><th>Test</th><th>Order</th><th>Score</th><th>Bleed</th></tr></thead>
                <tbody>${mocks.map((m) => `<tr><td><strong>${esc(m.name)}</strong></td><td class="small">${esc(m.subjectOrder)}</td><td class="mono"><strong>${m.score}/${m.maxMarks || 300}</strong></td><td><span class="badge del">-${Math.abs(m.incorrect * m.neg)}</span></td></tr>`).join('')}</tbody>
              </table>
            </div>
          ` : '<p class="small muted mt-1">No mock tests completed yet.</p>'}
        </div>
      </div>

      <div class="panel">
        <h3>Mock Stats</h3>
        <div class="stat-card mt-1 mb-1"><div class="label">Tests Completed</div><div class="val">${mocks.length}</div></div>
        <div class="stat-card"><div class="label">Personal Best</div><div class="val" style="color:var(--green)">${best ?? '—'}</div></div>
      </div>
    </div>
  `;

  el.querySelector('#launchMockBtn').onclick = () => {
    const sc = MARKING_SCHEMES[el.querySelector('#mkScheme').value];
    const durSec = Math.max(900, (+el.querySelector('#mkDur').value || 180) * 60);
    const bySubj = {};
    subjects.forEach((s) => { bySubj[s] = { c: 0, w: 0, u: 0 }; });
    activeMock = {
      name: el.querySelector('#mkName').value.trim() || 'Live Mock',
      subjectOrder: el.querySelector('#mkOrder').value,
      pos: sc.correct, neg: sc.incorrect,
      totalQ: Math.max(10, +el.querySelector('#mkTotalQ').value || 75),
      durationSec: durSec, activeSubj: subjects[0], bySubj
    };
    mockRemainingSec = durSec; mockPaused = false;
    stopMockTimer();
    mockTimerInterval = setInterval(() => {
      if (!mockPaused && mockRemainingSec > 0) {
        mockRemainingSec--;
        const d = document.getElementById('mockTimerDisp');
        if (d) d.textContent = fmtTime(mockRemainingSec);
      }
    }, 1000);
    playSound('tick');
    renderMockTests(el);
  };
}

// ================= 7. FOCUS TIMER =================
function renderFocusTimer(el) {
  const brk = getStudyTimeBreakdown();
  el.innerHTML = `
    <div class="workspace-grid">
      <div class="panel" style="text-align:center">
        <span class="badge green">Standalone Focus Timer</span>
        <h2 class="mt-1">Deep Focus Session</h2>
        <div id="focusTimerDisp" class="timer-display">${fmtTime(focusElapsedSec)}</div>
        <div class="row mb-2" style="justify-content:center">
          <input type="text" id="focusLabelIn" value="${esc(focusLabel)}" style="max-width:260px" />
        </div>
        <div class="row" style="justify-content:center">
          <button class="btn btn-lg ${focusRunning ? 'btn-danger' : ''}" id="toggleFocusBtn">${focusRunning ? '⏸ Pause' : '▶ Start Focus'}</button>
          <button class="btn btn-secondary btn-lg" id="saveFocusBtn" ${focusElapsedSec < 10 ? 'disabled' : ''}>✓ Log Session</button>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h3>Studied Hours</h3><button class="btn btn-secondary btn-sm" id="goHoursLbBtn">Hours Rank →</button></div>
        <div class="stat-card mb-1"><div class="label">Combined Total</div><div class="val" style="color:var(--green)">${fmtHrs(brk.totalSec)}</div></div>
        <div class="stat-card mb-1"><div class="label">Lectures</div><div class="val" style="font-size:17px">${fmtHrs(brk.lecSec)}</div></div>
        <div class="stat-card mb-1"><div class="label">Question Practice</div><div class="val" style="font-size:17px">${fmtHrs(brk.pracSec)}</div></div>
        <div class="stat-card mb-1"><div class="label">Mock Tests</div><div class="val" style="font-size:17px">${fmtHrs(brk.mockSec)}</div></div>
        <div class="stat-card"><div class="label">Manual Focus</div><div class="val" style="font-size:17px">${fmtHrs(brk.manualSec)}</div></div>
      </div>
    </div>
  `;
  el.querySelector('#focusLabelIn').oninput = (e) => { focusLabel = e.target.value; };
  el.querySelector('#goHoursLbBtn').onclick = () => { lbMetric = 'hours'; setView('leagues'); };
  el.querySelector('#toggleFocusBtn').onclick = () => {
    if (focusRunning) { clearInterval(focusInterval); focusRunning = false; renderFocusTimer(el); }
    else {
      focusRunning = true;
      focusInterval = setInterval(() => {
        focusElapsedSec++;
        const d = document.getElementById('focusTimerDisp'); if (d) d.textContent = fmtTime(focusElapsedSec);
        const sb = document.getElementById('saveFocusBtn'); if (sb && focusElapsedSec >= 10) sb.disabled = false;
      }, 1000);
      renderFocusTimer(el);
    }
  };
  el.querySelector('#saveFocusBtn').onclick = (e) => {
    clearInterval(focusInterval); focusRunning = false;
    const mins = Math.max(1, Math.round(focusElapsedSec / 60));
    state.focusSessions.push({ id: uid('foc'), sec: focusElapsedSec, label: focusLabel, ts: new Date().toISOString() });
    awardPerformance(mins * 4, mins * 2, `Logged ${mins}m Focus`, e.currentTarget, true);
    logActivity('focus', `Focus Timer: ${mins}m (${focusLabel})`);
    focusElapsedSec = 0; commitState(); renderFocusTimer(el);
  };
}

// ================= 8. LEAGUES & LEADERBOARD (8 Cool Leagues + Bot/User Labels + Full Filters) =================
function renderLeagues(el) {
  refreshOnlineLeaderboard();
  const lb = getCombinedLeaderboard();
  const meIdx = lb.findIndex((x) => x.isMe);
  const myLeague = getLeagueInfo(state.xp);
  const rows = lbBracketOnly && lb.length > 12 && meIdx >= 0
    ? lb.slice(Math.max(0, meIdx - 5), Math.min(lb.length, meIdx + 6))
    : lb;

  el.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <div><h2>${myLeague.crest} ${esc(myLeague.name)}</h2><div class="small muted">${state.xp} Elo · ${myLeague.needed} Elo to ${esc(myLeague.next.name)}</div></div>
        <div class="row">
          <button class="btn btn-sm ${lbMetric === 'elo' ? '' : 'btn-secondary'}" id="lbEloBtn">⚡ Elo</button>
          <button class="btn btn-sm ${lbMetric === 'hours' ? '' : 'btn-secondary'}" id="lbHrsBtn">⏱️ Hours</button>
        </div>
      </div>

      <!-- 8 Cool Visual Leagues Ladder -->
      <div class="row mb-2" style="gap:6px">
        ${LEAGUES.map((l) => `<span class="badge ${l.name === myLeague.name ? 'green' : ''}">${l.crest} ${esc(l.name)} (${l.minElo}+)</span>`).join('')}
      </div>

      <!-- Scope & Entity Filters -->
      <div class="row space-between mb-2">
        <div class="row" style="gap:6px">
          <button class="btn btn-sm ${lbScope === 'overall' ? '' : 'btn-secondary'}" data-lb-scope="overall">Overall</button>
          <button class="btn btn-sm ${lbScope === 'my_exam' ? '' : 'btn-secondary'}" data-lb-scope="my_exam">${esc(state.profile.examName)}</button>
          <button class="btn btn-sm ${lbScope === 'state' ? '' : 'btn-secondary'}" data-lb-scope="state">${esc(state.profile.state)}</button>
          <button class="btn btn-sm ${lbScope === 'district' ? '' : 'btn-secondary'}" data-lb-scope="district">${esc(state.profile.district)}</button>
        </div>
        <div class="row" style="gap:6px">
          <button class="btn btn-sm ${lbEntity === 'all' ? '' : 'btn-secondary'}" data-lb-ent="all">All</button>
          <button class="btn btn-sm ${lbEntity === 'real' ? '' : 'btn-secondary'}" data-lb-ent="real">Real Users</button>
          <button class="btn btn-sm ${lbEntity === 'bots' ? '' : 'btn-secondary'}" data-lb-ent="bots">AI Pacers</button>
          <button class="btn btn-secondary btn-sm" id="toggleBracketBtn">${lbBracketOnly ? 'Show All' : 'My Bracket'}</button>
        </div>
      </div>

      ${rows.map((r) => {
        const lg = getLeagueInfo(r.elo);
        return `
          <div class="lb-row ${r.isMe ? 'me' : ''} ${r.rank <= 3 ? 'top3' : ''}">
            <div class="lb-rank">#${r.rank}</div>
            <div>
              <div class="row" style="gap:6px">
                <strong>${esc(r.name)}</strong>
                <span class="badge ${r.isBot ? 'bot' : 'user'}">${r.isBot ? 'AI PACER' : 'USER'}</span>
                <span class="badge">${esc(r.exam)}</span>
              </div>
              <div class="small muted">${lg.crest} ${esc(lg.name)} · ${esc(r.district)}, ${esc(r.state)}</div>
            </div>
            <div class="mono" style="color:var(--green);font-weight:700">${lbMetric === 'elo' ? `${r.elo} Elo` : fmtHrs(r.studySec)}</div>
            <div class="mono small muted">${lbMetric === 'elo' ? fmtHrs(r.studySec) : `${r.elo} Elo`}</div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  el.querySelector('#lbEloBtn').onclick = () => { lbMetric = 'elo'; renderLeagues(el); renderGlobalHud(); };
  el.querySelector('#lbHrsBtn').onclick = () => { lbMetric = 'hours'; renderLeagues(el); renderGlobalHud(); };
  el.querySelector('#toggleBracketBtn').onclick = () => { lbBracketOnly = !lbBracketOnly; renderLeagues(el); };
  el.querySelectorAll('[data-lb-scope]').forEach((b) => { b.onclick = () => { lbScope = b.dataset.lbScope; renderLeagues(el); }; });
  el.querySelectorAll('[data-lb-ent]').forEach((b) => { b.onclick = () => { lbEntity = b.dataset.lbEnt; renderLeagues(el); }; });
}

// ================= 9. ARRANGED 50-ITEM STORE =================
function renderStore(el) {
  const items = STORE_ITEMS.filter((x) => x.cat === activeStoreCat).sort((a, b) => a.price - b.price);

  el.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <div><h2>🛍️ SOPAN Store (50 Arranged Items)</h2><div class="small muted">Sorted by category and tier (Free → Elite).</div></div>
        <div class="row">
          <span class="badge green mono" style="font-size:13px">🪙 ${state.coins} Coins</span>
          <button class="btn btn-sm" id="earnCoinsBtn">⚡ Earn Coins →</button>
        </div>
      </div>

      <div class="store-tabs">
        ${STORE_CATEGORIES.map((cat) => `<button class="btn btn-sm ${activeStoreCat === cat ? '' : 'btn-secondary'}" data-store-cat="${esc(cat)}">${esc(cat)}</button>`).join('')}
      </div>

      <div class="grid-3">
        ${items.map((item) => {
          const owned = state.store.owned.includes(item.id) || item.price === 0;
          const equipped =
            (item.cat === 'Avatars' && state.store.equippedAvatar === item.val) ||
            (item.cat === 'Banners' && state.store.equippedBanner === item.val) ||
            (item.cat === 'Frames' && state.store.equippedFrame === item.val) ||
            (item.cat === 'Titles' && state.store.equippedTitle === item.val) ||
            (item.cat === 'Sound Packs' && state.store.equippedSound === item.val);
          return `
            <div class="store-card">
              <div>
                <div class="store-preview">${item.cat === 'Avatars' ? item.val : item.cat === 'Boosters' ? '🛡️' : esc(item.val)}</div>
                <div class="row space-between mt-1">
                  <strong>${esc(item.name)}</strong>
                  <span class="badge">${esc(item.tier)}</span>
                </div>
              </div>
              <button class="btn btn-sm ${equipped ? 'btn-secondary' : ''}" data-store-id="${item.id}" ${equipped ? 'disabled' : ''}>
                ${equipped ? '✓ Equipped' : owned && item.cat !== 'Boosters' ? 'Equip' : `Buy · ${item.price} 🪙`}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  el.querySelector('#earnCoinsBtn').onclick = () => setView('practice');
  el.querySelectorAll('[data-store-cat]').forEach((b) => { b.onclick = () => { activeStoreCat = b.dataset.storeCat; renderStore(el); }; });
  el.querySelectorAll('[data-store-id]').forEach((btn) => {
    btn.onclick = () => {
      const item = STORE_ITEMS.find((x) => x.id === btn.dataset.storeId);
      if (!item) return;
      const owned = state.store.owned.includes(item.id) || item.price === 0;
      if (!owned || item.cat === 'Boosters') {
        if (state.coins < item.price) return showToast(`Need ${item.price - state.coins} more Coins!`);
        state.coins -= item.price;
        if (item.cat === 'Boosters') {
          if (item.val === 'shield-1') state.streakMeta.shields = Math.min(5, (state.streakMeta.shields || 0) + 1);
          else if (item.val === 'shield-2') state.streakMeta.shields = Math.min(5, (state.streakMeta.shields || 0) + 2);
          else if (item.val === 'shield-3') state.streakMeta.shields = Math.min(5, (state.streakMeta.shields || 0) + 3);
          else if (item.val === 'shield-max') state.streakMeta.shields = 5;
          celebrate('Booster Active!', btn, true);
        } else {
          state.store.owned.push(item.id);
          celebrate('Unlocked!', btn, true);
        }
      }
      if (item.cat === 'Avatars') state.store.equippedAvatar = item.val;
      if (item.cat === 'Banners') state.store.equippedBanner = item.val;
      if (item.cat === 'Frames') state.store.equippedFrame = item.val;
      if (item.cat === 'Titles') state.store.equippedTitle = item.val;
      if (item.cat === 'Sound Packs') state.store.equippedSound = item.val;
      commitState(); renderStore(el);
    };
  });
}

// ================= 10. OVERALL STATISTICS =================
function renderOverallStats(el) {
  const allQ = state.exercises.flatMap((e) => e.questions);
  const c = allQ.filter((q) => q.result === 'correct').length, inc = allQ.filter((q) => q.result === 'incorrect').length;
  const acc = (c + inc) ? Math.round((c / (c + inc)) * 100) : 0;
  const doneCh = SYLLABUS_CHAPTERS.filter((ch) => getChapterStepState(ch.id).completed).length;
  const brk = getStudyTimeBreakdown();

  const counts = {};
  for (const a of state.activityLog) { const k = todayKey(new Date(a.ts)); counts[k] = (counts[k] || 0) + 1; }
  const start = new Date(`${CAMPAIGN_START}T00:00:00`), tk = todayKey();
  let hmCells = '';
  for (let i = 0; i < 45; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const k = todayKey(d), cnt = counts[k] || 0;
    const lvl = cnt >= 8 ? 'l4' : cnt >= 5 ? 'l3' : cnt >= 2 ? 'l2' : cnt >= 1 ? 'l1' : '';
    hmCells += `<div class="hm-cell ${lvl} ${k === tk ? 'today' : ''}" title="${k}: ${cnt} actions"></div>`;
  }

  el.innerHTML = `
    <div class="panel">
      <div class="panel-header"><h2>📊 Overall Performance Statistics</h2><span class="badge green">${doneCh} / 100 Chapters</span></div>
      <div class="grid-4 mb-2">
        <div class="stat-card"><div class="label">Total Study Time</div><div class="val" style="color:var(--green)">${fmtHrs(brk.totalSec)}</div></div>
        <div class="stat-card"><div class="label">Total Questions</div><div class="val">${allQ.length}</div><div class="sub">${c}C · ${inc}W</div></div>
        <div class="stat-card"><div class="label">Accuracy</div><div class="val">${(c + inc) ? acc + '%' : '—'}</div></div>
        <div class="stat-card"><div class="label">Negative Bleed</div><div class="val" style="color:#a3a3a3">-${inc}</div></div>
      </div>
      <h3>45-Day Campaign Heatmap</h3>
      <div class="heatmap-grid mb-2">${hmCells}</div>
      <div class="row mt-2">
        <button class="btn btn-secondary btn-sm" id="exportJsonBtn">⬇ Export Backup</button>
        <label class="btn btn-secondary btn-sm" style="cursor:pointer">⬆ Restore JSON<input type="file" id="importJsonIn" accept=".json" hidden /></label>
      </div>
    </div>
  `;
  el.querySelector('#exportJsonBtn').onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `sopan-backup-${todayKey()}.json`; a.click();
  };
  el.querySelector('#importJsonIn').onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try { state = mergeWithDefaults(JSON.parse(await f.text())); await commitState(); renderAll(); showToast('Backup restored.'); }
    catch { showToast('Invalid JSON file.'); }
  };
}

// ================= GAME-LOBBY PROFILE & FULL EXAM + SUBJECT ONBOARDING =================
function openProfileModal(isOnboarding = false) {
  const modal = document.getElementById('profileModal');
  const body = document.getElementById('profileModalBody');
  const lg = getLeagueInfo(state.xp);
  let tempSubjects = [...(state.profile.subjects || ['Physics', 'Chemistry', 'Mathematics'])];

  const renderModal = () => {
    const selectedExamId = body.querySelector('#profExamSel')?.value || state.profile.examId || 'jee-main';
    modal.hidden = false;
    body.innerHTML = `
      <div class="lobby-banner">
        <div class="avatar-ring" style="width:56px;height:56px;font-size:24px">${esc(state.store.equippedAvatar)}</div>
        <div>
          <div style="font-weight:800;font-size:17px">${esc(state.profile.name || 'New Aspirant')} <span class="badge green">${esc(state.store.equippedTitle)}</span></div>
          <div class="small muted">${lg.crest} ${esc(lg.name)} · ${state.xp} Elo · Banner: ${esc(state.store.equippedBanner)}</div>
        </div>
      </div>

      <label class="field mb-1">Display Name<input type="text" id="profName" value="${esc(state.profile.name)}" placeholder="e.g. Bichitra Das" /></label>
      <label class="field mb-1">Bio / Status<input type="text" id="profBio" value="${esc(state.profile.bio || '')}" placeholder="e.g. Targeting 99+ percentile" /></label>

      <div class="grid-2 mb-1">
        <label class="field">Target Exam
          <select id="profExamSel">
            ${EXAM_CATALOG.map((ex) => `<option value="${ex.id}" ${selectedExamId === ex.id ? 'selected' : ''}>${esc(ex.name)}</option>`).join('')}
          </select>
        </label>
        <label class="field">Attempt Month / Year / Stage
          <input type="text" id="profAttempt" value="${esc(state.profile.attemptLabel || '')}" placeholder="e.g. Jan 2027 (Dropper) / May 2027" />
        </label>
      </div>

      <div id="customExamBox" class="mb-1" ${selectedExamId === 'other' ? '' : 'hidden'}>
        <label class="field">Custom Exam Name<input type="text" id="profCustomExam" value="${esc(state.profile.examName)}" placeholder="Enter your exam name..." /></label>
      </div>

      <div class="grid-3 mb-1">
        <label class="field">Target Exam Date<input type="date" id="profDate" value="${esc(state.profile.targetDate || '2027-01-13')}" /></label>
        <label class="field">State<input type="text" id="profState" value="${esc(state.profile.state)}" /></label>
        <label class="field">District<input type="text" id="profDist" value="${esc(state.profile.district)}" /></label>
      </div>

      <label class="field mb-1">Subjects (Search & Add from Database)
        <div class="row">
          <input type="text" id="subjSearchIn" list="masterSubjList" placeholder="Type subject name..." style="flex:1" />
          <datalist id="masterSubjList">${MASTER_SUBJECTS.map((s) => `<option value="${esc(s)}">`).join('')}</datalist>
          <button type="button" class="btn btn-secondary btn-sm" id="addSubjBtn">+ Add</button>
        </div>
      </label>
      <div class="row mb-2" style="gap:6px">
        ${tempSubjects.map((s, i) => `<span class="badge green">${esc(s)} <button type="button" data-rm-subj="${i}" style="background:none;border:none;color:inherit;cursor:pointer;padding:0 2px">✕</button></span>`).join('')}
      </div>

      <div class="row">
        <button class="btn" id="saveProfBtn" style="flex:1">${isOnboarding ? 'Enter SOPAN →' : 'Save Profile'}</button>
        ${!isOnboarding ? '<button class="btn btn-secondary" id="closeProfBtn">Cancel</button>' : ''}
      </div>
    `;

    const examSel = body.querySelector('#profExamSel');
    examSel.onchange = () => {
      const ex = EXAM_CATALOG.find((x) => x.id === examSel.value);
      body.querySelector('#customExamBox').hidden = examSel.value !== 'other';
      if (ex && ex.subjects.length) {
        tempSubjects = [...ex.subjects];
        state.profile.examId = ex.id;
        state.profile.examName = ex.name;
        renderModal();
      }
    };
    body.querySelector('#addSubjBtn').onclick = () => {
      const v = body.querySelector('#subjSearchIn').value.trim();
      if (v && !tempSubjects.includes(v)) { tempSubjects.push(v); renderModal(); }
    };
    body.querySelectorAll('[data-rm-subj]').forEach((b) => {
      b.onclick = () => { tempSubjects.splice(+b.dataset.rmSubj, 1); renderModal(); };
    });
    const closeB = body.querySelector('#closeProfBtn');
    if (closeB) closeB.onclick = () => { modal.hidden = true; };
    body.querySelector('#saveProfBtn').onclick = () => {
      const exId = examSel.value;
      const exObj = EXAM_CATALOG.find((x) => x.id === exId);
      state.profile.name = body.querySelector('#profName').value.trim() || 'Aspirant';
      state.profile.bio = body.querySelector('#profBio').value.trim();
      state.profile.examId = exId;
      state.profile.examName = exId === 'other' ? (body.querySelector('#profCustomExam').value.trim() || 'Custom Exam') : (exObj?.name || 'JEE Main');
      state.profile.attemptLabel = body.querySelector('#profAttempt').value.trim() || '2027';
      state.profile.targetDate = body.querySelector('#profDate').value || '2027-01-13';
      state.profile.state = body.querySelector('#profState').value.trim() || 'Tripura';
      state.profile.district = body.querySelector('#profDist').value.trim() || 'North Tripura';
      state.profile.subjects = tempSubjects.length ? tempSubjects : ['General'];
      state.profile.onboarded = true;
      modal.hidden = true;
      commitState(); renderAll();
    };
  };
  renderModal();
}

// ================= NOTIFICATIONS & CLOUD MODALS =================
function openNotifModal() {
  const modal = document.getElementById('notifModal'), body = document.getElementById('notifModalBody');
  (state.notifications || []).forEach((n) => { n.read = true; });
  commitState();
  modal.hidden = false;
  body.innerHTML = (state.notifications || []).length
    ? state.notifications.map((n) => `
        <div class="stat-card mb-1">
          <div class="row space-between"><strong>${esc(n.title)}</strong><span class="small muted">${new Date(n.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>
          <div class="small muted mt-1">${esc(n.body)}</div>
        </div>
      `).join('')
    : '<p class="small muted">No notifications.</p>';
}

function renderCloudModal() {
  const body = document.getElementById('cloudModalBody'), cfg = syncManager.getConfig(), user = syncManager.user;
  body.innerHTML = `
    <div class="stat-card mb-2"><div class="label">Account</div><div style="font-weight:700;margin:4px 0">${user ? esc(user.email) : 'Not signed in'}</div><div class="small muted">Status: ${esc(syncManager.status)} ${syncManager.lastError ? '· ' + esc(syncManager.lastError) : ''}</div></div>
    ${user ? `<div class="row mb-2"><button class="btn" id="cloudSyncNowBtn" style="flex:1">🔄 Sync Now</button><button class="btn btn-danger" id="cloudSignOutBtn">Sign Out</button></div>` : `<button class="btn btn-lg mb-2" id="cloudGoogleLoginBtn" style="width:100%">Continue with Google</button>`}
    <details ${!cfg.supabaseAnonKey ? 'open' : ''}><summary class="small" style="cursor:pointer">Supabase Project Connection</summary><div class="mt-1"><label class="field mb-1">URL<input type="text" id="cfgSupaUrl" value="${esc(cfg.supabaseUrl)}" /></label><label class="field mb-1">Key<input type="password" id="cfgSupaKey" value="${esc(cfg.supabaseAnonKey)}" /></label><button class="btn btn-secondary btn-sm mt-1" id="saveCloudCfgBtn">Save</button></div></details>
  `;
  body.querySelector('#saveCloudCfgBtn').onclick = async () => {
    try { await syncManager.saveConfigAndReconnect(body.querySelector('#cfgSupaUrl').value, body.querySelector('#cfgSupaKey').value, state); showToast('Saved.'); renderCloudModal(); }
    catch (e) { showToast(e.message); }
  };
  const loginBtn = body.querySelector('#cloudGoogleLoginBtn');
  if (loginBtn) loginBtn.onclick = async () => { try { await syncManager.signInWithGoogle(); } catch (e) { showToast(e.message); } };
  const syncNowBtn = body.querySelector('#cloudSyncNowBtn');
  if (syncNowBtn) syncNowBtn.onclick = () => syncManager.syncNow(state);
  const signOutBtn = body.querySelector('#cloudSignOutBtn');
  if (signOutBtn) signOutBtn.onclick = () => syncManager.signOut();
}

function showConflictModal(localSt, remoteSt) {
  document.getElementById('conflictDetails').innerHTML = `<div class="small"><strong>This Device:</strong> ${localSt.xp || 0} Elo</div><div class="small mt-1"><strong>Cloud:</strong> ${remoteSt.xp || 0} Elo</div>`;
  document.getElementById('conflictModal').hidden = false;
}

// ================= BOOTSTRAP =================
async function init() {
  state = await loadLocalState();
  checkAutomaticChapterRotation();
  const requestedView = new URLSearchParams(window.location.search).get('view');
  const validViews = ['dashboard', 'workspace', 'chapters', 'practice', 'revision', 'mocks', 'timer', 'leagues', 'store', 'stats'];
  if (validViews.includes(requestedView)) currentView = requestedView;
  else currentView = state.profile.onboarded ? 'dashboard' : 'chapters';
  renderAll();

  if (!state.profile.onboarded && !state.profile.name) openProfileModal(true);
  state.streakMeta.lastOpenDate = todayKey();
  saveLocalState(state);

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

  document.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => setView(b.dataset.view); });
  document.getElementById('mobileMoreBtn').onclick = () => { const s = document.getElementById('mobileMoreSheet'); s.hidden = !s.hidden; };

  document.getElementById('hudChapterBtn').onclick = () => setView('chapters');
  document.getElementById('hudCoinsBtn').onclick = () => setView('store');
  document.getElementById('hudXpBtn').onclick = () => setView('leagues');
  document.getElementById('hudStreakBtn').onclick = () => showToast(`🔥 ${computeStreak()}d Streak · 🛡️ ${state.streakMeta.shields || 0} Shield(s)`);
  document.getElementById('notifBellBtn').onclick = openNotifModal;
  document.getElementById('closeNotifBtn').onclick = () => { document.getElementById('notifModal').hidden = true; };
  document.getElementById('clearNotifBtn').onclick = () => { state.notifications = []; commitState(); openNotifModal(); };

  document.getElementById('sidebarProfileBtn').onclick = () => openProfileModal(false);
  document.getElementById('mobileProfileBtn').onclick = () => { document.getElementById('mobileMoreSheet').hidden = true; openProfileModal(false); };

  const openCloud = () => { document.getElementById('mobileMoreSheet').hidden = true; renderCloudModal(); document.getElementById('cloudModal').hidden = false; };
  document.getElementById('sidebarSignInBtn').onclick = openCloud;
  document.getElementById('openCloudModalBtn').onclick = openCloud;
  document.getElementById('mobileCloudBtn').onclick = openCloud;
  document.getElementById('closeCloudModalBtn').onclick = () => { document.getElementById('cloudModal').hidden = true; };

  document.getElementById('keepCloudBtn').onclick = async () => {
    if (!pendingConflict) return;
    state = mergeWithDefaults(pendingConflict.remoteSt);
    await saveLocalState(state); pendingConflict = null; document.getElementById('conflictModal').hidden = true;
    renderAll(); syncManager.setStatus('synced', 'Loaded cloud data');
  };
  document.getElementById('keepLocalBtn').onclick = async () => {
    if (!pendingConflict) return;
    pendingConflict = null; document.getElementById('conflictModal').hidden = true; await syncManager.pushState(state);
  };

  window.addEventListener('online', () => { syncManager.syncNow(state); showToast('Back online — syncing.'); });
  window.addEventListener('offline', () => { syncManager.setStatus('pending', 'Offline — saved locally'); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      if (checkAutomaticChapterRotation()) renderAll();
      if (currentView === 'leagues') refreshOnlineLeaderboard();
    }
  });
  if (rotationCheckInterval) clearInterval(rotationCheckInterval);
  rotationCheckInterval = setInterval(() => {
    if (checkAutomaticChapterRotation()) renderAll();
  }, 30000);

  await syncManager.init(state);
}

init();
