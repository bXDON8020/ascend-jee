import {
  CAMPAIGN_START, JEE_PACE_SEC_PER_Q, EXAM_CATALOG, INDIAN_STATES, MASTER_SUBJECTS,
  PIPELINE_STEPS, SUBJECT_ORDERS, MISTAKE_REASONS, MARKING_SCHEMES,
  LEAGUES, STORE_CATEGORIES, STORE_ITEMS,
  getExamById, getRotationQueueForChapters, generateAiPacers
} from './data.js?v=8';
import {
  createFreshState, mergeWithDefaults, loadLocalState, saveLocalState,
  clearLocalState, getChaptersForState
} from './storage.js?v=8';
import { CloudSyncManager } from './sync.js?v=8';
import { configureAudio, playSound, celebrate } from './audio.js?v=8';

let state = createFreshState();
let currentView = 'dashboard';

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

// Leaderboard UI state
let lbMetric = 'elo';        // 'elo' | 'hours'
let lbScope = 'overall';     // 'overall' | 'my_exam' | 'state' | 'district'
let lbEntity = 'all';        // 'all' | 'real' | 'bots'
let lbBracketOnly = true;
let onlineLeaderboard = [];
let leaderboardFetchedAt = 0;
let leaderboardFetchPending = false;

// Store & Map & Stats filters
let activeStoreCat = 'Crests';
let mapFilter = { search: '', subject: 'All', priority: 'All' };
let statsSubjectFilter = 'All';

// Night Recall state
let nightDeck = [];
let nightIdx = 0;
let nightFlipped = false;

// Banners & Comeback state
let momentumBanner = null;
let comebackOffer = null;

const SILHOUETTE_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.2" r="3.6"/><path d="M5 19.5c1.5-3.4 4.1-5 7-5s5.5 1.6 7 5"/></svg>`;

