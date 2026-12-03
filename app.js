import {
  CAMPAIGN_START, CAMPAIGN_END, JEE_PACE_SEC_PER_Q, EXERCISE_SOURCES, BOSS_TYPES,
  SUBJECT_ORDERS, INDEPENDENCE_LEVELS, MISTAKE_REASONS, MARKING_SCHEMES,
  RANKS, ACCENT_THEMES, SYLLABUS_CHAPTERS, getChapterConcepts, getRotationQueue
} from './data.js';
import {
  createFreshState, loadLocalState, saveLocalState,
  migrateLegacyJeeQuest
} from './storage.js';
import { CloudSyncManager } from './sync.js';

let state = createFreshState();
let currentView = 'dashboard';
let deferredInstallPrompt = null;
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();
let selectedCalDate = todayKey();
let pendingConflict = null;

// Live PYQ session memory
let activeSession = null;
let timerInterval = null;
let qStartMs = 0;
let qPausedTotalMs = 0;
let qPauseStartMs = 0;
let qIsPaused = false;
let qSelectedIndep = '';
let qSelectedReasons = new Set();
let qReviewLater = false;
let qCombo = 0;
let batchCelebration = null;

// Lecture state
let ytPlayer = null;
let ytPollInterval = null;
let lectureMobileTab = 'video';

// Night Recall state
let nightRecallDeck = [];
let nightRecallIdx = 0;
let nightRecallFlipped = false;

// Momentum Handoff Banner (v3)
let momentumBanner = null; // { title, subtitle, actions: [{label, fn}] }

// Drift reminder state
let hiddenSinceMs = 0;

// Filters for Chapter Map
let mapFilter = { search: '', subject: 'All', priority: 'All', syllabus: 'Current' };

const syncManager = new CloudSyncManager({
  onStatusChange: (status, msg) => updateSyncUI(status, msg),
  onAuthChange: () => { if (!document.getElementById('cloudModal').hidden) renderCloudModal(); },
  onRemoteState: async (remote, isLive = false) => {
    const base = createFreshState();
    state = {
      ...base,
      ...remote,
      streakMeta: { ...base.streakMeta, ...(remote.streakMeta || {}) },
      settings: { soundEnabled: true, ...base.settings, ...(remote.settings || {}) }
    };
    await saveLocalState(state);
    applyTheme();
    renderAll();
    if (isLive) showToast('Synced latest update from cloud.');
  },
  onConflict: (localSt, remoteSt) => {
    pendingConflict = { localSt, remoteSt };
    showConflictModal(localSt, remoteSt);
  }
});

// ================= v3 PSYCHOLOGICAL MICRO-REWARDS (AUDIO + PARTICLES) =================
let audioCtx = null;
function playChime(type = 'tick') {
  if (state.settings?.soundEnabled === false) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const notes = type === 'triumph' ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.065);
      gain.gain.setValueAtTime(0.001, now + i * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.09, now + i * 0.065 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.24);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.26);
    });
  } catch {}
}

function triggerCelebration(xpText = '', anchorEl = null, big = false) {
  playChime(big ? 'triumph' : 'tick');
  let x = window.innerWidth / 2;
  let y = window.innerHeight * 0.32;
  if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
    const r = anchorEl.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.top + r.height / 2;
  }
  const colors = ['#3dd598', '#5b9dff', '#ffc857', '#a78bfa'];
  const count = big ? 18 : 10;
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('span');
    dot.className = 'spark-dot';
    const angle = (Math.PI * 2 * i) / count + (Math.random() * 0.4);
    const dist = (big ? 58 : 34) + Math.random() * 26;
    dot.style.left = `${x}px`;
    dot.style.top = `${y}px`;
    dot.style.background = colors[i % colors.length];
    dot.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    dot.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 700);
  }
  if (xpText) {
    const floater = document.createElement('div');
    floater.className = 'float-xp';
    floater.textContent = xpText;
    floater.style.left = `${x}px`;
    floater.style.top = `${Math.max(40, y - 14)}px`;
    document.body.appendChild(floater);
    setTimeout(() => floater.remove(), 950);
  }
}

function setMomentum(title, subtitle, actions = []) {
  momentumBanner = { title, subtitle, actions };
}

function renderMomentumHtml() {
  if (!momentumBanner) return '';
  return `
    <div class="momentum-banner" id="momentumBannerBox">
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
  const s = Math.abs(Math.floor(sec));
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
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(t._tid);
  t._tid = setTimeout(() => { t.hidden = true; }, 3400);
}

function getChapter(id) {
  return SYLLABUS_CHAPTERS.find((c) => c.id === id) || SYLLABUS_CHAPTERS[0];
}

function getRank(xp) {
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].minXp) idx = i;
  }
  const cur = RANKS[idx];
  const next = RANKS[idx + 1] || { name: 'Max Rank', minXp: cur.minXp + 1000 };
  const pct = Math.min(100, Math.round(((xp - cur.minXp) / Math.max(1, next.minXp - cur.minXp)) * 100));
  return { level: idx + 1, name: cur.name, nextName: next.name, frame: cur.frame, curMin: cur.minXp, nextMin: next.minXp, pct };
}

function getCampaignInfo() {
  const now = new Date();
  const start = new Date(`${CAMPAIGN_START}T00:00:00`);
  const end = new Date(`${CAMPAIGN_END}T23:59:59`);
  const totalDays = Math.max(1, Math.round((end - start) / 86400000));
  if (now < start) {
    const untilStart = Math.ceil((start - now) / 86400000);
    return { status: 'upcoming', day: 0, totalDays, remaining: totalDays, label: `Starts in ${untilStart}d` };
  }
  const day = Math.min(totalDays, Math.max(1, Math.floor((now - start) / 86400000) + 1));
  const remaining = Math.max(0, Math.ceil((end - now) / 86400000));
  return { status: now > end ? 'completed' : 'active', day, totalDays, remaining, label: `Day ${day} / ${totalDays} · ${remaining}d left` };
}

function getPaceBadge(avgSec) {
  if (!avgSec || avgSec <= 0) return { label: 'No pace data', cls: '' };
  if (avgSec <= 120) return { label: `Fast (${fmtTime(avgSec)}/Q vs 2:24 JEE pace)`, cls: 'must' };
  if (avgSec <= JEE_PACE_SEC_PER_Q) return { label: `On JEE Pace (${fmtTime(avgSec)}/Q)`, cls: 'next' };
  if (avgSec <= 185) return { label: `Slightly Slow (${fmtTime(avgSec)}/Q)`, cls: 'warn' };
  return { label: `Too Slow (${fmtTime(avgSec)}/Q vs 2:24 target)`, cls: 'deleted' };
}

function awardXpOnce(xpId, amount, reason = '', anchorEl = null, big = false) {
  if (amount <= 0 || state.awardedXpIds[xpId]) return 0;
  state.awardedXpIds[xpId] = { amount, at: new Date().toISOString() };
  const streak = computeStreak();
  const mult = Math.min(1.25, 1 + Math.min(streak, 5) * 0.05);
  const finalAmt = Math.round(amount * mult);
  state.xp += finalAmt;
  triggerCelebration(`+${finalAmt} XP`, anchorEl, big);
  checkAchievements();
  if (reason) showToast(`+${finalAmt} XP · ${reason}`);
  return finalAmt;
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
  let streak = 0;
  const d = new Date();
  if (!days.has(todayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(todayKey(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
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
    triggerCelebration('🛡️ Shield!', null, true);
    showToast(`🛡️ 3-Day Cycle Locked! +${gained} Streak Shield earned.`);
  }
}

function checkAchievements() {
  const unlock = (id, title, desc) => {
    if (state.achievements.some((a) => a.id === id)) return;
    state.achievements.push({ id, title, desc, unlockedAt: new Date().toISOString() });
    state.activityLog.push({ id: uid('act'), type: 'achievement', title: `Unlocked: ${title}`, chapterId: '', ts: new Date().toISOString() });
    showToast(`🏆 Achievement Unlocked: ${title}`);
  };
  if (Object.values(state.lectures).some((l) => l.checkpoints?.some((c) => c.done))) unlock('first-cp', 'First Checkpoint', 'Completed your first lecture checkpoint.');
  const totalQ = state.exercises.reduce((s, e) => s + e.questions.length, 0);
  if (totalQ >= 15) unlock('batch-15', 'First Batch Cleared', 'Recorded 15+ practice questions.');
  if (totalQ >= 100) unlock('century-q', 'Century of Practice', 'Recorded 100+ practice questions.');
  if (state.bosses.some((b) => b.accuracy >= 80)) unlock('boss-slayer', 'Boss Defeated', 'Scored 80%+ in a Boss Challenge.');
  if (state.mockTests.length >= 1) unlock('first-mock', 'Exam Arena', 'Logged your first JEE Main Mock Test.');
  if (computeStreak() >= 3) unlock('streak-3', '3-Day Cycle Cleared', 'Completed your first 3-day consistency cycle.');
}

async function commitState() {
  await saveLocalState(state);
  syncManager.schedulePush(state);
  renderTopBar();
}

// ================= REMINDERS =================
function sendBrowserNotice(title, body) {
  if ('Notification' in window && Notification.permission === 'granted') {
    try { new Notification(title, { body, icon: './icons/icon-192.png' }); } catch {}
  } else {
    showToast(`${title}: ${body}`);
  }
}

function checkScheduledReminders() {
  if (!state.settings?.remindersEnabled) return;
  const now = new Date();
  const hr = now.getHours();
  const tk = todayKey(now);
  let slot = '';
  if (hr >= 7 && hr < 12) slot = 'morning';
  else if (hr >= 13 && hr < 18) slot = 'afternoon';
  else if (hr >= 20 && hr < 24) slot = 'night';
  if (!slot) return;

  const slotKey = `${tk}-${slot}`;
  state.settings.lastReminderSlots = state.settings.lastReminderSlots || {};
  if (state.settings.lastReminderSlots[slotKey]) return;

  const studiedToday = state.activityLog.some((a) => todayKey(new Date(a.ts)) === tk);
  const pace = computeDynamicDailyPace();
  let title = 'ASCEND Check-In', body = '';
  if (slot === 'morning') {
    title = '☀️ Morning Check-In — ASCEND';
    body = studiedToday ? `Strong start today! Keep pushing toward your ${pace.pyqsPerDay} PYQ pace.` : `Fresh day. Knock out 1 checkpoint or ${pace.pyqsPerDay} PYQs to light up today's heatmap tile.`;
  } else if (slot === 'afternoon') {
    title = '⚡ Afternoon Check-In — ASCEND';
    body = studiedToday ? `You already logged study today — solid momentum. Ready for another short sprint?` : `No study logged yet today. Open ASCEND for a quick 15-min win.`;
  } else {
    title = '🌙 Night Check-In — ASCEND';
    body = studiedToday ? `Great discipline today! Run the 5-Minute Night Recall Mode before sleep.` : `Day isn't over — log 1 quick checkpoint or 5-Minute Night Recall to protect your 3-day streak.`;
  }
  state.settings.lastReminderSlots[slotKey] = true;
  commitState();
  sendBrowserNotice(title, body);
}

