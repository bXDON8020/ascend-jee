// SOPAN — Complete Multi-Exam Student Productivity & Performance Engine
import {
  EXAM_CATALOG, INDIAN_STATES, MARKING_SCHEMES, ACCENT_THEMES,
  STORE_BANNERS, STORE_BADGES, INSPIRATION_CARDS, AVATAR_CHOICES,
  AI_PACERS, EXERCISE_SOURCES, BOSS_TYPES, SUBJECT_ORDERS,
  INDEPENDENCE_LEVELS, MISTAKE_REASONS,
  getExamById, getLadderForExam, getChapterConcepts, getRotationQueueFromList
} from './data.js?v=6';
import {
  createFreshState, loadLocalState, saveLocalState, clearLocalState,
  mergeWithDefaults, getAllChaptersForState, restoreBackupJson
} from './storage.js?v=6';
import { CloudSyncManager } from './sync.js?v=6';
import { playSound, triggerCelebration } from './audio.js?v=6';

let state = createFreshState();
let currentView = 'dashboard';
let deferredInstallPrompt = null;
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();
let selectedCalDate = todayKey();
let appUnlocked = false;

// Live PYQ & Lecture timer memory
let activeSession = null;
let timerInterval = null;
let timerMinimized = false;
let qStartMs = 0;
let qPausedTotalMs = 0;
let qPauseStartMs = 0;
let qIsPaused = false;
let qSelectedIndep = '';
let qSelectedReasons = new Set();
let qReviewLater = false;
let qCombo = 0;
let batchCelebration = null;

// Lecture manual/focus timer
let lecTimerRunning = false;
let lecTimerPaused = false;
let lecTimerStartMs = 0;
let lecTimerPausedMs = 0;
let lecTimerPauseStart = 0;
let lecTimerInt = null;
let ytPlayer = null;
let ytPollInterval = null;
let lectureMobileTab = 'video';

// Night Recall, Momentum, Drift, Filters, Social caches
let nightRecallDeck = [];
let nightRecallIdx = 0;
let nightRecallFlipped = false;
let momentumBanner = null;
let hiddenSinceMs = 0;
let mapFilter = { search: '', subject: 'All', priority: 'All', syllabus: 'Current' };
let lbScope = 'overall';
let feedTab = 'all';
let cachedLeaderboard = [];
let cachedFeed = [];
let activeBattle = null;
let battleChannel = null;
let battleBotInt = null;
let commitmentActive = false;
let commitmentGoalText = '';
let lastShakeMs = 0;

// Onboarding wizard state
let obStep = 0;
let obSearch = '';
let obDraft = null;

const syncManager = new CloudSyncManager({
  onStatusChange: (status, msg) => updateSyncUI(status, msg),
  onAuthChange: () => renderTopBar(),
  onRemoteState: async (remote, isLive = false) => {
    state = mergeWithDefaults(remote);
    await saveLocalState(state);
    applyVisualSettings();
    renderAll();
    if (isLive) showToast('Cloud synced across devices.');
  }
});

// ================= HELPERS =================
function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysKey(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return todayKey(d);
}

