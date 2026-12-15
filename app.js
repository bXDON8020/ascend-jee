import {
  CAMPAIGN_START, JEE_PACE_SEC_PER_Q, EXAM_CATALOG, INDIAN_STATES, MASTER_SUBJECTS,
  STAGE_PRESETS, ATTEMPT_PRESETS, STREAK_MILESTONES,
  PIPELINE_STEPS, SUBJECT_ORDERS, MISTAKE_REASONS, MARKING_SCHEMES,
  LEAGUES, STORE_CATEGORIES, STORE_ITEMS,
  getExamById, buildDefaultExamPattern, getRotationQueueForChapters, generateAiPacers
} from './data.js?v=11';
import {
  createFreshState, mergeWithDefaults, loadLocalState, saveLocalState,
  clearLocalState, getChaptersForState
} from './storage.js?v=11';
import { CloudSyncManager } from './sync.js?v=11';
import { configureAudio, playSound, celebrate } from './audio.js?v=11';

let state = createFreshState();
let currentView = 'workspace';

// Live Question Practice state
let activeSession = null;
let timerInterval = null;
let qStartMs = 0, qPausedTotalMs = 0, qPauseStartMs = 0, qIsPaused = false;
let qSelectedReasons = new Set();
let qCombo = 0;

// Live Mock Test state
let activeMock = null;
let mockTimerInterval = null;
let mockRemainingSec = 0;
let mockPaused = false;

// Lecture Watch Pulse / Study Mirror state
let ytPlayer = null;
let watchPulseInterval = null;
let watchPulseRunning = false;
let watchPulseAccumSec = 0;

// Standalone Focus Timer state
let focusInterval = null;
let focusRunning = false;
let focusElapsedSec = 0;
let focusLabel = 'Deep Focus Session';
let focusAccumSec = 0;

// Leaderboard UI state
let lbMetric = 'elo';        // 'elo' | 'hours'
let lbScope = 'overall';     // 'overall' | 'my_exam' | 'state' | 'district'
let lbEntity = 'all';        // 'all' | 'real' | 'bots'
let lbBracketOnly = true;
let onlineLeaderboard = [];
let leaderboardFetchedAt = 0;
let leaderboardFetchPending = false;

// Store, Map & Stats filters
let activeStoreCat = 'Crests';
let mapFilter = { search: '', subject: 'All', priority: 'All' };
let statsSubjectFilter = 'All';

// Night Recall state
let nightDeck = [];
let nightIdx = 0;
let nightFlipped = false;

// Banners
let momentumBanner = null;

const SILHOUETTE_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.2" r="3.6"/><path d="M5 19.5c1.5-3.4 4.1-5 7-5s5.5 1.6 7 5"/></svg>`;

let onboardingAdvanceFn = null;

function handlePostAuthOnboarding() {
  const ov = document.getElementById('onboardingOverlay');
  if (!ov || ov.hidden) return;
  if (state.profile?.onboarded) {
    ov.hidden = true;
    onboardingAdvanceFn = null;
    renderAll();
    return;
  }
  if (syncManager.user) {
    // Pre-fill name from Google account if user hasn't typed one yet
    const gName = syncManager.user.user_metadata?.full_name || syncManager.user.user_metadata?.name || '';
    if (!state.profile.name && gName) state.profile.name = gName;
    if (typeof onboardingAdvanceFn === 'function') onboardingAdvanceFn(1);
  }
}

const syncManager = new CloudSyncManager({
  onStatusChange: (status, msg) => {
    updateAuthVisibility();
    if (status === 'failed' && msg && msg.startsWith('Google Sign-In failed')) showToast(msg);
    if (currentView === 'settings') renderSettings(document.getElementById('viewContainer'));
  },
  onAuthChange: () => {
    updateAuthVisibility();
    handlePostAuthOnboarding();
    if (currentView === 'settings') renderSettings(document.getElementById('viewContainer'));
  },
  onRemoteState: async (remote, isLive = false) => {
    state = mergeWithDefaults(remote);
    syncAudioConfig();
    await saveLocalState(state);
    handlePostAuthOnboarding();
    renderAll();
    if (isLive) showToast('Synced latest update from cloud.');
  }
});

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
  if (!t) return;
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(t._tid);
  t._tid = setTimeout(() => { t.hidden = true; }, 3200);
}

function syncAudioConfig() {
  configureAudio({
    enabled: state.settings?.soundEnabled !== false,
    pack: state.store?.equippedSound || 'Classic Chime'
  });
}

function renderAvatarInner(photo) {
  if (photo && typeof photo === 'string' && photo.startsWith('data:image/')) {
    return `<img src="${photo}" alt="Profile photo" />`;
  }
  return SILHOUETTE_SVG;
}

function getCrestItem(id) {
  return STORE_ITEMS.find((x) => x.cat === 'Crests' && x.id === id) || STORE_ITEMS[0];
}

function getChapters() {
  return getChaptersForState(state);
}
function getActiveSyllabusChapters() {
  return getChapters().filter((c) => c.priority !== 'JEE Main Deleted');
}
function getChapter(id) {
  const list = getChapters();
  return list.find((c) => c.id === id) || list[0];
}
function getChapterStepState(chId) {
  if (!state.chapterSteps[chId]) {
    state.chapterSteps[chId] = { steps: [false, false, false, false, false, false, false], completed: false };
  }
  return state.chapterSteps[chId];
}
function getExam() {
  return getExamById(state.profile?.examId || 'jee-main');
}
function getActivePattern() {
  const ex = getExam();
  const subjects = state.profile?.subjects?.length ? state.profile.subjects : ex.subjects;
  const def = buildDefaultExamPattern(ex.id, subjects);
  const saved = state.profile?.examPattern || {};
  return {
    ...def,
    ...saved,
    perSubjectQ: { ...def.perSubjectQ, ...(saved.perSubjectQ || {}) }
  };
}

function getCountdownInfo() {
  const now = new Date();
  const examStr = state.profile?.targetDate || getExam().defaultEnd || '2027-01-20';
  const prepStr = state.profile?.prepEndDate || getExam().defaultPrepEnd || '2027-01-10';
  const examEnd = new Date(`${examStr}T23:59:59`);
  const prepEnd = new Date(`${prepStr}T23:59:59`);
  const examDays = Math.max(0, Math.ceil((examEnd - now) / 86400000));
  const prepDays = Math.max(0, Math.ceil((prepEnd - now) / 86400000));
  const pyqBufferDays = Math.max(0, Math.round((examEnd - prepEnd) / 86400000));
  return { examDays, examStr, prepDays, prepStr, pyqBufferDays };
}
function getLeagueInfo(elo) {
  let idx = 0;
  for (let i = 0; i < LEAGUES.length; i++) if (elo >= LEAGUES[i].minElo) idx = i;
  const cur = LEAGUES[idx];
  const next = LEAGUES[idx + 1] || { name: 'Max Tier', minElo: cur.minElo + 500, svg: cur.svg };
  const pct = Math.min(100, Math.round(((elo - cur.minElo) / Math.max(1, next.minElo - cur.minElo)) * 100));
  return { ...cur, idx, next, pct, needed: Math.max(0, next.minElo - elo) };
}
function getPaceBadge(avgSec) {
  const target = getExam().paceSec || JEE_PACE_SEC_PER_Q;
  if (!avgSec || avgSec <= 0) return { label: 'No pace data', cls: '' };
  if (avgSec <= target * 0.85) return { label: `Fast (${fmtTime(avgSec)}/Q)`, cls: 'green-soft' };
  if (avgSec <= target) return { label: `On Pace (${fmtTime(avgSec)}/Q)`, cls: 'green-soft' };
  return { label: `Slow (${fmtTime(avgSec)}/Q vs ${fmtTime(target)})`, cls: 'bleed' };
}

function pushNotification(title, body) {
  state.notifications = state.notifications || [];
  state.notifications.unshift({ id: uid('ntf'), title, body, ts: new Date().toISOString(), read: false });
  if (state.notifications.length > 40) state.notifications = state.notifications.slice(0, 40);
}

function showPromotionOverlay(newLeague, elo) {
  const ov = document.getElementById('promotionOverlay');
  if (!ov) return;
  playSound('levelup');
  ov.hidden = false;
  ov.innerHTML = `
    <div class="overlay-card" style="text-align:center;border-color:var(--green)">
      <span class="badge green">LEAGUE PROMOTION</span>
      <div class="mt-2" style="display:flex;justify-content:center">
        <div class="league-crest-svg xl">${newLeague.svg}</div>
      </div>
      <h2 style="font-size:26px;margin:14px 0 4px">${esc(newLeague.name)}</h2>
      <div class="mono" style="color:var(--green);font-size:18px;font-weight:800">${elo} Elo · ${esc(newLeague.tier)}</div>
      <p class="small muted mt-1">Promoted through consistent study performance.</p>
      <button type="button" class="btn btn-lg mt-2" id="closePromoBtn" style="width:100%">Continue</button>
    </div>
  `;
  ov.querySelector('#closePromoBtn').onclick = () => { playSound('click'); ov.hidden = true; };
}

// Balanced, realistic Elo & Coin economy (no rapid 1-chapter league jumps)
function awardPerformance(eloDelta, coinAmt, reason = '', anchorEl = null, big = false, uniqueId = null, applyBoosters = false) {
  if (uniqueId && state.awardedXpIds[uniqueId]) return false;
  if (uniqueId) state.awardedXpIds[uniqueId] = new Date().toISOString();

  let finalElo = eloDelta;
  let finalCoins = coinAmt;
  const tags = [];

  if (applyBoosters && finalElo > 0 && state.activeBoosters?.elo15x) {
    finalElo = Math.round(finalElo * 1.5);
    state.activeBoosters.elo15x = false;
    tags.push('1.5x Elo');
  }
  if (applyBoosters && finalCoins > 0 && state.activeBoosters?.coin2x) {
    finalCoins *= 2;
    state.activeBoosters.coin2x = false;
    tags.push('2x Coins');
  }

  const prevLeague = getLeagueInfo(state.xp);
  state.xp = Math.max(100, state.xp + finalElo);
  state.coins = Math.max(0, state.coins + finalCoins);
  const newLeague = getLeagueInfo(state.xp);

  if (newLeague.idx > prevLeague.idx && finalElo > 0) {
    pushNotification('League Promoted', `You climbed into ${newLeague.name} (${state.xp} Elo).`);
    showPromotionOverlay(newLeague, state.xp);
  }

  const parts = [];
  if (finalElo !== 0) parts.push(`${finalElo > 0 ? '+' : ''}${finalElo} Elo`);
  if (finalCoins > 0) parts.push(`+${finalCoins} Coins`);
  const suffix = tags.length ? ` [${tags.join(' + ')}]` : '';
  const label = parts.join(' · ') + suffix;

  celebrate(label, anchorEl, big, big ? 'triumph' : (finalCoins > 0 && finalElo === 0 ? 'coin' : 'tick'));
  if (reason && label) showToast(`${reason} (${label})`);
  return true;
}

function logActivity(type, title, chapterId = '') {
  state.activityLog.push({ id: uid('act'), type, title, chapterId, ts: new Date().toISOString() });
  if (state.activityLog.length > 1200) state.activityLog = state.activityLog.slice(-1200);
  checkStreakMilestones();
}