const syncManager = new CloudSyncManager({
  onStatusChange: (status, msg) => updateSyncUI(status, msg),
  onAuthChange: () => {
    updateAuthVisibility();
    const modal = document.getElementById('cloudModal');
    if (modal && !modal.hidden) renderCloudModal();
  },
  onRemoteState: async (remote, isLive = false) => {
    state = mergeWithDefaults(remote);
    syncAudioConfig();
    await saveLocalState(state);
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
function getCountdownInfo() {
  const now = new Date();
  const targetStr = state.profile?.targetDate || getExam().defaultEnd || '2027-01-22';
  const end = new Date(`${targetStr}T23:59:59`);
  const remaining = Math.max(0, Math.ceil((end - now) / 86400000));
  return { remaining, targetStr };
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
      <p class="small muted mt-1">New league unlocked through verified study output.</p>
      <button type="button" class="btn btn-lg mt-2" id="closePromoBtn" style="width:100%">Continue</button>
    </div>
  `;
  ov.querySelector('#closePromoBtn').onclick = () => { playSound('click'); ov.hidden = true; };
}

function awardPerformance(eloDelta, coinAmt, reason = '', anchorEl = null, big = false, uniqueId = null, applyCoinSurge = false) {
  if (uniqueId && state.awardedXpIds[uniqueId]) return false;
  if (uniqueId) state.awardedXpIds[uniqueId] = new Date().toISOString();

  let finalCoins = coinAmt;
  let surgeNote = '';
  if (applyCoinSurge && finalCoins > 0 && state.activeBoosters?.coin2x) {
    finalCoins *= 2;
    state.activeBoosters.coin2x = false;
    surgeNote = ' [2x Surge]';
  }

  const prevLeague = getLeagueInfo(state.xp);
  state.xp = Math.max(100, state.xp + eloDelta);
  state.coins = Math.max(0, state.coins + finalCoins);
  const newLeague = getLeagueInfo(state.xp);

  if (newLeague.idx > prevLeague.idx && eloDelta > 0) {
    pushNotification('League Promoted', `You reached ${newLeague.name} (${state.xp} Elo).`);
    showPromotionOverlay(newLeague, state.xp);
  }

  const parts = [];
  if (eloDelta !== 0) parts.push(`${eloDelta > 0 ? '+' : ''}${eloDelta} Elo`);
  if (finalCoins > 0) parts.push(`+${finalCoins} Coins${surgeNote}`);
  const label = parts.join(' · ');
  celebrate(label, anchorEl, big, big ? 'triumph' : (finalCoins > 0 && eloDelta === 0 ? 'coin' : 'tick'));
  if (reason && label) showToast(`${reason} (${label})`);
  return true;
}

function logActivity(type, title, chapterId = '') {
  state.activityLog.push({ id: uid('act'), type, title, chapterId, ts: new Date().toISOString() });
  if (state.activityLog.length > 1200) state.activityLog = state.activityLog.slice(-1200);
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
    celebrate('+1 Shield', null, true, 'streak');
  }
}

function checkComebackStatus() {
  const tk = todayKey();
  const last = state.streakMeta?.lastOpenDate;
  if (!last || last === tk) return;
  const diffDays = Math.round((new Date(`${tk}T00:00:00`) - new Date(`${last}T00:00:00`)) / 86400000);
  if (diffDays <= 1) return;

  const yest = addDaysKey(-1);
  const studiedYest = state.activityLog.some((a) => todayKey(new Date(a.ts)) === yest);
  if (diffDays === 2 && !studiedYest && (state.streakMeta.shields || 0) > 0 && !(state.streakMeta.shieldUsedDates || []).includes(yest)) {
    state.streakMeta.shields -= 1;
    state.streakMeta.shieldUsedDates = state.streakMeta.shieldUsedDates || [];
    state.streakMeta.shieldUsedDates.push(yest);
    pushNotification('Streak Shield Applied', `1 Shield protected your streak while you were away on ${yest}.`);
    comebackOffer = {
      kind: 'shield',
      title: 'Streak Shield Protected Your Run',
      subtitle: 'Complete 1 study action today to lock in your active streak.'
    };
  } else if (diffDays >= 2 && state.streakMeta.comebackClaimedDate !== tk) {
    comebackOffer = {
      kind: 'sprint',
      title: `Back after ${diffDays} days`,
      subtitle: 'Solve 5 questions or log 10 minutes of focus today to claim a +50 Coin Comeback Bonus.'
    };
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
  if (cd.remaining <= 10) days = Math.min(days, 2);
  else if (cd.remaining <= 20) days = Math.min(days, 3);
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

// 48-Hour Rotation Check (Shows clean Rotate vs Stay +24h prompt — never silently yanks user mid-flow)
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
  { id: 'b-q15',  key: 'pyqs',  title: 'Solve 15 Questions in Question Practice', target: 15, rewardCoins: 60 },
  { id: 'b-m20',  key: 'mins',  title: 'Log 20+ Minutes of Lecture or Focus',     target: 20, rewardCoins: 45 },
  { id: 'b-q25',  key: 'pyqs',  title: 'Solve 25 Questions in Question Practice', target: 25, rewardCoins: 90 },
  { id: 'b-m35',  key: 'mins',  title: 'Log 35+ Minutes of Lecture or Focus',     target: 35, rewardCoins: 75 },
  { id: 'b-rev1', key: 'revs',  title: 'Complete 1 Revision or Resolve 2 Errors', target: 1,  rewardCoins: 55 }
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
  ) + state.activityLog.filter((a) => a.type === 'lecture' && todayKey(new Date(a.ts)) === tk).length * 2;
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
      elo: Number(p.xp || 1000),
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
    attemptLabel: state.profile.attemptLabel || '',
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

// ================= GLOBAL HUD & AUTH VISIBILITY =================
function updateAuthVisibility() {
  const signedIn = Boolean(syncManager.user);
  document.getElementById('sidebarSignInBtn').hidden = signedIn;
  document.getElementById('openCloudModalBtn').hidden = !signedIn;
}

function renderGlobalHud() {
  const ch = getChapter(state.activeChapterId);
  const subjShort = (ch?.subject || 'GEN').slice(0, 4).toUpperCase();

  const avWrap = document.getElementById('hudAvatarWrap');
  avWrap.className = `avatar-ring frame-${state.store?.equippedFrame || 'fr-1'}`;
  avWrap.innerHTML = renderAvatarInner(state.profile.avatarPhoto);

  document.getElementById('hudName').textContent = state.profile.name || 'Aspirant';
  document.getElementById('hudExam').textContent = state.profile.attemptLabel
    ? `${state.profile.examName} · ${state.profile.attemptLabel}`
    : state.profile.examName;

  document.getElementById('hudActiveChapter').textContent = ch?.name || 'Select Chapter';
  document.getElementById('hudActiveSubject').textContent = subjShort;
  document.getElementById('hudStreakVal').textContent = `${computeStreak()}d`;
  document.getElementById('hudCoinsVal').textContent = state.coins;
  document.getElementById('hudXpVal').textContent = `${state.xp} Elo`;

  // Notification Badge: strictly visible ONLY when unread >= 1 (zero green circle when 0!)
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

function updateSyncUI(status, msg = '') {
  const dot = document.getElementById('syncDot');
  const lbl = document.getElementById('syncLabel');
  if (dot) dot.className = 'sync-dot ' + (status === 'synced' ? 'synced' : status === 'pending' ? 'pending' : status === 'failed' ? 'failed' : '');
  if (lbl) {
    lbl.textContent = { local: 'Local', pending: 'Syncing...', synced: 'Synced', failed: 'Retry Sync' }[status] || 'Synced';
    lbl.title = msg || lbl.textContent;
  }
  updateAuthVisibility();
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

// ================= 1. DASHBOARD (Command Center) =================
function renderDashboard(el) {
  const cd = getCountdownInfo();
  const league = getLeagueInfo(state.xp);
  const ch = getChapter(state.activeChapterId);
  const nextCh = getNextRotationChapter(ch?.id);
  const streak = computeStreak();
  const cycleDay = streak === 0 ? 0 : ((streak - 1) % 3) + 1;
  const bounties = getTodayBounties();
  const activeSyllabus = getActiveSyllabusChapters();
  const doneCount = activeSyllabus.filter((c) => getChapterStepState(c.id).completed).length;

  const tk = todayKey();
  const todayPyqs = state.exercises.filter((e) => todayKey(new Date(e.createdAt)) === tk).reduce((s, e) => s + e.questions.length, 0);
  const todayFocusMins = Math.round((state.focusSessions || []).filter((f) => todayKey(new Date(f.ts)) === tk).reduce((s, f) => s + f.sec, 0) / 60);
  const comebackReady = comebackOffer?.kind === 'sprint' && (todayPyqs >= 5 || todayFocusMins >= 10);

  el.innerHTML = `
    ${comebackOffer ? `
      <div class="momentum-banner">
        <div class="row space-between">
          <div>
            <strong>${esc(comebackOffer.title)}</strong>
            <div class="small muted mt-1">${esc(comebackOffer.subtitle)}</div>
          </div>
          <div class="row">
            ${comebackOffer.kind === 'sprint'
              ? `<button type="button" class="btn btn-sm" id="claimComebackBtn" ${comebackReady ? '' : 'disabled'}>${comebackReady ? 'Claim +50 Coins' : `Progress: ${todayPyqs}/5 Qs or ${todayFocusMins}/10m`}</button>`
              : ''}
            <button type="button" class="btn btn-secondary btn-sm" id="dismissComebackBtn">✕</button>
          </div>
        </div>
      </div>
    ` : ''}

    ${state.activeBoosters?.coin2x ? `
      <div class="momentum-banner">
        <div class="row space-between">
          <span class="small"><strong>2x Coin Surge Armed</strong> — Your next Practice, Mock, or Focus session pays double Coins.</span>
          <span class="badge green">ACTIVE</span>
        </div>
      </div>
    ` : ''}

    <div class="panel">
      <div class="panel-header">
        <div>
          <h2>Command Center</h2>
          <div class="small muted">${esc(state.profile.examName)} ${state.profile.attemptLabel ? `(${esc(state.profile.attemptLabel)})` : ''} · Target: ${esc(cd.targetStr)}</div>
        </div>
        <button type="button" class="badge green-soft" id="dashLeaguePill" style="border:none;cursor:pointer">
          <span class="league-crest-svg">${league.svg}</span>
          <span>${esc(league.name)} · ${state.xp} Elo</span>
        </button>
      </div>

      <div class="grid-4 mb-2">
        <div class="stat-card"><div class="label">Day Countdown</div><div class="val" style="color:var(--green)">${cd.remaining}d</div><div class="sub">Until ${esc(cd.targetStr)}</div></div>
        <div class="stat-card"><div class="label">League Rating</div><div class="val">${state.xp}</div><div class="sub">${league.needed} Elo to ${esc(league.next.name)}</div></div>
        <div class="stat-card"><div class="label">Chapters Cleared</div><div class="val">${doneCount} / ${activeSyllabus.length}</div><div class="sub">Priority Rotation</div></div>
        <div class="stat-card"><div class="label">Total Study Time</div><div class="val">${fmtHrs(getStudyTimeBreakdown().totalSec)}</div><div class="sub">Auto + Focus Timer</div></div>
      </div>

      <div class="grid-2">
        <div class="stat-card">
          <div class="row space-between"><span class="label">3-Day Streak Cycle</span><span class="small muted">${state.streakMeta.shields || 0} Shield(s)</span></div>
          <div class="streak-3-row">
            <div class="streak-pip ${cycleDay >= 1 ? 'lit' : ''}">Day 1</div>
            <div class="streak-pip ${cycleDay >= 2 ? 'lit' : ''}">Day 2</div>
            <div class="streak-pip ${cycleDay >= 3 ? 'lit' : ''}">Day 3 · Shield</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="row space-between"><span class="label">League Progress</span><span class="small mono" style="color:var(--green)">${league.pct}%</span></div>
          <div class="small mt-1"><strong>${esc(league.name)}</strong> → ${esc(league.next.name)}</div>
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
  const disCb = el.querySelector('#dismissComebackBtn');
  if (disCb) disCb.onclick = () => { comebackOffer = null; renderDashboard(el); };
  const claimCb = el.querySelector('#claimComebackBtn');
  if (claimCb) claimCb.onclick = (e) => {
    state.streakMeta.comebackClaimedDate = tk;
    comebackOffer = null;
    awardPerformance(0, 50, 'Comeback Sprint Complete', e.currentTarget, true);
    commitState(); renderDashboard(el);
  };
  el.querySelectorAll('[data-claim-bounty]').forEach((btn) => {
    btn.onclick = () => {
      const item = (state.bounties[tk] || []).find((x) => x.id === btn.dataset.claimBounty);
      if (!item || item.claimed) return;
      item.claimed = true;
      awardPerformance(0, item.rewardCoins, 'Bounty Claimed', btn, true);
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
        <button type="button" class="btn btn-lg mt-1" id="completeSimpleStepBtn">${st.steps[stepIdx] ? 'Next Step →' : 'Mark Step Complete (+15 Coins)'}</button>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Pipeline Progress</div><div class="val">${st.steps.filter(Boolean).length} / 7</div></div>
      <div class="stat-card mb-1"><div class="label">Active Subject</div><div class="val" style="font-size:16px">${esc(ch.subject)}</div></div>
      <div class="stat-card"><div class="label">Days Left</div><div class="val">${getCountdownInfo().remaining}d</div></div>
    `;
  } else if (stepIdx === 2) {
    const lecPct = lec.totalSec > 0 ? Math.min(100, Math.round((lec.watchedSec / lec.totalSec) * 100)) : 0;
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
            <div class="small"><strong>Study Mirror Mode:</strong> Watching on PW, Unacademy, or offline? Set your playback speed and start the pulse to track verified watch time and earn 2-minute Elo rewards.</div>
          </div>
        ` : ''}

        <div class="grid-3 mb-2">
          <label class="field">Lecture Length (min)<input type="number" id="lecDurMin" min="5" max="900" value="${Math.round((lec.totalSec || 3600) / 60)}" /></label>
          <label class="field">Playback Speed
            <select id="lecSpeed">${[1, 1.25, 1.5, 1.75, 2].map((sp) => `<option value="${sp}" ${(lec.speed || 1.5) === sp ? 'selected' : ''}>${sp}x</option>`).join('')}</select>
          </label>
          ${lec.mode !== 'manual' ? `
            <div class="field">Watch Pulse<button type="button" class="btn ${watchPulseRunning ? 'btn-bleed' : ''}" id="togglePulseBtn">${watchPulseRunning ? 'Pause Pulse' : 'Start Pulse'}</button></div>
          ` : `<div class="field">Status<span class="badge green-soft" style="padding:9px 12px">Manual Logging</span></div>`}
        </div>

        <div class="progress-bar mb-1"><span id="lecProgFill" style="width:${lecPct}%"></span></div>
        <div class="row space-between small muted mb-2">
          <span id="lecWatchLabel" class="mono">Watched: ${fmtTime(lec.watchedSec)} / ${fmtTime(lec.totalSec)} (${lecPct}%)</span>
          <span>50%: ${lec.halfClaimed ? 'Done' : '+75 Elo'} · 100%: ${lec.fullClaimed ? 'Done' : '+150 Elo'}</span>
        </div>

        ${lec.mode === 'manual' ? `
          <div class="row mb-2">
            <button type="button" class="btn btn-secondary btn-sm" id="add15mBtn">+15m Watched</button>
            <button type="button" class="btn btn-secondary btn-sm" id="add30mBtn">+30m Watched</button>
            <button type="button" class="btn btn-sm" id="markFullLecBtn">Complete Full Lecture</button>
          </div>
        ` : ''}

        <button type="button" class="btn" id="nextFromLecBtn" ${st.steps[2] ? '' : 'disabled'}>Proceed to Question Practice →</button>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Lecture Progress</div><div class="val" style="color:var(--green)">${lecPct}%</div><div class="sub">${fmtTime(lec.watchedSec)} watched</div></div>
      <div class="stat-card mb-1"><div class="label">50% Milestone</div><div class="val" style="font-size:15px">${lec.halfClaimed ? 'Earned' : '+75 Elo · +30 Coins'}</div></div>
      <div class="stat-card"><div class="label">100% Milestone</div><div class="val" style="font-size:15px">${lec.fullClaimed ? 'Earned' : '+150 Elo · +60 Coins'}</div></div>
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
            <button type="button" class="btn btn-sm" data-resolve-m="${m.id}">Resolved</button>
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
          <div class="sub">Calculated from ${getCountdownInfo().remaining}d remaining, ${autoRev.acc}% accuracy, and ${autoRev.openM} open errors.</div>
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
        awardPerformance(0, 15, `${stepDef.short} complete`, e.currentTarget, false, `step-${ch.id}-${stepIdx}`);
        logActivity('step', `${stepDef.short} — ${ch.name}`, ch.id);
      }
      state.activeStep = stepIdx + 1;
      commitState(); renderWorkspace(el);
    };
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
        awardPerformance(75, 30, '50% Lecture Milestone', anchor, true);
        logActivity('lecture', `50% Lecture — ${ch.name}`, ch.id);
      }
      if (pct >= 98 && !lec.fullClaimed) {
        lec.fullClaimed = true; st.steps[2] = true;
        awardPerformance(150, 60, '100% Lecture Complete', anchor, true);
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
        if (watchPulseAccumSec >= 120) {
          watchPulseAccumSec -= 120;
          awardPerformance(15, 5, '2m Verified Lecture Pulse');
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
      }, 1000);
    };
    const add15 = el.querySelector('#add15mBtn');
    if (add15) add15.onclick = (e) => { lec.watchedSec = Math.min(lec.totalSec, (lec.watchedSec || 0) + 900); awardPerformance(25, 10, '+15m Watched', e.currentTarget); checkChests(e.currentTarget); saveLec(); renderWorkspace(el); };
    const add30 = el.querySelector('#add30mBtn');
    if (add30) add30.onclick = (e) => { lec.watchedSec = Math.min(lec.totalSec, (lec.watchedSec || 0) + 1800); awardPerformance(50, 20, '+30m Watched', e.currentTarget); checkChests(e.currentTarget); saveLec(); renderWorkspace(el); };
    const fullB = el.querySelector('#markFullLecBtn');
    if (fullB) fullB.onclick = (e) => { lec.watchedSec = lec.totalSec; checkChests(e.currentTarget); saveLec(); renderWorkspace(el); };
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
      awardPerformance(30, 15, 'Analysis Complete', e.currentTarget, false, `step-${ch.id}-4`);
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
      playSound('click'); commitState(); renderWorkspace(el);
    };
    el.querySelector('#goStep7Btn').onclick = () => {
      st.steps[5] = true; state.activeStep = 6; commitState(); renderWorkspace(el);
    };
    el.querySelector('#finishViaErrorBtn').onclick = (e) => {
      st.steps[5] = true; st.completed = true;
      awardPerformance(100, 40, `${ch.name} Completed`, e.currentTarget, true, `ch-done-${ch.id}`);
      logActivity('complete', `Completed ${ch.name}`, ch.id);
      momentumBanner = { title: `${ch.name} Completed`, subtitle: `Auto-loaded next chapter: ${nextRot.subject} — ${nextRot.name}.` };
      activateChapter(nextRot.id, true);
    };
  } else {
    el.querySelector('#confirmRevFinishBtn').onclick = (e) => {
      const dt = el.querySelector('#revDateInput').value || addDaysKey(4);
      state.revisions[ch.id] = { nextDate: dt, history: state.revisions[ch.id]?.history || [] };
      st.steps[6] = true; st.completed = true;
      awardPerformance(120, 50, `${ch.name} Mastered & Scheduled`, e.currentTarget, true, `ch-revdone-${ch.id}`);
      logActivity('complete', `Scheduled revision & finished ${ch.name}`, ch.id);
      momentumBanner = { title: `${ch.name} Complete`, subtitle: `Revision locked for ${dt}. Loaded ${nextRot.subject} — ${nextRot.name}.` };
      activateChapter(nextRot.id, true);
    };
  }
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
    const eloGain = Math.max(10, (c * 4) - (inc * 2));
    const coinGain = (c * 2) + (inc === 0 && c >= 5 ? 25 : 0);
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
  const scheme = MARKING_SCHEMES[getExam().schemeId] || MARKING_SCHEMES.jee_main;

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
            <label class="field">Total Questions<input type="number" id="qpTotal" min="1" max="150" value="15" /></label>
            <label class="field">Timer Mode<select id="qpMode"><option value="countdown">Countdown</option><option value="stopwatch">Stopwatch</option></select></label>
            <label class="field">Target / Q (sec)<input type="number" id="qpTarget" min="30" max="600" value="${getExam().paceSec || 120}" /></label>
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
        <div class="stat-card"><div class="label">Reward Formula</div><div class="small muted mt-1">Elo: +(Correct × 4) − (Wrong × 2)<br>Coins: Correct × 2 (+25 zero-bleed)</div></div>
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
      targetSec: Math.max(30, +el.querySelector('#qpTarget').value || 120),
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
        <button type="button" class="btn btn-lg" id="nextNightBtn" style="width:100%">${nightIdx + 1 < nightDeck.length ? 'Next Card →' : 'Finish Night Recall (+30 Elo)'}</button>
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
      awardPerformance(30, 20, '5-Minute Night Recall Complete', null, true, `night-${todayKey()}`);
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
              <button type="button" class="btn btn-sm" data-fix-m="${randomMissed.id}">Solved Now (+20 Elo)</button>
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
                <button type="button" class="btn btn-sm" data-rev-done="${c.id}">Revised (+40 Elo)</button>
              </div>
            `;
          }).join('') : '<p class="small muted">No revisions scheduled yet.</p>'}
        </div>

        <div class="panel">
          <h3>Mistake Notebook (${openMistakes.length} open)</h3>
          ${openMistakes.length ? openMistakes.slice().reverse().map((m) => `
            <div class="row space-between" style="padding:10px 12px;background:var(--panel-2);border:1px solid var(--border);border-radius:10px;margin-top:8px">
              <div class="small"><strong>${esc(getChapter(m.chapterId).name)}</strong> · Q${m.qNum} ${m.reasons?.length ? '· ' + esc(m.reasons.join(', ')) : ''}</div>
              <button type="button" class="btn btn-sm" data-fix-m="${m.id}">Resolved</button>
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
      awardPerformance(40, 20, `Revised ${getChapter(id).name}`, b);
      logActivity('revision', `Revised ${getChapter(id).name}`, id);
      commitState(); renderRevisionTab(el);
    };
  });
  el.querySelectorAll('[data-fix-m]').forEach((b) => {
    b.onclick = () => {
      const m = state.mistakes.find((x) => x.id === b.dataset.fixM);
      if (m) { m.status = 'resolved'; awardPerformance(20, 10, 'Mistake resolved', b); logActivity('revision', `Resolved mistake Q${m.qNum}`, m.chapterId); commitState(); renderRevisionTab(el); }
    };
  });
}

