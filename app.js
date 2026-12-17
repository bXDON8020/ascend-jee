import {
  CAMPAIGN_START, JEE_PACE_SEC_PER_Q, WEBSITE_THEMES, EXAM_CATEGORY_TABS, EXAM_CATALOG,
  INDIAN_STATES, getDistrictsForState, MASTER_SUBJECTS,
  STAGE_PRESETS, ATTEMPT_PRESETS, DAILY_LOGIN_REWARDS, STREAK_MILESTONES, DAILY_QUEST_TEMPLATES, WEEKLY_QUEST_TEMPLATES,
  PIPELINE_STEPS, SUBJECT_ORDERS, MISTAKE_REASONS,
  LEAGUES, STORE_CATEGORIES, STORE_ITEMS,
  getExamById, getLevelInfo, computeRetrievability, computeFsrsSchedule,
  buildDefaultExamPattern, getRotationQueueForChapters, generateAiPacers
} from './data.js?v=14';
import {
  createFreshState, mergeWithDefaults, loadLocalState, saveLocalState,
  saveLastView, loadLastView, generateReferralCode,
  saveLocalUndoSnapshot, loadLocalUndoSnapshot,
  saveFocusRuntime, loadFocusRuntime,
  clearLocalState, getChaptersForState
} from './storage.js?v=14';
import { CloudSyncManager, computePublicStatsSummary } from './sync.js?v=14';
import { configureAudio, playSound, celebrate } from './audio.js?v=14';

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
let watchPulseLastTickMs = 0;
let watchPulseAccumSec = 0;
let watchSessionSec = 0;

// Standalone Focus Timer state (Wall-clock Epoch persisted so Screen-Off never stops it!)
let focusInterval = null;
let focusRunning = false;
let focusBaseSec = 0;
let focusRunStartMs = 0;
let focusAwardedBlocks = 0;
let focusLabel = 'Deep Focus Session';
let wakeLockSentinel = null;

// Streak Popover Fade Timer
let streakFadeTimer = null;
let streakHideTimer = null;

// Leaderboard UI state
let lbMetric = 'elo';        // 'elo' | 'hours'
let lbScope = 'overall';     // 'overall' | 'my_exam' | 'state' | 'district'
let lbEntity = 'all';        // 'all' | 'real' | 'bots'
let lbBracketOnly = true;
let onlineLeaderboard = [];
let leaderboardFetchedAt = 0;
let leaderboardFetchPending = false;

// Store, Map & Stats filters
let activeStoreCat = 'Exam Themes';
let activeQuestTab = 'daily';
let errFilterChapter = 'All';
let errSearch = '';
let activeSocialTab = 'friends';
let socialSearchResults = [];
let socialFriendships = [];
let socialChallenges = [];
let socialFetchedAt = 0;
let pendingRefCodeFromUrl = '';
let mapFilter = { search: '', subject: 'All', priority: 'All' };
let statsSubjectFilter = 'All';

// Night Recall state
let nightDeck = [];
let nightIdx = 0;
let nightFlipped = false;

// Banners & Onboarding hook
let momentumBanner = null;
let onboardingAdvanceFn = null;

const SILHOUETTE_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.2" r="3.6"/><path d="M5 19.5c1.5-3.4 4.1-5 7-5s5.5 1.6 7 5"/></svg>`;

function extractGoogleIdentity(user) {
  if (!user) return { name: '', photo: '' };
  const meta = user.user_metadata || {};
  let name = meta.full_name || meta.name || '';
  if (!name && user.email) {
    name = user.email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }
  const photo = meta.avatar_url || meta.picture || '';
  return { name: String(name || '').trim(), photo: String(photo || '').trim() };
}

function applyGoogleIdentityIfMissing() {
  if (!syncManager.user) return false;
  const { name, photo } = extractGoogleIdentity(syncManager.user);
  let changed = false;
  if (!state.profile.name && name) { state.profile.name = name; changed = true; }
  if (!state.profile.avatarPhoto && photo) { state.profile.avatarPhoto = photo; changed = true; }
  if (!state.profile.referralCode) { state.profile.referralCode = generateReferralCode(state.profile.name); changed = true; }
  return changed;
}

function handlePostAuthOnboarding() {
  const changed = applyGoogleIdentityIfMissing();
  if (changed) saveLocalState(state);
  const ov = document.getElementById('onboardingOverlay');
  if (!ov || ov.hidden) return;
  if (state.profile?.onboarded) {
    ov.hidden = true;
    onboardingAdvanceFn = null;
    renderAll();
    return;
  }
  if (syncManager.user && typeof onboardingAdvanceFn === 'function') {
    onboardingAdvanceFn(1);
  }
}