// ================= ANALYTICS & DYNAMIC PACE =================
function computeChapterMetrics(chapterId) {
  const lec = state.lectures[chapterId];
  const lecTotal = lec?.totalSec || 0;
  const lecDone = (lec?.checkpoints || []).filter((c) => c.done).reduce((s, c) => s + c.durSec, 0);
  const lecPct = lecTotal > 0 ? Math.min(100, Math.round((lecDone / lecTotal) * 100)) : 0;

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
  if (avgSec > 180 && totalQ >= 5) weakReasons.push(`Slow avg (${fmtTime(avgSec)}/Q)`);
  if (indepPct !== null && indepPct < 55) weakReasons.push(`Low independence (${indepPct}%)`);
  if (openMistakes >= 4) weakReasons.push(`${openMistakes} unresolved mistakes`);
  if (confidence > 0 && confidence <= 2) weakReasons.push(`Low confidence (${confidence}/5)`);
  if (isOverdue) weakReasons.push('Overdue revision');

  const isWeak = weakReasons.length >= 2 || (accuracy !== null && accuracy < 50 && attempted >= 5);
  let confMismatch = '';
  if (confidence >= 4 && accuracy !== null && accuracy < 65) confMismatch = 'Overconfident vs actual accuracy';
  else if (confidence > 0 && confidence <= 2 && accuracy !== null && accuracy >= 80) confMismatch = 'Underconfident — results are strong';

  return {
    lecTotal, lecDone, lecPct, totalQ, correct, incorrect, unattempted, attempted,
    accuracy, indepPct, avgSec, bestBoss, revCount, nextRevDate: rev.nextDate,
    isOverdue, openMistakes, confidence, status, isWeak, weakReasons, confMismatch
  };
}

function computeDynamicDailyPace() {
  const camp = getCampaignInfo();
  const daysLeft = Math.max(1, camp.remaining);
  const must = SYLLABUS_CHAPTERS.filter((c) => c.syllabusStatus === 'Current' && c.priority === 'Must Complete');
  const unfinishedMust = must.filter((c) => !['Near Mastery', 'Mastered'].includes(computeChapterMetrics(c.id).status));
  const neededPyqs = unfinishedMust.reduce((s, c) => s + Math.max(0, 40 - computeChapterMetrics(c.id).totalQ), 0);
  const pyqsPerDay = Math.max(15, Math.ceil(neededPyqs / daysLeft));
  const checkpointsPerDay = Math.max(2, Math.ceil((unfinishedMust.length * 6) / daysLeft));

  const tk = todayKey();
  const todayPyqs = state.exercises.filter((e) => todayKey(new Date(e.finishedAt || e.createdAt)) === tk).reduce((s, e) => s + e.questions.length, 0);
  const todayCps = state.activityLog.filter((a) => a.type === 'lecture' && todayKey(new Date(a.ts)) === tk).length;
  return { daysLeft, unfinishedMustCount: unfinishedMust.length, pyqsPerDay, checkpointsPerDay, todayPyqs, todayCps };
}

function getNextRotationChapter() {
  const queue = getRotationQueue();
  for (const ch of queue) {
    const m = computeChapterMetrics(ch.id);
    if (m.status !== 'Mastered' && m.status !== 'Near Mastery') return ch;
  }
  return queue[0];
}

function computeReadinessEstimate() {
  const current = SYLLABUS_CHAPTERS.filter((c) => c.syllabusStatus === 'Current');
  const must = current.filter((c) => c.priority === 'Must Complete');
  const mustProg = must.reduce((s, c) => {
    const st = computeChapterMetrics(c.id).status;
    const pts = { 'Not Started': 0, 'Learning': 0.25, 'Practising': 0.5, 'Improving': 0.7, 'Near Mastery': 0.9, 'Mastered': 1 }[st] || 0;
    return s + pts;
  }, 0) / Math.max(1, must.length);
  const allQ = state.exercises.flatMap((e) => e.questions);
  const cCount = allQ.filter((q) => q.result === 'correct').length;
  const iCount = allQ.filter((q) => q.result === 'incorrect').length;
  const pyqAcc = (cCount + iCount) > 0 ? cCount / (cCount + iCount) : 0;
  const revCompleted = Object.values(state.revisions).reduce((s, r) => s + (r.history?.length || 0), 0);
  const revFactor = Math.min(1, revCompleted / 15);
  const mockAvg = state.mockTests.length ? state.mockTests.reduce((s, m) => s + Math.max(0, m.score) / Math.max(1, m.totalMarks), 0) / state.mockTests.length : 0;
  const score = Math.round((mustProg * 35) + (pyqAcc * 25) + (revFactor * 15) + (mockAvg * 25));
  return { score: Math.min(100, Math.max(0, score)) };
}

function ensureDailyObjectives() {
  const tk = todayKey();
  if (state.objectives.some((o) => o.dateKey === tk)) return;
  const nextCh = getNextRotationChapter();
  const pace = computeDynamicDailyPace();
  const overdueRev = SYLLABUS_CHAPTERS.find((c) => state.revisions[c.id]?.nextDate && state.revisions[c.id].nextDate <= tk);
  const defs = [{ text: `Hit today's pace: ${pace.checkpointsPerDay} lecture checkpoints + ${pace.pyqsPerDay} PYQs (${nextCh.name})`, type: 'rotation', chapterId: nextCh.id }];
  if (overdueRev) defs.push({ text: `Complete due revision for ${overdueRev.name}`, type: 'revision', chapterId: overdueRev.id });
  else defs.push({ text: `Run 5-Minute Night Recall Mode before sleep`, type: 'revision', chapterId: state.activeChapterId });
  for (const d of defs) state.objectives.push({ id: uid('obj'), dateKey: tk, ...d, status: 'open', xpAwarded: false });
}

// ================= NAVIGATION & SHELL =================
function setView(view) {
  if (currentView === 'lecture' && view !== 'lecture') stopYtTracker();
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

function renderTopBar() {
  const ch = getChapter(state.activeChapterId);
  const m = computeChapterMetrics(ch.id);
  const camp = getCampaignInfo();
  document.getElementById('topCampaignBadge').textContent = camp.label;
  document.getElementById('activeChapterBar').innerHTML = `
    <span class="muted">Active:</span>
    <strong>${esc(ch.name)}</strong>
    <span class="badge">${esc(ch.subject)}</span>
    <span class="badge ${ch.priority === 'Must Complete' ? 'must' : ch.priority === 'Next in Line' ? 'next' : 'time'}">${esc(ch.priority)}</span>
    <span class="badge">${esc(m.status)}</span>
  `;
}

function updateSyncUI(status, msg = '') {
  const dot = document.getElementById('syncDot');
  const lbl = document.getElementById('syncLabel');
  const topBtn = document.getElementById('topCloudBtn');
  dot.className = 'sync-dot ' + (status === 'synced' ? 'synced' : status === 'pending' ? 'pending' : status === 'failed' ? 'failed' : '');
  const map = { local: 'Saved locally', pending: 'Sync pending', synced: 'Synced', failed: 'Sync failed' };
  lbl.textContent = map[status] || 'Saved locally';
  lbl.title = msg || lbl.textContent;
  topBtn.textContent = status === 'synced' ? '☁️ Synced' : status === 'pending' ? '☁️ Syncing...' : status === 'failed' ? '⚠️ Sync Failed' : '☁️ Cloud Sync';
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.settings.theme || 'dark');
  document.documentElement.setAttribute('data-accent', state.settings.accent || 'emerald');
  const btn = document.getElementById('themeToggleBtn');
  if (btn) btn.textContent = state.settings.theme === 'light' ? '🌙 Dark' : '☀️ Light';
}

function renderView() {
  const el = document.getElementById('viewContainer');
  if (currentView === 'dashboard') renderDashboard(el);
  else if (currentView === 'chapters') renderChapterMap(el);
  else if (currentView === 'lecture') renderLecture(el);
  else if (currentView === 'arena') renderArena(el);
  else if (currentView === 'study') renderChapterStudy(el);
  else if (currentView === 'revision') renderRevisionArena(el);
  else if (currentView === 'mocks') renderMockTests(el);
  else if (currentView === 'stats') renderStatistics(el);
}

function renderAll() {
  renderTopBar();
  renderView();
}

// --- 1. DASHBOARD (v3: 45-Day Heatmap + 7-Day Rising Sparkline + Almost-There Strip + Sound Toggle) ---
function buildCampaignHeatmapHtml() {
  const counts = {};
  for (const a of state.activityLog) {
    const k = todayKey(new Date(a.ts));
    counts[k] = (counts[k] || 0) + 1;
  }
  const start = new Date(`${CAMPAIGN_START}T00:00:00`);
  const tk = todayKey();
  let cells = '';
  for (let i = 0; i < 45; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const k = todayKey(d);
    const c = counts[k] || 0;
    const lvl = c >= 8 ? 'l4' : c >= 5 ? 'l3' : c >= 2 ? 'l2' : c >= 1 ? 'l1' : '';
    cells += `<div class="hm-cell ${lvl} ${k === tk ? 'today' : ''}" title="${k}: ${c} activities"></div>`;
  }
  return cells;
}