// ================= 6. LIVE MOCK TEST ARENA =================
function stopMockTimer() { clearInterval(mockTimerInterval); mockTimerInterval = null; }

function renderMockTests(el) {
  const exam = getExam();
  const subjects = state.profile.subjects?.length ? state.profile.subjects : exam.subjects;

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
              <button type="button" class="btn btn-secondary btn-sm" id="mockPauseBtn">${mockPaused ? 'Resume' : 'Pause'}</button>
              <button type="button" class="btn btn-bleed btn-sm" id="mockSubmitBtn">Submit Mock</button>
            </div>
          </div>

          <div id="mockTimerDisp" class="timer-display">${fmtTime(mockRemainingSec)}</div>

          <div class="row mb-2" style="justify-content:center">
            ${subjects.map((s) => `<button type="button" class="btn btn-sm ${m.activeSubj === s ? '' : 'btn-secondary'}" data-mock-subj="${esc(s)}">${esc(s)} (${m.bySubj[s].c + m.bySubj[s].w + m.bySubj[s].u})</button>`).join('')}
          </div>

          <div class="arena-actions">
            <button type="button" class="btn btn-lg" id="mockCorrectBtn">Correct (+${m.pos})</button>
            <button type="button" class="btn btn-bleed btn-lg" id="mockWrongBtn">Incorrect (${m.neg})</button>
            <button type="button" class="btn btn-secondary btn-lg" id="mockSkipBtn">Unattempted (0)</button>
          </div>
        </div>

        <div class="panel">
          <h3>Live Scoreboard</h3>
          <div class="stat-card mt-1 mb-1"><div class="label">${esc(m.activeSubj)}</div><div class="val">${curSubj.c}C · ${curSubj.w}W · ${curSubj.u}U</div></div>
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
      const score = Math.round((c * activeMock.pos + w * activeMock.neg) * 100) / 100;
      const maxMarks = activeMock.totalQ * activeMock.pos;
      const timeMin = Math.max(1, Math.round((activeMock.durationSec - mockRemainingSec) / 60));
      state.mockTests.push({
        id: uid('mk'), name: activeMock.name, subjectOrder: activeMock.subjectOrder,
        score, maxMarks, correct: c, incorrect: w, unattempted: u, neg: activeMock.neg,
        timeMin, dateIso: new Date().toISOString()
      });
      const eloGain = Math.max(20, Math.round((Math.max(0, score) / Math.max(1, maxMarks)) * 250));
      const coinGain = 40 + Math.max(0, Math.round(score / 5));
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

  el.innerHTML = `
    <div class="workspace-grid">
      <div>
        <div class="panel">
          <div class="panel-header"><h2>Live Mock Test Arena</h2>${best !== null ? `<span class="badge green-soft">Best: ${best}</span>` : ''}</div>
          <div class="grid-3 mb-2">
            <label class="field">Mock Name<input type="text" id="mkName" value="Full Mock #${mocks.length + 1}" /></label>
            <label class="field">Duration (min)<input type="number" id="mkDur" min="15" max="360" value="${exam.durationMin || 180}" /></label>
            <label class="field">Total Questions<input type="number" id="mkTotalQ" min="10" max="200" value="75" /></label>
          </div>
          <div class="grid-2 mb-2">
            <label class="field">Marking Scheme<select id="mkScheme">${Object.values(MARKING_SCHEMES).map((s) => `<option value="${s.id}" ${s.id === exam.schemeId ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}</select></label>
            <label class="field">Subject Order<select id="mkOrder">${SUBJECT_ORDERS.map((o) => `<option>${esc(o)}</option>`).join('')}</select></label>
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
        <h3>Mock Stats</h3>
        <div class="stat-card mt-1 mb-1"><div class="label">Tests Completed</div><div class="val">${mocks.length}</div></div>
        <div class="stat-card"><div class="label">Personal Best</div><div class="val" style="color:var(--green)">${best ?? '—'}</div></div>
      </div>
    </div>
  `;

  el.querySelector('#launchMockBtn').onclick = () => {
    const sc = MARKING_SCHEMES[el.querySelector('#mkScheme').value] || MARKING_SCHEMES.jee_main;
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
    awardPerformance(mins * 4, mins * 2, `Logged ${mins}m Focus`, e.currentTarget, true, null, true);
    logActivity('focus', `Focus Timer: ${mins}m (${focusLabel})`);
    focusElapsedSec = 0; commitState(); renderFocusTimer(el);
  };
}

// ================= 8. LEAGUES & LEADERBOARD (Exclusive Rival Duel Strip + Trophy Road + Profile Inspector) =================
function renderLeagues(el) {
  refreshOnlineLeaderboard();
  const lb = getCombinedLeaderboard();
  const meIdx = lb.findIndex((x) => x.isMe);
  const myLeague = getLeagueInfo(state.xp);
  const rows = lbBracketOnly && lb.length > 14 && meIdx >= 0
    ? lb.slice(Math.max(0, meIdx - 6), Math.min(lb.length, meIdx + 7))
    : lb;

  // Rival Duel Strip — lives STRICTLY here in Leaderboard!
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

  el.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <div class="row" style="gap:14px">
          <div class="league-crest-svg lg">${myLeague.svg}</div>
          <div>
            <h2>${esc(myLeague.name)}</h2>
            <div class="small muted mono">${state.xp} Elo · ${myLeague.needed} Elo to ${esc(myLeague.next.name)}</div>
          </div>
        </div>
        <div class="row" style="gap:6px">
          <button type="button" class="btn btn-sm ${lbMetric === 'elo' ? '' : 'btn-secondary'}" id="lbEloBtn">Elo Rank</button>
          <button type="button" class="btn btn-sm ${lbMetric === 'hours' ? '' : 'btn-secondary'}" id="lbHrsBtn">Studied Hours</button>
        </div>
      </div>

      <div class="progress-bar mb-2"><span style="width:${myLeague.pct}%"></span></div>

      <!-- 8-Tier Visual Trophy Road -->
      <div class="trophy-road">
        ${LEAGUES.map((l) => {
          const unlocked = state.xp >= l.minElo;
          const isCur = l.name === myLeague.name;
          return `
            <div class="trophy-node ${unlocked ? 'unlocked' : ''} ${isCur ? 'current' : ''}">
              <span class="league-crest-svg">${l.svg}</span>
              <div style="min-width:0">
                <div class="small" style="font-weight:750;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(l.name)}</div>
                <div class="mono muted" style="font-size:10.5px">${l.minElo}+ Elo</div>
              </div>
            </div>
          `;
        }).join('')}
      </div>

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
            <div class="mono" style="color:var(--green);font-weight:800">${lbMetric === 'elo' ? `${r.elo} Elo` : fmtHrs(r.studySec)}</div>
            <div class="mono small muted lb-sub-col">${lbMetric === 'elo' ? fmtHrs(r.studySec) : `${r.elo} Elo`}</div>
          </div>
        `;
      }).join('')}
    </div>
  `;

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
          if (item.val === 'shield-1') state.streakMeta.shields = Math.min(5, (state.streakMeta.shields || 0) + 1);
          else if (item.val === 'shield-2') state.streakMeta.shields = Math.min(5, (state.streakMeta.shields || 0) + 2);
          else if (item.val === 'shield-3') state.streakMeta.shields = Math.min(5, (state.streakMeta.shields || 0) + 3);
          else if (item.val === 'shield-max') state.streakMeta.shields = 5;
          else if (item.val === 'coin-2x') state.activeBoosters.coin2x = true;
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

  // Mock Subject-Order comparison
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

    <!-- Per-Tab Breakdown -->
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

    <!-- Per-Chapter Full Breakdown Table -->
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

// ================= CLEAN READ-ONLY GAME-LOBBY PROFILE SHOWCASE + DEDICATED EDIT ICON =================
function openProfileShowcase({ isMe = true, target = null } = {}) {
  const modal = document.getElementById('profileModal');
  const body = document.getElementById('profileModalBody');
  modal.hidden = false;

  const p = isMe ? {
    name: state.profile.name || 'Aspirant',
    exam: state.profile.examName,
    attemptLabel: state.profile.attemptLabel,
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
        <div class="mono" style="color:var(--green);font-weight:800;font-size:18px">${p.elo} Elo</div>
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
  let tempPhoto = state.profile.avatarPhoto || '';

  const renderEdit = () => {
    body.innerHTML = `
      <div class="panel-header">
        <h2>Edit Profile & Setup</h2>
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

      <label class="field mb-1">Display Name<input type="text" id="profName" value="${esc(state.profile.name)}" placeholder="Your name" /></label>
      <label class="field mb-1">Bio<input type="text" id="profBio" value="${esc(state.profile.bio || '')}" placeholder="Short status or target..." /></label>

      <div class="grid-2 mb-1">
        <label class="field">Target Exam
          <select id="profExamSel">
            ${EXAM_CATALOG.map((ex) => `<option value="${ex.id}" ${tempExamId === ex.id ? 'selected' : ''}>${esc(ex.name)}</option>`).join('')}
          </select>
        </label>
        <label class="field">Attempt Month / Year / Stage
          <input type="text" id="profAttempt" value="${esc(state.profile.attemptLabel || '')}" placeholder="e.g. Jan 2027 (Dropper)" />
        </label>
      </div>

      <div id="customExamBox" class="mb-1" ${tempExamId === 'other' ? '' : 'hidden'}>
        <label class="field">Custom Exam Name<input type="text" id="profCustomExam" value="${esc(state.profile.examName)}" placeholder="Enter exam name..." /></label>
      </div>

      <div class="grid-3 mb-1">
        <label class="field">Target Exam Date<input type="date" id="profDate" value="${esc(state.profile.targetDate || '2027-01-22')}" /></label>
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

      <div class="stat-card mb-2">
        <div class="row space-between">
          <span class="small"><strong>Sound Effects</strong> (${esc(state.store.equippedSound)})</span>
          <button type="button" class="btn btn-sm ${state.settings.soundEnabled !== false ? '' : 'btn-secondary'}" id="toggleSoundEditBtn">${state.settings.soundEnabled !== false ? 'ON' : 'MUTED'}</button>
        </div>
      </div>

      <div class="row mb-2">
        <button type="button" class="btn" id="saveProfBtn" style="flex:1">Save Changes</button>
      </div>

      <details class="stat-card">
        <summary class="small" style="cursor:pointer;font-weight:700">Backup, Feedback & Reset</summary>
        <div class="row mt-1" style="gap:7px">
          <button type="button" class="btn btn-secondary btn-sm" id="editExportBtn">Export JSON</button>
          <label class="btn btn-secondary btn-sm" style="cursor:pointer">Import JSON<input type="file" id="editImportIn" accept=".json" hidden /></label>
          <button type="button" class="btn btn-secondary btn-sm" id="openFeedbackBtn">Send Feedback</button>
        </div>
        <div id="feedbackBox" class="mt-2" hidden>
          <textarea id="fbMsgIn" rows="2" placeholder="Report a bug or suggest an improvement..."></textarea>
          <button type="button" class="btn btn-sm mt-1" id="sendFbBtn">Submit Feedback</button>
        </div>
      </details>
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
      renderEdit();
    };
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
    body.querySelector('#toggleSoundEditBtn').onclick = () => {
      state.settings.soundEnabled = state.settings.soundEnabled === false;
      syncAudioConfig();
      if (state.settings.soundEnabled) playSound('tick');
      renderEdit();
    };
    body.querySelector('#saveProfBtn').onclick = () => {
      const exObj = getExamById(tempExamId);
      state.profile.name = body.querySelector('#profName').value.trim() || 'Aspirant';
      state.profile.bio = body.querySelector('#profBio').value.trim();
      state.profile.avatarPhoto = tempPhoto;
      state.profile.examId = tempExamId;
      state.profile.examName = tempExamId === 'other'
        ? (body.querySelector('#profCustomExam').value.trim() || 'Custom Exam')
        : exObj.name;
      state.profile.attemptLabel = body.querySelector('#profAttempt').value.trim() || '2027';
      state.profile.targetDate = body.querySelector('#profDate').value || exObj.defaultEnd || '2027-01-22';
      state.profile.state = body.querySelector('#profState').value;
      state.profile.district = body.querySelector('#profDist').value.trim() || 'General';
      state.profile.subjects = tempSubjects.length ? tempSubjects : ['General'];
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
    body.querySelector('#editExportBtn').onclick = () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `sopan-backup-${todayKey()}.json`; a.click();
    };
    body.querySelector('#editImportIn').onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try { state = mergeWithDefaults(JSON.parse(await f.text())); await commitState(); renderAll(); modal.hidden = true; showToast('Backup restored.'); }
      catch { showToast('Invalid JSON file.'); }
    };
    body.querySelector('#openFeedbackBtn').onclick = () => {
      const fb = body.querySelector('#feedbackBox'); fb.hidden = !fb.hidden;
    };
    body.querySelector('#sendFbBtn').onclick = async () => {
      const msg = body.querySelector('#fbMsgIn').value.trim();
      if (!msg) return showToast('Write your message first.');
      try {
        await syncManager.submitFeedback({ senderName: state.profile.name, examName: state.profile.examName, category: 'Feedback', message: msg });
        body.querySelector('#fbMsgIn').value = '';
        body.querySelector('#feedbackBox').hidden = true;
        showToast('Feedback sent. Thank you!');
      } catch (err) { showToast(err.message); }
    };
  };
  renderEdit();
}