function fmtTime(sec) {
  const neg = sec < 0;
  const s = Math.abs(Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const base = h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
    : `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return neg ? `-${base}` : base;
}

function esc(str = '') {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function uid(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(t._tid);
  t._tid = setTimeout(() => { t.hidden = true; }, 3500);
}

function soundOn() { return state.settings?.soundEnabled !== false; }

function getChapters() { return getAllChaptersForState(state); }

function getChapter(id) {
  const list = getChapters();
  return list.find((c) => c.id === id) || list[0] || { id: 'default-1', name: 'Core Chapter 1', subject: state.profile.subjects[0] || 'General', priority: 'Must Complete', syllabusStatus: 'Current', prereq: [] };
}

function getExam() { return getExamById(state.profile?.examId || 'jee-main'); }

function getRank(xp) {
  const ladder = getLadderForExam(state.profile?.examId || 'jee-main');
  let idx = 0;
  for (let i = 0; i < ladder.length; i++) if (xp >= ladder[i].minXp) idx = i;
  const cur = ladder[idx];
  const next = ladder[idx + 1] || { name: 'Summit Master', minXp: cur.minXp + 1000, badge: '👑' };
  const pct = Math.min(100, Math.round(((xp - cur.minXp) / Math.max(1, next.minXp - cur.minXp)) * 100));
  return { level: idx + 1, name: cur.name, badge: cur.badge, nextName: next.name, curMin: cur.minXp, nextMin: next.minXp, pct, ladder };
}

function getCampaignInfo() {
  const now = new Date();
  const startStr = state.profile?.prepStart || todayKey();
  const endStr = state.profile?.prepEnd || addDaysKey(60);
  const start = new Date(`${startStr}T00:00:00`);
  const end = new Date(`${endStr}T23:59:59`);
  const totalDays = Math.max(1, Math.round((end - start) / 86400000));
  if (now < start) {
    const untilStart = Math.ceil((start - now) / 86400000);
    return { status: 'upcoming', day: 0, totalDays, remaining: totalDays, label: `Starts in ${untilStart}d`, startStr, endStr };
  }
  const day = Math.min(totalDays, Math.max(1, Math.floor((now - start) / 86400000) + 1));
  const remaining = Math.max(0, Math.ceil((end - now) / 86400000));
  return { status: now > end ? 'completed' : 'active', day, totalDays, remaining, label: `${remaining}d left · Day ${day}/${totalDays}`, startStr, endStr };
}

function getPaceBadge(avgSec) {
  const target = getExam().paceSec || 120;
  if (!avgSec || avgSec <= 0) return { label: 'No pace data', cls: '' };
  if (avgSec <= target * 0.85) return { label: `Fast (${fmtTime(avgSec)}/Q vs ${fmtTime(target)} target)`, cls: 'must' };
  if (avgSec <= target) return { label: `On Exam Pace (${fmtTime(avgSec)}/Q)`, cls: 'next' };
  if (avgSec <= target * 1.28) return { label: `Slightly Slow (${fmtTime(avgSec)}/Q)`, cls: 'warn' };
  return { label: `Slow (${fmtTime(avgSec)}/Q vs ${fmtTime(target)} target)`, cls: 'deleted' };
}

function awardXpOnce(xpId, amount, reason = '', anchorEl = null, big = false) {
  if (amount <= 0 || state.awardedXpIds[xpId]) return 0;
  const oldLevel = getRank(state.xp).level;
  state.awardedXpIds[xpId] = { amount, at: new Date().toISOString() };
  const streak = computeStreak();
  const mult = Math.min(1.25, 1 + Math.min(streak, 5) * 0.05);
  const finalAmt = Math.round(amount * mult);
  const coinsGained = Math.max(1, Math.round(finalAmt * 0.5));
  state.xp += finalAmt;
  state.coins = (state.coins || 0) + coinsGained;

  const newRank = getRank(state.xp);
  if (newRank.level > oldLevel) {
    triggerCelebration(`LEVEL UP! ${newRank.badge} ${newRank.name}`, null, true, soundOn(), 'levelup');
    showToast(`🎉 Promoted to ${newRank.name}! +${coinsGained} Coins`);
  } else {
    triggerCelebration(`+${finalAmt} XP · +${coinsGained}🪙`, anchorEl, big, soundOn(), big ? 'triumph' : 'coin');
    if (reason) showToast(`+${finalAmt} XP · +${coinsGained} Coins · ${reason}`);
  }
  checkAchievements();
  return finalAmt;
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
  let streak = 0;
  const d = new Date();
  if (!days.has(todayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(todayKey(d))) { streak++; d.setDate(d.getDate() - 1); }
  return streak;
}

function updateStreakShields() {
  const s = computeStreak();
  state.streakMeta = state.streakMeta || { shields: 0, lastShieldDayCount: 0, shieldUsedDates: [] };
  const milestones = Math.floor(s / 3);
  if (milestones > (state.streakMeta.lastShieldDayCount || 0)) {
    const gained = milestones - (state.streakMeta.lastShieldDayCount || 0);
    state.streakMeta.shields = Math.min(5, (state.streakMeta.shields || 0) + gained);
    state.streakMeta.lastShieldDayCount = milestones;
    triggerCelebration('🛡️ Streak Shield!', null, true, soundOn(), 'streak');
    showToast(`🛡️ 3-Day Cycle Locked! +${gained} Streak Shield earned.`);
  }
}

function checkAchievements() {
  const unlock = (id, title, desc, icon) => {
    if (state.achievements.some((a) => a.id === id)) return;
    state.achievements.push({ id, title, desc, icon, unlockedAt: new Date().toISOString() });
    state.coins = (state.coins || 0) + 25;
    showToast(`🏆 3D Achievement Unlocked: ${title} (+25 Coins)`);
  };
  if (Object.values(state.lectures).some((l) => l.checkpoints?.some((c) => c.done))) unlock('first-cp', 'First Checkpoint', 'Completed your first lecture checkpoint.', '🎬');
  const totalQ = state.exercises.reduce((s, e) => s + e.questions.length, 0);
  if (totalQ >= 15) unlock('batch-15', 'First Sprint Cleared', 'Recorded 15+ practice questions.', '⚔️');
  if (totalQ >= 100) unlock('century-q', 'Century Warrior', 'Recorded 100+ practice questions.', '💯');
  if (state.bosses.some((b) => b.accuracy >= 80)) unlock('boss-slayer', 'Boss Conqueror', 'Scored 80%+ in a Boss Challenge.', '👑');
  if (state.mockTests.length >= 1) unlock('first-mock', 'Exam Arena', 'Logged your first Mock Test.', '📝');
  if (computeStreak() >= 3) unlock('streak-3', '3-Day Iron Cycle', 'Completed a full 3-day consistency cycle.', '🔥');
}

async function commitState() {
  await saveLocalState(state);
  const rank = getRank(state.xp);
  syncManager.schedulePush(state, rank.name, computeStreak());
  renderTopBar();
}

function setMomentum(title, subtitle, actions = []) { momentumBanner = { title, subtitle, actions }; }
function renderMomentumHtml() {
  if (!momentumBanner) return '';
  return `
    <div class="momentum-banner">
      <div class="row space-between">
        <div>
          <div style="font-weight:750;font-size:15px">🎉 ${esc(momentumBanner.title)}</div>
          <div class="small muted mt-1">${esc(momentumBanner.subtitle)}</div>
        </div>
        <div class="row">
          ${momentumBanner.actions.map((a, i) => `<button class="btn ${i === 0 ? '' : 'btn-secondary'} btn-sm" data-mom-act="${i}">${esc(a.label)}</button>`).join('')}
          <button class="btn btn-secondary btn-sm" id="dismissMomBtn">✕</button>
        </div>
      </div>
    </div>
  `;
}
function bindMomentumHandlers(el) {
  if (!momentumBanner) return;
  const dis = el.querySelector('#dismissMomBtn');
  if (dis) dis.onclick = () => { momentumBanner = null; renderView(); };
  el.querySelectorAll('[data-mom-act]').forEach((btn) => {
    btn.onclick = () => {
      const act = momentumBanner?.actions?.[+btn.dataset.momAct];
      momentumBanner = null;
      if (act?.fn) act.fn();
    };
  });
}

// ================= ANALYTICS & DYNAMIC PACE =================
function computeChapterMetrics(chapterId) {
  const lec = state.lectures[chapterId];
  const lecTotal = lec?.totalSec || 0;
  const lecDone = (lec?.checkpoints || []).filter((c) => c.done).reduce((s, c) => s + c.durSec, 0) + (lec?.manualLoggedSec || 0);
  const lecPct = lecTotal > 0 ? Math.min(100, Math.round((lecDone / lecTotal) * 100)) : (lecDone > 0 ? 100 : 0);

  const exs = state.exercises.filter((e) => e.chapterId === chapterId);
  let totalQ = 0, correct = 0, incorrect = 0, unattempted = 0, activeSec = 0, indepCount = 0, indepTagged = 0;
  for (const e of exs) {
    for (const q of e.questions) {
      totalQ++;
      activeSec += q.solveSec || 0;
      if (q.result === 'correct') correct++;
      else if (q.result === 'incorrect') incorrect++;
      else unattempted++;
      if (q.independence) {
        indepTagged++;
        if (q.independence === 'Fully independent' || q.independence === 'Mostly independent') indepCount++;
      }
    }
  }
  const attempted = correct + incorrect;
  const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : null;
  const indepPct = indepTagged > 0 ? Math.round((indepCount / indepTagged) * 100) : null;
  const avgSec = totalQ > 0 ? Math.round(activeSec / totalQ) : 0;
  const bosses = state.bosses.filter((b) => b.chapterId === chapterId);
  const bestBoss = bosses.length ? Math.max(...bosses.map((b) => b.accuracy)) : null;
  const rev = state.revisions[chapterId] || { nextDate: '', history: [] };
  const revCount = rev.history?.length || 0;
  const isOverdue = Boolean(rev.nextDate && rev.nextDate < todayKey());
  const openMistakes = state.mistakes.filter((m) => m.chapterId === chapterId && m.status !== 'resolved').length;
  const confidence = state.chapterMeta[chapterId]?.confidence || 0;

  let status = 'Not Started';
  if (lecDone > 0 || totalQ > 0 || bosses.length > 0) status = 'Learning';
  if (totalQ >= 10) status = 'Practising';
  if (totalQ >= 20 && (accuracy ?? 0) >= 60) status = 'Improving';
  if (totalQ >= 30 && (accuracy ?? 0) >= 75 && (bestBoss ?? 0) >= 70) status = 'Near Mastery';
  if (totalQ >= 40 && (accuracy ?? 0) >= 80 && (bestBoss ?? 0) >= 80 && revCount >= 1 && (indepPct === null || indepPct >= 70)) status = 'Mastered';

  const weakReasons = [];
  if (accuracy !== null && accuracy < 60 && attempted >= 5) weakReasons.push(`Low accuracy (${accuracy}%)`);
  if (unattempted >= 5 && totalQ > 0 && unattempted / totalQ > 0.35) weakReasons.push('High unattempted rate');
  if (avgSec > (getExam().paceSec || 120) * 1.25 && totalQ >= 5) weakReasons.push(`Slow pace (${fmtTime(avgSec)}/Q)`);
  if (openMistakes >= 4) weakReasons.push(`${openMistakes} open mistakes`);
  if (confidence > 0 && confidence <= 2) weakReasons.push(`Low confidence (${confidence}/5)`);
  if (isOverdue) weakReasons.push('Overdue revision');

  const isWeak = weakReasons.length >= 2 || (accuracy !== null && accuracy < 50 && attempted >= 5);
  let confMismatch = '';
  if (confidence >= 4 && accuracy !== null && accuracy < 65) confMismatch = 'Overconfident vs actual accuracy';
  else if (confidence > 0 && confidence <= 2 && accuracy !== null && accuracy >= 80) confMismatch = 'Underconfident — your real results are strong!';

  return { lecTotal, lecDone, lecPct, totalQ, correct, incorrect, unattempted, attempted, accuracy, indepPct, avgSec, bestBoss, revCount, nextRevDate: rev.nextDate, isOverdue, openMistakes, confidence, status, isWeak, weakReasons, confMismatch };
}

function computeDynamicDailyPace() {
  const camp = getCampaignInfo();
  const daysLeft = Math.max(1, camp.remaining);
  const must = getChapters().filter((c) => c.syllabusStatus === 'Current' && c.priority === 'Must Complete');
  const unfinishedMust = must.filter((c) => !['Near Mastery', 'Mastered'].includes(computeChapterMetrics(c.id).status));
  const neededPyqs = unfinishedMust.reduce((s, c) => s + Math.max(0, 35 - computeChapterMetrics(c.id).totalQ), 0);
  const pyqsPerDay = Math.max(15, Math.ceil(neededPyqs / daysLeft));
  const checkpointsPerDay = Math.max(2, Math.ceil((unfinishedMust.length * 5) / daysLeft));
  const tk = todayKey();
  const todayPyqs = state.exercises.filter((e) => todayKey(new Date(e.finishedAt || e.createdAt)) === tk).reduce((s, e) => s + e.questions.length, 0);
  const todayCps = state.activityLog.filter((a) => a.type === 'lecture' && todayKey(new Date(a.ts)) === tk).length;
  return { daysLeft, unfinishedMustCount: unfinishedMust.length, pyqsPerDay, checkpointsPerDay, todayPyqs, todayCps };
}

function getNextRotationChapter() {
  const queue = getRotationQueueFromList(getChapters(), state.profile?.subjects || []);
  for (const ch of queue) {
    const m = computeChapterMetrics(ch.id);
    if (m.status !== 'Mastered' && m.status !== 'Near Mastery') return ch;
  }
  return queue[0] || getChapter(state.activeChapterId);
}

function computeReadinessEstimate() {
  const must = getChapters().filter((c) => c.syllabusStatus === 'Current' && c.priority === 'Must Complete');
  const mustProg = must.reduce((s, c) => {
    const st = computeChapterMetrics(c.id).status;
    return s + ({ 'Not Started': 0, 'Learning': 0.25, 'Practising': 0.5, 'Improving': 0.7, 'Near Mastery': 0.9, 'Mastered': 1 }[st] || 0);
  }, 0) / Math.max(1, must.length);
  const allQ = state.exercises.flatMap((e) => e.questions);
  const cCount = allQ.filter((q) => q.result === 'correct').length;
  const iCount = allQ.filter((q) => q.result === 'incorrect').length;
  const pyqAcc = (cCount + iCount) > 0 ? cCount / (cCount + iCount) : 0;
  const revCompleted = Object.values(state.revisions).reduce((s, r) => s + (r.history?.length || 0), 0);
  const mockAvg = state.mockTests.length ? state.mockTests.reduce((s, m) => s + Math.max(0, m.score) / Math.max(1, m.totalMarks), 0) / state.mockTests.length : 0;
  return { score: Math.min(100, Math.max(0, Math.round(mustProg * 35 + pyqAcc * 25 + Math.min(1, revCompleted / 12) * 15 + mockAvg * 25))) };
}

function ensureDailyObjectives() {
  const tk = todayKey();
  if (state.objectives.some((o) => o.dateKey === tk)) return;
  const nextCh = getNextRotationChapter();
  const pace = computeDynamicDailyPace();
  const overdueRev = getChapters().find((c) => state.revisions[c.id]?.nextDate && state.revisions[c.id].nextDate <= tk);
  state.objectives.push({ id: uid('obj'), dateKey: tk, text: `Hit today's pace: ${pace.checkpointsPerDay} lecture checkpoints + ${pace.pyqsPerDay} PYQs (${nextCh.name})`, type: 'rotation', chapterId: nextCh.id, status: 'open', xpAwarded: false });
  if (overdueRev) state.objectives.push({ id: uid('obj'), dateKey: tk, text: `Complete scheduled revision for ${overdueRev.name}`, type: 'revision', chapterId: overdueRev.id, status: 'open', xpAwarded: false });
  else state.objectives.push({ id: uid('obj'), dateKey: tk, text: `Complete 5-Minute Night Recall Mode before sleep`, type: 'revision', chapterId: state.activeChapterId, status: 'open', xpAwarded: false });
}

// ================= NAVIGATION & SHELL =================
function applyVisualSettings() {
  document.documentElement.setAttribute('data-theme', state.settings.theme || 'dark');
  document.documentElement.setAttribute('data-accent', state.settings.accent || 'emerald');
  document.documentElement.setAttribute('data-font', state.settings.fontSize || 'normal');
  const wp = state.settings.wallpaper === 'auto' ? (getExam().wallpaper || 'solid') : (state.settings.wallpaper || 'solid');
  document.body.setAttribute('data-wallpaper', wp);
  const btn = document.getElementById('themeToggleBtn');
  if (btn) btn.textContent = state.settings.theme === 'light' ? '🌙 Dark' : '☀️ Light';
}

function setView(view) {
  if (currentView === 'lecture' && view !== 'lecture') stopYtTracker();
  playSound('tab', soundOn());
  currentView = view;
  document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  document.getElementById('mobileMoreSheet').hidden = true;
  renderView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setActiveChapter(chapterId, navigateTo = null) {
  state.activeChapterId = chapterId;
  commitState();
  if (navigateTo) setView(navigateTo);
  else renderAll();
}

function updateSyncUI(status, msg = '') {
  const dot = document.getElementById('syncDot');
  const lbl = document.getElementById('syncLabel');
  dot.className = 'sync-dot ' + (status === 'synced' ? 'synced' : status === 'pending' ? 'pending' : status === 'failed' ? 'failed' : '');
  lbl.textContent = status === 'synced' ? 'Auto-Synced' : status === 'pending' ? 'Saving...' : status === 'failed' ? 'Retry Sync' : 'Local Mode';
  lbl.title = msg || lbl.textContent;
}

function renderTopBar() {
  const ch = getChapter(state.activeChapterId);
  const camp = getCampaignInfo();
  document.getElementById('topCampaignBadge').textContent = `${state.profile.examName} · ${camp.remaining}d left`;
  document.getElementById('topCoinsBadge').textContent = `🪙 ${state.coins || 0}`;
  const accBtn = document.getElementById('topAccountBtn');
  accBtn.textContent = syncManager.user ? `${state.profile.avatar} ${state.profile.nickname}` : '☁️ Sign In';
  document.getElementById('activeChapterBar').innerHTML = `
    <span class="muted">Active:</span>
    <strong>${esc(ch.name)}</strong>
    <span class="badge">${esc(ch.subject)}</span>
    <span class="badge ${ch.priority === 'Must Complete' ? 'must' : ch.priority === 'Next in Line' ? 'next' : 'time'}">${esc(ch.priority)}</span>
  `;
}

function renderView() {
  const el = document.getElementById('viewContainer');
  el.classList.remove('view-fade');
  void el.offsetWidth;
  el.classList.add('view-fade');
  if (currentView === 'dashboard') renderDashboard(el);
  else if (currentView === 'chapters') renderChapterMap(el);
  else if (currentView === 'lecture') renderLecture(el);
  else if (currentView === 'arena') renderArena(el);
  else if (currentView === 'study') renderChapterStudy(el);
  else if (currentView === 'revision') renderRevisionArena(el);
  else if (currentView === 'mocks') renderMockTests(el);
  else if (currentView === 'community') renderCommunity(el);
  else if (currentView === 'leaderboard') renderLeaderboard(el);
  else if (currentView === 'profile') renderProfileStore(el);
  else if (currentView === 'stats') renderStatistics(el);
  else if (currentView === 'settings') renderSettings(el);
}

function renderAll() {
  renderTopBar();
  renderView();
}

// ================= STORY ONBOARDING & FIRST-TIME TOUR =================
function showOnboarding() {
  obStep = 0;
  obSearch = '';
  const ex = getExam();
  obDraft = {
    nickname: state.profile.nickname === 'Aspirant' ? '' : state.profile.nickname,
    state: state.profile.state || 'All India',
    district: state.profile.district === 'General' ? '' : state.profile.district,
    examId: ex.id,
    examName: ex.name,
    subjects: [...(state.profile.subjects || ex.subjects)],
    prepStart: state.profile.prepStart || todayKey(),
    prepEnd: state.profile.prepEnd || ex.defaultEnd || addDaysKey(90)
  };
  renderOnboardingStep();
}

function renderOnboardingStep() {
  const ov = document.getElementById('onboardingOverlay');
  ov.hidden = false;
  if (obStep === 0) {
    ov.innerHTML = `
      <div class="story-card" style="text-align:center">
        <svg class="doodle-warrior" width="118" height="118" viewBox="0 0 120 120" fill="none">
          <circle cx="60" cy="60" r="54" fill="rgba(61,213,152,0.1)" stroke="#3dd598" stroke-width="2"/>
          <path d="M26 88h18v-14h18v-14h18v-14h14" stroke="#3dd598" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="88" cy="30" r="7" fill="#ffc857"/>
          <circle cx="54" cy="40" r="8" stroke="#e9effa" stroke-width="2.5"/>
          <path d="M54 48v16M54 53l12-6M54 53l-10 7M54 64l-8 12M54 64l9 10" stroke="#e9effa" stroke-width="2.5" stroke-linecap="round"/>
        </svg>
        <span class="badge must">SOPAN</span>
        <h2 style="font-size:24px;margin:12px 0 8px">Welcome to SOPAN</h2>
        <p class="muted">Track your syllabus, lectures, practice timers, revisions, and mock tests in one place.</p>
        <div class="grid-3 mt-2 mb-2" style="text-align:left">
          <div class="stat-card"><div class="label">🎯 Study Tools</div><div class="small mt-1">YouTube lecture checkpoints, practice timers, and focus lock.</div></div>
          <div class="stat-card"><div class="label">🏆 Leagues & XP</div><div class="small mt-1">Game rank tiers, XP to Coins store, achievements, and 1v1 sprints.</div></div>
          <div class="stat-card"><div class="label">☁️ Cloud Sync</div><div class="small mt-1">Automatic Google sync, leaderboards, and student feed.</div></div>
        </div>
        <button class="btn btn-lg" id="obNext0">Continue →</button>
      </div>
    `;
    ov.querySelector('#obNext0').onclick = () => { playSound('click', true); obStep = 1; renderOnboardingStep(); };
  } else if (obStep === 1) {
    const filtered = EXAM_CATALOG.filter((e) =>
      !obSearch || e.name.toLowerCase().includes(obSearch.toLowerCase()) || e.category.toLowerCase().includes(obSearch.toLowerCase())
    );
    ov.innerHTML = `
      <div class="story-card">
        <div class="row space-between mb-1"><span class="badge must">Step 1 of 2 · Your Target</span><span class="small muted">Choose exam & identity</span></div>
        <h2>Profile & Target Exam</h2>
        <div class="grid-3 mt-2 mb-2">
          <label class="field">Your Nickname<input type="text" id="obNick" placeholder="e.g. Arjun / Diya" value="${esc(obDraft.nickname)}" /></label>
          <label class="field">State (Leaderboard)<select id="obState">${INDIAN_STATES.map((s) => `<option ${obDraft.state === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
          <label class="field">District / City<input type="text" id="obDist" placeholder="e.g. Agartala / Kota" value="${esc(obDraft.district)}" /></label>
        </div>
        <label class="field mb-1">Search Exam (JEE, NEET, UPSC, SSC CHSL/GD/MTS, CA Foundation, CA Inter, CFA, School...)
          <input type="text" id="obExamSearch" placeholder="Type exam or category..." value="${esc(obSearch)}" />
        </label>
        <div style="max-height:220px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:8px;padding:4px 0" id="obExamList">
          ${filtered.map((ex) => `
            <button type="button" class="stat-card" data-pick-exam="${ex.id}" style="text-align:left;cursor:pointer;${obDraft.examId === ex.id ? 'border-color:var(--accent);background:var(--accent-glow)' : ''}">
              <div class="small muted">${esc(ex.category)}</div>
              <div style="font-weight:700;margin-top:2px;color:var(--text)">${esc(ex.name)}</div>
            </button>
          `).join('')}
        </div>
        ${obDraft.examId === 'custom-exam' ? `<label class="field mt-1">Custom Exam Name<input type="text" id="obCustomName" placeholder="e.g. Semester 3 / Unit Test 2" value="${esc(obDraft.examName === 'Create Custom Exam Environment' ? '' : obDraft.examName)}" /></label>` : ''}
        <div class="row space-between mt-2">
          <button class="btn btn-secondary" id="obBack1">← Back</button>
          <button class="btn" id="obNext1">Next: Subjects & Dates →</button>
        </div>
      </div>
    `;
    ov.querySelector('#obNick').oninput = (e) => { obDraft.nickname = e.target.value; };
    ov.querySelector('#obState').onchange = (e) => { obDraft.state = e.target.value; };
    ov.querySelector('#obDist').oninput = (e) => { obDraft.district = e.target.value; };
    ov.querySelector('#obExamSearch').oninput = (e) => { obSearch = e.target.value; renderOnboardingStep(); };
    const cn = ov.querySelector('#obCustomName');
    if (cn) cn.oninput = (e) => { obDraft.examName = e.target.value || 'Custom Exam'; };
    ov.querySelectorAll('[data-pick-exam]').forEach((b) => {
      b.onclick = () => {
        playSound('click', true);
        const ex = getExamById(b.dataset.pickExam);
        obDraft.examId = ex.id;
        obDraft.examName = ex.id === 'custom-exam' ? 'My Custom Exam' : ex.name;
        obDraft.subjects = [...ex.subjects];
        obDraft.prepEnd = ex.defaultEnd || addDaysKey(90);
        renderOnboardingStep();
      };
    });
    ov.querySelector('#obBack1').onclick = () => { obStep = 0; renderOnboardingStep(); };
    ov.querySelector('#obNext1').onclick = () => { playSound('click', true); obStep = 2; renderOnboardingStep(); };
  } else {
    const startD = new Date(`${obDraft.prepStart}T00:00:00`);
    const endD = new Date(`${obDraft.prepEnd}T23:59:59`);
    const daysLeft = Math.max(1, Math.ceil((endD - new Date()) / 86400000));
    ov.innerHTML = `
      <div class="story-card">
        <div class="row space-between mb-1"><span class="badge must">Step 2 of 2 · Custom Timeline</span><span class="badge time">${daysLeft} Days to Target</span></div>
        <h2>Subjects & Preparation Timeline</h2>
        <p class="small muted">Auto-loaded for <strong>${esc(obDraft.examName)}</strong>. Add or remove subjects freely—your daily pace & revision reminders align automatically.</p>

        <div class="chip-group mt-1 mb-1">
          ${obDraft.subjects.map((s, i) => `<span class="badge must">${esc(s)} <button type="button" data-rm-sub="${i}" style="background:none;border:none;color:inherit;cursor:pointer;font-weight:800">✕</button></span>`).join('')}
        </div>
        <div class="row mb-2">
          <input type="text" id="obAddSubIn" placeholder="Add another subject..." style="flex:1" />
          <button type="button" class="btn btn-secondary btn-sm" id="obAddSubBtn">+ Add</button>
        </div>

        <div class="grid-2 mb-2">
          <label class="field">Preparation Start Date<input type="date" id="obStart" value="${esc(obDraft.prepStart)}" /></label>
          <label class="field">Target Exam End Date<input type="date" id="obEnd" value="${esc(obDraft.prepEnd)}" /></label>
        </div>

        <div class="verified-card-box">
          <div style="font-weight:750">${daysLeft} days until target date</div>
          <div class="small muted mt-1">Daily targets and revision dates will automatically align with these dates.</div>
        </div>

        <div class="row space-between mt-2">
          <button class="btn btn-secondary" id="obBack2">← Back</button>
          <button class="btn btn-lg" id="obFinish">Start →</button>
        </div>
      </div>
    `;
    ov.querySelectorAll('[data-rm-sub]').forEach((b) => {
      b.onclick = () => {
        if (obDraft.subjects.length <= 1) return showToast('Keep at least 1 subject.');
        obDraft.subjects.splice(+b.dataset.rmSub, 1);
        renderOnboardingStep();
      };
    });
    ov.querySelector('#obAddSubBtn').onclick = () => {
      const v = ov.querySelector('#obAddSubIn').value.trim();
      if (!v) return;
      if (!obDraft.subjects.includes(v)) obDraft.subjects.push(v);
      renderOnboardingStep();
    };
    ov.querySelector('#obStart').onchange = (e) => { obDraft.prepStart = e.target.value; renderOnboardingStep(); };
    ov.querySelector('#obEnd').onchange = (e) => { obDraft.prepEnd = e.target.value; renderOnboardingStep(); };
    ov.querySelector('#obBack2').onclick = () => { obStep = 1; renderOnboardingStep(); };
    ov.querySelector('#obFinish').onclick = async () => {
      state.onboarded = true;
      state.profile.nickname = obDraft.nickname.trim() || 'Aspirant';
      state.profile.state = obDraft.state || 'All India';
      state.profile.district = obDraft.district.trim() || 'General';
      state.profile.examId = obDraft.examId;
      state.profile.examName = obDraft.examName.trim() || getExamById(obDraft.examId).name;
      state.profile.subjects = obDraft.subjects.length ? obDraft.subjects : ['General'];
      state.profile.prepStart = obDraft.prepStart;
      state.profile.prepEnd = obDraft.prepEnd;
      const chapters = getChapters();
      if (chapters.length && !chapters.some((c) => c.id === state.activeChapterId)) state.activeChapterId = chapters[0].id;
      ov.hidden = true;
      applyVisualSettings();
      triggerCelebration('Welcome to SOPAN!', null, true, true, 'levelup');
      await commitState();
      renderAll();
      if (!state.tourDone) runFirstTimeGlowTour();
    };
  }
}

function runFirstTimeGlowTour() {
  const navBtns = [...document.querySelectorAll('#desktopNav .nav-btn')].slice(0, 4);
  navBtns.forEach((b) => b.classList.add('tour-glow'));
  showToast('✨ Glowing buttons show your core study flow: Dashboard → Chapter Map → Lecture → PYQ Arena!');
  setTimeout(() => {
    navBtns.forEach((b) => b.classList.remove('tour-glow'));
    state.tourDone = true;
    commitState();
  }, 6500);
}

// ================= PRE-SESSION BREATHING DOODLE =================
function runBreathingGuide(onDone) {
  if (!state.settings.breathingEnabled) return onDone();
  const ov = document.getElementById('breathingOverlay');
  ov.hidden = false;
  let phase = 0;
  const phases = [
    { label: 'Inhale slowly through your nose...', cls: 'inhale', emoji: '😌' },
    { label: 'Hold gently — clear your mind...', cls: 'inhale', emoji: '🧘' },
    { label: 'Exhale completely — lock in focus...', cls: 'exhale', emoji: '✨' }
  ];
  let timer = null;
  const finish = () => { clearTimeout(timer); ov.hidden = true; onDone(); };
  const renderPhase = () => {
    const p = phases[phase];
    ov.innerHTML = `
      <div style="max-width:420px;width:100%">
        <span class="badge must">🧘 10-Second Focus Reset</span>
        <div class="breath-doodle-ring ${p.cls}">
          <div style="font-size:48px">${p.emoji}</div>
        </div>
        <h2 style="margin:8px 0">${p.label}</h2>
        <div class="small muted mb-2">Follow the ring before starting.</div>
        <button class="btn btn-secondary btn-sm" id="skipBreathBtn">Skip & Start Now →</button>
      </div>
    `;
    ov.querySelector('#skipBreathBtn').onclick = finish;
    timer = setTimeout(() => {
      phase++;
      if (phase >= phases.length) finish();
      else renderPhase();
    }, 3400);
  };
  renderPhase();
}

// ================= WEB HARD COMMITMENT MODE =================
async function launchCommitmentMode(goalLabel = 'Study Session') {
  if ('getBattery' in navigator) {
    try {
      const bat = await navigator.getBattery();
      if (bat.level < 0.25 && !bat.charging) {
        playSound('warn', soundOn());
        return showToast('🔋 Battery is below 25%. Charge your phone before activating Hard Commitment Mode.');
      }
    } catch {}
  }
  const okPhone = confirm('Hard Commitment Mode locks your screen into a full focus zone.\n\nIf you are studying using another app on this same phone, click Cancel. Otherwise click OK to commit!');
  if (!okPhone) return;

  commitmentActive = true;
  commitmentGoalText = goalLabel;
  try { await document.documentElement.requestFullscreen?.(); } catch {}
  const ov = document.getElementById('commitmentOverlay');
  ov.hidden = false;
  const startTs = Date.now();
  let holdTimer = null;

  const updateClock = () => {
    const el = document.getElementById('commitClock');
    if (el) el.textContent = fmtTime((Date.now() - startTs) / 1000);
  };
  const intId = setInterval(updateClock, 500);

  const exitCommitment = () => {
    clearInterval(intId);
    window.removeEventListener('devicemotion', onShake);
    commitmentActive = false;
    ov.hidden = true;
    try { if (document.fullscreenElement) document.exitFullscreen?.(); } catch {}
    const elapsedSec = Math.round((Date.now() - startTs) / 1000);
    if (elapsedSec >= 60) {
      awardXpOnce(`commit-${startTs}`, Math.min(35, Math.round(elapsedSec / 60) * 2), `Hard Commitment (${fmtTime(elapsedSec)})`, null, true);
      logActivity('practice', `Hard Commitment Focus: ${fmtTime(elapsedSec)} (${goalLabel})`, state.activeChapterId);
      commitState();
    }
    showToast('Hard Commitment Mode ended.');
  };

  const onShake = (e) => {
    const acc = e.accelerationIncludingGravity;
    if (!acc) return;
    const mag = Math.abs(acc.x || 0) + Math.abs(acc.y || 0) + Math.abs(acc.z || 0);
    if (mag > 32 && Date.now() - lastShakeMs > 1200) {
      lastShakeMs = Date.now();
      playSound('warn', soundOn());
      if (confirm('Shake detected! Exit Hard Commitment Mode now?')) exitCommitment();
    }
  };
  window.addEventListener('devicemotion', onShake);

  ov.innerHTML = `
    <div style="max-width:460px;width:100%">
      <span class="badge deleted">🛡️ HARD COMMITMENT LOCK ACTIVE</span>
      <h2 style="margin:14px 0 4px">${esc(goalLabel)}</h2>
      <div class="small muted">Phone calls still come through normally. Do not switch tabs!</div>
      <div id="commitClock" class="timer-display" style="margin:26px 0;color:var(--accent)">00:00</div>
      <div class="stat-card mb-2">
        <div class="small">📱 <strong>To Exit on Phone:</strong> Shake your phone firmly.</div>
        <div class="small muted mt-1">💻 <strong>On Desktop / Fallback:</strong> Press & hold the button below for 3 seconds.</div>
      </div>
      <button class="btn btn-danger btn-lg" id="holdExitCommitBtn">Hold 3s to Break Commitment</button>
    </div>
  `;
  const holdBtn = ov.querySelector('#holdExitCommitBtn');
  const startHold = () => {
    holdBtn.textContent = 'Holding... keep pressing (3s)';
    holdTimer = setTimeout(() => exitCommitment(), 3000);
  };
  const cancelHold = () => { clearTimeout(holdTimer); holdBtn.textContent = 'Hold 3s to Break Commitment'; };
  holdBtn.onmousedown = startHold; holdBtn.ontouchstart = startHold;
  holdBtn.onmouseup = cancelHold; holdBtn.onmouseleave = cancelHold; holdBtn.ontouchend = cancelHold;
}

// ================= VERIFIED IN-APP PROGRESS CARD GENERATOR =================
function openShareProgressModal(card) {
  const modal = document.getElementById('appModal');
  const box = document.getElementById('appModalCard');
  modal.hidden = false;
  box.innerHTML = `
    <div class="panel-header">
      <h2>📸 Verified SOPAN Progress Card</h2>
      <button class="btn btn-secondary btn-sm" id="closeModalBtn">✕</button>
    </div>
    <p class="small muted mb-1">Auto-verified from your real study data. Share directly to the SOPAN Community Feed or download as PNG.</p>
    <canvas id="shareCardCanvas" width="760" height="420" style="width:100%;border-radius:14px;border:1px solid var(--border);margin-bottom:12px"></canvas>
    <label class="field mb-2">Caption for Community Feed
      <input type="text" id="shareCaptionIn" value="${esc(card.defaultCaption || '')}" placeholder="Write a quick note about this session..." />
    </label>
    <div class="row">
      <button class="btn" id="postToFeedBtn" style="flex:1">🚀 Post to SOPAN Feed</button>
      <button class="btn btn-secondary" id="downloadCardBtn">⬇ Save PNG</button>
    </div>
  `;
  const canvas = box.querySelector('#shareCardCanvas');
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 760, 420);
  grad.addColorStop(0, '#0b1424'); grad.addColorStop(1, '#12302b');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 760, 420);
  ctx.strokeStyle = '#3dd598'; ctx.lineWidth = 4; ctx.strokeRect(14, 14, 732, 392);

  ctx.fillStyle = '#3dd598'; ctx.font = 'bold 20px system-ui'; ctx.fillText('🪜 SOPAN · VERIFIED PROGRESS CARD', 42, 62);
  ctx.fillStyle = '#8ea1c0'; ctx.font = '18px system-ui'; ctx.fillText(`${state.profile.examName}  •  ${new Date().toLocaleDateString()}`, 42, 92);

  ctx.fillStyle = '#eef4ff'; ctx.font = 'bold 34px system-ui'; ctx.fillText(card.title.slice(0, 38), 42, 162);
  ctx.fillStyle = '#ffc857'; ctx.font = 'bold 52px system-ui'; ctx.fillText(card.headline, 42, 238);
  ctx.fillStyle = '#cfe2ff'; ctx.font = '22px system-ui'; ctx.fillText(card.subline, 42, 286);

  ctx.fillStyle = '#3dd598'; ctx.font = 'bold 20px system-ui';
  ctx.fillText(`${state.profile.avatar} ${state.profile.nickname}  |  ${getRank(state.xp).name}  |  🔥 ${computeStreak()}d Streak`, 42, 368);

  box.querySelector('#closeModalBtn').onclick = () => { modal.hidden = true; };
  box.querySelector('#downloadCardBtn').onclick = () => {
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `sopan-progress-${todayKey()}.png`;
    a.click();
  };
  box.querySelector('#postToFeedBtn').onclick = async () => {
    const caption = box.querySelector('#shareCaptionIn').value.trim() || card.defaultCaption || card.title;
    const localPost = {
      id: uid('post'),
      user_id: syncManager.user?.id || 'local-me',
      author_name: state.profile.nickname,
      author_avatar: state.profile.avatar,
      exam_name: state.profile.examName,
      post_type: 'verified_card',
      caption,
      card_payload: card,
      likes_count: 1,
      liked_by: [syncManager.user?.id || 'local-me'],
      comments: [],
      created_at: new Date().toISOString()
    };
    state.localFeed.unshift(localPost);
    try {
      if (syncManager.user) {
        await syncManager.publishFeedPost({
          authorName: state.profile.nickname,
          authorAvatar: state.profile.avatar,
          examName: state.profile.examName,
          postType: 'verified_card',
          caption,
          cardPayload: card
        });
      }
    } catch {}
    await commitState();
    modal.hidden = true;
    triggerCelebration('Shared! +10🪙', null, false, soundOn(), 'coin');
    state.coins = (state.coins || 0) + 10;
    await commitState();
    showToast('Posted verified progress card to SOPAN Feed!');
  };
}

// ================= 1. DASHBOARD =================
function buildCampaignHeatmapHtml() {
  const counts = {};
  for (const a of state.activityLog) { const k = todayKey(new Date(a.ts)); counts[k] = (counts[k] || 0) + 1; }
  const start = new Date(`${state.profile.prepStart || todayKey()}T00:00:00`);
  const tk = todayKey();
  let cells = '';
  for (let i = 0; i < 45; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const k = todayKey(d), c = counts[k] || 0;
    const lvl = c >= 8 ? 'l4' : c >= 5 ? 'l3' : c >= 2 ? 'l2' : c >= 1 ? 'l1' : '';
    cells += `<div class="hm-cell ${lvl} ${k === tk ? 'today' : ''}" title="${k}: ${c} study actions"></div>`;
  }
  return cells;
}

function build7DaySparklineSvg() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const k = todayKey(d);
    days.push({ label: d.toLocaleDateString(undefined, { weekday: 'short' }), val: state.activityLog.filter((a) => todayKey(new Date(a.ts)) === k).length });
  }
  const maxV = Math.max(4, ...days.map((d) => d.val));
  const pts = days.map((d, i) => ({ x: 20 + (i / 6) * 280, y: 76 - (d.val / maxV) * 60, ...d }));
  const line = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  return `
    <svg viewBox="0 0 320 94" style="width:100%;height:94px;display:block">
      <defs><linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--accent)" stop-opacity="0.38"/><stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
      <polygon points="20,80 ${line} 300,80" fill="url(#sparkGrad)"/>
      <polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="${line}"/>
      ${pts.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="3.2" fill="var(--gold)"/><text x="${p.x}" y="92" fill="var(--muted)" font-size="9" text-anchor="middle">${p.label}</text>`).join('')}
    </svg>
  `;
}

function renderDashboard(el) {
  ensureDailyObjectives();
  const camp = getCampaignInfo();
  const rank = getRank(state.xp);
  const activeCh = getChapter(state.activeChapterId);
  const nextCh = getNextRotationChapter();
  const mustChapters = getChapters().filter((c) => c.syllabusStatus === 'Current' && c.priority === 'Must Complete');
  const mustMastered = mustChapters.filter((c) => ['Near Mastery', 'Mastered'].includes(computeChapterMetrics(c.id).status)).length;
  const pace = computeDynamicDailyPace();
  const streak = computeStreak();
  const cycleDay = streak === 0 ? 0 : ((streak - 1) % 3) + 1;
  const shields = state.streakMeta?.shields || 0;
  const readiness = computeReadinessEstimate();
  const activeM = computeChapterMetrics(activeCh.id);
  const qToNext = activeM.totalQ < 10 ? 10 - activeM.totalQ : activeM.totalQ < 20 ? 20 - activeM.totalQ : Math.max(0, 30 - activeM.totalQ);
  const tk = todayKey();
  const todayObjs = state.objectives.filter((o) => o.dateKey === tk && o.status !== 'dismissed');

  const ownedCards = INSPIRATION_CARDS.filter((c) => state.ownedItems.cards.includes(c.id));
  const dailyCard = ownedCards[new Date().getDate() % Math.max(1, ownedCards.length)] || INSPIRATION_CARDS[0];

  el.innerHTML = `
    ${renderMomentumHtml()}
    <section class="panel">
      <div class="panel-header">
        <div>
          <h2>Welcome back, ${esc(state.profile.nickname)} ${esc(state.profile.avatar)}</h2>
          <div class="muted small">${esc(state.profile.examName)} · ${camp.startStr} → ${camp.endStr} · <strong>${camp.remaining} days remaining</strong></div>
        </div>
        <div class="row">
          <button class="btn btn-secondary btn-sm" id="dashCommitBtn">🛡️ Hard Commitment</button>
          <span class="badge must">${rank.badge} ${esc(rank.name)} · Lv ${rank.level}</span>
          <span class="badge warn">🔥 ${streak}d · 🛡️ ${shields}</span>
        </div>
      </div>

      <div class="grid-4">
        <div class="stat-card"><div class="label">Target Countdown</div><div class="val">${camp.remaining}d</div><div class="sub">Day ${camp.day} of ${camp.totalDays}</div></div>
        <div class="stat-card"><div class="label">XP & Coins</div><div class="val">${state.xp} <span style="font-size:15px;color:var(--gold)">· 🪙${state.coins}</span></div><div class="sub">${rank.pct}% to ${esc(rank.nextName)}</div></div>
        <div class="stat-card"><div class="label">Must-Complete</div><div class="val">${mustMastered} / ${mustChapters.length}</div><div class="sub">High-yield mastery</div></div>
        <div class="stat-card"><div class="label">Prep Readiness</div><div class="val">${readiness.score}%</div><div class="sub">Based on real output</div></div>
      </div>

      <div class="almost-strip">
        <div class="stat-card">
          <div class="row space-between small"><span class="label">Almost There · Next Step</span><strong>${Math.max(0, rank.nextMin - state.xp)} XP to ${esc(rank.nextName)}</strong></div>
          <div class="progress-bar mt-1"><span style="width:${rank.pct}%"></span></div>
        </div>
        <div class="stat-card">
          <div class="row space-between small"><span class="label">Almost There · ${esc(activeCh.name)}</span><strong>${qToNext > 0 ? `${qToNext} PYQs to next tier` : 'Volume target hit!'}</strong></div>
          <div class="progress-bar mt-1"><span style="width:${Math.min(100, Math.round((activeM.totalQ / Math.max(10, activeM.totalQ + qToNext)) * 100))}%"></span></div>
        </div>
      </div>

      <div class="grid-2 mt-2">
        <div class="stat-card">
          <div class="row space-between"><span class="label">3-Day Streak Cycle</span><span class="small muted">3 days = +1 🛡️ Shield</span></div>
          <div class="streak-3-row">
            <div class="streak-pip ${cycleDay >= 1 ? 'lit' : ''}">🔥 Day 1</div>
            <div class="streak-pip ${cycleDay >= 2 ? 'lit' : ''}">🔥 Day 2</div>
            <div class="streak-pip ${cycleDay >= 3 ? 'lit' : ''}">🛡️ Day 3</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="row space-between"><span class="label">Dynamic Daily Pace</span><span class="small muted">${pace.unfinishedMustCount} Must-Complete left</span></div>
          <div class="small mt-1">Checkpoints: <strong>${pace.todayCps} / ${pace.checkpointsPerDay}</strong> · Questions: <strong>${pace.todayPyqs} / ${pace.pyqsPerDay}</strong></div>
          <div class="progress-bar mt-1"><span style="width:${Math.min(100, Math.round(((pace.todayCps / pace.checkpointsPerDay) + (pace.todayPyqs / pace.pyqsPerDay)) * 50))}%"></span></div>
        </div>
      </div>
    </section>

    ${state.settings.showInspirationCards ? `
      <section class="panel" style="border-left:3px solid var(--gold)">
        <div class="row space-between mb-1"><span class="badge time">✨ Daily Inspiration</span><span class="small muted">${esc(dailyCard.era)}</span></div>
        <div style="font-style:italic;font-size:15px">"${esc(dailyCard.quote)}"</div>
        <div class="small muted mt-1">— <strong>${esc(dailyCard.author)}</strong></div>
      </section>
    ` : ''}

    <div class="grid-2">
      <section class="panel">
        <div class="panel-header"><h3>45-Day Activity Heatmap</h3><span class="small muted">Daily activity log</span></div>
        <div class="heatmap-grid">${buildCampaignHeatmapHtml()}</div>
      </section>
      <section class="panel">
        <div class="panel-header"><h3>7-Day Momentum Climb</h3><span class="small muted">Daily study actions</span></div>
        ${build7DaySparklineSvg()}
      </section>
    </div>

    <div class="grid-2">
      <section class="panel">
        <div class="panel-header"><h3>Active Chapter & Next Step</h3><button class="btn btn-secondary btn-sm" id="dashOpenMap">Chapter Map</button></div>
        <div class="stat-card mb-1">
          <div class="label">Currently Studying</div>
          <div style="font-weight:750;font-size:16px;margin:4px 0">${esc(activeCh.name)}</div>
          <div class="small muted mb-1">${esc(activeCh.subject)} · ${esc(activeCh.priority)} · ${esc(activeM.status)}</div>
          <div class="row">
            <button class="btn btn-sm" id="dashGoLec">🎬 Lecture</button>
            <button class="btn btn-secondary btn-sm" id="dashGoArena">⚔️ Practice</button>
            <button class="btn btn-secondary btn-sm" id="dashGoStudy">📘 Study</button>
          </div>
        </div>
        <div class="stat-card">
          <div class="label">Next in Priority Rotation</div>
          <div style="font-weight:650;margin:4px 0">${esc(nextCh.name)} <span class="badge">${esc(nextCh.subject)}</span></div>
          <button class="btn btn-secondary btn-sm mt-1" id="dashSwitchNext">Switch Chapter</button>
        </div>
      </section>

      <section class="panel">
        <div class="panel-header"><h3>Today's Objectives</h3><button class="btn btn-secondary btn-sm" id="dashShareBtn">📸 Share Progress</button></div>
        ${todayObjs.map((o) => `
          <div class="row space-between" style="padding:9px 11px;background:var(--panel-2);border-radius:10px;margin-bottom:7px;border:1px solid var(--border)">
            <label class="row" style="gap:9px;cursor:pointer;flex:1">
              <input type="checkbox" data-obj-toggle="${o.id}" ${o.status === 'done' ? 'checked' : ''}/>
              <span class="small" style="${o.status === 'done' ? 'text-decoration:line-through;opacity:0.6' : ''}">${esc(o.text)}</span>
            </label>
            <button class="btn btn-secondary btn-sm" data-obj-dismiss="${o.id}">✕</button>
          </div>
        `).join('')}
      </section>
    </div>
  `;

  bindMomentumHandlers(el);
  el.querySelector('#dashCommitBtn').onclick = () => launchCommitmentMode(`${activeCh.name} Deep Study`);
  el.querySelector('#dashOpenMap').onclick = () => setView('chapters');
  el.querySelector('#dashGoLec').onclick = () => setView('lecture');
  el.querySelector('#dashGoArena').onclick = () => setView('arena');
  el.querySelector('#dashGoStudy').onclick = () => setView('study');
  el.querySelector('#dashSwitchNext').onclick = () => setActiveChapter(nextCh.id, 'lecture');
  el.querySelector('#dashShareBtn').onclick = () => openShareProgressModal({
    title: `${state.profile.examName} Progress Snapshot`,
    headline: `${state.xp} XP · 🔥 ${streak}d Streak`,
    subline: `${rank.badge} ${rank.name} · ${pace.todayPyqs} Qs today · ${readiness.score}% Readiness`,
    defaultCaption: `Day ${camp.day} — ${state.profile.examName} progress`
  });
  el.querySelectorAll('[data-obj-toggle]').forEach((cb) => {
    cb.onchange = () => {
      const obj = state.objectives.find((x) => x.id === cb.dataset.objToggle);
      if (!obj) return;
      obj.status = cb.checked ? 'done' : 'open';
      if (cb.checked && !obj.xpAwarded) {
        obj.xpAwarded = true;
        awardXpOnce(`obj-${obj.id}`, 10, 'Daily objective done', cb);
        logActivity('objective', obj.text, obj.chapterId);
      }
      commitState(); renderDashboard(el);
    };
  });
  el.querySelectorAll('[data-obj-dismiss]').forEach((b) => {
    b.onclick = () => { const obj = state.objectives.find((x) => x.id === b.dataset.objDismiss); if (obj) obj.status = 'dismissed'; commitState(); renderDashboard(el); };
  });
}

// ================= 2. CHAPTER MAP (Preserved JEE Tiers + Add Custom Chapters for Any Exam) =================
function renderChapterMap(el) {
  const allChapters = getChapters();
  const queue = getRotationQueueFromList(allChapters, state.profile.subjects || []);
  const deleted = allChapters.filter((c) => c.syllabusStatus !== 'Current');
  const pool = mapFilter.syllabus === 'Deleted' ? deleted : mapFilter.syllabus === 'All' ? [...queue, ...deleted] : queue;
  const subjects = ['All', ...new Set([...(state.profile.subjects || []), ...allChapters.map((c) => c.subject)])];
  const filtered = pool.filter((c) => {
    if (mapFilter.subject !== 'All' && c.subject !== mapFilter.subject) return false;
    if (mapFilter.priority !== 'All' && c.priority !== mapFilter.priority) return false;
    if (mapFilter.search && !c.name.toLowerCase().includes(mapFilter.search.toLowerCase())) return false;
    return true;
  });

  el.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <div><h2>Chapter Map — ${esc(state.profile.examName)}</h2><div class="muted small">High-yield priority rotation. Add your own chapters anytime.</div></div>
        <span class="badge must">${filtered.length} chapters</span>
      </div>

      <details class="stat-card mb-2">
        <summary style="cursor:pointer;font-weight:650">➕ Add New Chapter / Topic to Syllabus</summary>
        <div class="grid-4 mt-1">
          <input type="text" id="newChName" placeholder="Chapter name..." />
          <select id="newChSubj">${(state.profile.subjects || ['General']).map((s) => `<option>${esc(s)}</option>`).join('')}</select>
          <select id="newChPrio"><option>Must Complete</option><option>Next in Line</option><option>If Time Remains</option><option>Others</option></select>
          <button class="btn btn-sm" id="addCustomChBtn">Add Chapter</button>
        </div>
      </details>

      <div class="grid-4 mb-2">
        <input type="text" id="mapSearch" placeholder="Search chapter..." value="${esc(mapFilter.search)}" />
        <select id="mapSubj">${subjects.map((s) => `<option ${mapFilter.subject === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
        <select id="mapPrio">${['All', 'Must Complete', 'Next in Line', 'If Time Remains', 'Others', 'Deleted / Historical'].map((p) => `<option ${mapFilter.priority === p ? 'selected' : ''}>${p}</option>`).join('')}</select>
        <select id="mapSyl">
          <option value="Current" ${mapFilter.syllabus === 'Current' ? 'selected' : ''}>Current Syllabus</option>
          <option value="Deleted" ${mapFilter.syllabus === 'Deleted' ? 'selected' : ''}>Deleted / Historical</option>
          <option value="All" ${mapFilter.syllabus === 'All' ? 'selected' : ''}>All Topics</option>
        </select>
      </div>

      <div>
        ${filtered.map((c, idx) => {
          const m = computeChapterMetrics(c.id);
          const sel = c.id === state.activeChapterId;
          const pClass = c.priority === 'Must Complete' ? 'must' : c.priority === 'Next in Line' ? 'next' : c.priority === 'Deleted / Historical' ? 'deleted' : 'time';
          return `
            <div class="chapter-row ${sel ? 'selected' : ''}" data-select-ch="${c.id}">
              <div>
                <div class="row" style="gap:7px">
                  <span class="muted small">#${idx + 1}</span><strong>${esc(c.name)}</strong>
                  <span class="badge">${esc(c.subject)}</span><span class="badge ${pClass}">${esc(c.priority)}</span>
                  ${m.isWeak ? '<span class="badge warn">Weak</span>' : ''}
                </div>
                <div class="small muted mt-1">Lecture: ${m.lecPct}% · Practice: ${m.totalQ} Qs (${m.accuracy === null ? '—' : m.accuracy + '% acc'}) · Status: <strong>${m.status}</strong></div>
              </div>
              <div class="row" style="gap:6px">
                <select data-conf-ch="${c.id}" style="width:auto;padding:5px 8px;font-size:12px" onclick="event.stopPropagation()">
                  <option value="0" ${m.confidence === 0 ? 'selected' : ''}>Conf: —</option>
                  ${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${m.confidence === n ? 'selected' : ''}>Conf: ${n}/5</option>`).join('')}
                </select>
                <button class="btn btn-sm" data-open-lec="${c.id}">Study →</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
  el.querySelector('#addCustomChBtn').onclick = () => {
    const name = el.querySelector('#newChName').value.trim();
    if (!name) return showToast('Enter a chapter name.');
    const ch = { id: uid('ch'), name, subject: el.querySelector('#newChSubj').value, priority: el.querySelector('#newChPrio').value, syllabusStatus: 'Current', prereq: [] };
    state.customChapters.push(ch);
    state.activeChapterId = ch.id;
    commitState(); renderChapterMap(el); showToast(`Added "${name}" to syllabus.`);
  };
  el.querySelector('#mapSearch').oninput = (e) => { mapFilter.search = e.target.value; renderChapterMap(el); };
  el.querySelector('#mapSubj').onchange = (e) => { mapFilter.subject = e.target.value; renderChapterMap(el); };
  el.querySelector('#mapPrio').onchange = (e) => { mapFilter.priority = e.target.value; renderChapterMap(el); };
  el.querySelector('#mapSyl').onchange = (e) => { mapFilter.syllabus = e.target.value; renderChapterMap(el); };
  el.querySelectorAll('[data-select-ch]').forEach((r) => { r.onclick = () => setActiveChapter(r.dataset.selectCh); });
  el.querySelectorAll('[data-open-lec]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); setActiveChapter(b.dataset.openLec, 'lecture'); }; });
  el.querySelectorAll('[data-conf-ch]').forEach((sel) => {
    sel.onchange = (e) => { state.chapterMeta[sel.dataset.confCh] = { ...(state.chapterMeta[sel.dataset.confCh] || {}), confidence: +e.target.value }; commitState(); renderChapterMap(el); };
  });
}

// ================= 3. LECTURE (YouTube Checkpoints + Big Maximized Timer + Manual Edit) =================
function stopYtTracker() {
  clearInterval(ytPollInterval); ytPollInterval = null;
  if (ytPlayer && typeof ytPlayer.destroy === 'function') { try { ytPlayer.destroy(); } catch {} }
  ytPlayer = null;
}
function extractYtId(url = '') {
  const m = String(url).match(/(?:youtube\.com\/(?:watch\?v=|live\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}
function parseTimestampText(raw = '') {
  const parsed = [];
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/(?:(\d{1,2}):)?(\d{1,2}):(\d{2})/);
    if (!m) continue;
    const timeSec = (m[1] ? +m[1] : 0) * 3600 + (+m[2]) * 60 + (+m[3]);
    const title = line.replace(m[0], '').replace(/^[\s\-–:|•]+/, '').trim() || `Topic at ${fmtTime(timeSec)}`;
    parsed.push({ id: uid('ytt'), timeSec, title, done: false });
  }
  return parsed.sort((a, b) => a.timeSec - b.timeSec);
}
function loadYtApi() {
  return new Promise((resolve) => {
    if (window.YT && window.YT.Player) return resolve();
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(); };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
    }
  });
}
function syncYtCheckpointsNow(ch, el) {
  if (!ytPlayer || typeof ytPlayer.getCurrentTime !== 'function') return;
  const cur = ytPlayer.getCurrentTime();
  if (!cur || cur <= 0) return;
  const currentLec = state.lectures[ch.id];
  if (!currentLec) return;
  let changed = false;
  if (currentLec.checkpoints?.length) {
    let running = 0;
    for (const cp of currentLec.checkpoints) {
      running += cp.durSec;
      if (!cp.done && cur >= running - 1) {
        cp.done = true; cp.doneAt = new Date().toISOString();
        awardXpOnce(`lec-${cp.id}`, Math.max(2, Math.round(cp.durSec / 300)), `Auto-ticked ${fmtTime(running)} (${ch.name})`);
        logActivity('lecture', `Lecture checkpoint (${fmtTime(cp.durSec)}) — ${ch.name}`, ch.id);
        changed = true;
      }
    }
  }
  if (changed) {
    commitState();
    currentLec.checkpoints?.forEach((cp) => { const box = el.querySelector(`[data-cp-id="${cp.id}"]`); if (box) box.checked = cp.done; });
  }
}

function getLecElapsedSec() {
  if (!lecTimerRunning) return 0;
  return Math.max(0, ((lecTimerPaused ? lecTimerPauseStart : Date.now()) - lecTimerStartMs - lecTimerPausedMs) / 1000);
}

function renderLecture(el) {
  stopYtTracker();
  const ch = getChapter(state.activeChapterId);
  const lec = state.lectures[ch.id] || null;
  const concepts = getChapterConcepts(ch.id);
  const subDoneMap = state.subtopicsDone[ch.id] || {};
  const doneSec = (lec ? (lec.checkpoints || []).filter((c) => c.done).reduce((s, c) => s + c.durSec, 0) : 0) + (lec?.manualLoggedSec || 0);
  const totalSec = lec?.totalSec || 0;
  const pct = totalSec > 0 ? Math.min(100, Math.round((doneSec / totalSec) * 100)) : (doneSec > 0 ? 100 : 0);
  let cumSec = 0;
  const cpWithCum = lec ? (lec.checkpoints || []).map((cp) => { cumSec += cp.durSec; return { ...cp, endSec: cumSec }; }) : [];

  el.innerHTML = `
    ${renderMomentumHtml()}
    <div class="lecture-mobile-tabs">
      <button class="btn ${lectureMobileTab === 'video' ? '' : 'btn-secondary'}" style="flex:1" id="mobTabVideo">🎬 Lecture & Timer</button>
      <button class="btn ${lectureMobileTab === 'concepts' ? '' : 'btn-secondary'}" style="flex:1" id="mobTabConcepts">📋 Subtopics & Timestamps</button>
    </div>

    <!-- Big Maximized Lecture Focus Timer (Default Maximized when running) -->
    ${lecTimerRunning && !timerMinimized ? `
      <section class="big-timer-card flow-glow">
        <div class="row space-between">
          <span class="badge must">🎬 LIVE LECTURE FOCUS TIMER · ${esc(ch.name)}</span>
          <button class="btn btn-secondary btn-sm" id="minLecTimerBtn">Minimize ↘</button>
        </div>
        <div id="lecTimerDisp" class="timer-display ${lecTimerPaused ? 'paused' : ''}">${fmtTime(getLecElapsedSec())}</div>
        <div class="small muted mb-2">${lecTimerPaused ? 'PAUSED — Drink water / stretch (excluded from study time)' : 'Distraction-free lecture mode active'}</div>
        <div class="row" style="justify-content:center">
          <button class="btn btn-secondary btn-xl" id="pauseLecTimerBtn">${lecTimerPaused ? '▶ Resume' : '⏸ Pause'}</button>
          <button class="btn btn-success btn-xl" id="endLecTimerBtn">✓ End & Save to Stats</button>
        </div>
      </section>
    ` : ''}

    <div class="lecture-split">
      <section class="panel ${lectureMobileTab === 'concepts' ? 'lecture-pane-hidden' : ''}">
        <div class="panel-header">
          <div><h2>Lecture — ${esc(ch.name)}</h2><div class="muted small">${esc(ch.subject)} · Auto-ticks checkpoints + big timer + manual edit</div></div>
          <div class="row">
            ${!lecTimerRunning ? `<button class="btn btn-sm" id="startLecTimerBtn">⏱️ Start Big Timer</button>` : ''}
            <button class="btn btn-secondary btn-sm" id="lecNextArena">Practice Arena →</button>
          </div>
        </div>

        <div class="verified-card-box mb-2" style="padding:11px 14px">
          <div class="small"><strong>💡 Quick Guide:</strong> Paste your YouTube lecture link below, click <strong>▶ Load Video</strong>, then click <strong>Generate Checkpoints</strong> and tick each point as you finish watching to earn XP & Coins.</div>
        </div>
        <div class="row mb-2">
          <input type="text" id="lecYtUrl" placeholder="Paste your YouTube lecture link here..." value="${esc(lec?.ytUrl || '')}" style="flex:1"/>
          <button class="btn btn-secondary" id="loadYtBtn">▶ Load Video</button>
          ${lec?.ytId ? '<button class="btn btn-secondary btn-sm" id="syncYtNowBtn">🔄 Sync</button>' : ''}
        </div>
        ${lec?.ytId ? `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:14px;margin-bottom:14px;border:1px solid var(--border);background:#000"><div id="ytPlayerMount" style="position:absolute;top:0;left:0;width:100%;height:100%"></div></div>` : ''}

        <div class="grid-4 mb-2">
          <label class="field">Hours<input type="number" id="lecH" min="0" max="50" value="${lec ? Math.floor(lec.totalSec / 3600) : 1}"/></label>
          <label class="field">Minutes<input type="number" id="lecM" min="0" max="59" value="${lec ? Math.floor((lec.totalSec % 3600) / 60) : 30}"/></label>
          <label class="field">Seconds<input type="number" id="lecS" min="0" max="59" value="${lec ? lec.totalSec % 60 : 0}"/></label>
          <label class="field">Interval
            <select id="lecInt">
              <option value="10" ${lec?.intervalMin === 10 ? 'selected' : ''}>10 min</option>
              <option value="15" ${lec?.intervalMin === 15 ? 'selected' : ''}>15 min</option>
              <option value="20" ${!lec || lec.intervalMin === 20 ? 'selected' : ''}>20 min</option>
              <option value="25" ${lec?.intervalMin === 25 ? 'selected' : ''}>25 min</option>
            </select>
          </label>
        </div>
        <div class="row mb-2">
          <button class="btn" id="genCheckpointsBtn">${lec?.checkpoints?.length ? 'Regenerate Checkpoints' : 'Generate Checkpoints'}</button>
          <button class="btn btn-secondary btn-sm" id="manualLecEditBtn">✏️ Forgot Timer? Manual Log</button>
        </div>

        ${lec?.checkpoints?.length || doneSec > 0 ? `
          <div class="progress-bar mb-2"><span style="width:${pct}%"></span></div>
          <div class="small muted mb-2">Logged lecture progress: <strong>${fmtTime(doneSec)}</strong> (${pct}%)</div>
          ${cpWithCum.map((cp, idx) => `
            <div class="row space-between" style="padding:10px 12px;background:var(--panel-2);border:1px solid var(--border);border-radius:10px;margin-bottom:7px">
              <label class="row" style="gap:9px;cursor:pointer">
                <input type="checkbox" data-cp-id="${cp.id}" ${cp.done ? 'checked' : ''} style="transform:scale(1.15)"/>
                <span class="small"><strong>CP ${idx + 1}</strong> · <span style="color:var(--accent)">${fmtTime(cp.endSec)}</span> <span class="muted">(${fmtTime(cp.durSec)})</span></span>
              </label>
              <span class="small muted">${cp.done ? '✓ Done' : `+${Math.max(2, Math.round(cp.durSec / 300))} XP`}</span>
            </div>
          `).join('')}
        ` : '<p class="muted small">Load a YouTube link, start the big lecture timer, or generate checkpoints above.</p>'}
      </section>

      <div class="${lectureMobileTab === 'video' ? 'lecture-pane-hidden' : ''}">
        <section class="panel">
          <h3>📋 Subtopics Checklist</h3>
          <div class="mt-1">
            ${concepts.subtopics.map((st, i) => `
              <label class="row" style="gap:8px;padding:7px 9px;background:var(--panel-2);border-radius:8px;margin-bottom:6px;cursor:pointer">
                <input type="checkbox" data-sub-idx="${i}" ${subDoneMap[i] ? 'checked' : ''}/>
                <span class="small" style="${subDoneMap[i] ? 'text-decoration:line-through;opacity:0.65' : ''}">${esc(st)}</span>
              </label>
            `).join('')}
          </div>
        </section>

        <section class="panel">
          <h3>⏱️ Video Timestamps</h3>
          <details class="mt-1 mb-1">
            <summary class="small muted" style="cursor:pointer">Paste timestamps from YouTube description</summary>
            <textarea id="ytTsInput" rows="3" class="mt-1" placeholder="00:00 Intro&#10;37:43 Core Derivation"></textarea>
            <button class="btn btn-sm mt-1" id="parseTsBtn">Parse Topics</button>
          </details>
          ${lec?.ytTopics?.length ? lec.ytTopics.map((t) => `
            <div class="row space-between" style="padding:7px 9px;background:var(--panel-2);border-radius:8px;margin-bottom:6px">
              <label class="row" style="gap:8px;cursor:pointer;flex:1"><input type="checkbox" data-ytt-id="${t.id}" ${t.done ? 'checked' : ''}/><span class="small">${esc(t.title)}</span></label>
              <button class="btn btn-secondary btn-sm" data-seek-sec="${t.timeSec}">${fmtTime(t.timeSec)}</button>
            </div>
          `).join('') : '<div class="small muted">No timestamps pasted yet.</div>'}
        </section>


      </div>
    </div>
  `;

  bindMomentumHandlers(el);
  el.querySelector('#mobTabVideo').onclick = () => { lectureMobileTab = 'video'; renderLecture(el); };
  el.querySelector('#mobTabConcepts').onclick = () => { lectureMobileTab = 'concepts'; renderLecture(el); };
  el.querySelector('#lecNextArena').onclick = () => setView('arena');

  const startBtn = el.querySelector('#startLecTimerBtn');
  if (startBtn) startBtn.onclick = () => {
    lecTimerRunning = true; lecTimerPaused = false; lecTimerStartMs = Date.now(); lecTimerPausedMs = 0; timerMinimized = false;
    clearInterval(lecTimerInt);
    lecTimerInt = setInterval(() => {
      const d = document.getElementById('lecTimerDisp');
      const mPill = document.getElementById('minTimerText');
      const txt = fmtTime(getLecElapsedSec());
      if (d) d.textContent = txt;
      if (mPill && timerMinimized) mPill.textContent = `🎬 ${txt}`;
    }, 500);
    renderLecture(el);
  };
  const minBtn = el.querySelector('#minLecTimerBtn');
  if (minBtn) minBtn.onclick = () => { timerMinimized = true; document.getElementById('minTimerPill').hidden = false; renderLecture(el); };
  const pauseBtn = el.querySelector('#pauseLecTimerBtn');
  if (pauseBtn) pauseBtn.onclick = () => {
    if (!lecTimerPaused) { lecTimerPaused = true; lecTimerPauseStart = Date.now(); }
    else { lecTimerPaused = false; lecTimerPausedMs += Date.now() - lecTimerPauseStart; }
    renderLecture(el);
  };
  const endBtn = el.querySelector('#endLecTimerBtn');
  if (endBtn) endBtn.onclick = async () => {
    const sec = Math.round(getLecElapsedSec());
    clearInterval(lecTimerInt); lecTimerRunning = false; timerMinimized = false; document.getElementById('minTimerPill').hidden = true;
    if (sec >= 15) {
      state.lectures[ch.id] = state.lectures[ch.id] || { totalSec: Math.max(sec, 1800), intervalMin: 20, checkpoints: [], manualLoggedSec: 0 };
      state.lectures[ch.id].manualLoggedSec = (state.lectures[ch.id].manualLoggedSec || 0) + sec;
      awardXpOnce(`lectimer-${Date.now()}`, Math.max(3, Math.round(sec / 300) * 2), `Lecture focus (${fmtTime(sec)})`, null, true);
      logActivity('lecture', `Lecture timer (${fmtTime(sec)}) — ${ch.name}`, ch.id);
      await commitState();
    }
    renderLecture(el);
  };

  el.querySelector('#manualLecEditBtn').onclick = () => {
    const mins = prompt(`Forgot to start/stop the timer for ${ch.name}?\nEnter minutes actually studied (e.g. 45):`, '30');
    const m = Math.max(0, Number(mins) || 0);
    if (!m) return;
    const sec = Math.round(m * 60);
    state.lectures[ch.id] = state.lectures[ch.id] || { totalSec: Math.max(sec, 1800), intervalMin: 20, checkpoints: [], manualLoggedSec: 0 };
    state.lectures[ch.id].manualLoggedSec = (state.lectures[ch.id].manualLoggedSec || 0) + sec;
    awardXpOnce(`lecman-${Date.now()}`, Math.max(2, Math.round(m / 5)), `Manual lecture log (${m} min)`, null, false);
    logActivity('lecture', `Manual lecture (${m} min) — ${ch.name}`, ch.id);
    commitState(); renderLecture(el);
  };

  el.querySelector('#loadYtBtn').onclick = () => {
    const rawUrl = el.querySelector('#lecYtUrl').value.trim(), ytId = extractYtId(rawUrl);
    if (!ytId) return showToast('Paste a valid YouTube link.');
    state.lectures[ch.id] = { ...(state.lectures[ch.id] || { totalSec: 0, intervalMin: 20, checkpoints: [], ytTopics: [] }), ytUrl: rawUrl, ytId };
    commitState(); renderLecture(el);
  };
  const syncBtn = el.querySelector('#syncYtNowBtn');
  if (syncBtn) syncBtn.onclick = () => { syncYtCheckpointsNow(ch, el); showToast('Synced timestamp.'); };

  el.querySelector('#genCheckpointsBtn').onclick = () => {
    const total = Math.max(0, +el.querySelector('#lecH').value || 0) * 3600 + Math.max(0, +el.querySelector('#lecM').value || 0) * 60 + Math.max(0, +el.querySelector('#lecS').value || 0);
    const intervalMin = +el.querySelector('#lecInt').value || 20;
    if (total <= 0) return showToast('Enter duration > 0.');
    const chunkSec = intervalMin * 60, checkpoints = [];
    let rem = total, idx = 1;
    while (rem > 0) { const dur = Math.min(chunkSec, rem); checkpoints.push({ id: `${ch.id}-cp-${idx}-${dur}`, durSec: dur, done: false, doneAt: null }); rem -= dur; idx++; }
    state.lectures[ch.id] = { ...(state.lectures[ch.id] || {}), totalSec: total, intervalMin, checkpoints };
    commitState(); renderLecture(el);
  };

  el.querySelectorAll('[data-cp-id]').forEach((cb) => {
    cb.onchange = () => {
      const cp = state.lectures[ch.id].checkpoints.find((x) => x.id === cb.dataset.cpId);
      if (!cp) return;
      cp.done = cb.checked;
      if (cp.done) {
        cp.doneAt = new Date().toISOString();
        awardXpOnce(`lec-${cp.id}`, Math.max(2, Math.round(cp.durSec / 300)), `Checkpoint (${ch.name})`, cb);
        logActivity('lecture', `Lecture checkpoint (${fmtTime(cp.durSec)}) — ${ch.name}`, ch.id);
        setMomentum(`${ch.name} — Checkpoint Saved`, 'Ready to practice questions for this chapter?', [{ label: '⚔️ Practice Arena', fn: () => setView('arena') }]);
      }
      commitState(); renderLecture(el);
    };
  });
  el.querySelectorAll('[data-sub-idx]').forEach((cb) => {
    cb.onchange = () => {
      state.subtopicsDone[ch.id] = state.subtopicsDone[ch.id] || {};
      state.subtopicsDone[ch.id][cb.dataset.subIdx] = cb.checked;
      if (cb.checked) playSound('tick', soundOn());
      commitState(); renderLecture(el);
    };
  });
  el.querySelector('#parseTsBtn').onclick = () => {
    const topics = parseTimestampText(el.querySelector('#ytTsInput').value);
    if (!topics.length) return showToast('No timestamps found.');
    state.lectures[ch.id] = { ...(state.lectures[ch.id] || { totalSec: 0, intervalMin: 20, checkpoints: [] }), ytTopics: topics };
    commitState(); renderLecture(el);
  };
  el.querySelectorAll('[data-ytt-id]').forEach((cb) => {
    cb.onchange = () => { const t = state.lectures[ch.id]?.ytTopics?.find((x) => x.id === cb.dataset.yttId); if (t) t.done = cb.checked; commitState(); };
  });
  el.querySelectorAll('[data-seek-sec]').forEach((btn) => {
    btn.onclick = () => { if (ytPlayer?.seekTo) { ytPlayer.seekTo(+btn.dataset.seekSec, true); ytPlayer.playVideo?.(); } else showToast('Load a YouTube video first.'); };
  });


  if (lec?.ytId) {
    loadYtApi().then(() => {
      const mount = document.getElementById('ytPlayerMount');
      if (!mount) return;
      ytPlayer = new window.YT.Player('ytPlayerMount', {
        videoId: lec.ytId, playerVars: { rel: 0, modestbranding: 1 },
        events: {
          onReady: (e) => {
            const dur = Math.floor(e.target.getDuration() || 0);
            if (dur > 0 && (!lec.totalSec || !lec.checkpoints?.length)) {
              el.querySelector('#lecH').value = Math.floor(dur / 3600);
              el.querySelector('#lecM').value = Math.floor((dur % 3600) / 60);
              el.querySelector('#lecS').value = dur % 60;
            }
          },
          onStateChange: (e) => {
            clearInterval(ytPollInterval);
            syncYtCheckpointsNow(ch, el);
            if (e.data === window.YT.PlayerState.PLAYING) ytPollInterval = setInterval(() => syncYtCheckpointsNow(ch, el), 2000);
          }
        }
      });
    });
  }
}

// ================= 4. PYQ & BOSS ARENA (Breathing + Big Maximizable Timer + Manual Edit + Share Card) =================
function stopArenaTimer() { clearInterval(timerInterval); timerInterval = null; }
function getCurrentActiveElapsedSec() {
  if (!activeSession) return 0;
  return Math.max(0, ((qIsPaused ? qPauseStartMs : Date.now()) - qStartMs - qPausedTotalMs) / 1000);
}
function startQuestionTimer() {
  stopArenaTimer();
  qStartMs = Date.now(); qPausedTotalMs = 0; qPauseStartMs = 0; qIsPaused = false;
  qSelectedIndep = ''; qSelectedReasons = new Set(); qReviewLater = false;
  timerInterval = setInterval(updateArenaTimerDisplay, 200);
}
function updateArenaTimerDisplay() {
  const disp = document.getElementById('arenaTimerVal'), statusEl = document.getElementById('arenaTimerStatus');
  const minPill = document.getElementById('minTimerText');
  if (!activeSession) return;
  const elapsed = getCurrentActiveElapsedSec();
  let txt = fmtTime(elapsed), cls = 'timer-display' + (qIsPaused ? ' paused' : ''), st = qIsPaused ? 'PAUSED — drink water / break excluded' : 'Stopwatch mode';
  if (activeSession.mode === 'countdown') {
    const rem = activeSession.targetSec - elapsed;
    if (rem >= 0) { txt = fmtTime(rem); st = qIsPaused ? 'PAUSED — excluded from solving time' : `Countdown · Target ${fmtTime(activeSession.targetSec)}`; }
    else { txt = `+${fmtTime(Math.abs(rem))}`; cls = 'timer-display overtime'; st = `OVERTIME · Active time: ${fmtTime(elapsed)}`; }
  }
  if (disp) { disp.textContent = txt; disp.className = cls; }
  if (statusEl) statusEl.textContent = st;
  if (minPill && timerMinimized) minPill.textContent = `⚔️ Q${activeSession.questions.length + 1} · ${txt}`;
}

function renderArena(el) {
  const ch = getChapter(state.activeChapterId);
  const exam = getExam();
  const scheme = MARKING_SCHEMES[exam.schemeId] || MARKING_SCHEMES.jee_main;

  if (batchCelebration) {
    const b = batchCelebration;
    el.innerHTML = `
      <section class="panel flow-glow" style="text-align:center">
        <span class="badge must">🎉 Batch ${b.batchNum} Cleared</span>
        <h2 class="mt-1">${b.count} Questions Logged (${b.accuracy}% Accuracy)</h2>
        <div class="grid-4 mt-2 mb-2">
          <div class="stat-card"><div class="label">Correct</div><div class="val">${b.correct}</div></div>
          <div class="stat-card"><div class="label">Incorrect</div><div class="val">${b.incorrect}</div></div>
          <div class="stat-card"><div class="label">Skipped</div><div class="val">${b.unattempted}</div></div>
          <div class="stat-card"><div class="label">Accuracy</div><div class="val">${b.accuracy}%</div></div>
        </div>
        <button class="btn btn-lg mt-1" id="continueNextBatchBtn">Continue to Next Batch →</button>
      </section>
    `;
    el.querySelector('#continueNextBatchBtn').onclick = () => { batchCelebration = null; startQuestionTimer(); renderArena(el); };
    return;
  }

  if (activeSession) {
    const qNum = activeSession.questions.length + 1, total = activeSession.totalQ, bs = activeSession.batchSize;
    el.innerHTML = `
      <section class="panel ${qCombo >= 3 ? 'flow-glow' : ''}">
        <div class="panel-header">
          <div>
            <span class="badge">${esc(activeSession.source)}</span>
            ${qCombo >= 3 ? `<span class="badge must">🔥 ${qCombo}× Flow Combo</span>` : ''}
            <h2 class="mt-1">${esc(ch.name)} — Question ${qNum} of ${total}</h2>
            <div class="small muted">Batch ${Math.floor((qNum - 1) / bs) + 1}/${Math.ceil(total / bs)} · Minimal distraction view</div>
          </div>
          <div class="row">
            <button class="btn btn-secondary btn-sm" id="minArenaBtn">${timerMinimized ? 'Maximize ↗' : 'Minimize ↘'}</button>
            <button class="btn btn-secondary btn-sm" id="commitArenaBtn">🛡️ Lock</button>
            <button class="btn btn-danger btn-sm" id="finishEarlyBtn">End Session</button>
          </div>
        </div>

        ${!timerMinimized ? `
          <div class="big-timer-card">
            <div id="arenaTimerVal" class="timer-display">00:00</div>
            <div id="arenaTimerStatus" class="small muted mb-2"></div>
            <button class="btn btn-secondary btn-lg" id="pauseResumeBtn">${qIsPaused ? '▶ Resume Timer' : '⏸ Pause (Water / Break)'}</button>
          </div>
        ` : ''}

        <div class="arena-actions">
          <button class="btn btn-success btn-xl" id="markCorrectBtn">✓ Correct (+${scheme.correct})</button>
          <button class="btn btn-danger btn-xl" id="markIncorrectBtn">✕ Wrong (${scheme.incorrect})</button>
          <button class="btn btn-secondary btn-xl" id="markSkipBtn">⏭ Skip</button>
        </div>

        <label class="row small mb-2" style="cursor:pointer;gap:7px">
          <input type="checkbox" id="qReviewChk" ${qReviewLater ? 'checked' : ''}/><span>Bookmark for Review Later</span>
        </label>
        <details>
          <summary class="small muted" style="cursor:pointer">Optional: Independence & Mistake Reason Tags</summary>
          <div class="mt-1">
            <div class="chip-group mb-2">${INDEPENDENCE_LEVELS.map((lvl) => `<button type="button" class="chip ${qSelectedIndep === lvl ? 'active' : ''}" data-indep="${esc(lvl)}">${esc(lvl)}</button>`).join('')}</div>
            <div class="chip-group">${MISTAKE_REASONS.map((r) => `<button type="button" class="chip ${qSelectedReasons.has(r) ? 'active' : ''}" data-reason="${esc(r)}">${esc(r)}</button>`).join('')}</div>
          </div>
        </details>
      </section>
    `;
    updateArenaTimerDisplay();
    el.querySelector('#minArenaBtn').onclick = () => {
      timerMinimized = !timerMinimized;
      document.getElementById('minTimerPill').hidden = !timerMinimized;
      renderArena(el);
    };
    el.querySelector('#commitArenaBtn').onclick = () => launchCommitmentMode(`${ch.name} PYQ Sprint`);
    el.querySelector('#qReviewChk').onchange = (e) => { qReviewLater = e.target.checked; };
    el.querySelectorAll('[data-indep]').forEach((b) => { b.onclick = () => { qSelectedIndep = qSelectedIndep === b.dataset.indep ? '' : b.dataset.indep; renderArena(el); }; });
    el.querySelectorAll('[data-reason]').forEach((b) => { b.onclick = () => { if (qSelectedReasons.has(b.dataset.reason)) qSelectedReasons.delete(b.dataset.reason); else qSelectedReasons.add(b.dataset.reason); renderArena(el); }; });
    const pb = el.querySelector('#pauseResumeBtn');
    if (pb) pb.onclick = () => {
      if (!qIsPaused) { qIsPaused = true; qPauseStartMs = Date.now(); }
      else { qIsPaused = false; qPausedTotalMs += Date.now() - qPauseStartMs; }
      renderArena(el);
    };
    const recordResult = async (result, btnEl) => {
      const solveSec = Math.round(getCurrentActiveElapsedSec());
      const pausedSec = Math.round((qPausedTotalMs + (qIsPaused ? Date.now() - qPauseStartMs : 0)) / 1000);
      const overtimeSec = activeSession.mode === 'countdown' ? Math.max(0, solveSec - activeSession.targetSec) : 0;
      if (result === 'correct') { qCombo++; triggerCelebration(`+${scheme.correct}`, btnEl, false, soundOn(), 'tick'); }
      else { qCombo = 0; playSound('click', soundOn()); }
      activeSession.questions.push({
        qNum, result, solveSec, pausedSec, overtimeSec,
        startedAt: new Date(qStartMs).toISOString(), finishedAt: new Date().toISOString(),
        independence: qSelectedIndep || null, reasons: [...qSelectedReasons], reviewLater: qReviewLater, editHistory: []
      });
      if (result === 'incorrect') {
        state.mistakes.push({
          id: uid('ms'), chapterId: activeSession.chapterId, subject: activeSession.subject,
          exerciseName: activeSession.name, qNum, originalResult: 'incorrect', solveSec,
          reasons: [...qSelectedReasons], independence: qSelectedIndep || '', notes: '',
          status: 'open', retries: [], createdAt: new Date().toISOString()
        });
      }
      if (qReviewLater) {
        state.reviewLater.push({ id: uid('rl'), chapterId: activeSession.chapterId, subject: activeSession.subject, exerciseName: activeSession.name, qNum, addedAt: new Date().toISOString(), done: false });
      }
      await commitState();
      if (activeSession.questions.length >= activeSession.totalQ) { await finalizeArenaSession(); return renderArena(el); }
      if (activeSession.questions.length % activeSession.batchSize === 0) {
        stopArenaTimer();
        triggerCelebration('Batch Clear!', null, true, soundOn(), 'triumph');
        const slice = activeSession.questions.slice(-activeSession.batchSize);
        const c = slice.filter((x) => x.result === 'correct').length, inc = slice.filter((x) => x.result === 'incorrect').length, sk = slice.filter((x) => x.result === 'unattempted').length;
        batchCelebration = { batchNum: activeSession.questions.length / activeSession.batchSize, count: slice.length, correct: c, incorrect: inc, unattempted: sk, accuracy: (c + inc) ? Math.round((c / (c + inc)) * 100) : 0 };
        return renderArena(el);
      }
      startQuestionTimer(); renderArena(el);
    };
    el.querySelector('#markCorrectBtn').onclick = (e) => recordResult('correct', e.currentTarget);
    el.querySelector('#markIncorrectBtn').onclick = (e) => recordResult('incorrect', e.currentTarget);
    el.querySelector('#markSkipBtn').onclick = (e) => recordResult('unattempted', e.currentTarget);
    el.querySelector('#finishEarlyBtn').onclick = async () => {
      if (!activeSession.questions.length) { stopArenaTimer(); activeSession = null; qCombo = 0; timerMinimized = false; document.getElementById('minTimerPill').hidden = true; return renderArena(el); }
      await finalizeArenaSession(); renderArena(el);
    };
    return;
  }

  const recentEx = state.exercises.slice(-6).reverse();
  el.innerHTML = `
    ${renderMomentumHtml()}
    <section class="panel">
      <div class="panel-header">
        <div><h2>PYQ & Boss Arena — ${esc(ch.name)}</h2><div class="muted small">Breathing reset → Big distraction-free timer → Exam-pace & bleed analysis after finish.</div></div>
        <span class="badge must">${esc(ch.subject)} · ${esc(ch.priority)}</span>
      </div>
      <div class="grid-3 mb-2">
        <label class="field">Question Source<select id="arSource">${EXERCISE_SOURCES.map((s) => `<option>${esc(s)}</option>`).join('')}</select></label>
        <label class="field">Session Name<input type="text" id="arName" value="${esc(ch.name)} Sprint"/></label>
        <label class="field">Boss Challenge (Optional)<select id="arBoss"><option value="">Regular Practice</option>${BOSS_TYPES.map((b) => `<option>${esc(b)}</option>`).join('')}</select></label>
      </div>
      <div class="grid-4 mb-2">
        <label class="field">Total Questions<input type="number" id="arTotalQ" min="1" max="200" value="15"/></label>
        <label class="field">Batch Size<input type="number" id="arBatch" min="1" max="50" value="${state.settings.defaultBatchSize || 15}"/></label>
        <label class="field">Timer Mode<select id="arMode"><option value="countdown">Countdown</option><option value="stopwatch">Stopwatch</option></select></label>
        <label class="field">Target Sec / Q<input type="number" id="arTarget" min="15" max="900" value="${exam.paceSec || 120}"/></label>
      </div>
      <div class="row">
        <button class="btn btn-lg" id="startArenaBtn">▶ Start Practice Session</button>
        <button class="btn btn-secondary" id="manualSessionBtn">✏️ Forgot Timer? Manual Log</button>
      </div>
    </section>

    <section class="panel">
      <h3>Post-Session Analysis (Negative Bleed, Pace & Shareable Cards)</h3>
      ${recentEx.length ? recentEx.map((ex) => {
        const c = ex.questions.filter((q) => q.result === 'correct').length, inc = ex.questions.filter((q) => q.result === 'incorrect').length;
        const att = c + inc, acc = att ? Math.round((c / att) * 100) : 0, score = Math.round((scheme.correct * c + scheme.incorrect * inc) * 100) / 100;
        const totTime = ex.questions.reduce((s, q) => s + (q.solveSec || 0), 0);
        const pace = getPaceBadge(ex.questions.length ? Math.round(totTime / ex.questions.length) : 0);
        return `
          <details style="margin-top:10px;background:var(--panel-2);padding:12px;border-radius:12px;border:1px solid var(--border)">
            <summary style="cursor:pointer">
              <strong>${esc(ex.name)}</strong> · ${esc(getChapter(ex.chapterId).name)} ·
              <span class="badge must">${acc}% acc</span> <span class="badge">Score: ${score}</span>
              ${inc > 0 ? `<span class="badge deleted">Bleed: ${Math.round(inc * scheme.incorrect * 100) / 100}</span>` : '<span class="badge must">0 Bleed</span>'}
              <span class="badge ${pace.cls}">${pace.label}</span>
            </summary>
            <div class="row mt-1 mb-1">
              <button class="btn btn-sm" data-share-ex="${ex.id}">📸 Share Verified Card</button>
            </div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Q#</th><th>Result</th><th>Time (Edit)</th><th>Correct Result</th></tr></thead>
                <tbody>
                  ${ex.questions.map((q, qi) => `
                    <tr>
                      <td>Q${q.qNum}</td>
                      <td><strong>${q.result}</strong></td>
                      <td><input type="number" data-edit-time-ex="${ex.id}" data-edit-qi="${qi}" value="${q.solveSec || 0}" style="width:76px;padding:4px 7px;font-size:12px"/> s</td>
                      <td><select data-edit-ex="${ex.id}" data-edit-qi="${qi}" style="width:auto;padding:4px 8px;font-size:12px"><option value="correct" ${q.result === 'correct' ? 'selected' : ''}>correct</option><option value="incorrect" ${q.result === 'incorrect' ? 'selected' : ''}>incorrect</option><option value="unattempted" ${q.result === 'unattempted' ? 'selected' : ''}>unattempted</option></select></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </details>
        `;
      }).join('') : '<p class="muted small mt-1">No practice sessions yet.</p>'}
    </section>
  `;
  bindMomentumHandlers(el);
  el.querySelector('#startArenaBtn').onclick = () => {
    const cfg = {
      id: uid('ex'), chapterId: ch.id, subject: ch.subject, source: el.querySelector('#arSource').value,
      name: el.querySelector('#arName').value.trim() || `${ch.name} Practice`, bossType: el.querySelector('#arBoss').value || null,
      totalQ: Math.max(1, +el.querySelector('#arTotalQ').value || 15), batchSize: Math.max(1, +el.querySelector('#arBatch').value || 15),
      mode: el.querySelector('#arMode').value, targetSec: Math.max(15, +el.querySelector('#arTarget').value || 120),
      createdAt: new Date().toISOString(), finishedAt: null, questions: []
    };
    runBreathingGuide(() => {
      qCombo = 0; timerMinimized = false; activeSession = cfg;
      startQuestionTimer(); renderArena(el);
    });
  };
  el.querySelector('#manualSessionBtn').onclick = async () => {
    const c = Math.max(0, Number(prompt(`Manual Log (${ch.name}) — How many CORRECT?`, '10')) || 0);
    const w = Math.max(0, Number(prompt('How many INCORRECT?', '2')) || 0);
    const m = Math.max(1, Number(prompt('Total minutes taken?', '25')) || 25);
    if (c + w === 0) return;
    const perSec = Math.round((m * 60) / (c + w));
    const qs = [];
    for (let i = 1; i <= c; i++) qs.push({ qNum: i, result: 'correct', solveSec: perSec, pausedSec: 0, overtimeSec: 0, reasons: [] });
    for (let i = 1; i <= w; i++) qs.push({ qNum: c + i, result: 'incorrect', solveSec: perSec, pausedSec: 0, overtimeSec: 0, reasons: [] });
    const ex = { id: uid('ex'), chapterId: ch.id, subject: ch.subject, source: 'Manual Entry', name: `${ch.name} (Manual Log)`, bossType: null, totalQ: qs.length, batchSize: qs.length, mode: 'stopwatch', targetSec: 120, createdAt: new Date().toISOString(), finishedAt: new Date().toISOString(), questions: qs };
    state.exercises.push(ex);
    awardXpOnce(`ex-${ex.id}`, Math.max(5, c * 2 + w), `Manual session (${c}/${qs.length})`, null, true);
    logActivity('practice', `Manual session: ${c}/${qs.length} — ${ch.name}`, ch.id);
    await commitState(); renderArena(el);
  };
  el.querySelectorAll('[data-edit-ex]').forEach((sel) => {
    sel.onchange = async () => {
      const ex = state.exercises.find((x) => x.id === sel.dataset.editEx), q = ex?.questions[+sel.dataset.editQi];
      if (!q) return;
      q.result = sel.value; await commitState(); renderArena(el);
    };
  });
  el.querySelectorAll('[data-edit-time-ex]').forEach((inp) => {
    inp.onchange = async () => {
      const ex = state.exercises.find((x) => x.id === inp.dataset.editTimeEx), q = ex?.questions[+inp.dataset.editQi];
      if (!q) return;
      q.solveSec = Math.max(1, +inp.value || 1); await commitState(); renderArena(el);
    };
  });
  el.querySelectorAll('[data-share-ex]').forEach((btn) => {
    btn.onclick = () => {
      const ex = state.exercises.find((x) => x.id === btn.dataset.shareEx);
      if (!ex) return;
      const c = ex.questions.filter((q) => q.result === 'correct').length, inc = ex.questions.filter((q) => q.result === 'incorrect').length;
      const acc = (c + inc) ? Math.round((c / (c + inc)) * 100) : 0;
      const totSec = ex.questions.reduce((s, q) => s + (q.solveSec || 0), 0);
      openShareProgressModal({
        title: `${getChapter(ex.chapterId).name} Sprint`,
        headline: `${acc}% Accuracy · ${c}/${ex.questions.length} Qs`,
        subline: `Total Time: ${fmtTime(totSec)} · Avg ${fmtTime(Math.round(totSec / Math.max(1, ex.questions.length)))}/Q`,
        defaultCaption: `Completed ${ex.questions.length} questions of ${getChapter(ex.chapterId).name} at ${acc}% accuracy! ⚔️`
      });
    };
  });
}

async function finalizeArenaSession() {
  stopArenaTimer();
  timerMinimized = false;
  document.getElementById('minTimerPill').hidden = true;
  if (!activeSession) return;
  activeSession.finishedAt = new Date().toISOString();
  state.exercises.push(activeSession);
  const c = activeSession.questions.filter((q) => q.result === 'correct').length;
  const inc = activeSession.questions.filter((q) => q.result === 'incorrect').length;
  const sk = activeSession.questions.filter((q) => q.result === 'unattempted').length;
  const acc = (c + inc) ? Math.round((c / (c + inc)) * 100) : 0;
  const totTime = activeSession.questions.reduce((s, q) => s + (q.solveSec || 0), 0);

  awardXpOnce(`ex-${activeSession.id}`, Math.max(6, c * 2 + inc), `${activeSession.name} (${acc}%)`, null, true);
  logActivity('practice', `${activeSession.name}: ${c}/${activeSession.questions.length} (${acc}% acc)`, activeSession.chapterId);

  if (activeSession.bossType) {
    state.bosses.push({ id: uid('boss'), chapterId: activeSession.chapterId, subject: activeSession.subject, type: activeSession.bossType, totalQ: activeSession.questions.length, correct: c, incorrect: inc, unattempted: sk, accuracy: acc, timeSec: totTime, dateIso: new Date().toISOString(), exerciseId: activeSession.id });
    if (acc >= 80) awardXpOnce(`boss-win-${activeSession.id}`, 30, `${activeSession.bossType} Cleared!`, null, true);
  }
  if (!state.revisions[activeSession.chapterId]?.nextDate) {
    state.revisions[activeSession.chapterId] = { nextDate: addDaysKey(acc >= 75 ? 4 : 2), history: [] };
  }
  const chName = getChapter(activeSession.chapterId).name;
  setMomentum(`Session Complete — ${acc}% Accuracy!`, `Logged ${activeSession.questions.length} Qs on ${chName}.`, [
    { label: '🔁 Review Mistakes', fn: () => setView('revision') },
    { label: '📘 Chapter Study', fn: () => setView('study') }
  ]);
  activeSession = null; qCombo = 0;
  await commitState();
}

// ================= 5. CHAPTER STUDY =================
function renderChapterStudy(el) {
  const ch = getChapter(state.activeChapterId), m = computeChapterMetrics(ch.id), pace = getPaceBadge(m.avgSec);
  const concepts = getChapterConcepts(ch.id), subDoneMap = state.subtopicsDone[ch.id] || {};
  el.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <div><h2>Chapter Study — ${esc(ch.name)}</h2><div class="muted small">Aggregated from Lecture, PYQ Arena & Spaced Revisions.</div></div>
        <div class="row"><span class="badge ${pace.cls}">${pace.label}</span><span class="badge must">${esc(m.status)}</span></div>
      </div>
      <div class="grid-4 mb-2">
        <div class="stat-card"><div class="label">Lecture</div><div class="val">${m.lecPct}%</div><div class="sub">${fmtTime(m.lecDone)}</div></div>
        <div class="stat-card"><div class="label">Practice</div><div class="val">${m.totalQ} Qs</div><div class="sub">${m.correct}C · ${m.incorrect}W · ${m.unattempted}S</div></div>
        <div class="stat-card"><div class="label">Accuracy</div><div class="val">${m.accuracy === null ? '—' : m.accuracy + '%'}</div><div class="sub">Wrong: ${m.incorrect}</div></div>
        <div class="stat-card"><div class="label">Best Boss</div><div class="val">${m.bestBoss === null ? '—' : m.bestBoss + '%'}</div><div class="sub">${m.revCount} revisions</div></div>
      </div>
      <div class="grid-2">
        <div class="stat-card">
          <div class="label">Chapter Subtopics Overview</div>
          <div class="mt-1">${concepts.subtopics.map((st, i) => `<div class="formula-card" style="${subDoneMap[i] ? 'opacity:0.65;text-decoration:line-through' : ''}">${subDoneMap[i] ? '✓ ' : '• '}${esc(st)}</div>`).join('')}</div>
        </div>
        <div class="stat-card">
          <div class="label">Confidence Builder vs Evidence</div>
          <div class="row mt-1 mb-1"><span class="small muted">Confidence:</span>${[1, 2, 3, 4, 5].map((n) => `<button class="btn btn-sm ${m.confidence === n ? '' : 'btn-secondary'}" data-set-conf="${n}">${n}</button>`).join('')}</div>
          ${m.confMismatch ? `<div class="badge warn mt-1">${esc(m.confMismatch)}</div>` : '<div class="small muted mt-1">Your confidence aligns realistically with performance.</div>'}
          ${m.weakReasons.length ? `<div class="small mt-1" style="color:var(--warn)">Focus next on: ${esc(m.weakReasons.join(' · '))}</div>` : ''}
        </div>
      </div>
    </section>
  `;
  el.querySelectorAll('[data-set-conf]').forEach((b) => {
    b.onclick = () => { state.chapterMeta[ch.id] = { ...(state.chapterMeta[ch.id] || {}), confidence: +b.dataset.setConf }; commitState(); renderChapterStudy(el); };
  });
}

// ================= 6. REVISION ARENA & 5-MINUTE NIGHT RECALL =================
function launchNightRecall() {
  const deck = [];
  const chIds = [...new Set([state.activeChapterId, ...state.exercises.slice(-3).map((e) => e.chapterId)])];
  for (const cid of chIds) {
    const chName = getChapter(cid).name, c = getChapterConcepts(cid);
    for (const st of c.subtopics) if (deck.length < 5) deck.push({ kind: 'Concept Recall', chapter: chName, front: `Explain the core idea of: ${st}`, back: `Check your notes on "${st}" inside ${chName}. Can you explain it clearly in 2 sentences without looking?` });
  }
  const openM = state.mistakes.filter((m) => m.status !== 'resolved').slice().reverse();
  for (const m of openM.slice(0, 3)) {
    deck.push({ kind: 'Mistake Recall', chapter: getChapter(m.chapterId).name, front: `${m.exerciseName} · Q${m.qNum}`, back: `Took ${fmtTime(m.solveSec)}. ${m.reasons?.length ? 'Reason: ' + m.reasons.join(', ') : 'Visualize the clean solution before sleep.'}` });
  }
  if (!deck.length) return showToast('Complete a practice session or select a chapter first.');
  nightRecallDeck = deck; nightRecallIdx = 0; nightRecallFlipped = false; renderNightRecallOverlay();
}

function renderNightRecallOverlay() {
  const ov = document.getElementById('breathingOverlay');
  const card = nightRecallDeck[nightRecallIdx];
  ov.hidden = false;
  ov.innerHTML = `
    <div class="story-card" style="text-align:center;max-width:500px">
      <div class="row space-between mb-2"><span class="badge must">🌙 ${esc(card.kind)} · ${nightRecallIdx + 1}/${nightRecallDeck.length}</span><button class="btn btn-secondary btn-sm" id="closeNightBtn">✕ Exit</button></div>
      <div class="muted small mb-1">${esc(card.chapter)}</div>
      <h2 style="margin:14px 0">${esc(card.front)}</h2>
      ${nightRecallFlipped ? `<div class="formula-card mt-2" style="text-align:left;font-size:15px">${esc(card.back)}</div><button class="btn btn-lg mt-2" id="nextNightBtn">${nightRecallIdx + 1 < nightRecallDeck.length ? 'Next Card →' : '✓ Finish Night Recall'}</button>` : `<button class="btn btn-secondary btn-lg mt-2" id="flipNightBtn">Tap to Reveal</button>`}
    </div>
  `;
  ov.querySelector('#closeNightBtn').onclick = () => { ov.hidden = true; };
  const fb = ov.querySelector('#flipNightBtn');
  if (fb) fb.onclick = () => { nightRecallFlipped = true; playSound('tick', soundOn()); renderNightRecallOverlay(); };
  const nb = ov.querySelector('#nextNightBtn');
  if (nb) nb.onclick = () => {
    if (nightRecallIdx + 1 < nightRecallDeck.length) { nightRecallIdx++; nightRecallFlipped = false; renderNightRecallOverlay(); }
    else { ov.hidden = true; awardXpOnce(`night-${todayKey()}`, 12, '5-Minute Night Recall complete', null, true); logActivity('revision', 'Completed 5-Minute Night Recall Mode'); commitState(); }
  };
}

function renderRevisionArena(el) {
  const tk = todayKey();
  const scheduled = getChapters().filter((c) => c.syllabusStatus === 'Current' && state.revisions[c.id]?.nextDate).sort((a, b) => state.revisions[a.id].nextDate.localeCompare(state.revisions[b.id].nextDate));
  const openMistakes = state.mistakes.filter((m) => m.status !== 'resolved');
  const openReview = state.reviewLater.filter((r) => !r.done);
  const randomMissed = openMistakes.length ? openMistakes[Math.floor(Math.random() * openMistakes.length)] : null;

  el.innerHTML = `
    <div class="row space-between mb-2">
      <div><h2 style="margin:0">Revision Arena</h2><div class="small muted">Spaced revisions aligned to your exam dates, Mistake Notebook & Night Recall.</div></div>
      <button class="btn" id="openNightRecallBtn">🌙 5-Minute Night Recall</button>
    </div>
    ${randomMissed ? `
      <div class="missed-banner">
        <div class="row space-between">
          <div>
            <span class="badge deleted">Last Time You Missed...</span>
            <div style="font-weight:700;margin-top:6px">${esc(getChapter(randomMissed.chapterId).name)} · ${esc(randomMissed.exerciseName)} · Q${randomMissed.qNum}</div>
            <div class="small muted">Took ${fmtTime(randomMissed.solveSec)} ${randomMissed.reasons?.length ? '· ' + esc(randomMissed.reasons.join(', ')) : ''}</div>
          </div>
          <button class="btn btn-success btn-sm" data-retry-ok="${randomMissed.id}">✓ Solved Correctly Now</button>
        </div>
      </div>
    ` : ''}
    <div class="grid-2">
      <section class="panel">
        <div class="panel-header"><h3>Spaced Revision Schedule</h3><button class="btn btn-sm" id="scheduleActiveRevBtn">+ Schedule Active Chapter</button></div>
        ${scheduled.length ? scheduled.map((c) => {
          const rev = state.revisions[c.id], overdue = rev.nextDate < tk;
          return `<div class="row space-between" style="padding:10px;background:var(--panel-2);border-radius:10px;margin-bottom:8px;border:1px solid var(--border)"><div><strong>${esc(c.name)}</strong> <span class="badge ${overdue ? 'deleted' : ''}">${overdue ? 'Overdue' : rev.nextDate}</span></div><div class="row"><input type="date" value="${rev.nextDate}" data-rev-date="${c.id}" style="width:auto;padding:5px 7px;font-size:12px"/><button class="btn btn-success btn-sm" data-rev-done="${c.id}">✓ Done</button></div></div>`;
        }).join('') : '<p class="muted small">No revisions scheduled yet.</p>'}
      </section>
      <section class="panel">
        <h3>Review Later Queue (${openReview.length})</h3>
        <div class="mt-1">${openReview.length ? openReview.map((r) => `<div class="row space-between" style="padding:9px 10px;background:var(--panel-2);border-radius:10px;margin-bottom:7px;border:1px solid var(--border)"><div class="small"><strong>${esc(getChapter(r.chapterId).name)}</strong> · ${esc(r.exerciseName)} Q${r.qNum}</div><button class="btn btn-success btn-sm" data-rl-done="${r.id}">✓ Done</button></div>`).join('') : '<p class="muted small">No bookmarked questions.</p>'}</div>
      </section>
    </div>
    <section class="panel">
      <h3>Mistake Notebook (${openMistakes.length} open)</h3>
      ${openMistakes.length ? openMistakes.slice().reverse().map((m) => `
        <div style="padding:12px;background:var(--panel-2);border:1px solid var(--border);border-radius:10px;margin-top:9px">
          <div class="row space-between">
            <div><strong>${esc(getChapter(m.chapterId).name)}</strong> · ${esc(m.exerciseName)} · <strong>Q${m.qNum}</strong> <span class="badge deleted">Original: ${esc(m.originalResult)} (${fmtTime(m.solveSec)})</span></div>
            <div class="row"><button class="btn btn-success btn-sm" data-retry-ok="${m.id}">Retry: Correct ✓</button><button class="btn btn-danger btn-sm" data-retry-no="${m.id}">Still Wrong</button></div>
          </div>
        </div>
      `).join('') : '<p class="muted small mt-1">Mistake Notebook is clean.</p>'}
    </section>
  `;
  el.querySelector('#openNightRecallBtn').onclick = launchNightRecall;
  el.querySelector('#scheduleActiveRevBtn').onclick = () => {
    const id = state.activeChapterId;
    state.revisions[id] = state.revisions[id] || { nextDate: addDaysKey(3), history: [] };
    if (!state.revisions[id].nextDate) state.revisions[id].nextDate = addDaysKey(3);
    commitState(); renderRevisionArena(el);
  };
  el.querySelectorAll('[data-rev-date]').forEach((i) => { i.onchange = () => { state.revisions[i.dataset.revDate].nextDate = i.value; commitState(); renderRevisionArena(el); }; });
  el.querySelectorAll('[data-rev-done]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.revDone, rev = state.revisions[id];
      rev.history = rev.history || []; rev.history.push({ dateIso: new Date().toISOString() });
      rev.nextDate = addDaysKey([3, 7, 14, 21][Math.min(rev.history.length - 1, 3)]);
      awardXpOnce(`rev-${id}-${todayKey()}`, 15, `Revised ${getChapter(id).name}`, b);
      logActivity('revision', `Revised ${getChapter(id).name}`, id);
      commitState(); renderRevisionArena(el);
    };
  });
  el.querySelectorAll('[data-rl-done]').forEach((b) => { b.onclick = () => { const it = state.reviewLater.find((r) => r.id === b.dataset.rlDone); if (it) it.done = true; playSound('tick', soundOn()); commitState(); renderRevisionArena(el); }; });
  const handleRetry = (id, res, btnEl) => {
    const m = state.mistakes.find((x) => x.id === id); if (!m) return;
    m.retries = m.retries || []; m.retries.push({ result: res, at: new Date().toISOString() });
    if (res === 'correct') { m.status = 'resolved'; awardXpOnce(`mfix-${m.id}`, 10, 'Mistake resolved!', btnEl); logActivity('revision', `Resolved mistake: ${m.exerciseName} Q${m.qNum}`, m.chapterId); }
    commitState(); renderRevisionArena(el);
  };
  el.querySelectorAll('[data-retry-ok]').forEach((b) => { b.onclick = (e) => handleRetry(b.dataset.retryOk, 'correct', e.currentTarget); });
  el.querySelectorAll('[data-retry-no]').forEach((b) => { b.onclick = (e) => handleRetry(b.dataset.retryNo, 'incorrect', e.currentTarget); });
}

// ================= 7. MOCK TESTS =================
function renderMockTests(el) {
  const exam = getExam();
  const subjects = (state.profile.subjects || exam.subjects).slice(0, 6);
  const mocks = state.mockTests.slice().reverse();
  const bestScore = state.mockTests.length ? Math.max(...state.mockTests.map((m) => m.score)) : null;

  el.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <div><h2>Mock Tests — ${esc(state.profile.examName)}</h2><div class="muted small">Verified marking schemes, negative-mark bleed & shareable result cards.</div></div>
        <div class="row">
          <button class="btn btn-secondary btn-sm" id="mockBreathBtn">🧘 Pre-Mock Breathing</button>
          ${bestScore !== null ? `<span class="badge must">Best: ${bestScore}</span>` : ''}
        </div>
      </div>
      <div class="grid-4 mb-2">
        <label class="field">Test Name<input type="text" id="mkName" placeholder="e.g. Full Mock #1"/></label>
        <label class="field">Source / Coaching<input type="text" id="mkSource" placeholder="e.g. Official / Self"/></label>
        <label class="field">Attempt Order<select id="mkOrder">${SUBJECT_ORDERS.map((o) => `<option>${esc(o)}</option>`).join('')}</select></label>
        <label class="field">Marking Scheme<select id="mkScheme">${Object.values(MARKING_SCHEMES).map((s) => `<option value="${s.id}" ${s.id === exam.schemeId ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}</select></label>
      </div>
      <div class="grid-2 mb-2">
        <label class="field">Total Marks<input type="number" id="mkTotal" value="${exam.totalMarks || 100}" min="1"/></label>
        <label class="field">Time Taken (min)<input type="number" id="mkTime" value="${exam.durationMin || 120}" min="1"/></label>
      </div>
      <div class="grid-2 mb-2" id="mkCustomBox" ${exam.schemeId === 'custom' ? '' : 'hidden'}>
        <label class="field">Custom Correct (+)<input type="number" id="mkCustomPos" value="4" step="0.25"/></label>
        <label class="field">Custom Incorrect (-)<input type="number" id="mkCustomNeg" value="-1" step="0.25"/></label>
      </div>
      <div class="grid-3 mb-2">
        ${subjects.map((s, i) => `
          <div class="stat-card">
            <div class="label">${esc(s)} (C / W / U)</div>
            <div class="row mt-1">
              <input type="number" data-mk-c="${i}" min="0" value="0" style="width:30%"/>
              <input type="number" data-mk-w="${i}" min="0" value="0" style="width:30%"/>
              <input type="number" data-mk-u="${i}" min="0" value="0" style="width:30%"/>
            </div>
          </div>
        `).join('')}
      </div>
      <button class="btn" id="saveMockBtn">Save Mock Test Result</button>
    </section>

    <section class="panel">
      <h3>Mock Test History (${mocks.length})</h3>
      ${mocks.length ? `
        <div class="table-wrap mt-1">
          <table>
            <thead><tr><th>Date</th><th>Test</th><th>Score</th><th>Bleed</th><th>Accuracy</th><th>Share</th></tr></thead>
            <tbody>
              ${mocks.map((m) => {
                const bleed = Math.round(Math.abs(m.incorrect * m.neg) * 100) / 100;
                return `<tr><td>${new Date(m.dateIso).toLocaleDateString()}</td><td><strong>${esc(m.name)}</strong><br><span class="small muted">${esc(m.subjectOrder || '')}</span></td><td><strong>${m.score} / ${m.totalMarks}</strong></td><td><span class="badge ${bleed > 0 ? 'deleted' : 'must'}">-${bleed}</span></td><td>${m.accuracy}%</td><td><button class="btn btn-secondary btn-sm" data-share-mock="${m.id}">📸</button></td></tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      ` : '<p class="muted small mt-1">No mock tests logged yet.</p>'}
    </section>
  `;
  const scSel = el.querySelector('#mkScheme'), custBox = el.querySelector('#mkCustomBox');
  scSel.onchange = () => { custBox.hidden = scSel.value !== 'custom'; };
  el.querySelector('#mockBreathBtn').onclick = () => runBreathingGuide(() => showToast('Breathing exercise complete.'));
  el.querySelector('#saveMockBtn').onclick = (e) => {
    const name = el.querySelector('#mkName').value.trim();
    if (!name) return showToast('Enter a test name.');
    const sc = MARKING_SCHEMES[scSel.value];
    const pos = scSel.value === 'custom' ? +el.querySelector('#mkCustomPos').value : sc.correct;
    const neg = scSel.value === 'custom' ? +el.querySelector('#mkCustomNeg').value : sc.incorrect;
    let correct = 0, incorrect = 0, unattempted = 0, score = 0;
    const subjMap = {};
    subjects.forEach((s, i) => {
      const c = Math.max(0, +el.querySelector(`[data-mk-c="${i}"]`).value || 0);
      const w = Math.max(0, +el.querySelector(`[data-mk-w="${i}"]`).value || 0);
      const u = Math.max(0, +el.querySelector(`[data-mk-u="${i}"]`).value || 0);
      const scVal = Math.round((c * pos + w * neg) * 100) / 100;
      subjMap[s] = { c, w, u, score: scVal };
      correct += c; incorrect += w; unattempted += u; score += scVal;
    });
    score = Math.round(score * 100) / 100;
    const accuracy = (correct + incorrect) ? Math.round((correct / (correct + incorrect)) * 100) : 0;
    const rec = { id: uid('mock'), name, source: el.querySelector('#mkSource').value.trim() || 'Mock', subjectOrder: el.querySelector('#mkOrder').value, schemeId: scSel.value, pos, neg, totalMarks: Math.max(1, +el.querySelector('#mkTotal').value || 100), timeMin: Math.max(1, +el.querySelector('#mkTime').value || 120), score, correct, incorrect, unattempted, accuracy, subjects: subjMap, dateIso: new Date().toISOString() };
    state.mockTests.push(rec);
    awardXpOnce(`mock-${rec.id}`, 45, `Mock Test (${score}/${rec.totalMarks})`, e.currentTarget, true);
    logActivity('mock', `${name}: ${score}/${rec.totalMarks} (${accuracy}%)`);
    commitState(); renderMockTests(el);
  };
  el.querySelectorAll('[data-share-mock]').forEach((b) => {
    b.onclick = () => {
      const m = state.mockTests.find((x) => x.id === b.dataset.shareMock);
      if (!m) return;
      openShareProgressModal({
        title: `${m.name} (${state.profile.examName})`,
        headline: `${m.score} / ${m.totalMarks} Marks`,
        subline: `Accuracy: ${m.accuracy}% · Attempt Order: ${m.subjectOrder || 'Standard'}`,
        defaultCaption: `Just scored ${m.score}/${m.totalMarks} (${m.accuracy}% accuracy) in ${m.name}! 📝`
      });
    };
  });
}

// ================= 8. COMMUNITY FEED & LIVE 1V1 BATTLEGROUND =================
async function renderCommunity(el) {
  const starterPosts = [
    { id: 'seed-1', author_name: 'Aarav Sharma', author_avatar: '🚀', exam_name: 'JEE Main', post_type: 'verified_card', caption: 'Zero negative bleed on Current Electricity today! Consistency beats motivation.', card_payload: { title: 'Current Electricity Sprint', headline: '93% Accuracy · 14/15 Qs', subline: 'Avg 1:48/Q · 0 Negative Bleed' }, likes_count: 14, liked_by: [], comments: [{ author_name: 'Rohan Das', body: 'Solid accuracy bro! Keep pushing.' }], created_at: new Date(Date.now() - 3600000 * 3).toISOString() },
    { id: 'seed-2', author_name: 'Ananya Verma', author_avatar: '🩺', exam_name: 'NEET UG', post_type: 'discussion', caption: 'Tip for anyone struggling with late-night focus: try the 5-Minute Night Recall mode before sleeping—way better than doomscrolling.', card_payload: null, likes_count: 9, liked_by: [], comments: [], created_at: new Date(Date.now() - 3600000 * 8).toISOString() }
  ];
  const remotePosts = await syncManager.fetchFeedPosts();
  cachedFeed = [...state.localFeed, ...remotePosts, ...starterPosts];
  const seen = new Set();
  const posts = cachedFeed.filter((p) => { if (seen.has(p.id)) return false; seen.add(p.id); return true; })
    .filter((p) => feedTab === 'mine' ? p.author_name === state.profile.nickname : true);

  el.innerHTML = `
    <div class="grid-2">
      <!-- Live 1v1 Battleground -->
      <section class="panel" style="border-color:rgba(61,213,152,0.4)">
        <div class="panel-header">
          <div><h2>⚔️ Live 1v1 Battleground</h2><div class="small muted">Race head-to-head in timed question sprints.</div></div>
          <span class="badge must">Real-Time</span>
        </div>
        ${activeBattle ? `
          <div class="verified-card-box">
            <div class="row space-between mb-1"><span class="badge time">Room: ${esc(activeBattle.roomCode)}</span><span class="small muted">Target: ${activeBattle.targetQ} Qs</span></div>
            <div class="grid-2 mt-1 mb-2">
              <div class="stat-card"><div class="label">${esc(activeBattle.myName)} (You)</div><div class="val" style="color:var(--accent)">${activeBattle.myScore} pts</div><div class="sub">${activeBattle.myDone}/${activeBattle.targetQ} Qs</div></div>
              <div class="stat-card"><div class="label">${esc(activeBattle.oppName)}</div><div class="val" style="color:var(--gold)">${activeBattle.oppScore} pts</div><div class="sub">${activeBattle.oppDone}/${activeBattle.targetQ} Qs</div></div>
            </div>
            <div class="row">
              <button class="btn btn-success" id="bHitOk" style="flex:1">✓ Solved (+4)</button>
              <button class="btn btn-danger" id="bHitNo">✕ Wrong (-1)</button>
              <button class="btn btn-secondary btn-sm" id="bLeave">Leave</button>
            </div>
          </div>
        ` : `
          <div class="row mb-1">
            <button class="btn" id="quickBotBattleBtn" style="flex:1">⚡ Quick 1v1 vs AI Pacer (10 Qs)</button>
            <button class="btn btn-secondary" id="createRoomBtn">Create Live Room</button>
          </div>
          <div class="row mt-1">
            <input type="text" id="joinCodeIn" placeholder="Enter 6-letter Room Code to join friend..." style="flex:1"/>
            <button class="btn btn-secondary btn-sm" id="joinRoomBtn">Join 1v1</button>
          </div>
        `}
      </section>

      <!-- Discussion Composer (No raw gallery upload — only verified cards or study discussion) -->
      <section class="panel">
        <div class="panel-header"><h3>💬 Start Study Discussion</h3><button class="btn btn-sm" id="feedShareMyCardBtn">📸 Share Verified Card</button></div>
        <textarea id="feedPostText" rows="2" placeholder="Share a study tip, ask a strategy doubt, or commit to today's target... (Only in-app verified cards allowed, no external screenshots)"></textarea>
        <div class="row space-between mt-1">
          <div class="row">
            <button class="chip ${feedTab === 'all' ? 'active' : ''}" id="tabAllFeed">All Students</button>
            <button class="chip ${feedTab === 'mine' ? 'active' : ''}" id="tabMyFeed">My Profile Feed</button>
          </div>
          <button class="btn btn-sm" id="publishPostBtn">Post →</button>
        </div>
      </section>
    </div>

    <section class="panel">
      <h3>Student Community Feed (${posts.length})</h3>
      <div class="mt-2">
        ${posts.map((p) => `
          <div class="stat-card mb-2">
            <div class="row space-between">
              <div class="row"><strong>${esc(p.author_avatar || '🎯')} ${esc(p.author_name)}</strong> <span class="badge">${esc(p.exam_name || 'General')}</span></div>
              <span class="small muted">${new Date(p.created_at).toLocaleDateString()}</span>
            </div>
            <p style="margin:8px 0">${esc(p.caption)}</p>
            ${p.card_payload ? `
              <div class="verified-card-box">
                <div class="small" style="color:var(--accent);font-weight:700">✓ SOPAN VERIFIED · ${esc(p.card_payload.title)}</div>
                <div style="font-size:20px;font-weight:800;color:var(--gold);margin:4px 0">${esc(p.card_payload.headline)}</div>
                <div class="small muted">${esc(p.card_payload.subline)}</div>
              </div>
            ` : ''}
            <div class="row mt-1">
              <button class="btn btn-secondary btn-sm" data-like-post="${p.id}">👍 ${p.likes_count || 0}</button>
              <input type="text" placeholder="Write a comment..." data-comm-in="${p.id}" style="flex:1;padding:6px 10px;font-size:12.5px"/>
              <button class="btn btn-secondary btn-sm" data-comm-send="${p.id}">Reply</button>
            </div>
            ${p.comments?.length ? `<div class="mt-1">${p.comments.map((c) => `<div class="small muted" style="padding:4px 0"><strong>${esc(c.author_name)}:</strong> ${esc(c.body)}</div>`).join('')}</div>` : ''}
          </div>
        `).join('')}
      </div>
    </section>
  `;

  // Battle handlers
  if (activeBattle) {
    const stepBattle = async (pts) => {
      activeBattle.myDone++; activeBattle.myScore += pts;
      playSound(pts > 0 ? 'tick' : 'click', soundOn());
      if (activeBattle.isLive) await syncManager.updateBattleScore(activeBattle.roomCode, activeBattle.isHost, activeBattle.myScore, activeBattle.myDone);
      if (activeBattle.myDone >= activeBattle.targetQ) {
        clearInterval(battleBotInt);
        const won = activeBattle.myScore >= activeBattle.oppScore;
        awardXpOnce(`battle-${activeBattle.roomCode}`, won ? 35 : 15, won ? '1v1 Battle Victory!' : '1v1 Battle Completed', null, won);
        logActivity('boss', `1v1 Battle (${activeBattle.myScore} vs ${activeBattle.oppScore})`);
        activeBattle = null;
        await commitState();
      }
      renderCommunity(el);
    };
    el.querySelector('#bHitOk').onclick = () => stepBattle(4);
    el.querySelector('#bHitNo').onclick = () => stepBattle(-1);
    el.querySelector('#bLeave').onclick = () => { clearInterval(battleBotInt); activeBattle = null; renderCommunity(el); };
  } else {
    el.querySelector('#quickBotBattleBtn').onclick = () => {
      const bot = AI_PACERS[Math.floor(Math.random() * AI_PACERS.length)];
      activeBattle = { roomCode: 'AI-' + Math.random().toString(36).slice(2, 6).toUpperCase(), targetQ: 10, myName: state.profile.nickname, myScore: 0, myDone: 0, oppName: `${bot.nickname} (Pacer)`, oppScore: 0, oppDone: 0, isLive: false };
      clearInterval(battleBotInt);
      battleBotInt = setInterval(() => {
        if (!activeBattle || activeBattle.oppDone >= activeBattle.targetQ) return;
        activeBattle.oppDone++;
        activeBattle.oppScore += Math.random() > 0.25 ? 4 : -1;
        if (currentView === 'community') renderCommunity(el);
      }, 9000);
      renderCommunity(el);
    };
    el.querySelector('#createRoomBtn').onclick = async () => {
      if (!syncManager.user) return showToast('Sign in with Google to create live multiplayer rooms (or play Quick 1v1 vs AI Pacer).');
      const code = Math.random().toString(36).slice(2, 8).toUpperCase();
      try {
        await syncManager.createBattleRoom(code, state.profile.examName, state.profile.subjects[0] || 'Mixed', 10, state.profile.nickname);
        activeBattle = { roomCode: code, targetQ: 10, myName: state.profile.nickname, myScore: 0, myDone: 0, oppName: 'Waiting for opponent...', oppScore: 0, oppDone: 0, isLive: true, isHost: true };
        battleChannel = syncManager.subscribeBattle(code, (row) => {
          if (!activeBattle) return;
          activeBattle.oppName = row.guest_name || 'Waiting...';
          activeBattle.oppScore = row.guest_score || 0;
          activeBattle.oppDone = row.guest_done || 0;
          if (currentView === 'community') renderCommunity(el);
        });
        showToast(`Room ${code} created! Share this code with your friend.`);
        renderCommunity(el);
      } catch (e) { showToast(e.message); }
    };
    el.querySelector('#joinRoomBtn').onclick = async () => {
      const code = el.querySelector('#joinCodeIn').value.trim().toUpperCase();
      if (!code) return showToast('Enter room code.');
      if (!syncManager.user) return showToast('Sign in with Google first.');
      try {
        const row = await syncManager.joinBattleRoom(code, state.profile.nickname);
        activeBattle = { roomCode: code, targetQ: row.target_q || 10, myName: state.profile.nickname, myScore: 0, myDone: 0, oppName: row.host_name, oppScore: row.host_score || 0, oppDone: row.host_done || 0, isLive: true, isHost: false };
        battleChannel = syncManager.subscribeBattle(code, (u) => {
          if (!activeBattle) return;
          activeBattle.oppScore = u.host_score || 0; activeBattle.oppDone = u.host_done || 0;
          if (currentView === 'community') renderCommunity(el);
        });
        renderCommunity(el);
      } catch (e) { showToast('Room not found or unavailable.'); }
    };
  }

  el.querySelector('#tabAllFeed').onclick = () => { feedTab = 'all'; renderCommunity(el); };
  el.querySelector('#tabMyFeed').onclick = () => { feedTab = 'mine'; renderCommunity(el); };
  el.querySelector('#feedShareMyCardBtn').onclick = () => openShareProgressModal({
    title: `${state.profile.examName} Progress`,
    headline: `${state.xp} XP · ${getRank(state.xp).name}`,
    subline: `🔥 ${computeStreak()}d Streak · ${state.exercises.reduce((s, e) => s + e.questions.length, 0)} Total PYQs`,
    defaultCaption: `${state.profile.examName} progress update`
  });
  el.querySelector('#publishPostBtn').onclick = async () => {
    const txt = el.querySelector('#feedPostText').value.trim();
    if (!txt) return showToast('Write something to post.');
    const lp = { id: uid('post'), author_name: state.profile.nickname, author_avatar: state.profile.avatar, exam_name: state.profile.examName, post_type: 'discussion', caption: txt, card_payload: null, likes_count: 1, liked_by: [], comments: [], created_at: new Date().toISOString() };
    state.localFeed.unshift(lp);
    try { if (syncManager.user) await syncManager.publishFeedPost({ authorName: state.profile.nickname, authorAvatar: state.profile.avatar, examName: state.profile.examName, postType: 'discussion', caption: txt }); } catch {}
    await commitState(); renderCommunity(el);
  };
  el.querySelectorAll('[data-like-post]').forEach((b) => {
    b.onclick = async () => {
      const p = posts.find((x) => x.id === b.dataset.likePost);
      if (!p) return;
      p.likes_count = (p.likes_count || 0) + 1;
      playSound('tick', soundOn());
      if (syncManager.user && !p.id.startsWith('seed-') && !p.id.startsWith('post-')) { try { await syncManager.toggleFeedLike(p); } catch {} }
      await commitState(); renderCommunity(el);
    };
  });
  el.querySelectorAll('[data-comm-send]').forEach((b) => {
    b.onclick = async () => {
      const pid = b.dataset.commSend;
      const body = el.querySelector(`[data-comm-in="${pid}"]`).value.trim();
      if (!body) return;
      const p = posts.find((x) => x.id === pid);
      if (p) { p.comments = p.comments || []; p.comments.push({ author_name: state.profile.nickname, body }); }
      if (syncManager.user && !pid.startsWith('seed-') && !pid.startsWith('post-')) { try { await syncManager.addFeedComment(pid, state.profile.nickname, body); } catch {} }
      await commitState(); renderCommunity(el);
    };
  });
}

// ================= 9. LEADERBOARD & FIELD-SPECIFIC RANK LADDER =================
async function renderLeaderboard(el) {
  const rank = getRank(state.xp);
  const daysSinceEpoch = Math.max(1, Math.floor((Date.now() - new Date('2026-11-01').getTime()) / 86400000));
  const botEntries = AI_PACERS.map((b) => ({
    nickname: b.nickname, avatar: b.avatar, exam_name: b.exam, state: b.state, district: b.district,
    xp: b.baseXp + ((daysSinceEpoch % 30) * b.dailyRate), isBot: true
  }));
  const liveEntries = await syncManager.fetchLeaderboard();
  const me = {
    nickname: `${state.profile.nickname} (You)`, avatar: state.profile.avatar, exam_name: state.profile.examName,
    state: state.profile.state, district: state.profile.district, xp: state.xp, isMe: true
  };
  let pool = [me, ...liveEntries.filter((x) => x.user_id !== syncManager.user?.id), ...botEntries];
  if (lbScope === 'state') pool = pool.filter((x) => x.isMe || x.state === state.profile.state);
  else if (lbScope === 'district') pool = pool.filter((x) => x.isMe || (x.district || '').toLowerCase() === (state.profile.district || '').toLowerCase());
  else if (lbScope === 'exam') pool = pool.filter((x) => x.isMe || x.exam_name === state.profile.examName);
  pool.sort((a, b) => (b.xp || 0) - (a.xp || 0));

  el.innerHTML = `
    <div class="grid-2">
      <!-- Field-Specific Rank Ladder -->
      <section class="panel">
        <div class="panel-header">
          <div><h2>🎮 Competitive Rank Leagues</h2><div class="small muted">Climb from Iron to Apex Legend with real study XP.</div></div>
          <span class="badge must">${rank.badge} ${esc(rank.name)}</span>
        </div>
        <div class="ladder-list">
          ${rank.ladder.map((r, i) => {
            const isCur = i + 1 === rank.level, isUnl = state.xp >= r.minXp;
            return `
              <div class="ladder-rung ${isCur ? 'current' : isUnl ? 'unlocked' : ''}">
                <div class="row"><span>${r.badge}</span><strong>Lv ${i + 1} · ${esc(r.name)}</strong> <span class="small muted">(${esc(r.tier || '')})</span>${isCur ? '<span class="badge must">YOU</span>' : ''}</div>
                <span class="small muted">${r.minXp} XP</span>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <!-- Scoped Indian Leaderboard -->
      <section class="panel">
        <div class="panel-header"><h2>🏆 Leaderboard</h2><span class="small muted">${esc(state.profile.state)} · ${esc(state.profile.district)}</span></div>
        <div class="chip-group mb-2">
          <button class="chip ${lbScope === 'overall' ? 'active' : ''}" data-lb="overall">Overall / Nationwide</button>
          <button class="chip ${lbScope === 'exam' ? 'active' : ''}" data-lb="exam">My Exam</button>
          <button class="chip ${lbScope === 'state' ? 'active' : ''}" data-lb="state">Statewise (${esc(state.profile.state)})</button>
          <button class="chip ${lbScope === 'district' ? 'active' : ''}" data-lb="district">Districtwise</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>#</th><th>Aspirant</th><th>Exam / Location</th><th>XP</th></tr></thead>
            <tbody>
              ${pool.slice(0, 25).map((u, idx) => `
                <tr style="${u.isMe ? 'background:var(--accent-glow);font-weight:700' : ''}">
                  <td><strong>#${idx + 1}</strong></td>
                  <td>${esc(u.avatar || '🎯')} ${esc(u.nickname)} ${u.isBot ? '<span class="badge bot">AI Pacer</span>' : ''}</td>
                  <td class="small muted">${esc(u.exam_name)} · ${esc(u.district || u.state)}</td>
                  <td><strong style="color:var(--accent)">${u.xp}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
  el.querySelectorAll('[data-lb]').forEach((b) => { b.onclick = () => { lbScope = b.dataset.lb; renderLeaderboard(el); }; });
}

// ================= 10. PROFILE, 3D ACHIEVEMENT CARDS & COIN STORE =================
function renderProfileStore(el) {
  const rank = getRank(state.xp);
  const banner = STORE_BANNERS.find((b) => b.id === state.profile.activeBanner) || STORE_BANNERS[0];
  const allAchTemplates = [
    { id: 'first-cp', title: 'First Checkpoint', desc: 'Complete 1 lecture checkpoint', icon: '🎬' },
    { id: 'batch-15', title: 'First Sprint', desc: 'Solve 15+ PYQs', icon: '⚔️' },
    { id: 'century-q', title: 'Century Warrior', desc: 'Solve 100+ PYQs', icon: '💯' },
    { id: 'boss-slayer', title: 'Boss Conqueror', desc: '80%+ on a Boss Challenge', icon: '👑' },
    { id: 'first-mock', title: 'Exam Arena', desc: 'Log your first Mock Test', icon: '📝' },
    { id: 'streak-3', title: '3-Day Iron Cycle', desc: 'Hold a 3-day streak', icon: '🔥' }
  ];

  el.innerHTML = `
    <section class="panel">
      <div class="profile-banner" style="background:${banner.grad}">
        <div class="row" style="gap:14px">
          <div class="avatar-circle">${state.profile.avatarPhoto ? `<img src="${state.profile.avatarPhoto}" alt="avatar"/>` : esc(state.profile.avatar)}</div>
          <div>
            <h2 style="margin:0">${esc(state.profile.nickname)} ${state.profile.activeBadge ? `<span class="badge time">${esc(state.profile.activeBadge)}</span>` : ''}</h2>
            <div class="small muted mt-1">${rank.badge} ${esc(rank.name)} · ${esc(state.profile.examName)} · ${esc(state.profile.district)}, ${esc(state.profile.state)}</div>
          </div>
        </div>
        <div class="row">
          <span class="badge time" style="font-size:14px;padding:6px 14px">🪙 ${state.coins} Coins</span>
          <label class="btn btn-secondary btn-sm" style="cursor:pointer">📷 Upload Photo<input type="file" id="avatarUploadIn" accept="image/*" hidden/></label>
        </div>
      </div>

      <div class="mt-2">
        <div class="small muted mb-1">Or pick an Avatar character:</div>
        <div class="chip-group">
          ${AVATAR_CHOICES.map((av) => `<button class="chip ${state.profile.avatar === av && !state.profile.avatarPhoto ? 'active' : ''}" data-pick-av="${av}">${av}</button>`).join('')}
        </div>
      </div>
    </section>

    <section class="panel">
      <div class="panel-header"><h3>🏆 3D Achievement Cards</h3><span class="small muted">Hover / tap cards for 3D tilt</span></div>
      <div class="cards-3d-grid">
        ${allAchTemplates.map((t) => {
          const unlocked = state.achievements.some((a) => a.id === t.id);
          return `
            <div class="card-3d ${unlocked ? '' : 'locked'}">
              <div style="font-size:36px;margin-bottom:6px">${t.icon}</div>
              <div style="font-weight:750">${esc(t.title)}</div>
              <div class="small muted mt-1">${esc(t.desc)}</div>
              <div class="mt-1"><span class="badge ${unlocked ? 'must' : ''}">${unlocked ? 'Unlocked ✓' : 'Locked'}</span></div>
            </div>
          `;
        }).join('')}
      </div>
    </section>

    <section class="panel">
      <div class="panel-header"><h2>🪙 SOPAN Coin Store</h2><span class="badge time">Balance: 🪙 ${state.coins}</span></div>

      <h3 class="mt-1 mb-1">Accent Themes</h3>
      <div class="grid-3 mb-2">
        ${ACCENT_THEMES.map((t) => {
          const owned = state.ownedItems.accents.includes(t.id), active = state.settings.accent === t.id;
          return `<div class="stat-card row space-between"><div><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${t.swatch};margin-right:6px"></span><strong>${t.name}</strong></div><button class="btn btn-sm ${active ? 'btn-success' : owned ? 'btn-secondary' : ''}" data-buy-accent="${t.id}">${active ? 'Equipped' : owned ? 'Equip' : `🪙 ${t.cost}`}</button></div>`;
        }).join('')}
      </div>

      <h3 class="mt-2 mb-1">Profile Banners & Badges</h3>
      <div class="grid-2 mb-2">
        ${STORE_BANNERS.map((b) => {
          const owned = state.ownedItems.banners.includes(b.id), active = state.profile.activeBanner === b.id;
          return `<div class="stat-card row space-between" style="background:${b.grad}"><strong>${esc(b.name)}</strong><button class="btn btn-sm ${active ? 'btn-success' : owned ? 'btn-secondary' : ''}" data-buy-banner="${b.id}">${active ? 'Equipped' : owned ? 'Equip' : `🪙 ${b.cost}`}</button></div>`;
        }).join('')}
      </div>
      <div class="chip-group mb-2">
        ${STORE_BADGES.map((bg) => {
          const owned = state.ownedItems.badges.includes(bg.id), active = state.profile.activeBadge === bg.name;
          return `<button class="btn btn-sm ${active ? 'btn-success' : owned ? 'btn-secondary' : ''}" data-buy-badge="${bg.id}">${esc(bg.name)} · ${active ? 'Active' : owned ? 'Equip' : `🪙 ${bg.cost}`}</button>`;
        }).join('')}
      </div>

      <h3 class="mt-2 mb-1">Historical Inspiration Cards</h3>
      <div class="grid-2">
        ${INSPIRATION_CARDS.map((c) => {
          const owned = state.ownedItems.cards.includes(c.id);
          return `<div class="stat-card"><div class="row space-between"><strong>${esc(c.author)}</strong>${owned ? '<span class="badge must">Owned ✓</span>' : `<button class="btn btn-sm" data-buy-card="${c.id}">Unlock 🪙 ${c.cost}</button>`}</div><div class="small muted mt-1">${owned ? `"${esc(c.quote)}"` : `Unlock quote from ${esc(c.era)}`}</div></div>`;
        }).join('')}
      </div>
    </section>
  `;

  el.querySelectorAll('[data-pick-av]').forEach((b) => {
    b.onclick = () => { state.profile.avatar = b.dataset.pickAv; state.profile.avatarPhoto = ''; commitState(); renderProfileStore(el); };
  });
  el.querySelector('#avatarUploadIn').onchange = (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = 160; c.height = 160;
      c.getContext('2d').drawImage(img, 0, 0, 160, 160);
      state.profile.avatarPhoto = c.toDataURL('image/jpeg', 0.72);
      commitState(); renderProfileStore(el); showToast('Profile photo updated!');
    };
    img.src = URL.createObjectURL(file);
  };
  el.querySelectorAll('[data-buy-accent]').forEach((b) => {
    b.onclick = () => {
      const item = ACCENT_THEMES.find((x) => x.id === b.dataset.buyAccent);
      if (!state.ownedItems.accents.includes(item.id)) {
        if (state.coins < item.cost) return showToast(`Need ${item.cost} Coins!`);
        state.coins -= item.cost; state.ownedItems.accents.push(item.id);
        triggerCelebration('Unlocked!', b, false, soundOn(), 'coin');
      }
      state.settings.accent = item.id; applyVisualSettings(); commitState(); renderProfileStore(el);
    };
  });
  el.querySelectorAll('[data-buy-banner]').forEach((b) => {
    b.onclick = () => {
      const item = STORE_BANNERS.find((x) => x.id === b.dataset.buyBanner);
      if (!state.ownedItems.banners.includes(item.id)) {
        if (state.coins < item.cost) return showToast(`Need ${item.cost} Coins!`);
        state.coins -= item.cost; state.ownedItems.banners.push(item.id);
        triggerCelebration('Banner Unlocked!', b, false, soundOn(), 'coin');
      }
      state.profile.activeBanner = item.id; commitState(); renderProfileStore(el);
    };
  });
  el.querySelectorAll('[data-buy-badge]').forEach((b) => {
    b.onclick = () => {
      const item = STORE_BADGES.find((x) => x.id === b.dataset.buyBadge);
      if (!state.ownedItems.badges.includes(item.id)) {
        if (state.coins < item.cost) return showToast(`Need ${item.cost} Coins!`);
        state.coins -= item.cost; state.ownedItems.badges.push(item.id);
        triggerCelebration('Badge Unlocked!', b, false, soundOn(), 'coin');
      }
      state.profile.activeBadge = item.name; commitState(); renderProfileStore(el);
    };
  });
  el.querySelectorAll('[data-buy-card]').forEach((b) => {
    b.onclick = () => {
      const item = INSPIRATION_CARDS.find((x) => x.id === b.dataset.buyCard);
      if (state.coins < item.cost) return showToast(`Need ${item.cost} Coins!`);
      state.coins -= item.cost; state.ownedItems.cards.push(item.id);
      triggerCelebration('Card Unlocked!', b, true, soundOn(), 'triumph');
      commitState(); renderProfileStore(el);
    };
  });
}

// ================= 11. STATISTICS, RECOMMENDATIONS, DIGITAL WELLBEING & CALENDAR =================
function renderStatistics(el) {
  const allQ = state.exercises.flatMap((e) => e.questions);
  const c = allQ.filter((q) => q.result === 'correct').length, inc = allQ.filter((q) => q.result === 'incorrect').length, sk = allQ.filter((q) => q.result === 'unattempted').length;
  const att = c + inc, acc = att ? Math.round((c / att) * 100) : 0;
  const totTime = allQ.reduce((s, q) => s + (q.solveSec || 0), 0);
  const pace = getPaceBadge(allQ.length ? Math.round(totTime / allQ.length) : 0);
  const readiness = computeReadinessEstimate();

  // Smart recommendations based on real performance
  const recs = [];
  if (att >= 10 && acc < 65) recs.push(`Accuracy is ${acc}% — slow down and cut guesswork to stop negative-mark bleed.`);
  if (allQ.length && (totTime / allQ.length) > (getExam().paceSec || 120) * 1.2) recs.push('Average solving speed is slower than exam pace — run 15-Q countdown sprints.');
  const overdueCnt = getChapters().filter((ch) => state.revisions[ch.id]?.nextDate && state.revisions[ch.id].nextDate < todayKey()).length;
  if (overdueCnt > 0) recs.push(`${overdueCnt} chapter revision(s) overdue — clear them in Revision Arena before starting new topics.`);
  if (!recs.length) recs.push('Strong balance! Maintain your daily pace and log 1 timed Mock Test every 7–10 days.');

  const firstDay = new Date(calYear, calMonth, 1).getDay(), daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const actByDate = {};
  for (const a of state.activityLog) { const k = todayKey(new Date(a.ts)); (actByDate[k] = actByDate[k] || []).push(a); }
  let calCells = '';
  for (let i = 0; i < firstDay; i++) calCells += `<div class="cal-cell empty"></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const dk = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, acts = actByDate[dk] || [];
    calCells += `<div class="cal-cell ${dk === todayKey() ? 'today' : ''}" data-cal-day="${dk}"><strong>${d}</strong><div class="cal-dots">${acts.slice(0, 4).map(() => `<span class="cal-dot" style="background:var(--accent)"></span>`).join('')}</div></div>`;
  }
  const selActs = actByDate[selectedCalDate] || [];

  el.innerHTML = `
    <section class="panel">
      <div class="panel-header"><h2>Performance Analytics & Smart Recommendations</h2><span class="badge ${pace.cls}">${pace.label}</span></div>
      <div class="grid-4 mb-2">
        <div class="stat-card"><div class="label">Total Questions</div><div class="val">${allQ.length}</div><div class="sub">${c}C · ${inc}W · ${sk}S</div></div>
        <div class="stat-card"><div class="label">Overall Accuracy</div><div class="val">${att ? acc + '%' : '—'}</div><div class="sub">Attempted only</div></div>
        <div class="stat-card"><div class="label">Wrong Answers</div><div class="val" style="color:var(--danger)">${inc}</div><div class="sub">Watch negative bleed</div></div>
        <div class="stat-card"><div class="label">Readiness Score</div><div class="val">${readiness.score}%</div><div class="sub">Multi-factor estimate</div></div>
      </div>
      <div class="verified-card-box">
        <div class="small" style="color:var(--accent);font-weight:700">🧠 SCORE RECOMMENDATIONS</div>
        ${recs.map((r) => `<div class="small mt-1">• ${esc(r)}</div>`).join('')}
      </div>
    </section>

    <section class="panel">
      <div class="panel-header"><h3>📱 Digital Wellbeing (Active Study vs Distraction Drift)</h3><span class="small muted">Today (${todayKey()})</span></div>
      <div class="grid-3 mb-2">
        <div class="stat-card"><div class="label">Active in SOPAN</div><div class="val" style="color:var(--accent)">${fmtTime(state.wellbeing.activeSecToday || 0)}</div><div class="sub">Focused time inside app</div></div>
        <div class="stat-card"><div class="label">Tab-Away Drift</div><div class="val" style="color:var(--warn)">${fmtTime(state.wellbeing.driftSecToday || 0)}</div><div class="sub">Switched away mid-session</div></div>
        <div class="stat-card"><div class="label">External Distraction Log</div><div class="val">${(state.wellbeing.distractionLogs || []).filter((x) => x.date === todayKey()).reduce((s, x) => s + x.min, 0)}m</div><div class="sub">Self-audited wasted time</div></div>
      </div>
      <div class="row">
        <input type="text" id="wbAppIn" placeholder="Distracting app (e.g. Instagram / Shorts)" style="flex:1"/>
        <input type="number" id="wbMinIn" placeholder="Minutes" min="1" style="width:110px"/>
        <button class="btn btn-secondary btn-sm" id="wbLogBtn">Log Distraction</button>
      </div>
    </section>

    <section class="panel">
      <div class="panel-header"><h3>📅 Study Calendar — ${monthLabel}</h3><div class="row"><button class="btn btn-secondary btn-sm" id="calPrevBtn">◀</button><button class="btn btn-secondary btn-sm" id="calNextBtn">▶</button></div></div>
      <div class="cal-grid mb-2">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="small muted" style="text-align:center">${d}</div>`).join('')}${calCells}</div>
      <div class="stat-card"><div class="label">Activity on ${selectedCalDate}</div>${selActs.map((a) => `<div class="small mt-1">• ${new Date(a.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} — ${esc(a.title)}</div>`).join('') || '<div class="small muted mt-1">No recorded activities on this date.</div>'}</div>
    </section>
  `;
  el.querySelector('#wbLogBtn').onclick = () => {
    const app = el.querySelector('#wbAppIn').value.trim(), min = Math.max(1, +el.querySelector('#wbMinIn').value || 0);
    if (!app || !min) return showToast('Enter app name and minutes.');
    state.wellbeing.distractionLogs = state.wellbeing.distractionLogs || [];
    state.wellbeing.distractionLogs.push({ date: todayKey(), app, min });
    commitState(); renderStatistics(el); showToast(`Logged ${min}m on ${app} — stay aware!`);
  };
  el.querySelector('#calPrevBtn').onclick = () => { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } renderStatistics(el); };
  el.querySelector('#calNextBtn').onclick = () => { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } renderStatistics(el); };
  el.querySelectorAll('[data-cal-day]').forEach((cell) => { cell.onclick = () => { selectedCalDate = cell.dataset.calDay; renderStatistics(el); }; });
}

// ================= 12. COMPLETE SETTINGS HUB =================
function renderSettings(el) {
  el.innerHTML = `
    <section class="panel">
      <h2>⚙️ Settings & Preferences</h2>
      <div class="grid-2 mt-2">
        <div class="stat-card">
          <div class="label">Account & Automatic Cloud Sync</div>
          <div style="font-weight:700;margin:6px 0">${syncManager.user ? `Signed in: ${esc(syncManager.user.email)}` : 'Guest / Local Mode'}</div>
          <div class="small muted mb-2">Cloud sync runs automatically in the background whenever you are signed in.</div>
          <div class="row">
            ${syncManager.user
              ? `<button class="btn btn-secondary btn-sm" id="setSwitchAcc">Switch Account</button><button class="btn btn-secondary btn-sm" id="setLogout">Log Out</button><button class="btn btn-danger btn-sm" id="setDeleteAcc">Delete Account</button>`
              : `<button class="btn btn-sm" id="setGoogleSign">Continue with Google</button>`}
          </div>
        </div>

        <div class="stat-card">
          <div class="label">Exam Environment & Timeline</div>
          <div style="font-weight:700;margin:6px 0">${esc(state.profile.examName)}</div>
          <div class="small muted mb-2">Subjects: ${esc((state.profile.subjects || []).join(', '))}</div>
          <button class="btn btn-secondary btn-sm" id="setEditExam">Edit Exam, Subjects & Dates</button>
        </div>
      </div>
    </section>

    <section class="panel">
      <h3>Appearance, Sound & Focus</h3>
      <div class="grid-3 mt-2">
        <label class="field">Theme
          <select id="setTheme"><option value="dark" ${state.settings.theme === 'dark' ? 'selected' : ''}>Matte Dark (Focus)</option><option value="light" ${state.settings.theme === 'light' ? 'selected' : ''}>Clean Light</option></select>
        </label>
        <label class="field">Background Wallpaper
          <select id="setWall">
            <option value="auto" ${state.settings.wallpaper === 'auto' ? 'selected' : ''}>Auto (Match Exam)</option>
            <option value="engineer" ${state.settings.wallpaper === 'engineer' ? 'selected' : ''}>Engineer Blueprint (Low Opacity)</option>
            <option value="doctor" ${state.settings.wallpaper === 'doctor' ? 'selected' : ''}>Medical / Doctor (Low Opacity)</option>
            <option value="officer" ${state.settings.wallpaper === 'officer' ? 'selected' : ''}>Officer / UPSC / Defense</option>
            <option value="pro" ${state.settings.wallpaper === 'pro' ? 'selected' : ''}>Finance / Professional</option>
            <option value="solid" ${state.settings.wallpaper === 'solid' ? 'selected' : ''}>Simple Solid Matte</option>
          </select>
        </label>
        <label class="field">Font Size
          <select id="setFont">
            <option value="small" ${state.settings.fontSize === 'small' ? 'selected' : ''}>Compact</option>
            <option value="normal" ${state.settings.fontSize === 'normal' ? 'selected' : ''}>Normal</option>
            <option value="large" ${state.settings.fontSize === 'large' ? 'selected' : ''}>Large (Eye Comfort)</option>
          </select>
        </label>
      </div>
      <div class="row mt-2">
        <button class="btn btn-sm ${soundOn() ? 'btn-success' : 'btn-secondary'}" id="setSound">${soundOn() ? '🔊 In-App Sounds: ON' : '🔇 Sounds: OFF'}</button>
        <button class="btn btn-sm ${state.settings.showInspirationCards ? 'btn-success' : 'btn-secondary'}" id="setInsp">${state.settings.showInspirationCards ? '✨ Inspiration Cards: ON' : 'Inspiration Cards: OFF'}</button>
        <button class="btn btn-sm ${state.settings.breathingEnabled ? 'btn-success' : 'btn-secondary'}" id="setBreath">${state.settings.breathingEnabled ? '🧘 Pre-Session Breathing: ON' : 'Breathing: OFF'}</button>
      </div>
    </section>

    <section class="panel">
      <h3>Notifications, Sleep Schedule & App Lock</h3>
      <div class="grid-3 mt-2">
        <label class="field">Bedtime Reminder<input type="time" id="setBed" value="${esc(state.settings.sleepBedtime || '23:00')}"/></label>
        <label class="field">Wake-Up Target<input type="time" id="setWake" value="${esc(state.settings.sleepWake || '06:00')}"/></label>
        <label class="field">App PIN Lock (4 digits, blank = OFF)<input type="password" id="setPin" maxlength="6" placeholder="e.g. 1234" value="${esc(state.settings.appLockPin || '')}"/></label>
      </div>
      <div class="row mt-2">
        <button class="btn btn-sm ${state.settings.remindersEnabled ? 'btn-success' : 'btn-secondary'}" id="setRem">${state.settings.remindersEnabled ? '🔔 Study Nudges: ON' : '🔕 Enable Study Reminders'}</button>
        <button class="btn btn-sm ${state.settings.sleepReminderEnabled ? 'btn-success' : 'btn-secondary'}" id="setSleepRem">${state.settings.sleepReminderEnabled ? '🌙 Sleep Reminder: ON' : 'Sleep Reminder: OFF'}</button>
        <button class="btn btn-secondary btn-sm" id="setPermBtn">Grant Notification Permission</button>
      </div>
    </section>

    <section class="panel">
      <h3>Backup, Share, Help & Legal</h3>
      <div class="row mt-1">
        <button class="btn btn-sm" id="setExport">⬇ Export Backup JSON</button>
        <label class="btn btn-secondary btn-sm" style="cursor:pointer">⬆ Restore Backup (JSON)<input type="file" id="setImport" accept=".json" hidden/></label>
        <button class="btn btn-secondary btn-sm" id="setShareApp">📤 Share SOPAN with Friends</button>
        <button class="btn btn-secondary btn-sm" id="setBugBtn">🐛 Report Bug / Contact</button>
        <button class="btn btn-secondary btn-sm" id="setLegalBtn">📜 Terms & Privacy Policy</button>
        <button class="btn btn-secondary btn-sm" id="setAboutBtn">ℹ️ About SOPAN</button>
      </div>
    </section>
  `;

  const gs = el.querySelector('#setGoogleSign');
  if (gs) gs.onclick = () => syncManager.signInWithGoogle().catch((e) => showToast(e.message));
  const sw = el.querySelector('#setSwitchAcc');
  if (sw) sw.onclick = async () => { await syncManager.signOut(); syncManager.signInWithGoogle().catch((e) => showToast(e.message)); };
  const lo = el.querySelector('#setLogout');
  if (lo) lo.onclick = async () => { await syncManager.signOut(); showToast('Signed out.'); renderSettings(el); };
  const da = el.querySelector('#setDeleteAcc');
  if (da) da.onclick = async () => {
    if (!confirm('Permanently delete your cloud profile, feed posts, and local progress?')) return;
    await syncManager.deleteAccountData();
    clearLocalState();
    location.reload();
  };

  el.querySelector('#setEditExam').onclick = showOnboarding;
  el.querySelector('#setTheme').onchange = (e) => { state.settings.theme = e.target.value; applyVisualSettings(); commitState(); };
  el.querySelector('#setWall').onchange = (e) => { state.settings.wallpaper = e.target.value; applyVisualSettings(); commitState(); };
  el.querySelector('#setFont').onchange = (e) => { state.settings.fontSize = e.target.value; applyVisualSettings(); commitState(); };
  el.querySelector('#setSound').onclick = () => { state.settings.soundEnabled = !soundOn(); commitState(); renderSettings(el); };
  el.querySelector('#setInsp').onclick = () => { state.settings.showInspirationCards = !state.settings.showInspirationCards; commitState(); renderSettings(el); };
  el.querySelector('#setBreath').onclick = () => { state.settings.breathingEnabled = !state.settings.breathingEnabled; commitState(); renderSettings(el); };
  el.querySelector('#setBed').onchange = (e) => { state.settings.sleepBedtime = e.target.value; commitState(); showToast('Sleep schedule saved.'); };
  el.querySelector('#setWake').onchange = (e) => { state.settings.sleepWake = e.target.value; commitState(); };
  el.querySelector('#setPin').onchange = (e) => { state.settings.appLockPin = e.target.value.trim(); commitState(); showToast(state.settings.appLockPin ? 'App PIN Lock enabled.' : 'App PIN Lock disabled.'); };
  el.querySelector('#setRem').onclick = async () => {
    if ('Notification' in window && Notification.permission !== 'granted') await Notification.requestPermission();
    state.settings.remindersEnabled = !state.settings.remindersEnabled; commitState(); renderSettings(el);
  };
  el.querySelector('#setSleepRem').onclick = async () => {
    if ('Notification' in window && Notification.permission !== 'granted') await Notification.requestPermission();
    state.settings.sleepReminderEnabled = !state.settings.sleepReminderEnabled; commitState(); renderSettings(el);
  };
  el.querySelector('#setPermBtn').onclick = async () => {
    if (!('Notification' in window)) return showToast('Browser does not support notifications.');
    const p = await Notification.requestPermission();
    showToast(`Notification permission: ${p}`);
  };
  el.querySelector('#setExport').onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `sopan-backup-${todayKey()}.json`; a.click(); URL.revokeObjectURL(a.href);
  };
  el.querySelector('#setImport').onchange = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    try {
      state = restoreBackupJson(JSON.parse(await file.text()), state);
      await commitState(); applyVisualSettings(); renderAll(); showToast('Backup imported successfully!');
    } catch { showToast('Invalid JSON backup file.'); }
  };
  el.querySelector('#setShareApp').onclick = async () => {
    const shareData = { title: 'SOPAN — Student Productivity & Exam Tracker', text: 'Track JEE, NEET, UPSC, SSC, CA, CFA and more on SOPAN.', url: window.location.href };
    if (navigator.share) { try { await navigator.share(shareData); return; } catch {} }
    navigator.clipboard?.writeText(window.location.href);
    showToast('SOPAN link copied — share with your friends!');
  };
  el.querySelector('#setBugBtn').onclick = () => showInfoModal(
    '💬 Send Feedback / Report Bug',
    '<p class="small muted">Have a suggestion, found a bug, or want chapters added for your exam? Send it directly to the creator.</p>' +
    '<label class="field mt-1">Category<select id="fbCat"><option>Suggestion / Idea</option><option>Report a Bug</option><option>Request Exam / Chapters</option><option>Other</option></select></label>' +
    '<label class="field mt-1">Your Message<textarea id="bugMsg" rows="3" placeholder="Write your feedback clearly..."></textarea></label>' +
    '<button class="btn mt-2" id="sendBugOk" style="width:100%">Send Feedback →</button>',
    (box) => {
      box.querySelector('#sendBugOk').onclick = async () => {
        const msg = box.querySelector('#bugMsg').value.trim();
        const cat = box.querySelector('#fbCat').value;
        if (!msg) return showToast('Please write a message first.');
        const btn = box.querySelector('#sendBugOk');
        btn.disabled = true; btn.textContent = 'Sending...';
        try {
          if (typeof syncManager.submitFeedback !== 'function') throw new Error('Update sync.js to enable feedback.');
          await syncManager.submitFeedback({
            senderName: state.profile.nickname || 'Anonymous',
            examName: state.profile.examName || 'General',
            category: cat,
            message: msg
          });
          document.getElementById('appModal').hidden = true;
          playSound('tick', soundOn());
          showToast('Thanks! Your feedback was sent.');
        } catch (err) {
          btn.disabled = false; btn.textContent = 'Send Feedback →';
          showToast(err.message || 'Could not send right now.');
        }
      };
    }
  );
  el.querySelector('#setLegalBtn').onclick = () => showInfoModal('📜 Terms of Use & Privacy Policy', '<p class="small"><strong>Privacy Policy:</strong> SOPAN stores your study progress securely in your browser and—when you sign in with Google—syncs automatically to your private cloud account protected by Row Level Security. Only your nickname, avatar, exam, state/district, XP, and posts you explicitly share appear publicly on Leaderboards and the Community Feed. You may delete your account and data anytime from Settings.</p><p class="small mt-1"><strong>Terms of Use:</strong> SOPAN is a student productivity and self-tracking tool. Keep community discussions respectful and exam-focused.</p>');
  el.querySelector('#setAboutBtn').onclick = () => showInfoModal(
    '🪜 About SOPAN',
    '<p class="small"><strong>SOPAN</strong> started when <strong>Bichitra Das (aka baDON)</strong> was studying one day and suddenly got the idea to build a clean space to track preparation. After building and using it personally for a week, the idea grew—so it is now open for every student who wants a focused way to track their goals.</p>' +
    '<p class="small mt-1">At the end of the day, <strong>you still have to study</strong>—this app is simply here to save and track your progress.</p>' +
    '<p class="small muted mt-1">This is my first AI-coded website: all the ideas and vision are mine, while the code itself was built with the help of <strong>Gemini, ChatGPT, and Claude</strong>.</p>'
  );
}

function showInfoModal(title, html, bindFn = null) {
  const modal = document.getElementById('appModal'), box = document.getElementById('appModalCard');
  modal.hidden = false;
  box.innerHTML = `<div class="panel-header"><h2>${title}</h2><button class="btn btn-secondary btn-sm" id="closeInfoBtn">✕</button></div>${html}`;
  box.querySelector('#closeInfoBtn').onclick = () => { modal.hidden = true; };
  bindFn?.(box);
}

// ================= REMINDERS, SLEEP SCHEDULE & ACCOUNTABILITY =================
function sendNotice(title, body) {
  if ('Notification' in window && Notification.permission === 'granted') {
    try { new Notification(title, { body, icon: './icon-192.png' }); } catch {}
  } else {
    showToast(`${title}: ${body}`);
  }
}

function checkTimersAndReminders() {
  const now = new Date();
  const tk = todayKey(now);
  if (state.wellbeing.driftDate !== tk) {
    state.wellbeing.driftDate = tk; state.wellbeing.activeSecToday = 0; state.wellbeing.driftSecToday = 0;
  }
  if (!document.hidden && state.onboarded) {
    state.wellbeing.activeSecToday = (state.wellbeing.activeSecToday || 0) + 30;
  }
  if (state.settings.sleepReminderEnabled && state.settings.sleepBedtime) {
    const curHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const sk = `sleep-${tk}`;
    if (curHHMM === state.settings.sleepBedtime && !state.settings.lastReminderSlots[sk]) {
      state.settings.lastReminderSlots[sk] = true;
      sendNotice('🌙 Sleep Schedule — SOPAN', 'Time to wind down. Run a quick 5-Minute Night Recall and sleep on time for sharp memory tomorrow!');
      commitState();
    }
  }
  if (state.settings.remindersEnabled) {
    const hr = now.getHours();
    const slot = hr >= 8 && hr < 12 ? 'morning' : hr >= 14 && hr < 18 ? 'afternoon' : hr >= 20 && hr < 23 ? 'night' : '';
    const key = `${tk}-${slot}`;
    if (slot && !state.settings.lastReminderSlots[key]) {
      const studied = state.activityLog.some((a) => todayKey(new Date(a.ts)) === tk);
      state.settings.lastReminderSlots[key] = true;
      commitState();
      if (!studied) sendNotice('SOPAN Reminder', 'No study activity logged yet today.');
    }
  }
}

function showPinLockIfNeeded() {
  if (!state.settings.appLockPin || appUnlocked) return;
  const ov = document.getElementById('pinLockOverlay');
  ov.hidden = false;
  ov.innerHTML = `
    <div class="story-card" style="max-width:360px;text-align:center">
      <h2>🔒 SOPAN Locked</h2>
      <p class="small muted">Enter your PIN to continue studying.</p>
      <input type="password" id="pinUnlockIn" placeholder="Enter PIN" style="text-align:center;font-size:20px;letter-spacing:6px" class="mt-2"/>
      <button class="btn btn-lg mt-2" id="pinUnlockBtn" style="width:100%">Unlock</button>
    </div>
  `;
  ov.querySelector('#pinUnlockBtn').onclick = () => {
    if (ov.querySelector('#pinUnlockIn').value === state.settings.appLockPin) {
      appUnlocked = true; ov.hidden = true; playSound('tick', soundOn());
    } else {
      playSound('warn', soundOn()); showToast('Incorrect PIN.');
    }
  };
}

// ================= BOOTSTRAP =================
async function init() {
  window.__SOPAN_BOOTED = true;

  // Bind shell navigation FIRST so buttons always work
  document.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => setView(b.dataset.view); });
  const mobMore = document.getElementById('mobileMoreBtn');
  if (mobMore) mobMore.onclick = () => { const s = document.getElementById('mobileMoreSheet'); s.hidden = !s.hidden; };
  const themeBtn = document.getElementById('themeToggleBtn');
  if (themeBtn) themeBtn.onclick = () => { state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark'; applyVisualSettings(); commitState(); };

  const openAcc = () => {
    if (syncManager.user) return setView('settings');
    showInfoModal('☁️ Sign In', '<p class="small muted">Sign in with Google for automatic cloud sync, 1v1 battles, and community feed.</p><button class="btn btn-lg mt-2" id="modalGoogleBtn" style="width:100%">Continue with Google</button>', (box) => {
      box.querySelector('#modalGoogleBtn').onclick = () => syncManager.signInWithGoogle().catch((e) => showToast(e.message));
    });
  };
  const acc1 = document.getElementById('openAccountBtn'); if (acc1) acc1.onclick = openAcc;
  const acc2 = document.getElementById('topAccountBtn'); if (acc2) acc2.onclick = openAcc;
  const pill = document.getElementById('minTimerPill');
  if (pill) pill.onclick = () => {
    timerMinimized = false; pill.hidden = true;
    setView(activeSession ? 'arena' : 'lecture');
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferredInstallPrompt = e;
    const btn = document.getElementById('installPwaBtn'); if (btn) btn.hidden = false;
  });
  const instBtn = document.getElementById('installPwaBtn');
  if (instBtn) instBtn.onclick = async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null; instBtn.hidden = true;
  };

  try {
    state = await loadLocalState();
    const urlView = new URLSearchParams(window.location.search).get('view');
    if (urlView && ['dashboard', 'chapters', 'lecture', 'arena', 'study', 'revision', 'mocks', 'community', 'leaderboard', 'profile', 'stats', 'settings'].includes(urlView)) {
      currentView = urlView;
    }
    applyVisualSettings();
    renderAll();
    showPinLockIfNeeded();
    if (!state.onboarded) showOnboarding();
  } catch (err) {
    console.error('SOPAN init error:', err);
    const vc = document.getElementById('viewContainer');
    if (vc) vc.innerHTML = `<section class="panel"><h2>Error Loading View</h2><p class="small muted">${esc(err?.message || String(err))}</p><button class="btn mt-1" onclick="window.__SOPAN_RESET_CACHE()">Clear Cache & Reload</button></section>`;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hiddenSinceMs = Date.now();
      if (activeSession || lecTimerRunning || commitmentActive) {
        sendNotice('SOPAN Session Active', 'You left an active study session before finishing.');
      }
    } else {
      if (hiddenSinceMs) {
        const awaySec = Math.round((Date.now() - hiddenSinceMs) / 1000);
        if (awaySec > 5 && awaySec < 7200) state.wellbeing.driftSecToday = (state.wellbeing.driftSecToday || 0) + awaySec;
        if ((activeSession || lecTimerRunning || commitmentActive) && awaySec > 4) {
          playSound('warn', soundOn());
          showToast('Returned to active study session.');
        }
      }
      if (currentView === 'lecture') { const el = document.getElementById('viewContainer'); if (el) syncYtCheckpointsNow(getChapter(state.activeChapterId), el); }
      hiddenSinceMs = 0;
    }
  });

  window.addEventListener('online', () => { syncManager.autoSync(state); showToast('Back online — cloud syncing.'); });
  window.addEventListener('offline', () => { syncManager.setStatus('pending', 'Offline mode'); });

  setInterval(checkTimersAndReminders, 30000);
  await syncManager.init(() => state);
}

init();
