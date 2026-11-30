import {
  CAMPAIGN_START, CAMPAIGN_END, EXERCISE_SOURCES, BOSS_TYPES,
  INDEPENDENCE_LEVELS, MISTAKE_REASONS, MARKING_SCHEMES,
  RANKS, ACCENT_THEMES, SYLLABUS_CHAPTERS, getRotationQueue
} from './data.js';
import {
  createFreshState, loadLocalState, saveLocalState,
  loadCloudConfig, migrateLegacyJeeQuest
} from './storage.js';
import { CloudSyncManager } from './sync.js';

let state = createFreshState();
let currentView = 'dashboard';
let deferredInstallPrompt = null;
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();
let selectedCalDate = todayKey();
let pendingConflict = null;

// Live PYQ session memory (persisted to state on every question commit)
let activeSession = null;
let timerInterval = null;
let qStartMs = 0;
let qPausedTotalMs = 0;
let qPauseStartMs = 0;
let qIsPaused = false;
let qSelectedIndep = '';
let qSelectedReasons = new Set();
let qReviewLater = false;
let batchCelebration = null;

// Filters for Chapter Map
let mapFilter = { search: '', subject: 'All', priority: 'All', syllabus: 'Current' };

const syncManager = new CloudSyncManager({
  onStatusChange: (status, msg) => updateSyncUI(status, msg),
  onAuthChange: () => { if (!document.getElementById('cloudModal').hidden) renderCloudModal(); },
  onRemoteState: async (remote, isLive = false) => {
    state = { ...createFreshState(), ...remote };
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
  t._tid = setTimeout(() => { t.hidden = true; }, 3200);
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
  return { level: idx + 1, name: cur.name, frame: cur.frame, curMin: cur.minXp, nextMin: next.minXp, pct };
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

function awardXpOnce(xpId, amount, reason = '') {
  if (amount <= 0 || state.awardedXpIds[xpId]) return 0;
  state.awardedXpIds[xpId] = { amount, at: new Date().toISOString() };
  // Consistency multiplier capped at 1.25x based on streak
  const streak = computeStreak();
  const mult = Math.min(1.25, 1 + Math.min(streak, 5) * 0.05);
  const finalAmt = Math.round(amount * mult);
  state.xp += finalAmt;
  checkAchievements();
  if (reason) showToast(`+${finalAmt} XP · ${reason}`);
  return finalAmt;
}

function logActivity(type, title, chapterId = '') {
  state.activityLog.push({ id: uid('act'), type, title, chapterId, ts: new Date().toISOString() });
  if (state.activityLog.length > 1000) state.activityLog = state.activityLog.slice(-1000);
}

function computeStreak() {
  const days = new Set(state.activityLog.map((a) => todayKey(new Date(a.ts))));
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

function checkAchievements() {
  const unlock = (id, title, desc) => {
    if (state.achievements.some((a) => a.id === id)) return;
    state.achievements.push({ id, title, desc, unlockedAt: new Date().toISOString() });
    logActivity('achievement', `Unlocked: ${title}`);
    showToast(`🏆 Achievement Unlocked: ${title}`);
  };
  if (Object.values(state.lectures).some((l) => l.checkpoints?.some((c) => c.done))) {
    unlock('first-cp', 'First Checkpoint', 'Completed your first lecture checkpoint.');
  }
  const totalQ = state.exercises.reduce((s, e) => s + e.questions.length, 0);
  if (totalQ >= 15) unlock('batch-15', 'First Batch Cleared', 'Recorded 15+ practice questions.');
  if (totalQ >= 100) unlock('century-q', 'Century of Practice', 'Recorded 100+ practice questions.');
  if (state.bosses.some((b) => b.accuracy >= 80)) unlock('boss-slayer', 'Boss Defeated', 'Scored 80%+ in a Boss Challenge.');
  if (state.mockTests.length >= 1) unlock('first-mock', 'Exam Arena', 'Logged your first JEE Main Mock Test.');
  if (computeStreak() >= 3) unlock('streak-3', '3-Day Rhythm', 'Studied consistently for 3 consecutive days.');
}

async function commitState() {
  await saveLocalState(state);
  syncManager.schedulePush(state);
  renderTopBar();
}

// ================= CHAPTER ANALYTICS & MASTERY =================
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

  // Automatic 6-stage mastery status (Lecture alone NEVER grants Mastered)
  let status = 'Not Started';
  if (lecDone > 0 || totalQ > 0 || bosses.length > 0) status = 'Learning';
  if (totalQ >= 10) status = 'Practising';
  if (totalQ >= 20 && (accuracy ?? 0) >= 60) status = 'Improving';
  if (totalQ >= 30 && (accuracy ?? 0) >= 75 && (bestBoss ?? 0) >= 70) status = 'Near Mastery';
  if (totalQ >= 40 && (accuracy ?? 0) >= 80 && (bestBoss ?? 0) >= 80 && revCount >= 1 && (indepPct === null || indepPct >= 70)) {
    status = 'Mastered';
  }

  // Evidence-based Weak Chapter detection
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

  const mockAvg = state.mockTests.length
    ? state.mockTests.reduce((s, m) => s + Math.max(0, m.score) / Math.max(1, m.totalMarks), 0) / state.mockTests.length
    : 0;

  const score = Math.round((mustProg * 35) + (pyqAcc * 25) + (revFactor * 15) + (mockAvg * 25));
  return {
    score: Math.min(100, Math.max(0, score)),
    factors: [
      { label: 'Must-Complete Coverage', pct: Math.round(mustProg * 100), weight: '35%' },
      { label: 'PYQ Attempt Accuracy', pct: Math.round(pyqAcc * 100), weight: '25%' },
      { label: 'Mock Test Performance', pct: Math.round(mockAvg * 100), weight: '25%' },
      { label: 'Revision Consistency', pct: Math.round(revFactor * 100), weight: '15%' }
    ]
  };
}

// ================= DAILY OBJECTIVES GENERATOR =================
function ensureDailyObjectives() {
  const tk = todayKey();
  if (state.objectives.some((o) => o.dateKey === tk)) return;
  const nextCh = getNextRotationChapter();
  const overdueRev = SYLLABUS_CHAPTERS.find((c) => {
    const d = state.revisions[c.id]?.nextDate;
    return d && d <= tk;
  });
  const weakCh = SYLLABUS_CHAPTERS.find((c) => c.syllabusStatus === 'Current' && computeChapterMetrics(c.id).isWeak);

  const defs = [
    { text: `Advance ${nextCh.name} (${nextCh.subject} · ${nextCh.priority}) — complete 1 lecture checkpoint or 15 PYQs`, type: 'rotation', chapterId: nextCh.id }
  ];
  if (overdueRev) {
    defs.push({ text: `Complete due revision for ${overdueRev.name}`, type: 'revision', chapterId: overdueRev.id });
  } else {
    defs.push({ text: `Review 3 Mistake Notebook or Review Later items`, type: 'revision', chapterId: state.activeChapterId });
  }
  if (weakCh) {
    defs.push({ text: `Strengthen weak chapter: ${weakCh.name} (targeted practice)`, type: 'weak', chapterId: weakCh.id });
  }
  for (const d of defs) {
    state.objectives.push({ id: uid('obj'), dateKey: tk, ...d, status: 'open', xpAwarded: false });
  }
}

// ================= NAVIGATION & SHELL =================
function setView(view) {
  currentView = view;
  document.querySelectorAll('[data-view]').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === view);
  });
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

// ================= VIEWS =================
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

// --- 1. DASHBOARD ---
function renderDashboard(el) {
  ensureDailyObjectives();
  const camp = getCampaignInfo();
  const rank = getRank(state.xp);
  const activeCh = getChapter(state.activeChapterId);
  const nextCh = getNextRotationChapter();
  const currentChapters = SYLLABUS_CHAPTERS.filter((c) => c.syllabusStatus === 'Current');
  const mustChapters = currentChapters.filter((c) => c.priority === 'Must Complete');
  const masteredCount = currentChapters.filter((c) => computeChapterMetrics(c.id).status === 'Mastered').length;
  const mustMastered = mustChapters.filter((c) => ['Near Mastery', 'Mastered'].includes(computeChapterMetrics(c.id).status)).length;

  const subjStats = ['Physics', 'Chemistry', 'Mathematics'].map((subj) => {
    const list = currentChapters.filter((c) => c.subject === subj);
    const active = list.filter((c) => computeChapterMetrics(c.id).status !== 'Not Started').length;
    const mast = list.filter((c) => computeChapterMetrics(c.id).status === 'Mastered').length;
    return { subj, total: list.length, active, mast, pct: Math.round((active / Math.max(1, list.length)) * 100) };
  });

  const tk = todayKey();
  const todayObjs = state.objectives.filter((o) => o.dateKey === tk && o.status !== 'dismissed');
  const dueRevs = currentChapters.filter((c) => state.revisions[c.id]?.nextDate && state.revisions[c.id].nextDate <= tk);
  const weakChs = currentChapters.filter((c) => computeChapterMetrics(c.id).isWeak).slice(0, 4);
  const streak = computeStreak();
  const readiness = computeReadinessEstimate();

  el.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <div>
          <h2>Command Center</h2>
          <div class="muted small">Campaign: 30 Nov 2026 – 13 Jan 2027 · Local device clock active</div>
        </div>
        <div class="row">
          <span class="badge must">${esc(rank.name)} · Lv ${rank.level}</span>
          <span class="badge">${streak}d Streak</span>
        </div>
      </div>

      <div class="grid-4">
        <div class="stat-card">
          <div class="label">Campaign Timeline</div>
          <div class="val">${camp.status === 'upcoming' ? 'Pre-Launch' : `Day ${camp.day}`}</div>
          <div class="sub">${camp.remaining} days remaining</div>
        </div>
        <div class="stat-card">
          <div class="label">Total XP</div>
          <div class="val">${state.xp}</div>
          <div class="sub">${rank.pct}% to next rank</div>
        </div>
        <div class="stat-card">
          <div class="label">Must-Complete Tier</div>
          <div class="val">${mustMastered} / ${mustChapters.length}</div>
          <div class="sub">Near Mastery or Mastered</div>
        </div>
        <div class="stat-card">
          <div class="label">Readiness Estimate*</div>
          <div class="val">${readiness.score}%</div>
          <div class="sub">Internal prep indicator only</div>
        </div>
      </div>
      <div class="mt-2">
        <div class="row space-between small muted mb-1">
          <span>Rank Progress (${esc(rank.frame)})</span>
          <span>${state.xp} / ${rank.nextMin} XP</span>
        </div>
        <div class="progress-bar"><span style="width:${rank.pct}%"></span></div>
      </div>
    </section>

    <div class="grid-2">
      <section class="panel">
        <div class="panel-header">
          <h3>Active & Next in Rotation</h3>
          <button class="btn btn-secondary btn-sm" id="dashOpenMap">Chapter Map</button>
        </div>
        <div class="stat-card mb-1">
          <div class="label">Currently Active Chapter</div>
          <div style="font-weight:700;font-size:16px;margin:4px 0">${esc(activeCh.name)}</div>
          <div class="small muted mb-1">${esc(activeCh.subject)} · ${esc(activeCh.priority)} · ${esc(computeChapterMetrics(activeCh.id).status)}</div>
          <div class="row">
            <button class="btn btn-sm" id="dashGoLec">🎬 Lecture</button>
            <button class="btn btn-secondary btn-sm" id="dashGoArena">⚔️ PYQ Arena</button>
            <button class="btn btn-secondary btn-sm" id="dashGoStudy">📘 Study</button>
          </div>
        </div>
        <div class="stat-card">
          <div class="label">Next in Priority-Tier Rotation (Phy → Chem → Math)</div>
          <div style="font-weight:650;margin:4px 0">${esc(nextCh.name)} <span class="badge">${esc(nextCh.subject)}</span></div>
          <button class="btn btn-secondary btn-sm mt-1" id="dashSwitchNext">Switch to Next Chapter</button>
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h3>Today's Objectives</h3>
          <button class="btn btn-secondary btn-sm" id="dashTinyRestart">⚡ Tiny Restart</button>
        </div>
        ${todayObjs.length ? todayObjs.map((o) => `
          <div class="row space-between" style="padding:9px 10px;background:var(--panel-2);border-radius:10px;margin-bottom:7px;border:1px solid var(--border)">
            <label class="row" style="gap:9px;cursor:pointer;flex:1">
              <input type="checkbox" data-obj-toggle="${o.id}" ${o.status === 'done' ? 'checked' : ''} />
              <span class="small" style="${o.status === 'done' ? 'text-decoration:line-through;opacity:0.6' : ''}">${esc(o.text)}</span>
            </label>
            <button class="btn btn-secondary btn-sm" data-obj-dismiss="${o.id}" title="Dismiss">✕</button>
          </div>
        `).join('') : '<p class="muted small">All today\'s objectives handled. Add custom objectives in Revision Arena.</p>'}
      </section>
    </div>

    <div class="grid-3">
      <section class="panel">
        <h3>Subject Progress</h3>
        <div class="mt-2">
          ${subjStats.map((s) => `
            <div class="mb-2">
              <div class="row space-between small mb-1">
                <strong>${s.subj}</strong>
                <span class="muted">${s.active}/${s.total} started · ${s.mast} mastered</span>
              </div>
              <div class="progress-bar"><span style="width:${s.pct}%"></span></div>
            </div>
          `).join('')}
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h3>Revisions Due (${dueRevs.length})</h3>
          <button class="btn btn-secondary btn-sm" id="dashGoRev">Open</button>
        </div>
        ${dueRevs.length ? dueRevs.slice(0, 4).map((c) => `
          <div class="small mb-1">• <strong>${esc(c.name)}</strong> <span class="badge warn">${state.revisions[c.id].nextDate}</span></div>
        `).join('') : '<p class="muted small">No overdue revisions. Your schedule is clean.</p>'}
      </section>

      <section class="panel">
        <h3>Weak Chapters (${weakChs.length})</h3>
        ${weakChs.length ? weakChs.map((c) => {
          const m = computeChapterMetrics(c.id);
          return `<div class="small mb-1">• <strong>${esc(c.name)}</strong><br><span class="muted">${esc(m.weakReasons.slice(0, 2).join(', '))}</span></div>`;
        }).join('') : '<p class="muted small">No weak chapters flagged yet. Evidence builds automatically as you practice.</p>'}
      </section>
    </div>
  `;

  el.querySelector('#dashOpenMap').onclick = () => setView('chapters');
  el.querySelector('#dashGoLec').onclick = () => setView('lecture');
  el.querySelector('#dashGoArena').onclick = () => setView('arena');
  el.querySelector('#dashGoStudy').onclick = () => setView('study');
  el.querySelector('#dashGoRev').onclick = () => setView('revision');
  el.querySelector('#dashSwitchNext').onclick = () => setActiveChapter(nextCh.id, 'lecture');
  el.querySelector('#dashTinyRestart').onclick = () => {
    showToast(`Tiny Restart: Open ${activeCh.name} and complete just 1 question or 10-min checkpoint. No guilt, just momentum.`);
  };
  el.querySelectorAll('[data-obj-toggle]').forEach((cb) => {
    cb.onchange = () => {
      const obj = state.objectives.find((x) => x.id === cb.dataset.objToggle);
      if (!obj) return;
      obj.status = cb.checked ? 'done' : 'open';
      if (cb.checked && !obj.xpAwarded) {
        obj.xpAwarded = true;
        awardXpOnce(`obj-${obj.id}`, 10, 'Daily objective completed');
        logActivity('objective', obj.text, obj.chapterId);
      }
      commitState();
      renderDashboard(el);
    };
  });
  el.querySelectorAll('[data-obj-dismiss]').forEach((b) => {
    b.onclick = () => {
      const obj = state.objectives.find((x) => x.id === b.dataset.objDismiss);
      if (obj) obj.status = 'dismissed';
      commitState();
      renderDashboard(el);
    };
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
        <div>
          <h2>Chapter Map (Priority-Tier Rotation)</h2>
          <div class="muted small">Order: Physics → Chemistry → Mathematics within each tier. All original priorities preserved.</div>
        </div>
        <span class="badge">${filtered.length} chapters shown</span>
      </div>

      <div class="grid-4 mb-2">
        <input type="text" id="mapSearch" placeholder="Search chapter..." value="${esc(mapFilter.search)}" />
        <select id="mapSubj">
          ${['All', 'Physics', 'Chemistry', 'Mathematics'].map((s) => `<option ${mapFilter.subject === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
        <select id="mapPrio">
          ${['All', 'Must Complete', 'Next in Line', 'If Time Remains', 'Others', 'Deleted / Historical'].map((p) => `<option ${mapFilter.priority === p ? 'selected' : ''}>${p}</option>`).join('')}
        </select>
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
                  <span class="muted small">#${idx + 1}</span>
                  <strong>${esc(c.name)}</strong>
                  <span class="badge">${esc(c.subject)}</span>
                  <span class="badge ${pClass}">${esc(c.priority)}</span>
                  <span class="badge">${esc(c.syllabusStatus)}</span>
                  ${m.isWeak ? '<span class="badge warn">Weak</span>' : ''}
                </div>
                <div class="small muted mt-1">
                  Lecture: ${m.lecPct}% · Practice: ${m.totalQ} Qs (${m.accuracy === null ? '—' : m.accuracy + '% acc'}) · Status: <strong>${m.status}</strong>
                  ${c.prereq.length ? ` · Suggested prereq: ${esc(c.prereq.join(', '))}` : ''}
                </div>
              </div>
              <div class="row" style="gap:6px">
                <select data-conf-ch="${c.id}" title="Confidence (1-5)" style="width:auto;padding:5px 8px;font-size:12px" onclick="event.stopPropagation()">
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
  el.querySelectorAll('[data-select-ch]').forEach((row) => {
    row.onclick = () => setActiveChapter(row.dataset.selectCh);
  });
  el.querySelectorAll('[data-open-lec]').forEach((btn) => {
    btn.onclick = (e) => { e.stopPropagation(); setActiveChapter(btn.dataset.openLec, 'lecture'); };
  });
  el.querySelectorAll('[data-conf-ch]').forEach((sel) => {
    sel.onchange = (e) => {
      const id = sel.dataset.confCh;
      state.chapterMeta[id] = { ...(state.chapterMeta[id] || {}), confidence: +e.target.value };
      commitState();
      renderChapterMap(el);
    };
  });
}

// --- 3. LECTURE (Embedded YouTube Player + Auto-Tick + Cumulative Timestamps) ---
let ytPlayer = null;
let ytPollInterval = null;

function stopYtTracker() {
  clearInterval(ytPollInterval);
  ytPollInterval = null;
  if (ytPlayer && typeof ytPlayer.destroy === 'function') {
    try { ytPlayer.destroy(); } catch {}
  }
  ytPlayer = null;
}

function extractYtId(url = '') {
  const m = String(url).match(/(?:youtube\.com\/(?:watch\?v=|live\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function loadYtApi() {
  return new Promise((resolve) => {
    if (window.YT && window.YT.Player) return resolve();
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(); };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(s);
    }
  });
}

function renderLecture(el) {
  stopYtTracker();
  const ch = getChapter(state.activeChapterId);
  const lec = state.lectures[ch.id] || null;
  const doneSec = lec ? lec.checkpoints.filter((c) => c.done).reduce((s, c) => s + c.durSec, 0) : 0;
  const remSec = lec ? Math.max(0, lec.totalSec - doneSec) : 0;
  const doneCnt = lec ? lec.checkpoints.filter((c) => c.done).length : 0;
  const totalCnt = lec ? lec.checkpoints.length : 0;
  const pct = lec && lec.totalSec > 0 ? Math.min(100, Math.round((doneSec / lec.totalSec) * 100)) : 0;

  let cumSec = 0;
  const cpWithCum = lec ? lec.checkpoints.map((cp) => {
    cumSec += cp.durSec;
    return { ...cp, endSec: cumSec };
  }) : [];

  el.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <div>
          <h2>Lecture — ${esc(ch.name)}</h2>
          <div class="muted small">${esc(ch.subject)} · ${esc(ch.priority)} · Auto-ticks checkpoints while playing</div>
        </div>
        <button class="btn btn-secondary btn-sm" id="lecNextArena">Move to PYQ & Boss Arena →</button>
      </div>

      <div class="row mb-2">
        <input type="text" id="lecYtUrl" placeholder="Paste YouTube lecture link (optional)..." value="${esc(lec?.ytUrl || '')}" style="flex:1" />
        <button class="btn btn-secondary" id="loadYtBtn">▶ Load Video</button>
      </div>

      ${lec?.ytId ? `
        <div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px;margin-bottom:16px;border:1px solid var(--border);background:#000">
          <div id="ytPlayerMount" style="position:absolute;top:0;left:0;width:100%;height:100%"></div>
        </div>
      ` : ''}

      <div class="grid-4 mb-2">
        <label class="field">Hours<input type="number" id="lecH" min="0" max="50" value="${lec ? Math.floor(lec.totalSec / 3600) : 1}" /></label>
        <label class="field">Minutes<input type="number" id="lecM" min="0" max="59" value="${lec ? Math.floor((lec.totalSec % 3600) / 60) : 35}" /></label>
        <label class="field">Seconds<input type="number" id="lecS" min="0" max="59" value="${lec ? lec.totalSec % 60 : 0}" /></label>
        <label class="field">Checkpoint Interval
          <select id="lecInt">
            <option value="10" ${lec?.intervalMin === 10 ? 'selected' : ''}>10 minutes</option>
            <option value="15" ${lec?.intervalMin === 15 ? 'selected' : ''}>15 minutes</option>
            <option value="20" ${!lec || lec.intervalMin === 20 ? 'selected' : ''}>20 minutes</option>
            <option value="25" ${lec?.intervalMin === 25 ? 'selected' : ''}>25 minutes</option>
            <option value="custom">Custom (min)</option>
          </select>
        </label>
      </div>
      <div class="row mb-2">
        <input type="number" id="lecCustomMin" min="1" max="180" placeholder="Custom interval in minutes" style="max-width:220px" hidden />
        <button class="btn" id="genCheckpointsBtn">${lec ? 'Regenerate Checkpoints' : 'Generate Checkpoints'}</button>
      </div>

      ${lec ? `
        <div class="grid-4 mt-2 mb-2">
          <div class="stat-card"><div class="label">Total Duration</div><div class="val">${fmtTime(lec.totalSec)}</div></div>
          <div class="stat-card"><div class="label">Completed</div><div class="val">${fmtTime(doneSec)}</div><div class="sub">${pct}% complete</div></div>
          <div class="stat-card"><div class="label">Remaining</div><div class="val">${fmtTime(remSec)}</div></div>
          <div class="stat-card"><div class="label">Checkpoints</div><div class="val">${doneCnt} / ${totalCnt}</div></div>
        </div>
        <div class="progress-bar mb-2"><span style="width:${pct}%"></span></div>
        <div>
          ${cpWithCum.map((cp, idx) => `
            <div class="row space-between" style="padding:11px 13px;background:var(--panel-2);border:1px solid var(--border);border-radius:10px;margin-bottom:8px">
              <label class="row" style="gap:10px;cursor:pointer">
                <input type="checkbox" data-cp-id="${cp.id}" ${cp.done ? 'checked' : ''} style="transform:scale(1.2)" />
                <span>
                  <strong>Checkpoint ${idx + 1}</strong> · <span style="color:var(--accent)">${fmtTime(cp.endSec)}</span>
                  <span class="muted small">(${fmtTime(cp.durSec)})</span>
                  ${cp.isPartial ? '<span class="badge time">Final partial</span>' : ''}
                </span>
              </label>
              <span class="small muted">${cp.done && cp.doneAt ? 'Done ' + new Date(cp.doneAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : `+${Math.max(1, Math.round(cp.durSec / 300))} XP`}</span>
            </div>
          `).join('')}
        </div>
      ` : '<p class="muted small">Paste a YouTube link or enter lecture duration above to generate checkpoints.</p>'}
    </section>
  `;

  el.querySelector('#lecNextArena').onclick = () => { stopYtTracker(); setView('arena'); };
  const intSel = el.querySelector('#lecInt');
  const custIn = el.querySelector('#lecCustomMin');
  intSel.onchange = () => { custIn.hidden = intSel.value !== 'custom'; };

  el.querySelector('#loadYtBtn').onclick = () => {
    const rawUrl = el.querySelector('#lecYtUrl').value.trim();
    const ytId = extractYtId(rawUrl);
    if (!ytId) return showToast('Invalid YouTube link. Paste a standard YouTube URL.');
    state.lectures[ch.id] = { ...(state.lectures[ch.id] || { totalSec: 0, intervalMin: 20, checkpoints: [] }), ytUrl: rawUrl, ytId };
    commitState();
    renderLecture(el);
  };

  el.querySelector('#genCheckpointsBtn').onclick = () => {
    const h = Math.max(0, +el.querySelector('#lecH').value || 0);
    const m = Math.max(0, +el.querySelector('#lecM').value || 0);
    const s = Math.max(0, +el.querySelector('#lecS').value || 0);
    const totalSec = h * 3600 + m * 60 + s;
    const intervalMin = intSel.value === 'custom' ? Math.max(1, +custIn.value || 15) : +intSel.value;
    if (totalSec <= 0) return showToast('Enter a lecture duration greater than 0.');

    const chunkSec = intervalMin * 60;
    const checkpoints = [];
    let rem = totalSec;
    let idx = 1;
    while (rem > 0) {
      const dur = Math.min(chunkSec, rem);
      checkpoints.push({
        id: `${ch.id}-cp-${idx}-${dur}`,
        durSec: dur,
        isPartial: dur < chunkSec && checkpoints.length > 0,
        done: false,
        doneAt: null
      });
      rem -= dur;
      idx++;
    }
    const existing = state.lectures[ch.id] || {};
    state.lectures[ch.id] = { ...existing, totalSec, intervalMin, checkpoints };
    commitState();
    renderLecture(el);
    showToast(`Generated ${checkpoints.length} checkpoints for ${ch.name}.`);
  };

  el.querySelectorAll('[data-cp-id]').forEach((cb) => {
    cb.onchange = () => {
      const cp = state.lectures[ch.id].checkpoints.find((x) => x.id === cb.dataset.cpId);
      if (!cp) return;
      cp.done = cb.checked;
      if (cp.done) {
        cp.doneAt = new Date().toISOString();
        const xpAmt = Math.max(1, Math.round(cp.durSec / 300));
        awardXpOnce(`lec-${cp.id}`, xpAmt, `Checkpoint completed (${ch.name})`);
        logActivity('lecture', `Lecture checkpoint (${fmtTime(cp.durSec)}) — ${ch.name}`, ch.id);
      }
      commitState();
      renderLecture(el);
    };
  });

  // Mount YouTube Player & Auto-Tick Loop
  if (lec?.ytId) {
    loadYtApi().then(() => {
      const mount = document.getElementById('ytPlayerMount');
      if (!mount) return;
      ytPlayer = new window.YT.Player('ytPlayerMount', {
        videoId: lec.ytId,
        playerVars: { rel: 0, modestbranding: 1 },
        events: {
          onReady: (e) => {
            const dur = Math.floor(e.target.getDuration() || 0);
            if (dur > 0 && (!lec.totalSec || !lec.checkpoints.length)) {
              el.querySelector('#lecH').value = Math.floor(dur / 3600);
              el.querySelector('#lecM').value = Math.floor((dur % 3600) / 60);
              el.querySelector('#lecS').value = dur % 60;
              showToast('Video duration detected! Click Generate Checkpoints.');
            }
          },
          onStateChange: (e) => {
            clearInterval(ytPollInterval);
            if (e.data === window.YT.PlayerState.PLAYING) {
              ytPollInterval = setInterval(() => {
                if (!ytPlayer || typeof ytPlayer.getCurrentTime !== 'function') return;
                const cur = ytPlayer.getCurrentTime();
                const currentLec = state.lectures[ch.id];
                if (!currentLec?.checkpoints?.length) return;
                let running = 0;
                let changed = false;
                for (const cp of currentLec.checkpoints) {
                  running += cp.durSec;
                  if (!cp.done && cur >= running) {
                    cp.done = true;
                    cp.doneAt = new Date().toISOString();
                    const xpAmt = Math.max(1, Math.round(cp.durSec / 300));
                    awardXpOnce(`lec-${cp.id}`, xpAmt, `Auto-ticked ${fmtTime(running)} (${ch.name})`);
                    logActivity('lecture', `Lecture checkpoint (${fmtTime(cp.durSec)}) — ${ch.name}`, ch.id);
                    changed = true;
                  }
                }
                if (changed) {
                  commitState();
                  // Update checkboxes visually without reloading the video iframe
                  currentLec.checkpoints.forEach((cp) => {
                    const box = el.querySelector(`[data-cp-id="${cp.id}"]`);
                    if (box) box.checked = cp.done;
                  });
                }
              }, 2000);
            }
          }
        }
      });
    });
  }
}
// --- 4. PYQ & BOSS ARENA ---
function stopArenaTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
}

function getCurrentActiveElapsedSec() {
  if (!activeSession) return 0;
  const now = qIsPaused ? qPauseStartMs : Date.now();
  return Math.max(0, (now - qStartMs - qPausedTotalMs) / 1000);
}

function startQuestionTimer() {
  stopArenaTimer();
  qStartMs = Date.now();
  qPausedTotalMs = 0;
  qPauseStartMs = 0;
  qIsPaused = false;
  qSelectedIndep = '';
  qSelectedReasons = new Set();
  qReviewLater = false;
  timerInterval = setInterval(updateArenaTimerDisplay, 200);
}

function updateArenaTimerDisplay() {
  const disp = document.getElementById('arenaTimerVal');
  const statusEl = document.getElementById('arenaTimerStatus');
  if (!disp || !activeSession) return;
  const elapsed = getCurrentActiveElapsedSec();
  if (activeSession.mode === 'countdown') {
    const rem = activeSession.targetSec - elapsed;
    if (rem >= 0) {
      disp.textContent = fmtTime(rem);
      disp.className = 'timer-display' + (qIsPaused ? ' paused' : '');
      if (statusEl) statusEl.textContent = qIsPaused ? 'PAUSED — paused time is excluded from solving time' : `Countdown · Target ${fmtTime(activeSession.targetSec)}`;
    } else {
      disp.textContent = `+${fmtTime(Math.abs(rem))}`;
      disp.className = 'timer-display overtime';
      if (statusEl) statusEl.textContent = `OVERTIME · Active solving time: ${fmtTime(elapsed)}`;
    }
  } else {
    disp.textContent = fmtTime(elapsed);
    disp.className = 'timer-display' + (qIsPaused ? ' paused' : '');
    if (statusEl) statusEl.textContent = qIsPaused ? 'PAUSED — paused time is excluded' : 'Stopwatch mode';
  }
}

function renderArena(el) {
  const ch = getChapter(state.activeChapterId);
  if (batchCelebration) {
    const b = batchCelebration;
    el.innerHTML = `
      <section class="panel" style="text-align:center">
        <span class="badge must">Batch ${b.batchNum} Complete</span>
        <h2 class="mt-1">Strong Focus — ${b.count} Questions Recorded</h2>
        <div class="grid-4 mt-2 mb-2">
          <div class="stat-card"><div class="label">Correct</div><div class="val">${b.correct}</div></div>
          <div class="stat-card"><div class="label">Incorrect</div><div class="val">${b.incorrect}</div></div>
          <div class="stat-card"><div class="label">Skipped</div><div class="val">${b.unattempted}</div></div>
          <div class="stat-card"><div class="label">Accuracy</div><div class="val">${b.accuracy}%</div></div>
        </div>
        <p class="muted small">Optional break ideas: drink water, stretch your shoulders, take a 2-minute walk, or rest your eyes.</p>
        <div class="row" style="justify-content:center;margin-top:16px">
          <button class="btn btn-lg" id="continueNextBatchBtn">Continue to Next Batch →</button>
        </div>
      </section>
    `;
    el.querySelector('#continueNextBatchBtn').onclick = () => {
      batchCelebration = null;
      startQuestionTimer();
      renderArena(el);
    };
    return;
  }

  if (activeSession) {
    const qNum = activeSession.questions.length + 1;
    const total = activeSession.totalQ;
    const bs = activeSession.batchSize;
    const batchIdx = Math.floor((qNum - 1) / bs) + 1;
    const totalBatches = Math.ceil(total / bs);

    el.innerHTML = `
      <section class="panel">
        <div class="panel-header">
          <div>
            <span class="badge">${esc(activeSession.source)}</span>
            ${activeSession.bossType ? `<span class="badge warn">${esc(activeSession.bossType)}</span>` : ''}
            <h2 class="mt-1">${esc(ch.name)} — Question ${qNum} of ${total}</h2>
            <div class="small muted">Batch ${batchIdx}/${totalBatches} · ${esc(activeSession.name)}</div>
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

        <div class="row space-between mb-2">
          <label class="row small" style="cursor:pointer;gap:7px">
            <input type="checkbox" id="qReviewChk" ${qReviewLater ? 'checked' : ''} />
            <span>Bookmark for Review Later (auto-adds to Revision Arena)</span>
          </label>
        </div>

        <details>
          <summary class="small muted" style="cursor:pointer">Optional: Solving Independence & Mistake Reason (quick tags)</summary>
          <div class="mt-1">
            <div class="small muted mb-1">Solving Independence:</div>
            <div class="chip-group mb-2">
              ${INDEPENDENCE_LEVELS.map((lvl) => `<button type="button" class="chip ${qSelectedIndep === lvl ? 'active' : ''}" data-indep="${esc(lvl)}">${esc(lvl)}</button>`).join('')}
            </div>
            <div class="small muted mb-1">Reason for Lost Marks (if incorrect/skipped):</div>
            <div class="chip-group">
              ${MISTAKE_REASONS.map((r) => `<button type="button" class="chip ${qSelectedReasons.has(r) ? 'active' : ''}" data-reason="${esc(r)}">${esc(r)}</button>`).join('')}
            </div>
          </div>
        </details>
      </section>
    `;

    updateArenaTimerDisplay();
    el.querySelector('#qReviewChk').onchange = (e) => { qReviewLater = e.target.checked; };
    el.querySelectorAll('[data-indep]').forEach((b) => {
      b.onclick = () => { qSelectedIndep = qSelectedIndep === b.dataset.indep ? '' : b.dataset.indep; renderArena(el); };
    });
    el.querySelectorAll('[data-reason]').forEach((b) => {
      b.onclick = () => {
        if (qSelectedReasons.has(b.dataset.reason)) qSelectedReasons.delete(b.dataset.reason);
        else qSelectedReasons.add(b.dataset.reason);
        renderArena(el);
      };
    });

    el.querySelector('#pauseResumeBtn').onclick = () => {
      if (!qIsPaused) {
        qIsPaused = true;
        qPauseStartMs = Date.now();
      } else {
        qIsPaused = false;
        qPausedTotalMs += Date.now() - qPauseStartMs;
      }
      renderArena(el);
    };

    const recordResult = async (result) => {
      const solveSec = Math.round(getCurrentActiveElapsedSec());
      const pausedSec = Math.round((qPausedTotalMs + (qIsPaused ? Date.now() - qPauseStartMs : 0)) / 1000);
      const overtimeSec = activeSession.mode === 'countdown' ? Math.max(0, solveSec - activeSession.targetSec) : 0;

      // Step 1 & 2: Save result, actual solving time, and timestamps
      const qRec = {
        qNum,
        result,
        solveSec,
        pausedSec,
        overtimeSec,
        startedAt: new Date(qStartMs).toISOString(),
        finishedAt: new Date().toISOString(),
        independence: qSelectedIndep || null,
        reasons: [...qSelectedReasons],
        reviewLater: qReviewLater,
        editHistory: []
      };
      activeSession.questions.push(qRec);

      // Route Incorrect -> Mistake Notebook & Review Later -> Revision Arena
      if (result === 'incorrect') {
        state.mistakes.push({
          id: uid('ms'),
          chapterId: activeSession.chapterId,
          subject: activeSession.subject,
          exerciseName: activeSession.name,
          qNum,
          originalResult: 'incorrect',
          solveSec,
          reasons: [...qSelectedReasons],
          independence: qSelectedIndep || '',
          notes: '',
          status: 'open',
          retries: [],
          createdAt: new Date().toISOString()
        });
      }
      if (qReviewLater) {
        state.reviewLater.push({
          id: uid('rl'),
          chapterId: activeSession.chapterId,
          subject: activeSession.subject,
          exerciseName: activeSession.name,
          qNum,
          addedAt: new Date().toISOString(),
          done: false
        });
      }

      // Step 3: Commit state BEFORE moving to next question
      await commitState();

      // Check session completion or batch boundary
      if (activeSession.questions.length >= activeSession.totalQ) {
        await finalizeArenaSession();
        renderArena(el);
        return;
      }

      if (activeSession.questions.length % activeSession.batchSize === 0) {
        stopArenaTimer();
        const slice = activeSession.questions.slice(-activeSession.batchSize);
        const c = slice.filter((x) => x.result === 'correct').length;
        const inc = slice.filter((x) => x.result === 'incorrect').length;
        const sk = slice.filter((x) => x.result === 'unattempted').length;
        batchCelebration = {
          batchNum: activeSession.questions.length / activeSession.batchSize,
          count: slice.length,
          correct: c,
          incorrect: inc,
          unattempted: sk,
          accuracy: (c + inc) ? Math.round((c / (c + inc)) * 100) : 0
        };
        renderArena(el);
        return;
      }

      // Step 4 & 5: Move to next question & automatically start next countdown
      startQuestionTimer();
      renderArena(el);
    };

    el.querySelector('#markCorrectBtn').onclick = () => recordResult('correct');
    el.querySelector('#markIncorrectBtn').onclick = () => recordResult('incorrect');
    el.querySelector('#markSkipBtn').onclick = () => recordResult('unattempted');
    el.querySelector('#finishEarlyBtn').onclick = async () => {
      if (!activeSession.questions.length) {
        stopArenaTimer();
        activeSession = null;
        return renderArena(el);
      }
      await finalizeArenaSession();
      renderArena(el);
    };
    return;
  }

  // Setup Screen + Past Exercise History
  const recentEx = state.exercises.slice(-6).reverse();
  el.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <div>
          <h2>PYQ & Boss Arena — ${esc(ch.name)}</h2>
          <div class="muted small">Record real questions from your book or module. Automatic next-question timer & batching enabled.</div>
        </div>
        <span class="badge">${esc(ch.subject)} · ${esc(ch.priority)}</span>
      </div>

      <div class="grid-3 mb-2">
        <label class="field">Question Source
          <select id="arSource">
            ${EXERCISE_SOURCES.map((s) => `<option>${esc(s)}</option>`).join('')}
          </select>
        </label>
        <label class="field">Exercise Name / Reference
          <input type="text" id="arName" placeholder="e.g. Ex-1 / 2024 Jan Shift" value="${esc(ch.name)} Practice" />
        </label>
        <label class="field">Boss Challenge Mode (Optional)
          <select id="arBoss">
            <option value="">Regular PYQ Practice</option>
            ${BOSS_TYPES.map((b) => `<option>${esc(b)}</option>`).join('')}
          </select>
        </label>
      </div>

      <div class="grid-4 mb-2">
        <label class="field">Total Questions<input type="number" id="arTotalQ" min="1" max="200" value="15" /></label>
        <label class="field">Batch Size (default 15)<input type="number" id="arBatch" min="1" max="50" value="${state.settings.defaultBatchSize || 15}" /></label>
        <label class="field">Timer Mode
          <select id="arMode">
            <option value="countdown">Countdown (Target + Overtime)</option>
            <option value="stopwatch">Stopwatch (Count Up)</option>
          </select>
        </label>
        <label class="field">Countdown Target (sec)<input type="number" id="arTarget" min="15" max="900" value="${state.settings.defaultCountdownSec || 120}" /></label>
      </div>

      <button class="btn btn-lg" id="startArenaBtn">▶ Start Practice Session</button>
    </section>

    <section class="panel">
      <h3>Recent Sessions & Safe Result Correction</h3>
      ${recentEx.length ? recentEx.map((ex) => {
        const c = ex.questions.filter((q) => q.result === 'correct').length;
        const inc = ex.questions.filter((q) => q.result === 'incorrect').length;
        const sk = ex.questions.filter((q) => q.result === 'unattempted').length;
        const att = c + inc;
        const acc = att ? Math.round((c / att) * 100) : 0;
        const score = (4 * c) - inc;
        const totTime = ex.questions.reduce((s, q) => s + (q.solveSec || 0), 0);
        return `
          <details style="margin-top:10px;background:var(--panel-2);padding:12px;border-radius:10px;border:1px solid var(--border)">
            <summary style="cursor:pointer">
              <strong>${esc(ex.name)}</strong> · ${esc(getChapter(ex.chapterId).name)} ·
              <span class="badge must">${acc}% acc</span>
              <span class="badge">Score: ${score}</span>
              <span class="muted small">(${c}C / ${inc}W / ${sk}S · ${fmtTime(totTime)})</span>
            </summary>
            <div class="table-wrap mt-1">
              <table>
                <thead><tr><th>Q#</th><th>Result</th><th>Time</th><th>Overtime</th><th>Correct Result</th></tr></thead>
                <tbody>
                  ${ex.questions.map((q, qi) => `
                    <tr>
                      <td>Q${q.qNum}</td>
                      <td><strong>${q.result}</strong> ${q.editHistory?.length ? '<span class="badge warn">Edited</span>' : ''}</td>
                      <td>${fmtTime(q.solveSec)}</td>
                      <td>${q.overtimeSec ? '+' + fmtTime(q.overtimeSec) : '—'}</td>
                      <td>
                        <select data-edit-ex="${ex.id}" data-edit-qi="${qi}" style="width:auto;padding:4px 8px;font-size:12px">
                          <option value="correct" ${q.result === 'correct' ? 'selected' : ''}>correct</option>
                          <option value="incorrect" ${q.result === 'incorrect' ? 'selected' : ''}>incorrect</option>
                          <option value="unattempted" ${q.result === 'unattempted' ? 'selected' : ''}>unattempted</option>
                        </select>
                      </td>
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

  el.querySelector('#startArenaBtn').onclick = () => {
    const totalQ = Math.max(1, +el.querySelector('#arTotalQ').value || 15);
    const batchSize = Math.max(1, +el.querySelector('#arBatch').value || 15);
    const targetSec = Math.max(15, +el.querySelector('#arTarget').value || 120);
    activeSession = {
      id: uid('ex'),
      chapterId: ch.id,
      subject: ch.subject,
      source: el.querySelector('#arSource').value,
      name: el.querySelector('#arName').value.trim() || `${ch.name} Practice`,
      bossType: el.querySelector('#arBoss').value || null,
      totalQ,
      batchSize,
      mode: el.querySelector('#arMode').value,
      targetSec,
      createdAt: new Date().toISOString(),
      finishedAt: null,
      questions: []
    };
    startQuestionTimer();
    renderArena(el);
  };

  el.querySelectorAll('[data-edit-ex]').forEach((sel) => {
    sel.onchange = async () => {
      const ex = state.exercises.find((x) => x.id === sel.dataset.editEx);
      if (!ex) return;
      const q = ex.questions[+sel.dataset.editQi];
      if (!q || q.result === sel.value) return;
      q.editHistory = q.editHistory || [];
      q.editHistory.push({ from: q.result, to: sel.value, at: new Date().toISOString() });
      q.result = sel.value;
      await commitState();
      showToast(`Updated Q${q.qNum} safely (edit history preserved).`);
      renderArena(el);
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
  const att = c + inc;
  const acc = att ? Math.round((c / att) * 100) : 0;
  const totTime = activeSession.questions.reduce((s, q) => s + (q.solveSec || 0), 0);

  awardXpOnce(`ex-${activeSession.id}`, Math.max(5, c * 2 + inc), `${activeSession.name} (${acc}% acc)`);
  logActivity('practice', `${activeSession.name}: ${c}/${activeSession.questions.length} (${acc}% acc)`, activeSession.chapterId);

  if (activeSession.bossType) {
    state.bosses.push({
      id: uid('boss'),
      chapterId: activeSession.chapterId,
      subject: activeSession.subject,
      type: activeSession.bossType,
      totalQ: activeSession.questions.length,
      correct: c,
      incorrect: inc,
      unattempted: sk,
      accuracy: acc,
      timeSec: totTime,
      dateIso: new Date().toISOString(),
      exerciseId: activeSession.id
    });
    if (acc >= 80) {
      awardXpOnce(`boss-win-${activeSession.id}`, 30, `${activeSession.bossType} Cleared!`);
    }
    logActivity('boss', `${activeSession.bossType}: ${acc}%`, activeSession.chapterId);
  }

  // Suggest next spaced revision automatically if not yet scheduled
  if (!state.revisions[activeSession.chapterId]?.nextDate) {
    state.revisions[activeSession.chapterId] = {
      nextDate: addDaysKey(acc >= 75 ? 4 : 2),
      history: []
    };
  }

  activeSession = null;
  await commitState();
}

// --- 5. CHAPTER STUDY ---
function renderChapterStudy(el) {
  const ch = getChapter(state.activeChapterId);
  const m = computeChapterMetrics(ch.id);

  el.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <div>
          <h2>Chapter Study — ${esc(ch.name)}</h2>
          <div class="muted small">Auto-aggregated from Lecture, PYQ & Boss Arena, and Revisions. Zero manual duplication.</div>
        </div>
        <span class="badge must">${esc(m.status)}</span>
      </div>

      <div class="grid-4 mb-2">
        <div class="stat-card"><div class="label">Lecture Progress</div><div class="val">${m.lecPct}%</div><div class="sub">${fmtTime(m.lecDone)} / ${fmtTime(m.lecTotal)}</div></div>
        <div class="stat-card"><div class="label">Practice Volume</div><div class="val">${m.totalQ} Qs</div><div class="sub">${m.correct}C · ${m.incorrect}W · ${m.unattempted}S</div></div>
        <div class="stat-card"><div class="label">Attempt Accuracy</div><div class="val">${m.accuracy === null ? '—' : m.accuracy + '%'}</div><div class="sub">Avg ${fmtTime(m.avgSec)}/Q</div></div>
        <div class="stat-card"><div class="label">Best Boss Score</div><div class="val">${m.bestBoss === null ? '—' : m.bestBoss + '%'}</div><div class="sub">${m.revCount} revisions done</div></div>
      </div>

      <div class="grid-2">
        <div class="stat-card">
          <div class="label">Mastery Criteria (Explainable)</div>
          <ul class="small mt-1" style="padding-left:18px;margin-bottom:0">
            <li>Lecture completion alone <strong>never</strong> grants Mastered.</li>
            <li><strong>Practising:</strong> ≥ 10 questions recorded</li>
            <li><strong>Improving:</strong> ≥ 20 questions & ≥ 60% accuracy</li>
            <li><strong>Near Mastery:</strong> ≥ 30 questions, ≥ 75% acc, ≥ 70% Boss</li>
            <li><strong>Mastered:</strong> ≥ 40 questions, ≥ 80% acc, ≥ 80% Boss, ≥ 1 revision</li>
          </ul>
        </div>

        <div class="stat-card">
          <div class="label">Self-Assessment vs Evidence</div>
          <div class="row mt-1 mb-1">
            <span class="small muted">Confidence Rating:</span>
            ${[1, 2, 3, 4, 5].map((n) => `
              <button class="btn btn-sm ${m.confidence === n ? '' : 'btn-secondary'}" data-set-conf="${n}">${n}</button>
            `).join('')}
          </div>
          ${m.confMismatch ? `<div class="badge warn mt-1">${esc(m.confMismatch)}</div>` : '<div class="small muted mt-1">Confidence aligns with recorded performance.</div>'}
          ${m.weakReasons.length ? `<div class="small mt-1" style="color:var(--warn)">Signals: ${esc(m.weakReasons.join(' · '))}</div>` : ''}
        </div>
      </div>
    </section>
  `;

  el.querySelectorAll('[data-set-conf]').forEach((b) => {
    b.onclick = () => {
      state.chapterMeta[ch.id] = { ...(state.chapterMeta[ch.id] || {}), confidence: +b.dataset.setConf };
      commitState();
      renderChapterStudy(el);
    };
  });
}

// --- 6. REVISION ARENA ---
function renderRevisionArena(el) {
  const tk = todayKey();
  const scheduled = SYLLABUS_CHAPTERS
    .filter((c) => c.syllabusStatus === 'Current' && state.revisions[c.id]?.nextDate)
    .sort((a, b) => state.revisions[a.id].nextDate.localeCompare(state.revisions[b.id].nextDate));
  const openMistakes = state.mistakes.filter((m) => m.status !== 'resolved');
  const openReview = state.reviewLater.filter((r) => !r.done);

  el.innerHTML = `
    <div class="grid-2">
      <section class="panel">
        <div class="panel-header">
          <h3>Spaced Revision Schedule</h3>
          <button class="btn btn-sm" id="scheduleActiveRevBtn">+ Schedule Active Chapter</button>
        </div>
        ${scheduled.length ? scheduled.map((c) => {
          const rev = state.revisions[c.id];
          const overdue = rev.nextDate < tk;
          const dueToday = rev.nextDate === tk;
          return `
            <div class="row space-between" style="padding:10px;background:var(--panel-2);border-radius:10px;margin-bottom:8px;border:1px solid var(--border)">
              <div>
                <strong>${esc(c.name)}</strong> <span class="badge ${overdue ? 'deleted' : dueToday ? 'warn' : ''}">${overdue ? 'Overdue' : dueToday ? 'Due Today' : rev.nextDate}</span>
                <div class="small muted">${rev.history?.length || 0} completed revisions</div>
              </div>
              <div class="row">
                <input type="date" value="${rev.nextDate}" data-rev-date="${c.id}" style="width:auto;padding:5px 7px;font-size:12px" />
                <button class="btn btn-success btn-sm" data-rev-done="${c.id}">✓ Done</button>
              </div>
            </div>
          `;
        }).join('') : '<p class="muted small">No revisions scheduled yet. Finish a practice session or click "+ Schedule Active Chapter".</p>'}
      </section>

      <section class="panel">
        <h3>Review Later Queue (${openReview.length})</h3>
        <div class="mt-1">
          ${openReview.length ? openReview.map((r) => `
            <div class="row space-between" style="padding:9px 10px;background:var(--panel-2);border-radius:10px;margin-bottom:7px;border:1px solid var(--border)">
              <div class="small">
                <strong>${esc(getChapter(r.chapterId).name)}</strong> · ${esc(r.exerciseName)} Q${r.qNum}
              </div>
              <button class="btn btn-success btn-sm" data-rl-done="${r.id}">✓ Reviewed</button>
            </div>
          `).join('') : '<p class="muted small">No bookmarked Review Later questions.</p>'}
        </div>
      </section>
    </div>

    <section class="panel">
      <h3>Mistake Notebook (${openMistakes.length} open — original attempts always preserved)</h3>
      ${openMistakes.length ? openMistakes.slice().reverse().map((m) => `
        <div style="padding:12px;background:var(--panel-2);border:1px solid var(--border);border-radius:10px;margin-top:9px">
          <div class="row space-between">
            <div>
              <strong>${esc(getChapter(m.chapterId).name)}</strong> · ${esc(m.exerciseName)} · <strong>Q${m.qNum}</strong>
              <span class="badge deleted">Original: ${esc(m.originalResult)} (${fmtTime(m.solveSec)})</span>
              ${m.reasons?.length ? `<span class="badge warn">${esc(m.reasons.join(', '))}</span>` : ''}
            </div>
            <div class="row">
              <button class="btn btn-success btn-sm" data-retry-ok="${m.id}">Retry: Correct ✓</button>
              <button class="btn btn-danger btn-sm" data-retry-no="${m.id}">Retry: Still Wrong</button>
            </div>
          </div>
          ${m.retries?.length ? `<div class="small muted mt-1">Retry history: ${m.retries.map((rt) => `${rt.result} (${new Date(rt.at).toLocaleDateString()})`).join(' → ')}</div>` : ''}
        </div>
      `).join('') : '<p class="muted small mt-1">Mistake Notebook is clear. Incorrect PYQ questions appear here automatically.</p>'}
    </section>
  `;

  el.querySelector('#scheduleActiveRevBtn').onclick = () => {
    const id = state.activeChapterId;
    state.revisions[id] = state.revisions[id] || { nextDate: addDaysKey(3), history: [] };
    if (!state.revisions[id].nextDate) state.revisions[id].nextDate = addDaysKey(3);
    commitState();
    renderRevisionArena(el);
  };

  el.querySelectorAll('[data-rev-date]').forEach((inp) => {
    inp.onchange = () => {
      state.revisions[inp.dataset.revDate].nextDate = inp.value;
      commitState();
      renderRevisionArena(el);
    };
  });

  el.querySelectorAll('[data-rev-done]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.revDone;
      const rev = state.revisions[id];
      rev.history = rev.history || [];
      rev.history.push({ dateIso: new Date().toISOString() });
      const spacing = [3, 7, 14, 21][Math.min(rev.history.length - 1, 3)];
      rev.nextDate = addDaysKey(spacing);
      awardXpOnce(`rev-${id}-${todayKey()}`, 15, `Revision completed (${getChapter(id).name})`);
      logActivity('revision', `Revised ${getChapter(id).name}`, id);
      commitState();
      renderRevisionArena(el);
    };
  });

  el.querySelectorAll('[data-rl-done]').forEach((btn) => {
    btn.onclick = () => {
      const item = state.reviewLater.find((r) => r.id === btn.dataset.rlDone);
      if (item) item.done = true;
      commitState();
      renderRevisionArena(el);
    };
  });

  const handleRetry = (id, res) => {
    const m = state.mistakes.find((x) => x.id === id);
    if (!m) return;
    m.retries = m.retries || [];
    m.retries.push({ result: res, at: new Date().toISOString() });
    if (res === 'correct') {
      m.status = 'resolved';
      awardXpOnce(`mistake-fix-${m.id}`, 8, 'Mistake resolved on retry');
      logActivity('revision', `Resolved mistake: ${m.exerciseName} Q${m.qNum}`, m.chapterId);
    }
    commitState();
    renderRevisionArena(el);
  };
  el.querySelectorAll('[data-retry-ok]').forEach((b) => { b.onclick = () => handleRetry(b.dataset.retryOk, 'correct'); });
  el.querySelectorAll('[data-retry-no]').forEach((b) => { b.onclick = () => handleRetry(b.dataset.retryNo, 'incorrect'); });
}

// --- 7. JEE MAIN MOCK TESTS ---
function renderMockTests(el) {
  const mocks = state.mockTests.slice().reverse();
  const bestScore = state.mockTests.length ? Math.max(...state.mockTests.map((m) => m.score)) : null;

  // Build simple SVG score trend
  let svgHtml = '';
  if (state.mockTests.length >= 2) {
    const pts = state.mockTests.slice(-10);
    const maxM = Math.max(...pts.map((p) => p.totalMarks || 300), 100);
    const coords = pts.map((p, i) => {
      const x = 30 + (i / (pts.length - 1)) * 500;
      const y = 130 - (Math.max(0, p.score) / maxM) * 105;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    svgHtml = `
      <svg viewBox="0 0 560 150" style="width:100%;max-height:170px;background:var(--panel-2);border-radius:10px;border:1px solid var(--border)">
        <polyline fill="none" stroke="var(--accent)" stroke-width="3" points="${coords}" />
        ${pts.map((p, i) => {
          const x = 30 + (i / (pts.length - 1)) * 500;
          const y = 130 - (Math.max(0, p.score) / maxM) * 105;
          return `<circle cx="${x}" cy="${y}" r="4.5" fill="var(--gold)" /><text x="${x}" y="${Math.max(14, y - 9)}" fill="var(--text)" font-size="11" text-anchor="middle">${p.score}</text>`;
        }).join('')}
      </svg>
    `;
  }

  el.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <div>
          <h2>JEE Main Mock Tests</h2>
          <div class="muted small">Log full or part tests with verified marking schemes. No fake percentile or rank predictions.</div>
        </div>
        ${bestScore !== null ? `<span class="badge must">Personal Best: ${bestScore}</span>` : ''}
      </div>

      <div class="grid-3 mb-2">
        <label class="field">Test Name<input type="text" id="mkName" placeholder="e.g. NTA Full Mock #1" /></label>
        <label class="field">Platform / Source<input type="text" id="mkSource" placeholder="e.g. MathonGo / Allen / NTA Abhyas" /></label>
        <label class="field">Exam Type
          <select id="mkType"><option>JEE Main Full Mock</option><option>JEE Main Part Test</option><option>JEE Advanced Mock</option></select>
        </label>
      </div>

      <div class="grid-3 mb-2">
        <label class="field">Marking Scheme (stored with test)
          <select id="mkScheme">
            ${Object.values(MARKING_SCHEMES).map((s) => `<option value="${s.id}">${esc(s.label)}</option>`).join('')}
          </select>
        </label>
        <label class="field">Total Marks<input type="number" id="mkTotal" value="300" min="1" /></label>
        <label class="field">Time Taken (minutes)<input type="number" id="mkTime" value="180" min="1" /></label>
      </div>

      <div class="grid-2 mb-2" id="mkCustomBox" hidden>
        <label class="field">Custom Correct Marks (+)<input type="number" id="mkCustomPos" value="4" step="0.5" /></label>
        <label class="field">Custom Incorrect Marks (-)<input type="number" id="mkCustomNeg" value="-1" step="0.5" /></label>
      </div>

      <div class="grid-3 mb-2">
        <div class="stat-card">
          <div class="label">Physics (C / W / U)</div>
          <div class="row mt-1">
            <input type="number" id="mkPC" min="0" value="0" placeholder="C" style="width:30%" />
            <input type="number" id="mkPW" min="0" value="0" placeholder="W" style="width:30%" />
            <input type="number" id="mkPU" min="0" value="0" placeholder="U" style="width:30%" />
          </div>
        </div>
        <div class="stat-card">
          <div class="label">Chemistry (C / W / U)</div>
          <div class="row mt-1">
            <input type="number" id="mkCC" min="0" value="0" placeholder="C" style="width:30%" />
            <input type="number" id="mkCW" min="0" value="0" placeholder="W" style="width:30%" />
            <input type="number" id="mkCU" min="0" value="0" placeholder="U" style="width:30%" />
          </div>
        </div>
        <div class="stat-card">
          <div class="label">Mathematics (C / W / U)</div>
          <div class="row mt-1">
            <input type="number" id="mkMC" min="0" value="0" placeholder="C" style="width:30%" />
            <input type="number" id="mkMW" min="0" value="0" placeholder="W" style="width:30%" />
            <input type="number" id="mkMU" min="0" value="0" placeholder="U" style="width:30%" />
          </div>
        </div>
      </div>

      <label class="field mb-2">Post-Test Analysis & Repeated Mistakes<textarea id="mkNotes" rows="2" placeholder="Which chapters cost marks? Any time-management issues?"></textarea></label>
      <button class="btn" id="saveMockBtn">Save Mock Test Result</button>
    </section>

    ${svgHtml ? `<section class="panel"><h3>Score Trend</h3><div class="mt-1">${svgHtml}</div></section>` : ''}

    <section class="panel">
      <h3>Mock Test History (${mocks.length})</h3>
      ${mocks.length ? `
        <div class="table-wrap mt-1">
          <table>
            <thead><tr><th>Date</th><th>Test</th><th>Scheme</th><th>Score</th><th>Accuracy</th><th>Phy / Chem / Math</th></tr></thead>
            <tbody>
              ${mocks.map((m) => `
                <tr>
                  <td>${new Date(m.dateIso).toLocaleDateString()}</td>
                  <td><strong>${esc(m.name)}</strong><br><span class="small muted">${esc(m.source)} · ${esc(m.examType)}</span></td>
                  <td class="small muted">+${m.pos} / ${m.neg}</td>
                  <td><strong>${m.score} / ${m.totalMarks}</strong></td>
                  <td>${m.accuracy}%</td>
                  <td class="small">${m.subjects.Physics.score} / ${m.subjects.Chemistry.score} / ${m.subjects.Mathematics.score}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : '<p class="muted small mt-1">No mock tests logged yet.</p>'}
    </section>
  `;

  const scSel = el.querySelector('#mkScheme');
  const custBox = el.querySelector('#mkCustomBox');
  scSel.onchange = () => { custBox.hidden = scSel.value !== 'custom'; };

  el.querySelector('#saveMockBtn').onclick = () => {
    const name = el.querySelector('#mkName').value.trim();
    if (!name) return showToast('Enter a mock test name.');
    const scheme = MARKING_SCHEMES[scSel.value];
    const pos = scSel.value === 'custom' ? +el.querySelector('#mkCustomPos').value : scheme.correct;
    const neg = scSel.value === 'custom' ? +el.querySelector('#mkCustomNeg').value : scheme.incorrect;

    const readSubj = (p) => {
      const c = Math.max(0, +el.querySelector(`#mk${p}C`).value || 0);
      const w = Math.max(0, +el.querySelector(`#mk${p}W`).value || 0);
      const u = Math.max(0, +el.querySelector(`#mk${p}U`).value || 0);
      return { c, w, u, score: c * pos + w * neg };
    };
    const P = readSubj('P'), C = readSubj('C'), M = readSubj('M');
    const correct = P.c + C.c + M.c;
    const incorrect = P.w + C.w + M.w;
    const unattempted = P.u + C.u + M.u;
    const att = correct + incorrect;
    const score = P.score + C.score + M.score;
    const accuracy = att ? Math.round((correct / att) * 100) : 0;

    const rec = {
      id: uid('mock'),
      name,
      source: el.querySelector('#mkSource').value.trim() || 'External',
      examType: el.querySelector('#mkType').value,
      schemeId: scSel.value,
      pos,
      neg,
      totalMarks: Math.max(1, +el.querySelector('#mkTotal').value || 300),
      timeMin: Math.max(1, +el.querySelector('#mkTime').value || 180),
      score,
      correct,
      incorrect,
      unattempted,
      accuracy,
      subjects: { Physics: P, Chemistry: C, Mathematics: M },
      notes: el.querySelector('#mkNotes').value.trim(),
      dateIso: new Date().toISOString()
    };
    state.mockTests.push(rec);
    awardXpOnce(`mock-${rec.id}`, 40, `Mock Test logged (${score}/${rec.totalMarks})`);
    logActivity('mock', `${name}: ${score}/${rec.totalMarks} (${accuracy}% acc)`);
    commitState();
    renderMockTests(el);
  };
}

// --- 8. STATISTICS & STUDY CALENDAR ---
function renderStatistics(el) {
  const allQ = state.exercises.flatMap((e) => e.questions);
  const c = allQ.filter((q) => q.result === 'correct').length;
  const inc = allQ.filter((q) => q.result === 'incorrect').length;
  const sk = allQ.filter((q) => q.result === 'unattempted').length;
  const att = c + inc;
  const acc = att ? Math.round((c / att) * 100) : 0;
  const totalLecDone = Object.values(state.lectures).reduce((s, l) => s + (l.checkpoints || []).filter((x) => x.done).reduce((a, b) => a + b.durSec, 0), 0);
  const readiness = computeReadinessEstimate();

  // Calendar calculation
  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const actByDate = {};
  for (const a of state.activityLog) {
    const k = todayKey(new Date(a.ts));
    (actByDate[k] = actByDate[k] || []).push(a);
  }
  const revByDate = {};
  for (const [cid, r] of Object.entries(state.revisions)) {
    if (r.nextDate) (revByDate[r.nextDate] = revByDate[r.nextDate] || []).push(getChapter(cid).name);
  }

  let calCells = '';
  for (let i = 0; i < firstDay; i++) calCells += `<div class="cal-cell empty"></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const dk = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const acts = actByDate[dk] || [];
    const revs = revByDate[dk] || [];
    calCells += `
      <div class="cal-cell ${dk === todayKey() ? 'today' : ''}" data-cal-day="${dk}">
        <strong>${d}</strong>
        <div class="cal-dots">
          ${acts.slice(0, 4).map(() => `<span class="cal-dot" style="background:var(--accent)"></span>`).join('')}
          ${revs.length ? `<span class="cal-dot" style="background:var(--warn)" title="Revision scheduled"></span>` : ''}
        </div>
      </div>
    `;
  }

  const selActs = actByDate[selectedCalDate] || [];
  const selRevs = revByDate[selectedCalDate] || [];

  el.innerHTML = `
    <section class="panel">
      <h2>Performance Statistics</h2>
      <div class="grid-4 mt-2">
        <div class="stat-card"><div class="label">Total Questions</div><div class="val">${allQ.length}</div><div class="sub">${c}C · ${inc}W · ${sk}S</div></div>
        <div class="stat-card"><div class="label">Overall Accuracy</div><div class="val">${att ? acc + '%' : '—'}</div><div class="sub">Attempted denominator</div></div>
        <div class="stat-card"><div class="label">Lecture Completed</div><div class="val">${fmtTime(totalLecDone)}</div><div class="sub">Verified checkpoints</div></div>
        <div class="stat-card"><div class="label">Boss & Mocks</div><div class="val">${state.bosses.length} / ${state.mockTests.length}</div><div class="sub">Bosses / Mock Tests</div></div>
      </div>
    </section>

    <div class="grid-2">
      <section class="panel">
        <h3>JEE Main Readiness Estimate: ${readiness.score}%</h3>
        <p class="small muted">Internal preparation indicator based solely on your logged evidence. Not an official JEE score, percentile, or rank prediction.</p>
        ${readiness.factors.map((f) => `
          <div class="mb-1">
            <div class="row space-between small"><span>${f.label} (${f.weight})</span><strong>${f.pct}%</strong></div>
            <div class="progress-bar"><span style="width:${f.pct}%"></span></div>
          </div>
        `).join('')}
      </section>

      <section class="panel">
        <h3>Unlockable Accent Themes & Achievements</h3>
        <div class="row mt-1 mb-2">
          ${ACCENT_THEMES.map((t) => {
            const unlocked = state.xp >= t.minXp;
            const active = state.settings.accent === t.id;
            return `<button class="btn btn-sm ${active ? '' : 'btn-secondary'}" data-accent-pick="${t.id}" ${unlocked ? '' : 'disabled'} title="${unlocked ? t.name : `Unlocks at ${t.minXp} XP`}">
              <span style="width:10px;height:10px;border-radius:50%;background:${t.swatch};display:inline-block"></span> ${t.name}
            </button>`;
          }).join('')}
        </div>
        <div class="small muted mb-1">Achievements (${state.achievements.length} unlocked):</div>
        <div class="chip-group">
          ${state.achievements.length ? state.achievements.map((a) => `<span class="badge must">🏆 ${esc(a.title)}</span>`).join('') : '<span class="small muted">Complete checkpoints, batches, and bosses to unlock achievements.</span>'}
        </div>
      </section>
    </div>

    <section class="panel">
      <div class="panel-header">
        <h3>Study Calendar — ${monthLabel}</h3>
        <div class="row">
          <button class="btn btn-secondary btn-sm" id="calPrevBtn">◀</button>
          <button class="btn btn-secondary btn-sm" id="calNextBtn">▶</button>
        </div>
      </div>
      <div class="cal-grid mb-2">
        ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="small muted" style="text-align:center">${d}</div>`).join('')}
        ${calCells}
      </div>
      <div class="stat-card">
        <div class="label">Activity on ${selectedCalDate}</div>
        ${selActs.map((a) => `<div class="small mt-1">• ${new Date(a.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} — ${esc(a.title)}</div>`).join('')}
        ${selRevs.map((r) => `<div class="small mt-1" style="color:var(--warn)">• Scheduled revision: ${esc(r)}</div>`).join('')}
        ${!selActs.length && !selRevs.length ? '<div class="small muted mt-1">No recorded activities on this date.</div>' : ''}
      </div>
    </section>

    <section class="panel">
      <h3>Backup, Restore & Fresh Start</h3>
      <p class="small muted">Export a JSON backup anytime. You can also import an older JEE Quest JSON backup safely without losing your current setup.</p>
      <div class="row mt-1">
        <button class="btn" id="exportJsonBtn">⬇ Export Backup (JSON)</button>
        <label class="btn btn-secondary" style="cursor:pointer">⬆ Restore / Import JSON<input type="file" id="importJsonInput" accept=".json" hidden /></label>
        <button class="btn btn-danger" id="resetFreshBtn">Reset Local Data (Fresh Start)</button>
      </div>
    </section>
  `;

  el.querySelectorAll('[data-accent-pick]').forEach((b) => {
    b.onclick = () => {
      state.settings.accent = b.dataset.accentPick;
      applyTheme();
      commitState();
      renderStatistics(el);
    };
  });
  el.querySelector('#calPrevBtn').onclick = () => { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } renderStatistics(el); };
  el.querySelector('#calNextBtn').onclick = () => { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } renderStatistics(el); };
  el.querySelectorAll('[data-cal-day]').forEach((cell) => {
    cell.onclick = () => { selectedCalDate = cell.dataset.calDay; renderStatistics(el); };
  });

  el.querySelector('#exportJsonBtn').onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ascend-backup-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('Backup exported.');
  };

  el.querySelector('#importJsonInput').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed.appName === 'ASCEND' || parsed.schemaVersion === 2) {
        state = { ...createFreshState(), ...parsed };
      } else {
        state = migrateLegacyJeeQuest(parsed, state);
      }
      await commitState();
      applyTheme();
      renderAll();
      showToast('Backup imported successfully.');
    } catch {
      showToast('Invalid JSON backup file.');
    }
  };

  el.querySelector('#resetFreshBtn').onclick = async () => {
    if (!confirm('Start fresh on this device? Export a backup first if you want to keep current local data.')) return;
    state = createFreshState();
    await commitState();
    applyTheme();
    renderAll();
    showToast('Fresh start initialized.');
  };
}