// ================= FIRST-TIME CLEAN ONBOARDING =================
function openOnboarding() {
  const ov = document.getElementById('onboardingOverlay');
  ov.hidden = false;
  let draftExamId = state.profile.examId || 'jee-main';
  let draftSubjects = [...(state.profile.subjects || ['Physics', 'Chemistry', 'Mathematics'])];

  const draw = () => {
    const exObj = getExamById(draftExamId);
    ov.innerHTML = `
      <div class="overlay-card">
        <span class="badge green">SOPAN SETUP</span>
        <h2 style="margin:10px 0 4px">Configure Your Exam Workspace</h2>
        <p class="small muted mb-2">Takes 20 seconds. Everything aligns automatically to your target date.</p>

        <label class="field mb-1">Your Name<input type="text" id="obName" value="${esc(state.profile.name)}" placeholder="e.g. Bichitra Das" /></label>
        <div class="grid-2 mb-1">
          <label class="field">Target Exam
            <select id="obExam">${EXAM_CATALOG.map((e) => `<option value="${e.id}" ${draftExamId === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select>
          </label>
          <label class="field">Attempt / Stage<input type="text" id="obAttempt" value="${esc(state.profile.attemptLabel)}" placeholder="e.g. Jan 2027 (Dropper)" /></label>
        </div>

        <div id="obCustomWrap" class="mb-1" ${draftExamId === 'other' ? '' : 'hidden'}>
          <label class="field">Custom Exam Name<input type="text" id="obCustomName" placeholder="Enter your exam..." /></label>
        </div>

        <div class="grid-3 mb-2">
          <label class="field">Target Date<input type="date" id="obDate" value="${esc(exObj.defaultEnd || '2027-01-22')}" /></label>
          <label class="field">State<select id="obState">${INDIAN_STATES.map((s) => `<option ${state.profile.state === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
          <label class="field">District<input type="text" id="obDist" value="${esc(state.profile.district)}" /></label>
        </div>

        <div class="small muted mb-1">Subjects: ${draftSubjects.map((s) => `<span class="badge green-soft" style="margin:2px">${esc(s)}</span>`).join('')}</div>

        <button type="button" class="btn btn-lg mt-2" id="obStartBtn" style="width:100%">Enter SOPAN →</button>
      </div>
    `;
    ov.querySelector('#obExam').onchange = (e) => {
      draftExamId = e.target.value;
      const ex = getExamById(draftExamId);
      draftSubjects = [...ex.subjects];
      draw();
    };
    ov.querySelector('#obStartBtn').onclick = () => {
      const ex = getExamById(draftExamId);
      state.profile.name = ov.querySelector('#obName').value.trim() || 'Aspirant';
      state.profile.examId = draftExamId;
      state.profile.examName = draftExamId === 'other'
        ? (ov.querySelector('#obCustomName')?.value.trim() || 'Custom Exam')
        : ex.name;
      state.profile.attemptLabel = ov.querySelector('#obAttempt').value.trim() || '2027';
      state.profile.targetDate = ov.querySelector('#obDate').value || ex.defaultEnd || '2027-01-22';
      state.profile.state = ov.querySelector('#obState').value;
      state.profile.district = ov.querySelector('#obDist').value.trim() || 'General';
      state.profile.subjects = draftSubjects.length ? draftSubjects : ['General'];
      state.profile.onboarded = true;
      const chapters = getChapters();
      if (chapters.length) state.activeChapterId = chapters[0].id;
      ov.hidden = true;
      playSound('triumph');
      commitState();
      setView('chapters');
    };
  };
  draw();
}

// ================= NOTIFICATIONS & CLOUD MODALS =================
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

function renderCloudModal() {
  const body = document.getElementById('cloudModalBody');
  const user = syncManager.user;
  body.innerHTML = `
    <div class="stat-card mb-2">
      <div class="label">Google Account</div>
      <div style="font-weight:750;margin:4px 0">${user ? esc(user.email) : 'Guest / Local Mode'}</div>
      <div class="small muted">Status: ${esc(syncManager.status)}${syncManager.lastError ? ` · ${esc(syncManager.lastError)}` : ''}</div>
    </div>
    ${user ? `
      <div class="row mb-2">
        <button type="button" class="btn" id="cloudSyncNowBtn" style="flex:1">Sync Now</button>
        <button type="button" class="btn btn-secondary" id="cloudSignOutBtn">Sign Out</button>
      </div>
      <button type="button" class="btn btn-bleed btn-sm" id="cloudDeleteAccBtn" style="width:100%">Delete Cloud & Local Account Data</button>
    ` : `
      <button type="button" class="btn btn-lg" id="cloudGoogleLoginBtn" style="width:100%">Continue with Google</button>
    `}
  `;
  const loginBtn = body.querySelector('#cloudGoogleLoginBtn');
  if (loginBtn) loginBtn.onclick = async () => { try { await syncManager.signInWithGoogle(); } catch (e) { showToast(e.message); } };
  const syncNowBtn = body.querySelector('#cloudSyncNowBtn');
  if (syncNowBtn) syncNowBtn.onclick = () => syncManager.pushState(state);
  const signOutBtn = body.querySelector('#cloudSignOutBtn');
  if (signOutBtn) signOutBtn.onclick = async () => { await syncManager.signOut(); renderCloudModal(); };
  const delBtn = body.querySelector('#cloudDeleteAccBtn');
  if (delBtn) delBtn.onclick = async () => {
    if (!confirm('Permanently delete your cloud profile and local progress?')) return;
    await syncManager.deleteAccountData();
    clearLocalState();
    location.reload();
  };
}

// ================= BOOTSTRAP =================
async function init() {
  window.__SOPAN_BOOTED = true;

  // Bind navigation immediately so shell is always responsive
  document.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => setView(b.dataset.view); });
  document.getElementById('mobileMoreBtn').onclick = () => {
    const s = document.getElementById('mobileMoreSheet'); s.hidden = !s.hidden;
  };
  document.getElementById('hudChapterBtn').onclick = () => setView('chapters');
  document.getElementById('hudCoinsBtn').onclick = () => setView('store');
  document.getElementById('hudXpBtn').onclick = () => setView('leagues');
  document.getElementById('hudStreakBtn').onclick = () => showToast(`${computeStreak()}d Streak · ${state.streakMeta.shields || 0} Shield(s)`);
  document.getElementById('notifBellBtn').onclick = () => { playSound('click'); openNotifModal(); };
  document.getElementById('closeNotifBtn').onclick = () => { document.getElementById('notifModal').hidden = true; };
  document.getElementById('clearNotifBtn').onclick = () => { state.notifications = []; commitState(); openNotifModal(); };

  document.getElementById('sidebarProfileBtn').onclick = () => { playSound('click'); openProfileShowcase({ isMe: true }); };
  document.getElementById('mobileProfileBtn').onclick = () => { document.getElementById('mobileMoreSheet').hidden = true; openProfileShowcase({ isMe: true }); };

  const openCloud = () => {
    document.getElementById('mobileMoreSheet').hidden = true;
    renderCloudModal();
    document.getElementById('cloudModal').hidden = false;
  };
  document.getElementById('sidebarSignInBtn').onclick = async () => {
    try { await syncManager.signInWithGoogle(); } catch (e) { openCloud(); showToast(e.message); }
  };
  document.getElementById('openCloudModalBtn').onclick = openCloud;
  document.getElementById('mobileCloudBtn').onclick = openCloud;
  document.getElementById('closeCloudModalBtn').onclick = () => { document.getElementById('cloudModal').hidden = true; };

  try {
    state = await loadLocalState();
    syncAudioConfig();
    checkComebackStatus();
    state.streakMeta.lastOpenDate = todayKey();
    await saveLocalState(state);

    const reqView = new URLSearchParams(window.location.search).get('view');
    const valid = ['dashboard', 'workspace', 'chapters', 'practice', 'revision', 'mocks', 'timer', 'leagues', 'store', 'stats'];
    if (valid.includes(reqView)) currentView = reqView;
    else currentView = state.profile.onboarded ? 'dashboard' : 'dashboard';

    renderAll();
    if (!state.profile.onboarded && !state.profile.name) openOnboarding();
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

  await syncManager.init(() => state, () => computeStreak());
}

init();