function build7DaySparklineSvg() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const k = todayKey(d);
    const acts = state.activityLog.filter((a) => todayKey(new Date(a.ts)) === k).length;
    days.push({ label: d.toLocaleDateString(undefined, { weekday: 'short' }), val: acts });
  }
  const maxV = Math.max(4, ...days.map((d) => d.val));
  const pts = days.map((d, i) => {
    const x = 20 + (i / 6) * 280;
    const y = 78 - (d.val / maxV) * 62;
    return { x, y, ...d };
  });
  const line = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = `20,82 ${line} 300,82`;
  return `
    <svg viewBox="0 0 320 96" style="width:100%;height:96px;display:block">
      <defs>
        <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.38" />
          <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.0" />
        </linearGradient>
      </defs>
      <polygon points="${area}" fill="url(#sparkGrad)" />
      <polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="${line}" />
      ${pts.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="3.2" fill="var(--gold)" /><text x="${p.x}" y="94" fill="var(--muted)" font-size="9" text-anchor="middle">${p.label}</text>`).join('')}
    </svg>
  `;
}

function renderDashboard(el) {
  ensureDailyObjectives();
  const camp = getCampaignInfo();
  const rank = getRank(state.xp);
  const activeCh = getChapter(state.activeChapterId);
  const nextCh = getNextRotationChapter();
  const currentChapters = SYLLABUS_CHAPTERS.filter((c) => c.syllabusStatus === 'Current');
  const mustChapters = currentChapters.filter((c) => c.priority === 'Must Complete');
  const mustMastered = mustChapters.filter((c) => ['Near Mastery', 'Mastered'].includes(computeChapterMetrics(c.id).status)).length;
  const pace = computeDynamicDailyPace();
  const streak = computeStreak();
  const cycleDay = streak === 0 ? 0 : ((streak - 1) % 3) + 1;
  const shields = state.streakMeta?.shields || 0;
  const readiness = computeReadinessEstimate();
  const activeM = computeChapterMetrics(activeCh.id);
  const qToNextTier = activeM.totalQ < 10 ? 10 - activeM.totalQ : activeM.totalQ < 20 ? 20 - activeM.totalQ : activeM.totalQ < 30 ? 30 - activeM.totalQ : Math.max(0, 40 - activeM.totalQ);
  const nextTierName = activeM.totalQ < 10 ? 'Practising' : activeM.totalQ < 20 ? 'Improving' : activeM.totalQ < 30 ? 'Near Mastery' : 'Mastered';

  const tk = todayKey();
  const todayObjs = state.objectives.filter((o) => o.dateKey === tk && o.status !== 'dismissed');

  el.innerHTML = `
    ${renderMomentumHtml()}
    <section class="panel">
      <div class="panel-header">
        <div>
          <h2>Command Center</h2>
          <div class="muted small">Campaign: 30 Nov 2026 – 13 Jan 2027 · ${camp.remaining} days remaining</div>
        </div>
        <div class="row">
          <button class="btn btn-secondary btn-sm" id="toggleSoundBtn" title="Toggle celebration chimes">
            ${state.settings.soundEnabled !== false ? '🔊 Sound: ON' : '🔇 Sound: OFF'}
          </button>
          <span class="badge must">${esc(rank.name)} · Lv ${rank.level}</span>
          <span class="badge warn">🔥 ${streak}d · 🛡️ ${shields}</span>
        </div>
      </div>

      <div class="grid-4">
        <div class="stat-card"><div class="label">Campaign Day</div><div class="val">${camp.status === 'upcoming' ? 'Pre-Launch' : `Day ${camp.day}`}</div><div class="sub">${camp.remaining}d left</div></div>
        <div class="stat-card"><div class="label">Total XP</div><div class="val">${state.xp}</div><div class="sub">${rank.pct}% to ${esc(rank.nextName)}</div></div>
        <div class="stat-card"><div class="label">Must-Complete</div><div class="val">${mustMastered} / ${mustChapters.length}</div><div class="sub">Near Mastery / Mastered</div></div>
        <div class="stat-card"><div class="label">Readiness*</div><div class="val">${readiness.score}%</div><div class="sub">Internal prep estimate</div></div>
      </div>

      <!-- Zeigarnik "Almost There" Strip (v3) -->
      <div class="almost-strip">
        <div class="stat-card">
          <div class="row space-between small"><span class="label">Almost There · Rank Up</span><strong>${Math.max(0, rank.nextMin - state.xp)} XP to ${esc(rank.nextName)}</strong></div>
          <div class="progress-bar mt-1"><span style="width:${rank.pct}%"></span></div>
        </div>
        <div class="stat-card">
          <div class="row space-between small"><span class="label">Almost There · ${esc(activeCh.name)}</span><strong>${qToNextTier > 0 ? `${qToNextTier} PYQs to ${nextTierName}` : 'Volume target hit!'}</strong></div>
          <div class="progress-bar mt-1"><span style="width:${Math.min(100, Math.round((activeM.totalQ / Math.max(10, activeM.totalQ + qToNextTier)) * 100))}%"></span></div>
        </div>
      </div>

      <div class="grid-2 mt-2">
        <div class="stat-card">
          <div class="row space-between">
            <span class="label">3-Day Beginner Streak Cycle</span>
            <span class="small muted">Every 3 days = +1 🛡️ Shield</span>
          </div>
          <div class="streak-3-row">
            <div class="streak-pip ${cycleDay >= 1 ? 'lit' : ''}">🔥 Day 1</div>
            <div class="streak-pip ${cycleDay >= 2 ? 'lit' : ''}">🔥 Day 2</div>
            <div class="streak-pip ${cycleDay >= 3 ? 'lit' : ''}">🛡️ Day 3</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="row space-between">
            <span class="label">Calculated Dynamic Daily Pace</span>
            <span class="small muted">${pace.unfinishedMustCount} Must-Complete left</span>
          </div>
          <div class="small mt-1">Checkpoints: <strong>${pace.todayCps} / ${pace.checkpointsPerDay}</strong> · PYQs: <strong>${pace.todayPyqs} / ${pace.pyqsPerDay}</strong></div>
          <div class="progress-bar mt-1"><span style="width:${Math.min(100, Math.round(((pace.todayCps / pace.checkpointsPerDay) + (pace.todayPyqs / pace.pyqsPerDay)) * 50))}%"></span></div>
        </div>
      </div>
    </section>

    <!-- v3 Visual Graphs: 45-Day Campaign Heatmap + 7-Day Activity Sparkline -->
    <div class="grid-2">
      <section class="panel">
        <div class="panel-header">
          <h3>45-Day Campaign Consistency Heatmap</h3>
          <span class="small muted">Don't leave a gray hole</span>
        </div>
        <div class="heatmap-grid">${buildCampaignHeatmapHtml()}</div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h3>7-Day Momentum Climb</h3>
          <span class="small muted">Daily logged actions</span>
        </div>
        ${build7DaySparklineSvg()}
      </section>
    </div>

    <div class="grid-2">
      <section class="panel">
        <div class="panel-header">
          <h3>Active & Next in Rotation</h3>
          <button class="btn btn-secondary btn-sm" id="dashOpenMap">Chapter Map</button>
        </div>
        <div class="stat-card mb-1">
          <div class="label">Currently Active Chapter</div>
          <div style="font-weight:700;font-size:16px;margin:4px 0">${esc(activeCh.name)}</div>
          <div class="small muted mb-1">${esc(activeCh.subject)} · ${esc(activeCh.priority)} · ${esc(activeM.status)}</div>
          <div class="row">
            <button class="btn btn-sm" id="dashGoLec">🎬 Lecture</button>
            <button class="btn btn-secondary btn-sm" id="dashGoArena">⚔️ PYQ Arena</button>
            <button class="btn btn-secondary btn-sm" id="dashGoStudy">📘 Study</button>
          </div>
        </div>
        <div class="stat-card">
          <div class="label">Next in Priority-Tier Rotation</div>
          <div style="font-weight:650;margin:4px 0">${esc(nextCh.name)} <span class="badge">${esc(nextCh.subject)}</span></div>
          <button class="btn btn-secondary btn-sm mt-1" id="dashSwitchNext">Switch to Next Chapter</button>
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h3>Today's Objectives & Check-In Reminders</h3>
          <button class="btn btn-secondary btn-sm" id="dashTinyRestart">⚡ Tiny Restart</button>
        </div>
        ${todayObjs.map((o) => `
          <div class="row space-between" style="padding:9px 10px;background:var(--panel-2);border-radius:10px;margin-bottom:7px;border:1px solid var(--border)">
            <label class="row" style="gap:9px;cursor:pointer;flex:1">
              <input type="checkbox" data-obj-toggle="${o.id}" ${o.status === 'done' ? 'checked' : ''} />
              <span class="small" style="${o.status === 'done' ? 'text-decoration:line-through;opacity:0.6' : ''}">${esc(o.text)}</span>
            </label>
            <button class="btn btn-secondary btn-sm" data-obj-dismiss="${o.id}">✕</button>
          </div>
        `).join('')}

        <div class="stat-card mt-2">
          <div class="label">Smart Check-In Reminders (Morning · Afternoon · Night)</div>
          <div class="row mt-1">
            <button class="btn btn-sm ${state.settings.remindersEnabled ? 'btn-success' : 'btn-secondary'}" id="toggleRemBtn">${state.settings.remindersEnabled ? '🔔 Check-Ins: ON' : '🔕 Enable Check-Ins'}</button>
            <button class="btn btn-sm ${state.settings.driftNudgeEnabled ? 'btn-success' : 'btn-secondary'}" id="toggleDriftBtn">${state.settings.driftNudgeEnabled ? '👀 Tab Drift: ON' : 'Tab Drift: OFF'}</button>
          </div>
        </div>
      </section>
    </div>
  `;

  bindMomentumHandlers(el);
  el.querySelector('#toggleSoundBtn').onclick = () => {
    state.settings.soundEnabled = state.settings.soundEnabled === false ? true : false;
    commitState();
    if (state.settings.soundEnabled) playChime('tick');
    renderDashboard(el);
  };
  el.querySelector('#dashOpenMap').onclick = () => setView('chapters');
  el.querySelector('#dashGoLec').onclick = () => setView('lecture');
  el.querySelector('#dashGoArena').onclick = () => setView('arena');
  el.querySelector('#dashGoStudy').onclick = () => setView('study');
  el.querySelector('#dashSwitchNext').onclick = () => setActiveChapter(nextCh.id, 'lecture');
  el.querySelector('#dashTinyRestart').onclick = () => showToast(`Tiny Restart: Open ${activeCh.name} and complete just 1 question or 10-min checkpoint.`);

  el.querySelector('#toggleRemBtn').onclick = async () => {
    if (!state.settings.remindersEnabled && 'Notification' in window && Notification.permission !== 'granted') await Notification.requestPermission();
    state.settings.remindersEnabled = !state.settings.remindersEnabled;
    await commitState(); renderDashboard(el);
    if (state.settings.remindersEnabled) checkScheduledReminders();
  };
  el.querySelector('#toggleDriftBtn').onclick = async () => {
    if (!state.settings.driftNudgeEnabled && 'Notification' in window && Notification.permission !== 'granted') await Notification.requestPermission();
    state.settings.driftNudgeEnabled = !state.settings.driftNudgeEnabled;
    await commitState(); renderDashboard(el);
  };
  el.querySelectorAll('[data-obj-toggle]').forEach((cb) => {
    cb.onchange = () => {
      const obj = state.objectives.find((x) => x.id === cb.dataset.objToggle);
      if (!obj) return;
      obj.status = cb.checked ? 'done' : 'open';
      if (cb.checked && !obj.xpAwarded) {
        obj.xpAwarded = true;
        awardXpOnce(`obj-${obj.id}`, 10, 'Daily objective completed', cb);
        logActivity('objective', obj.text, obj.chapterId);
      }
      commitState(); renderDashboard(el);
    };
  });
  el.querySelectorAll('[data-obj-dismiss]').forEach((b) => {
    b.onclick = () => { const obj = state.objectives.find((x) => x.id === b.dataset.objDismiss); if (obj) obj.status = 'dismissed'; commitState(); renderDashboard(el); };
  });
}

// --- 2. CHAPTER MAP ---
function renderChapterMap(el) {
  const queue = getRotationQueue();
  const deleted = SYLLABUS_CHAPTERS.filter((c) => c.syllabusStatus !== 'Current');
  const pool = mapFilter.syllabus === 'Deleted' ? deleted : mapFilter.syllabus === 'All' ? [...queue, ...deleted] : queue;
  const filtered = pool.filter((c) => {
    if (mapFilter.subject !== 'All' && c.subject !== mapFilter.subject) return false;
    if (mapFilter.priority !== 'All' && c.priority !== mapFilter.priority) return false;
    if (mapFilter.search && !c.name.toLowerCase().includes(mapFilter.search.toLowerCase())) return false;
    return true;
  });

  el.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <div><h2>Chapter Map (Priority-Tier Rotation)</h2><div class="muted small">Order: Physics → Chemistry → Mathematics within each tier.</div></div>
        <span class="badge">${filtered.length} chapters shown</span>
      </div>
      <div class="grid-4 mb-2">
        <input type="text" id="mapSearch" placeholder="Search chapter..." value="${esc(mapFilter.search)}" />
        <select id="mapSubj">${['All', 'Physics', 'Chemistry', 'Mathematics'].map((s) => `<option ${mapFilter.subject === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
        <select id="mapPrio">${['All', 'Must Complete', 'Next in Line', 'If Time Remains', 'Others', 'Deleted / Historical'].map((p) => `<option ${mapFilter.priority === p ? 'selected' : ''}>${p}</option>`).join('')}</select>
        <select id="mapSyl">
          <option value="Current" ${mapFilter.syllabus === 'Current' ? 'selected' : ''}>Current JEE Main Syllabus</option>
          <option value="Deleted" ${mapFilter.syllabus === 'Deleted' ? 'selected' : ''}>Deleted / Historical Only</option>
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
                <button class="btn btn-sm" data-open-lec="${c.id}">Lecture →</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
  el.querySelector('#mapSearch').oninput = (e) => { mapFilter.search = e.target.value; renderChapterMap(el); };
  el.querySelector('#mapSubj').onchange = (e) => { mapFilter.subject = e.target.value; renderChapterMap(el); };
  el.querySelector('#mapPrio').onchange = (e) => { mapFilter.priority = e.target.value; renderChapterMap(el); };
  el.querySelector('#mapSyl').onchange = (e) => { mapFilter.syllabus = e.target.value; renderChapterMap(el); };
  el.querySelectorAll('[data-select-ch]').forEach((row) => { row.onclick = () => setActiveChapter(row.dataset.selectCh); });
  el.querySelectorAll('[data-open-lec]').forEach((btn) => { btn.onclick = (e) => { e.stopPropagation(); setActiveChapter(btn.dataset.openLec, 'lecture'); }; });
  el.querySelectorAll('[data-conf-ch]').forEach((sel) => {
    sel.onchange = (e) => { state.chapterMeta[sel.dataset.confCh] = { ...(state.chapterMeta[sel.dataset.confCh] || {}), confidence: +e.target.value }; commitState(); renderChapterMap(el); };
  });
}