// Silent real-time cloud sync — zero sync notification spam during study!
const syncManager = new CloudSyncManager({
  onStatusChange: (status, msg) => {
    updateAuthVisibility();
    if (status === 'failed' && msg && msg.startsWith('Google Sign-In failed')) showToast(msg);
    if (currentView === 'settings') renderSettings(document.getElementById('viewContainer'));
  },
  onAuthChange: () => {
    updateAuthVisibility();
    handlePostAuthOnboarding();
    renderGlobalHud();
    if (currentView === 'settings') renderSettings(document.getElementById('viewContainer'));
    if (currentView === 'social') refreshSocialData(true);
  },
  onRemoteState: async (remote, opts = {}) => {
    const keepView = currentView;
    state = mergeWithDefaults(remote);
    state.lastView = keepView;
    applyGoogleIdentityIfMissing();
    applyTheme();
    syncAudioConfig();
    await saveLocalState(state);
    if (opts?.isBrandNewSwitch && !state.profile.onboarded) {
      openOnboarding();
    } else {
      handlePostAuthOnboarding();
    }
    renderAll();
  },
  onSocialUpdate: () => {
    if (currentView === 'social') refreshSocialData(true);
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

// Human-friendly Hours & Minutes formatter (e.g. 45m instead of 0.75h, 1h 15m instead of 1.25h)
function fmtHrs(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  if (s === 0) return '0m';
  if (s < 60) return `${s}s`;
  const totalMin = Math.round(s / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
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

function applyTheme() {
  const validThemes = WEBSITE_THEMES.map((t) => t.id);
  const mode = validThemes.includes(state.settings?.theme) ? state.settings.theme : 'light';
  document.documentElement.setAttribute('data-theme', mode);
  document.body.setAttribute('data-exam-theme', state.store?.equippedExamTheme || 'et-none');
  const metaColors = {
    light: '#0284c7', dark: '#07111e', obsidian: '#000000',
    mint: '#059669', indigo: '#4f46e5', paper: '#faf6ee', graphite: '#0a0c0e'
  };
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', metaColors[mode] || '#0284c7');
}

function syncAudioConfig() {
  configureAudio({
    enabled: state.settings?.soundEnabled !== false,
    pack: state.store?.equippedSound || 'Crystal Glass'
  });
}

function renderAvatarInner(photo) {
  if (photo && typeof photo === 'string' && (photo.startsWith('data:image/') || photo.startsWith('https://'))) {
    return `<img src="${esc(photo)}" alt="Profile photo" referrerpolicy="no-referrer" onerror="this.remove()" />`;
  }
  return SILHOUETTE_SVG;
}

function getCrestItem(id) {
  return STORE_ITEMS.find((x) => x.cat === 'Crests' && x.id === id) || STORE_ITEMS[0];
}
function getChapters() { return getChaptersForState(state); }
function getActiveSyllabusChapters() { return getChapters().filter((c) => c.priority !== 'JEE Main Deleted'); }
function getChapter(id) { const list = getChapters(); return list.find((c) => c.id === id) || list[0]; }
function getChapterStepState(chId) {
  if (!state.chapterSteps[chId]) {
    state.chapterSteps[chId] = { steps: [false, false, false, false, false, false, false], completed: false, updatedAt: new Date().toISOString() };
  }
  return state.chapterSteps[chId];
}
function getExam() { return getExamById(state.profile?.examId || 'jee-main'); }
function getActivePattern() {
  const ex = getExam();
  const subjects = state.profile?.subjects?.length ? state.profile.subjects : ex.subjects;
  const def = buildDefaultExamPattern(ex.id, subjects);
  const saved = state.profile?.examPattern || {};
  return { ...def, ...saved, perSubjectQ: { ...def.perSubjectQ, ...(saved.perSubjectQ || {}) } };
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
  if (avgSec <= target * 0.85) return { label: `Fast (${fmtTime(avgSec)}/Q)`, cls: 'sky-soft' };
  if (avgSec <= target) return { label: `On Pace (${fmtTime(avgSec)}/Q)`, cls: 'sky-soft' };
  return { label: `Slow (${fmtTime(avgSec)}/Q vs ${fmtTime(target)})`, cls: 'bleed' };
}

function pushNotification(title, body) {
  state.notifications = state.notifications || [];
  state.notifications.unshift({ id: uid('ntf'), title, body, ts: new Date().toISOString(), read: false });
  if (state.notifications.length > 40) state.notifications = state.notifications.slice(0, 40);
}

function showCelebrationOverlay({ badge, title, sub, desc, svg }) {
  const ov = document.getElementById('promotionOverlay');
  if (!ov) return;
  playSound('levelup');
  ov.hidden = false;
  ov.innerHTML = `
    <div class="overlay-card" style="text-align:center;border-color:var(--sky)">
      <span class="badge sky">${esc(badge)}</span>
      ${svg ? `<div class="mt-2" style="display:flex;justify-content:center"><div class="league-crest-svg xl">${svg}</div></div>` : ''}
      <h2 style="font-size:26px;margin:14px 0 4px">${esc(title)}</h2>
      <div class="mono" style="color:var(--sky);font-size:17px;font-weight:800">${esc(sub)}</div>
      <p class="small muted mt-1">${esc(desc)}</p>
      <button type="button" class="btn btn-lg mt-2" id="closePromoBtn" style="width:100%">Continue</button>
    </div>
  `;
  ov.querySelector('#closePromoBtn').onclick = () => { playSound('click'); ov.hidden = true; };
}

function awardPerformance(eloDelta, coinAmt, reason = '', anchorEl = null, big = false, uniqueId = null, applyBoosters = false, levelXpOverride = null) {
  if (uniqueId && state.awardedXpIds[uniqueId]) return null;
  if (uniqueId) state.awardedXpIds[uniqueId] = new Date().toISOString();

  let finalElo = eloDelta;
  let finalCoins = coinAmt;
  let finalLvlXp = levelXpOverride !== null ? levelXpOverride : Math.max(0, Math.round(Math.max(0, eloDelta) * 2 + Math.max(0, coinAmt) * 0.8));
  const tags = [];

  if (applyBoosters && finalElo > 0 && state.activeBoosters?.elo15x) {
    finalElo = Math.round(finalElo * 1.5); state.activeBoosters.elo15x = false; tags.push('1.5x Elo');
  }
  if (applyBoosters && finalCoins > 0 && state.activeBoosters?.coin2x) {
    finalCoins *= 2; state.activeBoosters.coin2x = false; tags.push('2x Coins');
  }
  if (applyBoosters && finalLvlXp > 0 && state.activeBoosters?.lvlXp2x) {
    finalLvlXp *= 2; state.activeBoosters.lvlXp2x = false; tags.push('2x Lvl XP');
  }

  const prevLeague = getLeagueInfo(state.xp);
  const prevLvl = getLevelInfo(state.playerXp).level;

  state.xp = Math.max(100, state.xp + finalElo);
  state.coins = Math.max(0, state.coins + finalCoins);
  state.playerXp = Math.max(0, (state.playerXp || 0) + finalLvlXp);

  const newLeague = getLeagueInfo(state.xp);
  const newLvl = getLevelInfo(state.playerXp).level;

  if (newLeague.idx > prevLeague.idx && finalElo > 0) {
    pushNotification('League Promoted', `You climbed into ${newLeague.name} (${state.xp.toLocaleString()} Elo).`);
    showCelebrationOverlay({
      badge: 'LEAGUE PROMOTION', title: newLeague.name,
      sub: `${state.xp.toLocaleString()} Elo · ${newLeague.tier}`,
      desc: 'Promoted through consistent study performance.', svg: newLeague.svg
    });
  } else if (newLvl > prevLvl && finalLvlXp > 0) {
    pushNotification(`Level ${newLvl} Reached!`, `Your SOPAN player level increased to Lv. ${newLvl}.`);
    showCelebrationOverlay({
      badge: 'LEVEL UP', title: `Level ${newLvl}`,
      sub: `${state.playerXp.toLocaleString()} Total XP`,
      desc: 'Keep compounding daily lectures, questions, and revisions.', svg: newLeague.svg
    });
  }

  syncManager.reportRewardEvent(uniqueId || uid('ev'), reason || 'study', finalElo, finalCoins, finalLvlXp);

  const parts = [];
  if (finalElo !== 0) parts.push(`${finalElo > 0 ? '+' : ''}${finalElo} Elo`);
  if (finalCoins > 0) parts.push(`+${finalCoins} Coins`);
  if (finalLvlXp > 0) parts.push(`+${finalLvlXp} XP`);
  const suffix = tags.length ? ` [${tags.join(' + ')}]` : '';
  const label = parts.join(' · ') + suffix;

  celebrate(label, anchorEl, big, big ? 'triumph' : (finalCoins > 0 && finalElo === 0 ? 'coin' : 'tick'));
  if (reason && label) showToast(`${reason} (${label})`);
  return { elo: finalElo, coins: finalCoins, levelXp: finalLvlXp };
}

function logActivity(type, title, chapterId = '', durationSec = 0) {
  state.activityLog.push({ id: uid('act'), type, title, chapterId, durationSec: Math.max(0, Math.round(durationSec || 0)), ts: new Date().toISOString() });
  if (state.activityLog.length > 1500) state.activityLog = state.activityLog.slice(-1500);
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

// ===== DAILY, TODAY & WEEKLY STUDY HOURS ANALYTICS =====
function getStudySecForDateKey(dk) {
  const prac = state.exercises
    .filter((e) => todayKey(new Date(e.createdAt)) === dk)
    .reduce((s, e) => s + (e.questions || []).reduce((qs, q) => qs + Number(q.solveSec || 0), 0), 0);
  const mocks = state.mockTests
    .filter((m) => todayKey(new Date(m.dateIso || m.createdAt || 0)) === dk)
    .reduce((s, m) => s + Number(m.timeMin || 0) * 60, 0);
  const focus = (state.focusSessions || [])
    .filter((f) => todayKey(new Date(f.ts)) === dk)
    .reduce((s, f) => s + Number(f.sec || 0), 0);
  const lecFromLog = state.activityLog
    .filter((a) => a.type === 'lecture' && todayKey(new Date(a.ts)) === dk)
    .reduce((s, a) => s + Number(a.durationSec || 300), 0);
  const liveBonus = (dk === todayKey() && focusRunning) ? getFocusLiveSec() : 0;
  return Math.max(0, Math.round(prac + mocks + focus + lecFromLog + liveBonus));
}

function getTodayAndWeeklyStats() {
  const tk = todayKey();
  const days = [];
  let weekSec = 0, weekQs = 0, weekMocks = 0, activeDaysCount = 0;
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dk = todayKey(d);
    const sec = getStudySecForDateKey(dk);
    const qs = state.exercises
      .filter((e) => todayKey(new Date(e.createdAt)) === dk)
      .reduce((s, e) => s + (e.questions?.length || 0), 0);
    const mks = state.mockTests.filter((m) => todayKey(new Date(m.dateIso || 0)) === dk).length;
    if (sec > 0 || qs > 0 || mks > 0) activeDaysCount++;
    weekSec += sec; weekQs += qs; weekMocks += mks;
    days.push({
      dateKey: dk,
      label: d.toLocaleDateString(undefined, { weekday: 'short' }),
      sec, qs, isToday: dk === tk
    });
  }
  const todaySec = days[days.length - 1]?.sec || 0;
  const todayQs = days[days.length - 1]?.qs || 0;
  const dailyAvgSec = Math.round(weekSec / 7);
  const bestDay = days.reduce((best, cur) => (cur.sec > best.sec ? cur : best), days[0]);
  return { days, todaySec, todayQs, weekSec, weekQs, weekMocks, activeDaysCount, dailyAvgSec, bestDay };
}

// ===== INTERACTIVE WEEKLY STREAK POPOVER =====
function showWeeklyStreakPopover() {
  const pop = document.getElementById('streakWeekPopover');
  if (!pop) return;
  clearTimeout(streakFadeTimer);
  clearTimeout(streakHideTimer);

  const activeDays = new Set(state.activityLog.map((a) => todayKey(new Date(a.ts))));
  const now = new Date();
  const tk = todayKey(now);
  const startOfWeek = new Date(now);
  startOfWeek.setHours(0, 0, 0, 0);
  startOfWeek.setDate(now.getDate() - now.getDay());

  const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const streak = computeStreak();
  let weekDone = 0;
  const cells = dayLetters.map((ltr, i) => {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    const dk = todayKey(d);
    const studied = activeDays.has(dk);
    if (studied) weekDone++;
    const isToday = dk === tk;
    const isPastMissed = !studied && dk < tk;
    const cls = studied ? 'active' : isPastMissed ? 'missed' : '';
    return `<div class="week-circle" title="${dk}: ${studied ? 'Studied' : isPastMissed ? 'Missed' : 'Upcoming'}"><span class="week-dot ${cls} ${isToday ? 'today' : ''}">${ltr}</span></div>`;
  }).join('');

  pop.innerHTML = `
    <div class="row space-between">
      <strong class="small">${streak}d Current Streak</strong>
      <span class="small mono" style="color:var(--sky)">${weekDone}/7 this week</span>
    </div>
    <div class="week-circles-row">${cells}</div>
    <div class="small muted mt-1" style="font-size:11px">Blue = Studied · Red = Missed day</div>
  `;

  pop.classList.remove('fading');
  pop.classList.add('visible');
  pop.setAttribute('aria-hidden', 'false');

  streakFadeTimer = setTimeout(() => {
    pop.classList.remove('visible');
    pop.classList.add('fading');
    streakHideTimer = setTimeout(() => {
      pop.classList.remove('fading');
      pop.setAttribute('aria-hidden', 'true');
    }, 1850);
  }, 4000);
}

// ===== DAILY LOGIN REWARD =====
function getDailyLoginState() {
  const tk = todayKey();
  const dl = state.dailyLogin || { lastClaimDate: '', dayCount: 0 };
  const claimedToday = dl.lastClaimDate === tk;
  const yest = addDaysKey(-1);
  let nextDayIdx = 0;
  if (claimedToday) nextDayIdx = ((Math.max(1, dl.dayCount) - 1) % 7);
  else if (dl.lastClaimDate === yest) nextDayIdx = (dl.dayCount % 7);
  return { claimedToday, nextDayIdx, reward: DAILY_LOGIN_REWARDS[nextDayIdx] };
}

function claimDailyLoginReward(btnEl = null) {
  const tk = todayKey();
  const info = getDailyLoginState();
  if (info.claimedToday) return;
  const yest = addDaysKey(-1);
  const prevCount = state.dailyLogin?.lastClaimDate === yest ? (state.dailyLogin.dayCount || 0) : 0;
  state.dailyLogin = { lastClaimDate: tk, dayCount: prevCount + 1 };
  const r = info.reward;
  playSound('daily');
  awardPerformance(r.elo, r.coins, `Daily Login ${r.label}`, btnEl, true, `daily-login-${tk}`, false, r.levelXp);
  logActivity('daily', `Daily Login Reward — Day ${r.day}`);
  commitState();
}

// ===== FOCUS TIMER SCREEN-OFF RESILIENT ENGINE (Start / Pause / Resume / End -> Auto-Log) =====
function getFocusLiveSec() {
  if (!focusRunning || !focusRunStartMs) return focusBaseSec;
  return focusBaseSec + Math.max(0, Math.floor((Date.now() - focusRunStartMs) / 1000));
}

async function requestScreenWakeLock() {
  try {
    if ('wakeLock' in navigator && !wakeLockSentinel) {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
    }
  } catch {}
}
async function releaseScreenWakeLock() {
  try { if (wakeLockSentinel) { await wakeLockSentinel.release(); wakeLockSentinel = null; } } catch {}
}

function syncFocusElapsedTicks() {
  const liveSec = getFocusLiveSec();
  const totalBlocks = Math.floor(liveSec / 300);
  if (totalBlocks > focusAwardedBlocks) {
    const newlyEarned = totalBlocks - focusAwardedBlocks;
    focusAwardedBlocks = totalBlocks;
    saveFocusRuntime({ running: focusRunning, baseSec: focusBaseSec, startMs: focusRunStartMs, awardedBlocks: focusAwardedBlocks, label: focusLabel });
    awardPerformance(newlyEarned, newlyEarned * 2, `${newlyEarned * 5}m Deep Focus`, null, false, null, false, newlyEarned * 12);
    saveLocalState(state);
    renderGlobalHud();
  }
  const d = document.getElementById('focusTimerDisp');
  if (d) d.textContent = fmtTime(liveSec);
  const eb = document.getElementById('endFocusBtn');
  if (eb && liveSec >= 5) eb.disabled = false;
}

function restoreFocusTimerFromRuntime() {
  const rt = loadFocusRuntime();
  if (!rt) return;
  focusBaseSec = Number(rt.baseSec || 0);
  focusRunStartMs = Number(rt.startMs || 0);
  focusAwardedBlocks = Number(rt.awardedBlocks || 0);
  focusLabel = rt.label || 'Deep Focus Session';
  if (rt.running && focusRunStartMs > 0) {
    focusRunning = true;
    clearInterval(focusInterval);
    focusInterval = setInterval(syncFocusElapsedTicks, 1000);
    syncFocusElapsedTicks();
    requestScreenWakeLock();
  }
}

function getStudyTimeBreakdown() {
  const lecSec = Object.values(state.lectures).reduce((s, l) => s + (l.watchedSec || 0), 0);
  const pracSec = state.exercises.reduce((s, e) => s + e.questions.reduce((qs, q) => qs + (q.solveSec || 0), 0), 0);
  const mockSec = state.mockTests.reduce((s, m) => s + ((m.timeMin || 0) * 60), 0);
  const manualSec = (state.focusSessions || []).reduce((s, f) => s + (f.sec || 0), 0) + (focusRunning ? getFocusLiveSec() : 0);
  return { lecSec, pracSec, mockSec, manualSec, totalSec: lecSec + pracSec + mockSec + manualSec };
}

function getChapterAccuracyAndErrors(chId) {
  const qs = state.exercises.filter((e) => e.chapterId === chId).flatMap((e) => e.questions);
  const c = qs.filter((q) => q.result === 'correct').length;
  const inc = qs.filter((q) => q.result === 'incorrect').length;
  const accuracy = (c + inc) ? Math.round((c / (c + inc)) * 100) : 70;
  const openErrors = state.mistakes.filter((m) => m.chapterId === chId && m.status !== 'resolved').length;
  return { accuracy, openErrors };
}

function calculateFsrsRecommendation(chId, rating = 3) {
  const cd = getCountdownInfo();
  const { accuracy, openErrors } = getChapterAccuracyAndErrors(chId);
  const existing = state.revisions[chId] || {};
  const res = computeFsrsSchedule({ rev: existing, rating, accuracy, openErrors, prepDaysLeft: cd.prepDays });
  return { ...res, dateKey: addDaysKey(res.days), accuracy, openErrors };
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

const BOUNTY_POOL = DAILY_QUEST_TEMPLATES;

function currentWeekKey(d = new Date()) {
  const tmp = new Date(d);
  tmp.setHours(0, 0, 0, 0);
  const day = (tmp.getDay() + 6) % 7;
  tmp.setDate(tmp.getDate() - day);
  return `wk-${todayKey(tmp)}`;
}

function getTodayBounties() {
  const tk = todayKey();
  if (!state.bounties[tk]) {
    state.bounties[tk] = DAILY_QUEST_TEMPLATES.map((q) => ({ ...q, claimed: false }));
  }
  const todayPyqs = state.exercises.filter((e) => todayKey(new Date(e.createdAt)) === tk).reduce((s, e) => s + e.questions.length, 0);
  const todayMins = Math.round(getStudySecForDateKey(tk) / 60);
  const todayRevs = state.activityLog.filter((a) => a.type === 'revision' && todayKey(new Date(a.ts)) === tk).length;

  return state.bounties[tk].map((b) => {
    const progress = b.key === 'pyqs' ? todayPyqs : b.key === 'mins' ? todayMins : todayRevs;
    return { ...b, progress, ready: progress >= b.target };
  });
}

function getWeeklyQuests() {
  const wk = currentWeekKey();
  state.weeklyQuests = state.weeklyQuests || {};
  if (!state.weeklyQuests[wk]) {
    state.weeklyQuests[wk] = WEEKLY_QUEST_TEMPLATES.map((q) => ({ ...q, claimed: false }));
  }
  const st = getTodayAndWeeklyStats();
  const weekMins = Math.round(st.weekSec / 60);
  return state.weeklyQuests[wk].map((q) => {
    const progress = q.key === 'week_mins' ? weekMins
      : q.key === 'week_pyqs' ? st.weekQs
      : q.key === 'week_mocks' ? st.weekMocks
      : st.activeDaysCount;
    return { ...q, progress, ready: progress >= q.target };
  });
}

async function refreshSocialData(force = false) {
  if (!syncManager.user || !navigator.onLine) return;
  if (!force && Date.now() - socialFetchedAt < 20000) return;
  socialFetchedAt = Date.now();
  try {
    const [fs, chs, refCnt] = await Promise.all([
      syncManager.fetchFriendships(),
      syncManager.fetchChallenges(),
      syncManager.fetchMyReferralCount(state.profile.referralCode)
    ]);
    socialFriendships = fs;
    socialChallenges = chs;
    if (refCnt > (state.social?.referralsCount || 0)) {
      const newlyReferred = refCnt - (state.social?.claimedReferralBonuses || 0);
      state.social.referralsCount = refCnt;
      if (newlyReferred > 0) {
        state.social.claimedReferralBonuses = refCnt;
        awardPerformance(15 * newlyReferred, 150 * newlyReferred, `${newlyReferred} Friend Referral Reward!`, null, true, null, false, 100 * newlyReferred);
        commitState({ immediatePush: true });
      }
    }
    if (currentView === 'social') renderSocialTab(document.getElementById('viewContainer'));
  } catch {}
}

function getShareInviteUrl() {
  const code = state.profile.referralCode || generateReferralCode(state.profile.name);
  const base = window.location.origin + window.location.pathname.replace(/\/index\.html$/i, '/');
  return `${base}?ref=${encodeURIComponent(code)}`;
}

async function shareSopanWithFriends() {
  const url = getShareInviteUrl();
  const code = state.profile.referralCode || '';
  const text = `Join me on SOPAN — a clean, offline-first study tracker with Focus Timer, FSRS Revision, Mock Arena, and Friends Co-op! Use my referral code ${code} to get +100 Bonus Coins:`;
  if (navigator.share) {
    try {
      await navigator.share({ title: 'SOPAN — Study Performance Engine', text, url });
      return;
    } catch {}
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    showToast('Invite link & referral code copied to clipboard!');
  } catch {
    prompt('Copy & share this invite link:', `${text} ${url}`);
  }
}

function openErrorEditorModal(mistakeId = null, defaultChapterId = null, onSaved = null) {
  const modal = document.getElementById('errorModal');
  const body = document.getElementById('errorModalBody');
  const existing = mistakeId ? state.mistakes.find((m) => m.id === mistakeId) : null;
  let draftChId = existing?.chapterId || defaultChapterId || state.activeChapterId;
  let draftSource = existing?.source || (existing?.qNum ? `Q${existing.qNum}` : '');
  let draftConcept = existing?.concept || '';
  let draftNotes = existing?.notes || '';
  const selectedReasons = new Set(existing?.reasons || []);
  let sev = existing?.severity || 'Medium';

  modal.hidden = false;
  const draw = () => {
    body.innerHTML = `
      <div class="panel-header">
        <h3>${existing ? 'Edit Error Log Entry' : 'Log Detailed Error'}</h3>
        <button type="button" class="btn btn-secondary btn-sm" id="closeErrModBtn">✕</button>
      </div>

      <div class="grid-2 mb-1">
        <label class="field">Chapter
          <select id="errChSel">${getChapters().map((c) => `<option value="${c.id}" ${c.id === draftChId ? 'selected' : ''}>${esc(c.name)} (${esc(c.subject)})</option>`).join('')}</select>
        </label>
        <label class="field">Question Source / Ref
          <input type="text" id="errSourceIn" value="${esc(draftSource)}" placeholder="e.g. JEE 2024 Shift 1 · Q14" />
        </label>
      </div>

      <div class="grid-2 mb-1">
        <label class="field">Concept / Subtopic
          <input type="text" id="errConceptIn" value="${esc(draftConcept)}" placeholder="e.g. Kirchhoff Loop Sign / SN1 vs SN2" />
        </label>
        <div class="field">Severity
          <div class="preset-grid" style="margin-top:2px">
            ${['Low', 'Medium', 'High'].map((lv) => `<button type="button" class="preset-chip ${sev === lv ? 'active' : ''}" data-err-sev="${lv}">${lv}</button>`).join('')}
          </div>
        </div>
      </div>

      <div class="mb-1">
        <span class="small muted">Why did this mistake happen?</span>
        <div class="preset-grid">
          ${MISTAKE_REASONS.map((r) => `<button type="button" class="preset-chip ${selectedReasons.has(r) ? 'active' : ''}" data-err-rsn="${esc(r)}">${esc(r)}</button>`).join('')}
        </div>
      </div>

      <label class="field mb-2">Custom Notes / Exact Fix / Key Takeaway
        <textarea id="errNotesIn" rows="4" placeholder="Write the exact trap, formula missed, or step to remember next time...">${esc(draftNotes)}</textarea>
      </label>

      <div class="row">
        <button type="button" class="btn" id="saveErrModBtn" style="flex:1">${existing ? 'Save Changes' : 'Save to Error Log Book'}</button>
        ${existing ? `<button type="button" class="btn btn-bleed btn-sm" id="delErrModBtn">Delete</button>` : ''}
      </div>
    `;

    body.querySelector('#errChSel').onchange = (e) => { draftChId = e.target.value; };
    body.querySelector('#errSourceIn').oninput = (e) => { draftSource = e.target.value; };
    body.querySelector('#errConceptIn').oninput = (e) => { draftConcept = e.target.value; };
    body.querySelector('#errNotesIn').oninput = (e) => { draftNotes = e.target.value; };

    body.querySelector('#closeErrModBtn').onclick = () => { modal.hidden = true; };
    body.querySelectorAll('[data-err-sev]').forEach((b) => { b.onclick = () => { playSound('click'); sev = b.dataset.errSev; draw(); }; });
    body.querySelectorAll('[data-err-rsn]').forEach((b) => {
      b.onclick = () => {
        playSound('click');
        if (selectedReasons.has(b.dataset.errRsn)) selectedReasons.delete(b.dataset.errRsn);
        else selectedReasons.add(b.dataset.errRsn);
        draw();
      };
    });
    const delB = body.querySelector('#delErrModBtn');
    if (delB) delB.onclick = () => {
      state.mistakes = state.mistakes.filter((x) => x.id !== existing.id);
      modal.hidden = true; commitState(); onSaved?.(); showToast('Error entry deleted.');
    };
    body.querySelector('#saveErrModBtn').onclick = () => {
      if (existing) {
        existing.chapterId = draftChId;
        existing.source = draftSource.trim() || `Q${existing.qNum || 1}`;
        existing.concept = draftConcept.trim();
        existing.severity = sev;
        existing.reasons = [...selectedReasons];
        existing.notes = draftNotes.trim();
        existing.updatedAt = new Date().toISOString();
      } else {
        state.mistakes.push({
          id: uid('ms'),
          chapterId: draftChId,
          qNum: state.mistakes.filter((m) => m.chapterId === draftChId).length + 1,
          source: draftSource.trim() || 'Practice Q',
          concept: draftConcept.trim(),
          severity: sev,
          solveSec: 0,
          reasons: [...selectedReasons],
          notes: draftNotes.trim(),
          status: 'open',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
      }
      playSound('tick'); modal.hidden = true; commitState(); onSaved?.(); showToast('Error log saved.');
    };
  };
  draw();
}

function getCombinedLeaderboard() {
  const userExam = state.profile.examName || 'JEE Main';
  const bots = generateAiPacers(userExam);
  const myUserId = syncManager.user?.id;
  const realUsers = (onlineLeaderboard || [])
    .filter((p) => p.user_id && p.user_id !== myUserId)
    .map((p) => {
      const pxp = Number(p.player_xp || 0);
      const lvl = Number(p.level || getLevelInfo(pxp).level || 1);
      const stats = p.stats_summary && typeof p.stats_summary === 'object' ? p.stats_summary : {};
      return {
        id: p.user_id,
        name: p.nickname || 'Aspirant',
        collegeName: p.college_name || '',
        exam: p.exam_name || 'Other',
        attemptLabel: '',
        state: p.state || 'Tripura',
        district: p.district || 'North Tripura',
        elo: Number(p.xp || 500),
        level: lvl,
        playerXp: pxp,
        studySec: Number(p.study_seconds || stats.totalSec || 0),
        streak: Number(p.streak || 0),
        chaptersDone: stats.chaptersDone ?? null,
        banner: /^bn-(1[0-6]|[1-9])$/.test(p.active_banner || '') ? p.active_banner : 'bn-1',
        frame: 'fr-1',
        crest: 'cr-1',
        cardStyle: 'cs-1',
        title: p.rank_name || 'Initiate',
        bio: '',
        avatarPhoto: p.avatar_photo || '',
        statsSummary: {
          lecSec: stats.lecSec || 0, pracSec: stats.pracSec || 0, mockSec: stats.mockSec || 0,
          focusSec: stats.focusSec || 0, totalQ: stats.totalQ || 0, accuracy: stats.accuracy || 0,
          mocksCount: stats.mocksCount || 0, bestMock: stats.bestMock ?? null, revisionsDone: stats.revisionsDone || 0
        },
        isMe: false, isBot: false
      };
    });

  const myLvl = getLevelInfo(state.playerXp || 0);
  const myStats = computePublicStatsSummary(state);
  const me = {
    id: 'me',
    name: state.profile.name || 'You',
    collegeName: state.profile.collegeName || '',
    exam: userExam,
    attemptLabel: [state.profile.stageLabel, state.profile.attemptLabel].filter(Boolean).join(' · '),
    state: state.profile.state || 'Tripura',
    district: state.profile.district || 'North Tripura',
    elo: state.xp,
    level: myLvl.level,
    playerXp: myLvl.playerXp,
    studySec: getStudyTimeBreakdown().totalSec,
    streak: computeStreak(),
    chaptersDone: getActiveSyllabusChapters().filter((c) => getChapterStepState(c.id).completed).length,
    banner: state.store?.equippedBanner || 'bn-1',
    frame: state.store?.equippedFrame || 'fr-1',
    crest: state.store?.equippedCrest || 'cr-1',
    cardStyle: state.store?.equippedCardStyle || 'cs-1',
    title: state.store?.equippedTitle || 'Initiate',
    bio: state.profile.bio || '',
    avatarPhoto: state.profile.avatarPhoto || '',
    statsSummary: myStats,
    isMe: true, isBot: false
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
  if (Date.now() - leaderboardFetchedAt < 40000) return;
  leaderboardFetchPending = true;
  syncManager.fetchLeaderboard().then((rows) => {
    onlineLeaderboard = Array.isArray(rows) ? rows : [];
    leaderboardFetchedAt = Date.now();
    if (currentView === 'leagues') renderLeagues(document.getElementById('viewContainer'));
  }).catch(() => { leaderboardFetchedAt = Date.now(); }).finally(() => { leaderboardFetchPending = false; });
}

async function commitState({ immediatePush = false } = {}) {
  applyTheme();
  syncAudioConfig();
  await saveLocalState(state);
  syncManager.schedulePush(state, immediatePush);
  renderGlobalHud();
}

// ================= GLOBAL HUD & SIDEBAR =================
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
  const lvl = getLevelInfo(state.playerXp || 0);

  const avWrap = document.getElementById('hudAvatarWrap');
  avWrap.className = `avatar-ring frame-${state.store?.equippedFrame || 'fr-1'}`;
  avWrap.innerHTML = renderAvatarInner(state.profile.avatarPhoto);

  document.getElementById('hudName').textContent = state.profile.name || 'Aspirant';
  document.getElementById('hudExam').textContent = `Lv. ${lvl.level} · ${state.profile.examName}`;

  document.getElementById('hudActiveChapter').textContent = ch?.name || 'Select Chapter';
  document.getElementById('hudActiveSubject').textContent = subjShort;
  document.getElementById('hudStreakVal').textContent = `${computeStreak()}d`;
  document.getElementById('hudLevelVal').textContent = `${lvl.level}`;
  document.getElementById('hudCoinsVal').textContent = state.coins.toLocaleString();
  document.getElementById('hudXpVal').textContent = `${state.xp.toLocaleString()} Elo`;

  const unread = (state.notifications || []).filter((n) => !n.read).length;
  const badge = document.getElementById('notifBadge');
  if (unread > 0) { badge.textContent = String(unread); badge.hidden = false; }
  else { badge.textContent = ''; badge.hidden = true; }
}

function setView(view, persist = true) {
  if (currentView === 'workspace' && view !== 'workspace') stopWatchPulse();
  if (persist) playSound('tab');
  currentView = view;
  if (persist) {
    state.lastView = view;
    saveLastView(view);
    saveLocalState(state);
  }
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
  else if (currentView === 'social') renderSocialTab(el);
  else if (currentView === 'store') renderStore(el);
  else if (currentView === 'stats') renderOverallStats(el);
  else if (currentView === 'settings') renderSettings(el);
}

function renderAll() {
  applyTheme();
  updateAuthVisibility();
  renderGlobalHud();
  renderView();
}

// ================= SHAREABLE MODERN EXAM PICKER COMPONENT =================
function renderExamPickerBlock({ selectedExamId, activeCatTab, searchText }) {
  const q = (searchText || '').trim().toLowerCase();
  const list = EXAM_CATALOG.filter((ex) => {
    if (activeCatTab && activeCatTab !== 'All' && ex.category !== activeCatTab) return false;
    if (q && !ex.name.toLowerCase().includes(q) && !ex.tag.toLowerCase().includes(q) && !ex.category.toLowerCase().includes(q)) return false;
    return true;
  });

  return `
    <div class="mb-2">
      <div class="row space-between mb-1">
        <span class="small muted"><strong>Select Target Exam</strong></span>
        <input type="text" id="examPickerSearch" placeholder="Search JEE, NEET, CA, SSC, Board..." value="${esc(searchText || '')}" style="max-width:230px;padding:6px 10px;font-size:12.5px" />
      </div>
      <div class="exam-cat-tabs">
        ${EXAM_CATEGORY_TABS.map((cat) => `<button type="button" class="preset-chip ${activeCatTab === cat ? 'active' : ''}" data-exam-cat="${esc(cat)}">${esc(cat)}</button>`).join('')}
      </div>
      <div class="exam-cards-grid">
        ${list.map((ex) => `
          <button type="button" class="exam-card-btn ${selectedExamId === ex.id ? 'active' : ''}" data-exam-card="${ex.id}">
            <div class="row space-between" style="width:100%">
              <span class="exam-card-title">${esc(ex.name)}</span>
              ${selectedExamId === ex.id ? '<span class="badge sky" style="padding:1px 6px;font-size:10px">✓</span>' : ''}
            </div>
            <span class="exam-card-tag">${esc(ex.tag)}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

// ================= 1. ACTIVE CHAPTER WORKSPACE =================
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
  const chUndoStack = (state.lectureUndoLog || []).filter((u) => u.chapterId === ch.id);

  let mainHtml = '', rightStatsHtml = '';

  if (stepIdx === 0 || stepIdx === 1) {
    mainHtml = `
      <div class="panel">
        <div class="panel-header">
          <div><span class="badge sky-soft">Step ${stepIdx + 1} of 7</span><h2 class="mt-1">${esc(stepDef.title)} — ${esc(ch.name)}</h2></div>
          ${st.steps[stepIdx] ? '<span class="badge sky">Done</span>' : ''}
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
      <div class="stat-card"><div class="label">Prep End Left</div><div class="val" style="color:var(--sky)">${getCountdownInfo().prepDays}d</div></div>
    `;
  } else if (stepIdx === 2) {
    const lecPct = lec.totalSec > 0 ? Math.min(100, Math.round((lec.watchedSec / lec.totalSec) * 100)) : 0;
    const totalBlocks5m = Math.max(1, Math.round((lec.totalSec || 3600) / 300));
    const doneBlocks5m = Math.floor((lec.watchedSec || 0) / 300);
    mainHtml = `
      <div class="panel">
        <div class="panel-header">
          <div><span class="badge sky-soft">Step 3 of 7 · Lecture Tracker</span><h2 class="mt-1">Watch Lecture — ${esc(ch.name)}</h2></div>
          <div class="row" style="gap:6px">
            <button type="button" class="btn btn-sm ${lec.mode === 'auto' ? '' : 'btn-secondary'}" id="modeAutoBtn">YouTube Auto</button>
            <button type="button" class="btn btn-sm ${lec.mode === 'mirror' ? '' : 'btn-secondary'}" id="modeMirrorBtn">Study Mirror</button>
            <button type="button" class="btn btn-sm ${lec.mode === 'manual' ? '' : 'btn-secondary'}" id="modeManualBtn">Manual</button>
          </div>
        </div>

        ${lec.mode === 'auto' ? `
          <div class="row mb-2">
            <input type="text" id="lecYtUrl" placeholder="Paste YouTube lecture link (duration loads automatically)..." value="${esc(lec.ytUrl || '')}" style="flex:1" />
            <button type="button" class="btn btn-secondary" id="loadYtBtn">Load Video</button>
          </div>
          ${lec.ytId ? `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:10px;margin-bottom:14px;border:1px solid var(--border);background:#000"><div id="ytPlayerMount" style="position:absolute;top:0;left:0;width:100%;height:100%"></div></div>` : ''}
        ` : lec.mode === 'mirror' ? `
          <div class="stat-card mb-2">
            <div class="small"><strong>Study Mirror Mode:</strong> Watching on PW, Unacademy, or offline? Set your speed and start the pulse — tracks live watched time (+1 Elo · +2 Coins per 5 min).</div>
          </div>
        ` : ''}

        <div class="grid-3 mb-2">
          <label class="field">Total Length (min — Auto on YT)<input type="number" id="lecDurMin" min="1" max="1200" value="${Math.max(1, Math.round((lec.totalSec || 3600) / 60))}" /></label>
          <label class="field">Playback Speed
            <select id="lecSpeed">${[1, 1.25, 1.5, 1.75, 2].map((sp) => `<option value="${sp}" ${(lec.speed || 1.5) === sp ? 'selected' : ''}>${sp}x</option>`).join('')}</select>
          </label>
          ${lec.mode !== 'manual' ? `
            <div class="field">Live Watch Pulse<button type="button" class="btn ${watchPulseRunning ? 'btn-bleed' : ''}" id="togglePulseBtn">${watchPulseRunning ? 'Pause Pulse' : 'Start Pulse'}</button></div>
          ` : `<div class="field">5m Segments<span class="badge sky-soft mono" style="padding:9px 12px">${doneBlocks5m} / ${totalBlocks5m}</span></div>`}
        </div>

        <div class="progress-bar mb-1"><span id="lecProgFill" style="width:${lecPct}%"></span></div>
        <div class="row space-between small muted mb-2">
          <span id="lecWatchLabel" class="mono">Total Watched: ${fmtTime(lec.watchedSec)} / ${fmtTime(lec.totalSec)} (${lecPct}%)</span>
          <span id="lecSessionLabel" class="mono">Live Session: ${fmtTime(watchSessionSec)}</span>
        </div>

        <div class="row mb-2" style="gap:7px">
          <button type="button" class="btn btn-secondary btn-sm" id="add5mBtn">+5m (+1 Elo)</button>
          <button type="button" class="btn btn-secondary btn-sm" id="add10mBtn">+10m (+2 Elo)</button>
          <button type="button" class="btn btn-secondary btn-sm" id="add30mBtn">+30m (+6 Elo)</button>
          <input type="number" id="customMinIn" min="1" max="600" placeholder="Custom min" style="width:110px;padding:6px 8px;font-size:12px" />
          <button type="button" class="btn btn-secondary btn-sm" id="addCustomMinBtn">Log Min</button>
          <button type="button" class="btn btn-sm" id="markFullLecBtn">Complete Full</button>
        </div>

        <div class="row space-between">
          <button type="button" class="btn" id="nextFromLecBtn" ${st.steps[2] ? '' : 'disabled'}>Proceed to Question Practice →</button>
          <div class="row" style="gap:6px">
            <button type="button" class="btn btn-secondary btn-sm" id="undoLecBtn" ${chUndoStack.length ? '' : 'disabled'}>↺ Undo Last Watch</button>
            <button type="button" class="btn btn-bleed btn-sm" id="resetLecWatchBtn" ${lec.watchedSec > 0 ? '' : 'disabled'}>Reset Watched</button>
          </div>
        </div>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Lecture Progress</div><div class="val" style="color:var(--sky)">${lecPct}%</div><div class="sub">${fmtTime(lec.watchedSec)} / ${fmtTime(lec.totalSec)}</div></div>
      <div class="stat-card mb-1"><div class="label">Live Session Watched</div><div class="val" id="rightSessionVal" style="font-size:18px">${fmtTime(watchSessionSec)}</div><div class="sub">+1 Elo · +2 Coins per 5m</div></div>
      <div class="stat-card"><div class="label">Milestones</div><div class="small muted mt-1">50%: ${lec.halfClaimed ? 'Done' : '+10 Elo · +15 Coins'}<br>100%: ${lec.fullClaimed ? 'Done' : '+20 Elo · +30 Coins'}</div></div>
    `;
  } else if (stepIdx === 3) {
    mainHtml = `
      <div class="panel">
        <div class="panel-header"><div><span class="badge sky-soft">Step 4 of 7</span><h2 class="mt-1">Question Practice — ${esc(ch.name)}</h2></div></div>
        <p class="muted small">Open Question Practice for <strong>${esc(ch.name)}</strong>. Your score determines Elo, Level XP, and Coins.</p>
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
        <div class="panel-header"><div><span class="badge sky-soft">Step 5 of 7</span><h2 class="mt-1">Analyse Questions & Answers</h2></div><span class="badge ${pace.cls}">${pace.label}</span></div>
        <div class="grid-3 mb-2">
          <div class="stat-card"><div class="label">Accuracy</div><div class="val" style="color:var(--sky)">${acc === null ? '—' : acc + '%'}</div></div>
          <div class="stat-card"><div class="label">Negative Bleed</div><div class="val" style="color:var(--bleed-text)">-${iCount}</div></div>
          <div class="stat-card"><div class="label">Avg Speed</div><div class="val">${fmtTime(avgSec)}</div></div>
        </div>
        <button type="button" class="btn btn-lg" id="completeAnalyseBtn">Analysis Complete → Error Notebook</button>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Practice Sessions</div><div class="val">${exs.length}</div></div>
      <div class="stat-card"><div class="label">Open Errors</div><div class="val" style="color:${openMistakes.length ? 'var(--bleed-text)' : 'var(--sky)'}">${openMistakes.length}</div></div>
    `;
  } else if (stepIdx === 5) {
    mainHtml = `
      <div class="panel">
        <div class="panel-header">
          <div><span class="badge sky-soft">Step 6 of 7</span><h2 class="mt-1">Detailed Error Log Book — ${esc(ch.name)}</h2></div>
          <div class="row" style="gap:6px">
            <span class="badge ${openMistakes.length ? 'bleed' : 'sky-soft'}">${openMistakes.length} open</span>
            <button type="button" class="btn btn-sm" id="openDetailErrBtn">+ Log Detailed Error</button>
          </div>
        </div>
        ${openMistakes.length ? openMistakes.map((m) => `
          <div class="stat-card mb-1">
            <div class="row space-between">
              <div class="small">
                <strong>${esc(m.source || `Q${m.qNum}`)}</strong>
                ${m.concept ? `· <span>${esc(m.concept)}</span>` : ''}
                ${m.severity ? `<span class="badge ${m.severity === 'High' ? 'bleed' : 'sky-soft'}">${esc(m.severity)}</span>` : ''}
                ${m.reasons?.length ? `<div class="muted mt-1">${esc(m.reasons.join(' · '))}</div>` : ''}
              </div>
              <div class="row" style="gap:5px">
                <button type="button" class="btn btn-secondary btn-sm" data-edit-m="${m.id}">✎ Notes</button>
                <button type="button" class="btn btn-sm" data-resolve-m="${m.id}">Resolved (+5 Elo)</button>
              </div>
            </div>
            ${m.notes ? `<div class="error-note-box">${esc(m.notes)}</div>` : ''}
          </div>
        `).join('') : '<p class="muted small">No open errors logged for this chapter. Tap "+ Log Detailed Error" to save custom notes & traps.</p>'}
        <div class="row mt-2">
          <button type="button" class="btn btn-lg" id="goStep7Btn">Continue to Revision (FSRS) →</button>
          <button type="button" class="btn btn-secondary" id="finishViaErrorBtn">Finish Chapter & Rotate →</button>
        </div>
      </div>
    `;
    rightStatsHtml = `<div class="stat-card"><div class="label">Next in Rotation</div><div class="val" style="font-size:15px">${esc(nextRot.name)}</div><div class="sub">${esc(nextRot.subject)} · ${esc(nextRot.priority)}</div></div>`;
  } else {
    const fsrs = calculateFsrsRecommendation(ch.id, 3);
    const curRev = state.revisions[ch.id]?.nextDate || fsrs.dateKey;
    mainHtml = `
      <div class="panel">
        <div class="panel-header"><div><span class="badge sky-soft">Step 7 of 7 · FSRS Adaptive</span><h2 class="mt-1">Schedule Spaced Revision</h2></div><span class="badge ${fsrs.risk === 'High Risk' ? 'bleed' : 'sky-soft'}">${esc(fsrs.risk)}</span></div>
        <div class="stat-card mb-2">
          <div class="label">FSRS Optimal Review Date</div>
          <div class="val" style="color:var(--sky)">${fsrs.dateKey} (in ${fsrs.days}d)</div>
          <div class="sub">Stability: ${fsrs.stability}d · Difficulty: ${fsrs.difficulty}/10 · Accuracy: ${fsrs.accuracy}% · Open Errors: ${fsrs.openErrors} · Prep End: ${getCountdownInfo().prepDays}d left</div>
        </div>
        <label class="field mb-2">Revision Date (override if needed)<input type="date" id="revDateInput" value="${curRev}" /></label>
        <button type="button" class="btn btn-lg" id="confirmRevFinishBtn">Lock FSRS Revision & Load ${esc(nextRot.name)} →</button>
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
        <div class="panel-header"><h3>Step Stats</h3><span class="badge sky-soft">${esc(ch.priority)}</span></div>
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
        st.steps[stepIdx] = true; st.updatedAt = new Date().toISOString();
        awardPerformance(0, 5, `${stepDef.short} complete`, e.currentTarget, false, `step-${ch.id}-${stepIdx}`);
        logActivity('step', `${stepDef.short} — ${ch.name}`, ch.id);
      }
      state.activeStep = stepIdx + 1;
      commitState(); renderWorkspace(el);
    };
    const swBtn = el.querySelector('#switchChFromWorkBtn');
    if (swBtn) swBtn.onclick = () => setView('chapters');
  } else if (stepIdx === 2) {
    const saveLec = () => { lec.updatedAt = new Date().toISOString(); state.lectures[ch.id] = lec; commitState(); };
    el.querySelector('#modeAutoBtn').onclick = () => { lec.mode = 'auto'; saveLec(); renderWorkspace(el); };
    el.querySelector('#modeMirrorBtn').onclick = () => { lec.mode = 'mirror'; saveLec(); renderWorkspace(el); };
    el.querySelector('#modeManualBtn').onclick = () => { lec.mode = 'manual'; saveLec(); renderWorkspace(el); };
    el.querySelector('#lecDurMin').onchange = (e) => { lec.totalSec = Math.max(60, (+e.target.value || 60) * 60); saveLec(); renderWorkspace(el); };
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
      let bonusElo = 0, bonusCoins = 0, bonusLvlXp = 0;
      const pct = lec.totalSec > 0 ? (lec.watchedSec / lec.totalSec) * 100 : 0;
      if (pct >= 50 && !lec.halfClaimed) {
        lec.halfClaimed = true;
        const r = awardPerformance(10, 15, '50% Lecture Milestone', anchor, true);
        if (r) { bonusElo += r.elo; bonusCoins += r.coins; bonusLvlXp += r.levelXp; }
        logActivity('lecture', `50% Lecture — ${ch.name}`, ch.id, 0);
      }
      if (pct >= 98 && !lec.fullClaimed) {
        lec.fullClaimed = true; st.steps[2] = true; st.updatedAt = new Date().toISOString();
        const r = awardPerformance(20, 30, '100% Lecture Complete', anchor, true);
        if (r) { bonusElo += r.elo; bonusCoins += r.coins; bonusLvlXp += r.levelXp; }
        logActivity('lecture', `Completed Lecture — ${ch.name}`, ch.id, 0);
        const nxt = document.getElementById('nextFromLecBtn');
        if (nxt) nxt.disabled = false;
      }
      return { bonusElo, bonusCoins, bonusLvlXp };
    };

    const pushWatchUndo = (entry) => {
      state.lectureUndoLog = state.lectureUndoLog || [];
      state.lectureUndoLog.push({ id: uid('lundo'), chapterId: ch.id, ts: new Date().toISOString(), ...entry });
      if (state.lectureUndoLog.length > 25) state.lectureUndoLog = state.lectureUndoLog.slice(-25);
    };

    const pulseBtn = el.querySelector('#togglePulseBtn');
    if (pulseBtn) pulseBtn.onclick = (e) => {
      if (watchPulseRunning) {
        clearInterval(watchPulseInterval); watchPulseInterval = null; watchPulseRunning = false;
        saveLec(); renderWorkspace(el);
        return;
      }
      if (lec.mode === 'auto' && (!ytPlayer?.getPlayerState || !window.YT?.PlayerState)) {
        return showToast('Load a YouTube video first, or switch to Study Mirror mode.');
      }
      watchPulseRunning = true;
      watchPulseLastTickMs = Date.now();
      let lastMediaTime = null;
      e.currentTarget.textContent = 'Pause Pulse';
      e.currentTarget.className = 'btn btn-bleed';

      watchPulseInterval = setInterval(() => {
        const nowMs = Date.now();
        const wallDelta = Math.max(0.5, Math.min(30, (nowMs - watchPulseLastTickMs) / 1000));
        watchPulseLastTickMs = nowMs;

        let progressedSec = 0;
        if (lec.mode === 'mirror') {
          progressedSec = wallDelta * (lec.speed || 1);
        } else if (ytPlayer && ytPlayer.getPlayerState() === window.YT.PlayerState.PLAYING) {
          const mediaTime = Number(ytPlayer.getCurrentTime?.() || 0);
          if (lastMediaTime !== null) {
            const delta = mediaTime - lastMediaTime;
            if (delta > 0 && delta <= Math.max(4, wallDelta * (lec.speed || 1) * 1.45)) progressedSec = delta;
          }
          lastMediaTime = mediaTime;
        } else { lastMediaTime = null; }
        if (progressedSec <= 0) return;

        const prevHalf = lec.halfClaimed, prevFull = lec.fullClaimed, prevStep2 = st.steps[2];
        lec.watchedSec = Math.min(lec.totalSec, (lec.watchedSec || 0) + progressedSec);
        watchSessionSec += wallDelta;
        watchPulseAccumSec += wallDelta;

        if (watchPulseAccumSec >= 300) {
          const blocks = Math.floor(watchPulseAccumSec / 300);
          watchPulseAccumSec -= blocks * 300;
          const r = awardPerformance(blocks, blocks * 2, `${blocks * 5}m Live Lecture Watch`);
          const cRes = checkChests(null);
          pushWatchUndo({
            secDelta: blocks * 300,
            eloDelta: (r?.elo || 0) + cRes.bonusElo,
            coinDelta: (r?.coins || 0) + cRes.bonusCoins,
            lvlXpDelta: (r?.levelXp || 0) + cRes.bonusLvlXp,
            prevHalf, prevFull, prevStep2
          });
          logActivity('lecture', `Watched ${blocks * 5}m — ${ch.name}`, ch.id, blocks * 300);
        } else { checkChests(null); }

        lec.updatedAt = new Date().toISOString();
        state.lectures[ch.id] = lec;
        saveLocalState(state);
        renderGlobalHud();

        const pct = Math.min(100, Math.round((lec.watchedSec / Math.max(1, lec.totalSec)) * 100));
        const fill = document.getElementById('lecProgFill');
        const lbl = document.getElementById('lecWatchLabel');
        const sLbl = document.getElementById('lecSessionLabel');
        const rVal = document.getElementById('rightSessionVal');
        if (fill) fill.style.width = `${pct}%`;
        if (lbl) lbl.textContent = `Total Watched: ${fmtTime(lec.watchedSec)} / ${fmtTime(lec.totalSec)} (${pct}%)`;
        if (sLbl) sLbl.textContent = `Live Session: ${fmtTime(watchSessionSec)}`;
        if (rVal) rVal.textContent = fmtTime(watchSessionSec);
      }, 1000);
    };

    const addWatchBlock = (secToAdd, label, anchor) => {
      const prevHalf = lec.halfClaimed, prevFull = lec.fullClaimed, prevStep2 = st.steps[2];
      const before = lec.watchedSec || 0;
      lec.watchedSec = Math.min(lec.totalSec, before + secToAdd);
      const actualAdded = Math.max(0, lec.watchedSec - before);
      if (actualAdded <= 0 && lec.watchedSec >= lec.totalSec) return showToast('Lecture already at 100%.');
      watchSessionSec += actualAdded;
      const blocks5 = Math.max(1, Math.round(actualAdded / 300));
      const r = awardPerformance(blocks5, blocks5 * 2, label, anchor);
      logActivity('lecture', `${label} — ${ch.name}`, ch.id, actualAdded);
      const cRes = checkChests(anchor);
      pushWatchUndo({
        secDelta: actualAdded,
        eloDelta: (r?.elo || 0) + cRes.bonusElo,
        coinDelta: (r?.coins || 0) + cRes.bonusCoins,
        lvlXpDelta: (r?.levelXp || 0) + cRes.bonusLvlXp,
        prevHalf, prevFull, prevStep2
      });
      saveLec(); renderWorkspace(el);
    };

    el.querySelector('#add5mBtn').onclick = (e) => addWatchBlock(300, '+5m Lecture Watched', e.currentTarget);
    el.querySelector('#add10mBtn').onclick = (e) => addWatchBlock(600, '+10m Lecture Watched', e.currentTarget);
    el.querySelector('#add30mBtn').onclick = (e) => addWatchBlock(1800, '+30m Lecture Watched', e.currentTarget);
    el.querySelector('#addCustomMinBtn').onclick = (e) => {
      const mins = Math.max(1, Number(el.querySelector('#customMinIn').value) || 0);
      if (!mins) return showToast('Enter minutes watched.');
      addWatchBlock(mins * 60, `+${mins}m Lecture Watched`, e.currentTarget);
    };
    el.querySelector('#markFullLecBtn').onclick = (e) => {
      const rem = Math.max(0, lec.totalSec - (lec.watchedSec || 0));
      if (rem <= 0) return showToast('Already 100% watched.');
      addWatchBlock(rem, 'Completed Full Lecture', e.currentTarget);
    };

    el.querySelector('#undoLecBtn').onclick = () => {
      const idx = [...(state.lectureUndoLog || [])].map((u) => u.chapterId).lastIndexOf(ch.id);
      if (idx < 0) return showToast('Nothing to undo for this lecture.');
      const entry = state.lectureUndoLog.splice(idx, 1)[0];
      lec.watchedSec = Math.max(0, (lec.watchedSec || 0) - (entry.secDelta || 0));
      watchSessionSec = Math.max(0, watchSessionSec - (entry.secDelta || 0));
      state.xp = Math.max(100, state.xp - (entry.eloDelta || 0));
      state.coins = Math.max(0, state.coins - (entry.coinDelta || 0));
      state.playerXp = Math.max(0, (state.playerXp || 0) - (entry.lvlXpDelta || 0));
      if (!entry.prevHalf) lec.halfClaimed = false;
      if (!entry.prevFull) lec.fullClaimed = false;
      if (!entry.prevStep2) st.steps[2] = false;
      playSound('click');
      saveLec(); renderWorkspace(el);
      showToast(`Undid ${fmtTime(entry.secDelta)} watch log.`);
    };

    el.querySelector('#resetLecWatchBtn').onclick = () => {
      if (!confirm('Reset watched progress for this lecture to 00:00 so you can watch again?')) return;
      lec.watchedSec = 0; lec.halfClaimed = false; lec.fullClaimed = false; st.steps[2] = false;
      watchSessionSec = 0;
      state.lectureUndoLog = (state.lectureUndoLog || []).filter((u) => u.chapterId !== ch.id);
      playSound('click'); saveLec(); renderWorkspace(el);
      showToast('Lecture progress reset to 00:00.');
    };

    el.querySelector('#nextFromLecBtn').onclick = () => { state.activeStep = 3; commitState(); renderWorkspace(el); };

    if (lec.mode === 'auto' && lec.ytId) {
      loadYtApi().then(() => {
        const mount = document.getElementById('ytPlayerMount');
        if (mount) {
          ytPlayer = new window.YT.Player('ytPlayerMount', {
            videoId: lec.ytId,
            playerVars: { rel: 0, modestbranding: 1 },
            events: {
              onReady: (ev) => {
                try { ev.target.setPlaybackRate(lec.speed || 1); } catch {}
                const dur = Math.floor(Number(ev.target.getDuration?.() || 0));
                if (dur >= 30 && Math.abs((lec.totalSec || 0) - dur) > 15) {
                  lec.totalSec = dur; lec.updatedAt = new Date().toISOString();
                  state.lectures[ch.id] = lec; saveLocalState(state);
                  const durInp = document.getElementById('lecDurMin');
                  if (durInp) durInp.value = Math.max(1, Math.round(dur / 60));
                  const lbl = document.getElementById('lecWatchLabel');
                  const pct = Math.min(100, Math.round(((lec.watchedSec || 0) / dur) * 100));
                  if (lbl) lbl.textContent = `Total Watched: ${fmtTime(lec.watchedSec)} / ${fmtTime(dur)} (${pct}%)`;
                }
              }
            }
          });
        }
      });
    }
  } else if (stepIdx === 3) {
    el.querySelector('#launchPracticeBtn').onclick = () => setView('practice');
    const sk = el.querySelector('#skipToAnalyseBtn');
    if (sk) sk.onclick = () => { st.steps[3] = true; st.updatedAt = new Date().toISOString(); state.activeStep = 4; commitState(); renderWorkspace(el); };
  } else if (stepIdx === 4) {
    el.querySelector('#completeAnalyseBtn').onclick = (e) => {
      st.steps[4] = true; st.updatedAt = new Date().toISOString();
      awardPerformance(8, 10, 'Analysis Complete', e.currentTarget, false, `step-${ch.id}-4`);
      logActivity('step', `Analysed Q&A — ${ch.name}`, ch.id);
      state.activeStep = 5; commitState(); renderWorkspace(el);
    };
  } else if (stepIdx === 5) {
    el.querySelectorAll('[data-resolve-m]').forEach((b) => {
      b.onclick = () => {
        const m = state.mistakes.find((x) => x.id === b.dataset.resolveM);
        if (m) { m.status = 'resolved'; m.updatedAt = new Date().toISOString(); awardPerformance(5, 5, 'Error Resolved', b); logActivity('revision', `Resolved error in ${ch.name}`, ch.id); commitState(); renderWorkspace(el); }
      };
    });
    el.querySelector('#openDetailErrBtn').onclick = () => openErrorEditorModal(null, ch.id, () => renderWorkspace(el));
    el.querySelectorAll('[data-edit-m]').forEach((b) => {
      b.onclick = () => openErrorEditorModal(b.dataset.editM, ch.id, () => renderWorkspace(el));
    });
    el.querySelector('#goStep7Btn').onclick = () => { st.steps[5] = true; st.updatedAt = new Date().toISOString(); state.activeStep = 6; commitState(); renderWorkspace(el); };
    el.querySelector('#finishViaErrorBtn').onclick = (e) => {
      st.steps[5] = true; st.completed = true; st.updatedAt = new Date().toISOString();
      awardPerformance(35, 40, `${ch.name} Completed`, e.currentTarget, true, `ch-done-${ch.id}`);
      logActivity('complete', `Completed ${ch.name}`, ch.id);
      momentumBanner = { title: `${ch.name} Completed`, subtitle: `Auto-loaded next chapter: ${nextRot.subject} — ${nextRot.name}.` };
      activateChapter(nextRot.id, true);
    };
  } else {
    el.querySelector('#confirmRevFinishBtn').onclick = (e) => {
      const fsrs = calculateFsrsRecommendation(ch.id, 3);
      const dt = el.querySelector('#revDateInput').value || fsrs.dateKey;
      const prevHist = state.revisions[ch.id]?.history || [];
      state.revisions[ch.id] = {
        nextDate: dt, stability: fsrs.stability, difficulty: fsrs.difficulty,
        reps: fsrs.reps, lapses: fsrs.lapses, lastReviewedAt: new Date().toISOString(), history: prevHist
      };
      st.steps[6] = true; st.completed = true; st.updatedAt = new Date().toISOString();
      awardPerformance(40, 45, `${ch.name} Mastered & FSRS Scheduled`, e.currentTarget, true, `ch-revdone-${ch.id}`);
      logActivity('complete', `Scheduled FSRS revision & finished ${ch.name}`, ch.id);
      momentumBanner = { title: `${ch.name} Complete`, subtitle: `FSRS revision set for ${dt}. Loaded ${nextRot.subject} — ${nextRot.name}.` };
      activateChapter(nextRot.id, true);
    };
  }
}

// ================= 2. DASHBOARD (Command Center + Today/Weekly Hours + Daily Login + Dual Countdowns) =================
function renderDashboard(el) {
  const cd = getCountdownInfo();
  const league = getLeagueInfo(state.xp);
  const lvl = getLevelInfo(state.playerXp || 0);
  const ch = getChapter(state.activeChapterId);
  const nextCh = getNextRotationChapter(ch?.id);
  const streak = computeStreak();
  const bounties = getTodayBounties();
  const daily = getDailyLoginState();
  const wk = getTodayAndWeeklyStats();
  const activeSyllabus = getActiveSyllabusChapters();
  const doneCount = activeSyllabus.filter((c) => getChapterStepState(c.id).completed).length;

  el.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <div>
          <h3>Daily Login Reward</h3>
          <div class="small muted">${daily.claimedToday ? `Day ${daily.nextDayIdx + 1} claimed! Come back tomorrow for the next chest.` : `Claim today's reward: +${daily.reward.coins} Coins · +${daily.reward.levelXp} Lvl XP · +${daily.reward.elo} Elo`}</div>
        </div>
        <button type="button" class="btn btn-sm ${daily.claimedToday ? 'btn-secondary' : ''}" id="claimDailyBtn" ${daily.claimedToday ? 'disabled' : ''}>
          ${daily.claimedToday ? 'Claimed Today ✓' : `Claim Day ${daily.reward.day}`}
        </button>
      </div>
      <div class="daily-track">
        ${DAILY_LOGIN_REWARDS.map((r, i) => {
          const isClaimed = daily.claimedToday ? i <= daily.nextDayIdx : i < daily.nextDayIdx;
          const isCurrent = !daily.claimedToday && i === daily.nextDayIdx;
          return `<div class="daily-day ${isCurrent ? 'today' : isClaimed ? 'claimed' : ''}"><div class="mono"><strong>D${r.day}</strong></div><div>+${r.coins}C</div></div>`;
        }).join('')}
      </div>
    </div>

    ${(state.activeBoosters?.coin2x || state.activeBoosters?.elo15x || state.activeBoosters?.lvlXp2x || state.activeBoosters?.mock2x) ? `
      <div class="momentum-banner">
        <div class="row space-between">
          <span class="small"><strong>Active Session Boosters:</strong> ${[
            state.activeBoosters.elo15x ? '1.5x Elo' : '',
            state.activeBoosters.coin2x ? '2x Coins' : '',
            state.activeBoosters.lvlXp2x ? '2x Level XP' : '',
            state.activeBoosters.mock2x ? '2x Mock Elo' : ''
          ].filter(Boolean).join(' · ')}</span>
          <span class="badge sky">ARMED</span>
        </div>
      </div>
    ` : ''}

    <div class="panel">
      <div class="panel-header">
        <div>
          <h2>Command Center</h2>
          <div class="small muted">${esc(state.profile.examName)} · ${esc([state.profile.stageLabel, state.profile.attemptLabel].filter(Boolean).join(' · '))}</div>
        </div>
        <div class="row" style="gap:8px">
          <span class="badge sky-soft mono">Level ${lvl.level} (${lvl.pct}%)</span>
          <button type="button" class="badge sky-soft" id="dashLeaguePill" style="border:none;cursor:pointer">
            <span class="league-crest-svg">${league.svg}</span>
            <span>${esc(league.name)} · ${state.xp.toLocaleString()} Elo</span>
          </button>
        </div>
      </div>

      <div class="grid-4 mb-2">
        <div class="stat-card">
          <div class="label">Today Studied</div>
          <div class="val" style="color:var(--sky)">${fmtHrs(wk.todaySec)}</div>
          <div class="sub">${wk.todayQs} Qs · Avg ${fmtHrs(wk.dailyAvgSec)}/day</div>
        </div>
        <div class="stat-card">
          <div class="label">This Week (7d)</div>
          <div class="val">${fmtHrs(wk.weekSec)}</div>
          <div class="sub">${wk.activeDaysCount}/7 active days · Total ${fmtHrs(getStudyTimeBreakdown().totalSec)}</div>
        </div>
        <div class="stat-card">
          <div class="label">Prep End Countdown</div>
          <div class="val" style="color:var(--sky)">${cd.prepDays}d</div>
          <div class="sub">Exam in ${cd.examDays}d (${esc(cd.examStr)})</div>
        </div>
        <div class="stat-card">
          <div class="label">Chapters Cleared</div>
          <div class="val">${doneCount} / ${activeSyllabus.length}</div>
          <div class="sub">Priority Rotation</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="stat-card">
          <div class="row space-between"><span class="label">Consistent Streak Rewards</span><span class="mono small" style="color:var(--sky)">${streak}d active</span></div>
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
          <div class="row space-between"><span class="label">League Progress (to 15,000 Legend 3)</span><span class="small mono" style="color:var(--sky)">${league.pct}%</span></div>
          <div class="small mt-1"><strong>${esc(league.name)}</strong> → ${esc(league.next.name)} (${league.needed.toLocaleString()} Elo left)</div>
          <div class="progress-bar mt-1"><span style="width:${league.pct}%"></span></div>
          <div class="row space-between mt-1"><span class="small muted">Player Level ${lvl.level} → ${lvl.level + 1}</span><span class="small mono muted">${lvl.needed} XP left</span></div>
          <div class="progress-bar mt-1"><span style="width:${lvl.pct}%"></span></div>
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="panel">
        <div class="panel-header"><h3>Active Chapter</h3><button type="button" class="btn btn-secondary btn-sm" id="dashMapBtn">Chapter Map</button></div>
        <div class="stat-card mb-1">
          <div class="row space-between"><span class="label">${esc(ch.subject)} · ${esc(ch.priority)}</span><span class="badge sky-soft">Step ${(state.activeStep || 0) + 1} / 7</span></div>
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
        <div class="panel-header">
          <div class="row" style="gap:6px">
            <button type="button" class="btn btn-sm ${activeQuestTab === 'daily' ? '' : 'btn-secondary'}" id="qTabDaily">Daily Quests</button>
            <button type="button" class="btn btn-sm ${activeQuestTab === 'weekly' ? '' : 'btn-secondary'}" id="qTabWeekly">Weekly Quests</button>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="dashStatsBtn">Stats →</button>
        </div>
        ${(activeQuestTab === 'daily' ? bounties : getWeeklyQuests()).map((q) => `
          <div class="stat-card mb-1">
            <div class="row space-between">
              <div class="small">
                <strong>${esc(q.title)}</strong>
                <div class="muted mono">${Math.min(q.progress, q.target)} / ${q.target} · +${q.rewardCoins}C · +${q.rewardXp || 35} XP</div>
              </div>
              <button type="button" class="btn btn-sm ${q.claimed ? 'btn-secondary' : ''}" data-claim-quest="${q.id}" data-q-kind="${activeQuestTab}" ${(!q.ready || q.claimed) ? 'disabled' : ''}>
                ${q.claimed ? 'Claimed ✓' : q.ready ? `Claim +${q.rewardCoins}` : `${q.rewardCoins}C`}
              </button>
            </div>
            <div class="progress-bar mt-1"><span style="width:${Math.min(100, Math.round((q.progress / q.target) * 100))}%"></span></div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  el.querySelector('#claimDailyBtn').onclick = (e) => { claimDailyLoginReward(e.currentTarget); renderDashboard(el); };
  el.querySelector('#dashLeaguePill').onclick = () => setView('leagues');
  el.querySelector('#dashMapBtn').onclick = () => setView('chapters');
  el.querySelector('#dashResumeBtn').onclick = () => setView('workspace');
  el.querySelector('#dashPracBtn').onclick = () => setView('practice');
  el.querySelector('#dashStatsBtn').onclick = () => setView('stats');
  el.querySelector('#qTabDaily').onclick = () => { playSound('click'); activeQuestTab = 'daily'; renderDashboard(el); };
  el.querySelector('#qTabWeekly').onclick = () => { playSound('click'); activeQuestTab = 'weekly'; renderDashboard(el); };
  const tk = todayKey();
  const wkKey = currentWeekKey();
  el.querySelectorAll('[data-claim-quest]').forEach((btn) => {
    btn.onclick = () => {
      const isWk = btn.dataset.qKind === 'weekly';
      const arr = isWk ? (state.weeklyQuests[wkKey] || []) : (state.bounties[tk] || []);
      const item = arr.find((x) => x.id === btn.dataset.claimQuest);
      if (!item || item.claimed) return;
      item.claimed = true;
      const mult = (!isWk && state.activeBoosters?.bountyDouble) ? 2 : 1;
      awardPerformance(isWk ? 18 : 4, item.rewardCoins * mult, isWk ? 'Weekly Quest Complete' : 'Daily Quest Complete', btn, true, null, false, item.rewardXp || 40);
      commitState({ immediatePush: true }); renderDashboard(el);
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
        <span class="badge sky-soft">${filtered.length} chapters</span>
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
                <span class="badge ${c.priority === 'JEE Main Deleted' ? 'bleed' : 'sky-soft'}">${esc(c.priority)}</span>
                ${st.completed ? '<span class="badge sky">Done</span>' : ''}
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
    const ch = { id: uid('ch'), name, subject: el.querySelector('#newChSubj').value, priority: el.querySelector('#newChPrio').value, createdAt: new Date().toISOString() };
    state.customChapters.push(ch);
    playSound('tick'); commitState(); renderChapterMap(el);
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
    const eloGain = Math.max(3, (c * 2) - inc);
    const coinGain = c + (inc === 0 && c >= 10 ? 10 : 0);
    getChapterStepState(ch.id).steps[3] = true;
    getChapterStepState(ch.id).updatedAt = new Date().toISOString();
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
              <span class="badge sky-soft">Question Practice</span>
              ${qCombo >= 3 ? `<span class="badge sky">${qCombo}x Flow Streak</span>` : ''}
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
          <div class="stat-card"><div class="label">Flow Combo</div><div class="val" style="color:var(--sky)">${qCombo}x</div></div>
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
          <div class="panel-header"><h2>Question Practice — ${esc(ch.name)}</h2><span class="badge sky-soft">Score-Based Elo</span></div>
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
                  <span class="badge sky-soft">${sAcc}% acc</span>
                  <span class="badge ${inc > 0 ? 'bleed' : 'sky-soft'}">Bleed: -${inc}</span>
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
        <div class="stat-card mb-1"><div class="label">Accuracy</div><div class="val" style="color:var(--sky)">${acc === null ? '—' : acc + '%'}</div></div>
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

// ================= 5. FSRS REVISION & NIGHT RECALL =================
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
      back: `State each formula aloud or on scratch paper before sleeping. If you hesitated, rate ${ch.name} as Hard in FSRS Revision.`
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
        <span class="badge sky-soft">${esc(card.kind)} · ${nightIdx + 1}/${nightDeck.length}</span>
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
    .map((c) => {
      const rev = state.revisions[c.id];
      const ret = computeRetrievability(rev);
      const { accuracy, openErrors } = getChapterAccuracyAndErrors(c.id);
      return { ch: c, rev, ret, accuracy, openErrors, overdue: rev.nextDate < tk };
    })
    .sort((a, b) => (a.ret - b.ret) || a.rev.nextDate.localeCompare(b.rev.nextDate));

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
            <div>
              <h2>FSRS / SM-2 Spaced Revision</h2>
              <div class="small muted">Ordered by forgetting risk (retrievability, accuracy, errors & prep end date).</div>
            </div>
            <div class="row">
              <button type="button" class="btn btn-secondary btn-sm" id="nightRecallBtn">5-Min Night Recall</button>
              <button type="button" class="btn btn-sm" id="autoSchedActiveBtn">+ FSRS Schedule Active</button>
            </div>
          </div>

          ${scheduled.length ? scheduled.map(({ ch, rev, ret, accuracy, openErrors, overdue }) => {
            const riskCls = ret < 75 || overdue || openErrors >= 3 ? 'bleed' : 'sky-soft';
            return `
              <div class="stat-card mb-1">
                <div class="row space-between">
                  <div>
                    <strong>${esc(ch.name)}</strong>
                    <span class="badge ${riskCls}">${overdue ? 'Overdue: ' + rev.nextDate : rev.nextDate}</span>
                    <span class="badge ${ret < 80 ? 'bleed' : 'sky-soft'} mono">Recall ${ret}%</span>
                    <div class="small muted mt-1">Stability: ${rev.stability || 3}d · Diff: ${rev.difficulty || 5}/10 · Acc: ${accuracy}% · Errors: ${openErrors}</div>
                  </div>
                  <div class="row" style="gap:5px">
                    <button type="button" class="btn btn-bleed btn-sm" data-fsrs-ch="${ch.id}" data-fsrs-rate="1">Again</button>
                    <button type="button" class="btn btn-secondary btn-sm" data-fsrs-ch="${ch.id}" data-fsrs-rate="2">Hard</button>
                    <button type="button" class="btn btn-sm" data-fsrs-ch="${ch.id}" data-fsrs-rate="3">Good</button>
                    <button type="button" class="btn btn-secondary btn-sm" data-fsrs-ch="${ch.id}" data-fsrs-rate="4">Easy</button>
                  </div>
                </div>
              </div>
            `;
          }).join('') : '<p class="small muted">No chapters scheduled yet. Click "+ FSRS Schedule Active" or finish Step 7 in Active Chapter.</p>'}
        </div>

        <div class="panel">
          <div class="panel-header">
            <div>
              <h3>Detailed Error Log Book (${openMistakes.length} open)</h3>
              <div class="small muted">Track source, concept, severity, mistake tags, and your own custom fix notes.</div>
            </div>
            <button type="button" class="btn btn-sm" id="addDetailErrRevBtn">+ Log Error & Notes</button>
          </div>

          <div class="grid-2 mb-2">
            <input type="text" id="errSearchIn" value="${esc(errSearch)}" placeholder="Search notes, concept, source..." />
            <select id="errChFilterSel">
              <option value="All" ${errFilterChapter === 'All' ? 'selected' : ''}>All Chapters</option>
              ${[...new Set(openMistakes.map((m) => m.chapterId))].map((cid) => `<option value="${cid}" ${errFilterChapter === cid ? 'selected' : ''}>${esc(getChapter(cid).name)}</option>`).join('')}
            </select>
          </div>

          ${(() => {
            const list = openMistakes.slice().reverse().filter((m) => {
              if (errFilterChapter !== 'All' && m.chapterId !== errFilterChapter) return false;
              if (errSearch.trim()) {
                const hay = `${getChapter(m.chapterId).name} ${m.source || ''} ${m.concept || ''} ${m.notes || ''} ${(m.reasons || []).join(' ')}`.toLowerCase();
                if (!hay.includes(errSearch.trim().toLowerCase())) return false;
              }
              return true;
            });
            return list.length ? list.map((m) => `
              <div class="stat-card mb-1">
                <div class="row space-between">
                  <div class="small">
                    <strong>${esc(getChapter(m.chapterId).name)}</strong> · <span class="mono">${esc(m.source || `Q${m.qNum}`)}</span>
                    ${m.severity ? `<span class="badge ${m.severity === 'High' ? 'bleed' : 'sky-soft'}">${esc(m.severity)}</span>` : ''}
                    ${m.concept ? `<div style="font-weight:600;margin-top:2px">${esc(m.concept)}</div>` : ''}
                    ${m.reasons?.length ? `<div class="muted mt-1">${esc(m.reasons.join(' · '))}</div>` : ''}
                  </div>
                  <div class="row" style="gap:5px">
                    <button type="button" class="btn btn-secondary btn-sm" data-edit-err-rev="${m.id}">✎ Edit / Notes</button>
                    <button type="button" class="btn btn-sm" data-fix-m="${m.id}">Resolved (+5 Elo)</button>
                  </div>
                </div>
                ${m.notes ? `<div class="error-note-box">${esc(m.notes)}</div>` : ''}
              </div>
            `).join('') : '<p class="small muted mt-1">No matching open errors in your Error Log Book.</p>';
          })()}
        </div>
      </div>

      <div class="panel">
        <h3>FSRS Revision Stats</h3>
        <div class="stat-card mt-1 mb-1"><div class="label">Scheduled Chapters</div><div class="val">${scheduled.length}</div></div>
        <div class="stat-card mb-1"><div class="label">High Forgetting Risk</div><div class="val" style="color:var(--bleed-text)">${scheduled.filter((x) => x.ret < 80 || x.overdue).length}</div></div>
        <div class="stat-card"><div class="label">Open Mistakes</div><div class="val" style="color:${openMistakes.length ? 'var(--bleed-text)' : 'var(--sky)'}">${openMistakes.length}</div></div>
      </div>
    </div>
  `;

  el.querySelector('#nightRecallBtn').onclick = launchNightRecall;
  el.querySelector('#autoSchedActiveBtn').onclick = () => {
    const id = state.activeChapterId;
    const f = calculateFsrsRecommendation(id, 3);
    state.revisions[id] = {
      nextDate: f.dateKey, stability: f.stability, difficulty: f.difficulty,
      reps: f.reps, lapses: f.lapses, lastReviewedAt: new Date().toISOString(),
      history: state.revisions[id]?.history || []
    };
    playSound('tick'); commitState(); renderRevisionTab(el);
    showToast(`FSRS scheduled ${getChapter(id).name} in ${f.days}d (${f.dateKey}).`);
  };
  el.querySelectorAll('[data-fsrs-ch]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.fsrsCh, rate = Number(b.dataset.fsrsRate || 3);
      const f = calculateFsrsRecommendation(id, rate);
      const prevHist = state.revisions[id]?.history || [];
      prevHist.push({ id: uid('rh'), rating: rate, nextDays: f.days, ts: new Date().toISOString() });
      state.revisions[id] = {
        nextDate: f.dateKey, stability: f.stability, difficulty: f.difficulty,
        reps: f.reps, lapses: f.lapses, lastReviewedAt: new Date().toISOString(), history: prevHist
      };
      const eloReward = rate === 1 ? 4 : rate === 2 ? 10 : rate === 3 ? 15 : 18;
      awardPerformance(eloReward, 15, `FSRS Revised ${getChapter(id).name} (Next: ${f.days}d)`, b);
      logActivity('revision', `FSRS Revision: ${getChapter(id).name}`, id);
      commitState(); renderRevisionTab(el);
    };
  });
  el.querySelectorAll('[data-fix-m]').forEach((b) => {
    b.onclick = () => {
      const m = state.mistakes.find((x) => x.id === b.dataset.fixM);
      if (m) { m.status = 'resolved'; m.updatedAt = new Date().toISOString(); awardPerformance(5, 5, 'Mistake resolved', b); logActivity('revision', `Resolved mistake Q${m.qNum}`, m.chapterId); commitState(); renderRevisionTab(el); }
    };
  });
  el.querySelector('#addDetailErrRevBtn').onclick = () => openErrorEditorModal(null, state.activeChapterId, () => renderRevisionTab(el));
  el.querySelector('#errSearchIn').oninput = (e) => { errSearch = e.target.value; renderRevisionTab(el); };
  el.querySelector('#errChFilterSel').onchange = (e) => { errFilterChapter = e.target.value; renderRevisionTab(el); };
  el.querySelectorAll('[data-edit-err-rev]').forEach((b) => {
    b.onclick = () => openErrorEditorModal(b.dataset.editErrRev, null, () => renderRevisionTab(el));
  });
}

// ================= 6. LIVE MOCK TEST ARENA =================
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
        <h3>Custom Exam, Mock & Practice Pattern</h3>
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
      <label class="field">Mock Duration (minutes)<input type="number" id="patDur" min="5" max="420" value="${pat.durationMin}" /></label>
      <label class="field">Mock Total Questions<input type="number" id="patTotalQ" min="1" max="400" value="${pat.totalQ}" /></label>
    </div>

    <div class="grid-2 mb-2">
      <label class="field">Practice Batch Size (Default Qs)<input type="number" id="patBatchSize" min="5" max="150" value="${state.settings.defaultBatchSize || 15}" /></label>
      <label class="field">Practice Pace Target (Sec / Q)<input type="number" id="patPaceSec" min="20" max="600" value="${state.settings.defaultCountdownSec || 144}" /></label>
    </div>

    <div class="mb-2">
      <div class="small muted mb-1">Questions per Subject:</div>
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
    playSound('click'); commitState(); modal.hidden = true;
    showToast(`Reset to ${ex.name} official pattern.`); onSaved?.();
  };
  body.querySelector('#savePatBtn').onclick = () => {
    const pos = Number(body.querySelector('#patPos').value);
    const neg = Number(body.querySelector('#patNeg').value);
    const unatt = Number(body.querySelector('#patUnatt').value || 0);
    const durationMin = Math.max(5, Number(body.querySelector('#patDur').value) || 180);
    state.settings.defaultBatchSize = Math.max(5, Math.min(150, Number(body.querySelector('#patBatchSize').value) || 15));
    state.settings.defaultCountdownSec = Math.max(20, Math.min(600, Number(body.querySelector('#patPaceSec').value) || 144));

    const perSubjectQ = {}; let sumQ = 0;
    subjects.forEach((s, idx) => {
      const v = Math.max(0, Number(body.querySelector(`[data-pat-subq="${idx}"]`)?.value || 0));
      perSubjectQ[s] = v; sumQ += v;
    });
    const totalQ = Math.max(1, Number(body.querySelector('#patTotalQ').value) || sumQ || 75);
    const subjectOrder = body.querySelector('#patOrder').value.trim() || subjects.join(' → ');

    state.profile.examPattern = {
      pos: Number.isFinite(pos) ? pos : 4, neg: Number.isFinite(neg) ? neg : -1,
      unattempted: Number.isFinite(unatt) ? unatt : 0, durationMin, totalQ, subjectOrder, perSubjectQ, isCustom: true
    };
    playSound('tick'); commitState(); modal.hidden = true;
    showToast('Exam & practice pattern saved.'); onSaved?.();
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
            <div><span class="badge sky">LIVE MOCK ARENA</span><h2 class="mt-1">${esc(m.name)} — Q${totalDone + 1}</h2></div>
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
      const s = activeMock.bySubj[activeMock.activeSubj]; s[kind]++;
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
      if (state.activeBoosters?.mock2x) { eloGain *= 2; state.activeBoosters.mock2x = false; }
      let coinGain = 25 + Math.max(0, Math.round(score / 10));
      if (state.activeBoosters?.mockCoin2x) { coinGain *= 2; state.activeBoosters.mockCoin2x = false; }
      awardPerformance(eloGain, coinGain, `Mock Submitted: ${score}/${maxMarks}`, null, true, null, true);
      logActivity('mock', `${activeMock.name}: ${score}/${maxMarks}`);
      activeMock = null;
      await commitState(); renderMockTests(el);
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
            ${best !== null ? `<span class="badge sky-soft">Best: ${best}</span>` : ''}
          </div>
          <div class="pattern-summary-bar">
            <div>
              <div class="row" style="gap:7px">
                <strong>${esc(state.profile.examName)} Pattern</strong>
                <span class="badge sky-soft mono">+${pat.pos} / ${pat.neg} / ${pat.unattempted || 0}</span>
                <span class="badge mono">${pat.totalQ} Qs · ${pat.durationMin}m</span>
                ${pat.isCustom ? '<span class="badge">Custom</span>' : ''}
              </div>
              <div class="small muted mt-1">${esc(subjSummary)}</div>
              <div class="small muted">Order: ${esc(pat.subjectOrder || subjects.join(' → '))} · Practice Batch: ${state.settings.defaultBatchSize || 15} Qs</div>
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
                <tbody>${mocks.map((m) => `<tr><td><strong>${esc(m.name)}</strong></td><td class="small">${esc(m.subjectOrder)}</td><td class="mono"><strong>${m.score}/${m.maxMarks || 300}</strong></td><td><span class="badge ${m.incorrect > 0 ? 'bleed' : 'sky-soft'}">-${Math.round(Math.abs(m.incorrect * m.neg) * 100) / 100}</span></td></tr>`).join('')}</tbody>
              </table>
            </div>
          ` : '<p class="small muted mt-1">No mock tests completed yet.</p>'}
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h3>Mock Stats</h3></div>
        <div class="stat-card mb-1"><div class="label">Tests Completed</div><div class="val">${mocks.length}</div></div>
        <div class="stat-card mb-1"><div class="label">Personal Best</div><div class="val" style="color:var(--sky)">${best ?? '—'}</div></div>
        <div class="stat-card"><div class="label">Marking Scheme</div><div class="mono small mt-1" style="color:var(--sky)">+${pat.pos} Correct · ${pat.neg} Wrong</div><div class="sub">${pat.totalQ} Qs · ${pat.durationMin} min</div></div>
      </div>
    </div>
  `;

  el.querySelector('#editPatternSideBtn').onclick = () => { playSound('click'); openExamPatternModal(() => renderMockTests(el)); };
  el.querySelector('#launchMockBtn').onclick = () => {
    const curPat = getActivePattern();
    const durSec = Math.max(300, (curPat.durationMin || 180) * 60);
    const bySubj = {};
    subjects.forEach((s) => { bySubj[s] = { c: 0, w: 0, u: 0, target: curPat.perSubjectQ?.[s] ?? Math.ceil(curPat.totalQ / subjects.length) }; });
    activeMock = {
      name: el.querySelector('#mkName').value.trim() || `${state.profile.examName} Mock`,
      subjectOrder: curPat.subjectOrder || subjects.join(' → '),
      pos: curPat.pos, neg: curPat.neg, unatt: curPat.unattempted || 0,
      totalQ: curPat.totalQ || 75, durationSec: durSec, activeSubj: subjects[0], bySubj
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
    playSound('tick'); renderMockTests(el);
  };
}

// ================= 7. STANDALONE FOCUS TIMER (Start / Pause / Resume / End->Auto-Log + Named Session Log) =================
function renderFocusTimer(el) {
  const brk = getStudyTimeBreakdown();
  const wk = getTodayAndWeeklyStats();
  const liveSec = getFocusLiveSec();
  const isPausedState = !focusRunning && liveSec > 0;
  const activeCh = getChapter(state.activeChapterId);
  const quickNames = [...new Set([activeCh?.name, ...(state.profile.subjects || []), 'Revision & PYQs', 'Formula Recall'].filter(Boolean))].slice(0, 6);
  const recentFocus = (state.focusSessions || []).slice().reverse().slice(0, 20);

  el.innerHTML = `
    <div class="workspace-grid">
      <div>
        <div class="panel" style="text-align:center">
          <span class="badge sky-soft">${focusRunning ? '● LIVE FOCUS RUNNING' : isPausedState ? 'PAUSED' : 'SCREEN-OFF RESILIENT TIMER'}</span>
          <h2 class="mt-1">Deep Focus Session</h2>
          <div id="focusTimerDisp" class="timer-display ${isPausedState ? 'paused' : ''}">${fmtTime(liveSec)}</div>
          <div class="small muted mb-2">Runs accurately even if your screen turns off. Click <strong>End</strong> to automatically log & save your session.</div>

          <div class="mb-2" style="max-width:440px;margin:0 auto">
            <label class="field" style="text-align:left">What are you studying right now? (Saved in session log)
              <input type="text" id="focusLabelIn" value="${esc(focusLabel)}" placeholder="e.g. Electrostatics PYQs / Organic Mechanisms" />
            </label>
            <div class="preset-grid" style="justify-content:center;margin-top:8px">
              ${quickNames.map((nm) => `<button type="button" class="preset-chip ${focusLabel === nm ? 'active' : ''}" data-focus-preset="${esc(nm)}">${esc(nm)}</button>`).join('')}
            </div>
          </div>

          <div class="row" style="justify-content:center;gap:10px">
            ${!focusRunning && liveSec === 0 ? `
              <button type="button" class="btn btn-lg" id="startFocusBtn">▶ Start Focus</button>
            ` : focusRunning ? `
              <button type="button" class="btn btn-secondary btn-lg" id="pauseFocusBtn">❚❚ Pause</button>
              <button type="button" class="btn btn-lg" id="endFocusBtn" ${liveSec < 5 ? 'disabled' : ''}>■ End & Log</button>
            ` : `
              <button type="button" class="btn btn-lg" id="resumeFocusBtn">▶ Resume</button>
              <button type="button" class="btn btn-secondary btn-lg" id="endFocusBtn" ${liveSec < 5 ? 'disabled' : ''}>■ End & Log</button>
              <button type="button" class="btn btn-bleed btn-sm" id="discardFocusBtn">Discard</button>
            `}
          </div>
        </div>

        <!-- Named Focus Timer Session History -->
        <div class="panel">
          <div class="panel-header">
            <div>
              <h3>Focus Session Log (${(state.focusSessions || []).length})</h3>
              <div class="small muted">Every ended timer session is saved here with its topic name and exact duration.</div>
            </div>
          </div>
          ${recentFocus.length ? recentFocus.map((f) => {
            const dt = new Date(f.ts);
            const dateStr = dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
            const timeStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            return `
              <div class="focus-log-row">
                <div style="min-width:0;flex:1">
                  <strong>${esc(f.label || 'Deep Focus Session')}</strong>
                  <div class="small muted">${dateStr} · ${timeStr}</div>
                </div>
                <div class="row" style="gap:6px">
                  <span class="badge sky-soft mono">${fmtHrs(f.sec)}</span>
                  <button type="button" class="btn btn-secondary btn-sm" data-rename-foc="${esc(f.id)}" title="Rename session">✎</button>
                  <button type="button" class="btn btn-bleed btn-sm" data-del-foc="${esc(f.id)}" title="Delete session">✕</button>
                </div>
              </div>
            `;
          }).join('') : '<p class="small muted mt-1">No focus sessions logged yet. Start the timer and click <strong>End & Log</strong> when finished.</p>'}
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h3>Studied Time</h3><button type="button" class="btn btn-secondary btn-sm" id="goHoursLbBtn">Rank →</button></div>
        <div class="stat-card mb-1"><div class="label">Today Studied</div><div class="val" style="color:var(--sky)">${fmtHrs(wk.todaySec)}</div></div>
        <div class="stat-card mb-1"><div class="label">This Week (7d)</div><div class="val" style="font-size:19px">${fmtHrs(wk.weekSec)}</div><div class="sub">Avg ${fmtHrs(wk.dailyAvgSec)}/day</div></div>
        <div class="stat-card mb-1"><div class="label">All-Time Total</div><div class="val" style="font-size:19px">${fmtHrs(brk.totalSec)}</div></div>
        <div class="stat-card mb-1"><div class="label">Lectures</div><div class="val" style="font-size:16px">${fmtHrs(brk.lecSec)}</div></div>
        <div class="stat-card mb-1"><div class="label">Question Practice</div><div class="val" style="font-size:16px">${fmtHrs(brk.pracSec)}</div></div>
        <div class="stat-card mb-1"><div class="label">Mock Tests</div><div class="val" style="font-size:16px">${fmtHrs(brk.mockSec)}</div></div>
        <div class="stat-card"><div class="label">Focus Timer</div><div class="val" style="font-size:16px">${fmtHrs(brk.manualSec)}</div></div>
      </div>
    </div>
  `;

  const lblIn = el.querySelector('#focusLabelIn');
  lblIn.oninput = (e) => {
    focusLabel = e.target.value;
    if (focusRunning || focusBaseSec > 0) {
      saveFocusRuntime({ running: focusRunning, baseSec: focusBaseSec, startMs: focusRunStartMs, awardedBlocks: focusAwardedBlocks, label: focusLabel });
    }
  };
  el.querySelectorAll('[data-focus-preset]').forEach((b) => {
    b.onclick = () => {
      playSound('click');
      focusLabel = b.dataset.focusPreset;
      lblIn.value = focusLabel;
      if (focusRunning || focusBaseSec > 0) {
        saveFocusRuntime({ running: focusRunning, baseSec: focusBaseSec, startMs: focusRunStartMs, awardedBlocks: focusAwardedBlocks, label: focusLabel });
      }
      el.querySelectorAll('[data-focus-preset]').forEach((x) => x.classList.toggle('active', x.dataset.focusPreset === focusLabel));
    };
  });

  el.querySelector('#goHoursLbBtn').onclick = () => { lbMetric = 'hours'; setView('leagues'); };

  const startOrResume = () => {
    playSound('click');
    focusLabel = lblIn.value.trim() || 'Deep Focus Session';
    focusRunning = true;
    focusRunStartMs = Date.now();
    saveFocusRuntime({ running: true, baseSec: focusBaseSec, startMs: focusRunStartMs, awardedBlocks: focusAwardedBlocks, label: focusLabel });
    requestScreenWakeLock();
    clearInterval(focusInterval);
    focusInterval = setInterval(syncFocusElapsedTicks, 1000);
    renderFocusTimer(el);
  };
  const startBtn = el.querySelector('#startFocusBtn');
  if (startBtn) startBtn.onclick = startOrResume;
  const resumeBtn = el.querySelector('#resumeFocusBtn');
  if (resumeBtn) resumeBtn.onclick = startOrResume;

  const pauseBtn = el.querySelector('#pauseFocusBtn');
  if (pauseBtn) pauseBtn.onclick = () => {
    playSound('click');
    focusBaseSec = getFocusLiveSec();
    focusRunStartMs = 0;
    focusRunning = false;
    clearInterval(focusInterval); focusInterval = null;
    releaseScreenWakeLock();
    saveFocusRuntime({ running: false, baseSec: focusBaseSec, startMs: 0, awardedBlocks: focusAwardedBlocks, label: focusLabel });
    renderFocusTimer(el);
  };

  const endBtn = el.querySelector('#endFocusBtn');
  if (endBtn) endBtn.onclick = (e) => {
    const finalSec = getFocusLiveSec();
    if (finalSec < 5) return showToast('Study at least 5 seconds to log.');
    const sessionTitle = lblIn.value.trim() || focusLabel || 'Deep Focus Session';
    clearInterval(focusInterval); focusInterval = null; focusRunning = false;
    releaseScreenWakeLock();

    state.focusSessions.push({ id: uid('foc'), sec: finalSec, label: sessionTitle, ts: new Date().toISOString() });
    const unrewardedBlocks = Math.max(0, Math.floor(finalSec / 300) - focusAwardedBlocks);
    if (unrewardedBlocks > 0) {
      awardPerformance(unrewardedBlocks, unrewardedBlocks * 2, `Ended & Logged: ${sessionTitle} (${fmtHrs(finalSec)})`, e.currentTarget, true, null, true);
    } else {
      const mins = Math.max(1, Math.round(finalSec / 60));
      awardPerformance(0, 5, `Ended & Logged: ${sessionTitle} (${fmtHrs(finalSec)})`, e.currentTarget, false, null, true, mins * 2);
    }
    logActivity('focus', `Focus: ${sessionTitle} (${fmtHrs(finalSec)})`, '', finalSec);
    focusBaseSec = 0; focusRunStartMs = 0; focusAwardedBlocks = 0;
    saveFocusRuntime(null);
    commitState({ immediatePush: true });
    renderFocusTimer(el);
  };

  const discBtn = el.querySelector('#discardFocusBtn');
  if (discBtn) discBtn.onclick = () => {
    if (!confirm('Discard this paused timer without logging?')) return;
    clearInterval(focusInterval); focusInterval = null; focusRunning = false;
    focusBaseSec = 0; focusRunStartMs = 0; focusAwardedBlocks = 0;
    releaseScreenWakeLock(); saveFocusRuntime(null);
    playSound('click'); renderFocusTimer(el);
  };

  el.querySelectorAll('[data-rename-foc]').forEach((b) => {
    b.onclick = () => {
      const item = (state.focusSessions || []).find((x) => x.id === b.dataset.renameFoc);
      if (!item) return;
      const next = prompt('Rename study session:', item.label || 'Deep Focus Session');
      if (next !== null && next.trim()) {
        item.label = next.trim();
        item.updatedAt = new Date().toISOString();
        commitState(); renderFocusTimer(el);
      }
    };
  });
  el.querySelectorAll('[data-del-foc]').forEach((b) => {
    b.onclick = () => {
      if (!confirm('Delete this logged focus session?')) return;
      state.focusSessions = (state.focusSessions || []).filter((x) => x.id !== b.dataset.delFoc);
      commitState(); renderFocusTimer(el);
    };
  });
}


// ================= 8. LEAGUES & LEADERBOARD (Clear [BOT] Tags & 15K Ladder) =================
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
      ? `${Math.max(1, ahead.elo - state.xp).toLocaleString()} Elo to overtake`
      : `${fmtHrs(Math.max(60, ahead.studySec - getStudyTimeBreakdown().totalSec))} to overtake`;
    rivalHtml = `
      <div class="rival-duel-strip">
        <div class="small"><strong>Rank #${meIdx + 1}</strong> · Next Pacer: <strong>${esc(ahead.name)}</strong> ${ahead.isBot ? '<span class="badge bot-tag">[BOT]</span>' : ''} (#${ahead.rank} · ${esc(ahead.exam)})</div>
        <div class="mono" style="color:var(--sky);font-weight:800">${diffText}</div>
      </div>
    `;
  } else if (meIdx === 0) {
    rivalHtml = `
      <div class="rival-duel-strip">
        <div class="small"><strong>Rank #1</strong> — Leading your current bracket</div>
        <div class="mono" style="color:var(--sky);font-weight:800">Defend #1</div>
      </div>
    `;
  }

  let lastGroup = '';
  const ladderHtml = LEAGUES.map((l) => {
    const unlocked = state.xp >= l.minElo;
    const isCur = l.id === myLeague.id;
    let hdr = '';
    if (l.group !== lastGroup) { lastGroup = l.group; hdr = `<div class="league-group-hdr">${esc(l.group)}</div>`; }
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
            <button type="button" class="btn btn-sm ${lbMetric === 'hours' ? '' : 'btn-secondary'}" id="lbHrsBtn">Studied Time</button>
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
            <button type="button" class="btn btn-sm ${lbEntity === 'bots' ? '' : 'btn-secondary'}" data-lb-ent="bots">AI Bots</button>
            <button type="button" class="btn btn-secondary btn-sm" id="toggleBracketBtn">${lbBracketOnly ? 'Show All' : 'My Bracket'}</button>
          </div>
        </div>

        <div class="small muted mb-1">Real users have a blue border & <strong>REAL USER</strong> tag; simulated pacers are clearly marked <strong>[BOT]</strong>. Click any row to inspect stats.</div>

        ${rows.map((r) => {
          const lg = getLeagueInfo(r.elo);
          return `
            <div class="lb-row ${r.isMe ? 'me' : ''} ${r.isBot ? 'is-bot' : 'is-real'} ${r.rank <= 3 ? 'top3' : ''}" data-inspect-id="${esc(r.id)}">
              <div class="lb-rank">#${r.rank}</div>
              <div class="avatar-ring frame-${esc(r.frame || 'fr-1')}" style="width:34px;height:34px">${renderAvatarInner(r.avatarPhoto)}</div>
              <div style="min-width:0">
                <div class="row" style="gap:6px">
                  <strong>${esc(r.name)}</strong>
                  <span class="badge sky-soft mono">Lv.${r.level || 1}</span>
                  ${r.isBot
                    ? '<span class="badge bot-tag">[BOT] AI PACER</span>'
                    : '<span class="badge user">REAL USER</span>'}
                  <span class="badge">${esc(r.exam)}</span>
                </div>
                <div class="small muted">${esc(lg.name)} · ${esc(r.district)}, ${esc(r.state)}</div>
              </div>
              <div class="mono" style="color:var(--sky);font-weight:800">${lbMetric === 'elo' ? `${r.elo.toLocaleString()} Elo` : fmtHrs(r.studySec)}</div>
              <div class="mono small muted lb-sub-col">${lbMetric === 'elo' ? fmtHrs(r.studySec) : `${r.elo.toLocaleString()} Elo`}</div>
            </div>
          `;
        }).join('')}
      </div>

      <div class="panel league-ladder-panel">
        <div class="panel-header">
          <h3>League Tiers (15K)</h3>
          <span class="badge sky-soft mono">${myLeague.idx + 1} / ${LEAGUES.length}</span>
        </div>
        <div class="league-ladder-list" id="leagueLadderList">${ladderHtml}</div>
      </div>
    </div>
  `;

  const curRow = el.querySelector('#currentLeagueLadderRow');
  if (curRow) setTimeout(() => { curRow.scrollIntoView({ block: 'center', behavior: 'instant' }); }, 0);

  el.querySelector('#lbEloBtn').onclick = () => { playSound('click'); lbMetric = 'elo'; renderLeagues(el); };
  el.querySelector('#lbHrsBtn').onclick = () => { playSound('click'); lbMetric = 'hours'; renderLeagues(el); };
  el.querySelector('#toggleBracketBtn').onclick = () => { playSound('click'); lbBracketOnly = !lbBracketOnly; renderLeagues(el); };
  el.querySelectorAll('[data-lb-scope]').forEach((b) => { b.onclick = () => { playSound('click'); lbScope = b.dataset.lbScope; renderLeagues(el); }; });
  el.querySelectorAll('[data-lb-ent]').forEach((b) => { b.onclick = () => { playSound('click'); lbEntity = b.dataset.lbEnt; renderLeagues(el); }; });
  el.querySelectorAll('[data-inspect-id]').forEach((rowEl) => {
    rowEl.onclick = () => {
      playSound('click');
      const id = rowEl.dataset.inspectId;
      if (id === 'me') return openProfileShowcase({ isMe: true, rankNum: meIdx >= 0 ? meIdx + 1 : null });
      const target = lb.find((x) => x.id === id);
      if (target) openProfileShowcase({ isMe: false, target, rankNum: target.rank });
    };
  });
}

// ================= 8B. FRIENDS, PEER CHALLENGES, CO-OP STREAKS & REFERRALS =================
function computeMyChallengeMetric(type) {
  const tk = todayKey();
  if (type === 'questions') {
    return state.exercises.filter((e) => todayKey(new Date(e.createdAt)) === tk).reduce((s, e) => s + e.questions.length, 0);
  }
  if (type === 'focus_min') {
    return Math.round(getStudySecForDateKey(tk) / 60);
  }
  const todayQs = state.exercises.filter((e) => todayKey(new Date(e.createdAt)) === tk).flatMap((e) => e.questions);
  const c = todayQs.filter((q) => q.result === 'correct').length;
  const w = todayQs.filter((q) => q.result === 'incorrect').length;
  return (c + w) ? Math.round((c / (c + w)) * 100) : 0;
}

function renderSocialTab(el) {
  refreshSocialData(false);
  refreshOnlineLeaderboard();
  const user = syncManager.user;
  const myUid = user?.id || 'local-me';
  const myStreak = computeStreak();
  const wk = getTodayAndWeeklyStats();

  // Merge online accepted friendships + incoming/outgoing requests
  const acceptedFs = (socialFriendships || []).filter((f) => f.status === 'accepted');
  const incomingFs = (socialFriendships || []).filter((f) => f.status === 'pending' && f.addressee_id === myUid);
  const outgoingFs = (socialFriendships || []).filter((f) => f.status === 'pending' && f.requester_id === myUid);

  const profileLookup = (uidTarget) => (onlineLeaderboard || []).find((p) => p.user_id === uidTarget) || null;

  const friendsList = acceptedFs.map((f) => {
    const isReq = f.requester_id === myUid;
    const fid = isReq ? f.addressee_id : f.requester_id;
    const prof = profileLookup(fid);
    return {
      friendshipId: f.id,
      userId: fid,
      name: prof?.nickname || (isReq ? f.addressee_name : f.requester_name) || 'Friend',
      exam: prof?.exam_name || 'Aspirant',
      collegeName: prof?.college_name || '',
      elo: Number(prof?.xp || 500),
      level: Number(prof?.level || 1),
      streak: Number(prof?.streak || 0),
      studySec: Number(prof?.study_seconds || 0),
      avatarPhoto: prof?.avatar_photo || '',
      coopStreak: Math.max(Number(f.coop_streak || 0), Math.min(myStreak, Number(prof?.streak || 0))),
      coopGoalTitle: f.coop_goal_title || 'Combined 10h Focus This Week',
      coopGoalTargetSec: Number(f.coop_goal_target_sec || 36000),
      rawProfile: prof
    };
  });

  // Combine online challenges + local solo/peer practice challenges
  const allChallenges = [
    ...(socialChallenges || []).map((c) => ({ ...c, isCloud: true })),
    ...(state.social?.challenges || []).map((c) => ({ ...c, isCloud: false }))
  ];
  const coopGoals = state.social?.coopGoals || [];

  let tabBodyHtml = '';

  if (activeSocialTab === 'friends') {
    tabBodyHtml = `
      <div class="panel">
        <div class="panel-header">
          <div>
            <h3>Find & Add Friends</h3>
            <div class="small muted">Search SOPAN students by name, college, or referral code.</div>
          </div>
          ${!user ? '<button type="button" class="btn btn-sm" id="socSignInBtn">Sign in by Google</button>' : ''}
        </div>
        <div class="row mb-2">
          <input type="text" id="friendSearchIn" placeholder="Search by name, college, or SOPAN-XXXX code..." style="flex:1" />
          <button type="button" class="btn btn-sm" id="friendSearchBtn">Search</button>
        </div>
        ${socialSearchResults.length ? socialSearchResults.map((u) => `
          <div class="social-card">
            <div class="row" style="gap:10px">
              <div class="avatar-ring frame-fr-1" style="width:36px;height:36px">${renderAvatarInner(u.avatar_photo)}</div>
              <div>
                <strong>${esc(u.nickname || 'Aspirant')}</strong>
                <span class="badge sky-soft mono">Lv.${u.level || 1}</span>
                <span class="badge">${esc(u.exam_name || 'Exam')}</span>
                <div class="small muted">${esc(u.college_name || `${u.district || ''}, ${u.state || ''}`)} · ${Number(u.xp || 500).toLocaleString()} Elo</div>
              </div>
            </div>
            <button type="button" class="btn btn-sm" data-add-friend="${esc(u.user_id)}" data-add-fname="${esc(u.nickname || 'Friend')}">+ Add Friend</button>
          </div>
        `).join('') : ''}
      </div>

      ${incomingFs.length ? `
        <div class="panel">
          <h3>Incoming Friend Requests (${incomingFs.length})</h3>
          ${incomingFs.map((f) => `
            <div class="social-card mt-1">
              <div><strong>${esc(f.requester_name)}</strong><div class="small muted">Sent you a friend request</div></div>
              <div class="row" style="gap:6px">
                <button type="button" class="btn btn-sm" data-acc-fr="${esc(f.id)}">Accept ✓</button>
                <button type="button" class="btn btn-bleed btn-sm" data-dec-fr="${esc(f.id)}">Decline</button>
              </div>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <div class="panel">
        <div class="panel-header">
          <h3>My Friends (${friendsList.length})</h3>
          ${outgoingFs.length ? `<span class="badge">${outgoingFs.length} Pending Sent</span>` : ''}
        </div>
        ${friendsList.length ? friendsList.map((fr) => `
          <div class="social-card">
            <div class="row" style="gap:10px">
              <div class="avatar-ring frame-fr-1" style="width:38px;height:38px">${renderAvatarInner(fr.avatarPhoto)}</div>
              <div>
                <strong>${esc(fr.name)}</strong>
                <span class="badge sky-soft mono">Lv.${fr.level}</span>
                <span class="badge">${esc(fr.exam)}</span>
                <div class="small muted">${fr.elo.toLocaleString()} Elo · ${fr.streak}d streak · Co-op ${fr.coopStreak}d · ${fmtHrs(fr.studySec)}</div>
              </div>
            </div>
            <div class="row" style="gap:6px">
              <button type="button" class="btn btn-secondary btn-sm" data-inspect-fr="${esc(fr.userId)}">Stats</button>
              <button type="button" class="btn btn-sm" data-quick-chal="${esc(fr.userId)}" data-quick-cname="${esc(fr.name)}">⚔ Challenge</button>
              <button type="button" class="btn btn-bleed btn-sm" data-rm-fr="${esc(fr.friendshipId)}" title="Remove friend">✕</button>
            </div>
          </div>
        `).join('') : '<p class="small muted">No friends connected yet. Search by name/code above or share your invite link in the Referrals tab!</p>'}
      </div>
    `;
  } else if (activeSocialTab === 'challenges') {
    tabBodyHtml = `
      <div class="panel">
        <div class="panel-header">
          <div><h3>Create Direct Peer Challenge (1v1)</h3><div class="small muted">Challenge a friend to a head-to-head daily target for bonus Coins & XP.</div></div>
        </div>
        <div class="grid-3 mb-2">
          <label class="field">Opponent
            <select id="chalOppSel">
              ${friendsList.length
                ? friendsList.map((f) => `<option value="${esc(f.userId)}" data-oname="${esc(f.name)}">${esc(f.name)} (${esc(f.exam)})</option>`).join('')
                : `<option value="__solo__" data-oname="Self Benchmark">Add a friend or run Solo Benchmark Duel</option>`}
            </select>
          </label>
          <label class="field">Challenge Type
            <select id="chalTypeSel">
              <option value="questions">Questions Solved Today</option>
              <option value="focus_min">Minutes Studied Today</option>
              <option value="accuracy">Accuracy % Today</option>
            </select>
          </label>
          <label class="field">Target Value
            <input type="number" id="chalTargetIn" min="5" max="300" value="25" />
          </label>
        </div>
        <button type="button" class="btn" id="sendChalBtn">⚔ Send Challenge (+80 Coins Prize)</button>
      </div>

      <div class="panel">
        <h3>Active & Pending Challenges (${allChallenges.length})</h3>
        ${allChallenges.length ? allChallenges.map((c) => {
          const isMine = c.challenger_id === myUid || !c.isCloud;
          const myProg = computeMyChallengeMetric(c.challenge_type);
          const oppProg = isMine ? Number(c.opponent_progress || 0) : Number(c.challenger_progress || 0);
          const oppName = isMine ? c.opponent_name : c.challenger_name;
          const pctMe = Math.min(100, Math.round((myProg / Math.max(1, c.target_value)) * 100));
          const pctOpp = Math.min(100, Math.round((oppProg / Math.max(1, c.target_value)) * 100));
          const canClaim = c.status === 'active' && myProg >= c.target_value;
          return `
            <div class="stat-card mb-1">
              <div class="row space-between">
                <div>
                  <strong>⚔ ${esc(c.title)}</strong>
                  <span class="badge ${c.status === 'completed' ? 'sky' : c.status === 'pending' ? 'bleed' : 'sky-soft'}">${esc(c.status.toUpperCase())}</span>
                  <div class="small muted">vs <strong>${esc(oppName)}</strong> · Prize: +${c.reward_coins || 80} Coins</div>
                </div>
                <div class="row" style="gap:6px">
                  ${c.status === 'pending' && !isMine ? `
                    <button type="button" class="btn btn-sm" data-acc-chal="${esc(c.id)}">Accept ⚔</button>
                    <button type="button" class="btn btn-bleed btn-sm" data-dec-chal="${esc(c.id)}">Decline</button>
                  ` : ''}
                  ${c.status === 'active' ? `<button type="button" class="btn btn-secondary btn-sm" data-sync-chal="${esc(c.id)}" data-chal-cloud="${c.isCloud ? '1' : '0'}">Update Score</button>` : ''}
                  ${canClaim ? `<button type="button" class="btn btn-sm" data-win-chal="${esc(c.id)}" data-chal-cloud="${c.isCloud ? '1' : '0'}">Claim Win +${c.reward_coins || 80}C</button>` : ''}
                </div>
              </div>
              <div class="grid-2 mt-1">
                <div>
                  <div class="row space-between small"><span>You</span><span class="mono">${myProg}/${c.target_value}</span></div>
                  <div class="progress-bar"><span style="width:${pctMe}%"></span></div>
                </div>
                <div>
                  <div class="row space-between small"><span>${esc(oppName)}</span><span class="mono">${oppProg}/${c.target_value}</span></div>
                  <div class="progress-bar"><span style="width:${pctOpp}%"></span></div>
                </div>
              </div>
            </div>
          `;
        }).join('') : '<p class="small muted mt-1">No challenges yet. Send a 1v1 challenge above!</p>'}
      </div>
    `;
  } else if (activeSocialTab === 'coop') {
    tabBodyHtml = `
      <div class="panel">
        <div class="panel-header">
          <div>
            <h3>Cooperative Study Streaks & Shared Goals</h3>
            <div class="small muted">Study together with friends to maintain duo streaks and hit combined weekly study goals.</div>
          </div>
          <span class="badge sky-soft mono">Your Streak: ${myStreak}d · Week: ${fmtHrs(wk.weekSec)}</span>
        </div>

        ${friendsList.length ? friendsList.map((fr) => {
          const combinedSec = wk.weekSec + Math.round((fr.studySec || 0) * 0.15);
          const targetSec = fr.coopGoalTargetSec || 36000;
          const pct = Math.min(100, Math.round((combinedSec / targetSec) * 100));
          const claimKey = `coop-wk-${fr.friendshipId}-${currentWeekKey()}`;
          const alreadyClaimed = Boolean(state.awardedXpIds[claimKey]);
          return `
            <div class="stat-card mb-2">
              <div class="row space-between">
                <div>
                  <strong>🤝 Duo with ${esc(fr.name)}</strong>
                  <span class="badge sky-soft mono">Co-op Streak: ${fr.coopStreak}d</span>
                  <div class="small muted mt-1">Shared Goal: <strong>${esc(fr.coopGoalTitle)}</strong> (${fmtHrs(combinedSec)} / ${fmtHrs(targetSec)})</div>
                </div>
                <button type="button" class="btn btn-sm ${alreadyClaimed ? 'btn-secondary' : ''}" data-claim-coop="${esc(claimKey)}" ${(pct < 100 || alreadyClaimed) ? 'disabled' : ''}>
                  ${alreadyClaimed ? 'Claimed ✓' : pct >= 100 ? 'Claim +120C' : `${pct}%`}
                </button>
              </div>
              <div class="progress-bar mt-1"><span style="width:${pct}%"></span></div>
            </div>
          `;
        }).join('') : '<p class="small muted">Connect with at least 1 friend to activate live Duo Co-op Streaks, or add a Custom Co-op Goal below.</p>'}

        <div class="stat-card mt-2">
          <div class="small mb-1"><strong>+ Add Shared Study Group Goal</strong></div>
          <div class="grid-3">
            <input type="text" id="coopTitleIn" placeholder="e.g. Weekend 12h Physics Sprint" />
            <input type="text" id="coopPartnerIn" placeholder="Partner / Study Group name" />
            <input type="number" id="coopHrsIn" min="1" max="200" value="10" placeholder="Target hours" />
          </div>
          <button type="button" class="btn btn-sm mt-1" id="addCoopGoalBtn">Create Co-op Goal</button>
        </div>

        ${coopGoals.length ? coopGoals.map((g) => {
          const progSec = wk.weekSec + (g.partnerSec || 0);
          const targetSec = (g.targetHours || 10) * 3600;
          const pct = Math.min(100, Math.round((progSec / targetSec) * 100));
          return `
            <div class="stat-card mt-1">
              <div class="row space-between">
                <div class="small"><strong>${esc(g.title)}</strong> with ${esc(g.partner)} · <span class="mono">${fmtHrs(progSec)} / ${fmtHrs(targetSec)}</span></div>
                <div class="row" style="gap:6px">
                  <button type="button" class="btn btn-secondary btn-sm" data-add-p-hr="${esc(g.id)}">+1h Partner</button>
                  <button type="button" class="btn btn-sm" data-claim-local-coop="${esc(g.id)}" ${(pct < 100 || g.claimed) ? 'disabled' : ''}>${g.claimed ? 'Done ✓' : 'Claim +100C'}</button>
                </div>
              </div>
              <div class="progress-bar mt-1"><span style="width:${pct}%"></span></div>
            </div>
          `;
        }).join('') : ''}
      </div>
    `;
  } else {
    const myCode = state.profile.referralCode || generateReferralCode(state.profile.name);
    const refUrl = getShareInviteUrl();
    const refs = state.social?.referralsCount || 0;
    tabBodyHtml = `
      <div class="panel">
        <div class="panel-header">
          <div>
            <h3>Referral Rewards</h3>
            <div class="small muted">Invite study partners — you earn <strong>+150 Coins, +15 Elo & +100 Lvl XP</strong> per friend, and they get <strong>+100 Bonus Coins</strong>!</div>
          </div>
          <span class="badge sky-soft mono">${refs} Friends Joined</span>
        </div>

        <div class="ref-code-box mb-2">
          <div>
            <div class="small muted">Your Personal Referral Code</div>
            <div class="mono" style="font-size:20px;font-weight:800;color:var(--sky)">${esc(myCode)}</div>
          </div>
          <div class="row" style="gap:7px">
            <button type="button" class="btn btn-sm" id="copyRefCodeBtn">Copy Code</button>
            <button type="button" class="btn btn-secondary btn-sm" id="shareRefLinkBtn">Share Invite Link</button>
          </div>
        </div>

        <div class="stat-card mb-2">
          <div class="small muted mb-1">Shareable Invite Link</div>
          <input type="text" readonly value="${esc(refUrl)}" onclick="this.select()" />
        </div>

        <div class="stat-card">
          <div class="small mb-1"><strong>Have a Friend's Referral Code?</strong> ${state.profile.referredBy ? `<span class="badge sky-soft">Redeemed: ${esc(state.profile.referredBy)}</span>` : ''}</div>
          ${state.profile.referredBy
            ? '<div class="small muted">You have already claimed your referral welcome bonus.</div>'
            : `<div class="row">
                 <input type="text" id="redeemRefIn" value="${esc(pendingRefCodeFromUrl)}" placeholder="Enter code e.g. SOPAN-AB12CD" style="flex:1" />
                 <button type="button" class="btn btn-sm" id="redeemRefBtn">Claim +100 Coins</button>
               </div>`}
        </div>
      </div>
    `;
  }

  el.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <div>
          <h2>Friends, Challenges & Co-op</h2>
          <div class="small muted">Connect with friends, run 1v1 challenges, build cooperative streaks, and earn referral rewards.</div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="socRefreshBtn">↻ Refresh</button>
      </div>
      <div class="row" style="gap:6px">
        <button type="button" class="btn btn-sm ${activeSocialTab === 'friends' ? '' : 'btn-secondary'}" data-soc-tab="friends">Friends (${friendsList.length}${incomingFs.length ? ` · ${incomingFs.length} new` : ''})</button>
        <button type="button" class="btn btn-sm ${activeSocialTab === 'challenges' ? '' : 'btn-secondary'}" data-soc-tab="challenges">⚔ Peer Challenges (${allChallenges.filter((c) => c.status !== 'declined').length})</button>
        <button type="button" class="btn btn-sm ${activeSocialTab === 'coop' ? '' : 'btn-secondary'}" data-soc-tab="coop">🤝 Co-op Streaks & Goals</button>
        <button type="button" class="btn btn-sm ${activeSocialTab === 'referrals' ? '' : 'btn-secondary'}" data-soc-tab="referrals">🎁 Referrals</button>
      </div>
    </div>
    ${tabBodyHtml}
  `;

  el.querySelector('#socRefreshBtn').onclick = () => { playSound('click'); refreshSocialData(true); showToast('Refreshed social hub.'); };
  el.querySelectorAll('[data-soc-tab]').forEach((b) => { b.onclick = () => { playSound('click'); activeSocialTab = b.dataset.socTab; renderSocialTab(el); }; });

  const sIn = el.querySelector('#socSignInBtn');
  if (sIn) sIn.onclick = () => syncManager.signInWithGoogle().catch((e) => showToast(e.message));

  if (activeSocialTab === 'friends') {
    const runSearch = async () => {
      const q = el.querySelector('#friendSearchIn').value.trim();
      if (!q) return showToast('Type a name, college, or referral code.');
      socialSearchResults = await syncManager.searchProfiles(q);
      if (!socialSearchResults.length) showToast('No matching SOPAN users found.');
      renderSocialTab(el);
    };
    el.querySelector('#friendSearchBtn').onclick = runSearch;
    el.querySelector('#friendSearchIn').onkeydown = (e) => { if (e.key === 'Enter') runSearch(); };

    el.querySelectorAll('[data-add-friend]').forEach((b) => {
      b.onclick = async () => {
        try {
          await syncManager.sendFriendRequest(b.dataset.addFriend, state.profile.name, b.dataset.addFname);
          playSound('tick'); showToast(`Friend request sent to ${b.dataset.addFname}!`);
          refreshSocialData(true);
        } catch (err) { showToast(err.message); }
      };
    });
    el.querySelectorAll('[data-acc-fr]').forEach((b) => {
      b.onclick = async () => {
        await syncManager.respondFriendRequest(b.dataset.accFr, 'accepted');
        playSound('triumph'); showToast('Friend request accepted!'); refreshSocialData(true);
      };
    });
    el.querySelectorAll('[data-dec-fr]').forEach((b) => {
      b.onclick = async () => {
        await syncManager.respondFriendRequest(b.dataset.decFr, 'declined');
        playSound('click'); refreshSocialData(true);
      };
    });
    el.querySelectorAll('[data-rm-fr]').forEach((b) => {
      b.onclick = async () => {
        if (!confirm('Remove this friend?')) return;
        await syncManager.removeFriendship(b.dataset.rmFr);
        playSound('click'); refreshSocialData(true);
      };
    });
    el.querySelectorAll('[data-inspect-fr]').forEach((b) => {
      b.onclick = () => {
        const fr = friendsList.find((x) => x.userId === b.dataset.inspectFr);
        if (!fr) return;
        const rp = fr.rawProfile || {};
        openProfileShowcase({
          isMe: false,
          target: {
            id: fr.userId, name: fr.name, collegeName: fr.collegeName, exam: fr.exam,
            state: rp.state || 'India', district: rp.district || 'General',
            elo: fr.elo, level: fr.level, playerXp: Number(rp.player_xp || 0),
            studySec: fr.studySec, streak: fr.streak, chaptersDone: rp.stats_summary?.chaptersDone ?? null,
            banner: rp.active_banner || 'bn-1', frame: 'fr-1', crest: 'cr-1', cardStyle: 'cs-1',
            title: rp.rank_name || 'Aspirant', bio: '', avatarPhoto: fr.avatarPhoto,
            statsSummary: rp.stats_summary || {}, isBot: false
          }
        });
      };
    });
    el.querySelectorAll('[data-quick-chal]').forEach((b) => {
      b.onclick = () => { playSound('click'); activeSocialTab = 'challenges'; renderSocialTab(el); };
    });
  } else if (activeSocialTab === 'challenges') {
    el.querySelector('#sendChalBtn').onclick = async () => {
      const sel = el.querySelector('#chalOppSel');
      const oppId = sel.value;
      const oppName = sel.options[sel.selectedIndex]?.dataset?.oname || 'Friend';
      const type = el.querySelector('#chalTypeSel').value;
      const targetVal = Math.max(5, Number(el.querySelector('#chalTargetIn').value) || 25);
      const labelMap = { questions: `Solve ${targetVal} Questions Today`, focus_min: `Study ${targetVal} Minutes Today`, accuracy: `Hit ${targetVal}% Accuracy Today` };
      const title = labelMap[type] || `Reach ${targetVal}`;

      if (oppId === '__solo__' || !user) {
        state.social.challenges.unshift({
          id: uid('lch'), challenger_id: myUid, opponent_id: '__solo__',
          challenger_name: state.profile.name || 'You', opponent_name: 'Daily Benchmark',
          challenge_type: type, title, target_value: targetVal,
          challenger_progress: computeMyChallengeMetric(type), opponent_progress: Math.round(targetVal * 0.75),
          reward_coins: 80, status: 'active', createdAt: new Date().toISOString()
        });
        playSound('tick'); await commitState(); renderSocialTab(el); showToast('Challenge launched!');
        return;
      }
      try {
        await syncManager.createPeerChallenge({ opponentId: oppId, opponentName: oppName, myName: state.profile.name, type, title, targetValue: targetVal, rewardCoins: 80 });
        playSound('tick'); showToast(`Challenge sent to ${oppName}!`); refreshSocialData(true);
      } catch (err) { showToast(err.message); }
    };

    el.querySelectorAll('[data-acc-chal]').forEach((b) => {
      b.onclick = async () => {
        await syncManager.updateChallengeRow(b.dataset.accChal, { status: 'active' });
        playSound('triumph'); showToast('Challenge accepted! Game on.'); refreshSocialData(true);
      };
    });
    el.querySelectorAll('[data-dec-chal]').forEach((b) => {
      b.onclick = async () => {
        await syncManager.updateChallengeRow(b.dataset.decChal, { status: 'declined' });
        playSound('click'); refreshSocialData(true);
      };
    });
    el.querySelectorAll('[data-sync-chal]').forEach((b) => {
      b.onclick = async () => {
        const isCloud = b.dataset.chalCloud === '1';
        const cid = b.dataset.syncChal;
        const c = allChallenges.find((x) => x.id === cid);
        if (!c) return;
        const val = computeMyChallengeMetric(c.challenge_type);
        if (isCloud) {
          const patch = c.challenger_id === myUid ? { challenger_progress: val } : { opponent_progress: val };
          await syncManager.updateChallengeRow(cid, patch);
          refreshSocialData(true);
        } else {
          const loc = state.social.challenges.find((x) => x.id === cid);
          if (loc) loc.challenger_progress = val;
          commitState(); renderSocialTab(el);
        }
        playSound('tick'); showToast(`Updated challenge score: ${val}/${c.target_value}`);
      };
    });
    el.querySelectorAll('[data-win-chal]').forEach((b) => {
      b.onclick = async () => {
        const isCloud = b.dataset.chalCloud === '1';
        const cid = b.dataset.winChal;
        const c = allChallenges.find((x) => x.id === cid);
        if (!c || c.status === 'completed') return;
        if (isCloud) {
          await syncManager.updateChallengeRow(cid, { status: 'completed' });
          refreshSocialData(true);
        } else {
          const loc = state.social.challenges.find((x) => x.id === cid);
          if (loc) loc.status = 'completed';
        }
        awardPerformance(12, c.reward_coins || 80, `Challenge Won: ${c.title}`, b, true, `chal-win-${cid}`);
        commitState({ immediatePush: true }); renderSocialTab(el);
      };
    });
  } else if (activeSocialTab === 'coop') {
    el.querySelectorAll('[data-claim-coop]').forEach((b) => {
      b.onclick = () => {
        awardPerformance(15, 120, 'Co-op Weekly Goal Complete!', b, true, b.dataset.claimCoop);
        commitState({ immediatePush: true }); renderSocialTab(el);
      };
    });
    el.querySelector('#addCoopGoalBtn').onclick = () => {
      const title = el.querySelector('#coopTitleIn').value.trim();
      const partner = el.querySelector('#coopPartnerIn').value.trim() || 'Study Buddy';
      const hrs = Math.max(1, Number(el.querySelector('#coopHrsIn').value) || 10);
      if (!title) return showToast('Enter a shared goal title.');
      state.social.coopGoals.unshift({ id: uid('cg'), title, partner, targetHours: hrs, partnerSec: 0, claimed: false, createdAt: new Date().toISOString() });
      playSound('tick'); commitState(); renderSocialTab(el);
    };
    el.querySelectorAll('[data-add-p-hr]').forEach((b) => {
      b.onclick = () => {
        const g = state.social.coopGoals.find((x) => x.id === b.dataset.addPHr);
        if (g) { g.partnerSec = (g.partnerSec || 0) + 3600; playSound('click'); commitState(); renderSocialTab(el); }
      };
    });
    el.querySelectorAll('[data-claim-local-coop]').forEach((b) => {
      b.onclick = () => {
        const g = state.social.coopGoals.find((x) => x.id === b.dataset.claimLocalCoop);
        if (g && !g.claimed) {
          g.claimed = true;
          awardPerformance(10, 100, `Co-op Goal Achieved: ${g.title}`, b, true);
          commitState({ immediatePush: true }); renderSocialTab(el);
        }
      };
    });
  } else {
    el.querySelector('#copyRefCodeBtn').onclick = async () => {
      try { await navigator.clipboard.writeText(state.profile.referralCode); showToast('Referral code copied!'); }
      catch { prompt('Copy your referral code:', state.profile.referralCode); }
    };
    el.querySelector('#shareRefLinkBtn').onclick = shareSopanWithFriends;
    const redBtn = el.querySelector('#redeemRefBtn');
    if (redBtn) redBtn.onclick = async () => {
      const code = el.querySelector('#redeemRefIn').value.trim().toUpperCase();
      if (!code) return showToast('Enter a referral code.');
      if (code === state.profile.referralCode) return showToast('You cannot redeem your own referral code.');
      try {
        if (user) await syncManager.redeemReferralCode(code, state.profile.name);
        state.profile.referredBy = code;
        pendingRefCodeFromUrl = '';
        awardPerformance(10, 100, `Referral Code ${code} Redeemed!`, redBtn, true, `ref-redeem-${code}`, false, 80);
        await commitState({ immediatePush: true }); renderSocialTab(el);
      } catch (err) { showToast(err.message); }
    };
  }
}

// ================= 9. EXPANDED 108-ITEM STORE (8 Categories incl. Exam Themes & Card Styles + Permanent Ownership) =================
function renderStore(el) {
  const items = STORE_ITEMS.filter((x) => x.cat === activeStoreCat).sort((a, b) => a.price - b.price);
  if (!Array.isArray(state.store.owned)) state.store.owned = ['et-1', 'bn-1', 'cs-1', 'fr-1', 'cr-1', 'tl-1', 'sd-1'];

  el.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <div>
          <h2>SOPAN Store (${STORE_ITEMS.length} Items)</h2>
          <div class="small muted">Earn Exam Goal Themes, Profile Card Styles, Banners, Frames, Crests, Titles, Sound Packs & Boosters. Purchased items unlock permanently.</div>
        </div>
        <div class="row">
          <span class="badge sky-soft mono" style="font-size:13px">${state.coins.toLocaleString()} Coins</span>
          <button type="button" class="btn btn-sm" id="earnCoinsBtn">Earn Coins →</button>
        </div>
      </div>

      <div class="store-tabs">
        ${STORE_CATEGORIES.map((cat) => `<button type="button" class="btn btn-sm ${activeStoreCat === cat ? '' : 'btn-secondary'}" data-store-cat="${esc(cat)}">${esc(cat)}</button>`).join('')}
      </div>

      <div class="grid-3">
        ${items.map((item) => {
          const isPermanentCat = item.cat !== 'Boosters';
          const owned = isPermanentCat && (item.price === 0 || state.store.owned.includes(item.id));
          const equipped =
            (item.cat === 'Exam Themes' && state.store.equippedExamTheme === item.val) ||
            (item.cat === 'Banners' && state.store.equippedBanner === item.val) ||
            (item.cat === 'Card Styles' && state.store.equippedCardStyle === item.val) ||
            (item.cat === 'Frames' && state.store.equippedFrame === item.val) ||
            (item.cat === 'Crests' && state.store.equippedCrest === item.val) ||
            (item.cat === 'Titles' && state.store.equippedTitle === item.val) ||
            (item.cat === 'Sound Packs' && state.store.equippedSound === item.val);

          let previewHtml = '';
          if (item.cat === 'Exam Themes') previewHtml = `<div class="store-preview" style="background:var(--sky-soft);color:var(--sky);font-size:12px">${esc(item.examTag || 'Goal')} · ${esc(item.name)}</div>`;
          else if (item.cat === 'Banners') previewHtml = `<div class="store-preview banner-${esc(item.val)}"><span class="small">${esc(item.name)}</span></div>`;
          else if (item.cat === 'Card Styles') previewHtml = `<div class="store-preview card-style-${esc(item.val)}" style="font-size:12px">${esc(item.name)}</div>`;
          else if (item.cat === 'Frames') previewHtml = `<div class="store-preview"><div class="avatar-ring frame-${esc(item.val)}" style="width:36px;height:36px">${SILHOUETTE_SVG}</div></div>`;
          else if (item.cat === 'Crests') previewHtml = `<div class="store-preview" style="color:var(--sky);font-size:18px">${esc(item.code)} · ${esc(item.name.split(' ')[0])}</div>`;
          else if (item.cat === 'Boosters') previewHtml = `<div class="store-preview" style="color:var(--sky);font-size:12.5px">${esc(item.tier.toUpperCase())}</div>`;
          else previewHtml = `<div class="store-preview" style="font-size:13px">${esc(item.val)}</div>`;

          const btnLabel = equipped ? 'Equipped ✓' : owned ? (item.price > 0 ? 'Owned · Equip' : 'Equip') : `Buy · ${item.price}`;

          return `
            <div class="store-card">
              <div>
                ${previewHtml}
                <div class="row space-between mt-1">
                  <strong class="small">${esc(item.name)}</strong>
                  <span class="badge ${owned && item.price > 0 ? 'sky-soft' : ''}">${owned && item.price > 0 ? 'Owned' : esc(item.tier)}</span>
                </div>
              </div>
              <button type="button" class="btn btn-sm ${equipped ? 'btn-secondary' : ''}" data-store-id="${item.id}" ${equipped ? 'disabled' : ''}>
                ${btnLabel}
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
    btn.onclick = async () => {
      const item = STORE_ITEMS.find((x) => x.id === btn.dataset.storeId);
      if (!item) return;
      const isPermanentCat = item.cat !== 'Boosters';
      const alreadyOwned = isPermanentCat && (item.price === 0 || state.store.owned.includes(item.id));

      if (!alreadyOwned) {
        if (state.coins < item.price) return showToast(`Need ${(item.price - state.coins).toLocaleString()} more Coins.`);
        state.coins -= item.price;
        if (item.cat === 'Boosters') {
          if (item.val === 'elo-15x') state.activeBoosters.elo15x = true;
          else if (item.val === 'coin-2x') state.activeBoosters.coin2x = true;
          else if (item.val === 'lvlxp-2x') state.activeBoosters.lvlXp2x = true;
          else if (item.val === 'dual-surge') { state.activeBoosters.elo15x = true; state.activeBoosters.coin2x = true; }
          else if (item.val === 'triple-boost') { state.activeBoosters.elo15x = true; state.activeBoosters.coin2x = true; state.activeBoosters.lvlXp2x = true; }
          else if (item.val === 'bounty-double') state.activeBoosters.bountyDouble = true;
          else if (item.val === 'elo-overdrive') state.activeBoosters.mock2x = true;
          else if (item.val === 'mock-coin-2x') state.activeBoosters.mockCoin2x = true;
          else if (item.val === 'lvlxp-pack-s') awardPerformance(0, 0, 'XP Capsule Opened', btn, true, null, false, 120);
          else if (item.val === 'lvlxp-pack-m') awardPerformance(0, 0, 'XP Vault Opened', btn, true, null, false, 320);
          else if (item.val === 'lvlxp-pack-l') awardPerformance(0, 0, 'Master XP Core Opened', btn, true, null, false, 750);
          else if (item.val === 'lvlxp-pack-xl') awardPerformance(0, 0, 'Legend XP Reactor Opened', btn, true, null, false, 1600);
          else if (item.val === 'coop-boost') awardPerformance(0, 0, 'Co-op Duo Bonus', btn, true, null, false, 100);
          else if (item.val === 'bounty-reroll') {
            const tk = todayKey();
            state.bounties[tk] = DAILY_QUEST_TEMPLATES.map((b) => ({ ...b, claimed: false }));
          }
          if (!item.val.startsWith('lvlxp-pack-') && item.val !== 'coop-boost') {
            celebrate(`${item.name} Active`, btn, true, 'coin');
            showToast(`${item.name} activated.`);
          }
        } else {
          if (!state.store.owned.includes(item.id)) state.store.owned.push(item.id);
          celebrate('Unlocked Permanently', btn, true, 'coin');
          showToast(`Purchased & equipped ${item.name}.`);
        }
      } else {
        playSound('tick');
      }

      if (item.cat === 'Exam Themes') state.store.equippedExamTheme = item.val;
      if (item.cat === 'Banners') state.store.equippedBanner = item.val;
      if (item.cat === 'Card Styles') state.store.equippedCardStyle = item.val;
      if (item.cat === 'Frames') state.store.equippedFrame = item.val;
      if (item.cat === 'Crests') state.store.equippedCrest = item.val;
      if (item.cat === 'Titles') state.store.equippedTitle = item.val;
      if (item.cat === 'Sound Packs') {
        state.store.equippedSound = item.val;
        syncAudioConfig();
        playSound('triumph');
      }
      await commitState({ immediatePush: true });
      renderStore(el);
    };
  });
}

// ================= 10. DETAILED STATISTICS (Daily, Today, Weekly Bar Chart, Focus Log & Chapter Breakdown) =================
function renderOverallStats(el) {
  const allQ = state.exercises.flatMap((e) => e.questions);
  const c = allQ.filter((q) => q.result === 'correct').length;
  const inc = allQ.filter((q) => q.result === 'incorrect').length;
  const acc = (c + inc) ? Math.round((c / (c + inc)) * 100) : 0;
  const activeChapters = getActiveSyllabusChapters();
  const doneCh = activeChapters.filter((ch) => getChapterStepState(ch.id).completed).length;
  const brk = getStudyTimeBreakdown();
  const wk = getTodayAndWeeklyStats();
  const maxDaySec = Math.max(60, ...wk.days.map((d) => d.sec));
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
    orderStats[ord].count++; orderStats[ord].total += Number(mk.score || 0);
  }

  const subjects = ['All', ...new Set(activeChapters.map((ch) => ch.subject))];
  const tableChapters = activeChapters.filter((ch) => statsSubjectFilter === 'All' || ch.subject === statsSubjectFilter);
  const recentFocus = (state.focusSessions || []).slice().reverse().slice(0, 12);

  el.innerHTML = `
    <!-- Daily & Weekly Study Hours Panel -->
    <div class="panel">
      <div class="panel-header">
        <div>
          <h2>Daily & Weekly Study Statistics</h2>
          <div class="small muted">Today's studied time, 7-day rolling breakdown, and daily averages.</div>
        </div>
        <span class="badge sky-soft mono">${wk.activeDaysCount}/7 Active Days</span>
      </div>

      <div class="grid-4 mb-2">
        <div class="stat-card">
          <div class="label">Today Studied</div>
          <div class="val" style="color:var(--sky)">${fmtHrs(wk.todaySec)}</div>
          <div class="sub">${wk.todayQs} Qs solved today</div>
        </div>
        <div class="stat-card">
          <div class="label">Weekly Total (7d)</div>
          <div class="val">${fmtHrs(wk.weekSec)}</div>
          <div class="sub">${wk.weekQs} Qs · ${wk.weekMocks} mocks</div>
        </div>
        <div class="stat-card">
          <div class="label">Daily Average</div>
          <div class="val">${fmtHrs(wk.dailyAvgSec)}</div>
          <div class="sub">Rolling 7-day pace</div>
        </div>
        <div class="stat-card">
          <div class="label">Best Day This Week</div>
          <div class="val" style="font-size:19px">${fmtHrs(wk.bestDay?.sec || 0)}</div>
          <div class="sub">${esc(wk.bestDay?.label || '—')} (${esc(wk.bestDay?.dateKey || '')})</div>
        </div>
      </div>

      <div class="week-bar-chart">
        ${wk.days.map((d) => {
          const pct = d.sec > 0 ? Math.max(8, Math.round((d.sec / maxDaySec) * 100)) : 0;
          return `
            <div class="week-bar-col ${d.isToday ? 'today' : ''}" title="${d.dateKey}: ${fmtHrs(d.sec)} · ${d.qs} Qs">
              <div class="week-bar-val">${d.sec > 0 ? fmtHrs(d.sec) : '0m'}</div>
              <div class="week-bar-track"><div class="week-bar-fill" style="height:${pct}%"></div></div>
              <div class="week-bar-lbl">${esc(d.label)}</div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <div class="panel">
      <div class="panel-header"><h3>Overall Lifetime Statistics</h3><span class="badge sky-soft">${doneCh} / ${activeChapters.length} Chapters Cleared</span></div>
      <div class="grid-4 mb-2">
        <div class="stat-card"><div class="label">Total Study Time</div><div class="val" style="color:var(--sky)">${fmtHrs(brk.totalSec)}</div></div>
        <div class="stat-card"><div class="label">Total Questions</div><div class="val">${allQ.length}</div><div class="sub">${c}C · ${inc}W</div></div>
        <div class="stat-card"><div class="label">Overall Accuracy</div><div class="val">${(c + inc) ? acc + '%' : '—'}</div></div>
        <div class="stat-card"><div class="label">Negative Bleed</div><div class="val" style="color:var(--bleed-text)">-${inc}</div></div>
      </div>

      <div class="grid-4 mb-2">
        <div class="stat-card"><div class="label">Lectures</div><div class="val" style="font-size:18px">${fmtHrs(brk.lecSec)}</div><div class="sub">${Object.keys(state.lectures).length} chapters</div></div>
        <div class="stat-card"><div class="label">Question Practice</div><div class="val" style="font-size:18px">${fmtHrs(brk.pracSec)}</div><div class="sub">${state.exercises.length} sessions</div></div>
        <div class="stat-card"><div class="label">Revision & Errors</div><div class="val" style="font-size:18px">${revDoneTotal}</div><div class="sub">${openMistakesTotal} open errors</div></div>
        <div class="stat-card"><div class="label">Mocks & Focus</div><div class="val" style="font-size:18px">${state.mockTests.length} Mocks</div><div class="sub">Best: ${bestMock ?? '—'} · Focus: ${fmtHrs(brk.manualSec)}</div></div>
      </div>

      ${Object.keys(orderStats).length ? `
        <div class="mb-2">
          <div class="small muted mb-1">Mock Subject-Order Averages:</div>
          <div class="row" style="gap:8px">
            ${Object.entries(orderStats).map(([ord, st]) => `<span class="badge sky-soft">${esc(ord)}: ${Math.round(st.total / st.count)} avg (${st.count})</span>`).join('')}
          </div>
        </div>
      ` : ''}

      <h3>45-Day Campaign Heatmap</h3>
      <div class="heatmap-grid">${hmCells}</div>
    </div>

    ${recentFocus.length ? `
      <div class="panel">
        <div class="panel-header"><h3>Recent Focus Timer Sessions</h3><button type="button" class="btn btn-secondary btn-sm" id="statsOpenTimerBtn">Open Focus Timer →</button></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Session Name / Topic</th><th>Date</th><th>Duration</th></tr></thead>
            <tbody>
              ${recentFocus.map((f) => {
                const dt = new Date(f.ts);
                return `<tr><td><strong>${esc(f.label || 'Deep Focus Session')}</strong></td><td class="small muted">${dt.toLocaleDateString()} · ${dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td><td class="mono" style="color:var(--sky);font-weight:700">${fmtHrs(f.sec)}</td></tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : ''}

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
                  <td class="mono">${st.completed ? '<span style="color:var(--sky)">Done</span>' : `${st.steps.filter(Boolean).length}/7`}</td>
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

  const ot = el.querySelector('#statsOpenTimerBtn');
  if (ot) ot.onclick = () => setView('timer');
  el.querySelectorAll('[data-stat-sub]').forEach((b) => {
    b.onclick = () => { playSound('click'); statsSubjectFilter = b.dataset.statSub; renderOverallStats(el); };
  });
}


// ================= 11. SETTINGS (7 Website Themes, Share with Friends, Sync, Reset/Undo, Delete, Formal About AFTER Delete) =================
function renderSettings(el) {
  const user = syncManager.user;
  const cd = getCountdownInfo();
  const isSynced = syncManager.status === 'synced';
  const curTheme = state.settings?.theme || 'light';

  el.innerHTML = `
    <div class="panel">
      <div class="panel-header"><h2>Settings & Preferences</h2><span class="badge sky-soft">SOPAN v13 Complete</span></div>

      <div class="grid-2 mb-2">
        <div class="stat-card">
          <div class="label">Google Account & 3-Way Cloud Sync</div>
          <div style="font-weight:750;margin:6px 0">${user ? esc(user.email) : 'Not signed in (Local Mode)'}</div>
          <div class="small muted mb-2">
            ${user
              ? (syncManager.lastError && syncManager.status === 'failed'
                  ? `Sync issue: ${esc(syncManager.lastError)}`
                  : 'Automatic 3-way sync preserves work across phone & laptop.')
              : 'Sign in with Google to back up progress and sync across devices.'}
          </div>
          <div class="row">
            ${user
              ? `<button type="button" class="btn btn-sm ${isSynced ? 'btn-secondary' : ''}" id="setSyncNowBtn" ${isSynced ? 'disabled' : ''}>${isSynced ? 'Synced ✓' : 'Sync Now'}</button>
                 <button type="button" class="btn btn-secondary btn-sm" id="setSignOutBtn">Sign Out</button>`
              : `<button type="button" class="btn btn-sm" id="setGoogleLoginBtn">Sign in by Google</button>`}
          </div>
        </div>

        <div class="stat-card">
          <div class="label">Exam, Profile & Batch Settings</div>
          <div style="font-weight:750;margin:6px 0">${esc(state.profile.examName)} · ${esc(state.profile.stageLabel || '')}</div>
          <div class="small muted mb-2">Prep End: <strong>${esc(cd.prepStr)}</strong> (${cd.prepDays}d) · Exam: <strong>${esc(cd.examStr)}</strong> (${cd.examDays}d)</div>
          <div class="row" style="gap:7px">
            <button type="button" class="btn btn-secondary btn-sm" id="setEditProfBtn">Edit Profile & Batch</button>
            <button type="button" class="btn btn-sm" id="setEditPatBtn">Edit Mock & Marking Pattern</button>
          </div>
        </div>
      </div>

      <!-- 7 Switchable Website Themes -->
      <div class="stat-card mb-2">
        <div class="row space-between mb-1">
          <span class="label">Website Theme Options (7 Palettes)</span>
          <span class="small muted">Exam Goal Wallpapers available in Store</span>
        </div>
        <div class="theme-card-grid">
          ${WEBSITE_THEMES.map((th) => `
            <button type="button" class="theme-card-btn ${curTheme === th.id ? 'active' : ''}" data-pick-theme="${th.id}">
              <div class="theme-swatches">
                <span style="background:${th.swatches[0]}"></span>
                <span style="background:${th.swatches[1]}"></span>
              </div>
              <div class="small"><strong>${esc(th.name)}</strong></div>
              <div style="font-size:11px;color:var(--muted)">${esc(th.desc)}</div>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="grid-2">
        <div class="stat-card">
          <div class="label">Audio & Sound Pack</div>
          <div style="font-weight:700;margin:5px 0">${esc(state.store.equippedSound)}</div>
          <button type="button" class="btn btn-sm ${state.settings.soundEnabled !== false ? '' : 'btn-secondary'}" id="setSoundToggleBtn">
            ${state.settings.soundEnabled !== false ? 'Sound Effects: ON' : 'Sound Effects: MUTED'}
          </button>
        </div>

        <!-- Share SOPAN with Friends -->
        <div class="stat-card">
          <div class="label">Share SOPAN with Friends</div>
          <div style="font-weight:700;margin:5px 0">Referral Code: <span class="mono" style="color:var(--sky)">${esc(state.profile.referralCode || '')}</span></div>
          <div class="row" style="gap:6px">
            <button type="button" class="btn btn-sm" id="setShareFriendsBtn">Share Invite Link</button>
            <button type="button" class="btn btn-secondary btn-sm" id="setCopyLinkBtn">Copy Link</button>
            <button type="button" class="btn btn-secondary btn-sm" id="setWaShareBtn">WhatsApp</button>
          </div>
        </div>
      </div>
    </div>

    <div class="panel">
      <h3>Backup, Reset & Undo Data</h3>
      <p class="small muted">Export/import your JSON backup anytime. Both Local and Cloud resets automatically save an Undo snapshot first so you can recover immediately.</p>
      <div class="row mt-1" style="gap:8px">
        <button type="button" class="btn btn-sm" id="setExportBtn">Export Data (JSON)</button>
        <label class="btn btn-secondary btn-sm" style="cursor:pointer">Import Data (JSON)<input type="file" id="setImportIn" accept=".json" hidden /></label>
      </div>
      <div class="row mt-2" style="gap:8px">
        <button type="button" class="btn btn-bleed btn-sm" id="setResetLocalBtn">Reset Local Data</button>
        <button type="button" class="btn btn-secondary btn-sm" id="setUndoLocalBtn">↺ Undo Local Data</button>
        ${user ? `
          <button type="button" class="btn btn-bleed btn-sm" id="setResetCloudBtn">Reset Cloud Data</button>
          <button type="button" class="btn btn-secondary btn-sm" id="setUndoCloudBtn">↺ Undo Cloud Data</button>
        ` : ''}
      </div>
    </div>

    <div class="panel">
      <h3>Report Bug / Contact</h3>
      <p class="small muted">Send bug reports, feature requests, or exam syllabus suggestions directly to the creator.</p>
      <div class="grid-2 mb-1">
        <label class="field">Category
          <select id="fbCatSel">
            <option>Report a Bug</option>
            <option>Suggestion / Idea</option>
            <option>Request Exam / Chapters</option>
            <option>Contact Creator</option>
          </select>
        </label>
        <div class="field" style="justify-content:flex-end">
          <button type="button" class="btn btn-sm" id="setSendFbBtn">Send Message →</button>
        </div>
      </div>
      <label class="field">Message
        <textarea id="fbMsgArea" rows="3" placeholder="Describe the issue or idea clearly..."></textarea>
      </label>
    </div>

    ${user ? `
      <div class="panel">
        <div class="row space-between">
          <div>
            <strong>Permanently Delete Account</strong>
            <div class="small muted mt-1">Permanently removes your Google Auth login, cloud profile, synced progress, and local device data.</div>
          </div>
          <button type="button" class="btn btn-bleed btn-sm" id="setDeleteAccountBtn">Permanently Delete Account</button>
        </div>
      </div>
    ` : ''}

    <!-- Formal & Attractive About SOPAN Section (Positioned strictly AFTER Permanently Delete Account) -->
    <div class="panel about-creator-panel about-formal-card">
      <div class="about-creator-content">
        <div class="about-formal-badge">SOPAN · Academic Performance Platform</div>
        <h2 style="margin:0 0 8px">About SOPAN</h2>
        <p class="small" style="max-width:680px">
          <strong>SOPAN</strong> (meaning <em>steps of ascent</em>) is an independent, offline-first study performance platform engineered to bring measurable discipline, adaptive FSRS spaced repetition, distraction-free time tracking, and healthy peer accountability to students preparing for board, university, and competitive examinations across India.
        </p>
        <div class="about-meta-grid">
          <div class="about-meta-item">
            <div class="label">Founder & Creator</div>
            <div style="font-weight:750;margin-top:2px">Bichitra Das <span class="muted small">(baDON)</span></div>
            <div class="small muted">Conceived, designed & engineered</div>
          </div>
          <div class="about-meta-item">
            <div class="label">Architecture & Privacy</div>
            <div style="font-weight:750;margin-top:2px">Local-First · Row-Level Security</div>
            <div class="small muted">Private cloud progress & public stats</div>
          </div>
          <div class="about-meta-item">
            <div class="label">Platform Edition</div>
            <div style="font-weight:750;margin-top:2px">SOPAN v13 Complete</div>
            <div class="small muted">Installable PWA · Zero-cost access</div>
          </div>
        </div>
      </div>
    </div>
  `;

  const loginBtn = el.querySelector('#setGoogleLoginBtn');
  if (loginBtn) loginBtn.onclick = () => syncManager.signInWithGoogle().catch((e) => showToast(e.message));

  const syncBtn = el.querySelector('#setSyncNowBtn');
  if (syncBtn) syncBtn.onclick = async () => {
    syncBtn.disabled = true; syncBtn.textContent = 'Syncing...';
    await syncManager.autoSync(state, false);
    renderSettings(el);
  };

  const outBtn = el.querySelector('#setSignOutBtn');
  if (outBtn) outBtn.onclick = async () => { await syncManager.signOut(); renderSettings(el); showToast('Signed out.'); };

  el.querySelector('#setEditProfBtn').onclick = () => openProfileEditor();
  el.querySelector('#setEditPatBtn').onclick = () => openExamPatternModal(() => renderSettings(el));

  el.querySelectorAll('[data-pick-theme]').forEach((b) => {
    b.onclick = () => {
      playSound('click');
      state.settings.theme = b.dataset.pickTheme;
      commitState(); renderSettings(el);
    };
  });

  el.querySelector('#setSoundToggleBtn').onclick = () => {
    state.settings.soundEnabled = state.settings.soundEnabled === false;
    syncAudioConfig(); if (state.settings.soundEnabled) playSound('tick');
    commitState(); renderSettings(el);
  };

  el.querySelector('#setShareFriendsBtn').onclick = shareSopanWithFriends;
  el.querySelector('#setCopyLinkBtn').onclick = async () => {
    const url = getShareInviteUrl();
    try { await navigator.clipboard.writeText(url); showToast('Invite link copied!'); }
    catch { prompt('Copy invite link:', url); }
  };
  el.querySelector('#setWaShareBtn').onclick = () => {
    const url = getShareInviteUrl();
    const msg = `Join me on SOPAN Study Engine! Use my referral code ${state.profile.referralCode} for +100 Bonus Coins: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  };

  el.querySelector('#setExportBtn').onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `sopan-backup-${todayKey()}.json`; a.click();
    showToast('Backup JSON exported.');
  };
  el.querySelector('#setImportIn').onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try {
      await saveLocalUndoSnapshot(state);
      state = mergeWithDefaults(JSON.parse(await f.text()));
      await commitState({ immediatePush: true }); renderAll(); showToast('Backup restored (Undo available).');
    } catch { showToast('Invalid JSON backup file.'); }
  };

  el.querySelector('#setResetLocalBtn').onclick = async () => {
    if (!confirm('Reset local data on this device? An Undo snapshot will be saved automatically so you can restore it if needed.')) return;
    await saveLocalUndoSnapshot(state);
    const keepName = state.profile.name, keepPhoto = state.profile.avatarPhoto;
    await clearLocalState(true);
    state = createFreshState();
    state.profile.name = keepName; state.profile.avatarPhoto = keepPhoto; state.profile.onboarded = true;
    await saveLocalState(state); renderAll();
    showToast('Local data reset. Use "Undo Local Data" anytime to restore.');
  };

  el.querySelector('#setUndoLocalBtn').onclick = async () => {
    const snap = await loadLocalUndoSnapshot();
    if (!snap) return showToast('No local undo snapshot available.');
    state = mergeWithDefaults(snap);
    await commitState({ immediatePush: true }); renderAll();
    showToast('Local data restored from Undo snapshot!');
  };

  const resetCloudBtn = el.querySelector('#setResetCloudBtn');
  if (resetCloudBtn) resetCloudBtn.onclick = async () => {
    if (!confirm('Reset your cloud progress? A cloud Undo snapshot will be saved automatically first.')) return;
    try {
      await saveLocalUndoSnapshot(state);
      const fresh = await syncManager.resetCloudData(state);
      state = mergeWithDefaults(fresh);
      await saveLocalState(state); renderAll();
      showToast('Cloud data reset. Use "Undo Cloud Data" anytime to restore.');
    } catch (err) { showToast(err.message); }
  };

  const undoCloudBtn = el.querySelector('#setUndoCloudBtn');
  if (undoCloudBtn) undoCloudBtn.onclick = async () => {
    try {
      const restored = await syncManager.undoCloudData();
      state = mergeWithDefaults(restored);
      await saveLocalState(state); renderAll();
      showToast('Cloud data restored from Undo snapshot!');
    } catch (err) { showToast(err.message); }
  };

  el.querySelector('#setSendFbBtn').onclick = async () => {
    const msg = el.querySelector('#fbMsgArea').value.trim();
    const cat = el.querySelector('#fbCatSel').value;
    if (!msg) return showToast('Write a message first.');
    try {
      await syncManager.submitFeedback({ senderName: state.profile.name || 'Aspirant', examName: state.profile.examName, category: cat, message: msg });
      el.querySelector('#fbMsgArea').value = '';
      playSound('tick'); showToast('Message sent. Thank you!');
    } catch (err) { showToast(err.message); }
  };

  const delAccBtn = el.querySelector('#setDeleteAccountBtn');
  if (delAccBtn) delAccBtn.onclick = async () => {
    const typed = prompt('Permanently delete your SOPAN account, Google Auth record, and all synced data?\nType DELETE to confirm:');
    if (typed !== 'DELETE') return showToast('Deletion cancelled.');
    delAccBtn.disabled = true; delAccBtn.textContent = 'Deleting...';
    const res = await syncManager.deleteAccountData();
    await clearLocalState(false);
    if (!res.authDeleted) {
      alert('Your SOPAN database records and local data were deleted. Deploy the included delete-account Edge Function in Supabase to also remove the Auth user record.');
    }
    location.reload();
  };
}

// ================= PROFILE SHOWCASE (Applies Store Card Style + Add Friend Button + Clear [BOT] Tag + Stats) =================
function openProfileShowcase({ isMe = true, target = null, rankNum = null } = {}) {
  const modal = document.getElementById('profileModal');
  const body = document.getElementById('profileModalBody');
  modal.hidden = false;
  let activeTab = 'overview';

  const myLvl = getLevelInfo(state.playerXp || 0);
  const p = isMe ? {
    name: state.profile.name || 'Aspirant',
    collegeName: state.profile.collegeName || '',
    exam: state.profile.examName,
    attemptLabel: [state.profile.stageLabel, state.profile.attemptLabel].filter(Boolean).join(' · '),
    state: state.profile.state,
    district: state.profile.district,
    elo: state.xp,
    coins: state.coins,
    level: myLvl.level,
    playerXp: myLvl.playerXp,
    studySec: getStudyTimeBreakdown().totalSec,
    streak: computeStreak(),
    chaptersDone: getActiveSyllabusChapters().filter((c) => getChapterStepState(c.id).completed).length,
    totalChapters: getActiveSyllabusChapters().length,
    banner: state.store.equippedBanner || 'bn-1',
    frame: state.store.equippedFrame || 'fr-1',
    crest: state.store.equippedCrest || 'cr-1',
    cardStyle: state.store.equippedCardStyle || 'cs-1',
    title: state.store.equippedTitle || 'Initiate',
    bio: state.profile.bio || '',
    avatarPhoto: state.profile.avatarPhoto || '',
    statsSummary: computePublicStatsSummary(state),
    isBot: false
  } : target;

  // Apply custom Store Card Style directly to the Profile Modal Card!
  body.className = `modal-card card-style-${p.cardStyle || 'cs-1'}`;

  const lg = getLeagueInfo(p.elo);
  const lvlInfo = getLevelInfo(p.playerXp || Math.pow(Math.max(0, (p.level || 1) - 1), 2) * 45);
  const crestObj = getCrestItem(p.crest);
  const st = p.statsSummary || {};

  const drawModal = () => {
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
              <span class="badge sky mono">Lv. ${lvlInfo.level}</span>
              ${!isMe ? (p.isBot ? '<span class="badge bot-tag">[BOT]</span>' : '<span class="badge user">REAL USER</span>') : ''}
            </div>
            <div class="row mt-1" style="gap:6px">
              <span class="badge">${esc(p.title || 'Initiate')}</span>
              <span class="badge mono">${esc(crestObj.code)} · ${esc(crestObj.name)}</span>
              ${rankNum ? `<span class="badge sky-soft mono">Rank #${rankNum}</span>` : ''}
            </div>
            <div class="small muted mt-1">${esc(p.exam)}${p.attemptLabel ? ` · ${esc(p.attemptLabel)}` : ''}</div>
            ${p.collegeName ? `<div class="small" style="font-weight:600;margin-top:2px">🎓 ${esc(p.collegeName)}</div>` : ''}
            <div class="small muted">${esc(p.district)}, ${esc(p.state)}</div>
          </div>
        </div>
        ${p.bio ? `<p class="small mt-2 mb-0">${esc(p.bio)}</p>` : ''}
      </div>

      <div class="row space-between mb-2" style="gap:6px">
        <div class="row" style="gap:6px">
          <button type="button" class="btn btn-sm ${activeTab === 'overview' ? '' : 'btn-secondary'}" id="profTabOver">Profile Overview</button>
          <button type="button" class="btn btn-sm ${activeTab === 'stats' ? '' : 'btn-secondary'}" id="profTabStats">Study Statistics</button>
        </div>
        ${(!isMe && !p.isBot && syncManager.user) ? `<button type="button" class="btn btn-sm" id="profAddFriendBtn">+ Add Friend</button>` : ''}
      </div>

      ${activeTab === 'overview' ? `
        <div class="stat-card mb-2">
          <div class="row space-between">
            <div class="row" style="gap:10px">
              <span class="league-crest-svg">${lg.svg}</span>
              <div>
                <strong>${esc(lg.name)}</strong>
                <div class="small muted">${esc(lg.tier)} · Level ${lvlInfo.level}</div>
              </div>
            </div>
            <div class="mono" style="color:var(--sky);font-weight:800;font-size:18px">${p.elo.toLocaleString()} Elo</div>
          </div>
          <div class="progress-bar mt-1"><span style="width:${lvlInfo.pct}%"></span></div>
          <div class="small muted mt-1 mono">Level ${lvlInfo.level} Progress: ${lvlInfo.pct}% (${lvlInfo.needed} XP to Lv. ${lvlInfo.level + 1})</div>
        </div>

        <div class="grid-4">
          <div class="stat-card"><div class="label">Study Time</div><div class="val" style="font-size:16px">${fmtHrs(p.studySec)}</div></div>
          <div class="stat-card"><div class="label">Streak</div><div class="val" style="font-size:16px">${p.streak ?? 0}d</div></div>
          <div class="stat-card"><div class="label">Chapters</div><div class="val" style="font-size:16px">${p.chaptersDone ?? '—'}${p.totalChapters ? `/${p.totalChapters}` : ''}</div></div>
          <div class="stat-card"><div class="label">${isMe ? 'Coins' : 'Accuracy'}</div><div class="val" style="font-size:16px">${isMe ? p.coins.toLocaleString() : `${st.accuracy || 0}%`}</div></div>
        </div>
      ` : `
        <div class="grid-3 mb-2">
          <div class="stat-card"><div class="label">Total Questions</div><div class="val" style="font-size:18px">${(st.totalQ || 0).toLocaleString()}</div></div>
          <div class="stat-card"><div class="label">Accuracy</div><div class="val" style="font-size:18px;color:var(--sky)">${st.accuracy || 0}%</div></div>
          <div class="stat-card"><div class="label">Best Mock</div><div class="val" style="font-size:18px">${st.bestMock ?? '—'}</div><div class="sub">${st.mocksCount || 0} mocks</div></div>
        </div>
        <div class="grid-4">
          <div class="stat-card"><div class="label">Lectures</div><div class="val" style="font-size:15px">${fmtHrs(st.lecSec || 0)}</div></div>
          <div class="stat-card"><div class="label">Practice</div><div class="val" style="font-size:15px">${fmtHrs(st.pracSec || 0)}</div></div>
          <div class="stat-card"><div class="label">Mocks</div><div class="val" style="font-size:15px">${fmtHrs(st.mockSec || 0)}</div></div>
          <div class="stat-card"><div class="label">Focus</div><div class="val" style="font-size:15px">${fmtHrs(st.focusSec || 0)}</div></div>
        </div>
      `}
    `;

    body.querySelector('#closeShowcaseBtn').onclick = () => { modal.hidden = true; body.className = 'modal-card'; };
    const editBtn = body.querySelector('#editProfileIconBtn');
    if (editBtn) editBtn.onclick = () => { playSound('click'); body.className = 'modal-card'; openProfileEditor(); };
    body.querySelector('#profTabOver').onclick = () => { playSound('click'); activeTab = 'overview'; drawModal(); };
    body.querySelector('#profTabStats').onclick = () => { playSound('click'); activeTab = 'stats'; drawModal(); };
    const addFrBtn = body.querySelector('#profAddFriendBtn');
    if (addFrBtn) addFrBtn.onclick = async () => {
      try {
        await syncManager.sendFriendRequest(p.id, state.profile.name, p.name);
        addFrBtn.disabled = true; addFrBtn.textContent = 'Request Sent ✓';
        playSound('tick'); showToast(`Friend request sent to ${p.name}!`);
      } catch (err) { showToast(err.message); }
    };
  };
  drawModal();
}

// ================= PROFILE EDITOR (Full Name, College Name, Live-Draft Preservation, Ordered Exam Cards, All Indian States & Districts) =================
function openProfileEditor() {
  const modal = document.getElementById('profileModal');
  const body = document.getElementById('profileModalBody');
  modal.hidden = false;

  // ALL fields kept in live draft variables so clicking any chip/dropdown NEVER resets Name/College/Bio!
  let tempName = state.profile.name || '';
  let tempCollege = state.profile.collegeName || '';
  let tempBio = state.profile.bio || '';
  let tempSubjects = [...(state.profile.subjects || ['Physics', 'Chemistry', 'Mathematics'])];
  let tempExamId = getExamById(state.profile.examId || 'jee-main').id;
  let tempCustomExam = state.profile.examName || '';
  let tempExamCat = 'All';
  let tempExamSearch = '';
  let tempStage = state.profile.stageLabel || 'Dropper';
  let tempAttempt = state.profile.attemptLabel || 'Jan 2027';
  let tempPrepEnd = state.profile.prepEndDate || '2027-01-10';
  let tempExamDate = state.profile.targetDate || '2027-01-20';
  let tempState = INDIAN_STATES.includes(state.profile.state) ? state.profile.state : 'Tripura';
  let tempDistrict = state.profile.district || getDistrictsForState(tempState)[0];
  let tempBatchSize = state.settings.defaultBatchSize || 15;
  let tempPaceSec = state.settings.defaultCountdownSec || 144;
  let tempPhoto = state.profile.avatarPhoto || '';

  const renderEdit = (focusId = null) => {
    const curExam = getExamById(tempExamId);
    const districts = getDistrictsForState(tempState);
    const isCustomDist = tempDistrict && !districts.includes(tempDistrict);

    body.innerHTML = `
      <div class="panel-header">
        <h2>Edit Profile & Study Defaults</h2>
        <button type="button" class="btn btn-secondary btn-sm" id="backToShowcaseBtn">← Back</button>
      </div>

      <div class="row mb-2" style="gap:14px">
        <div class="avatar-ring lg frame-${esc(state.store.equippedFrame || 'fr-1')}">${renderAvatarInner(tempPhoto)}</div>
        <div style="flex:1">
          <div class="row" style="gap:8px">
            <label class="btn btn-sm" style="cursor:pointer">Add / Upload Photo<input type="file" id="profPhotoIn" accept="image/*" hidden /></label>
            ${tempPhoto ? '<button type="button" class="btn btn-secondary btn-sm" id="removePhotoBtn">Remove</button>' : ''}
          </div>
          <div class="small muted mt-1">Auto-filled from Google when available, or upload your own photo anytime.</div>
        </div>
      </div>

      <div class="grid-2 mb-1">
        <label class="field">Full Name<input type="text" id="profName" value="${esc(tempName)}" placeholder="Enter your full name" /></label>
        <label class="field">College / School Name<input type="text" id="profCollege" value="${esc(tempCollege)}" placeholder="e.g. NIT Agartala / DPS / Self-Study" /></label>
      </div>

      <label class="field mb-2">Bio / Goal Note<input type="text" id="profBio" value="${esc(tempBio)}" placeholder="Short target or status..." /></label>

      ${renderExamPickerBlock({ selectedExamId: tempExamId, activeCatTab: tempExamCat, searchText: tempExamSearch })}

      <div id="customExamBox" class="mb-1" ${tempExamId === 'other' ? '' : 'hidden'}>
        <label class="field">Custom Exam Name<input type="text" id="profCustomExam" value="${esc(tempCustomExam)}" placeholder="Enter exam name..." /></label>
      </div>

      <div class="mb-2">
        <div class="row space-between mb-1">
          <span class="small muted"><strong>Subjects</strong> ${curExam.fixedSubjects ? '(Official default loaded)' : '(Customize for your exam)'}</span>
        </div>
        <div class="row mb-1" style="gap:6px">
          ${tempSubjects.map((s, i) => `<span class="badge sky-soft">${esc(s)} <button type="button" data-rm-subj="${i}" style="background:none;border:none;color:inherit;cursor:pointer;padding:0 2px">✕</button></span>`).join('')}
        </div>
        <div class="row">
          <input type="text" id="subjSearchIn" list="masterSubjList" placeholder="Search & add subject..." style="flex:1" />
          <datalist id="masterSubjList">${MASTER_SUBJECTS.map((s) => `<option value="${esc(s)}">`).join('')}</datalist>
          <button type="button" class="btn btn-secondary btn-sm" id="addSubjBtn">+ Add</button>
        </div>
      </div>

      <div class="mb-1">
        <span class="small muted">Candidate Stage:</span>
        <div class="preset-grid">
          ${STAGE_PRESETS.map((st) => `<button type="button" class="preset-chip ${tempStage === st ? 'active' : ''}" data-pick-stage="${esc(st)}">${esc(st)}</button>`).join('')}
        </div>
      </div>

      <div class="mb-1">
        <span class="small muted">Attempt Session:</span>
        <div class="preset-grid">
          ${ATTEMPT_PRESETS.map((ap) => `<button type="button" class="preset-chip ${tempAttempt === ap.label ? 'active' : ''}" data-pick-att="${ap.id}">${esc(ap.label)}</button>`).join('')}
        </div>
      </div>

      <div class="grid-2 mb-1">
        <label class="field">Last Prep Date (Finish Syllabus)<input type="date" id="profPrepEnd" value="${esc(tempPrepEnd)}" /></label>
        <label class="field">Final Exam Date (After PYQ Sprint)<input type="date" id="profDate" value="${esc(tempExamDate)}" /></label>
      </div>

      <div class="grid-2 mb-1">
        <label class="field">Practice Batch Size (Default Qs)<input type="number" id="profBatchIn" min="5" max="150" value="${tempBatchSize}" /></label>
        <label class="field">Practice Pace (Sec / Q)<input type="number" id="profPaceIn" min="20" max="600" value="${tempPaceSec}" /></label>
      </div>

      <div class="grid-2 mb-2">
        <label class="field">State / Union Territory
          <select id="profState">${INDIAN_STATES.map((s) => `<option value="${esc(s)}" ${tempState === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
        </label>
        <label class="field">District
          <select id="profDistSel">
            ${districts.map((d) => `<option value="${esc(d)}" ${tempDistrict === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}
            <option value="__other__" ${isCustomDist ? 'selected' : ''}>Other (Type manually)</option>
          </select>
          ${isCustomDist ? `<input type="text" id="profDistCustom" class="mt-1" value="${esc(tempDistrict)}" placeholder="Type district name..." />` : ''}
        </label>
      </div>

      <button type="button" class="btn btn-lg" id="saveProfBtn" style="width:100%">Save Profile</button>
    `;

    // Live input listeners preserve typed values across any re-render!
    body.querySelector('#profName').oninput = (e) => { tempName = e.target.value; };
    body.querySelector('#profCollege').oninput = (e) => { tempCollege = e.target.value; };
    body.querySelector('#profBio').oninput = (e) => { tempBio = e.target.value; };
    const ceIn = body.querySelector('#profCustomExam');
    if (ceIn) ceIn.oninput = (e) => { tempCustomExam = e.target.value; };
    body.querySelector('#profPrepEnd').onchange = (e) => { tempPrepEnd = e.target.value; };
    body.querySelector('#profDate').onchange = (e) => { tempExamDate = e.target.value; };
    body.querySelector('#profBatchIn').oninput = (e) => { tempBatchSize = Math.max(5, Math.min(150, Number(e.target.value) || 15)); };
    body.querySelector('#profPaceIn').oninput = (e) => { tempPaceSec = Math.max(20, Math.min(600, Number(e.target.value) || 144)); };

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

    // Exam Picker wiring
    const epSearch = body.querySelector('#examPickerSearch');
    if (epSearch) epSearch.oninput = (e) => { tempExamSearch = e.target.value; renderEdit('examPickerSearch'); };
    body.querySelectorAll('[data-exam-cat]').forEach((b) => {
      b.onclick = () => { playSound('click'); tempExamCat = b.dataset.examCat; renderEdit(); };
    });
    body.querySelectorAll('[data-exam-card]').forEach((b) => {
      b.onclick = () => {
        playSound('click');
        tempExamId = b.dataset.examCard;
        const ex = getExamById(tempExamId);
        if (ex && ex.subjects.length && tempExamId !== 'other') tempSubjects = [...ex.subjects];
        if (ex?.defaultPrepEnd) tempPrepEnd = ex.defaultPrepEnd;
        if (ex?.defaultEnd) tempExamDate = ex.defaultEnd;
        renderEdit();
      };
    });

    body.querySelectorAll('[data-pick-stage]').forEach((b) => { b.onclick = () => { playSound('click'); tempStage = b.dataset.pickStage; renderEdit(); }; });
    body.querySelectorAll('[data-pick-att]').forEach((b) => {
      b.onclick = () => {
        playSound('click');
        const ap = ATTEMPT_PRESETS.find((x) => x.id === b.dataset.pickAtt);
        if (ap) { tempAttempt = ap.label; tempPrepEnd = ap.prepEnd; tempExamDate = ap.examDate; }
        renderEdit();
      };
    });

    // Cascading State -> District wiring
    body.querySelector('#profState').onchange = (e) => {
      tempState = e.target.value;
      const dList = getDistrictsForState(tempState);
      tempDistrict = dList[0] || 'General';
      renderEdit();
    };
    body.querySelector('#profDistSel').onchange = (e) => {
      if (e.target.value === '__other__') { tempDistrict = ''; renderEdit('profDistCustom'); }
      else { tempDistrict = e.target.value; renderEdit(); }
    };
    const dcIn = body.querySelector('#profDistCustom');
    if (dcIn) dcIn.oninput = (e) => { tempDistrict = e.target.value; };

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

    body.querySelector('#saveProfBtn').onclick = async () => {
      const exObj = getExamById(tempExamId);
      state.profile.name = tempName.trim() || 'Aspirant';
      state.profile.collegeName = tempCollege.trim();
      state.profile.bio = tempBio.trim();
      state.profile.avatarPhoto = tempPhoto;
      const examChanged = state.profile.examId !== tempExamId;
      state.profile.examId = tempExamId;
      state.profile.examName = tempExamId === 'other' ? (tempCustomExam.trim() || 'Custom Exam') : exObj.name;
      state.profile.stageLabel = tempStage;
      state.profile.attemptLabel = tempAttempt;
      state.profile.prepEndDate = tempPrepEnd;
      state.profile.targetDate = tempExamDate;
      state.profile.state = tempState;
      state.profile.district = (tempDistrict || '').trim() || getDistrictsForState(tempState)[0] || 'General';
      state.profile.subjects = tempSubjects.length ? tempSubjects : ['General'];
      state.settings.defaultBatchSize = tempBatchSize;
      state.settings.defaultCountdownSec = tempPaceSec;
      if (examChanged) state.profile.examPattern = buildDefaultExamPattern(tempExamId, state.profile.subjects);
      state.profile.onboarded = true;
      const chapters = getChapters();
      if (chapters.length && !chapters.some((c) => c.id === state.activeChapterId)) {
        state.activeChapterId = chapters[0].id;
        state.activeStep = 0;
      }
      playSound('tick');
      await commitState({ immediatePush: true });
      renderAll();
      openProfileShowcase({ isMe: true });
      showToast('Profile saved.');
    };

    if (focusId) {
      const targetEl = body.querySelector(`#${focusId}`);
      if (targetEl) { targetEl.focus(); targetEl.selectionStart = targetEl.selectionEnd = targetEl.value.length; }
    }
  };
  renderEdit();
}

// ================= FIRST-TIME 3-STEP ONBOARDING (Live Draft Preservation + Ordered Exam Cards + Auto/Custom Subjects + All States/Districts) =================
function openOnboarding() {
  const ov = document.getElementById('onboardingOverlay');
  if (state.profile.onboarded) { ov.hidden = true; return; }
  ov.hidden = false;
  applyGoogleIdentityIfMissing();

  let step = syncManager.user ? 1 : 0;
  let draftName = state.profile.name || '';
  let draftCollege = state.profile.collegeName || '';
  let draftExamId = getExamById(state.profile.examId || 'jee-main').id;
  let draftCustomExam = '';
  let draftExamCat = 'All';
  let draftExamSearch = '';
  let draftStage = state.profile.stageLabel || 'Dropper';
  let draftAttempt = state.profile.attemptLabel || 'Jan 2027';
  let draftPrepEnd = state.profile.prepEndDate || '2027-01-10';
  let draftExamDate = state.profile.targetDate || '2027-01-20';
  let draftSubjects = [...(state.profile.subjects || ['Physics', 'Chemistry', 'Mathematics'])];
  let draftState = INDIAN_STATES.includes(state.profile.state) ? state.profile.state : 'Tripura';
  let draftDistrict = state.profile.district || getDistrictsForState(draftState)[0];
  let draftPhoto = state.profile.avatarPhoto || '';
  let draftStartChId = 'p1-phy-units';

  const draw = (focusId = null) => {
    if (step === 0) {
      ov.innerHTML = `
        <div class="overlay-card" style="text-align:center">
          <img src="./icon-192.png" alt="SOPAN" width="60" height="60" style="border-radius:14px;margin-bottom:10px" />
          <div><span class="badge sky-soft">WELCOME TO SOPAN</span></div>
          <h2 style="font-size:24px;margin:10px 0 6px">Sign in to Sync Your Progress</h2>
          <p class="small muted mb-2">Automatically imports your Google name & photo, syncs silently across phone and laptop, and connects you to the leaderboard.</p>
          <button type="button" class="btn btn-lg mb-2" id="obGoogleBtn" style="width:100%">Sign in by Google</button>
          <button type="button" class="btn btn-secondary" id="obGuestBtn" style="width:100%">Continue as Guest (Local Device)</button>
        </div>
      `;
      ov.querySelector('#obGoogleBtn').onclick = async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true; btn.textContent = 'Redirecting to Google...';
        try { await syncManager.signInWithGoogle(); }
        catch (err) { btn.disabled = false; btn.textContent = 'Sign in by Google'; showToast(err.message); }
      };
      ov.querySelector('#obGuestBtn').onclick = () => { playSound('click'); step = 1; draw(); };
    } else if (step === 1) {
      const curExam = getExamById(draftExamId);
      const districts = getDistrictsForState(draftState);
      const isCustomDist = draftDistrict && !districts.includes(draftDistrict);

      ov.innerHTML = `
        <div class="overlay-card" style="max-width:620px">
          <span class="badge sky">SOPAN SETUP · 1 OF 2</span>
          <h2 style="margin:10px 0 4px">Configure Your Exam Profile</h2>
          <p class="small muted mb-2">Enter your full name, optional photo & college, and pick your target exam.</p>

          <div class="row mb-2" style="gap:12px">
            <div class="avatar-ring lg frame-fr-1">${renderAvatarInner(draftPhoto)}</div>
            <div style="flex:1">
              <div class="grid-2 mb-1">
                <label class="field">Full Name<input type="text" id="obName" value="${esc(draftName)}" placeholder="e.g. Bichitra Das" /></label>
                <label class="field">College / School (Optional)<input type="text" id="obCollege" value="${esc(draftCollege)}" placeholder="e.g. NIT / DPS / Self-Study" /></label>
              </div>
              <div class="row" style="gap:8px">
                <label class="btn btn-secondary btn-sm" style="cursor:pointer">Add Photo<input type="file" id="obPhotoIn" accept="image/*" hidden /></label>
                ${draftPhoto ? '<button type="button" class="btn btn-secondary btn-sm" id="obRmPhotoBtn">Remove</button>' : ''}
              </div>
            </div>
          </div>

          ${renderExamPickerBlock({ selectedExamId: draftExamId, activeCatTab: draftExamCat, searchText: draftExamSearch })}

          <div id="obCustomWrap" class="mb-1" ${draftExamId === 'other' ? '' : 'hidden'}>
            <label class="field">Custom Exam Name<input type="text" id="obCustomName" value="${esc(draftCustomExam)}" placeholder="Enter your exam..." /></label>
          </div>

          ${!curExam.fixedSubjects ? `
            <div class="stat-card mb-2">
              <div class="small mb-1"><strong>Choose Your Subjects for ${esc(curExam.name)}</strong></div>
              <div class="row mb-1" style="gap:6px">
                ${draftSubjects.map((s, i) => `<span class="badge sky-soft">${esc(s)} <button type="button" data-ob-rm-sub="${i}" style="background:none;border:none;color:inherit;cursor:pointer;padding:0 2px">✕</button></span>`).join('')}
              </div>
              <div class="row">
                <input type="text" id="obSubjIn" list="obMasterSubjs" placeholder="Search & add subject..." style="flex:1" />
                <datalist id="obMasterSubjs">${MASTER_SUBJECTS.map((s) => `<option value="${esc(s)}">`).join('')}</datalist>
                <button type="button" class="btn btn-secondary btn-sm" id="obAddSubjBtn">+ Add</button>
              </div>
            </div>
          ` : `
            <div class="small muted mb-2">Default Subjects: ${draftSubjects.map((s) => `<span class="badge sky-soft">${esc(s)}</span>`).join(' ')}</div>
          `}

          <div class="mb-1">
            <span class="small muted">Stage:</span>
            <div class="preset-grid">
              ${STAGE_PRESETS.slice(0, 8).map((st) => `<button type="button" class="preset-chip ${draftStage === st ? 'active' : ''}" data-ob-stage="${esc(st)}">${esc(st)}</button>`).join('')}
            </div>
          </div>

          <div class="mb-1">
            <span class="small muted">Attempt (Auto-sets Last Prep Date & Exam Date):</span>
            <div class="preset-grid">
              ${ATTEMPT_PRESETS.slice(0, 6).map((ap) => `<button type="button" class="preset-chip ${draftAttempt === ap.label ? 'active' : ''}" data-ob-att="${ap.id}">${esc(ap.label)}</button>`).join('')}
            </div>
          </div>

          <div class="grid-2 mb-1">
            <label class="field">Last Prep Date (Finish Syllabus)<input type="date" id="obPrepEnd" value="${esc(draftPrepEnd)}" /></label>
            <label class="field">Final Exam Date (After PYQs)<input type="date" id="obDate" value="${esc(draftExamDate)}" /></label>
          </div>

          <div class="grid-2 mb-2">
            <label class="field">State / UT<select id="obState">${INDIAN_STATES.map((s) => `<option value="${esc(s)}" ${draftState === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
            <label class="field">District
              <select id="obDistSel">
                ${districts.map((d) => `<option value="${esc(d)}" ${draftDistrict === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}
                <option value="__other__" ${isCustomDist ? 'selected' : ''}>Other (Type manually)</option>
              </select>
              ${isCustomDist ? `<input type="text" id="obDistCustom" class="mt-1" value="${esc(draftDistrict)}" placeholder="Type district name..." />` : ''}
            </label>
          </div>

          <div class="row">
            ${!syncManager.user ? '<button type="button" class="btn btn-secondary" id="obBack0Btn">← Sign In</button>' : ''}
            <button type="button" class="btn btn-lg" id="obNextBtn" style="flex:1">Next: Choose Starting Chapter →</button>
          </div>
        </div>
      `;

      ov.querySelector('#obName').oninput = (e) => { draftName = e.target.value; };
      ov.querySelector('#obCollege').oninput = (e) => { draftCollege = e.target.value; };
      const cn = ov.querySelector('#obCustomName');
      if (cn) cn.oninput = (e) => { draftCustomExam = e.target.value; };

      const b0 = ov.querySelector('#obBack0Btn');
      if (b0) b0.onclick = () => { step = 0; draw(); };
      ov.querySelector('#obPhotoIn').onchange = (e) => {
        const f = e.target.files?.[0]; if (!f) return;
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas'); c.width = 180; c.height = 180;
          const size = Math.min(img.width, img.height);
          c.getContext('2d').drawImage(img, (img.width - size) / 2, (img.height - size) / 2, size, size, 0, 0, 180, 180);
          draftPhoto = c.toDataURL('image/jpeg', 0.78);
          draw();
        };
        img.src = URL.createObjectURL(f);
      };
      const rmBtn = ov.querySelector('#obRmPhotoBtn');
      if (rmBtn) rmBtn.onclick = () => { draftPhoto = ''; draw(); };

      const epSearch = ov.querySelector('#examPickerSearch');
      if (epSearch) epSearch.oninput = (e) => { draftExamSearch = e.target.value; draw('examPickerSearch'); };
      ov.querySelectorAll('[data-exam-cat]').forEach((b) => { b.onclick = () => { playSound('click'); draftExamCat = b.dataset.examCat; draw(); }; });
      ov.querySelectorAll('[data-exam-card]').forEach((b) => {
        b.onclick = () => {
          playSound('click');
          draftExamId = b.dataset.examCard;
          const ex = getExamById(draftExamId);
          draftSubjects = [...ex.subjects];
          if (ex.defaultPrepEnd) draftPrepEnd = ex.defaultPrepEnd;
          if (ex.defaultEnd) draftExamDate = ex.defaultEnd;
          draw();
        };
      });

      const addSubBtn = ov.querySelector('#obAddSubjBtn');
      if (addSubBtn) addSubBtn.onclick = () => {
        const v = ov.querySelector('#obSubjIn').value.trim();
        if (v && !draftSubjects.includes(v)) { draftSubjects.push(v); draw(); }
      };
      ov.querySelectorAll('[data-ob-rm-sub]').forEach((b) => {
        b.onclick = () => {
          if (draftSubjects.length <= 1) return showToast('Keep at least 1 subject.');
          draftSubjects.splice(+b.dataset.obRmSub, 1); draw();
        };
      });

      ov.querySelectorAll('[data-ob-stage]').forEach((b) => { b.onclick = () => { playSound('click'); draftStage = b.dataset.obStage; draw(); }; });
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
      ov.querySelector('#obState').onchange = (e) => {
        draftState = e.target.value;
        draftDistrict = getDistrictsForState(draftState)[0] || 'General';
        draw();
      };
      ov.querySelector('#obDistSel').onchange = (e) => {
        if (e.target.value === '__other__') { draftDistrict = ''; draw('obDistCustom'); }
        else { draftDistrict = e.target.value; draw(); }
      };
      const odc = ov.querySelector('#obDistCustom');
      if (odc) odc.oninput = (e) => { draftDistrict = e.target.value; };

      ov.querySelector('#obNextBtn').onclick = () => {
        const ex = getExamById(draftExamId);
        state.profile.name = draftName.trim() || 'Aspirant';
        state.profile.collegeName = draftCollege.trim();
        state.profile.avatarPhoto = draftPhoto;
        state.profile.examId = draftExamId;
        state.profile.examName = draftExamId === 'other' ? (draftCustomExam.trim() || 'Custom Exam') : ex.name;
        state.profile.stageLabel = draftStage;
        state.profile.attemptLabel = draftAttempt;
        state.profile.prepEndDate = draftPrepEnd;
        state.profile.targetDate = draftExamDate;
        state.profile.state = draftState;
        state.profile.district = (draftDistrict || '').trim() || getDistrictsForState(draftState)[0] || 'General';
        state.profile.subjects = draftSubjects.length ? draftSubjects : ['General'];
        state.profile.examPattern = buildDefaultExamPattern(draftExamId, state.profile.subjects);
        const list = getChapters();
        draftStartChId = list[0]?.id || 'p1-phy-units';
        playSound('click');
        step = 2; draw();
      };
    } else {
      const chapters = getChapters().filter((c) => c.priority !== 'JEE Main Deleted');
      ov.innerHTML = `
        <div class="overlay-card">
          <span class="badge sky">SOPAN SETUP · 2 OF 2</span>
          <h2 style="margin:10px 0 4px">Which Chapter Do You Want to Start With?</h2>
          <p class="small muted mb-2">Your selected chapter opens directly into the 7-step study pipeline.</p>
          <div style="max-height:310px;overflow-y:auto;margin-bottom:14px">
            ${chapters.slice(0, 30).map((c) => `
              <div class="chapter-row ${c.id === draftStartChId ? 'selected' : ''}" data-ob-ch="${c.id}">
                <div>
                  <strong>${esc(c.name)}</strong>
                  <div class="small muted">${esc(c.subject)} · ${esc(c.priority)}</div>
                </div>
                <span class="badge ${c.id === draftStartChId ? 'sky' : ''}">${c.id === draftStartChId ? 'Selected' : 'Pick'}</span>
              </div>
            `).join('')}
          </div>
          <div class="row">
            <button type="button" class="btn btn-secondary" id="obBackBtn">← Back</button>
            <button type="button" class="btn btn-lg" id="obLaunchBtn" style="flex:1">Start Chapter Pipeline →</button>
          </div>
        </div>
      `;
      ov.querySelectorAll('[data-ob-ch]').forEach((r) => { r.onclick = () => { playSound('click'); draftStartChId = r.dataset.obCh; draw(); }; });
      ov.querySelector('#obBackBtn').onclick = () => { step = 1; draw(); };
      ov.querySelector('#obLaunchBtn').onclick = async () => {
        state.profile.onboarded = true;
        state.activeChapterId = draftStartChId;
        state.activeStep = 0;
        state.chapterStartedAt[draftStartChId] = new Date().toISOString();
        ov.hidden = true;
        onboardingAdvanceFn = null;
        playSound('triumph');
        await commitState({ immediatePush: true });
        setView('workspace');
      };
    }

    if (focusId) {
      const targetEl = ov.querySelector(`#${focusId}`);
      if (targetEl) { targetEl.focus(); targetEl.selectionStart = targetEl.selectionEnd = targetEl.value.length; }
    }
  };

  onboardingAdvanceFn = (targetStep) => {
    applyGoogleIdentityIfMissing();
    if (!draftName && state.profile.name) draftName = state.profile.name;
    if (!draftPhoto && state.profile.avatarPhoto) draftPhoto = state.profile.avatarPhoto;
    if (step < targetStep) { step = targetStep; draw(); }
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


// ================= BOOTSTRAP (Hardened OAuth + Resume-Last-View + Referral URL Detection + Silent Auto-Sync) =================
async function init() {
  window.__SOPAN_BOOTED = true;

  document.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => setView(b.dataset.view); });
  document.getElementById('mobileMoreBtn').onclick = () => {
    const s = document.getElementById('mobileMoreSheet'); s.hidden = !s.hidden;
  };
  document.getElementById('hudChapterBtn').onclick = () => setView('chapters');
  document.getElementById('hudCoinsBtn').onclick = () => setView('store');
  document.getElementById('hudXpBtn').onclick = () => setView('leagues');
  document.getElementById('hudLevelBtn').onclick = () => { playSound('click'); openProfileShowcase({ isMe: true }); };
  document.getElementById('hudStreakBtn').onclick = () => { playSound('click'); showWeeklyStreakPopover(); };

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

  document.getElementById('pwaUpdateApplyBtn').onclick = () => {
    if (window.__SOPAN_WAITING_SW) window.__SOPAN_WAITING_SW.postMessage({ type: 'SKIP_WAITING' });
    else location.reload();
  };
  document.getElementById('pwaUpdateDismissBtn').onclick = () => {
    document.getElementById('pwaUpdateBanner').hidden = true;
  };

  const ov = document.getElementById('onboardingOverlay');

  try {
    state = await loadLocalState();
    applyTheme();
    syncAudioConfig();
    restoreFocusTimerFromRuntime();
    state.streakMeta.lastOpenDate = todayKey();
    await saveLocalState(state);

    const urlParams = new URLSearchParams(window.location.search);
    const refParam = (urlParams.get('ref') || '').trim().toUpperCase();
    if (refParam && refParam !== state.profile.referralCode && !state.profile.referredBy) {
      pendingRefCodeFromUrl = refParam;
      showToast(`Referral code ${refParam} detected! Claim +100 Coins in Friends → Referrals.`);
    }

    const valid = ['workspace', 'dashboard', 'chapters', 'practice', 'revision', 'mocks', 'timer', 'leagues', 'social', 'store', 'stats', 'settings'];
    const reqView = urlParams.get('view');
    const savedView = loadLastView() || state.lastView;
    currentView = valid.includes(reqView) ? reqView : (valid.includes(savedView) ? savedView : 'workspace');

    document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === currentView));
    renderAll();

    const isOAuthReturn = window.location.search.includes('code=') || window.location.hash.includes('access_token=');
    if (isOAuthReturn && ov) {
      ov.hidden = false;
      ov.innerHTML = `<div class="overlay-card" style="text-align:center"><span class="badge sky">GOOGLE SIGN-IN</span><h2 style="margin:12px 0 6px">Completing Sign-In...</h2><p class="small muted">Restoring your SOPAN profile and synced progress.</p></div>`;
    }

    await Promise.race([
      syncManager.init(() => state, () => computeStreak()),
      new Promise((resolve) => setTimeout(resolve, isOAuthReturn ? 7500 : 3500))
    ]);

    applyGoogleIdentityIfMissing();
    if (state.profile.onboarded) {
      if (ov) ov.hidden = true;
    } else {
      openOnboarding();
    }
    renderAll();
  } catch (err) {
    console.error('SOPAN boot error:', err);
    if (ov) ov.hidden = true;
    const vc = document.getElementById('viewContainer');
    if (vc) vc.innerHTML = `<section class="panel"><h2>Boot Error</h2><p class="small muted">${esc(err?.message || String(err))}</p><button class="btn mt-1" onclick="window.__SOPAN_RESET_CACHE()">Clear Cache & Reload</button></section>`;
  }

  window.addEventListener('online', () => { syncManager.autoSync(state, true); });
  window.addEventListener('offline', () => { syncManager.setStatus('pending', 'Offline'); });
  window.addEventListener('focus', () => {
    if (focusRunning) { syncFocusElapsedTicks(); requestScreenWakeLock(); }
    if (syncManager.user && navigator.onLine && !syncManager.hasPendingLocalWrite) syncManager.autoSync(state, true);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      if (focusRunning) { syncFocusElapsedTicks(); requestScreenWakeLock(); }
      if (syncManager.user && navigator.onLine && !syncManager.hasPendingLocalWrite) syncManager.autoSync(state, true);
      if (currentView === 'leagues') refreshOnlineLeaderboard();
      if (currentView === 'social') refreshSocialData(false);
    }
  });
}

init();