// ================= CLOUD MODAL & CONFLICT HANDLING =================
function renderCloudModal() {
  const body = document.getElementById('cloudModalBody');
  const cfg = syncManager.getConfig();
  const user = syncManager.user;

  body.innerHTML = `
    <div class="stat-card mb-2">
      <div class="label">Connection Status</div>
      <div style="font-weight:700;margin:4px 0">${user ? `Signed in as ${esc(user.email)}` : 'Not signed in (Local Offline Mode)'}</div>
      <div class="small muted">Status: ${esc(syncManager.status)} ${syncManager.lastError ? '· ' + esc(syncManager.lastError) : ''}</div>
    </div>

    ${user ? `
      <div class="row mb-2">
        <button class="btn" id="cloudSyncNowBtn" style="flex:1">🔄 Sync Now</button>
        <button class="btn btn-danger" id="cloudSignOutBtn">Sign Out</button>
      </div>
    ` : `
      <button class="btn btn-lg mb-2" id="cloudGoogleLoginBtn" style="width:100%">Continue with Google</button>
    `}

    <details ${!cfg.supabaseAnonKey ? 'open' : ''}>
      <summary class="small" style="cursor:pointer;font-weight:600">Supabase Project Connection (One-Time Setup)</summary>
      <div class="mt-1">
        <label class="field mb-1">Supabase Project URL
          <input type="text" id="cfgSupaUrl" value="${esc(cfg.supabaseUrl)}" placeholder="https://lggghsqmapwojtkgxcrl.supabase.co" />
        </label>
        <label class="field mb-1">Public Anon / Publishable Key (NEVER paste service_role secret)
          <input type="password" id="cfgSupaKey" value="${esc(cfg.supabaseAnonKey)}" placeholder="eyJhbGciOi..." />
        </label>
        <button class="btn btn-secondary btn-sm mt-1" id="saveCloudCfgBtn">Save Cloud Settings</button>
      </div>
    </details>
    <p class="small muted mt-2">
      Your data is saved to your private <code>public.jee_quest_progress</code> row with Row Level Security. A lightweight local IndexedDB copy keeps your timer and answers safe if your internet drops.
    </p>
  `;

  body.querySelector('#saveCloudCfgBtn').onclick = async () => {
    try {
      await syncManager.saveConfigAndReconnect(
        body.querySelector('#cfgSupaUrl').value,
        body.querySelector('#cfgSupaKey').value,
        state
      );
      showToast('Cloud settings saved.');
      renderCloudModal();
    } catch (e) {
      showToast(e.message);
    }
  };

  const loginBtn = body.querySelector('#cloudGoogleLoginBtn');
  if (loginBtn) {
    loginBtn.onclick = async () => {
      try {
        await syncManager.signInWithGoogle();
      } catch (e) {
        showToast(e.message || 'Sign-in failed. Check Supabase Redirect URLs.');
      }
    };
  }
  const syncNowBtn = body.querySelector('#cloudSyncNowBtn');
  if (syncNowBtn) syncNowBtn.onclick = () => syncManager.syncNow(state);
  const signOutBtn = body.querySelector('#cloudSignOutBtn');
  if (signOutBtn) signOutBtn.onclick = () => syncManager.signOut();
}