// --- 3. LECTURE ---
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
  const lines = raw.split(/\r?\n/), parsed = [];
  for (const line of lines) {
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
        awardXpOnce(`lec-${cp.id}`, Math.max(1, Math.round(cp.durSec / 300)), `Auto-ticked ${fmtTime(running)} (${ch.name})`);
        logActivity('lecture', `Lecture checkpoint (${fmtTime(cp.durSec)}) — ${ch.name}`, ch.id);
        changed = true;
      }
    }
  }
  if (currentLec.ytTopics?.length) {
    for (let i = 0; i < currentLec.ytTopics.length; i++) {
      const nextTime = currentLec.ytTopics[i + 1]?.timeSec ?? (currentLec.totalSec || Infinity);
      if (!currentLec.ytTopics[i].done && cur >= nextTime - 2) { currentLec.ytTopics[i].done = true; changed = true; }
    }
  }
  if (changed) {
    commitState();
    currentLec.checkpoints?.forEach((cp) => { const box = el.querySelector(`[data-cp-id="${cp.id}"]`); if (box) box.checked = cp.done; });
    currentLec.ytTopics?.forEach((t) => { const box = el.querySelector(`[data-ytt-id="${t.id}"]`); if (box) box.checked = t.done; });
  }
}

function renderLecture(el) {
  stopYtTracker();
  const ch = getChapter(state.activeChapterId);
  const lec = state.lectures[ch.id] || null;
  const concepts = getChapterConcepts(ch.id);
  const subDoneMap = state.subtopicsDone[ch.id] || {};
  const customF = state.customFormulas[ch.id] || [];
  const doneSec = lec ? (lec.checkpoints || []).filter((c) => c.done).reduce((s, c) => s + c.durSec, 0) : 0;
  const remSec = lec ? Math.max(0, lec.totalSec - doneSec) : 0;
  const doneCnt = lec ? (lec.checkpoints || []).filter((c) => c.done).length : 0;
  const totalCnt = lec ? (lec.checkpoints || []).length : 0;
  const pct = lec && lec.totalSec > 0 ? Math.min(100, Math.round((doneSec / lec.totalSec) * 100)) : 0;
  let cumSec = 0;
  const cpWithCum = lec ? (lec.checkpoints || []).map((cp) => { cumSec += cp.durSec; return { ...cp, endSec: cumSec }; }) : [];

  el.innerHTML = `
    ${renderMomentumHtml()}
    <div class="lecture-mobile-tabs">
      <button class="btn ${lectureMobileTab === 'video' ? '' : 'btn-secondary'}" style="flex:1" id="mobTabVideo">🎬 Video & Checkpoints</button>
      <button class="btn ${lectureMobileTab === 'concepts' ? '' : 'btn-secondary'}" style="flex:1" id="mobTabConcepts">📋 Topics & Formulas</button>
    </div>
    <div class="lecture-split">
      <section class="panel ${lectureMobileTab === 'concepts' ? 'lecture-pane-hidden' : ''}">
        <div class="panel-header">
          <div><h2>Lecture — ${esc(ch.name)}</h2><div class="muted small">${esc(ch.subject)} · ${esc(ch.priority)} · Auto-ticks on play, pause & tab return</div></div>
          <button class="btn btn-secondary btn-sm" id="lecNextArena">PYQ Arena →</button>
        </div>
        <div class="row mb-2">
          <input type="text" id="lecYtUrl" placeholder="Paste YouTube lecture link..." value="${esc(lec?.ytUrl || '')}" style="flex:1" />
          <button class="btn btn-secondary" id="loadYtBtn">▶ Load Video</button>
          ${lec?.ytId ? '<button class="btn btn-secondary btn-sm" id="syncYtNowBtn">🔄 Sync Time</button>' : ''}
        </div>
        ${lec?.ytId ? `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px;margin-bottom:16px;border:1px solid var(--border);background:#000"><div id="ytPlayerMount" style="position:absolute;top:0;left:0;width:100%;height:100%"></div></div>` : ''}
        <div class="grid-4 mb-2">
          <label class="field">Hours<input type="number" id="lecH" min="0" max="50" value="${lec ? Math.floor(lec.totalSec / 3600) : 1}" /></label>
          <label class="field">Minutes<input type="number" id="lecM" min="0" max="59" value="${lec ? Math.floor((lec.totalSec % 3600) / 60) : 35}" /></label>
          <label class="field">Seconds<input type="number" id="lecS" min="0" max="59" value="${lec ? lec.totalSec % 60 : 0}" /></label>
          <label class="field">Interval
            <select id="lecInt">
              <option value="10" ${lec?.intervalMin === 10 ? 'selected' : ''}>10 min</option>
              <option value="15" ${lec?.intervalMin === 15 ? 'selected' : ''}>15 min</option>
              <option value="20" ${!lec || lec.intervalMin === 20 ? 'selected' : ''}>20 min</option>
              <option value="25" ${lec?.intervalMin === 25 ? 'selected' : ''}>25 min</option>
              <option value="custom">Custom</option>
            </select>
          </label>
        </div>
        <div class="row mb-2">
          <input type="number" id="lecCustomMin" min="1" max="180" placeholder="Custom min" style="max-width:140px" hidden />
          <button class="btn" id="genCheckpointsBtn">${lec?.checkpoints?.length ? 'Regenerate Checkpoints' : 'Generate Checkpoints'}</button>
        </div>
        ${lec?.checkpoints?.length ? `
          <div class="grid-4 mt-2 mb-2">
            <div class="stat-card"><div class="label">Total</div><div class="val" style="font-size:20px">${fmtTime(lec.totalSec)}</div></div>
            <div class="stat-card"><div class="label">Done</div><div class="val" style="font-size:20px">${fmtTime(doneSec)}</div><div class="sub">${pct}%</div></div>
            <div class="stat-card"><div class="label">Left</div><div class="val" style="font-size:20px">${fmtTime(remSec)}</div></div>
            <div class="stat-card"><div class="label">Points</div><div class="val" style="font-size:20px">${doneCnt}/${totalCnt}</div></div>
          </div>
          <div class="progress-bar mb-2"><span style="width:${pct}%"></span></div>
          <div>
            ${cpWithCum.map((cp, idx) => `
              <div class="row space-between" style="padding:10px 12px;background:var(--panel-2);border:1px solid var(--border);border-radius:10px;margin-bottom:7px">
                <label class="row" style="gap:9px;cursor:pointer">
                  <input type="checkbox" data-cp-id="${cp.id}" ${cp.done ? 'checked' : ''} style="transform:scale(1.15)" />
                  <span class="small"><strong>CP ${idx + 1}</strong> · <span style="color:var(--accent)">${fmtTime(cp.endSec)}</span> <span class="muted">(${fmtTime(cp.durSec)})</span></span>
                </label>
                <span class="small muted">${cp.done && cp.doneAt ? '✓ ' + new Date(cp.doneAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : `+${Math.max(1, Math.round(cp.durSec / 300))} XP`}</span>
              </div>
            `).join('')}
          </div>
        ` : '<p class="muted small">Load a YouTube link or enter lecture duration above to generate cumulative checkpoints.</p>'}
      </section>

      <div class="${lectureMobileTab === 'video' ? 'lecture-pane-hidden' : ''}">
        <section class="panel">
          <h3>📋 Pre-Loaded JEE Main Subtopics</h3>
          <div class="small muted mb-1">Tick concepts as you understand them.</div>
          ${concepts.subtopics.map((st, i) => `
            <label class="row" style="gap:8px;padding:7px 9px;background:var(--panel-2);border-radius:8px;margin-bottom:6px;cursor:pointer">
              <input type="checkbox" data-sub-idx="${i}" ${subDoneMap[i] ? 'checked' : ''} />
              <span class="small" style="${subDoneMap[i] ? 'text-decoration:line-through;opacity:0.65' : ''}">${esc(st)}</span>
            </label>
          `).join('')}
        </section>

        <section class="panel">
          <h3>⏱️ YouTube Timestamps (Paste-to-Parse)</h3>
          <details class="mt-1 mb-1">
            <summary class="small muted" style="cursor:pointer">Paste timestamps from YouTube description</summary>
            <textarea id="ytTsInput" rows="4" class="mt-1" placeholder="00:00 Intro&#10;37:43 Radiation Pressure"></textarea>
            <button class="btn btn-sm mt-1" id="parseTsBtn">Parse into Clickable Topics</button>
          </details>
          ${lec?.ytTopics?.length ? lec.ytTopics.map((t) => `
            <div class="row space-between" style="padding:7px 9px;background:var(--panel-2);border-radius:8px;margin-bottom:6px">
              <label class="row" style="gap:8px;cursor:pointer;flex:1"><input type="checkbox" data-ytt-id="${t.id}" ${t.done ? 'checked' : ''} /><span class="small">${esc(t.title)}</span></label>
              <button class="btn btn-secondary btn-sm" data-seek-sec="${t.timeSec}">${fmtTime(t.timeSec)}</button>
            </div>
          `).join('') : '<div class="small muted">No video timestamps pasted yet.</div>'}
        </section>

        <section class="panel">
          <h3>⚡ Quick Formula Vault</h3>
          <div class="mt-1">
            ${concepts.formulas.map((f) => `<div class="formula-card">${esc(f)}</div>`).join('')}
            ${customF.map((cf) => `<div class="formula-card row space-between" style="border-left-color:var(--gold)"><span>${esc(cf.text)}</span><button class="btn btn-secondary btn-sm" data-del-cf="${cf.id}">✕</button></div>`).join('')}
          </div>
          <div class="row mt-1">
            <input type="text" id="newFormulaInput" placeholder="Add my own formula or shortcut..." style="flex:1" />
            <button class="btn btn-sm" id="addFormulaBtn">+ Add</button>
          </div>
        </section>
      </div>
    </div>
  `;

  bindMomentumHandlers(el);
  el.querySelector('#mobTabVideo').onclick = () => { lectureMobileTab = 'video'; renderLecture(el); };
  el.querySelector('#mobTabConcepts').onclick = () => { lectureMobileTab = 'concepts'; renderLecture(el); };
  el.querySelector('#lecNextArena').onclick = () => setView('arena');
  const intSel = el.querySelector('#lecInt'), custIn = el.querySelector('#lecCustomMin');
  intSel.onchange = () => { custIn.hidden = intSel.value !== 'custom'; };

  el.querySelector('#loadYtBtn').onclick = () => {
    const rawUrl = el.querySelector('#lecYtUrl').value.trim(), ytId = extractYtId(rawUrl);
    if (!ytId) return showToast('Paste a valid YouTube link.');
    state.lectures[ch.id] = { ...(state.lectures[ch.id] || { totalSec: 0, intervalMin: 20, checkpoints: [], ytTopics: [] }), ytUrl: rawUrl, ytId };
    commitState(); renderLecture(el);
  };
  const syncBtn = el.querySelector('#syncYtNowBtn');
  if (syncBtn) syncBtn.onclick = () => { syncYtCheckpointsNow(ch, el); showToast('Synced video timestamp.'); };

  el.querySelector('#genCheckpointsBtn').onclick = () => {
    const totalSec = Math.max(0, +el.querySelector('#lecH').value || 0) * 3600 + Math.max(0, +el.querySelector('#lecM').value || 0) * 60 + Math.max(0, +el.querySelector('#lecS').value || 0);
    const intervalMin = intSel.value === 'custom' ? Math.max(1, +custIn.value || 15) : +intSel.value;
    if (totalSec <= 0) return showToast('Enter duration > 0.');
    const chunkSec = intervalMin * 60, checkpoints = [];
    let rem = totalSec, idx = 1;
    while (rem > 0) {
      const dur = Math.min(chunkSec, rem);
      checkpoints.push({ id: `${ch.id}-cp-${idx}-${dur}`, durSec: dur, isPartial: dur < chunkSec && checkpoints.length > 0, done: false, doneAt: null });
      rem -= dur; idx++;
    }
    state.lectures[ch.id] = { ...(state.lectures[ch.id] || {}), totalSec, intervalMin, checkpoints };
    commitState(); renderLecture(el);
  };

  el.querySelectorAll('[data-cp-id]').forEach((cb) => {
    cb.onchange = () => {
      const cp = state.lectures[ch.id].checkpoints.find((x) => x.id === cb.dataset.cpId);
      if (!cp) return;
      cp.done = cb.checked;
      if (cp.done) {
        cp.doneAt = new Date().toISOString();
        const xp = awardXpOnce(`lec-${cp.id}`, Math.max(1, Math.round(cp.durSec / 300)), `Checkpoint completed (${ch.name})`, cb);
        logActivity('lecture', `Lecture checkpoint (${fmtTime(cp.durSec)}) — ${ch.name}`, ch.id);
        setMomentum(
          `${ch.name} — Checkpoint Complete!`,
          `Strong discipline. Keep the chain alive while your momentum is hot.`,
          [{ label: '⚔️ Practice PYQs Now', fn: () => setView('arena') }, { label: '🏠 View Heatmap', fn: () => setView('dashboard') }]
        );
      }
      commitState(); renderLecture(el);
    };
  });

  el.querySelectorAll('[data-sub-idx]').forEach((cb) => {
    cb.onchange = () => {
      state.subtopicsDone[ch.id] = state.subtopicsDone[ch.id] || {};
      state.subtopicsDone[ch.id][cb.dataset.subIdx] = cb.checked;
      if (cb.checked) playChime('tick');
      commitState(); renderLecture(el);
    };
  });
  el.querySelector('#parseTsBtn').onclick = () => {
    const topics = parseTimestampText(el.querySelector('#ytTsInput').value);
    if (!topics.length) return showToast('No timestamps found (e.g. 37:43 Topic Name).');
    state.lectures[ch.id] = { ...(state.lectures[ch.id] || { totalSec: 0, intervalMin: 20, checkpoints: [] }), ytTopics: topics };
    commitState(); renderLecture(el); showToast(`Parsed ${topics.length} clickable video topics.`);
  };
  el.querySelectorAll('[data-ytt-id]').forEach((cb) => {
    cb.onchange = () => { const t = state.lectures[ch.id]?.ytTopics?.find((x) => x.id === cb.dataset.yttId); if (t) t.done = cb.checked; commitState(); };
  });
  el.querySelectorAll('[data-seek-sec]').forEach((btn) => {
    btn.onclick = () => { if (ytPlayer?.seekTo) { ytPlayer.seekTo(+btn.dataset.seekSec, true); ytPlayer.playVideo?.(); } else showToast('Load a YouTube video first.'); };
  });
  el.querySelector('#addFormulaBtn').onclick = () => {
    const txt = el.querySelector('#newFormulaInput').value.trim();
    if (!txt) return;
    state.customFormulas[ch.id] = state.customFormulas[ch.id] || [];
    state.customFormulas[ch.id].push({ id: uid('cf'), text: txt, createdAt: new Date().toISOString() });
    commitState(); renderLecture(el); showToast('Saved to Formula Vault.');
  };
  el.querySelectorAll('[data-del-cf]').forEach((b) => {
    b.onclick = () => { state.customFormulas[ch.id] = (state.customFormulas[ch.id] || []).filter((x) => x.id !== b.dataset.delCf); commitState(); renderLecture(el); };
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
              showToast('Video duration detected! Click Generate Checkpoints.');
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

// --- 4. PYQ & BOSS ARENA (v3 Flow Combo Glow + Celebration Bursts + Momentum Handoff) ---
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
  if (!disp || !activeSession) return;
  const elapsed = getCurrentActiveElapsedSec();
  if (activeSession.mode === 'countdown') {
    const rem = activeSession.targetSec - elapsed;
    if (rem >= 0) {
      disp.textContent = fmtTime(rem);
      disp.className = 'timer-display' + (qIsPaused ? ' paused' : '');
      if (statusEl) statusEl.textContent = qIsPaused ? 'PAUSED — excluded from solving time' : `Countdown · Target ${fmtTime(activeSession.targetSec)}`;
    } else {
      disp.textContent = `+${fmtTime(Math.abs(rem))}`;
      disp.className = 'timer-display overtime';
      if (statusEl) statusEl.textContent = `OVERTIME · Active solving time: ${fmtTime(elapsed)}`;
    }
  } else {
    disp.textContent = fmtTime(elapsed);
    disp.className = 'timer-display' + (qIsPaused ? ' paused' : '');
    if (statusEl) statusEl.textContent = qIsPaused ? 'PAUSED — excluded' : 'Stopwatch mode';
  }
}

function renderArena(el) {
  const ch = getChapter(state.activeChapterId);
  if (batchCelebration) {
    const b = batchCelebration;
    el.innerHTML = `
      <section class="panel flow-glow" style="text-align:center">
        <span class="badge must">🎉 Batch ${b.batchNum} Complete</span>
        <h2 class="mt-1">${b.incorrect === 0 ? 'Zero Negative Bleed — Surgical Accuracy!' : `Strong Focus — ${b.count} Questions Recorded`}</h2>
        <div class="grid-4 mt-2 mb-2">
          <div class="stat-card"><div class="label">Correct</div><div class="val">${b.correct}</div></div>
          <div class="stat-card"><div class="label">Incorrect</div><div class="val">${b.incorrect}</div><div class="sub">-${b.incorrect} bleed</div></div>
          <div class="stat-card"><div class="label">Skipped</div><div class="val">${b.unattempted}</div></div>
          <div class="stat-card"><div class="label">Accuracy</div><div class="val">${b.accuracy}%</div></div>
        </div>
        <p class="muted small">Optional break: drink water, stretch, or rest your eyes.</p>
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
            ${activeSession.bossType ? `<span class="badge warn">${esc(activeSession.bossType)}</span>` : ''}
            ${qCombo >= 3 ? `<span class="badge must">🔥 ${qCombo}× Flow</span>` : ''}
            <h2 class="mt-1">${esc(ch.name)} — Question ${qNum} of ${total}</h2>
            <div class="small muted">Batch ${Math.floor((qNum - 1) / bs) + 1}/${Math.ceil(total / bs)} · ${esc(activeSession.name)}</div>
          </div>
          <div class="row">
            <button class="btn btn-secondary btn-sm" id="pauseResumeBtn">${qIsPaused ? '▶ Resume' : '⏸ Pause'}</button>
            <button class="btn btn-danger btn-sm" id="finishEarlyBtn">Finish Session</button>
          </div>
        </div>
        <div id="arenaTimerVal" class="timer-display">00:00</div>
        <div id="arenaTimerStatus" class="small muted" style="text-align:center;margin-bottom:14px"></div>
        <div class="arena-actions">
          <button class="btn btn-success btn-lg" id="markCorrectBtn">✓ Correct (+4)</button>
          <button class="btn btn-danger btn-lg" id="markIncorrectBtn">✕ Incorrect (-1)</button>
          <button class="btn btn-secondary btn-lg" id="markSkipBtn">⏭ Skip / Unattempted</button>
        </div>
        <label class="row small mb-2" style="cursor:pointer;gap:7px">
          <input type="checkbox" id="qReviewChk" ${qReviewLater ? 'checked' : ''} /><span>Bookmark for Review Later</span>
        </label>
        <details>
          <summary class="small muted" style="cursor:pointer">Optional: Solving Independence & Mistake Reason</summary>
          <div class="mt-1">
            <div class="chip-group mb-2">${INDEPENDENCE_LEVELS.map((lvl) => `<button type="button" class="chip ${qSelectedIndep === lvl ? 'active' : ''}" data-indep="${esc(lvl)}">${esc(lvl)}</button>`).join('')}</div>
            <div class="chip-group">${MISTAKE_REASONS.map((r) => `<button type="button" class="chip ${qSelectedReasons.has(r) ? 'active' : ''}" data-reason="${esc(r)}">${esc(r)}</button>`).join('')}</div>
          </div>
        </details>
      </section>
    `;
    updateArenaTimerDisplay();
    el.querySelector('#qReviewChk').onchange = (e) => { qReviewLater = e.target.checked; };
    el.querySelectorAll('[data-indep]').forEach((b) => { b.onclick = () => { qSelectedIndep = qSelectedIndep === b.dataset.indep ? '' : b.dataset.indep; renderArena(el); }; });
    el.querySelectorAll('[data-reason]').forEach((b) => { b.onclick = () => { if (qSelectedReasons.has(b.dataset.reason)) qSelectedReasons.delete(b.dataset.reason); else qSelectedReasons.add(b.dataset.reason); renderArena(el); }; });
    el.querySelector('#pauseResumeBtn').onclick = () => {
      if (!qIsPaused) { qIsPaused = true; qPauseStartMs = Date.now(); }
      else { qIsPaused = false; qPausedTotalMs += Date.now() - qPauseStartMs; }
      renderArena(el);
    };
    const recordResult = async (result, btnEl) => {
      const solveSec = Math.round(getCurrentActiveElapsedSec());
      const pausedSec = Math.round((qPausedTotalMs + (qIsPaused ? Date.now() - qPauseStartMs : 0)) / 1000);
      const overtimeSec = activeSession.mode === 'countdown' ? Math.max(0, solveSec - activeSession.targetSec) : 0;
      if (result === 'correct') { qCombo++; triggerCelebration('+4', btnEl, false); }
      else { qCombo = 0; }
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
        triggerCelebration('Batch Clear!', null, true);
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
      if (!activeSession.questions.length) { stopArenaTimer(); activeSession = null; qCombo = 0; return renderArena(el); }
      await finalizeArenaSession(); renderArena(el);
    };
    return;
  }

  const recentEx = state.exercises.slice(-6).reverse();
  el.innerHTML = `
    ${renderMomentumHtml()}
    <section class="panel">
      <div class="panel-header">
        <div><h2>PYQ & Boss Arena — ${esc(ch.name)}</h2><div class="muted small">Record real questions from your book or module. Speed & negative-mark bleed analyzed after the session.</div></div>
        <span class="badge">${esc(ch.subject)} · ${esc(ch.priority)}</span>
      </div>
      <div class="grid-3 mb-2">
        <label class="field">Question Source<select id="arSource">${EXERCISE_SOURCES.map((s) => `<option>${esc(s)}</option>`).join('')}</select></label>
        <label class="field">Exercise Name<input type="text" id="arName" value="${esc(ch.name)} Practice" /></label>
        <label class="field">Boss Challenge (Optional)<select id="arBoss"><option value="">Regular PYQ Practice</option>${BOSS_TYPES.map((b) => `<option>${esc(b)}</option>`).join('')}</select></label>
      </div>
      <div class="grid-4 mb-2">
        <label class="field">Total Questions<input type="number" id="arTotalQ" min="1" max="200" value="15" /></label>
        <label class="field">Batch Size<input type="number" id="arBatch" min="1" max="50" value="${state.settings.defaultBatchSize || 15}" /></label>
        <label class="field">Timer Mode<select id="arMode"><option value="countdown">Countdown</option><option value="stopwatch">Stopwatch</option></select></label>
        <label class="field">Countdown Target (sec)<input type="number" id="arTarget" min="15" max="900" value="${state.settings.defaultCountdownSec || 120}" /></label>
      </div>
      <button class="btn btn-lg" id="startArenaBtn">▶ Start Practice Session</button>
    </section>

    <section class="panel">
      <h3>Post-Session Analysis (Negative-Mark Bleed & Exam Pace)</h3>
      ${recentEx.length ? recentEx.map((ex) => {
        const c = ex.questions.filter((q) => q.result === 'correct').length, inc = ex.questions.filter((q) => q.result === 'incorrect').length;
        const att = c + inc, acc = att ? Math.round((c / att) * 100) : 0, score = (4 * c) - inc;
        const totTime = ex.questions.reduce((s, q) => s + (q.solveSec || 0), 0);
        const pace = getPaceBadge(ex.questions.length ? Math.round(totTime / ex.questions.length) : 0);
        return `
          <details style="margin-top:10px;background:var(--panel-2);padding:12px;border-radius:10px;border:1px solid var(--border)">
            <summary style="cursor:pointer">
              <strong>${esc(ex.name)}</strong> · ${esc(getChapter(ex.chapterId).name)} ·
              <span class="badge must">${acc}% acc</span> <span class="badge">Score: ${score}</span>
              ${inc > 0 ? `<span class="badge deleted">Bleed: -${inc} marks</span>` : '<span class="badge must">0 Bleed</span>'}
              <span class="badge ${pace.cls}">${pace.label}</span>
            </summary>
            <div class="table-wrap mt-1">
              <table>
                <thead><tr><th>Q#</th><th>Result</th><th>Time</th><th>Overtime</th><th>Correct Result</th></tr></thead>
                <tbody>
                  ${ex.questions.map((q, qi) => `
                    <tr>
                      <td>Q${q.qNum}</td><td><strong>${q.result}</strong> ${q.editHistory?.length ? '<span class="badge warn">Edited</span>' : ''}</td>
                      <td>${fmtTime(q.solveSec)}</td><td>${q.overtimeSec ? '+' + fmtTime(q.overtimeSec) : '—'}</td>
                      <td><select data-edit-ex="${ex.id}" data-edit-qi="${qi}" style="width:auto;padding:4px 8px;font-size:12px"><option value="correct" ${q.result === 'correct' ? 'selected' : ''}>correct</option><option value="incorrect" ${q.result === 'incorrect' ? 'selected' : ''}>incorrect</option><option value="unattempted" ${q.result === 'unattempted' ? 'selected' : ''}>unattempted</option></select></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </details>
        `;
      }).join('') : '<p class="muted small mt-1">No practice sessions recorded yet.</p>'}
    </section>
  `;
  bindMomentumHandlers(el);
  el.querySelector('#startArenaBtn').onclick = () => {
    qCombo = 0;
    activeSession = {
      id: uid('ex'), chapterId: ch.id, subject: ch.subject, source: el.querySelector('#arSource').value,
      name: el.querySelector('#arName').value.trim() || `${ch.name} Practice`, bossType: el.querySelector('#arBoss').value || null,
      totalQ: Math.max(1, +el.querySelector('#arTotalQ').value || 15), batchSize: Math.max(1, +el.querySelector('#arBatch').value || 15),
      mode: el.querySelector('#arMode').value, targetSec: Math.max(15, +el.querySelector('#arTarget').value || 120),
      createdAt: new Date().toISOString(), finishedAt: null, questions: []
    };
    startQuestionTimer(); renderArena(el);
  };
  el.querySelectorAll('[data-edit-ex]').forEach((sel) => {
    sel.onchange = async () => {
      const ex = state.exercises.find((x) => x.id === sel.dataset.editEx), q = ex?.questions[+sel.dataset.editQi];
      if (!q || q.result === sel.value) return;
      q.editHistory = q.editHistory || []; q.editHistory.push({ from: q.result, to: sel.value, at: new Date().toISOString() });
      q.result = sel.value; await commitState(); renderArena(el);
    };
  });
}

async function finalizeArenaSession() {
  stopArenaTimer();
  if (!activeSession) return;
  activeSession.finishedAt = new Date().toISOString();
  state.exercises.push(activeSession);
  const c = activeSession.questions.filter((q) => q.result === 'correct').length;
  const inc = activeSession.questions.filter((q) => q.result === 'incorrect').length;
  const sk = activeSession.questions.filter((q) => q.result === 'unattempted').length;
  const acc = (c + inc) ? Math.round((c / (c + inc)) * 100) : 0;
  const totTime = activeSession.questions.reduce((s, q) => s + (q.solveSec || 0), 0);

  awardXpOnce(`ex-${activeSession.id}`, Math.max(5, c * 2 + inc), `${activeSession.name} (${acc}% acc)`, null, true);
  logActivity('practice', `${activeSession.name}: ${c}/${activeSession.questions.length} (${acc}% acc)`, activeSession.chapterId);

  if (activeSession.bossType) {
    state.bosses.push({
      id: uid('boss'), chapterId: activeSession.chapterId, subject: activeSession.subject, type: activeSession.bossType,
      totalQ: activeSession.questions.length, correct: c, incorrect: inc, unattempted: sk, accuracy: acc, timeSec: totTime,
      dateIso: new Date().toISOString(), exerciseId: activeSession.id
    });
    if (acc >= 80) awardXpOnce(`boss-win-${activeSession.id}`, 30, `${activeSession.bossType} Cleared!`, null, true);
    logActivity('boss', `${activeSession.bossType}: ${acc}%`, activeSession.chapterId);
  }
  if (!state.revisions[activeSession.chapterId]?.nextDate) {
    state.revisions[activeSession.chapterId] = { nextDate: addDaysKey(acc >= 75 ? 4 : 2), history: [] };
  }
  const chName = getChapter(activeSession.chapterId).name;
  setMomentum(
    `Session Complete — ${acc}% Accuracy!`,
    inc === 0 ? `Zero negative bleed on ${chName}. Ready for your next move?` : `Logged ${activeSession.questions.length} questions on ${chName}. Review your ${inc} mistake${inc === 1 ? '' : 's'} while fresh?`,
    [{ label: '🔁 Review Mistakes', fn: () => setView('revision') }, { label: '📘 Chapter Study', fn: () => setView('study') }]
  );
  activeSession = null; qCombo = 0;
  await commitState();
}

// --- 5. CHAPTER STUDY ---
function renderChapterStudy(el) {
  const ch = getChapter(state.activeChapterId), m = computeChapterMetrics(ch.id), pace = getPaceBadge(m.avgSec);
  const concepts = getChapterConcepts(ch.id), customF = state.customFormulas[ch.id] || [];
  el.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <div><h2>Chapter Study — ${esc(ch.name)}</h2><div class="muted small">Auto-aggregated from Lecture, PYQ & Boss Arena, and Revisions.</div></div>
        <div class="row"><span class="badge ${pace.cls}">${pace.label}</span><span class="badge must">${esc(m.status)}</span></div>
      </div>
      <div class="grid-4 mb-2">
        <div class="stat-card"><div class="label">Lecture</div><div class="val">${m.lecPct}%</div><div class="sub">${fmtTime(m.lecDone)} / ${fmtTime(m.lecTotal)}</div></div>
        <div class="stat-card"><div class="label">Practice</div><div class="val">${m.totalQ} Qs</div><div class="sub">${m.correct}C · ${m.incorrect}W · ${m.unattempted}S</div></div>
        <div class="stat-card"><div class="label">Accuracy</div><div class="val">${m.accuracy === null ? '—' : m.accuracy + '%'}</div><div class="sub">Negative bleed: -${m.incorrect}</div></div>
        <div class="stat-card"><div class="label">Best Boss</div><div class="val">${m.bestBoss === null ? '—' : m.bestBoss + '%'}</div><div class="sub">${m.revCount} revisions</div></div>
      </div>
      <div class="grid-2">
        <div class="stat-card">
          <div class="label">Quick Formula Vault (${esc(ch.name)})</div>
          <div class="mt-1">${concepts.formulas.map((f) => `<div class="formula-card">${esc(f)}</div>`).join('')}${customF.map((cf) => `<div class="formula-card" style="border-left-color:var(--gold)">${esc(cf.text)}</div>`).join('')}</div>
        </div>
        <div class="stat-card">
          <div class="label">Self-Assessment vs Evidence</div>
          <div class="row mt-1 mb-1"><span class="small muted">Confidence:</span>${[1, 2, 3, 4, 5].map((n) => `<button class="btn btn-sm ${m.confidence === n ? '' : 'btn-secondary'}" data-set-conf="${n}">${n}</button>`).join('')}</div>
          ${m.confMismatch ? `<div class="badge warn mt-1">${esc(m.confMismatch)}</div>` : '<div class="small muted mt-1">Confidence aligns with recorded performance.</div>'}
          ${m.weakReasons.length ? `<div class="small mt-1" style="color:var(--warn)">Signals: ${esc(m.weakReasons.join(' · '))}</div>` : ''}
        </div>
      </div>
    </section>
  `;
  el.querySelectorAll('[data-set-conf]').forEach((b) => {
    b.onclick = () => { state.chapterMeta[ch.id] = { ...(state.chapterMeta[ch.id] || {}), confidence: +b.dataset.setConf }; commitState(); renderChapterStudy(el); };
  });
}

// --- 6. REVISION ARENA ---
function launchNightRecall() {
  const deck = [];
  const chIds = [...new Set([state.activeChapterId, ...state.exercises.slice(-3).map((e) => e.chapterId)])];
  for (const cid of chIds) {
    const chName = getChapter(cid).name, c = getChapterConcepts(cid), custom = (state.customFormulas[cid] || []).map((x) => x.text);
    for (const f of [...custom, ...c.formulas]) if (deck.length < 5) deck.push({ kind: 'Formula Recall', chapter: chName, front: `Recall key formula for ${chName}`, back: f });
  }
  const openM = state.mistakes.filter((m) => m.status !== 'resolved').slice().reverse();
  for (const m of openM.slice(0, 3)) {
    deck.push({ kind: 'Mistake Recall', chapter: getChapter(m.chapterId).name, front: `${m.exerciseName} · Q${m.qNum} (${getChapter(m.chapterId).name})`, back: `Original: ${m.originalResult} in ${fmtTime(m.solveSec)}. ${m.reasons?.length ? 'Reason: ' + m.reasons.join(', ') : 'Visualize the correct approach before sleeping.'}` });
  }
  if (!deck.length) return showToast('No formulas or mistakes to recall yet.');
  nightRecallDeck = deck; nightRecallIdx = 0; nightRecallFlipped = false; renderNightRecallOverlay();
}

function renderNightRecallOverlay() {
  let overlay = document.getElementById('nightRecallOverlay');
  if (!overlay) { overlay = document.createElement('div'); overlay.id = 'nightRecallOverlay'; overlay.className = 'night-recall-overlay'; document.body.appendChild(overlay); }
  const card = nightRecallDeck[nightRecallIdx];
  overlay.hidden = false;
  overlay.innerHTML = `
    <div class="night-recall-card">
      <div class="row space-between mb-2"><span class="badge">${esc(card.kind)} · ${nightRecallIdx + 1} / ${nightRecallDeck.length}</span><button class="btn btn-secondary btn-sm" id="closeNightRecallBtn">✕ Exit</button></div>
      <div class="muted small mb-1">${esc(card.chapter)}</div>
      <h2 style="margin:12px 0;font-size:20px">${esc(card.front)}</h2>
      ${nightRecallFlipped ? `<div class="formula-card mt-2" style="text-align:left;font-size:15px">${esc(card.back)}</div><div class="row mt-2" style="justify-content:center"><button class="btn btn-lg" id="nextNightCardBtn">${nightRecallIdx + 1 < nightRecallDeck.length ? 'Next Card →' : '✓ Finish Night Recall'}</button></div>` : `<button class="btn btn-secondary btn-lg mt-2" id="flipNightCardBtn">Tap to Reveal</button>`}
    </div>
  `;
  overlay.querySelector('#closeNightRecallBtn').onclick = () => { overlay.hidden = true; };
  const flipBtn = overlay.querySelector('#flipNightCardBtn');
  if (flipBtn) flipBtn.onclick = () => { nightRecallFlipped = true; playChime('tick'); renderNightRecallOverlay(); };
  const nextBtn = overlay.querySelector('#nextNightCardBtn');
  if (nextBtn) {
    nextBtn.onclick = () => {
      if (nightRecallIdx + 1 < nightRecallDeck.length) { nightRecallIdx++; nightRecallFlipped = false; renderNightRecallOverlay(); }
      else {
        overlay.hidden = true;
        awardXpOnce(`night-recall-${todayKey()}`, 10, '5-Minute Night Recall complete', null, true);
        logActivity('revision', 'Completed 5-Minute Night Recall Mode');
        commitState();
      }
    };
  }
}

function renderRevisionArena(el) {
  const tk = todayKey();
  const scheduled = SYLLABUS_CHAPTERS.filter((c) => c.syllabusStatus === 'Current' && state.revisions[c.id]?.nextDate).sort((a, b) => state.revisions[a.id].nextDate.localeCompare(state.revisions[b.id].nextDate));
  const openMistakes = state.mistakes.filter((m) => m.status !== 'resolved');
  const openReview = state.reviewLater.filter((r) => !r.done);
  const randomMissed = openMistakes.length ? openMistakes[Math.floor(Math.random() * openMistakes.length)] : null;

  el.innerHTML = `
    ${renderMomentumHtml()}
    <div class="row space-between mb-2">
      <div><h2 style="margin:0">Revision Arena</h2><div class="small muted">Spaced revisions, Mistake Notebook, and 5-Minute Night Recall.</div></div>
      <button class="btn" id="openNightRecallBtn">🌙 5-Minute Night Recall Mode</button>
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
          return `<div class="row space-between" style="padding:10px;background:var(--panel-2);border-radius:10px;margin-bottom:8px;border:1px solid var(--border)"><div><strong>${esc(c.name)}</strong> <span class="badge ${overdue ? 'deleted' : ''}">${overdue ? 'Overdue' : rev.nextDate}</span><div class="small muted">${rev.history?.length || 0} completed</div></div><div class="row"><input type="date" value="${rev.nextDate}" data-rev-date="${c.id}" style="width:auto;padding:5px 7px;font-size:12px" /><button class="btn btn-success btn-sm" data-rev-done="${c.id}">✓ Done</button></div></div>`;
        }).join('') : '<p class="muted small">No revisions scheduled yet.</p>'}
      </section>
      <section class="panel">
        <h3>Review Later Queue (${openReview.length})</h3>
        <div class="mt-1">${openReview.length ? openReview.map((r) => `<div class="row space-between" style="padding:9px 10px;background:var(--panel-2);border-radius:10px;margin-bottom:7px;border:1px solid var(--border)"><div class="small"><strong>${esc(getChapter(r.chapterId).name)}</strong> · ${esc(r.exerciseName)} Q${r.qNum}</div><button class="btn btn-success btn-sm" data-rl-done="${r.id}">✓ Reviewed</button></div>`).join('') : '<p class="muted small">No bookmarked Review Later questions.</p>'}</div>
      </section>
    </div>
    <section class="panel">
      <h3>Mistake Notebook (${openMistakes.length} open)</h3>
      ${openMistakes.length ? openMistakes.slice().reverse().map((m) => `
        <div style="padding:12px;background:var(--panel-2);border:1px solid var(--border);border-radius:10px;margin-top:9px">
          <div class="row space-between">
            <div><strong>${esc(getChapter(m.chapterId).name)}</strong> · ${esc(m.exerciseName)} · <strong>Q${m.qNum}</strong> <span class="badge deleted">Original: ${esc(m.originalResult)} (${fmtTime(m.solveSec)})</span></div>
            <div class="row"><button class="btn btn-success btn-sm" data-retry-ok="${m.id}">Retry: Correct ✓</button><button class="btn btn-danger btn-sm" data-retry-no="${m.id}">Retry: Still Wrong</button></div>
          </div>
          ${m.retries?.length ? `<div class="small muted mt-1">Retries: ${m.retries.map((rt) => `${rt.result} (${new Date(rt.at).toLocaleDateString()})`).join(' → ')}</div>` : ''}
        </div>
      `).join('') : '<p class="muted small mt-1">Mistake Notebook is clear.</p>'}
    </section>
  `;
  bindMomentumHandlers(el);
  el.querySelector('#openNightRecallBtn').onclick = launchNightRecall;
  el.querySelector('#scheduleActiveRevBtn').onclick = () => {
    const id = state.activeChapterId;
    state.revisions[id] = state.revisions[id] || { nextDate: addDaysKey(3), history: [] };
    if (!state.revisions[id].nextDate) state.revisions[id].nextDate = addDaysKey(3);
    commitState(); renderRevisionArena(el);
  };
  el.querySelectorAll('[data-rev-date]').forEach((inp) => { inp.onchange = () => { state.revisions[inp.dataset.revDate].nextDate = inp.value; commitState(); renderRevisionArena(el); }; });
  el.querySelectorAll('[data-rev-done]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.revDone, rev = state.revisions[id];
      rev.history = rev.history || []; rev.history.push({ dateIso: new Date().toISOString() });
      rev.nextDate = addDaysKey([3, 7, 14, 21][Math.min(rev.history.length - 1, 3)]);
      awardXpOnce(`rev-${id}-${todayKey()}`, 15, `Revision completed (${getChapter(id).name})`, btn);
      logActivity('revision', `Revised ${getChapter(id).name}`, id);
      commitState(); renderRevisionArena(el);
    };
  });
  el.querySelectorAll('[data-rl-done]').forEach((btn) => { btn.onclick = () => { const item = state.reviewLater.find((r) => r.id === btn.dataset.rlDone); if (item) item.done = true; playChime('tick'); commitState(); renderRevisionArena(el); }; });
  const handleRetry = (id, res, btnEl) => {
    const m = state.mistakes.find((x) => x.id === id);
    if (!m) return;
    m.retries = m.retries || []; m.retries.push({ result: res, at: new Date().toISOString() });
    if (res === 'correct') {
      m.status = 'resolved';
      awardXpOnce(`mistake-fix-${m.id}`, 8, 'Mistake resolved on retry', btnEl);
      logActivity('revision', `Resolved mistake: ${m.exerciseName} Q${m.qNum}`, m.chapterId);
    }
    commitState(); renderRevisionArena(el);
  };
  el.querySelectorAll('[data-retry-ok]').forEach((b) => { b.onclick = (e) => handleRetry(b.dataset.retryOk, 'correct', e.currentTarget); });
  el.querySelectorAll('[data-retry-no]').forEach((b) => { b.onclick = (e) => handleRetry(b.dataset.retryNo, 'incorrect', e.currentTarget); });
}

// --- 7. JEE MAIN MOCK TESTS ---
function renderMockTests(el) {
  const mocks = state.mockTests.slice().reverse();
  const bestScore = state.mockTests.length ? Math.max(...state.mockTests.map((m) => m.score)) : null;
  el.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <div><h2>JEE Main Mock Tests</h2><div class="muted small">Track subject attempt order, negative-mark bleed, and verified marking schemes.</div></div>
        ${bestScore !== null ? `<span class="badge must">Personal Best: ${bestScore}</span>` : ''}
      </div>
      <div class="grid-4 mb-2">
        <label class="field">Test Name<input type="text" id="mkName" placeholder="e.g. NTA Full Mock #1" /></label>
        <label class="field">Platform / Source<input type="text" id="mkSource" placeholder="e.g. MathonGo / Allen" /></label>
        <label class="field">Subject Attempt Order<select id="mkOrder">${SUBJECT_ORDERS.map((o) => `<option>${esc(o)}</option>`).join('')}</select></label>
        <label class="field">Exam Type<select id="mkType"><option>JEE Main Full Mock</option><option>JEE Main Part Test</option><option>JEE Advanced Mock</option></select></label>
      </div>
      <div class="grid-3 mb-2">
        <label class="field">Marking Scheme<select id="mkScheme">${Object.values(MARKING_SCHEMES).map((s) => `<option value="${s.id}">${esc(s.label)}</option>`).join('')}</select></label>
        <label class="field">Total Marks<input type="number" id="mkTotal" value="300" min="1" /></label>
        <label class="field">Time Taken (min)<input type="number" id="mkTime" value="180" min="1" /></label>
      </div>
      <div class="grid-2 mb-2" id="mkCustomBox" hidden>
        <label class="field">Custom Correct (+)<input type="number" id="mkCustomPos" value="4" step="0.5" /></label>
        <label class="field">Custom Incorrect (-)<input type="number" id="mkCustomNeg" value="-1" step="0.5" /></label>
      </div>
      <div class="grid-3 mb-2">
        <div class="stat-card"><div class="label">Physics (C / W / U)</div><div class="row mt-1"><input type="number" id="mkPC" min="0" value="0" style="width:30%" /><input type="number" id="mkPW" min="0" value="0" style="width:30%" /><input type="number" id="mkPU" min="0" value="0" style="width:30%" /></div></div>
        <div class="stat-card"><div class="label">Chemistry (C / W / U)</div><div class="row mt-1"><input type="number" id="mkCC" min="0" value="0" style="width:30%" /><input type="number" id="mkCW" min="0" value="0" style="width:30%" /><input type="number" id="mkCU" min="0" value="0" style="width:30%" /></div></div>
        <div class="stat-card"><div class="label">Mathematics (C / W / U)</div><div class="row mt-1"><input type="number" id="mkMC" min="0" value="0" style="width:30%" /><input type="number" id="mkMW" min="0" value="0" style="width:30%" /><input type="number" id="mkMU" min="0" value="0" style="width:30%" /></div></div>
      </div>
      <label class="field mb-2">Post-Test Analysis<textarea id="mkNotes" rows="2" placeholder="Which chapters cost marks?"></textarea></label>
      <button class="btn" id="saveMockBtn">Save Mock Test Result</button>
    </section>

    <section class="panel">
      <h3>Mock Test History (${mocks.length})</h3>
      ${mocks.length ? `
        <div class="table-wrap mt-1">
          <table>
            <thead><tr><th>Date</th><th>Test & Order</th><th>Score</th><th>Negative Bleed</th><th>Accuracy</th><th>P / C / M</th></tr></thead>
            <tbody>
              ${mocks.map((m) => {
                const bleed = Math.abs(m.incorrect * m.neg);
                return `<tr><td>${new Date(m.dateIso).toLocaleDateString()}</td><td><strong>${esc(m.name)}</strong><br><span class="small muted">${esc(m.subjectOrder || 'Not tagged')}</span></td><td><strong>${m.score} / ${m.totalMarks}</strong></td><td><span class="badge ${bleed > 0 ? 'deleted' : 'must'}">-${bleed} marks</span></td><td>${m.accuracy}%</td><td class="small">${m.subjects.Physics.score} / ${m.subjects.Chemistry.score} / ${m.subjects.Mathematics.score}</td></tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      ` : '<p class="muted small mt-1">No mock tests logged yet.</p>'}
    </section>
  `;
  const scSel = el.querySelector('#mkScheme'), custBox = el.querySelector('#mkCustomBox');
  scSel.onchange = () => { custBox.hidden = scSel.value !== 'custom'; };
  el.querySelector('#saveMockBtn').onclick = (e) => {
    const name = el.querySelector('#mkName').value.trim();
    if (!name) return showToast('Enter a mock test name.');
    const scheme = MARKING_SCHEMES[scSel.value];
    const pos = scSel.value === 'custom' ? +el.querySelector('#mkCustomPos').value : scheme.correct;
    const neg = scSel.value === 'custom' ? +el.querySelector('#mkCustomNeg').value : scheme.incorrect;
    const readSubj = (p) => { const c = Math.max(0, +el.querySelector(`#mk${p}C`).value || 0), w = Math.max(0, +el.querySelector(`#mk${p}W`).value || 0), u = Math.max(0, +el.querySelector(`#mk${p}U`).value || 0); return { c, w, u, score: c * pos + w * neg }; };
    const P = readSubj('P'), C = readSubj('C'), M = readSubj('M');
    const correct = P.c + C.c + M.c, incorrect = P.w + C.w + M.w, unattempted = P.u + C.u + M.u, score = P.score + C.score + M.score;
    const accuracy = (correct + incorrect) ? Math.round((correct / (correct + incorrect)) * 100) : 0;
    const rec = {
      id: uid('mock'), name, source: el.querySelector('#mkSource').value.trim() || 'External', subjectOrder: el.querySelector('#mkOrder').value,
      examType: el.querySelector('#mkType').value, schemeId: scSel.value, pos, neg,
      totalMarks: Math.max(1, +el.querySelector('#mkTotal').value || 300), timeMin: Math.max(1, +el.querySelector('#mkTime').value || 180),
      score, correct, incorrect, unattempted, accuracy, subjects: { Physics: P, Chemistry: C, Mathematics: M }, notes: el.querySelector('#mkNotes').value.trim(), dateIso: new Date().toISOString()
    };
    state.mockTests.push(rec);
    awardXpOnce(`mock-${rec.id}`, 40, `Mock Test logged (${score}/${rec.totalMarks})`, e.currentTarget, true);
    logActivity('mock', `${name}: ${score}/${rec.totalMarks} (${accuracy}% acc)`);
    commitState(); renderMockTests(el);
  };
}

// --- 8. STATISTICS ---
function renderStatistics(el) {
  const allQ = state.exercises.flatMap((e) => e.questions);
  const c = allQ.filter((q) => q.result === 'correct').length, inc = allQ.filter((q) => q.result === 'incorrect').length, sk = allQ.filter((q) => q.result === 'unattempted').length;
  const att = c + inc, acc = att ? Math.round((c / att) * 100) : 0;
  const totTime = allQ.reduce((s, q) => s + (q.solveSec || 0), 0);
  const pace = getPaceBadge(allQ.length ? Math.round(totTime / allQ.length) : 0);
  const readiness = computeReadinessEstimate();

  const orderMap = {};
  for (const m of state.mockTests) {
    const ord = m.subjectOrder || 'Untagged';
    orderMap[ord] = orderMap[ord] || { count: 0, totalScore: 0, totalBleed: 0 };
    orderMap[ord].count++; orderMap[ord].totalScore += m.score; orderMap[ord].totalBleed += Math.abs(m.incorrect * m.neg);
  }
  const orderRows = Object.entries(orderMap).map(([ord, v]) => ({ ord, count: v.count, avgScore: Math.round(v.totalScore / v.count), avgBleed: Math.round(v.totalBleed / v.count) })).sort((a, b) => b.avgScore - a.avgScore);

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
      <div class="panel-header"><h2>Performance Statistics</h2><span class="badge ${pace.cls}">${pace.label}</span></div>
      <div class="grid-4 mt-1">
        <div class="stat-card"><div class="label">Total Questions</div><div class="val">${allQ.length}</div><div class="sub">${c}C · ${inc}W · ${sk}S</div></div>
        <div class="stat-card"><div class="label">Overall Accuracy</div><div class="val">${att ? acc + '%' : '—'}</div><div class="sub">Attempted denominator</div></div>
        <div class="stat-card"><div class="label">Total PYQ Bleed</div><div class="val" style="color:var(--danger)">-${inc}</div><div class="sub">Marks lost to -1</div></div>
        <div class="stat-card"><div class="label">Readiness*</div><div class="val">${readiness.score}%</div><div class="sub">Internal estimate</div></div>
      </div>
    </section>

    <div class="grid-2">
      <section class="panel">
        <h3>Mock-Test Subject-Order Comparison</h3>
        ${orderRows.length ? `
          <div class="table-wrap mt-1">
            <table>
              <thead><tr><th>Attempt Order</th><th>Tests</th><th>Avg Score</th><th>Avg Bleed</th></tr></thead>
              <tbody>${orderRows.map((r, i) => `<tr><td><strong>${esc(r.ord)}</strong> ${i === 0 ? '<span class="badge must">Best</span>' : ''}</td><td>${r.count}</td><td><strong>${r.avgScore}</strong></td><td>-${r.avgBleed}</td></tr>`).join('')}</tbody>
            </table>
          </div>
        ` : '<p class="muted small mt-1">Log mock tests with your Subject Attempt Order to see which sequence scores highest.</p>'}
      </section>

      <section class="panel">
        <h3>Themes & Achievements</h3>
        <div class="row mt-1 mb-2">${ACCENT_THEMES.map((t) => `<button class="btn btn-sm ${state.settings.accent === t.id ? '' : 'btn-secondary'}" data-accent-pick="${t.id}" ${state.xp >= t.minXp ? '' : 'disabled'}>${t.name}</button>`).join('')}</div>
        <div class="chip-group">${state.achievements.length ? state.achievements.map((a) => `<span class="badge must">🏆 ${esc(a.title)}</span>`).join('') : '<span class="small muted">No achievements unlocked yet.</span>'}</div>
      </section>
    </div>

    <section class="panel">
      <div class="panel-header"><h3>Study Calendar — ${monthLabel}</h3><div class="row"><button class="btn btn-secondary btn-sm" id="calPrevBtn">◀</button><button class="btn btn-secondary btn-sm" id="calNextBtn">▶</button></div></div>
      <div class="cal-grid mb-2">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="small muted" style="text-align:center">${d}</div>`).join('')}${calCells}</div>
      <div class="stat-card"><div class="label">Activity on ${selectedCalDate}</div>${selActs.map((a) => `<div class="small mt-1">• ${new Date(a.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} — ${esc(a.title)}</div>`).join('') || '<div class="small muted mt-1">No recorded activities on this date.</div>'}</div>
    </section>

    <section class="panel">
      <h3>Backup & Restore</h3>
      <div class="row mt-1"><button class="btn" id="exportJsonBtn">⬇ Export Backup (JSON)</button><label class="btn btn-secondary" style="cursor:pointer">⬆ Restore JSON<input type="file" id="importJsonInput" accept=".json" hidden /></label></div>
    </section>
  `;
  el.querySelectorAll('[data-accent-pick]').forEach((b) => { b.onclick = () => { state.settings.accent = b.dataset.accentPick; applyTheme(); commitState(); renderStatistics(el); }; });
  el.querySelector('#calPrevBtn').onclick = () => { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } renderStatistics(el); };
  el.querySelector('#calNextBtn').onclick = () => { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } renderStatistics(el); };
  el.querySelectorAll('[data-cal-day]').forEach((cell) => { cell.onclick = () => { selectedCalDate = cell.dataset.calDay; renderStatistics(el); }; });
  el.querySelector('#exportJsonBtn').onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `ascend-backup-${todayKey()}.json`; a.click(); URL.revokeObjectURL(a.href);
  };
  el.querySelector('#importJsonInput').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      state = (parsed.appName === 'ASCEND') ? { ...createFreshState(), ...parsed } : migrateLegacyJeeQuest(parsed, state);
      await commitState(); applyTheme(); renderAll(); showToast('Backup restored.');
    } catch { showToast('Invalid JSON file.'); }
  };
}