function computeStreak() {
  const days = new Set(state.activityLog.map((a) => todayKey(new Date(a.ts))));
  if (!days.size) return 0;
  let s = 0; const d = new Date();
  if (!days.has(todayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(todayKey(d))) { s++; d.setDate(d.getDate() - 1); }
  return s;
}

// Consistent Streak Milestones (Zero Shields — Pure Consistency Rewards)
function checkStreakMilestones() {
  const s = computeStreak();
  state.streakMeta = state.streakMeta || { claimedMilestones: [] };
  const claimed = state.streakMeta.claimedMilestones || [];

  for (const m of STREAK_MILESTONES) {
    if (s >= m.days && !claimed.includes(m.days)) {
      claimed.push(m.days);
      state.streakMeta.claimedMilestones = claimed;
      pushNotification(`${m.days}-Day Streak Milestone!`, `${m.label}: earned +${m.coins} Coins & +${m.elo} Elo.`);
      awardPerformance(m.elo, m.coins, `${m.days}-Day Streak Milestone`, null, true);
    }
  }
  if (s >= 40 && s % 10 === 0 && !claimed.includes(s)) {
    claimed.push(s);
    state.streakMeta.claimedMilestones = claimed;
    pushNotification(`${s}-Day Streak Milestone!`, `Earned +500 Coins & +120 Elo for ${s} consecutive days.`);
    awardPerformance(120, 500, `${s}-Day Consistency Reward`, null, true);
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
  const c = qs.filter((q) => q.result === 'correct').length;
  const inc = qs.filter((q) => q.result === 'incorrect').length;
  const acc = (c + inc) ? Math.round((c / (c + inc)) * 100) : 70;
  const openM = state.mistakes.filter((m) => m.chapterId === chId && m.status !== 'resolved').length;
  let days = acc >= 85 && openM <= 1 ? 6 : acc >= 70 ? 4 : 2;
  if (cd.prepDays <= 10) days = Math.min(days, 2);
  else if (cd.prepDays <= 20) days = Math.min(days, 3);
  return { dateKey: addDaysKey(days), days, acc, openM };
}

function getNextRotationChapter(excludeId = '') {
  const queue = getRotationQueueForChapters(getChapters(), state.profile?.subjects || []);
  for (const ch of queue) {
    if (ch.id === excludeId) continue;
    if (!getChapterStepState(ch.id).completed) return ch;
  }
  return queue[0] || getChapters()[0];
}

function isRotationDueForActive() {
  const ch = getChapter(state.activeChapterId);
  if (!ch || getChapterStepState(ch.id).completed) return false;
  if (!state.chapterStartedAt[ch.id]) {
    state.chapterStartedAt[ch.id] = new Date().toISOString();
    return false;
  }
  const snoozedUntil = state.chapterSnoozedUntil?.[ch.id];
  if (snoozedUntil && Date.now() < new Date(snoozedUntil).getTime()) return false;
  const startedMs = new Date(state.chapterStartedAt[ch.id]).getTime();
  return (Date.now() - startedMs) >= 48 * 60 * 60 * 1000;
}

const BOUNTY_POOL = [
  { id: 'b-q15',  key: 'pyqs', title: 'Solve 15 Questions in Question Practice', target: 15, rewardCoins: 45 },
  { id: 'b-m20',  key: 'mins', title: 'Log 20+ Minutes of Lecture or Focus',     target: 20, rewardCoins: 35 },
  { id: 'b-q25',  key: 'pyqs', title: 'Solve 25 Questions in Question Practice', target: 25, rewardCoins: 70 },
  { id: 'b-m35',  key: 'mins', title: 'Log 35+ Minutes of Lecture or Focus',     target: 35, rewardCoins: 60 },
  { id: 'b-rev1', key: 'revs', title: 'Complete 1 Revision or Resolve 2 Errors', target: 1,  rewardCoins: 40 }
];

function getTodayBounties() {
  const tk = todayKey();
  if (!state.bounties[tk]) {
    state.bounties[tk] = [
      { ...BOUNTY_POOL[0], claimed: false },
      { ...BOUNTY_POOL[1], claimed: false }
    ];
  }
  const todayPyqs = state.exercises
    .filter((e) => todayKey(new Date(e.createdAt)) === tk)
    .reduce((s, e) => s + e.questions.length, 0);
  const todayFocusMins = Math.round(
    (state.focusSessions || []).filter((f) => todayKey(new Date(f.ts)) === tk).reduce((s, f) => s + f.sec, 0) / 60
  ) + state.activityLog.filter((a) => a.type === 'lecture' && todayKey(new Date(a.ts)) === tk).length * 5;
  const todayRevs = state.activityLog.filter((a) => a.type === 'revision' && todayKey(new Date(a.ts)) === tk).length;

  return state.bounties[tk].map((b) => {
    const progress = b.key === 'pyqs' ? todayPyqs : b.key === 'mins' ? todayFocusMins : todayRevs;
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
      attemptLabel: '',
      state: p.state || 'All India',
      district: p.district || 'General',
      elo: Number(p.xp || 500),
      studySec: Number(p.study_seconds || 0),
      streak: Number(p.streak || 0),
      chaptersDone: null,
      banner: /^bn-(10|[1-9])$/.test(p.active_banner || '') ? p.active_banner : 'bn-1',
      frame: 'fr-1',
      crest: 'cr-1',
      title: p.rank_name || 'Initiate',
      bio: '',
      avatarPhoto: p.avatar_photo || '',
      isMe: false,
      isBot: false
    }));
  const me = {
    id: 'me',
    name: state.profile.name || 'You',
    exam: userExam,
    attemptLabel: [state.profile.attemptLabel, state.profile.stageLabel].filter(Boolean).join(' · '),
    state: state.profile.state || 'Tripura',
    district: state.profile.district || 'North Tripura',
    elo: state.xp,
    studySec: getStudyTimeBreakdown().totalSec,
    streak: computeStreak(),
    chaptersDone: getActiveSyllabusChapters().filter((c) => getChapterStepState(c.id).completed).length,
    banner: state.store?.equippedBanner || 'bn-1',
    frame: state.store?.equippedFrame || 'fr-1',
    crest: state.store?.equippedCrest || 'cr-1',
    title: state.store?.equippedTitle || 'Initiate',
    bio: state.profile.bio || '',
    avatarPhoto: state.profile.avatarPhoto || '',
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
  if (!navigator.onLine || leaderboardFetchPending) return;
  if (Date.now() - leaderboardFetchedAt < 45000) return;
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
  syncAudioConfig();
  await saveLocalState(state);
  syncManager.schedulePush(state);
  renderGlobalHud();
}

// ================= GLOBAL HUD & SIDEBAR FOOTER =================
function updateAuthVisibility() {
  const signedIn = Boolean(syncManager.user);
  document.getElementById('sidebarSignInBtn').hidden = signedIn;
  document.getElementById('sidebarSettingsFooterBtn').hidden = !signedIn;
  const hudSign = document.getElementById('hudSignInBtn');
  if (hudSign) hudSign.hidden = signedIn;
}

function renderGlobalHud() {
  const ch = getChapter(state.activeChapterId);
  const subjShort = (ch?.subject || 'GEN').slice(0, 4).toUpperCase();

  const avWrap = document.getElementById('hudAvatarWrap');
  avWrap.className = `avatar-ring frame-${state.store?.equippedFrame || 'fr-1'}`;
  avWrap.innerHTML = renderAvatarInner(state.profile.avatarPhoto);

  document.getElementById('hudName').textContent = state.profile.name || 'Aspirant';
  const subParts = [state.profile.examName, state.profile.stageLabel || state.profile.attemptLabel].filter(Boolean);
  document.getElementById('hudExam').textContent = subParts.join(' · ');

  document.getElementById('hudActiveChapter').textContent = ch?.name || 'Select Chapter';
  document.getElementById('hudActiveSubject').textContent = subjShort;
  document.getElementById('hudStreakVal').textContent = `${computeStreak()}d`;
  document.getElementById('hudCoinsVal').textContent = state.coins;
  document.getElementById('hudXpVal').textContent = `${state.xp} Elo`;

  const unread = (state.notifications || []).filter((n) => !n.read).length;
  const badge = document.getElementById('notifBadge');
  if (unread > 0) {
    badge.textContent = String(unread);
    badge.hidden = false;
  } else {
    badge.textContent = '';
    badge.hidden = true;
  }
}

function setView(view) {
  if (currentView === 'workspace' && view !== 'workspace') stopWatchPulse();
  playSound('tab');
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
  if (currentView === 'workspace') renderWorkspace(el);
  else if (currentView === 'dashboard') renderDashboard(el);
  else if (currentView === 'chapters') renderChapterMap(el);
  else if (currentView === 'practice') renderPracticeTab(el);
  else if (currentView === 'revision') renderRevisionTab(el);
  else if (currentView === 'mocks') renderMockTests(el);
  else if (currentView === 'timer') renderFocusTimer(el);
  else if (currentView === 'leagues') renderLeagues(el);
  else if (currentView === 'store') renderStore(el);
  else if (currentView === 'stats') renderOverallStats(el);
  else if (currentView === 'settings') renderSettings(el);
}

function renderAll() {
  updateAuthVisibility();
  renderGlobalHud();
  renderView();
}

// ================= 1. ACTIVE CHAPTER WORKSPACE (Default Entry — 7-Step Sequential Pipeline) =================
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
  const ch = getChapter(state.activeChapterId);
  if (!state.chapterStartedAt[ch.id]) state.chapterStartedAt[ch.id] = new Date().toISOString();
  const st = getChapterStepState(ch.id);
  const stepIdx = state.activeStep ?? 0;
  const stepDef = PIPELINE_STEPS[stepIdx];
  const nextRot = getNextRotationChapter(ch.id);
  const rotationDue = isRotationDueForActive();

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
          <div><span class="badge green-soft">Step ${stepIdx + 1} of 7</span><h2 class="mt-1">${esc(stepDef.title)} — ${esc(ch.name)}</h2></div>
          ${st.steps[stepIdx] ? '<span class="badge green">Done</span>' : ''}
        </div>
        <p class="muted">${esc(stepDef.desc)}</p>
        <div class="row mt-2">
          <button type="button" class="btn btn-lg" id="completeSimpleStepBtn">${st.steps[stepIdx] ? 'Next Step →' : 'Mark Complete (+5 Coins) →'}</button>
          <button type="button" class="btn btn-secondary" id="switchChFromWorkBtn">Switch Chapter</button>
        </div>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Pipeline Progress</div><div class="val">${st.steps.filter(Boolean).length} / 7</div></div>
      <div class="stat-card mb-1"><div class="label">Active Subject</div><div class="val" style="font-size:16px">${esc(ch.subject)}</div></div>
      <div class="stat-card"><div class="label">Prep End Left</div><div class="val" style="color:var(--green)">${getCountdownInfo().prepDays}d</div></div>
    `;
  } else if (stepIdx === 2) {
    const lecPct = lec.totalSec > 0 ? Math.min(100, Math.round((lec.watchedSec / lec.totalSec) * 100)) : 0;
    const totalBlocks5m = Math.max(1, Math.round((lec.totalSec || 3600) / 300));
    const doneBlocks5m = Math.floor((lec.watchedSec || 0) / 300);
    mainHtml = `
      <div class="panel">
        <div class="panel-header">
          <div><span class="badge green-soft">Step 3 of 7 · Watch Pulse</span><h2 class="mt-1">Watch Lecture — ${esc(ch.name)}</h2></div>
          <div class="row" style="gap:6px">
            <button type="button" class="btn btn-sm ${lec.mode === 'auto' ? '' : 'btn-secondary'}" id="modeAutoBtn">YouTube</button>
            <button type="button" class="btn btn-sm ${lec.mode === 'mirror' ? '' : 'btn-secondary'}" id="modeMirrorBtn">Study Mirror</button>
            <button type="button" class="btn btn-sm ${lec.mode === 'manual' ? '' : 'btn-secondary'}" id="modeManualBtn">Manual</button>
          </div>
        </div>

        ${lec.mode === 'auto' ? `
          <div class="row mb-2">
            <input type="text" id="lecYtUrl" placeholder="Paste YouTube lecture link..." value="${esc(lec.ytUrl || '')}" style="flex:1" />
            <button type="button" class="btn btn-secondary" id="loadYtBtn">Load Video</button>
          </div>
          ${lec.ytId ? `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:10px;margin-bottom:14px;border:1px solid var(--border);background:#000"><div id="ytPlayerMount" style="position:absolute;top:0;left:0;width:100%;height:100%"></div></div>` : ''}
        ` : lec.mode === 'mirror' ? `
          <div class="stat-card mb-2">
            <div class="small"><strong>Study Mirror Mode:</strong> Watching on PW, Unacademy, or offline? Pick your playback speed and start the pulse — every <strong>5 minutes</strong> earns <strong>+1 Elo & +2 Coins</strong>.</div>
          </div>
        ` : ''}

        <div class="grid-3 mb-2">
          <label class="field">Lecture Length (min)<input type="number" id="lecDurMin" min="5" max="900" value="${Math.round((lec.totalSec || 3600) / 60)}" /></label>
          <label class="field">Playback Speed
            <select id="lecSpeed">${[1, 1.25, 1.5, 1.75, 2].map((sp) => `<option value="${sp}" ${(lec.speed || 1.5) === sp ? 'selected' : ''}>${sp}x</option>`).join('')}</select>
          </label>
          ${lec.mode !== 'manual' ? `
            <div class="field">Watch Pulse<button type="button" class="btn ${watchPulseRunning ? 'btn-bleed' : ''}" id="togglePulseBtn">${watchPulseRunning ? 'Pause Pulse' : 'Start Pulse'}</button></div>
          ` : `<div class="field">5m Segments<span class="badge green-soft mono" style="padding:9px 12px">${doneBlocks5m} / ${totalBlocks5m} (5m)</span></div>`}
        </div>

        <div class="progress-bar mb-1"><span id="lecProgFill" style="width:${lecPct}%"></span></div>
        <div class="row space-between small muted mb-2">
          <span id="lecWatchLabel" class="mono">Watched: ${fmtTime(lec.watchedSec)} / ${fmtTime(lec.totalSec)} (${lecPct}%)</span>
          <span>50%: ${lec.halfClaimed ? 'Done' : '+10 Elo'} · 100%: ${lec.fullClaimed ? 'Done' : '+20 Elo'}</span>
        </div>

        <!-- 5m / 10m Quick Watch Checkpoints (Always accessible for logging watched segments) -->
        <div class="row mb-2" style="gap:7px">
          <button type="button" class="btn btn-secondary btn-sm" id="add5mBtn">+5m Watched (+1 Elo · +2 Coins)</button>
          <button type="button" class="btn btn-secondary btn-sm" id="add10mBtn">+10m Watched (+2 Elo · +4 Coins)</button>
          <button type="button" class="btn btn-secondary btn-sm" id="add30mBtn">+30m Watched (+6 Elo)</button>
          <button type="button" class="btn btn-sm" id="markFullLecBtn">Complete Full Lecture</button>
        </div>

        <button type="button" class="btn" id="nextFromLecBtn" ${st.steps[2] ? '' : 'disabled'}>Proceed to Question Practice →</button>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Lecture Progress</div><div class="val" style="color:var(--green)">${lecPct}%</div><div class="sub">${fmtTime(lec.watchedSec)} watched</div></div>
      <div class="stat-card mb-1"><div class="label">5m Checkpoints</div><div class="val" style="font-size:16px">${doneBlocks5m} / ${totalBlocks5m}</div><div class="sub">+1 Elo · +2 Coins per 5m</div></div>
      <div class="stat-card"><div class="label">Milestones</div><div class="small muted mt-1">50%: ${lec.halfClaimed ? 'Done' : '+10 Elo · +15 Coins'}<br>100%: ${lec.fullClaimed ? 'Done' : '+20 Elo · +30 Coins'}</div></div>
    `;
  } else if (stepIdx === 3) {
    mainHtml = `
      <div class="panel">
        <div class="panel-header"><div><span class="badge green-soft">Step 4 of 7</span><h2 class="mt-1">Question Practice — ${esc(ch.name)}</h2></div></div>
        <p class="muted small">Open Question Practice for <strong>${esc(ch.name)}</strong>. Your score determines Elo and Coins.</p>
        <div class="row mt-2">
          <button type="button" class="btn btn-lg" id="launchPracticeBtn">Open Question Practice →</button>
          ${allQ.length > 0 ? '<button type="button" class="btn btn-secondary" id="skipToAnalyseBtn">Go to Step 5: Analyse →</button>' : ''}
        </div>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Chapter Questions</div><div class="val">${allQ.length}</div><div class="sub">${cCount}C · ${iCount}W</div></div>
      <div class="stat-card"><div class="label">Accuracy</div><div class="val">${acc === null ? '—' : acc + '%'}</div><div class="sub">Wrong: ${iCount}</div></div>
    `;
  } else if (stepIdx === 4) {
    const pace = getPaceBadge(avgSec);
    mainHtml = `
      <div class="panel">
        <div class="panel-header"><div><span class="badge green-soft">Step 5 of 7</span><h2 class="mt-1">Analyse Questions & Answers</h2></div><span class="badge ${pace.cls}">${pace.label}</span></div>
        <div class="grid-3 mb-2">
          <div class="stat-card"><div class="label">Accuracy</div><div class="val" style="color:var(--green)">${acc === null ? '—' : acc + '%'}</div></div>
          <div class="stat-card"><div class="label">Negative Bleed</div><div class="val" style="color:var(--bleed-text)">-${iCount}</div></div>
          <div class="stat-card"><div class="label">Avg Speed</div><div class="val">${fmtTime(avgSec)}</div></div>
        </div>
        <button type="button" class="btn btn-lg" id="completeAnalyseBtn">Analysis Complete → Error Notebook</button>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Practice Sessions</div><div class="val">${exs.length}</div></div>
      <div class="stat-card"><div class="label">Open Errors</div><div class="val" style="color:${openMistakes.length ? 'var(--bleed-text)' : 'var(--green)'}">${openMistakes.length}</div></div>
    `;
  } else if (stepIdx === 5) {
    mainHtml = `
      <div class="panel">
        <div class="panel-header"><div><span class="badge green-soft">Step 6 of 7</span><h2 class="mt-1">Error Notebook Log — ${esc(ch.name)}</h2></div><span class="badge ${openMistakes.length ? 'bleed' : 'green-soft'}">${openMistakes.length} open</span></div>
        ${openMistakes.length ? openMistakes.map((m) => `
          <div class="row space-between" style="padding:9px 12px;background:var(--panel-2);border:1px solid var(--border);border-radius:8px;margin-bottom:7px">
            <div class="small"><strong>Q${m.qNum}</strong> · ${fmtTime(m.solveSec)} ${m.reasons?.length ? '· ' + esc(m.reasons.join(', ')) : ''}</div>
            <button type="button" class="btn btn-sm" data-resolve-m="${m.id}">Resolved (+5 Elo)</button>
          </div>
        `).join('') : '<p class="muted small">No open errors logged for this chapter.</p>'}
        <div class="row mt-2">
          <input type="text" id="manualErrInput" placeholder="Log an error pattern or weak concept..." style="flex:1" />
          <button type="button" class="btn btn-secondary" id="addManualErrBtn">+ Log</button>
        </div>
        <div class="row mt-2">
          <button type="button" class="btn btn-lg" id="goStep7Btn">Continue to Revision Date →</button>
          <button type="button" class="btn btn-secondary" id="finishViaErrorBtn">Finish Chapter & Rotate →</button>
        </div>
      </div>
    `;
    rightStatsHtml = `<div class="stat-card"><div class="label">Next in Rotation</div><div class="val" style="font-size:15px">${esc(nextRot.name)}</div><div class="sub">${esc(nextRot.subject)} · ${esc(nextRot.priority)}</div></div>`;
  } else {
    const autoRev = calculateAutoRevisionDate(ch.id);
    const curRev = state.revisions[ch.id]?.nextDate || autoRev.dateKey;
    mainHtml = `
      <div class="panel">
        <div class="panel-header"><div><span class="badge green-soft">Step 7 of 7 · Auto-Calculated</span><h2 class="mt-1">Schedule Revision Date</h2></div></div>
        <div class="stat-card mb-2">
          <div class="label">Recommended Revision Date</div>
          <div class="val" style="color:var(--green)">${autoRev.dateKey} (in ${autoRev.days}d)</div>
          <div class="sub">Aligned to Prep End Date (${getCountdownInfo().prepStr}, ${getCountdownInfo().prepDays}d left), ${autoRev.acc}% accuracy, and ${autoRev.openM} open errors.</div>
        </div>
        <label class="field mb-2">Revision Date<input type="date" id="revDateInput" value="${curRev}" /></label>
        <button type="button" class="btn btn-lg" id="confirmRevFinishBtn">Lock Revision & Load ${esc(nextRot.name)} →</button>
      </div>
    `;
    rightStatsHtml = `<div class="stat-card"><div class="label">Next Rotating Chapter</div><div class="val" style="font-size:15px">${esc(nextRot.name)}</div><div class="sub">${esc(nextRot.subject)} · ${esc(nextRot.priority)}</div></div>`;
  }

  const firstOpenStep = st.steps.findIndex((done) => !done);
  const lastUnlocked = firstOpenStep < 0 ? 6 : firstOpenStep;

  el.innerHTML = `
    ${rotationDue ? `
      <div class="momentum-banner">
        <div class="row space-between">
          <div>
            <strong>48-Hour Rotation Ready</strong>
            <div class="small muted">You have worked on ${esc(ch.name)} for 48+ hours. Rotate to <strong>${esc(nextRot.subject)}: ${esc(nextRot.name)}</strong> (progress stays saved)?</div>
          </div>
          <div class="row">
            <button type="button" class="btn btn-sm" id="rotateNowBtn">Rotate Subject →</button>
            <button type="button" class="btn btn-secondary btn-sm" id="stay24hBtn">Stay +24h</button>
          </div>
        </div>
      </div>
    ` : ''}

    ${momentumBanner ? `
      <div class="momentum-banner">
        <div class="row space-between">
          <div><strong>${esc(momentumBanner.title)}</strong><div class="small muted">${esc(momentumBanner.subtitle)}</div></div>
          <button type="button" class="btn btn-secondary btn-sm" id="dismissMomBtn">✕</button>
        </div>
      </div>
    ` : ''}

    <div class="pipeline-rail">
      ${PIPELINE_STEPS.map((s) => {
        const locked = s.idx > lastUnlocked;
        return `
          <button type="button" class="pipe-node ${stepIdx === s.idx ? 'active' : ''} ${st.steps[s.idx] ? 'done' : ''}" data-pipe-step="${s.idx}" ${locked ? 'disabled title="Complete the previous step first"' : ''}>
            <span class="pipe-num">${st.steps[s.idx] ? '✓' : s.idx + 1}</span>
            <span>${esc(s.short)}</span>
          </button>
        `;
      }).join('')}
    </div>

    <div class="workspace-grid">
      <div>${mainHtml}</div>
      <div class="panel">
        <div class="panel-header"><h3>Step Stats</h3><span class="badge green-soft">${esc(ch.priority)}</span></div>
        ${rightStatsHtml}
      </div>
    </div>
  `;

  const rotBtn = el.querySelector('#rotateNowBtn');
  if (rotBtn) rotBtn.onclick = () => {
    momentumBanner = { title: 'Subject Rotated', subtitle: `${ch.name} progress saved. Now active: ${nextRot.subject} — ${nextRot.name}.` };
    activateChapter(nextRot.id, true);
  };
  const stayBtn = el.querySelector('#stay24hBtn');
  if (stayBtn) stayBtn.onclick = () => {
    state.chapterSnoozedUntil[ch.id] = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    commitState(); renderWorkspace(el);
    showToast('Extended active chapter by 24 hours.');
  };
  const disMom = el.querySelector('#dismissMomBtn');
  if (disMom) disMom.onclick = () => { momentumBanner = null; renderWorkspace(el); };

  el.querySelectorAll('[data-pipe-step]').forEach((b) => {
    b.onclick = () => { playSound('click'); state.activeStep = +b.dataset.pipeStep; commitState(); renderWorkspace(el); };
  });

  if (stepIdx === 0 || stepIdx === 1) {
    el.querySelector('#completeSimpleStepBtn').onclick = (e) => {
      if (!st.steps[stepIdx]) {
        st.steps[stepIdx] = true;
        awardPerformance(0, 5, `${stepDef.short} complete`, e.currentTarget, false, `step-${ch.id}-${stepIdx}`);
        logActivity('step', `${stepDef.short} — ${ch.name}`, ch.id);
      }
      state.activeStep = stepIdx + 1;
      commitState(); renderWorkspace(el);
    };
    const swBtn = el.querySelector('#switchChFromWorkBtn');
    if (swBtn) swBtn.onclick = () => setView('chapters');
  } else if (stepIdx === 2) {
    const saveLec = () => { state.lectures[ch.id] = lec; commitState(); };
    el.querySelector('#modeAutoBtn').onclick = () => { lec.mode = 'auto'; saveLec(); renderWorkspace(el); };
    el.querySelector('#modeMirrorBtn').onclick = () => { lec.mode = 'mirror'; saveLec(); renderWorkspace(el); };
    el.querySelector('#modeManualBtn').onclick = () => { lec.mode = 'manual'; saveLec(); renderWorkspace(el); };
    el.querySelector('#lecDurMin').onchange = (e) => { lec.totalSec = Math.max(300, (+e.target.value || 60) * 60); saveLec(); renderWorkspace(el); };
    el.querySelector('#lecSpeed').onchange = (e) => {
      lec.speed = +e.target.value;
      try { ytPlayer?.setPlaybackRate?.(lec.speed); } catch {}
      saveLec();
    };
    const loadYt = el.querySelector('#loadYtBtn');
    if (loadYt) loadYt.onclick = () => {
      const raw = el.querySelector('#lecYtUrl').value.trim(), id = extractYtId(raw);
      if (!id) return showToast('Enter a valid YouTube link.');
      lec.ytUrl = raw; lec.ytId = id; saveLec(); renderWorkspace(el);
    };
    const checkChests = (anchor) => {
      const pct = lec.totalSec > 0 ? (lec.watchedSec / lec.totalSec) * 100 : 0;
      if (pct >= 50 && !lec.halfClaimed) {
        lec.halfClaimed = true;
        awardPerformance(10, 15, '50% Lecture Milestone', anchor, true);
        logActivity('lecture', `50% Lecture — ${ch.name}`, ch.id);
      }
      if (pct >= 98 && !lec.fullClaimed) {
        lec.fullClaimed = true; st.steps[2] = true;
        awardPerformance(20, 30, '100% Lecture Complete', anchor, true);
        logActivity('lecture', `Completed Lecture — ${ch.name}`, ch.id);
        const nxt = document.getElementById('nextFromLecBtn');
        if (nxt) nxt.disabled = false;
      }
    };
    const pulseBtn = el.querySelector('#togglePulseBtn');
    if (pulseBtn) pulseBtn.onclick = (e) => {
      if (watchPulseRunning) {
        clearInterval(watchPulseInterval); watchPulseInterval = null; watchPulseRunning = false;
        renderWorkspace(el);
        return;
      }
      if (lec.mode === 'auto' && (!ytPlayer?.getPlayerState || !window.YT?.PlayerState)) {
        return showToast('Load a YouTube video first, or switch to Study Mirror mode.');
      }
      watchPulseRunning = true;
      let lastMediaTime = null;
      e.currentTarget.textContent = 'Pause Pulse';
      e.currentTarget.className = 'btn btn-bleed';

      watchPulseInterval = setInterval(() => {
        let progressed = false;
        if (lec.mode === 'mirror') {
          lec.watchedSec = Math.min(lec.totalSec, (lec.watchedSec || 0) + (lec.speed || 1));
          progressed = true;
        } else if (ytPlayer && ytPlayer.getPlayerState() === window.YT.PlayerState.PLAYING) {
          const mediaTime = Number(ytPlayer.getCurrentTime?.() || 0);
          if (lastMediaTime !== null) {
            const delta = mediaTime - lastMediaTime;
            if (delta > 0 && delta <= Math.max(2.6, (lec.speed || 1) * 1.35)) {
              lec.watchedSec = Math.min(lec.totalSec, (lec.watchedSec || 0) + delta);
              progressed = true;
            }
          }
          lastMediaTime = mediaTime;
        } else {
          lastMediaTime = null;
        }
        if (!progressed) return;

        watchPulseAccumSec += 1;
        // 5-minute watch tick: +1 Elo · +2 Coins
        if (watchPulseAccumSec >= 300) {
          watchPulseAccumSec -= 300;
          awardPerformance(1, 2, '5m Lecture Watch Complete');
          logActivity('lecture', `Watched 5m — ${ch.name}`, ch.id);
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
      }, 1000);
    };

    const addWatchBlock = (secToAdd, eloAmt, coinAmt, label, anchor) => {
      lec.watchedSec = Math.min(lec.totalSec, (lec.watchedSec || 0) + secToAdd);
      awardPerformance(eloAmt, coinAmt, label, anchor);
      logActivity('lecture', `${label} — ${ch.name}`, ch.id);
      checkChests(anchor);
      saveLec();
      renderWorkspace(el);
    };
    el.querySelector('#add5mBtn').onclick = (e) => addWatchBlock(300, 1, 2, '+5m Lecture Watched', e.currentTarget);
    el.querySelector('#add10mBtn').onclick = (e) => addWatchBlock(600, 2, 4, '+10m Lecture Watched', e.currentTarget);
    el.querySelector('#add30mBtn').onclick = (e) => addWatchBlock(1800, 6, 12, '+30m Lecture Watched', e.currentTarget);
    el.querySelector('#markFullLecBtn').onclick = (e) => {
      const remBlocks = Math.max(0, Math.floor(Math.max(0, lec.totalSec - (lec.watchedSec || 0)) / 300));
      lec.watchedSec = lec.totalSec;
      if (remBlocks > 0) awardPerformance(remBlocks, remBlocks * 2, `Logged ${remBlocks * 5}m`, e.currentTarget);
      checkChests(e.currentTarget);
      saveLec();
      renderWorkspace(el);
    };
    el.querySelector('#nextFromLecBtn').onclick = () => { state.activeStep = 3; commitState(); renderWorkspace(el); };

    if (lec.mode === 'auto' && lec.ytId) {
      loadYtApi().then(() => {
        const mount = document.getElementById('ytPlayerMount');
        if (mount) {
          ytPlayer = new window.YT.Player('ytPlayerMount', {
            videoId: lec.ytId,
            playerVars: { rel: 0, modestbranding: 1 },
            events: { onReady: (ev) => { try { ev.target.setPlaybackRate(lec.speed || 1); } catch {} } }
          });
        }
      });
    }
  } else if (stepIdx === 3) {
    el.querySelector('#launchPracticeBtn').onclick = () => setView('practice');
    const sk = el.querySelector('#skipToAnalyseBtn');
    if (sk) sk.onclick = () => { st.steps[3] = true; state.activeStep = 4; commitState(); renderWorkspace(el); };
  } else if (stepIdx === 4) {
    el.querySelector('#completeAnalyseBtn').onclick = (e) => {
      st.steps[4] = true;
      awardPerformance(8, 10, 'Analysis Complete', e.currentTarget, false, `step-${ch.id}-4`);
      logActivity('step', `Analysed Q&A — ${ch.name}`, ch.id);
      state.activeStep = 5; commitState(); renderWorkspace(el);
    };
  } else if (stepIdx === 5) {
    el.querySelectorAll('[data-resolve-m]').forEach((b) => {
      b.onclick = () => {
        const m = state.mistakes.find((x) => x.id === b.dataset.resolveM);
        if (m) { m.status = 'resolved'; awardPerformance(5, 5, 'Error Resolved', b); logActivity('revision', `Resolved error in ${ch.name}`, ch.id); commitState(); renderWorkspace(el); }
      };
    });
    el.querySelector('#addManualErrBtn').onclick = () => {
      const txt = el.querySelector('#manualErrInput').value.trim(); if (!txt) return;
      state.mistakes.push({ id: uid('ms'), chapterId: ch.id, qNum: openMistakes.length + 1, solveSec: 0, reasons: [txt], status: 'open', createdAt: new Date().toISOString() });
      playSound('click'); commitState(); renderWorkspace(el);
    };
    el.querySelector('#goStep7Btn').onclick = () => {
      st.steps[5] = true; state.activeStep = 6; commitState(); renderWorkspace(el);
    };
    el.querySelector('#finishViaErrorBtn').onclick = (e) => {
      st.steps[5] = true; st.completed = true;
      awardPerformance(35, 40, `${ch.name} Completed`, e.currentTarget, true, `ch-done-${ch.id}`);
      logActivity('complete', `Completed ${ch.name}`, ch.id);
      momentumBanner = { title: `${ch.name} Completed`, subtitle: `Auto-loaded next chapter: ${nextRot.subject} — ${nextRot.name}.` };
      activateChapter(nextRot.id, true);
    };
  } else {
    el.querySelector('#confirmRevFinishBtn').onclick = (e) => {
      const dt = el.querySelector('#revDateInput').value || addDaysKey(4);
      state.revisions[ch.id] = { nextDate: dt, history: state.revisions[ch.id]?.history || [] };
      st.steps[6] = true; st.completed = true;
      awardPerformance(40, 45, `${ch.name} Mastered & Scheduled`, e.currentTarget, true, `ch-revdone-${ch.id}`);
      logActivity('complete', `Scheduled revision & finished ${ch.name}`, ch.id);
      momentumBanner = { title: `${ch.name} Complete`, subtitle: `Revision locked for ${dt}. Loaded ${nextRot.subject} — ${nextRot.name}.` };
      activateChapter(nextRot.id, true);
    };
  }
}

// ================= 2. DASHBOARD (Command Center — Dual Countdowns & Streak Milestones) =================
function renderDashboard(el) {
  const cd = getCountdownInfo();
  const league = getLeagueInfo(state.xp);
  const ch = getChapter(state.activeChapterId);
  const nextCh = getNextRotationChapter(ch?.id);
  const streak = computeStreak();
  const bounties = getTodayBounties();
  const activeSyllabus = getActiveSyllabusChapters();
  const doneCount = activeSyllabus.filter((c) => getChapterStepState(c.id).completed).length;

  el.innerHTML = `
    ${(state.activeBoosters?.coin2x || state.activeBoosters?.elo15x || state.activeBoosters?.mock2x) ? `
      <div class="momentum-banner">
        <div class="row space-between">
          <span class="small"><strong>Active Session Boosters:</strong> ${[
            state.activeBoosters.elo15x ? '1.5x Elo Boost' : '',
            state.activeBoosters.coin2x ? '2x Coin Surge' : '',
            state.activeBoosters.mock2x ? '2x Mock Elo Overdrive' : ''
          ].filter(Boolean).join(' · ')}</span>
          <span class="badge green">ARMED</span>
        </div>
      </div>
    ` : ''}

    <div class="panel">
      <div class="panel-header">
        <div>
          <h2>Command Center</h2>
          <div class="small muted">${esc(state.profile.examName)} · ${esc([state.profile.stageLabel, state.profile.attemptLabel].filter(Boolean).join(' · '))}</div>
        </div>
        <button type="button" class="badge green-soft" id="dashLeaguePill" style="border:none;cursor:pointer">
          <span class="league-crest-svg">${league.svg}</span>
          <span>${esc(league.name)} · ${state.xp} Elo</span>
        </button>
      </div>

      <div class="grid-4 mb-2">
        <div class="stat-card">
          <div class="label">Prep End Countdown</div>
          <div class="val" style="color:var(--green)">${cd.prepDays}d</div>
          <div class="sub">Finish syllabus by ${esc(cd.prepStr)}</div>
        </div>
        <div class="stat-card">
          <div class="label">Exam Day Countdown</div>
          <div class="val">${cd.examDays}d</div>
          <div class="sub">${esc(cd.examStr)} (${cd.pyqBufferDays}d PYQ sprint)</div>
        </div>
        <div class="stat-card">
          <div class="label">Chapters Cleared</div>
          <div class="val">${doneCount} / ${activeSyllabus.length}</div>
          <div class="sub">Priority Rotation</div>
        </div>
        <div class="stat-card">
          <div class="label">Total Study Time</div>
          <div class="val">${fmtHrs(getStudyTimeBreakdown().totalSec)}</div>
          <div class="sub">Auto + Focus Timer</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="stat-card">
          <div class="row space-between"><span class="label">Consistent Streak Rewards</span><span class="mono small" style="color:var(--green)">${streak}d active</span></div>
          <div class="milestone-track">
            ${STREAK_MILESTONES.map((m) => `
              <div class="ms-node ${streak >= m.days ? 'hit' : ''}">
                <div class="mono"><strong>${m.days}d</strong></div>
                <div>+${m.coins}C · +${m.elo}E</div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="stat-card">
          <div class="row space-between"><span class="label">League Progress (to 10,000 Legend)</span><span class="small mono" style="color:var(--green)">${league.pct}%</span></div>
          <div class="small mt-1"><strong>${esc(league.name)}</strong> → ${esc(league.next.name)} (${league.needed} Elo left)</div>
          <div class="progress-bar mt-1"><span style="width:${league.pct}%"></span></div>
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="panel">
        <div class="panel-header"><h3>Active Chapter</h3><button type="button" class="btn btn-secondary btn-sm" id="dashMapBtn">Chapter Map</button></div>
        <div class="stat-card mb-1">
          <div class="row space-between"><span class="label">${esc(ch.subject)} · ${esc(ch.priority)}</span><span class="badge green-soft">Step ${(state.activeStep || 0) + 1} / 7</span></div>
          <div style="font-weight:750;font-size:17px;margin:6px 0 4px">${esc(ch.name)}</div>
          <div class="small muted mb-2">${esc(PIPELINE_STEPS[state.activeStep || 0].title)}</div>
          <div class="row">
            <button type="button" class="btn" id="dashResumeBtn">Continue Active Chapter →</button>
            <button type="button" class="btn btn-secondary" id="dashPracBtn">Question Practice</button>
          </div>
        </div>
        <div class="stat-card">
          <div class="label">Next in Subject Rotation</div>
          <div class="small mt-1"><strong>${esc(nextCh.name)}</strong> <span class="muted">(${esc(nextCh.subject)} · ${esc(nextCh.priority)})</span></div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h3>Daily Bounties</h3><span class="small muted">Auto-tracked · Manual claim</span></div>
        ${bounties.map((b) => `
          <div class="stat-card mb-1">
            <div class="row space-between">
              <div class="small"><strong>${esc(b.title)}</strong><div class="muted mono">${Math.min(b.progress, b.target)} / ${b.target}</div></div>
              <button type="button" class="btn btn-sm ${b.claimed ? 'btn-secondary' : ''}" data-claim-bounty="${b.id}" ${(!b.ready || b.claimed) ? 'disabled' : ''}>
                ${b.claimed ? 'Claimed' : b.ready ? `Claim +${b.rewardCoins}` : `${b.rewardCoins} Coins`}
              </button>
            </div>
            <div class="progress-bar mt-1"><span style="width:${Math.min(100, Math.round((b.progress / b.target) * 100))}%"></span></div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  el.querySelector('#dashLeaguePill').onclick = () => setView('leagues');
  el.querySelector('#dashMapBtn').onclick = () => setView('chapters');
  el.querySelector('#dashResumeBtn').onclick = () => setView('workspace');
  el.querySelector('#dashPracBtn').onclick = () => setView('practice');
  const tk = todayKey();
  el.querySelectorAll('[data-claim-bounty]').forEach((btn) => {
    btn.onclick = () => {
      const item = (state.bounties[tk] || []).find((x) => x.id === btn.dataset.claimBounty);
      if (!item || item.claimed) return;
      item.claimed = true;
      const mult = state.activeBoosters?.bountyDouble ? 2 : 1;
      awardPerformance(0, item.rewardCoins * mult, 'Bounty Claimed', btn, true);
      commitState(); renderDashboard(el);
    };
  });
}

// ================= 3. CHAPTER MAP =================
function renderChapterMap(el) {
  const allChapters = getChapters();
  const subjects = ['All', ...new Set([...(state.profile.subjects || []), ...allChapters.map((c) => c.subject)])];
  const isJee = state.profile.examId === 'jee-main' || state.profile.examId === 'jee-adv';
  const prioOpts = isJee
    ? ['All', 'Priority 1', 'Priority 2', 'Priority 3', 'Others', 'JEE Main Deleted']
    : ['All', 'Priority 1', 'Priority 2', 'Priority 3', 'Others'];

  const filtered = allChapters.filter((c) => {
    if (mapFilter.subject !== 'All' && c.subject !== mapFilter.subject) return false;
    if (mapFilter.priority !== 'All' && c.priority !== mapFilter.priority) return false;
    if (mapFilter.search && !c.name.toLowerCase().includes(mapFilter.search.toLowerCase())) return false;
    return true;
  });

  el.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <div><h2>Chapter Map — ${esc(state.profile.examName)}</h2><div class="small muted">Select one chapter to isolate it in Active Chapter.</div></div>
        <span class="badge green-soft">${filtered.length} chapters</span>
      </div>

      <details class="stat-card mb-2">
        <summary style="cursor:pointer;font-weight:700;font-size:13px">+ Add Custom Chapter</summary>
        <div class="grid-4 mt-1">
          <input type="text" id="newChName" placeholder="Chapter title..." />
          <select id="newChSubj">${(state.profile.subjects || ['General']).map((s) => `<option>${esc(s)}</option>`).join('')}</select>
          <select id="newChPrio"><option>Priority 1</option><option>Priority 2</option><option>Priority 3</option><option>Others</option></select>
          <button type="button" class="btn btn-sm" id="addCustomChBtn">Add Chapter</button>
        </div>
      </details>

      <div class="grid-3 mb-2">
        <input type="text" id="mapSearch" placeholder="Search chapter..." value="${esc(mapFilter.search)}" />
        <select id="mapSubj">${subjects.map((s) => `<option ${mapFilter.subject === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
        <select id="mapPrio">${prioOpts.map((p) => `<option ${mapFilter.priority === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
      </div>

      ${filtered.map((c) => {
        const st = getChapterStepState(c.id);
        return `
          <div class="chapter-row ${c.id === state.activeChapterId ? 'selected' : ''}" data-pick-ch="${c.id}">
            <div>
              <div class="row" style="gap:7px">
                <strong>${esc(c.name)}</strong>
                <span class="badge">${esc(c.subject)}</span>
                <span class="badge ${c.priority === 'JEE Main Deleted' ? 'bleed' : 'green-soft'}">${esc(c.priority)}</span>
                ${st.completed ? '<span class="badge green">Done</span>' : ''}
              </div>
              <div class="small muted mt-1 mono">Pipeline: ${st.steps.filter(Boolean).length} / 7</div>
            </div>
            <button type="button" class="btn btn-sm">${c.id === state.activeChapterId ? 'Active →' : 'Focus →'}</button>
          </div>
        `;
      }).join('')}
    </div>
  `;

  el.querySelector('#addCustomChBtn').onclick = () => {
    const name = el.querySelector('#newChName').value.trim();
    if (!name) return showToast('Enter a chapter name.');
    const ch = { id: uid('ch'), name, subject: el.querySelector('#newChSubj').value, priority: el.querySelector('#newChPrio').value };
    state.customChapters.push(ch);
    playSound('tick');
    commitState(); renderChapterMap(el);
    showToast(`Added "${name}".`);
  };
  el.querySelector('#mapSearch').oninput = (e) => { mapFilter.search = e.target.value; renderChapterMap(el); };
  el.querySelector('#mapSubj').onchange = (e) => { mapFilter.subject = e.target.value; renderChapterMap(el); };
  el.querySelector('#mapPrio').onchange = (e) => { mapFilter.priority = e.target.value; renderChapterMap(el); };
  el.querySelectorAll('[data-pick-ch]').forEach((r) => { r.onclick = () => activateChapter(r.dataset.pickCh, true); });
}

// ================= 4. QUESTION PRACTICE =================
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
    // Balanced Elo: +(Correct * 2) - (Wrong * 1), min +3
    const eloGain = Math.max(3, (c * 2) - inc);
    const coinGain = c + (inc === 0 && c >= 10 ? 10 : 0);
    getChapterStepState(ch.id).steps[3] = true;
    state.activeStep = 4;
    awardPerformance(eloGain, coinGain, `Practice Complete (${c}C / ${inc}W)`, null, true, null, true);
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
  const pat = getActivePattern();
  const scheme = { correct: pat.pos, incorrect: pat.neg };

  if (activeSession) {
    const qNum = activeSession.questions.length + 1;
    el.innerHTML = `
      <div class="workspace-grid">
        <div class="panel ${qCombo >= 3 ? 'flow-glow' : ''}">
          <div class="panel-header">
            <div>
              <span class="badge green-soft">Question Practice</span>
              ${qCombo >= 3 ? `<span class="badge green">${qCombo}x Flow Streak</span>` : ''}
              <h2 class="mt-1">${esc(ch.name)} — Q${qNum} of ${activeSession.totalQ}</h2>
            </div>
            <div class="row">
              <button type="button" class="btn btn-secondary btn-sm" id="pauseQBtn">${qIsPaused ? 'Resume' : 'Pause'}</button>
              <button type="button" class="btn btn-bleed btn-sm" id="finishQBtn">Finish</button>
            </div>
          </div>
          <div id="arenaTimerVal" class="timer-display">00:00</div>
          <div id="arenaTimerStatus" class="small muted" style="text-align:center"></div>
          <div class="arena-actions">
            <button type="button" class="btn btn-lg" id="markCorrectBtn">Correct (+${scheme.correct})</button>
            <button type="button" class="btn btn-bleed btn-lg" id="markIncorrectBtn">Incorrect (${scheme.incorrect})</button>
            <button type="button" class="btn btn-secondary btn-lg" id="markSkipBtn">Skip (0)</button>
          </div>
          <div class="row mt-1" style="gap:6px">
            ${MISTAKE_REASONS.map((r) => `<button type="button" class="btn btn-sm ${qSelectedReasons.has(r) ? '' : 'btn-secondary'}" data-reason="${esc(r)}">${esc(r)}</button>`).join('')}
          </div>
        </div>
        <div class="panel">
          <h3>Live Session</h3>
          <div class="stat-card mt-1 mb-1"><div class="label">Logged</div><div class="val">${activeSession.questions.length} / ${activeSession.totalQ}</div></div>
          <div class="stat-card"><div class="label">Flow Combo</div><div class="val" style="color:var(--green)">${qCombo}x</div></div>
        </div>
      </div>
    `;
    updateArenaTimerDisplay();
    el.querySelectorAll('[data-reason]').forEach((b) => {
      b.onclick = () => {
        playSound('click');
        if (qSelectedReasons.has(b.dataset.reason)) qSelectedReasons.delete(b.dataset.reason);
        else qSelectedReasons.add(b.dataset.reason);
        renderPracticeTab(el);
      };
    });
    el.querySelector('#pauseQBtn').onclick = () => {
      playSound('click');
      if (!qIsPaused) { qIsPaused = true; qPauseStartMs = Date.now(); }
      else { qIsPaused = false; qPausedTotalMs += Date.now() - qPauseStartMs; }
      renderPracticeTab(el);
    };
    const recordQ = async (res, btn) => {
      const solveSec = Math.round(getActiveElapsedSec());
      if (res === 'correct') { qCombo++; celebrate(`+${scheme.correct}`, btn, false, 'tick', qCombo); }
      else if (res === 'incorrect') { qCombo = 0; playSound('error'); }
      else { qCombo = 0; playSound('click'); }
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
          <div class="panel-header"><h2>Question Practice — ${esc(ch.name)}</h2><span class="badge green-soft">Score-Based Elo</span></div>
          <div class="grid-3 mb-2">
            <label class="field">Total Questions<input type="number" id="qpTotal" min="1" max="150" value="${state.settings.defaultBatchSize || 15}" /></label>
            <label class="field">Timer Mode<select id="qpMode"><option value="countdown">Countdown</option><option value="stopwatch">Stopwatch</option></select></label>
            <label class="field">Target / Q (sec)<input type="number" id="qpTarget" min="30" max="600" value="${state.settings.defaultCountdownSec || getExam().paceSec || 144}" /></label>
          </div>
          <button type="button" class="btn btn-lg" id="startQpBtn">Start Practice Session</button>
        </div>

        <div class="panel">
          <h3>Recent Sessions</h3>
          ${recent.length ? recent.map((ex) => {
            const c = ex.questions.filter((q) => q.result === 'correct').length;
            const inc = ex.questions.filter((q) => q.result === 'incorrect').length;
            const sAcc = (c + inc) ? Math.round((c / (c + inc)) * 100) : 0;
            const avg = ex.questions.length ? Math.round(ex.questions.reduce((s, q) => s + (q.solveSec || 0), 0) / ex.questions.length) : 0;
            const pace = getPaceBadge(avg);
            return `
              <div class="row space-between" style="padding:10px 12px;background:var(--panel-2);border:1px solid var(--border);border-radius:10px;margin-top:8px">
                <div><strong>${esc(getChapter(ex.chapterId).name)}</strong> · ${ex.questions.length} Qs</div>
                <div class="row" style="gap:6px">
                  <span class="badge green-soft">${sAcc}% acc</span>
                  <span class="badge ${inc > 0 ? 'bleed' : 'green-soft'}">Bleed: -${inc}</span>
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
        <div class="stat-card mb-1"><div class="label">Accuracy</div><div class="val" style="color:var(--green)">${acc === null ? '—' : acc + '%'}</div></div>
        <div class="stat-card"><div class="label">Reward Formula</div><div class="small muted mt-1">Elo: +(Correct × 2) − (Wrong × 1)<br>Coins: Correct × 1 (+10 zero-bleed)</div></div>
      </div>
    </div>
  `;

  el.querySelector('#startQpBtn').onclick = () => {
    playSound('click');
    qCombo = 0;
    activeSession = {
      id: uid('ex'), chapterId: ch.id, subject: ch.subject,
      totalQ: Math.max(1, +el.querySelector('#qpTotal').value || 15),
      mode: el.querySelector('#qpMode').value,
      targetSec: Math.max(30, +el.querySelector('#qpTarget').value || 144),
      createdAt: new Date().toISOString(), questions: []
    };
    startQTimer(); renderPracticeTab(el);
  };
}

// ================= 5. REVISION & 5-MINUTE NIGHT RECALL =================
function launchNightRecall() {
  const deck = [];
  const openM = state.mistakes.filter((m) => m.status !== 'resolved').slice().reverse();
  for (const m of openM.slice(0, 5)) {
    deck.push({
      kind: 'Mistake Recall',
      chapter: getChapter(m.chapterId).name,
      front: `Q${m.qNum} — What went wrong here?`,
      back: `Solve time: ${fmtTime(m.solveSec)}. ${m.reasons?.length ? 'Tagged: ' + m.reasons.join(', ') : 'Recall the clean step-by-step fix.'}`
    });
  }
  const recentChIds = [...new Set([state.activeChapterId, ...state.exercises.slice(-3).map((e) => e.chapterId)])];
  for (const cid of recentChIds) {
    if (deck.length >= 6) break;
    const ch = getChapter(cid);
    deck.push({
      kind: 'Active Recall',
      chapter: ch.name,
      front: `Recall the top 3 formulas & traps in ${ch.name}`,
      back: `State each formula aloud or on scratch paper before sleeping. If you hesitated, flag ${ch.name} for tomorrow's revision.`
    });
  }
  if (!deck.length) return showToast('Log a chapter or practice session first.');
  nightDeck = deck; nightIdx = 0; nightFlipped = false;
  renderNightRecallOverlay();
}

function renderNightRecallOverlay() {
  const ov = document.getElementById('nightRecallOverlay');
  const card = nightDeck[nightIdx];
  ov.hidden = false;
  ov.innerHTML = `
    <div class="overlay-card" style="text-align:center">
      <div class="row space-between mb-2">
        <span class="badge green-soft">${esc(card.kind)} · ${nightIdx + 1}/${nightDeck.length}</span>
        <button type="button" class="btn btn-secondary btn-sm" id="closeNightBtn">✕ Exit</button>
      </div>
      <div class="small muted">${esc(card.chapter)}</div>
      <h2 style="margin:14px 0">${esc(card.front)}</h2>
      ${nightFlipped ? `
        <div class="stat-card mt-2 mb-2" style="text-align:left"><div class="small">${esc(card.back)}</div></div>
        <button type="button" class="btn btn-lg" id="nextNightBtn" style="width:100%">${nightIdx + 1 < nightDeck.length ? 'Next Card →' : 'Finish Night Recall (+12 Elo)'}</button>
      ` : `<button type="button" class="btn btn-secondary btn-lg mt-2" id="flipNightBtn" style="width:100%">Reveal Check</button>`}
    </div>
  `;
  ov.querySelector('#closeNightBtn').onclick = () => { ov.hidden = true; };
  const fb = ov.querySelector('#flipNightBtn');
  if (fb) fb.onclick = () => { playSound('tick'); nightFlipped = true; renderNightRecallOverlay(); };
  const nb = ov.querySelector('#nextNightBtn');
  if (nb) nb.onclick = () => {
    if (nightIdx + 1 < nightDeck.length) { playSound('click'); nightIdx++; nightFlipped = false; renderNightRecallOverlay(); }
    else {
      ov.hidden = true;
      awardPerformance(12, 15, '5-Minute Night Recall Complete', null, true, `night-${todayKey()}`);
      logActivity('revision', 'Completed 5-Minute Night Recall');
      commitState();
    }
  };
}

function renderRevisionTab(el) {
  const tk = todayKey();
  const scheduled = getChapters()
    .filter((c) => state.revisions[c.id]?.nextDate)
    .sort((a, b) => state.revisions[a.id].nextDate.localeCompare(state.revisions[b.id].nextDate));
  const openMistakes = state.mistakes.filter((m) => m.status !== 'resolved');
  const randomMissed = openMistakes.length ? openMistakes[Math.floor(Math.random() * openMistakes.length)] : null;

  el.innerHTML = `
    <div class="workspace-grid">
      <div>
        ${randomMissed ? `
          <div class="missed-banner">
            <div class="row space-between">
              <div>
                <span class="badge bleed">Last Time You Missed...</span>
                <div style="font-weight:750;margin-top:6px">${esc(getChapter(randomMissed.chapterId).name)} · Q${randomMissed.qNum}</div>
                <div class="small muted">Took ${fmtTime(randomMissed.solveSec)} ${randomMissed.reasons?.length ? '· ' + esc(randomMissed.reasons.join(', ')) : ''}</div>
              </div>
              <button type="button" class="btn btn-sm" data-fix-m="${randomMissed.id}">Solved Now (+5 Elo)</button>
            </div>
          </div>
        ` : ''}

        <div class="panel">
          <div class="panel-header">
            <h2>Spaced Revision Schedule</h2>
            <div class="row">
              <button type="button" class="btn btn-secondary btn-sm" id="nightRecallBtn">5-Min Night Recall</button>
              <button type="button" class="btn btn-sm" id="autoSchedActiveBtn">+ Auto-Schedule Active</button>
            </div>
          </div>
          ${scheduled.length ? scheduled.map((c) => {
            const rev = state.revisions[c.id], overdue = rev.nextDate < tk;
            return `
              <div class="row space-between" style="padding:10px 12px;background:var(--panel-2);border:1px solid var(--border);border-radius:10px;margin-bottom:8px">
                <div><strong>${esc(c.name)}</strong> <span class="badge ${overdue ? 'bleed' : 'green-soft'}">${overdue ? 'Overdue: ' + rev.nextDate : rev.nextDate}</span></div>
                <button type="button" class="btn btn-sm" data-rev-done="${c.id}">Revised (+15 Elo)</button>
              </div>
            `;
          }).join('') : '<p class="small muted">No revisions scheduled yet.</p>'}
        </div>

        <div class="panel">
          <h3>Mistake Notebook (${openMistakes.length} open)</h3>
          ${openMistakes.length ? openMistakes.slice().reverse().map((m) => `
            <div class="row space-between" style="padding:10px 12px;background:var(--panel-2);border:1px solid var(--border);border-radius:10px;margin-top:8px">
              <div class="small"><strong>${esc(getChapter(m.chapterId).name)}</strong> · Q${m.qNum} ${m.reasons?.length ? '· ' + esc(m.reasons.join(', ')) : ''}</div>
              <button type="button" class="btn btn-sm" data-fix-m="${m.id}">Resolved (+5 Elo)</button>
            </div>
          `).join('') : '<p class="small muted mt-1">Mistake Notebook is clear.</p>'}
        </div>
      </div>

      <div class="panel">
        <h3>Revision Stats</h3>
        <div class="stat-card mt-1 mb-1"><div class="label">Scheduled</div><div class="val">${scheduled.length}</div></div>
        <div class="stat-card"><div class="label">Open Mistakes</div><div class="val" style="color:${openMistakes.length ? 'var(--bleed-text)' : 'var(--green)'}">${openMistakes.length}</div></div>
      </div>
    </div>
  `;

  el.querySelector('#nightRecallBtn').onclick = launchNightRecall;
  el.querySelector('#autoSchedActiveBtn').onclick = () => {
    const id = state.activeChapterId, auto = calculateAutoRevisionDate(id);
    state.revisions[id] = { nextDate: auto.dateKey, history: state.revisions[id]?.history || [] };
    playSound('tick'); commitState(); renderRevisionTab(el);
  };
  el.querySelectorAll('[data-rev-done]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.revDone, rev = state.revisions[id];
      rev.history = rev.history || []; rev.history.push({ at: new Date().toISOString() });
      rev.nextDate = addDaysKey([4, 7, 14, 21][Math.min(rev.history.length - 1, 3)]);
      awardPerformance(15, 15, `Revised ${getChapter(id).name}`, b);
      logActivity('revision', `Revised ${getChapter(id).name}`, id);
      commitState(); renderRevisionTab(el);
    };
  });
  el.querySelectorAll('[data-fix-m]').forEach((b) => {
    b.onclick = () => {
      const m = state.mistakes.find((x) => x.id === b.dataset.fixM);
      if (m) { m.status = 'resolved'; awardPerformance(5, 5, 'Mistake resolved', b); logActivity('revision', `Resolved mistake Q${m.qNum}`, m.chapterId); commitState(); renderRevisionTab(el); }
    };
  });
}

// ================= 6. LIVE MOCK TEST ARENA (Auto Exam Pattern + Side "Edit Pattern" Modal) =================
function stopMockTimer() { clearInterval(mockTimerInterval); mockTimerInterval = null; }

function openExamPatternModal(onSaved = null) {
  const modal = document.getElementById('patternModal');
  const body = document.getElementById('patternModalBody');
  const ex = getExam();
  const subjects = state.profile?.subjects?.length ? state.profile.subjects : ex.subjects;
  const pat = getActivePattern();
  modal.hidden = false;

  body.innerHTML = `
    <div class="panel-header">
      <div>
        <h3>Custom Exam & Mock Pattern</h3>
        <div class="small muted">${esc(state.profile.examName)} · Applies automatically to Mock Tests & Practice</div>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" id="closePatBtn">✕</button>
    </div>

    <div class="grid-3 mb-2">
      <label class="field">Correct Marks (+)<input type="number" id="patPos" step="0.25" value="${pat.pos}" /></label>
      <label class="field">Wrong Marks (-)<input type="number" id="patNeg" step="0.25" value="${pat.neg}" /></label>
      <label class="field">Unattempted (0)<input type="number" id="patUnatt" step="0.25" value="${pat.unattempted || 0}" /></label>
    </div>

    <div class="grid-2 mb-2">
      <label class="field">Duration (minutes)<input type="number" id="patDur" min="5" max="420" value="${pat.durationMin}" /></label>
      <label class="field">Total Questions<input type="number" id="patTotalQ" min="1" max="400" value="${pat.totalQ}" /></label>
    </div>

    <div class="mb-2">
      <div class="small muted mb-1">Questions per Subject (edit freely for any custom exam pattern):</div>
      <div class="grid-3">
        ${subjects.map((s, idx) => `
          <label class="field">${esc(s)}<input type="number" data-pat-subq="${idx}" min="0" max="250" value="${pat.perSubjectQ?.[s] ?? Math.ceil(pat.totalQ / subjects.length)}" /></label>
        `).join('')}
      </div>
    </div>

    <label class="field mb-2">Preferred Subject Attempt Sequence
      <input type="text" id="patOrder" list="patOrderList" value="${esc(pat.subjectOrder || subjects.join(' → '))}" placeholder="e.g. Chem → Phy → Math" />
      <datalist id="patOrderList">${SUBJECT_ORDERS.map((o) => `<option value="${esc(o)}">`).join('')}</datalist>
    </label>

    <div class="row">
      <button type="button" class="btn" id="savePatBtn" style="flex:1">Save Exam Pattern</button>
      <button type="button" class="btn btn-secondary btn-sm" id="resetPatBtn">Reset to ${esc(ex.name)} Default</button>
    </div>
  `;

  body.querySelector('#closePatBtn').onclick = () => { modal.hidden = true; };
  body.querySelectorAll('[data-pat-subq]').forEach((inp) => {
    inp.oninput = () => {
      let sum = 0;
      body.querySelectorAll('[data-pat-subq]').forEach((x) => { sum += Math.max(0, +x.value || 0); });
      if (sum > 0) body.querySelector('#patTotalQ').value = sum;
    };
  });
  body.querySelector('#resetPatBtn').onclick = () => {
    state.profile.examPattern = buildDefaultExamPattern(ex.id, subjects);
    playSound('click');
    commitState();
    modal.hidden = true;
    showToast(`Reset to ${ex.name} official pattern.`);
    onSaved?.();
  };
  body.querySelector('#savePatBtn').onclick = () => {
    const pos = Number(body.querySelector('#patPos').value);
    const neg = Number(body.querySelector('#patNeg').value);
    const unatt = Number(body.querySelector('#patUnatt').value || 0);
    const durationMin = Math.max(5, Number(body.querySelector('#patDur').value) || 180);
    const perSubjectQ = {};
    let sumQ = 0;
    subjects.forEach((s, idx) => {
      const v = Math.max(0, Number(body.querySelector(`[data-pat-subq="${idx}"]`)?.value || 0));
      perSubjectQ[s] = v;
      sumQ += v;
    });
    const totalQ = Math.max(1, Number(body.querySelector('#patTotalQ').value) || sumQ || 75);
    const subjectOrder = body.querySelector('#patOrder').value.trim() || subjects.join(' → ');

    state.profile.examPattern = {
      pos: Number.isFinite(pos) ? pos : 4,
      neg: Number.isFinite(neg) ? neg : -1,
      unattempted: Number.isFinite(unatt) ? unatt : 0,
      durationMin,
      totalQ,
      subjectOrder,
      perSubjectQ,
      isCustom: true
    };
    playSound('tick');
    commitState();
    modal.hidden = true;
    showToast('Custom exam pattern saved.');
    onSaved?.();
  };
}

function renderMockTests(el) {
  const exam = getExam();
  const subjects = state.profile.subjects?.length ? state.profile.subjects : exam.subjects;
  const pat = getActivePattern();

  if (activeMock) {
    const m = activeMock;
    const totalDone = Object.values(m.bySubj).reduce((s, x) => s + x.c + x.w + x.u, 0);
    const curSubj = m.bySubj[m.activeSubj];
    const curSubjDone = curSubj.c + curSubj.w + curSubj.u;
    const curSubjTarget = curSubj.target || Math.ceil(m.totalQ / subjects.length);

    el.innerHTML = `
      <div class="workspace-grid">
        <div class="panel">
          <div class="panel-header">
            <div><span class="badge green">LIVE MOCK ARENA</span><h2 class="mt-1">${esc(m.name)} — Q${totalDone + 1}</h2></div>
            <div class="row">
              <button type="button" class="btn btn-secondary btn-sm" id="mockPauseBtn">${mockPaused ? 'Resume' : 'Pause'}</button>
              <button type="button" class="btn btn-bleed btn-sm" id="mockSubmitBtn">Submit Mock</button>
            </div>
          </div>

          <div id="mockTimerDisp" class="timer-display">${fmtTime(mockRemainingSec)}</div>

          <div class="row mb-2" style="justify-content:center">
            ${subjects.map((s) => {
              const d = m.bySubj[s].c + m.bySubj[s].w + m.bySubj[s].u;
              const t = m.bySubj[s].target || '';
              return `<button type="button" class="btn btn-sm ${m.activeSubj === s ? '' : 'btn-secondary'}" data-mock-subj="${esc(s)}">${esc(s)} (${d}${t ? '/' + t : ''})</button>`;
            }).join('')}
          </div>

          <div class="arena-actions">
            <button type="button" class="btn btn-lg" id="mockCorrectBtn">Correct (+${m.pos})</button>
            <button type="button" class="btn btn-bleed btn-lg" id="mockWrongBtn">Incorrect (${m.neg})</button>
            <button type="button" class="btn btn-secondary btn-lg" id="mockSkipBtn">Unattempted (${m.unatt || 0})</button>
          </div>
          <div class="small muted" style="text-align:center">Log any number of questions per subject freely.</div>
        </div>

        <div class="panel">
          <h3>Live Scoreboard</h3>
          <div class="stat-card mt-1 mb-1"><div class="label">${esc(m.activeSubj)}</div><div class="val">${curSubj.c}C · ${curSubj.w}W · ${curSubj.u}U</div><div class="sub">${curSubjDone} / ${curSubjTarget} planned</div></div>
          <div class="stat-card"><div class="label">Total Logged</div><div class="val">${totalDone} / ${m.totalQ}</div></div>
        </div>
      </div>
    `;

    el.querySelectorAll('[data-mock-subj]').forEach((b) => { b.onclick = () => { playSound('click'); activeMock.activeSubj = b.dataset.mockSubj; renderMockTests(el); }; });
    el.querySelector('#mockPauseBtn').onclick = () => { playSound('click'); mockPaused = !mockPaused; renderMockTests(el); };
    const markMock = (kind, btn) => {
      const s = activeMock.bySubj[activeMock.activeSubj];
      s[kind]++;
      if (kind === 'c') celebrate(`+${activeMock.pos}`, btn, false);
      else if (kind === 'w') playSound('error');
      else playSound('click');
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
      const loggedTotal = Math.max(activeMock.totalQ, c + w + u);
      const score = Math.round((c * activeMock.pos + w * activeMock.neg + u * (activeMock.unatt || 0)) * 100) / 100;
      const maxMarks = Math.round(loggedTotal * activeMock.pos);
      const timeMin = Math.max(1, Math.round((activeMock.durationSec - mockRemainingSec) / 60));
      state.mockTests.push({
        id: uid('mk'), name: activeMock.name, subjectOrder: activeMock.subjectOrder,
        score, maxMarks, correct: c, incorrect: w, unattempted: u, neg: activeMock.neg,
        timeMin, dateIso: new Date().toISOString()
      });
      let eloGain = Math.max(10, Math.round((Math.max(0, score) / Math.max(1, maxMarks)) * 90));
      if (state.activeBoosters?.mock2x) {
        eloGain *= 2;
        state.activeBoosters.mock2x = false;
      }
      const coinGain = 25 + Math.max(0, Math.round(score / 10));
      awardPerformance(eloGain, coinGain, `Mock Submitted: ${score}/${maxMarks}`, null, true, null, true);
      logActivity('mock', `${activeMock.name}: ${score}/${maxMarks}`);
      activeMock = null;
      await commitState();
      renderMockTests(el);
    };
    return;
  }

  const mocks = state.mockTests.slice().reverse();
  const best = state.mockTests.length ? Math.max(...state.mockTests.map((m) => m.score)) : null;
  const subjSummary = subjects.map((s) => `${s}: ${pat.perSubjectQ?.[s] ?? Math.ceil(pat.totalQ / subjects.length)}`).join(' · ');

  el.innerHTML = `
    <div class="workspace-grid">
      <div>
        <div class="panel">
          <div class="panel-header">
            <div><h2>Live Mock Test Arena — ${esc(state.profile.examName)}</h2></div>
            ${best !== null ? `<span class="badge green-soft">Best: ${best}</span>` : ''}
          </div>

          <!-- Active Exam Pattern Display with Side Edit Option (Zero Cluttered Dropdowns) -->
          <div class="pattern-summary-bar">
            <div>
              <div class="row" style="gap:7px">
                <strong>${esc(state.profile.examName)} Pattern</strong>
                <span class="badge green-soft mono">+${pat.pos} / ${pat.neg} / ${pat.unattempted || 0}</span>
                <span class="badge mono">${pat.totalQ} Qs · ${pat.durationMin}m</span>
                ${pat.isCustom ? '<span class="badge">Custom</span>' : ''}
              </div>
              <div class="small muted mt-1">${esc(subjSummary)}</div>
              <div class="small muted">Order: ${esc(pat.subjectOrder || subjects.join(' → '))}</div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="editPatternSideBtn">Edit Pattern</button>
          </div>

          <div class="row mb-2">
            <label class="field" style="flex:1">Mock Name<input type="text" id="mkName" value="${esc(state.profile.examName)} Mock #${mocks.length + 1}" /></label>
          </div>
          <button type="button" class="btn btn-lg" id="launchMockBtn">Launch Live Mock Test</button>
        </div>

        <div class="panel">
          <h3>Mock History (${mocks.length})</h3>
          ${mocks.length ? `
            <div class="table-wrap mt-1">
              <table>
                <thead><tr><th>Test</th><th>Order</th><th>Score</th><th>Bleed</th></tr></thead>
                <tbody>${mocks.map((m) => `<tr><td><strong>${esc(m.name)}</strong></td><td class="small">${esc(m.subjectOrder)}</td><td class="mono"><strong>${m.score}/${m.maxMarks || 300}</strong></td><td><span class="badge ${m.incorrect > 0 ? 'bleed' : 'green-soft'}">-${Math.round(Math.abs(m.incorrect * m.neg) * 100) / 100}</span></td></tr>`).join('')}</tbody>
              </table>
            </div>
          ` : '<p class="small muted mt-1">No mock tests completed yet.</p>'}
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h3>Mock Stats</h3></div>
        <div class="stat-card mb-1"><div class="label">Tests Completed</div><div class="val">${mocks.length}</div></div>
        <div class="stat-card mb-1"><div class="label">Personal Best</div><div class="val" style="color:var(--green)">${best ?? '—'}</div></div>
        <div class="stat-card"><div class="label">Marking Scheme</div><div class="mono small mt-1" style="color:var(--green)">+${pat.pos} Correct · ${pat.neg} Wrong</div><div class="sub">${pat.totalQ} Qs · ${pat.durationMin} min</div></div>
      </div>
    </div>
  `;

  el.querySelector('#editPatternSideBtn').onclick = () => {
    playSound('click');
    openExamPatternModal(() => renderMockTests(el));
  };

  el.querySelector('#launchMockBtn').onclick = () => {
    const curPat = getActivePattern();
    const durSec = Math.max(300, (curPat.durationMin || 180) * 60);
    const bySubj = {};
    subjects.forEach((s) => {
      bySubj[s] = { c: 0, w: 0, u: 0, target: curPat.perSubjectQ?.[s] ?? Math.ceil(curPat.totalQ / subjects.length) };
    });
    activeMock = {
      name: el.querySelector('#mkName').value.trim() || `${state.profile.examName} Mock`,
      subjectOrder: curPat.subjectOrder || subjects.join(' → '),
      pos: curPat.pos, neg: curPat.neg, unatt: curPat.unattempted || 0,
      totalQ: curPat.totalQ || 75,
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

// ================= 7. STANDALONE FOCUS TIMER =================
function renderFocusTimer(el) {
  const brk = getStudyTimeBreakdown();
  el.innerHTML = `
    <div class="workspace-grid">
      <div class="panel" style="text-align:center">
        <span class="badge green-soft">Standalone Focus Timer</span>
        <h2 class="mt-1">Deep Focus Session</h2>
        <div id="focusTimerDisp" class="timer-display">${fmtTime(focusElapsedSec)}</div>
        <div class="row mb-2" style="justify-content:center">
          <input type="text" id="focusLabelIn" value="${esc(focusLabel)}" style="max-width:280px" />
        </div>
        <div class="row" style="justify-content:center">
          <button type="button" class="btn btn-lg ${focusRunning ? 'btn-bleed' : ''}" id="toggleFocusBtn">${focusRunning ? 'Pause' : 'Start Focus'}</button>
          <button type="button" class="btn btn-secondary btn-lg" id="saveFocusBtn" ${focusElapsedSec < 10 ? 'disabled' : ''}>Log Session</button>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h3>Studied Hours</h3><button type="button" class="btn btn-secondary btn-sm" id="goHoursLbBtn">Hours Rank →</button></div>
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
    playSound('click');
    if (focusRunning) { clearInterval(focusInterval); focusRunning = false; renderFocusTimer(el); }
    else {
      focusRunning = true;
      focusInterval = setInterval(() => {
        focusElapsedSec++;
        focusAccumSec++;
        if (focusAccumSec >= 300) {
          focusAccumSec -= 300;
          awardPerformance(1, 2, '5m Deep Focus');
        }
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
    const bonusBlocks = Math.floor(mins / 5);
    if (bonusBlocks > 0) awardPerformance(bonusBlocks, bonusBlocks * 2, `Logged ${mins}m Focus`, e.currentTarget, true, null, true);
    else showToast(`Logged ${mins}m Focus session.`);
    logActivity('focus', `Focus Timer: ${mins}m (${focusLabel})`);
    focusElapsedSec = 0; focusAccumSec = 0; commitState(); renderFocusTimer(el);
  };
}

// ================= 8. LEAGUES & LEADERBOARD (Left: Leaderboard | Right: Vertical 30-Tier Sequence) =================
function renderLeagues(el) {
  refreshOnlineLeaderboard();
  const lb = getCombinedLeaderboard();
  const meIdx = lb.findIndex((x) => x.isMe);
  const myLeague = getLeagueInfo(state.xp);
  const rows = lbBracketOnly && lb.length > 14 && meIdx >= 0
    ? lb.slice(Math.max(0, meIdx - 6), Math.min(lb.length, meIdx + 7))
    : lb;

  let rivalHtml = '';
  if (meIdx > 0) {
    const ahead = lb[meIdx - 1];
    const diffText = lbMetric === 'elo'
      ? `${Math.max(1, ahead.elo - state.xp)} Elo to overtake`
      : `${fmtHrs(Math.max(60, ahead.studySec - getStudyTimeBreakdown().totalSec))} to overtake`;
    rivalHtml = `
      <div class="rival-duel-strip">
        <div class="small"><strong>Rank #${meIdx + 1}</strong> · Next Pacer: <strong>${esc(ahead.name)}</strong> (#${ahead.rank} · ${esc(ahead.exam)})</div>
        <div class="mono" style="color:var(--green);font-weight:800">${diffText}</div>
      </div>
    `;
  } else if (meIdx === 0) {
    rivalHtml = `
      <div class="rival-duel-strip">
        <div class="small"><strong>Rank #1</strong> — Leading your current bracket</div>
        <div class="mono" style="color:var(--green);font-weight:800">Defend #1</div>
      </div>
    `;
  }

  // Build vertical single-column 30-tier sequence grouped cleanly (Iron 1 -> Iron 2 -> Iron 3 -> ... -> Legend 3)
  let lastGroup = '';
  const ladderHtml = LEAGUES.map((l) => {
    const unlocked = state.xp >= l.minElo;
    const isCur = l.id === myLeague.id;
    let hdr = '';
    if (l.group !== lastGroup) {
      lastGroup = l.group;
      hdr = `<div class="league-group-hdr">${esc(l.group)}</div>`;
    }
    return `
      ${hdr}
      <div class="ladder-row ${unlocked ? 'unlocked' : ''} ${isCur ? 'current' : ''}" ${isCur ? 'id="currentLeagueLadderRow"' : ''}>
        <div class="ladder-left">
          <span class="league-crest-svg">${l.svg}</span>
          <span class="ladder-name">${esc(l.name)}</span>
        </div>
        <span class="ladder-elo">${l.minElo.toLocaleString()}+</span>
      </div>
    `;
  }).join('');

  el.innerHTML = `
    <div class="leagues-split">
      <!-- LEFT SIDE: Leaderboard & Rival Duel -->
      <div class="panel">
        <div class="panel-header">
          <div class="row" style="gap:14px">
            <div class="league-crest-svg lg">${myLeague.svg}</div>
            <div>
              <h2>${esc(myLeague.name)}</h2>
              <div class="small muted mono">${state.xp.toLocaleString()} Elo · ${myLeague.needed.toLocaleString()} Elo to ${esc(myLeague.next.name)}</div>
            </div>
          </div>
          <div class="row" style="gap:6px">
            <button type="button" class="btn btn-sm ${lbMetric === 'elo' ? '' : 'btn-secondary'}" id="lbEloBtn">Elo Rank</button>
            <button type="button" class="btn btn-sm ${lbMetric === 'hours' ? '' : 'btn-secondary'}" id="lbHrsBtn">Studied Hours</button>
          </div>
        </div>

        <div class="progress-bar mb-2"><span style="width:${myLeague.pct}%"></span></div>

        ${rivalHtml}

        <div class="row space-between mb-2">
          <div class="row" style="gap:6px">
            <button type="button" class="btn btn-sm ${lbScope === 'overall' ? '' : 'btn-secondary'}" data-lb-scope="overall">Overall</button>
            <button type="button" class="btn btn-sm ${lbScope === 'my_exam' ? '' : 'btn-secondary'}" data-lb-scope="my_exam">${esc(state.profile.examName)}</button>
            <button type="button" class="btn btn-sm ${lbScope === 'state' ? '' : 'btn-secondary'}" data-lb-scope="state">${esc(state.profile.state)}</button>
            <button type="button" class="btn btn-sm ${lbScope === 'district' ? '' : 'btn-secondary'}" data-lb-scope="district">${esc(state.profile.district)}</button>
          </div>
          <div class="row" style="gap:6px">
            <button type="button" class="btn btn-sm ${lbEntity === 'all' ? '' : 'btn-secondary'}" data-lb-ent="all">All</button>
            <button type="button" class="btn btn-sm ${lbEntity === 'real' ? '' : 'btn-secondary'}" data-lb-ent="real">Real Users</button>
            <button type="button" class="btn btn-sm ${lbEntity === 'bots' ? '' : 'btn-secondary'}" data-lb-ent="bots">AI Pacers</button>
            <button type="button" class="btn btn-secondary btn-sm" id="toggleBracketBtn">${lbBracketOnly ? 'Show All' : 'My Bracket'}</button>
          </div>
        </div>

        <div class="small muted mb-1">Click any row to inspect profile.</div>

        ${rows.map((r) => {
          const lg = getLeagueInfo(r.elo);
          return `
            <div class="lb-row ${r.isMe ? 'me' : ''} ${r.rank <= 3 ? 'top3' : ''}" data-inspect-id="${esc(r.id)}">
              <div class="lb-rank">#${r.rank}</div>
              <div class="avatar-ring frame-${esc(r.frame || 'fr-1')}" style="width:34px;height:34px">${renderAvatarInner(r.avatarPhoto)}</div>
              <div style="min-width:0">
                <div class="row" style="gap:6px">
                  <strong>${esc(r.name)}</strong>
                  <span class="badge ${r.isBot ? 'bot' : 'user'}">${r.isBot ? 'AI PACER' : 'USER'}</span>
                  <span class="badge">${esc(r.exam)}</span>
                </div>
                <div class="small muted">${esc(lg.name)} · ${esc(r.district)}, ${esc(r.state)}</div>
              </div>
              <div class="mono" style="color:var(--green);font-weight:800">${lbMetric === 'elo' ? `${r.elo.toLocaleString()} Elo` : fmtHrs(r.studySec)}</div>
              <div class="mono small muted lb-sub-col">${lbMetric === 'elo' ? fmtHrs(r.studySec) : `${r.elo.toLocaleString()} Elo`}</div>
            </div>
          `;
        }).join('')}
      </div>

      <!-- RIGHT SIDE: Vertical 30-Tier League Sequence -->
      <div class="panel league-ladder-panel">
        <div class="panel-header">
          <h3>League Tiers</h3>
          <span class="badge green-soft mono">${myLeague.idx + 1} / ${LEAGUES.length}</span>
        </div>
        <div class="league-ladder-list" id="leagueLadderList">
          ${ladderHtml}
        </div>
      </div>
    </div>
  `;

  // Auto-center current rank inside vertical ladder list
  const curRow = el.querySelector('#currentLeagueLadderRow');
  if (curRow) {
    setTimeout(() => { curRow.scrollIntoView({ block: 'center', behavior: 'instant' }); }, 0);
  }

  el.querySelector('#lbEloBtn').onclick = () => { playSound('click'); lbMetric = 'elo'; renderLeagues(el); };
  el.querySelector('#lbHrsBtn').onclick = () => { playSound('click'); lbMetric = 'hours'; renderLeagues(el); };
  el.querySelector('#toggleBracketBtn').onclick = () => { playSound('click'); lbBracketOnly = !lbBracketOnly; renderLeagues(el); };
  el.querySelectorAll('[data-lb-scope]').forEach((b) => { b.onclick = () => { playSound('click'); lbScope = b.dataset.lbScope; renderLeagues(el); }; });
  el.querySelectorAll('[data-lb-ent]').forEach((b) => { b.onclick = () => { playSound('click'); lbEntity = b.dataset.lbEnt; renderLeagues(el); }; });
  el.querySelectorAll('[data-inspect-id]').forEach((rowEl) => {
    rowEl.onclick = () => {
      playSound('click');
      const id = rowEl.dataset.inspectId;
      if (id === 'me') return openProfileShowcase({ isMe: true });
      const target = lb.find((x) => x.id === id);
      if (target) openProfileShowcase({ isMe: false, target });
    };
  });
}

// ================= 9. ARRANGED 50-ITEM REAL STORE =================
function renderStore(el) {
  const items = STORE_ITEMS.filter((x) => x.cat === activeStoreCat).sort((a, b) => a.price - b.price);

  el.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <div><h2>SOPAN Store (50 Items)</h2><div class="small muted">Every item applies live to your Profile, Audio, or Study Rewards.</div></div>
        <div class="row">
          <span class="badge green-soft mono" style="font-size:13px">${state.coins} Coins</span>
          <button type="button" class="btn btn-sm" id="earnCoinsBtn">Earn Coins →</button>
        </div>
      </div>

      <div class="store-tabs">
        ${STORE_CATEGORIES.map((cat) => `<button type="button" class="btn btn-sm ${activeStoreCat === cat ? '' : 'btn-secondary'}" data-store-cat="${esc(cat)}">${esc(cat)}</button>`).join('')}
      </div>

      <div class="grid-3">
        ${items.map((item) => {
          const owned = state.store.owned.includes(item.id) || item.price === 0;
          const equipped =
            (item.cat === 'Crests' && state.store.equippedCrest === item.val) ||
            (item.cat === 'Banners' && state.store.equippedBanner === item.val) ||
            (item.cat === 'Frames' && state.store.equippedFrame === item.val) ||
            (item.cat === 'Titles' && state.store.equippedTitle === item.val) ||
            (item.cat === 'Sound Packs' && state.store.equippedSound === item.val);

          let previewHtml = '';
          if (item.cat === 'Banners') previewHtml = `<div class="store-preview banner-${esc(item.val)}"><span class="small">${esc(item.name)}</span></div>`;
          else if (item.cat === 'Frames') previewHtml = `<div class="store-preview"><div class="avatar-ring frame-${esc(item.val)}" style="width:36px;height:36px">${SILHOUETTE_SVG}</div></div>`;
          else if (item.cat === 'Crests') previewHtml = `<div class="store-preview" style="color:var(--green);font-size:18px">${esc(item.code)} · ${esc(item.name.split(' ')[0])}</div>`;
          else if (item.cat === 'Boosters') previewHtml = `<div class="store-preview" style="color:var(--green);font-size:13px">${esc(item.tier.toUpperCase())}</div>`;
          else previewHtml = `<div class="store-preview" style="font-size:13px">${esc(item.val)}</div>`;

          return `
            <div class="store-card">
              <div>
                ${previewHtml}
                <div class="row space-between mt-1">
                  <strong class="small">${esc(item.name)}</strong>
                  <span class="badge">${esc(item.tier)}</span>
                </div>
              </div>
              <button type="button" class="btn btn-sm ${equipped ? 'btn-secondary' : ''}" data-store-id="${item.id}" ${equipped ? 'disabled' : ''}>
                ${equipped ? 'Equipped' : owned && item.cat !== 'Boosters' ? 'Equip' : `Buy · ${item.price}`}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  el.querySelector('#earnCoinsBtn').onclick = () => setView('practice');
  el.querySelectorAll('[data-store-cat]').forEach((b) => { b.onclick = () => { playSound('click'); activeStoreCat = b.dataset.storeCat; renderStore(el); }; });
  el.querySelectorAll('[data-store-id]').forEach((btn) => {
    btn.onclick = () => {
      const item = STORE_ITEMS.find((x) => x.id === btn.dataset.storeId);
      if (!item) return;
      const owned = state.store.owned.includes(item.id) || item.price === 0;
      if (!owned || item.cat === 'Boosters') {
        if (state.coins < item.price) return showToast(`Need ${item.price - state.coins} more Coins.`);
        state.coins -= item.price;
        if (item.cat === 'Boosters') {
          if (item.val === 'elo-15x') state.activeBoosters.elo15x = true;
          else if (item.val === 'coin-2x') state.activeBoosters.coin2x = true;
          else if (item.val === 'dual-surge') { state.activeBoosters.elo15x = true; state.activeBoosters.coin2x = true; }
          else if (item.val === 'bounty-double') state.activeBoosters.bountyDouble = true;
          else if (item.val === 'elo-overdrive') state.activeBoosters.mock2x = true;
          else if (item.val === 'bounty-reroll') {
            const tk = todayKey();
            const shuffled = [...BOUNTY_POOL].sort(() => Math.random() - 0.5).slice(0, 2);
            state.bounties[tk] = shuffled.map((b) => ({ ...b, claimed: false }));
          }
          celebrate(`${item.name} Active`, btn, true, 'coin');
          showToast(`${item.name} activated.`);
        } else {
          state.store.owned.push(item.id);
          celebrate('Unlocked', btn, true, 'coin');
        }
      } else {
        playSound('tick');
      }
      if (item.cat === 'Crests') state.store.equippedCrest = item.val;
      if (item.cat === 'Banners') state.store.equippedBanner = item.val;
      if (item.cat === 'Frames') state.store.equippedFrame = item.val;
      if (item.cat === 'Titles') state.store.equippedTitle = item.val;
      if (item.cat === 'Sound Packs') {
        state.store.equippedSound = item.val;
        syncAudioConfig();
        playSound('triumph');
      }
      commitState(); renderStore(el);
    };
  });
}

// ================= 10. FULL-WIDTH OVERALL STATISTICS =================
function renderOverallStats(el) {
  const allQ = state.exercises.flatMap((e) => e.questions);
  const c = allQ.filter((q) => q.result === 'correct').length;
  const inc = allQ.filter((q) => q.result === 'incorrect').length;
  const acc = (c + inc) ? Math.round((c / (c + inc)) * 100) : 0;
  const activeChapters = getActiveSyllabusChapters();
  const doneCh = activeChapters.filter((ch) => getChapterStepState(ch.id).completed).length;
  const brk = getStudyTimeBreakdown();
  const revDoneTotal = Object.values(state.revisions).reduce((s, r) => s + (r.history?.length || 0), 0);
  const openMistakesTotal = state.mistakes.filter((m) => m.status !== 'resolved').length;
  const bestMock = state.mockTests.length ? Math.max(...state.mockTests.map((m) => m.score)) : null;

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

  const orderStats = {};
  for (const mk of state.mockTests) {
    const ord = mk.subjectOrder || 'Standard';
    if (!orderStats[ord]) orderStats[ord] = { count: 0, total: 0 };
    orderStats[ord].count++;
    orderStats[ord].total += Number(mk.score || 0);
  }

  const subjects = ['All', ...new Set(activeChapters.map((ch) => ch.subject))];
  const tableChapters = activeChapters.filter((ch) => statsSubjectFilter === 'All' || ch.subject === statsSubjectFilter);

  el.innerHTML = `
    <div class="panel">
      <div class="panel-header"><h2>Overall Performance Statistics</h2><span class="badge green-soft">${doneCh} / ${activeChapters.length} Chapters Cleared</span></div>
      <div class="grid-4 mb-2">
        <div class="stat-card"><div class="label">Total Study Time</div><div class="val" style="color:var(--green)">${fmtHrs(brk.totalSec)}</div></div>
        <div class="stat-card"><div class="label">Total Questions</div><div class="val">${allQ.length}</div><div class="sub">${c}C · ${inc}W</div></div>
        <div class="stat-card"><div class="label">Overall Accuracy</div><div class="val">${(c + inc) ? acc + '%' : '—'}</div></div>
        <div class="stat-card"><div class="label">Negative Bleed</div><div class="val" style="color:var(--bleed-text)">-${inc}</div></div>
      </div>

      <h3>45-Day Campaign Heatmap</h3>
      <div class="heatmap-grid mb-2">${hmCells}</div>
    </div>

    <div class="panel">
      <div class="panel-header"><h3>Section-by-Section Breakdown</h3></div>
      <div class="grid-4">
        <div class="stat-card"><div class="label">Lectures</div><div class="val">${fmtHrs(brk.lecSec)}</div><div class="sub">${Object.keys(state.lectures).length} chapters started</div></div>
        <div class="stat-card"><div class="label">Question Practice</div><div class="val">${fmtHrs(brk.pracSec)}</div><div class="sub">${state.exercises.length} sessions · ${allQ.length} Qs</div></div>
        <div class="stat-card"><div class="label">Revision & Errors</div><div class="val">${revDoneTotal}</div><div class="sub">${openMistakesTotal} open mistakes</div></div>
        <div class="stat-card"><div class="label">Mock Tests & Focus</div><div class="val">${state.mockTests.length} Mocks</div><div class="sub">Best: ${bestMock ?? '—'} · Focus: ${fmtHrs(brk.manualSec)}</div></div>
      </div>
      ${Object.keys(orderStats).length ? `
        <div class="mt-2">
          <div class="small muted mb-1">Mock Subject-Order Averages:</div>
          <div class="row" style="gap:8px">
            ${Object.entries(orderStats).map(([ord, st]) => `<span class="badge green-soft">${esc(ord)}: ${Math.round(st.total / st.count)} avg (${st.count})</span>`).join('')}
          </div>
        </div>
      ` : ''}
    </div>

    <div class="panel">
      <div class="panel-header">
        <h3>Chapter-by-Chapter Breakdown</h3>
        <div class="row" style="gap:6px">
          ${subjects.map((s) => `<button type="button" class="btn btn-sm ${statsSubjectFilter === s ? '' : 'btn-secondary'}" data-stat-sub="${esc(s)}">${esc(s)}</button>`).join('')}
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Chapter</th><th>Tier</th><th>Pipeline</th><th>Lecture</th><th>Qs</th><th>Acc</th><th>Errors</th></tr></thead>
          <tbody>
            ${tableChapters.map((ch) => {
              const st = getChapterStepState(ch.id);
              const lec = state.lectures[ch.id];
              const lecPct = lec?.totalSec ? Math.min(100, Math.round(((lec.watchedSec || 0) / lec.totalSec) * 100)) : 0;
              const qs = state.exercises.filter((e) => e.chapterId === ch.id).flatMap((e) => e.questions);
              const cc = qs.filter((q) => q.result === 'correct').length;
              const ww = qs.filter((q) => q.result === 'incorrect').length;
              const chAcc = (cc + ww) ? `${Math.round((cc / (cc + ww)) * 100)}%` : '—';
              const errs = state.mistakes.filter((m) => m.chapterId === ch.id && m.status !== 'resolved').length;
              return `
                <tr>
                  <td><strong>${esc(ch.name)}</strong><div class="small muted">${esc(ch.subject)}</div></td>
                  <td><span class="badge">${esc(ch.priority)}</span></td>
                  <td class="mono">${st.completed ? '<span style="color:var(--green)">Done</span>' : `${st.steps.filter(Boolean).length}/7`}</td>
                  <td class="mono">${lecPct}%</td>
                  <td class="mono">${qs.length}</td>
                  <td class="mono">${chAcc}</td>
                  <td class="mono" style="color:${errs ? 'var(--bleed-text)' : 'var(--muted)'}">${errs}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  el.querySelectorAll('[data-stat-sub]').forEach((b) => {
    b.onclick = () => { playSound('click'); statsSubjectFilter = b.dataset.statSub; renderOverallStats(el); };
  });
}

// ================= 11. DEDICATED SETTINGS, BACKUP, REPORT BUG, ABOUT & DANGER ZONE =================
function renderSettings(el) {
  const user = syncManager.user;
  const cd = getCountdownInfo();

  el.innerHTML = `
    <div class="panel">
      <div class="panel-header"><h2>Settings & Preferences</h2><span class="badge green-soft">SOPAN v10.1</span></div>

      <div class="grid-2 mb-2">
        <div class="stat-card">
          <div class="label">Google Account & Cloud Sync</div>
          <div style="font-weight:750;margin:6px 0">${user ? esc(user.email) : 'Not signed in (Local Mode)'}</div>
          <div class="small muted mb-2">
            ${user
              ? `Cloud Status: <strong>${esc(syncManager.status)}</strong>${syncManager.lastError ? ` — ${esc(syncManager.lastError)}` : ''}`
              : 'Sign in with Google to back up your progress and appear on the live leaderboard.'}
          </div>
          <div class="row">
            ${user
              ? `<button type="button" class="btn btn-sm" id="setSyncNowBtn">Sync Now</button>
                 <button type="button" class="btn btn-secondary btn-sm" id="setSignOutBtn">Sign Out</button>`
              : `<button type="button" class="btn btn-sm" id="setGoogleLoginBtn">Sign in by Google</button>`}
          </div>
        </div>

        <div class="stat-card">
          <div class="label">Exam & Preparation Dates</div>
          <div style="font-weight:750;margin:6px 0">${esc(state.profile.examName)} · ${esc(state.profile.stageLabel || '')}</div>
          <div class="small muted mb-2">Prep End: <strong>${esc(cd.prepStr)}</strong> (${cd.prepDays}d) · Exam Date: <strong>${esc(cd.examStr)}</strong> (${cd.examDays}d)</div>
          <div class="row" style="gap:7px"><button type="button" class="btn btn-secondary btn-sm" id="setEditProfBtn">Edit Profile & Dates</button><button type="button" class="btn btn-sm" id="setEditPatBtn">Edit Mock & Marking Pattern</button></div>
        </div>
      </div>

      <div class="grid-3">
        <div class="stat-card">
          <div class="label">Audio & Sound Pack</div>
          <div style="font-weight:700;margin:5px 0">${esc(state.store.equippedSound)}</div>
          <button type="button" class="btn btn-sm ${state.settings.soundEnabled !== false ? '' : 'btn-secondary'}" id="setSoundToggleBtn">
            ${state.settings.soundEnabled !== false ? 'Sound Effects: ON' : 'Sound Effects: MUTED'}
          </button>
        </div>
        <label class="stat-card field">Default Practice Batch Size
          <input type="number" id="setBatchIn" min="5" max="150" value="${state.settings.defaultBatchSize || 15}" />
        </label>
        <label class="stat-card field">Default Sec / Question
          <input type="number" id="setPaceIn" min="20" max="600" value="${state.settings.defaultCountdownSec || 144}" />
        </label>
      </div>
    </div>

    <div class="panel">
      <h3>Backup, Export & Reset Data</h3>
      <p class="small muted">Download a JSON backup of all your chapters, practice sessions, mocks, Elo, and store unlocks, or restore from a saved file.</p>
      <div class="row mt-1">
        <button type="button" class="btn btn-sm" id="setExportBtn">Export Data (JSON)</button>
        <label class="btn btn-secondary btn-sm" style="cursor:pointer">Import / Restore Data (JSON)<input type="file" id="setImportIn" accept=".json" hidden /></label>
        <button type="button" class="btn btn-bleed btn-sm" id="setResetLocalBtn">Reset Local Data</button>
      </div>
    </div>

    <div class="grid-2">
      <div class="panel">
        <h3>Report Bug / Contact</h3>
        <p class="small muted">Send bug reports, feature requests, or exam syllabus suggestions directly to the creator.</p>
        <label class="field mb-1">Category
          <select id="fbCatSel">
            <option>Report a Bug</option>
            <option>Suggestion / Idea</option>
            <option>Request Exam / Chapters</option>
            <option>Contact Creator</option>
          </select>
        </label>
        <label class="field mb-1">Message
          <textarea id="fbMsgArea" rows="3" placeholder="Describe the issue or idea clearly..."></textarea>
        </label>
        <button type="button" class="btn btn-sm" id="setSendFbBtn">Send Message →</button>
      </div>

      <div class="panel about-creator-panel">
        <div class="about-creator-content">
          <h3>About SOPAN & Privacy</h3>
          <p class="small mt-1"><strong>SOPAN</strong> was conceived and designed by <strong>Bichitra Das (aka baDON)</strong> as a zero-cost, offline-first study performance engine built for serious exam preparation.</p>
          <p class="small muted">Your study logs are stored locally in your browser and—when signed in with Google—synced privately to your Supabase account protected by Row Level Security. Only your display name, photo, exam, location, Elo, and studied hours appear on the public leaderboard.</p>
        </div>
      </div>
    </div>

    ${user ? `
      <div class="panel">
        <div class="danger-zone">
          <div class="row space-between">
            <div>
              <strong style="color:var(--bleed-text)">Danger Zone — Permanently Delete Account</strong>
              <div class="small muted mt-1">Deletes your cloud profile, synced progress, and local data permanently. This cannot be undone.</div>
            </div>
            <button type="button" class="btn btn-bleed btn-sm" id="setDeleteAccountBtn">Delete Account</button>
          </div>
        </div>
      </div>
    ` : ''}
  `;

  const loginBtn = el.querySelector('#setGoogleLoginBtn');
  if (loginBtn) loginBtn.onclick = () => syncManager.signInWithGoogle().catch((e) => showToast(e.message));
  const syncBtn = el.querySelector('#setSyncNowBtn');
  if (syncBtn) syncBtn.onclick = () => syncManager.pushState(state);
  const outBtn = el.querySelector('#setSignOutBtn');
  if (outBtn) outBtn.onclick = async () => { await syncManager.signOut(); renderSettings(el); showToast('Signed out.'); };

  el.querySelector('#setEditProfBtn').onclick = () => openProfileEditor();
  el.querySelector('#setEditPatBtn').onclick = () => openExamPatternModal(() => renderSettings(el));
  el.querySelector('#setSoundToggleBtn').onclick = () => {
    state.settings.soundEnabled = state.settings.soundEnabled === false;
    syncAudioConfig();
    if (state.settings.soundEnabled) playSound('tick');
    commitState(); renderSettings(el);
  };
  el.querySelector('#setBatchIn').onchange = (e) => {
    state.settings.defaultBatchSize = Math.max(5, Math.min(150, +e.target.value || 15));
    commitState(); showToast('Default batch size saved.');
  };
  el.querySelector('#setPaceIn').onchange = (e) => {
    state.settings.defaultCountdownSec = Math.max(20, Math.min(600, +e.target.value || 144));
    commitState(); showToast('Default pace target saved.');
  };

  el.querySelector('#setExportBtn').onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `sopan-backup-${todayKey()}.json`; a.click();
    showToast('Backup JSON exported.');
  };
  el.querySelector('#setImportIn').onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try {
      state = mergeWithDefaults(JSON.parse(await f.text()));
      await commitState(); renderAll(); showToast('Backup restored successfully.');
    } catch { showToast('Invalid JSON backup file.'); }
  };
  el.querySelector('#setResetLocalBtn').onclick = () => {
    if (!confirm('WARNING: This will erase all local progress, chapters, Elo, and Coins on this device. Export a backup first if needed.\n\nContinue with reset?')) return;
    clearLocalState();
    location.reload();
  };

  el.querySelector('#setSendFbBtn').onclick = async () => {
    const msg = el.querySelector('#fbMsgArea').value.trim();
    const cat = el.querySelector('#fbCatSel').value;
    if (!msg) return showToast('Write a message first.');
    try {
      await syncManager.submitFeedback({ senderName: state.profile.name || 'Aspirant', examName: state.profile.examName, category: cat, message: msg });
      el.querySelector('#fbMsgArea').value = '';
      playSound('tick');
      showToast('Message sent. Thank you!');
    } catch (err) { showToast(err.message); }
  };

  const delAccBtn = el.querySelector('#setDeleteAccountBtn');
  if (delAccBtn) delAccBtn.onclick = async () => {
    const typed = prompt('WARNING: This permanently deletes your cloud and local SOPAN account.\nType DELETE to confirm:');
    if (typed !== 'DELETE') return showToast('Account deletion cancelled.');
    await syncManager.deleteAccountData();
    clearLocalState();
    location.reload();
  };
}

// ================= CLEAN READ-ONLY GAME-LOBBY PROFILE SHOWCASE + CLICK-ONLY EDIT FORM =================
function openProfileShowcase({ isMe = true, target = null } = {}) {
  const modal = document.getElementById('profileModal');
  const body = document.getElementById('profileModalBody');
  modal.hidden = false;

  const p = isMe ? {
    name: state.profile.name || 'Aspirant',
    exam: state.profile.examName,
    attemptLabel: [state.profile.stageLabel, state.profile.attemptLabel].filter(Boolean).join(' · '),
    state: state.profile.state,
    district: state.profile.district,
    elo: state.xp,
    studySec: getStudyTimeBreakdown().totalSec,
    streak: computeStreak(),
    chaptersDone: getActiveSyllabusChapters().filter((c) => getChapterStepState(c.id).completed).length,
    totalChapters: getActiveSyllabusChapters().length,
    banner: state.store.equippedBanner || 'bn-1',
    frame: state.store.equippedFrame || 'fr-1',
    crest: state.store.equippedCrest || 'cr-1',
    title: state.store.equippedTitle || 'Initiate',
    bio: state.profile.bio || '',
    avatarPhoto: state.profile.avatarPhoto || '',
    isBot: false
  } : target;

  const lg = getLeagueInfo(p.elo);
  const crestObj = getCrestItem(p.crest);

  body.innerHTML = `
    <div class="lobby-showcase banner-${esc(p.banner || 'bn-1')}">
      <div class="lobby-edit-corner">
        ${isMe ? `
          <button type="button" class="btn-icon" id="editProfileIconBtn" title="Edit Profile" aria-label="Edit Profile">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
        ` : ''}
        <button type="button" class="btn-icon" id="closeShowcaseBtn" title="Close" aria-label="Close">✕</button>
      </div>

      <div class="lobby-header-row">
        <div class="avatar-ring lg frame-${esc(p.frame || 'fr-1')}">${renderAvatarInner(p.avatarPhoto)}</div>
        <div style="min-width:0;padding-right:64px">
          <div class="row" style="gap:6px">
            <h2 style="margin:0;font-size:20px">${esc(p.name)}</h2>
            ${!isMe ? `<span class="badge ${p.isBot ? 'bot' : 'user'}">${p.isBot ? 'AI PACER' : 'USER'}</span>` : ''}
          </div>
          <div class="row mt-1" style="gap:6px">
            <span class="badge green">${esc(p.title || 'Initiate')}</span>
            <span class="badge mono">${esc(crestObj.code)} · ${esc(crestObj.name)}</span>
          </div>
          <div class="small muted mt-1">${esc(p.exam)}${p.attemptLabel ? ` · ${esc(p.attemptLabel)}` : ''}</div>
          <div class="small muted">${esc(p.district)}, ${esc(p.state)}</div>
        </div>
      </div>

      ${p.bio ? `<p class="small mt-2 mb-0" style="color:var(--text)">${esc(p.bio)}</p>` : ''}
    </div>

    <div class="stat-card mb-2">
      <div class="row space-between">
        <div class="row" style="gap:10px">
          <span class="league-crest-svg">${lg.svg}</span>
          <div>
            <strong>${esc(lg.name)}</strong>
            <div class="small muted">${esc(lg.tier)}</div>
          </div>
        </div>
        <div class="mono" style="color:var(--green);font-weight:800;font-size:18px">${p.elo.toLocaleString()} Elo</div>
      </div>
    </div>

    <div class="grid-3">
      <div class="stat-card"><div class="label">Study Time</div><div class="val" style="font-size:18px">${fmtHrs(p.studySec)}</div></div>
      <div class="stat-card"><div class="label">Streak</div><div class="val" style="font-size:18px">${p.streak ?? 0}d</div></div>
      <div class="stat-card"><div class="label">Chapters</div><div class="val" style="font-size:18px">${p.chaptersDone ?? '—'}${p.totalChapters ? `/${p.totalChapters}` : ''}</div></div>
    </div>
  `;

  body.querySelector('#closeShowcaseBtn').onclick = () => { modal.hidden = true; };
  const editBtn = body.querySelector('#editProfileIconBtn');
  if (editBtn) editBtn.onclick = () => { playSound('click'); openProfileEditor(); };
}

function openProfileEditor() {
  const modal = document.getElementById('profileModal');
  const body = document.getElementById('profileModalBody');
  modal.hidden = false;

  let tempSubjects = [...(state.profile.subjects || ['Physics', 'Chemistry', 'Mathematics'])];
  let tempExamId = state.profile.examId || 'jee-main';
  let tempStage = state.profile.stageLabel || 'Dropper';
  let tempAttempt = state.profile.attemptLabel || 'Jan 2027';
  let tempPrepEnd = state.profile.prepEndDate || '2027-01-10';
  let tempExamDate = state.profile.targetDate || '2027-01-20';
  let tempPhoto = state.profile.avatarPhoto || '';

  const renderEdit = () => {
    body.innerHTML = `
      <div class="panel-header">
        <h2>Edit Profile</h2>
        <button type="button" class="btn btn-secondary btn-sm" id="backToShowcaseBtn">← Back</button>
      </div>

      <div class="row mb-2" style="gap:14px">
        <div class="avatar-ring lg frame-${esc(state.store.equippedFrame || 'fr-1')}">${renderAvatarInner(tempPhoto)}</div>
        <div>
          <div class="row" style="gap:8px">
            <label class="btn btn-sm" style="cursor:pointer">Upload Photo<input type="file" id="profPhotoIn" accept="image/*" hidden /></label>
            ${tempPhoto ? '<button type="button" class="btn btn-secondary btn-sm" id="removePhotoBtn">Remove</button>' : ''}
          </div>
          <div class="small muted mt-1">Only your uploaded photo is shown — no default emoji avatars.</div>
        </div>
      </div>

      <div class="grid-2 mb-1">
        <label class="field">Display Name<input type="text" id="profName" value="${esc(state.profile.name)}" placeholder="Your name" /></label>
        <label class="field">Bio<input type="text" id="profBio" value="${esc(state.profile.bio || '')}" placeholder="Short target or status..." /></label>
      </div>

      <label class="field mb-1">Target Exam
        <select id="profExamSel">
          ${EXAM_CATALOG.map((ex) => `<option value="${ex.id}" ${tempExamId === ex.id ? 'selected' : ''}>${esc(ex.name)}</option>`).join('')}
        </select>
      </label>

      <div id="customExamBox" class="mb-1" ${tempExamId === 'other' ? '' : 'hidden'}>
        <label class="field">Custom Exam Name<input type="text" id="profCustomExam" value="${esc(state.profile.examName)}" placeholder="Enter exam name..." /></label>
      </div>

      <div class="mb-1">
        <span class="small muted">Candidate Stage (Click to Select):</span>
        <div class="preset-grid">
          ${STAGE_PRESETS.map((st) => `<button type="button" class="preset-chip ${tempStage === st ? 'active' : ''}" data-pick-stage="${esc(st)}">${esc(st)}</button>`).join('')}
        </div>
      </div>

      <div class="mb-1">
        <span class="small muted">Attempt Session (Auto-sets Prep End & Exam Date):</span>
        <div class="preset-grid">
          ${ATTEMPT_PRESETS.map((ap) => `<button type="button" class="preset-chip ${tempAttempt === ap.label ? 'active' : ''}" data-pick-att="${ap.id}">${esc(ap.label)}</button>`).join('')}
        </div>
      </div>

      <div class="grid-2 mb-1">
        <label class="field">Last Prep Date (Finish Syllabus)<input type="date" id="profPrepEnd" value="${esc(tempPrepEnd)}" /></label>
        <label class="field">Final Exam Date (After PYQ Sprint)<input type="date" id="profDate" value="${esc(tempExamDate)}" /></label>
      </div>

      <div class="grid-2 mb-1">
        <label class="field">State
          <select id="profState">${INDIAN_STATES.map((s) => `<option ${state.profile.state === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
        </label>
        <label class="field">District<input type="text" id="profDist" value="${esc(state.profile.district)}" /></label>
      </div>

      <label class="field mb-1">Subjects
        <div class="row">
          <input type="text" id="subjSearchIn" list="masterSubjList" placeholder="Search & add subject..." style="flex:1" />
          <datalist id="masterSubjList">${MASTER_SUBJECTS.map((s) => `<option value="${esc(s)}">`).join('')}</datalist>
          <button type="button" class="btn btn-secondary btn-sm" id="addSubjBtn">+ Add</button>
        </div>
      </label>
      <div class="row mb-2" style="gap:6px">
        ${tempSubjects.map((s, i) => `<span class="badge green-soft">${esc(s)} <button type="button" data-rm-subj="${i}" style="background:none;border:none;color:inherit;cursor:pointer;padding:0 2px">✕</button></span>`).join('')}
      </div>

      <button type="button" class="btn btn-lg" id="saveProfBtn" style="width:100%">Save Profile</button>
    `;

    body.querySelector('#backToShowcaseBtn').onclick = () => openProfileShowcase({ isMe: true });
    body.querySelector('#profPhotoIn').onchange = (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = 180; c.height = 180;
        const size = Math.min(img.width, img.height);
        c.getContext('2d').drawImage(img, (img.width - size) / 2, (img.height - size) / 2, size, size, 0, 0, 180, 180);
        tempPhoto = c.toDataURL('image/jpeg', 0.78);
        renderEdit();
      };
      img.src = URL.createObjectURL(f);
    };
    const rmP = body.querySelector('#removePhotoBtn');
    if (rmP) rmP.onclick = () => { tempPhoto = ''; renderEdit(); };

    const examSel = body.querySelector('#profExamSel');
    examSel.onchange = () => {
      tempExamId = examSel.value;
      const ex = getExamById(tempExamId);
      if (ex && ex.subjects.length && tempExamId !== 'other') tempSubjects = [...ex.subjects];
      if (ex?.defaultPrepEnd) tempPrepEnd = ex.defaultPrepEnd;
      if (ex?.defaultEnd) tempExamDate = ex.defaultEnd;
      renderEdit();
    };
    body.querySelectorAll('[data-pick-stage]').forEach((b) => {
      b.onclick = () => { playSound('click'); tempStage = b.dataset.pickStage; renderEdit(); };
    });
    body.querySelectorAll('[data-pick-att]').forEach((b) => {
      b.onclick = () => {
        playSound('click');
        const ap = ATTEMPT_PRESETS.find((x) => x.id === b.dataset.pickAtt);
        if (ap) { tempAttempt = ap.label; tempPrepEnd = ap.prepEnd; tempExamDate = ap.examDate; }
        renderEdit();
      };
    });
    body.querySelector('#profPrepEnd').onchange = (e) => { tempPrepEnd = e.target.value; };
    body.querySelector('#profDate').onchange = (e) => { tempExamDate = e.target.value; };

    body.querySelector('#addSubjBtn').onclick = () => {
      const v = body.querySelector('#subjSearchIn').value.trim();
      if (v && !tempSubjects.includes(v)) { tempSubjects.push(v); renderEdit(); }
    };
    body.querySelectorAll('[data-rm-subj]').forEach((b) => {
      b.onclick = () => {
        if (tempSubjects.length <= 1) return showToast('Keep at least 1 subject.');
        tempSubjects.splice(+b.dataset.rmSubj, 1); renderEdit();
      };
    });
    body.querySelector('#saveProfBtn').onclick = () => {
      const exObj = getExamById(tempExamId);
      state.profile.name = body.querySelector('#profName').value.trim() || 'Aspirant';
      state.profile.bio = body.querySelector('#profBio').value.trim();
      state.profile.avatarPhoto = tempPhoto;
      const examChanged = state.profile.examId !== tempExamId;
      state.profile.examId = tempExamId;
      state.profile.examName = tempExamId === 'other'
        ? (body.querySelector('#profCustomExam').value.trim() || 'Custom Exam')
        : exObj.name;
      state.profile.stageLabel = tempStage;
      state.profile.attemptLabel = tempAttempt;
      state.profile.prepEndDate = tempPrepEnd;
      state.profile.targetDate = tempExamDate;
      state.profile.state = body.querySelector('#profState').value;
      state.profile.district = body.querySelector('#profDist').value.trim() || 'General';
      state.profile.subjects = tempSubjects.length ? tempSubjects : ['General'];
      if (examChanged) state.profile.examPattern = buildDefaultExamPattern(tempExamId, state.profile.subjects);
      state.profile.onboarded = true;
      const chapters = getChapters();
      if (chapters.length && !chapters.some((c) => c.id === state.activeChapterId)) {
        state.activeChapterId = chapters[0].id;
        state.activeStep = 0;
      }
      playSound('tick');
      commitState();
      renderAll();
      openProfileShowcase({ isMe: true });
      showToast('Profile saved.');
    };
  };
  renderEdit();
}

// ================= FIRST-TIME 3-STEP ONBOARDING (Sign In -> Profile Setup -> Starting Chapter Picker) =================
function openOnboarding() {
  const ov = document.getElementById('onboardingOverlay');
  if (state.profile.onboarded) { ov.hidden = true; return; }
  ov.hidden = false;
  let step = syncManager.user ? 1 : 0;
  if (syncManager.user && !state.profile.name) {
    const gName = syncManager.user.user_metadata?.full_name || syncManager.user.user_metadata?.name || '';
    if (gName) state.profile.name = gName;
  }
  let draftExamId = state.profile.examId || 'jee-main';
  let draftStage = state.profile.stageLabel || 'Dropper';
  let draftAttempt = state.profile.attemptLabel || 'Jan 2027';
  let draftPrepEnd = state.profile.prepEndDate || '2027-01-10';
  let draftExamDate = state.profile.targetDate || '2027-01-20';
  let draftSubjects = [...(state.profile.subjects || ['Physics', 'Chemistry', 'Mathematics'])];
  let draftStartChId = 'p1-phy-units';

  const draw = () => {
    if (step === 0) {
      ov.innerHTML = `
        <div class="overlay-card" style="text-align:center">
          <span class="badge green">WELCOME TO SOPAN</span>
          <h2 style="font-size:24px;margin:12px 0 6px">Sign in to Sync Your Progress</h2>
          <p class="small muted mb-2">Sign in with Google to automatically back up your chapters, Elo, Coins, and compete on the live leaderboard across devices.</p>

          <button type="button" class="btn btn-lg mb-2" id="obGoogleBtn" style="width:100%">Sign in by Google</button>
          <button type="button" class="btn btn-secondary" id="obGuestBtn" style="width:100%">Continue as Guest (Local Device)</button>
        </div>
      `;
      ov.querySelector('#obGoogleBtn').onclick = async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        btn.textContent = 'Redirecting to Google...';
        try {
          await syncManager.signInWithGoogle();
        } catch (err) {
          btn.disabled = false;
          btn.textContent = 'Sign in by Google';
          showToast(err.message);
        }
      };
      ov.querySelector('#obGuestBtn').onclick = () => { playSound('click'); step = 1; draw(); };
    } else if (step === 1) {
      ov.innerHTML = `
        <div class="overlay-card">
          <span class="badge green">SOPAN SETUP · 1 OF 2</span>
          <h2 style="margin:10px 0 4px">Configure Your Exam Profile</h2>
          <p class="small muted mb-2">Click your stage and attempt — dates & exam marking pattern align automatically.</p>

          <label class="field mb-1">Your Name<input type="text" id="obName" value="${esc(state.profile.name)}" placeholder="e.g. Bichitra Das" /></label>

          <label class="field mb-1">Target Exam
            <select id="obExam">${EXAM_CATALOG.map((e) => `<option value="${e.id}" ${draftExamId === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select>
          </label>

          <div id="obCustomWrap" class="mb-1" ${draftExamId === 'other' ? '' : 'hidden'}>
            <label class="field">Custom Exam Name<input type="text" id="obCustomName" placeholder="Enter your exam..." /></label>
          </div>

          <div class="mb-1">
            <span class="small muted">Stage:</span>
            <div class="preset-grid">
              ${STAGE_PRESETS.slice(0, 7).map((st) => `<button type="button" class="preset-chip ${draftStage === st ? 'active' : ''}" data-ob-stage="${esc(st)}">${esc(st)}</button>`).join('')}
            </div>
          </div>

          <div class="mb-1">
            <span class="small muted">Attempt (Sets Last Prep Date & Exam Date):</span>
            <div class="preset-grid">
              ${ATTEMPT_PRESETS.slice(0, 6).map((ap) => `<button type="button" class="preset-chip ${draftAttempt === ap.label ? 'active' : ''}" data-ob-att="${ap.id}">${esc(ap.label)}</button>`).join('')}
            </div>
          </div>

          <div class="grid-2 mb-1">
            <label class="field">Last Prep Date (Finish Syllabus)<input type="date" id="obPrepEnd" value="${esc(draftPrepEnd)}" /></label>
            <label class="field">Final Exam Date (After PYQs)<input type="date" id="obDate" value="${esc(draftExamDate)}" /></label>
          </div>

          <div class="grid-2 mb-2">
            <label class="field">State<select id="obState">${INDIAN_STATES.map((s) => `<option ${state.profile.state === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
            <label class="field">District<input type="text" id="obDist" value="${esc(state.profile.district)}" /></label>
          </div>

          <div class="row">
            ${!syncManager.user ? '<button type="button" class="btn btn-secondary" id="obBack0Btn">← Sign In</button>' : ''}
            <button type="button" class="btn btn-lg" id="obNextBtn" style="flex:1">Next: Choose Starting Chapter →</button>
          </div>
        </div>
      `;

      const b0 = ov.querySelector('#obBack0Btn');
      if (b0) b0.onclick = () => { step = 0; draw(); };
      ov.querySelector('#obExam').onchange = (e) => {
        draftExamId = e.target.value;
        const ex = getExamById(draftExamId);
        draftSubjects = [...ex.subjects];
        if (ex.defaultPrepEnd) draftPrepEnd = ex.defaultPrepEnd;
        if (ex.defaultEnd) draftExamDate = ex.defaultEnd;
        draw();
      };
      ov.querySelectorAll('[data-ob-stage]').forEach((b) => {
        b.onclick = () => { playSound('click'); draftStage = b.dataset.obStage; draw(); };
      });
      ov.querySelectorAll('[data-ob-att]').forEach((b) => {
        b.onclick = () => {
          playSound('click');
          const ap = ATTEMPT_PRESETS.find((x) => x.id === b.dataset.obAtt);
          if (ap) { draftAttempt = ap.label; draftPrepEnd = ap.prepEnd; draftExamDate = ap.examDate; }
          draw();
        };
      });
      ov.querySelector('#obPrepEnd').onchange = (e) => { draftPrepEnd = e.target.value; };
      ov.querySelector('#obDate').onchange = (e) => { draftExamDate = e.target.value; };

      ov.querySelector('#obNextBtn').onclick = () => {
        const ex = getExamById(draftExamId);
        state.profile.name = ov.querySelector('#obName').value.trim() || 'Aspirant';
        state.profile.examId = draftExamId;
        state.profile.examName = draftExamId === 'other'
          ? (ov.querySelector('#obCustomName')?.value.trim() || 'Custom Exam')
          : ex.name;
        state.profile.stageLabel = draftStage;
        state.profile.attemptLabel = draftAttempt;
        state.profile.prepEndDate = draftPrepEnd;
        state.profile.targetDate = draftExamDate;
        state.profile.state = ov.querySelector('#obState').value;
        state.profile.district = ov.querySelector('#obDist').value.trim() || 'General';
        state.profile.subjects = draftSubjects.length ? draftSubjects : ['General'];
        state.profile.examPattern = buildDefaultExamPattern(draftExamId, state.profile.subjects);
        const list = getChapters();
        draftStartChId = list[0]?.id || 'p1-phy-units';
        playSound('click');
        step = 2;
        draw();
      };
    } else {
      const chapters = getChapters().filter((c) => c.priority !== 'JEE Main Deleted');
      ov.innerHTML = `
        <div class="overlay-card">
          <span class="badge green">SOPAN SETUP · 2 OF 2</span>
          <h2 style="margin:10px 0 4px">Which Chapter Do You Want to Start With?</h2>
          <p class="small muted mb-2">Your selected chapter opens directly into the 7-step study pipeline (Read PYQs → Formulas → Lecture → Practice → Analyse → Error Log → Revision).</p>

          <div style="max-height:310px;overflow-y:auto;margin-bottom:14px">
            ${chapters.slice(0, 30).map((c) => `
              <div class="chapter-row ${c.id === draftStartChId ? 'selected' : ''}" data-ob-ch="${c.id}">
                <div>
                  <strong>${esc(c.name)}</strong>
                  <div class="small muted">${esc(c.subject)} · ${esc(c.priority)}</div>
                </div>
                <span class="badge ${c.id === draftStartChId ? 'green' : ''}">${c.id === draftStartChId ? 'Selected' : 'Pick'}</span>
              </div>
            `).join('')}
          </div>

          <div class="row">
            <button type="button" class="btn btn-secondary" id="obBackBtn">← Back</button>
            <button type="button" class="btn btn-lg" id="obLaunchBtn" style="flex:1">Start Chapter Pipeline →</button>
          </div>
        </div>
      `;
      ov.querySelectorAll('[data-ob-ch]').forEach((r) => {
        r.onclick = () => { playSound('click'); draftStartChId = r.dataset.obCh; draw(); };
      });
      ov.querySelector('#obBackBtn').onclick = () => { step = 1; draw(); };
      ov.querySelector('#obLaunchBtn').onclick = () => {
        state.profile.onboarded = true;
        state.activeChapterId = draftStartChId;
        state.activeStep = 0;
        state.chapterStartedAt[draftStartChId] = new Date().toISOString();
        ov.hidden = true;
        onboardingAdvanceFn = null;
        playSound('triumph');
        commitState();
        setView('workspace');
      };
    }
  };
  onboardingAdvanceFn = (targetStep) => {
    if (step < targetStep) {
      step = targetStep;
      draw();
    }
  };
  draw();
}

// ================= NOTIFICATIONS MODAL =================
function openNotifModal() {
  const modal = document.getElementById('notifModal');
  const body = document.getElementById('notifModalBody');
  const hadUnread = (state.notifications || []).some((n) => !n.read);
  (state.notifications || []).forEach((n) => { n.read = true; });
  if (hadUnread) commitState();
  else renderGlobalHud();

  modal.hidden = false;
  body.innerHTML = (state.notifications || []).length
    ? state.notifications.map((n) => `
        <div class="stat-card mb-1">
          <div class="row space-between"><strong>${esc(n.title)}</strong><span class="small muted mono">${new Date(n.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>
          <div class="small muted mt-1">${esc(n.body)}</div>
        </div>
      `).join('')
    : '<p class="small muted">No notifications.</p>';
}

// ================= BOOTSTRAP =================
async function init() {
  window.__SOPAN_BOOTED = true;

  document.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => setView(b.dataset.view); });
  document.getElementById('mobileMoreBtn').onclick = () => {
    const s = document.getElementById('mobileMoreSheet'); s.hidden = !s.hidden;
  };
  document.getElementById('hudChapterBtn').onclick = () => setView('chapters');
  document.getElementById('hudCoinsBtn').onclick = () => setView('store');
  document.getElementById('hudXpBtn').onclick = () => setView('leagues');
  document.getElementById('hudStreakBtn').onclick = () => showToast(`${computeStreak()}d Consistent Streak`);
  document.getElementById('notifBellBtn').onclick = () => { playSound('click'); openNotifModal(); };
  document.getElementById('closeNotifBtn').onclick = () => { document.getElementById('notifModal').hidden = true; };
  document.getElementById('clearNotifBtn').onclick = () => { state.notifications = []; commitState(); openNotifModal(); };

  document.getElementById('sidebarProfileBtn').onclick = () => { playSound('click'); openProfileShowcase({ isMe: true }); };
  document.getElementById('mobileProfileBtn').onclick = () => { document.getElementById('mobileMoreSheet').hidden = true; openProfileShowcase({ isMe: true }); };

  const triggerGoogleLogin = async () => {
    try { await syncManager.signInWithGoogle(); } catch (e) { setView('settings'); showToast(e.message); }
  };
  document.getElementById('sidebarSignInBtn').onclick = triggerGoogleLogin;
  document.getElementById('hudSignInBtn').onclick = triggerGoogleLogin;
  document.getElementById('sidebarSettingsFooterBtn').onclick = () => setView('settings');

  try {
    state = await loadLocalState();
    syncAudioConfig();
    state.streakMeta.lastOpenDate = todayKey();
    await saveLocalState(state);

    // Default startup opens directly into Active Chapter ('workspace')
    const reqView = new URLSearchParams(window.location.search).get('view');
    const valid = ['workspace', 'dashboard', 'chapters', 'practice', 'revision', 'mocks', 'timer', 'leagues', 'store', 'stats', 'settings'];
    currentView = valid.includes(reqView) ? reqView : 'workspace';

    renderAll();

    // If returning from Google OAuth, show clean loading card instead of flashing Sign-In again
    const isOAuthReturn = window.location.search.includes('code=') || window.location.hash.includes('access_token=');
    const ov = document.getElementById('onboardingOverlay');
    if (isOAuthReturn && ov) {
      ov.hidden = false;
      ov.innerHTML = `<div class="overlay-card" style="text-align:center"><span class="badge green">GOOGLE SIGN-IN</span><h2 style="margin:12px 0 6px">Completing Sign-In...</h2><p class="small muted">Restoring your SOPAN profile and synced progress.</p></div>`;
    }

    // Initialize auth & cloud sync BEFORE checking onboarding so returning Google users never loop back to Sign In
    await Promise.race([
      syncManager.init(() => state, () => computeStreak()),
      new Promise((resolve) => setTimeout(resolve, isOAuthReturn ? 8000 : 3500))
    ]);

    if (ov && isOAuthReturn && state.profile.onboarded) {
      ov.hidden = true;
    }

    if (!state.profile.onboarded && !state.profile.name) {
      openOnboarding();
    } else if (ov && !ov.hidden && state.profile.onboarded) {
      ov.hidden = true;
    }
    renderAll();
  } catch (err) {
    console.error('SOPAN boot error:', err);
    const vc = document.getElementById('viewContainer');
    if (vc) vc.innerHTML = `<section class="panel"><h2>Boot Error</h2><p class="small muted">${esc(err?.message || String(err))}</p><button class="btn mt-1" onclick="window.__SOPAN_RESET_CACHE()">Clear Cache & Reload</button></section>`;
  }

  window.addEventListener('online', () => { syncManager.autoSync(state); showToast('Back online — syncing.'); });
  window.addEventListener('offline', () => { syncManager.setStatus('pending', 'Offline — saved locally'); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && currentView === 'leagues') refreshOnlineLeaderboard();
  });
}

init();