function showConflictModal(localSt, remoteSt) {
  const modal = document.getElementById('conflictModal');
  document.getElementById('conflictDetails').innerHTML = `
    <div class="small"><strong>This Device:</strong> ${localSt.xp || 0} XP · ${localSt.exercises?.length || 0} sessions · Updated ${new Date(localSt.updatedAt || 0).toLocaleString()}</div>
    <div class="small mt-1"><strong>Cloud Account:</strong> ${remoteSt.xp || 0} XP · ${remoteSt.exercises?.length || 0} sessions · Updated ${new Date(remoteSt.updatedAt || 0).toLocaleString()}</div>
  `;
  modal.hidden = false;
}

// ================= BOOTSTRAP =================
async function init() {
  state = await loadLocalState();
  applyTheme();
  renderAll();

  // Register Service Worker for offline PWA support
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // PWA Install Prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = document.getElementById('installPwaBtn');
    if (btn) btn.hidden = false;
  });

  document.getElementById('installPwaBtn').onclick = async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    document.getElementById('installPwaBtn').hidden = true;
  };

  // Navigation listeners
  document.querySelectorAll('[data-view]').forEach((b) => {
    b.onclick = () => setView(b.dataset.view);
  });
  document.getElementById('mobileMoreBtn').onclick = () => {
    const s = document.getElementById('mobileMoreSheet');
    s.hidden = !s.hidden;
  };

  // Theme toggles
  const toggleTheme = () => {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    commitState();
  };
  document.getElementById('themeToggleBtn').onclick = toggleTheme;
  document.getElementById('mobileThemeBtn').onclick = () => { toggleTheme(); document.getElementById('mobileMoreSheet').hidden = true; };

  // Cloud modal listeners
  const openCloud = () => {
    document.getElementById('mobileMoreSheet').hidden = true;
    renderCloudModal();
    document.getElementById('cloudModal').hidden = false;
  };
  document.getElementById('openCloudModalBtn').onclick = openCloud;
  document.getElementById('topCloudBtn').onclick = openCloud;
  document.getElementById('mobileCloudBtn').onclick = openCloud;
  document.getElementById('closeCloudModalBtn').onclick = () => { document.getElementById('cloudModal').hidden = true; };

  // Conflict modal listeners
  document.getElementById('keepCloudBtn').onclick = async () => {
    if (!pendingConflict) return;
    state = { ...createFreshState(), ...pendingConflict.remoteSt };
    await saveLocalState(state);
    pendingConflict = null;
    document.getElementById('conflictModal').hidden = true;
    applyTheme();
    renderAll();
    syncManager.setStatus('synced', 'Loaded cloud data');
  };
  document.getElementById('keepLocalBtn').onclick = async () => {
    if (!pendingConflict) return;
    pendingConflict = null;
    document.getElementById('conflictModal').hidden = true;
    await syncManager.pushState(state);
  };

  // Auto-sync when internet reconnects
  window.addEventListener('online', () => {
    syncManager.syncNow(state);
    showToast('Back online — syncing with cloud.');
  });
  window.addEventListener('offline', () => {
    syncManager.setStatus('pending', 'Offline — changes saved locally');
  });

  // Initialize Supabase cloud sync
  await syncManager.init(state);
}

init();