// ================= CLOUD MODAL & CONFLICT HANDLING =================
function renderCloudModal() {
  const body = document.getElementById('cloudModalBody'), cfg = syncManager.getConfig(), user = syncManager.user;
  body.innerHTML = `
    <div class="stat-card mb-2"><div class="label">Connection Status</div><div style="font-weight:700;margin:4px 0">${user ? `Signed in as ${esc(user.email)}` : 'Not signed in'}</div><div class="small muted">Status: ${esc(syncManager.status)} ${syncManager.lastError ? '· ' + esc(syncManager.lastError) : ''}</div></div>
    ${user ? `<div class="row mb-2"><button class="btn" id="cloudSyncNowBtn" style="flex:1">🔄 Sync Now</button><button class="btn btn-danger" id="cloudSignOutBtn">Sign Out</button></div>` : `<button class="btn btn-lg mb-2" id="cloudGoogleLoginBtn" style="width:100%">Continue with Google</button>`}
    <details ${!cfg.supabaseAnonKey ? 'open' : ''}><summary class="small" style="cursor:pointer;font-weight:600">Supabase Project Connection</summary><div class="mt-1"><label class="field mb-1">Supabase Project URL<input type="text" id="cfgSupaUrl" value="${esc(cfg.supabaseUrl)}" /></label><label class="field mb-1">Public Anon / Publishable Key<input type="password" id="cfgSupaKey" value="${esc(cfg.supabaseAnonKey)}" /></label><button class="btn btn-secondary btn-sm mt-1" id="saveCloudCfgBtn">Save Cloud Settings</button></div></details>
  `;
  body.querySelector('#saveCloudCfgBtn').onclick = async () => {
    try { await syncManager.saveConfigAndReconnect(body.querySelector('#cfgSupaUrl').value, body.querySelector('#cfgSupaKey').value, state); showToast('Cloud settings saved.'); renderCloudModal(); }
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
  const modal = document.getElementById('conflictModal');
  document.getElementById('conflictDetails').innerHTML = `<div class="small"><strong>This Device:</strong> ${localSt.xp || 0} XP · Updated ${new Date(localSt.updatedAt || 0).toLocaleString()}</div><div class="small mt-1"><strong>Cloud Account:</strong> ${remoteSt.xp || 0} XP · Updated ${new Date(remoteSt.updatedAt || 0).toLocaleString()}</div>`;
  modal.hidden = false;
}

// ================= BOOTSTRAP =================
async function init() {
  state = await loadLocalState();
  if (state.settings.soundEnabled === undefined) state.settings.soundEnabled = true;
  applyTheme();
  renderAll();

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstallPrompt = e; const btn = document.getElementById('installPwaBtn'); if (btn) btn.hidden = false; });
  document.getElementById('installPwaBtn').onclick = async () => { if (!deferredInstallPrompt) return; deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice; deferredInstallPrompt = null; document.getElementById('installPwaBtn').hidden = true; };

  document.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => setView(b.dataset.view); });
  document.getElementById('mobileMoreBtn').onclick = () => { const s = document.getElementById('mobileMoreSheet'); s.hidden = !s.hidden; };

  const toggleTheme = () => { state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark'; applyTheme(); commitState(); };
  document.getElementById('themeToggleBtn').onclick = toggleTheme;
  document.getElementById('mobileThemeBtn').onclick = () => { toggleTheme(); document.getElementById('mobileMoreSheet').hidden = true; };

  const openCloud = () => { document.getElementById('mobileMoreSheet').hidden = true; renderCloudModal(); document.getElementById('cloudModal').hidden = false; };
  document.getElementById('openCloudModalBtn').onclick = openCloud;
  document.getElementById('topCloudBtn').onclick = openCloud;
  document.getElementById('mobileCloudBtn').onclick = openCloud;
  document.getElementById('closeCloudModalBtn').onclick = () => { document.getElementById('cloudModal').hidden = true; };

  document.getElementById('keepCloudBtn').onclick = async () => {
    if (!pendingConflict) return;
    state = { ...createFreshState(), ...pendingConflict.remoteSt };
    await saveLocalState(state); pendingConflict = null; document.getElementById('conflictModal').hidden = true;
    applyTheme(); renderAll(); syncManager.setStatus('synced', 'Loaded cloud data');
  };
  document.getElementById('keepLocalBtn').onclick = async () => {
    if (!pendingConflict) return;
    pendingConflict = null; document.getElementById('conflictModal').hidden = true; await syncManager.pushState(state);
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenSinceMs = Date.now(); }
    else {
      if (currentView === 'lecture') { const el = document.getElementById('viewContainer'); if (el) syncYtCheckpointsNow(getChapter(state.activeChapterId), el); }
      if (state.settings.driftNudgeEnabled && hiddenSinceMs && (Date.now() - hiddenSinceMs) > 15 * 60 * 1000) {
        sendBrowserNotice('👀 Welcome Back to ASCEND', 'Ready to pick up your next checkpoint or PYQ?');
      }
      hiddenSinceMs = 0;
    }
  });

  window.addEventListener('online', () => { syncManager.syncNow(state); showToast('Back online — syncing.'); });
  window.addEventListener('offline', () => { syncManager.setStatus('pending', 'Offline — saved locally'); });

  setInterval(checkScheduledReminders, 15 * 60 * 1000);
  setTimeout(checkScheduledReminders, 4000);

  await syncManager.init(state);
}

init();
