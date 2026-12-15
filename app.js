import {
  CAMPAIGN_START, CAMPAIGN_END, JEE_PACE_SEC_PER_Q, PIPELINE_STEPS,
  SUBJECT_ORDERS, MISTAKE_REASONS, MARKING_SCHEMES, LEAGUES, STORE_ITEMS,
  SYLLABUS_CHAPTERS, getPcmRotationQueue, generateAiPacers
} from './data.js';
import {
  createFreshState, mergeWithDefaults, loadLocalState, saveLocalState
} from './storage.js';
import { CloudSyncManager } from './sync.js';

let state = createFreshState();
let currentView = 'workspace';
let deferredInstallPrompt = null;
let pendingConflict = null;

// Live Question Practice memory
let activeSession = null;
let timerInterval = null;
let qStartMs = 0, qPausedTotalMs = 0, qPauseStartMs = 0, qIsPaused = false;
let qSelectedReasons = new Set();
let qCombo = 0;

// Lecture Watch Pulse memory
let ytPlayer = null;
let watchPulseInterval = null;
let watchPulseRunning = false;
let watchPulseAccumSec = 0;

// Standalone Focus Timer ("Regain"-style) memory
let focusInterval = null;
let focusRunning = false;
let focusElapsedSec = 0;
let focusLabel = 'Deep Study Session';

// Leaderboard UI state
let lbMetric = 'elo'; // 'elo' | 'hours'
let lbScope = 'overall'; // 'overall' | 'state' | 'district'
let lbBracketOnly = true;

// Chapter Map filters
let mapFilter = { search: '', subject: 'All', priority: 'All' };

// Momentum Handoff Banner
let momentumBanner = null;
let comebackDismissed = false;

const syncManager = new CloudSyncManager({
  onStatusChange: (status, msg) => updateSyncUI(status, msg),
  onAuthChange: () => { if (!document.getElementById('cloudModal').hidden) renderCloudModal(); },
  onRemoteState: async (remote, isLive = false) => {
    state = mergeWithDefaults(remote);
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

// ================= AUDIO & CELEBRATION MICRO-REWARDS =================
let audioCtx = null;
function playChime(type = 'tick') {
  if (state.settings?.soundEnabled === false) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const notes = type === 'triumph' ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 987.77];
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.001, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.22);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.24);
    });
  } catch {}
}

function celebrate(text = '', anchorEl = null, big = false) {
  playChime(big ? 'triumph' : 'tick');
  let x = window.innerWidth / 2, y = window.innerHeight * 0.3;
  if (anchorEl?.getBoundingClientRect) {
    const r = anchorEl.getBoundingClientRect();
    x = r.left + r.width / 2; y = r.top + r.height / 2;
  }
  const colors = ['#00e5ff', '#10f5a0', '#ffb800', '#a855f7'];
  const count = big ? 20 : 10;
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('span');
    dot.className = 'spark-dot';
    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.3;
    const dist = (big ? 62 : 34) + Math.random() * 24;
    dot.style.left = `${x}px`; dot.style.top = `${y}px`;
    dot.style.background = colors[i % colors.length];
    dot.style.setProperty('--dx', `${Math.cos(ang) * dist}px`);
    dot.style.setProperty('--dy', `${Math.sin(ang) * dist}px`);
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 700);
  }
  if (text) {
    const f = document.createElement('div');
    f.className = 'float-xp';
    f.textContent = text;
    f.style.left = `${x}px`; f.style.top = `${Math.max(44, y - 14)}px`;
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 950);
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
  const neg = sec < 0;
  const s = Math.abs(Math.floor(sec || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const base = h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return neg ? `-${base}` : base;
}
function fmtHrs(sec) {
  const hrs = (sec || 0) / 3600;
  return hrs >= 10 ? `${hrs.toFixed(1)}h` : `${hrs.toFixed(2)}h`;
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
function getChapter(id) {
  return SYLLABUS_CHAPTERS.find((c) => c.id === id) || SYLLABUS_CHAPTERS[0];
}
function getChapterStepState(chId) {
  if (!state.chapterSteps[chId]) state.chapterSteps[chId] = { steps: [false, false, false, false, false, false, false], completed: false };
  return state.chapterSteps[chId];
}
function getCampaignInfo() {
  const now = new Date();
  const start = new Date(`${CAMPAIGN_START}T00:00:00`), end = new Date(`${CAMPAIGN_END}T23:59:59`);
  const totalDays = Math.max(1, Math.round((end - start) / 86400000));
  const day = Math.min(totalDays, Math.max(1, Math.floor((now - start) / 86400000) + 1));
  const remaining = Math.max(1, Math.ceil((end - now) / 86400000));
  return { day, totalDays, remaining };
}
function getLeague(elo) {
  let cur = LEAGUES[0];
  for (const l of LEAGUES) if (elo >= l.minElo) cur = l;
  return cur;
}
function getPaceBadge(avgSec) {
  if (!avgSec || avgSec <= 0) return { label: 'No pace data', cls: '' };
  if (avgSec <= 120) return { label: `Fast (${fmtTime(avgSec)}/Q)`, cls: 'p1' };
  if (avgSec <= JEE_PACE_SEC_PER_Q) return { label: `On JEE Pace (${fmtTime(avgSec)}/Q)`, cls: 'p2' };
  if (avgSec <= 185) return { label: `Slightly Slow (${fmtTime(avgSec)}/Q)`, cls: 'p3' };
  return { label: `Slow (${fmtTime(avgSec)}/Q vs 2:24)`, cls: 'del' };
}

// High-Impact Rewards (Elo + Coins)
function grantReward(eloAmt, coinAmt, reason = '', anchorEl = null, big = false, uniqueId = null) {
  if (uniqueId && state.awardedXpIds[uniqueId]) return false;
  if (uniqueId) state.awardedXpIds[uniqueId] = new Date().toISOString();
  state.xp += eloAmt;
  state.coins += coinAmt;
  celebrate(`+${eloAmt} Elo · +${coinAmt} 🪙`, anchorEl, big);
  if (reason) showToast(`${reason} (+${eloAmt} Elo, +${coinAmt} Coins)`);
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
    celebrate('🛡️ +1 Shield!', null, true);
    showToast(`3-Day Streak Cycle Complete! +${gained} Streak Shield earned.`);
  }
}

// Total Auto-Aggregated Study Time (Lectures + Question Practice + Mocks + Manual Focus Timer)
function getStudyTimeBreakdown() {
  const lecSec = Object.values(state.lectures).reduce((s, l) => s + (l.watchedSec || 0), 0);
  const pracSec = state.exercises.reduce((s, e) => s + e.questions.reduce((qs, q) => qs + (q.solveSec || 0), 0), 0);
  const mockSec = state.mockTests.reduce((s, m) => s + ((m.timeMin || 0) * 60), 0);
  const manualSec = (state.focusSessions || []).reduce((s, f) => s + (f.sec || 0), 0) + (focusRunning ? focusElapsedSec : 0);
  return { lecSec, pracSec, mockSec, manualSec, totalSec: lecSec + pracSec + mockSec + manualSec };
}

// Smart Auto-Revision Date Calculation (uses days left + chapter accuracy & mistakes)
function calculateAutoRevisionDate(chId) {
  const camp = getCampaignInfo();
  const exs = state.exercises.filter((e) => e.chapterId === chId);
  const qs = exs.flatMap((e) => e.questions);
  const c = qs.filter((q) => q.result === 'correct').length;
  const inc = qs.filter((q) => q.result === 'incorrect').length;
  const acc = (c + inc) ? Math.round((c / (c + inc)) * 100) : 70;
  const openM = state.mistakes.filter((m) => m.chapterId === chId && m.status !== 'resolved').length;

  let days = acc >= 85 && openM <= 1 ? 6 : acc >= 70 ? 4 : 2;
  if (camp.remaining <= 10) days = Math.min(days, 2);
  else if (camp.remaining <= 20) days = Math.min(days, 3);
  return { dateKey: addDaysKey(days), days, acc, openM };
}

// Next Rotating P -> C -> M Chapter in Priority 1 (then Priority 2, etc.)
function getNextPcmChapter(excludeId = '') {
  const queue = getPcmRotationQueue();
  for (const ch of queue) {
    if (ch.id === excludeId) continue;
    const st = getChapterStepState(ch.id);
    if (!st.completed) return ch;
  }
  return queue[0];
}

function getCombinedLeaderboard() {
  const bots = generateAiPacers(state.profile.exam || 'JEE Main 2027');
  const myTime = getStudyTimeBreakdown().totalSec;
  const me = {
    id: 'me',
    name: state.profile.name || 'You',
    exam: state.profile.exam || 'JEE Main 2027',
    state: state.profile.state || 'Tripura',
    district: state.profile.district || 'North Tripura',
    elo: state.xp,
    studySec: myTime,
    isMe: true
  };
  let list = [...bots, me];
  if (lbScope === 'state') list = list.filter((x) => x.state === me.state);
  else if (lbScope === 'district') list = list.filter((x) => x.district === me.district);
  list.sort((a, b) => lbMetric === 'elo' ? b.elo - a.elo : b.studySec - a.studySec);
  return list.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

function ensureDailyBounties() {
  const tk = todayKey();
  if (!state.bounties[tk]) {
    state.bounties[tk] = [
      { id: 'b1', title: 'Complete 1 Half-Lecture or 20m Focus', rewardCoins: 40, done: false },
      { id: 'b2', title: 'Solve 15 Questions in Question Practice', rewardCoins: 60, done: false }
    ];
  }
  return state.bounties[tk];
}

async function commitState() {
  await saveLocalState(state);
  syncManager.schedulePush(state);
  renderGlobalHud();
}

// ================= GLOBAL HUD & SHELL =================
function applyTheme() {
  document.documentElement.setAttribute('data-accent', state.store?.equippedTheme || state.settings?.accent || 'cyber');
  const sBtn = document.getElementById('toggleSoundBtn');
  if (sBtn) sBtn.textContent = state.settings?.soundEnabled !== false ? '🔊 Sound' : '🔇 Muted';
}

function renderGlobalHud() {
  const ch = getChapter(state.activeChapterId);
  const subjShort = ch.subject === 'Physics' ? 'PHY' : ch.subject === 'Chemistry' ? 'CHEM' : 'MATH';
  document.getElementById('hudAvatar').textContent = state.store?.equippedAvatar || state.profile.avatar || '⚡';
  document.getElementById('hudName').textContent = state.profile.name || 'Aspirant';
  document.getElementById('hudExam').textContent = state.profile.exam || 'JEE Main 2027';
  document.getElementById('hudActiveChapter').textContent = ch.name;
  document.getElementById('hudActiveSubject').textContent = subjShort;
  document.getElementById('hudStreakVal').textContent = `${computeStreak()}d`;
  document.getElementById('hudCoinsVal').textContent = state.coins;
  document.getElementById('hudXpVal').textContent = `${state.xp} Elo`;

  // Ghost Pacer Bar
  const lb = getCombinedLeaderboard();
  const meIdx = lb.findIndex((x) => x.isMe);
  const bar = document.getElementById('ghostPacerBar');
  if (meIdx > 0) {
    const ahead = lb[meIdx - 1];
    const diffElo = Math.max(1, ahead.elo - state.xp);
    const diffMin = Math.max(1, Math.ceil((ahead.studySec - getStudyTimeBreakdown().totalSec) / 60));
    bar.innerHTML = `
      <span>🎯 <strong>Rank #${meIdx + 1}</strong> · Next Pacer: <strong>${esc(ahead.name)}</strong> (#${ahead.rank})</span>
      <span class="mono" style="color:var(--accent)">${lbMetric === 'elo' ? `${diffElo} Elo to overtake` : `${diffMin}m study to overtake`}</span>
    `;
  } else {
    bar.innerHTML = `<span>👑 <strong>Rank #1 Overall</strong> — You are leading the ${esc(state.profile.exam)} bracket!</span><span class="mono" style="color:var(--gold)">Defend #1</span>`;
  }
}

function updateSyncUI(status, msg = '') {
  const dot = document.getElementById('syncDot'), lbl = document.getElementById('syncLabel'), topBtn = document.getElementById('topCloudBtn');
  dot.className = 'sync-dot ' + (status === 'synced' ? 'synced' : status === 'pending' ? 'pending' : status === 'failed' ? 'failed' : '');
  lbl.textContent = { local: 'Saved locally', pending: 'Syncing...', synced: 'Synced', failed: 'Sync failed' }[status] || 'Saved locally';
  lbl.title = msg || lbl.textContent;
  topBtn.textContent = status === 'synced' ? '☁️' : status === 'failed' ? '⚠️' : '🔄';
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
    const st = getChapterStepState(chId);
    const firstOpen = st.steps.findIndex((x) => !x);
    state.activeStep = firstOpen === -1 ? 6 : firstOpen;
  }
  commitState();
  setView('workspace');
}

function renderView() {
  const el = document.getElementById('viewContainer');
  if (currentView === 'workspace') renderWorkspace(el);
  else if (currentView === 'chapters') renderChapterMap(el);
  else if (currentView === 'timer') renderFocusTimer(el);
  else if (currentView === 'leagues') renderLeagues(el);
  else if (currentView === 'mocks') renderMockTests(el);
  else if (currentView === 'store') renderStore(el);
  else if (currentView === 'stats') renderOverallStats(el);
}

function renderAll() {
  renderGlobalHud();
  renderView();
}

// ================= 1. ACTIVE CHAPTER WORKSPACE (7-Step Sequential Pipeline + Right Contextual Stats) =================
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
  const st = getChapterStepState(ch.id);
  const stepIdx = state.activeStep ?? 0;
  const stepDef = PIPELINE_STEPS[stepIdx];
  const camp = getCampaignInfo();
  const bounties = ensureDailyBounties();

  // Check 2-day rotation suggestion
  const startedIso = state.chapterStartedAt[ch.id] || new Date().toISOString();
  const daysOnChapter = (Date.now() - new Date(startedIso).getTime()) / 86400000;
  const show2DayBanner = daysOnChapter >= 2 && !st.completed;
  const nextPcm = getNextPcmChapter(ch.id);

  // Check returning after 1-2 missed days
  const lastOpen = state.streakMeta?.lastOpenDate;
  const missedDays = lastOpen ? Math.floor((new Date(todayKey()) - new Date(lastOpen)) / 86400000) : 0;
  const showComeback = missedDays >= 2 && !comebackDismissed;

  // Build Main Step Content (Left) & Contextual Stats (Right)
  let mainHtml = '';
  let rightStatsHtml = '';

  const exs = state.exercises.filter((e) => e.chapterId === ch.id);
  const allQ = exs.flatMap((e) => e.questions);
  const cCount = allQ.filter((q) => q.result === 'correct').length;
  const iCount = allQ.filter((q) => q.result === 'incorrect').length;
  const acc = (cCount + iCount) ? Math.round((cCount / (cCount + iCount)) * 100) : null;
  const avgSec = allQ.length ? Math.round(allQ.reduce((s, q) => s + (q.solveSec || 0), 0) / allQ.length) : 0;
  const lec = state.lectures[ch.id] || { totalSec: 3600, watchedSec: 0, speed: 1.5, mode: 'auto', ytUrl: '', ytId: '', halfClaimed: false, fullClaimed: false };
  const openMistakes = state.mistakes.filter((m) => m.chapterId === ch.id && m.status !== 'resolved');

  if (stepIdx === 0 || stepIdx === 1) {
    // Step 1: Read PYQs | Step 2: Formula Sheet & Summary
    mainHtml = `
      <div class="panel">
        <div class="panel-header">
          <div>
            <span class="badge p2">Step ${stepIdx + 1} of 7</span>
            <h2 class="mt-1">${esc(stepDef.title)} — ${esc(ch.name)}</h2>
          </div>
          ${st.steps[stepIdx] ? '<span class="badge p1">✓ Completed</span>' : ''}
        </div>
        <p class="muted">${esc(stepDef.desc)}</p>
        <div class="row mt-2">
          <button class="btn btn-lg" id="completeSimpleStepBtn">${st.steps[stepIdx] ? 'Next Step →' : `✓ Mark Complete (+50 Elo · +20 🪙)`}</button>
        </div>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Chapter Progress</div><div class="val">${st.steps.filter(Boolean).length} / 7</div><div class="sub">Steps completed</div></div>
      <div class="stat-card"><div class="label">Campaign Countdown</div><div class="val">${camp.remaining}d</div><div class="sub">Day ${camp.day} of ${camp.totalDays}</div></div>
    `;
  } else if (stepIdx === 2) {
    // Step 3: Watch Lecture (Playback-Speed-Aware Watch Pulse + Half/Full Chests + Auto/Manual)
    const lecPct = lec.totalSec > 0 ? Math.min(100, Math.round((lec.watchedSec / lec.totalSec) * 100)) : 0;
    mainHtml = `
      <div class="panel">
        <div class="panel-header">
          <div>
            <span class="badge p2">Step 3 of 7 · Watch Pulse</span>
            <h2 class="mt-1">Watch Lecture — ${esc(ch.name)}</h2>
          </div>
          <div class="row">
            <button class="btn btn-sm ${lec.mode === 'auto' ? '' : 'btn-secondary'}" id="modeAutoBtn">Auto</button>
            <button class="btn btn-sm ${lec.mode === 'manual' ? '' : 'btn-secondary'}" id="modeManualBtn">Manual</button>
          </div>
        </div>

        <div class="row mb-2">
          <input type="text" id="lecYtUrl" placeholder="Paste YouTube lecture link..." value="${esc(lec.ytUrl || '')}" style="flex:1" />
          <button class="btn btn-secondary" id="loadYtBtn">▶ Load Video</button>
        </div>

        ${lec.ytId ? `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px;margin-bottom:14px;border:1px solid var(--border);background:#000"><div id="ytPlayerMount" style="position:absolute;top:0;left:0;width:100%;height:100%"></div></div>` : ''}

        <div class="grid-3 mb-2">
          <label class="field">Lecture Duration (min)<input type="number" id="lecDurMin" min="5" max="900" value="${Math.round((lec.totalSec || 3600) / 60)}" /></label>
          <label class="field">Playback Speed
            <select id="lecSpeed">
              ${[1, 1.25, 1.5, 1.75, 2].map((sp) => `<option value="${sp}" ${(lec.speed || 1.5) === sp ? 'selected' : ''}>${sp}x Speed</option>`).join('')}
            </select>
          </label>
          <div class="field">Watch Pulse (+15 Elo / 2m)
            <button class="btn ${watchPulseRunning ? 'btn-danger' : 'btn-success'}" id="togglePulseBtn">${watchPulseRunning ? '⏸ Pause Pulse' : '▶ Start Watch Pulse'}</button>
          </div>
        </div>

        <div class="progress-bar mb-1"><span id="lecProgFill" style="width:${lecPct}%"></span></div>
        <div class="row space-between small muted mb-2">
          <span id="lecWatchLabel">Watched: ${fmtTime(lec.watchedSec)} / ${fmtTime(lec.totalSec)} (${lecPct}%)</span>
          <span>50% Chest: ${lec.halfClaimed ? '✓ Claimed' : '+75 Elo'} · 100% Chest: ${lec.fullClaimed ? '✓ Claimed' : '+150 Elo'}</span>
        </div>

        ${lec.mode === 'manual' ? `
          <div class="row mb-2">
            <button class="btn btn-secondary btn-sm" id="add15mBtn">+15m Watched</button>
            <button class="btn btn-secondary btn-sm" id="add30mBtn">+30m Watched</button>
            <button class="btn btn-gold btn-sm" id="markFullLecBtn">✓ Complete Full Lecture</button>
          </div>
        ` : ''}

        <button class="btn" id="nextFromLecBtn">Proceed to Step 4: Question Practice →</button>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Lecture Progress</div><div class="val">${lecPct}%</div><div class="sub">${fmtTime(lec.watchedSec)} watched</div></div>
      <div class="stat-card mb-1"><div class="label">Halfway Chest (50%)</div><div class="val" style="font-size:16px">${lec.halfClaimed ? '🏆 Claimed' : '🔒 Locked'}</div><div class="sub">+75 Elo · +30 🪙</div></div>
      <div class="stat-card"><div class="label">Full Lecture Chest</div><div class="val" style="font-size:16px">${lec.fullClaimed ? '🏆 Claimed' : '🔒 Locked'}</div><div class="sub">+150 Elo · +60 🪙</div></div>
    `;
  } else if (stepIdx === 3) {
    // Step 4: Question Practice (Renamed from PYQ & Boss Arena)
    if (activeSession) {
      const qNum = activeSession.questions.length + 1;
      mainHtml = `
        <div class="panel ${qCombo >= 3 ? 'flow-glow' : ''}">
          <div class="panel-header">
            <div>
              <span class="badge p2">Question Practice</span>
              ${qCombo >= 3 ? `<span class="badge p1">🔥 ${qCombo}× Flow</span>` : ''}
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
            <button class="btn btn-success btn-lg" id="markCorrectBtn">✓ Correct (+4)</button>
            <button class="btn btn-danger btn-lg" id="markIncorrectBtn">✕ Incorrect (-1)</button>
            <button class="btn btn-secondary btn-lg" id="markSkipBtn">⏭ Skip</button>
          </div>
          <div class="row mt-1" style="gap:6px">
            ${MISTAKE_REASONS.map((r) => `<button type="button" class="btn btn-sm ${qSelectedReasons.has(r) ? '' : 'btn-secondary'}" data-reason="${esc(r)}">${esc(r)}</button>`).join('')}
          </div>
        </div>
      `;
    } else {
      mainHtml = `
        <div class="panel">
          <div class="panel-header">
            <div><span class="badge p2">Step 4 of 7</span><h2 class="mt-1">Question Practice — ${esc(ch.name)}</h2></div>
          </div>
          <div class="grid-3 mb-2">
            <label class="field">Questions<input type="number" id="qpTotal" min="1" max="150" value="15" /></label>
            <label class="field">Timer Mode<select id="qpMode"><option value="countdown">Countdown</option><option value="stopwatch">Stopwatch</option></select></label>
            <label class="field">Target / Q (sec)<input type="number" id="qpTarget" min="30" max="600" value="120" /></label>
          </div>
          <div class="row">
            <button class="btn btn-lg" id="startQpBtn">▶ Start Question Practice</button>
            <button class="btn btn-secondary" id="goStep5Btn">Go to Step 5: Analyse →</button>
          </div>
        </div>
      `;
    }
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Chapter Questions</div><div class="val">${allQ.length}</div><div class="sub">${cCount}C · ${iCount}W</div></div>
      <div class="stat-card mb-1"><div class="label">Accuracy</div><div class="val">${acc === null ? '—' : acc + '%'}</div><div class="sub">Negative bleed: -${iCount}</div></div>
      <div class="stat-card"><div class="label">Reward Rate</div><div class="val" style="font-size:16px">+50 Elo</div><div class="sub">Per completed session</div></div>
    `;
  } else if (stepIdx === 4) {
    // Step 5: Analyse Questions & Answers (Post-session speed & bleed analysis)
    const pace = getPaceBadge(avgSec);
    mainHtml = `
      <div class="panel">
        <div class="panel-header">
          <div><span class="badge p2">Step 5 of 7</span><h2 class="mt-1">Analyse Questions & Answers</h2></div>
          <span class="badge ${pace.cls}">${pace.label}</span>
        </div>
        <div class="grid-3 mb-2">
          <div class="stat-card"><div class="label">Accuracy</div><div class="val">${acc === null ? '—' : acc + '%'}</div></div>
          <div class="stat-card"><div class="label">Negative Bleed</div><div class="val" style="color:var(--danger)">-${iCount}</div></div>
          <div class="stat-card"><div class="label">Avg Speed</div><div class="val">${fmtTime(avgSec)}</div></div>
        </div>
        <button class="btn btn-lg" id="completeAnalyseBtn">✓ Analysis Done (+50 Elo · +20 🪙) → Error Notebook</button>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Sessions Logged</div><div class="val">${exs.length}</div></div>
      <div class="stat-card"><div class="label">Open Mistakes</div><div class="val" style="color:var(--danger)">${openMistakes.length}</div></div>
    `;
  } else if (stepIdx === 5) {
    // Step 6: Error Notebook Log (Completing marks chapter complete!)
    mainHtml = `
      <div class="panel">
        <div class="panel-header">
          <div><span class="badge p2">Step 6 of 7</span><h2 class="mt-1">Error Notebook Log — ${esc(ch.name)}</h2></div>
          <span class="badge del">${openMistakes.length} open</span>
        </div>
        ${openMistakes.length ? openMistakes.map((m) => `
          <div class="row space-between" style="padding:10px 12px;background:var(--panel-2);border:1px solid var(--border);border-radius:10px;margin-bottom:8px">
            <div class="small"><strong>Q${m.qNum}</strong> · ${fmtTime(m.solveSec)} ${m.reasons?.length ? '· ' + esc(m.reasons.join(', ')) : ''}</div>
            <button class="btn btn-success btn-sm" data-resolve-m="${m.id}">✓ Resolved (+30 Elo)</button>
          </div>
        `).join('') : '<p class="muted small">No open errors for this chapter. You can log a manual error note or finish this step.</p>'}
        <div class="row mt-2">
          <input type="text" id="manualErrInput" placeholder="Log a mistake pattern (optional)..." style="flex:1" />
          <button class="btn btn-secondary" id="addManualErrBtn">+ Log Error</button>
        </div>
        <div class="row mt-2">
          <button class="btn btn-gold btn-lg" id="finishViaErrorBtn">✓ Complete Error Log & Finish Chapter (+120 Elo)</button>
          <button class="btn btn-secondary" id="goStep7Btn">Go to Step 7: Revision →</button>
        </div>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Open Errors</div><div class="val">${openMistakes.length}</div></div>
      <div class="stat-card"><div class="label">Next P→C→M</div><div class="val" style="font-size:15px">${esc(nextPcm.name)}</div><div class="sub">${esc(nextPcm.subject)}</div></div>
    `;
  } else {
    // Step 7: Auto-Scheduled Revision Date (Completing marks chapter complete & rotates P->C->M)
    const autoRev = calculateAutoRevisionDate(ch.id);
    const curRev = state.revisions[ch.id]?.nextDate || autoRev.dateKey;
    mainHtml = `
      <div class="panel">
        <div class="panel-header">
          <div><span class="badge p2">Step 7 of 7 · Auto-Calculated</span><h2 class="mt-1">Schedule Revision Date</h2></div>
        </div>
        <div class="stat-card mb-2">
          <div class="label">Recommended Spaced Revision</div>
          <div class="val" style="color:var(--accent)">${autoRev.dateKey} (in ${autoRev.days} days)</div>
          <div class="sub">Calculated from ${camp.remaining} campaign days left, ${autoRev.acc}% accuracy, and ${autoRev.openM} open errors.</div>
        </div>
        <div class="row mb-2">
          <label class="field" style="flex:1">Revision Date<input type="date" id="revDateInput" value="${curRev}" /></label>
        </div>
        <button class="btn btn-gold btn-lg" id="confirmRevFinishBtn">✓ Lock Revision & Load Next P→C→M Chapter (+150 Elo · +50 🪙)</button>
      </div>
    `;
    rightStatsHtml = `
      <div class="stat-card mb-1"><div class="label">Next Rotating Chapter</div><div class="val" style="font-size:16px">${esc(nextPcm.name)}</div><div class="sub">${esc(nextPcm.subject)} · ${esc(nextPcm.priority)}</div></div>
      <div class="stat-card"><div class="label">Days Left</div><div class="val">${camp.remaining}d</div></div>
    `;
  }

  el.innerHTML = `
    ${showComeback ? `
      <div class="momentum-banner">
        <div class="row space-between">
          <div>
            <strong>⚡ Welcome Back! 15-Minute Comeback Quest</strong>
            <div class="small muted">Watch 15m of a lecture or solve 5 PYQs to reignite your momentum (+100 Elo bonus).</div>
          </div>
          <button class="btn btn-sm" id="dismissComebackBtn">Let's Go</button>
        </div>
      </div>
    ` : ''}

    ${show2DayBanner ? `
      <div class="rotation-banner">
        <div class="row space-between">
          <div>
            <strong>🔄 2-Day Rotation Ready</strong>
            <div class="small muted">You've been on ${esc(ch.name)} for 2+ days. Rotate to <strong>${esc(nextPcm.name)}</strong> (${esc(nextPcm.subject)})?</div>
          </div>
          <div class="row">
            <button class="btn btn-gold btn-sm" id="rotSwitchBtn">Switch to ${esc(nextPcm.subject)}</button>
            <button class="btn btn-secondary btn-sm" id="rotStayBtn">Stay 1 More Day</button>
          </div>
        </div>
      </div>
    ` : ''}

    ${momentumBanner ? `
      <div class="momentum-banner">
        <div class="row space-between">
          <div><strong>🎉 ${esc(momentumBanner.title)}</strong><div class="small muted">${esc(momentumBanner.subtitle)}</div></div>
          <button class="btn btn-secondary btn-sm" id="dismissMomBtn">✕</button>
        </div>
      </div>
    ` : ''}

    <!-- 7-Step Sequential Pipeline Rail -->
    <div class="pipeline-rail">
      ${PIPELINE_STEPS.map((s) => `
        <button class="pipe-node ${stepIdx === s.idx ? 'active' : ''} ${st.steps[s.idx] ? 'done' : ''}" data-pipe-step="${s.idx}">
          <span class="pipe-num">${st.steps[s.idx] ? '✓' : s.idx + 1}</span>
          <span>${esc(s.short)}</span>
        </button>
      `).join('')}
    </div>

    <div class="workspace-grid">
      <div>${mainHtml}</div>

      <!-- Contextual Right-Side Stats + Daily Bounties -->
      <div>
        <div class="panel">
          <div class="panel-header"><h3>Live Step Stats</h3><span class="badge p1">${esc(ch.priority)}</span></div>
          ${rightStatsHtml}
        </div>
        <div class="panel">
          <div class="panel-header"><h3>🎯 Daily Bounties</h3><span class="small muted">Bonus 🪙</span></div>
          ${bounties.map((b) => `
            <div class="row space-between" style="padding:8px 10px;background:var(--panel-2);border-radius:8px;margin-bottom:6px;border:1px solid var(--border)">
              <span class="small" style="${b.done ? 'text-decoration:line-through;opacity:0.6' : ''}">${esc(b.title)}</span>
              <button class="btn btn-sm ${b.done ? 'btn-success' : 'btn-gold'}" data-bounty-id="${b.id}" ${b.done ? 'disabled' : ''}>${b.done ? '✓' : `+${b.rewardCoins} 🪙`}</button>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  // Bind pipeline clicks
  el.querySelectorAll('[data-pipe-step]').forEach((b) => {
    b.onclick = () => { state.activeStep = +b.dataset.pipeStep; commitState(); renderWorkspace(el); };
  });
  const disMom = el.querySelector('#dismissMomBtn');
  if (disMom) disMom.onclick = () => { momentumBanner = null; renderWorkspace(el); };
  const disCb = el.querySelector('#dismissComebackBtn');
  if (disCb) disCb.onclick = () => { comebackDismissed = true; renderWorkspace(el); };
  const rotSw = el.querySelector('#rotSwitchBtn');
  if (rotSw) rotSw.onclick = () => activateChapter(nextPcm.id, true);
  const rotSt = el.querySelector('#rotStayBtn');
  if (rotSt) rotSt.onclick = () => { state.chapterStartedAt[ch.id] = new Date().toISOString(); commitState(); renderWorkspace(el); };

  el.querySelectorAll('[data-bounty-id]').forEach((b) => {
    b.onclick = () => {
      const item = bounties.find((x) => x.id === b.dataset.bountyId);
      if (!item || item.done) return;
      item.done = true;
      grantReward(40, item.rewardCoins, 'Daily Bounty Claimed!', b, true);
      logActivity('bounty', item.title, ch.id);
      commitState(); renderWorkspace(el);
    };
  });

  // Step-specific bindings
  if (stepIdx === 0 || stepIdx === 1) {
    el.querySelector('#completeSimpleStepBtn').onclick = (e) => {
      if (!st.steps[stepIdx]) {
        st.steps[stepIdx] = true;
        grantReward(50, 20, `${stepDef.short} complete`, e.currentTarget, false, `step-${ch.id}-${stepIdx}`);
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
    el.querySelector('#lecSpeed').onchange = (e) => { lec.speed = +e.target.value; saveLec(); };
    el.querySelector('#loadYtBtn').onclick = () => {
      const raw = el.querySelector('#lecYtUrl').value.trim(), id = extractYtId(raw);
      if (!id) return showToast('Enter a valid YouTube URL.');
      lec.ytUrl = raw; lec.ytId = id; saveLec(); renderWorkspace(el);
    };

    const checkLectureChests = (anchor) => {
      const pct = lec.totalSec > 0 ? (lec.watchedSec / lec.totalSec) * 100 : 0;
      if (pct >= 50 && !lec.halfClaimed) {
        lec.halfClaimed = true;
        grantReward(75, 30, 'Half-Lecture Chest Unlocked (50%)!', anchor, true);
        logActivity('lecture', `50% Lecture Milestone — ${ch.name}`, ch.id);
      }
      if (pct >= 98 && !lec.fullClaimed) {
        lec.fullClaimed = true;
        st.steps[2] = true;
        grantReward(150, 60, 'Full Lecture Chest Unlocked (100%)!', anchor, true);
        logActivity('lecture', `Completed Lecture — ${ch.name}`, ch.id);
      }
    };

    el.querySelector('#togglePulseBtn').onclick = (e) => {
      if (watchPulseRunning) {
        clearInterval(watchPulseInterval); watchPulseRunning = false;
        renderWorkspace(el);
      } else {
        watchPulseRunning = true;
        e.currentTarget.textContent = '⏸ Pause Pulse';
        e.currentTarget.className = 'btn btn-danger';
        watchPulseInterval = setInterval(() => {
          const sp = lec.speed || 1.5;
          lec.watchedSec = Math.min(lec.totalSec, (lec.watchedSec || 0) + sp);
          watchPulseAccumSec += 1;
          if (watchPulseAccumSec >= 120) { // Every 2 real minutes
            watchPulseAccumSec = 0;
            grantReward(15, 5, `2m Watch Pulse (${sp}x)`);
            logActivity('lecture', `Watched ${ch.name}`, ch.id);
          }
          checkLectureChests(null);
          state.lectures[ch.id] = lec;
          saveLocalState(state);
          renderGlobalHud();
          const pct = Math.min(100, Math.round((lec.watchedSec / lec.totalSec) * 100));
          const fill = document.getElementById('lecProgFill');
          const lbl = document.getElementById('lecWatchLabel');
          if (fill) fill.style.width = `${pct}%`;
          if (lbl) lbl.textContent = `Watched: ${fmtTime(lec.watchedSec)} / ${fmtTime(lec.totalSec)} (${pct}%)`;
        }, 1000);
      }
    };

    const add15 = el.querySelector('#add15mBtn');
    if (add15) add15.onclick = (e) => { lec.watchedSec = Math.min(lec.totalSec, (lec.watchedSec || 0) + 900); grantReward(25, 10, '+15m Lecture Logged', e.currentTarget); checkLectureChests(e.currentTarget); saveLec(); renderWorkspace(el); };
    const add30 = el.querySelector('#add30mBtn');
    if (add30) add30.onclick = (e) => { lec.watchedSec = Math.min(lec.totalSec, (lec.watchedSec || 0) + 1800); grantReward(50, 20, '+30m Lecture Logged', e.currentTarget); checkLectureChests(e.currentTarget); saveLec(); renderWorkspace(el); };
    const fullBtn = el.querySelector('#markFullLecBtn');
    if (fullBtn) fullBtn.onclick = (e) => { lec.watchedSec = lec.totalSec; checkLectureChests(e.currentTarget); saveLec(); renderWorkspace(el); };

    el.querySelector('#nextFromLecBtn').onclick = () => { state.activeStep = 3; commitState(); renderWorkspace(el); };

    if (lec.ytId) {
      loadYtApi().then(() => {
        const mount = document.getElementById('ytPlayerMount');
        if (!mount) return;
        ytPlayer = new window.YT.Player('ytPlayerMount', { videoId: lec.ytId, playerVars: { rel: 0, modestbranding: 1 } });
      });
    }
  } else if (stepIdx === 3) {
    if (activeSession) {
      updateArenaTimerDisplay();
      el.querySelectorAll('[data-reason]').forEach((b) => { b.onclick = () => { if (qSelectedReasons.has(b.dataset.reason)) qSelectedReasons.delete(b.dataset.reason); else qSelectedReasons.add(b.dataset.reason); renderWorkspace(el); }; });
      el.querySelector('#pauseQBtn').onclick = () => {
        if (!qIsPaused) { qIsPaused = true; qPauseStartMs = Date.now(); }
        else { qIsPaused = false; qPausedTotalMs += Date.now() - qPauseStartMs; }
        renderWorkspace(el);
      };
      const recordQ = async (res, btn) => {
        const solveSec = Math.round(getActiveElapsedSec());
        if (res === 'correct') { qCombo++; celebrate('+4', btn, false); } else { qCombo = 0; }
        activeSession.questions.push({ qNum: activeSession.questions.length + 1, result: res, solveSec, reasons: [...qSelectedReasons] });
        if (res === 'incorrect') {
          state.mistakes.push({ id: uid('ms'), chapterId: ch.id, qNum: activeSession.questions.length, solveSec, reasons: [...qSelectedReasons], status: 'open', createdAt: new Date().toISOString() });
        }
        if (activeSession.questions.length >= activeSession.totalQ) { await finishQpSession(); return renderWorkspace(el); }
        startQTimer(); renderWorkspace(el);
      };
      el.querySelector('#markCorrectBtn').onclick = (e) => recordQ('correct', e.currentTarget);
      el.querySelector('#markIncorrectBtn').onclick = (e) => recordQ('incorrect', e.currentTarget);
      el.querySelector('#markSkipBtn').onclick = (e) => recordQ('unattempted', e.currentTarget);
      el.querySelector('#finishQBtn').onclick = async () => { await finishQpSession(); renderWorkspace(el); };
    } else {
      el.querySelector('#startQpBtn').onclick = () => {
        qCombo = 0;
        activeSession = {
          id: uid('ex'), chapterId: ch.id, subject: ch.subject,
          totalQ: Math.max(1, +el.querySelector('#qpTotal').value || 15),
          mode: el.querySelector('#qpMode').value,
          targetSec: Math.max(30, +el.querySelector('#qpTarget').value || 120),
          createdAt: new Date().toISOString(), questions: []
        };
        startQTimer(); renderWorkspace(el);
      };
      el.querySelector('#goStep5Btn').onclick = () => { state.activeStep = 4; commitState(); renderWorkspace(el); };
    }
  } else if (stepIdx === 4) {
    el.querySelector('#completeAnalyseBtn').onclick = (e) => {
      st.steps[4] = true;
      grantReward(50, 20, 'Analysis Complete', e.currentTarget, false, `step-${ch.id}-4`);
      logActivity('step', `Analysed Q&A — ${ch.name}`, ch.id);
      state.activeStep = 5;
      commitState(); renderWorkspace(el);
    };
  } else if (stepIdx === 5) {
    el.querySelectorAll('[data-resolve-m]').forEach((b) => {
      b.onclick = () => {
        const m = state.mistakes.find((x) => x.id === b.dataset.resolveM);
        if (m) { m.status = 'resolved'; grantReward(30, 10, 'Error Resolved', b); logActivity('revision', `Resolved error in ${ch.name}`, ch.id); commitState(); renderWorkspace(el); }
      };
    });
    el.querySelector('#addManualErrBtn').onclick = () => {
      const txt = el.querySelector('#manualErrInput').value.trim();
      if (!txt) return;
      state.mistakes.push({ id: uid('ms'), chapterId: ch.id, qNum: openMistakes.length + 1, solveSec: 0, reasons: [txt], status: 'open', createdAt: new Date().toISOString() });
      commitState(); renderWorkspace(el);
    };
    el.querySelector('#goStep7Btn').onclick = () => { state.activeStep = 6; commitState(); renderWorkspace(el); };
    el.querySelector('#finishViaErrorBtn').onclick = (e) => {
      st.steps[5] = true; st.completed = true;
      grantReward(120, 45, `${ch.name} Completed!`, e.currentTarget, true, `ch-done-${ch.id}`);
      logActivity('complete', `Completed ${ch.name}`, ch.id);
      momentumBanner = { title: `${ch.name} Completed!`, subtitle: `Auto-loaded next rotating P→C→M chapter: ${nextPcm.name}.` };
      activateChapter(nextPcm.id, true);
    };
  } else {
    el.querySelector('#confirmRevFinishBtn').onclick = (e) => {
      const dt = el.querySelector('#revDateInput').value || addDaysKey(4);
      state.revisions[ch.id] = { nextDate: dt, history: state.revisions[ch.id]?.history || [] };
      st.steps[6] = true; st.completed = true;
      grantReward(150, 50, `${ch.name} Mastered & Scheduled!`, e.currentTarget, true, `ch-revdone-${ch.id}`);
      logActivity('complete', `Scheduled revision & finished ${ch.name}`, ch.id);
      momentumBanner = { title: `${ch.name} Complete!`, subtitle: `Revision locked for ${dt}. Rotated to ${nextPcm.name}.` };
      activateChapter(nextPcm.id, true);
    };
  }
}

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
    const st = getChapterStepState(ch.id);
    st.steps[3] = true;
    grantReward(50 + activeSession.questions.length * 3, 25, `Question Practice Complete!`, null, true);
    logActivity('practice', `Practised ${activeSession.questions.length} Qs — ${ch.name}`, ch.id);
    state.activeStep = 4; // Auto-redirect to Step 5: Analyse
  }
  activeSession = null; qCombo = 0;
  await commitState();
}

// ================= 2. CHAPTER MAP (100 Chapters — Selecting hides all others) =================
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
        <div><h2>Chapter Map (100 Official Chapters)</h2><div class="small muted">Select any chapter to isolate it in your 7-step workspace.</div></div>
        <span class="badge p2">${filtered.length} shown</span>
      </div>
      <div class="grid-3 mb-2">
        <input type="text" id="mapSearch" placeholder="Search chapter..." value="${esc(mapFilter.search)}" />
        <select id="mapSubj">${['All', 'Physics', 'Chemistry', 'Mathematics'].map((s) => `<option ${mapFilter.subject === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
        <select id="mapPrio">${['All', 'Priority 1', 'Priority 2', 'Priority 3', 'Others', 'JEE Main Deleted'].map((p) => `<option ${mapFilter.priority === p ? 'selected' : ''}>${p}</option>`).join('')}</select>
      </div>
      ${filtered.map((c) => {
        const st = getChapterStepState(c.id);
        const doneCount = st.steps.filter(Boolean).length;
        const pCls = c.priority === 'Priority 1' ? 'p1' : c.priority === 'Priority 2' ? 'p2' : c.priority === 'Priority 3' ? 'p3' : c.priority === 'JEE Main Deleted' ? 'del' : '';
        return `
          <div class="chapter-row ${c.id === state.activeChapterId ? 'selected' : ''}" data-pick-ch="${c.id}">
            <div>
              <div class="row" style="gap:7px">
                <strong>${esc(c.name)}</strong>
                <span class="badge">${esc(c.subject)}</span>
                <span class="badge ${pCls}">${esc(c.priority)}</span>
                ${st.completed ? '<span class="badge p1">✓ Done</span>' : ''}
              </div>
              <div class="small muted mt-1">Pipeline: ${doneCount} / 7 steps</div>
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

// ================= 3. STANDALONE FOCUS TIMER ("Regain"-Style + Auto-Aggregated Hours) =================
function renderFocusTimer(el) {
  const brk = getStudyTimeBreakdown();
  el.innerHTML = `
    <div class="workspace-grid">
      <div class="panel" style="text-align:center">
        <span class="badge p2">Standalone Study Focus Timer</span>
        <h2 class="mt-1">Deep Focus Session</h2>
        <div id="focusTimerDisp" class="timer-display">${fmtTime(focusElapsedSec)}</div>
        <div class="row mb-2" style="justify-content:center">
          <input type="text" id="focusLabelIn" value="${esc(focusLabel)}" style="max-width:280px" placeholder="Session tag (e.g. Self Study)" />
        </div>
        <div class="row" style="justify-content:center">
          <button class="btn btn-lg ${focusRunning ? 'btn-danger' : ''}" id="toggleFocusBtn">${focusRunning ? '⏸ Pause Focus' : '▶ Start Focus Timer'}</button>
          <button class="btn btn-success btn-lg" id="saveFocusBtn" ${focusElapsedSec < 10 ? 'disabled' : ''}>✓ Log Session</button>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h3>Total Studied Hours</h3><button class="btn btn-secondary btn-sm" id="goHoursLbBtn">Hours Rank →</button></div>
        <div class="stat-card mb-1"><div class="label">Combined Total</div><div class="val" style="color:var(--accent)">${fmtHrs(brk.totalSec)}</div><div class="sub">Feeds into Hours Leaderboard</div></div>
        <div class="stat-card mb-1"><div class="label">Auto: Lectures</div><div class="val" style="font-size:18px">${fmtHrs(brk.lecSec)}</div></div>
        <div class="stat-card mb-1"><div class="label">Auto: Question Practice</div><div class="val" style="font-size:18px">${fmtHrs(brk.pracSec)}</div></div>
        <div class="stat-card mb-1"><div class="label">Auto: Mock Tests</div><div class="val" style="font-size:18px">${fmtHrs(brk.mockSec)}</div></div>
        <div class="stat-card"><div class="label">Manual Focus Timer</div><div class="val" style="font-size:18px">${fmtHrs(brk.manualSec)}</div></div>
      </div>
    </div>
  `;

  el.querySelector('#focusLabelIn').oninput = (e) => { focusLabel = e.target.value; };
  el.querySelector('#goHoursLbBtn').onclick = () => { lbMetric = 'hours'; setView('leagues'); };
  el.querySelector('#toggleFocusBtn').onclick = () => {
    if (focusRunning) {
      clearInterval(focusInterval); focusRunning = false; renderFocusTimer(el);
    } else {
      focusRunning = true;
      focusInterval = setInterval(() => {
        focusElapsedSec++;
        const d = document.getElementById('focusTimerDisp');
        if (d) d.textContent = fmtTime(focusElapsedSec);
        const sBtn = document.getElementById('saveFocusBtn');
        if (sBtn && focusElapsedSec >= 10) sBtn.disabled = false;
      }, 1000);
      renderFocusTimer(el);
    }
  };
  el.querySelector('#saveFocusBtn').onclick = (e) => {
    clearInterval(focusInterval); focusRunning = false;
    const mins = Math.max(1, Math.round(focusElapsedSec / 60));
    state.focusSessions.push({ id: uid('foc'), sec: focusElapsedSec, label: focusLabel, ts: new Date().toISOString() });
    grantReward(mins * 4, mins * 2, `Logged ${mins}m Deep Focus`, e.currentTarget, true);
    logActivity('focus', `Focus Timer: ${mins}m (${focusLabel})`);
    focusElapsedSec = 0;
    commitState(); renderFocusTimer(el);
  };
}

// ================= 4. LEAGUES & 100 MATHEMATICAL AI PACERS =================
function renderLeagues(el) {
  const lb = getCombinedLeaderboard();
  const meIdx = lb.findIndex((x) => x.isMe);
  const myLeague = getLeague(state.xp);
  const rows = lbBracketOnly && lb.length > 12
    ? lb.slice(Math.max(0, meIdx - 5), Math.min(lb.length, meIdx + 6))
    : lb;

  el.innerHTML = `
    <div class="workspace-grid">
      <div class="panel">
        <div class="panel-header">
          <div>
            <h2>🏆 ${esc(myLeague.name)}</h2>
            <div class="small muted">${esc(state.profile.exam)} · ${lb.length} competitors (${lbBracketOnly ? 'Your Bracket' : 'Full Leaderboard'})</div>
          </div>
          <div class="row">
            <button class="btn btn-sm ${lbMetric === 'elo' ? '' : 'btn-secondary'}" id="lbEloBtn">⚡ Elo Rating</button>
            <button class="btn btn-sm ${lbMetric === 'hours' ? '' : 'btn-secondary'}" id="lbHrsBtn">⏱️ Study Hours</button>
          </div>
        </div>

        <div class="row space-between mb-2">
          <div class="row">
            <button class="btn btn-sm ${lbScope === 'overall' ? '' : 'btn-secondary'}" data-lb-scope="overall">Overall</button>
            <button class="btn btn-sm ${lbScope === 'state' ? '' : 'btn-secondary'}" data-lb-scope="state">${esc(state.profile.state)}</button>
            <button class="btn btn-sm ${lbScope === 'district' ? '' : 'btn-secondary'}" data-lb-scope="district">${esc(state.profile.district)}</button>
          </div>
          <button class="btn btn-secondary btn-sm" id="toggleBracketBtn">${lbBracketOnly ? 'Show All 100' : 'Show My Bracket'}</button>
        </div>

        ${rows.map((r) => `
          <div class="lb-row ${r.isMe ? 'me' : ''} ${r.rank <= 3 ? 'top3' : ''}">
            <div class="lb-rank">#${r.rank}</div>
            <div>
              <strong>${esc(r.name)}</strong> ${r.isMe ? '<span class="badge p1">YOU</span>' : ''}
              <div class="small muted">${esc(r.district)}, ${esc(r.state)}</div>
            </div>
            <div class="mono" style="color:var(--accent);font-weight:700">${r.elo} Elo</div>
            <div class="mono small muted">${fmtHrs(r.studySec)}</div>
          </div>
        `).join('')}
      </div>

      <div class="panel">
        <h3>League Standing</h3>
        <div class="stat-card mt-1 mb-1"><div class="label">Current Rank</div><div class="val" style="color:var(--gold)">#${meIdx + 1}</div><div class="sub">Out of ${lb.length}</div></div>
        <div class="stat-card mb-1"><div class="label">Your Elo</div><div class="val">${state.xp}</div><div class="sub">${esc(myLeague.name)}</div></div>
        <div class="stat-card"><div class="label">Total Study Time</div><div class="val">${fmtHrs(getStudyTimeBreakdown().totalSec)}</div></div>
      </div>
    </div>
  `;
  el.querySelector('#lbEloBtn').onclick = () => { lbMetric = 'elo'; renderLeagues(el); renderGlobalHud(); };
  el.querySelector('#lbHrsBtn').onclick = () => { lbMetric = 'hours'; renderLeagues(el); renderGlobalHud(); };
  el.querySelector('#toggleBracketBtn').onclick = () => { lbBracketOnly = !lbBracketOnly; renderLeagues(el); };
  el.querySelectorAll('[data-lb-scope]').forEach((b) => { b.onclick = () => { lbScope = b.dataset.lbScope; renderLeagues(el); }; });
}

// ================= 5. MOCK TESTS =================
function renderMockTests(el) {
  const mocks = state.mockTests.slice().reverse();
  const best = state.mockTests.length ? Math.max(...state.mockTests.map((m) => m.score)) : null;

  el.innerHTML = `
    <div class="workspace-grid">
      <div>
        <div class="panel">
          <div class="panel-header"><h2>Mock Tests</h2>${best !== null ? `<span class="badge p1">Best: ${best}</span>` : ''}</div>
          <div class="grid-3 mb-2">
            <label class="field">Test Name<input type="text" id="mkName" placeholder="e.g. NTA Mock #1" /></label>
            <label class="field">Subject Order<select id="mkOrder">${SUBJECT_ORDERS.map((o) => `<option>${esc(o)}</option>`).join('')}</select></label>
            <label class="field">Marking<select id="mkScheme">${Object.values(MARKING_SCHEMES).map((s) => `<option value="${s.id}">${esc(s.label)}</option>`).join('')}</select></label>
          </div>
          <div class="grid-3 mb-2">
            <div class="stat-card"><div class="label">Physics (C / W)</div><div class="row mt-1"><input type="number" id="mkPC" value="0" style="width:45%" /><input type="number" id="mkPW" value="0" style="width:45%" /></div></div>
            <div class="stat-card"><div class="label">Chemistry (C / W)</div><div class="row mt-1"><input type="number" id="mkCC" value="0" style="width:45%" /><input type="number" id="mkCW" value="0" style="width:45%" /></div></div>
            <div class="stat-card"><div class="label">Maths (C / W)</div><div class="row mt-1"><input type="number" id="mkMC" value="0" style="width:45%" /><input type="number" id="mkMW" value="0" style="width:45%" /></div></div>
          </div>
          <button class="btn" id="saveMockBtn">Save Mock (+200 Elo · +80 🪙)</button>
        </div>

        <div class="panel">
          <h3>History (${mocks.length})</h3>
          ${mocks.length ? `
            <div class="table-wrap mt-1">
              <table>
                <thead><tr><th>Test</th><th>Order</th><th>Score</th><th>Bleed</th></tr></thead>
                <tbody>${mocks.map((m) => `<tr><td><strong>${esc(m.name)}</strong></td><td class="small">${esc(m.subjectOrder)}</td><td class="mono"><strong>${m.score}/300</strong></td><td><span class="badge del">-${Math.abs(m.incorrect * m.neg)}</span></td></tr>`).join('')}</tbody>
              </table>
            </div>
          ` : '<p class="small muted mt-1">No mock tests logged yet.</p>'}
        </div>
      </div>

      <div class="panel">
        <h3>Mock Stats</h3>
        <div class="stat-card mt-1 mb-1"><div class="label">Tests Taken</div><div class="val">${mocks.length}</div></div>
        <div class="stat-card"><div class="label">Personal Best</div><div class="val">${best ?? '—'}</div></div>
      </div>
    </div>
  `;

  el.querySelector('#saveMockBtn').onclick = (e) => {
    const name = el.querySelector('#mkName').value.trim();
    if (!name) return showToast('Enter a test name.');
    const sc = MARKING_SCHEMES[el.querySelector('#mkScheme').value];
    const pC = +el.querySelector('#mkPC').value || 0, pW = +el.querySelector('#mkPW').value || 0;
    const cC = +el.querySelector('#mkCC').value || 0, cW = +el.querySelector('#mkCW').value || 0;
    const mC = +el.querySelector('#mkMC').value || 0, mW = +el.querySelector('#mkMW').value || 0;
    const correct = pC + cC + mC, incorrect = pW + cW + mW;
    const score = correct * sc.correct + incorrect * sc.incorrect;
    state.mockTests.push({ id: uid('mk'), name, subjectOrder: el.querySelector('#mkOrder').value, score, correct, incorrect, neg: sc.incorrect, timeMin: 180, dateIso: new Date().toISOString() });
    grantReward(200, 80, `Mock Logged (${score}/300)`, e.currentTarget, true);
    logActivity('mock', `${name}: ${score}/300`);
    commitState(); renderMockTests(el);
  };
}

// ================= 6. AESTHETIC STORE =================
function renderStore(el) {
  el.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <div><h2>🛍️ ASCEND Store</h2><div class="small muted">Unlock themes, prestige avatars, titles, and Streak Shields.</div></div>
        <div class="row">
          <span class="badge p3 mono" style="font-size:13px">🪙 ${state.coins} Coins</span>
          <button class="btn btn-sm" id="earnCoinsBtn">⚡ Earn Coins →</button>
        </div>
      </div>

      <div class="grid-3">
        ${STORE_ITEMS.map((item) => {
          const owned = state.store.owned.includes(item.id) || item.price === 0;
          const equipped = (item.type === 'theme' && state.store.equippedTheme === item.val) ||
                           (item.type === 'avatar' && state.store.equippedAvatar === item.val) ||
                           (item.type === 'title' && state.store.equippedTitle === item.val);
          return `
            <div class="store-card">
              <div>
                <div class="store-swatch" style="background:${item.swatch}">${item.type === 'avatar' ? item.val : item.type === 'shield' ? '🛡️' : ''}</div>
                <div class="row space-between mt-1">
                  <strong>${esc(item.name)}</strong>
                  <span class="badge">${esc(item.tier)}</span>
                </div>
                <div class="small muted mt-1">${esc(item.desc)}</div>
              </div>
              <button class="btn btn-sm ${equipped ? 'btn-success' : owned ? 'btn-secondary' : 'btn-gold'}" data-store-id="${item.id}" ${equipped ? 'disabled' : ''}>
                ${equipped ? '✓ Equipped' : owned && item.type !== 'shield' ? 'Equip' : `Buy · ${item.price} 🪙`}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  el.querySelector('#earnCoinsBtn').onclick = () => setView('workspace');
  el.querySelectorAll('[data-store-id]').forEach((btn) => {
    btn.onclick = () => {
      const item = STORE_ITEMS.find((x) => x.id === btn.dataset.storeId);
      if (!item) return;
      const owned = state.store.owned.includes(item.id) || item.price === 0;
      if (!owned || item.type === 'shield') {
        if (state.coins < item.price) return showToast(`Need ${item.price - state.coins} more Coins!`);
        state.coins -= item.price;
        if (item.type === 'shield') {
          state.streakMeta.shields = Math.min(5, (state.streakMeta.shields || 0) + 1);
          celebrate('🛡️ +1 Shield', btn, true);
        } else {
          state.store.owned.push(item.id);
          celebrate('Unlocked!', btn, true);
        }
      }
      if (item.type === 'theme') state.store.equippedTheme = item.val;
      if (item.type === 'avatar') state.store.equippedAvatar = item.val;
      if (item.type === 'title') state.store.equippedTitle = item.val;
      applyTheme(); commitState(); renderStore(el);
    };
  });
}

// ================= 7. OVERALL STATISTICS (Big Standalone Area) =================
function renderOverallStats(el) {
  const allQ = state.exercises.flatMap((e) => e.questions);
  const c = allQ.filter((q) => q.result === 'correct').length, inc = allQ.filter((q) => q.result === 'incorrect').length;
  const acc = (c + inc) ? Math.round((c / (c + inc)) * 100) : 0;
  const completedCh = SYLLABUS_CHAPTERS.filter((ch) => getChapterStepState(ch.id).completed).length;
  const brk = getStudyTimeBreakdown();

  // 45-Day Campaign Heatmap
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
      <div class="panel-header"><h2>📊 Overall Performance Statistics</h2><span class="badge p1">${completedCh} / 100 Chapters Completed</span></div>
      <div class="grid-4 mb-2">
        <div class="stat-card"><div class="label">Total Study Time</div><div class="val" style="color:var(--accent)">${fmtHrs(brk.totalSec)}</div></div>
        <div class="stat-card"><div class="label">Total Questions</div><div class="val">${allQ.length}</div><div class="sub">${c}C · ${inc}W</div></div>
        <div class="stat-card"><div class="label">Overall Accuracy</div><div class="val">${(c + inc) ? acc + '%' : '—'}</div></div>
        <div class="stat-card"><div class="label">Total Negative Bleed</div><div class="val" style="color:var(--danger)">-${inc}</div></div>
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
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `ascend-backup-${todayKey()}.json`; a.click();
  };
  el.querySelector('#importJsonIn').onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try { state = mergeWithDefaults(JSON.parse(await f.text())); await commitState(); applyTheme(); renderAll(); showToast('Backup restored.'); }
    catch { showToast('Invalid JSON file.'); }
  };
}

// ================= PROFILE & FIRST-TIME ONBOARDING MODAL =================
function openProfileModal(isOnboarding = false) {
  const modal = document.getElementById('profileModal');
  const body = document.getElementById('profileModalBody');
  modal.hidden = false;
  body.innerHTML = `
    <h3>${isOnboarding ? '⚡ Welcome to ASCEND' : '👤 Edit Profile'}</h3>
    <p class="small muted">${isOnboarding ? 'Set your name, exam, and location to enter your live bracket.' : 'Update your profile corner and leaderboard bracket.'}</p>
    <label class="field mb-1">Your Name<input type="text" id="profName" value="${esc(state.profile.name)}" placeholder="e.g. Bichitra Das" /></label>
    <label class="field mb-1">Target Exam
      <select id="profExam">
        ${['JEE Main 2027', 'JEE Advanced 2027', 'NEET UG 2027', 'UPSC CSE', 'SSC GD / MTS'].map((ex) => `<option ${state.profile.exam === ex ? 'selected' : ''}>${ex}</option>`).join('')}
      </select>
    </label>
    <div class="grid-2 mb-2">
      <label class="field">State<input type="text" id="profState" value="${esc(state.profile.state)}" /></label>
      <label class="field">District<input type="text" id="profDist" value="${esc(state.profile.district)}" /></label>
    </div>
    <div class="row">
      <button class="btn" id="saveProfBtn" style="flex:1">${isOnboarding ? 'Enter ASCEND →' : 'Save Profile'}</button>
      ${!isOnboarding ? '<button class="btn btn-secondary" id="closeProfBtn">Cancel</button>' : ''}
    </div>
  `;
  const closeBtn = body.querySelector('#closeProfBtn');
  if (closeBtn) closeBtn.onclick = () => { modal.hidden = true; };
  body.querySelector('#saveProfBtn').onclick = () => {
    state.profile.name = body.querySelector('#profName').value.trim() || 'Aspirant';
    state.profile.exam = body.querySelector('#profExam').value;
    state.profile.state = body.querySelector('#profState').value.trim() || 'Tripura';
    state.profile.district = body.querySelector('#profDist').value.trim() || 'North Tripura';
    state.profile.onboarded = true;
    modal.hidden = true;
    commitState();
    renderAll();
  };
}

// ================= CLOUD MODAL =================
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
  document.getElementById('conflictDetails').innerHTML = `
    <div class="small"><strong>This Device:</strong> ${localSt.xp || 0} Elo</div>
    <div class="small mt-1"><strong>Cloud:</strong> ${remoteSt.xp || 0} Elo</div>
  `;
  document.getElementById('conflictModal').hidden = false;
}

// ================= BOOTSTRAP =================
async function init() {
  state = await loadLocalState();
  applyTheme();
  renderAll();

  if (!state.profile.onboarded && !state.profile.name) {
    openProfileModal(true);
  }
  state.streakMeta.lastOpenDate = todayKey();
  saveLocalState(state);

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstallPrompt = e; document.getElementById('installPwaBtn').hidden = false; });
  document.getElementById('installPwaBtn').onclick = async () => { if (!deferredInstallPrompt) return; deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice; deferredInstallPrompt = null; document.getElementById('installPwaBtn').hidden = true; };

  document.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => setView(b.dataset.view); });
  document.getElementById('mobileMoreBtn').onclick = () => { const s = document.getElementById('mobileMoreSheet'); s.hidden = !s.hidden; };

  // Interconnected HUD clicks
  document.getElementById('hudChapterBtn').onclick = () => setView('chapters');
  document.getElementById('hudCoinsBtn').onclick = () => setView('store');
  document.getElementById('hudXpBtn').onclick = () => setView('leagues');
  document.getElementById('hudStreakBtn').onclick = () => showToast(`🔥 ${computeStreak()}d Streak · 🛡️ ${state.streakMeta.shields || 0} Streak Shield(s)`);
  document.getElementById('sidebarProfileBtn').onclick = () => openProfileModal(false);
  document.getElementById('mobileProfileBtn').onclick = () => { document.getElementById('mobileMoreSheet').hidden = true; openProfileModal(false); };

  document.getElementById('toggleSoundBtn').onclick = () => {
    state.settings.soundEnabled = state.settings.soundEnabled === false ? true : false;
    applyTheme(); commitState();
    if (state.settings.soundEnabled) playChime('tick');
  };

  const openCloud = () => { document.getElementById('mobileMoreSheet').hidden = true; renderCloudModal(); document.getElementById('cloudModal').hidden = false; };
  document.getElementById('openCloudModalBtn').onclick = openCloud;
  document.getElementById('topCloudBtn').onclick = openCloud;
  document.getElementById('mobileCloudBtn').onclick = openCloud;
  document.getElementById('closeCloudModalBtn').onclick = () => { document.getElementById('cloudModal').hidden = true; };

  document.getElementById('keepCloudBtn').onclick = async () => {
    if (!pendingConflict) return;
    state = mergeWithDefaults(pendingConflict.remoteSt);
    await saveLocalState(state); pendingConflict = null; document.getElementById('conflictModal').hidden = true;
    applyTheme(); renderAll(); syncManager.setStatus('synced', 'Loaded cloud data');
  };
  document.getElementById('keepLocalBtn').onclick = async () => {
    if (!pendingConflict) return;
    pendingConflict = null; document.getElementById('conflictModal').hidden = true; await syncManager.pushState(state);
  };

  window.addEventListener('online', () => { syncManager.syncNow(state); showToast('Back online — syncing.'); });
  window.addEventListener('offline', () => { syncManager.setStatus('pending', 'Offline — saved locally'); });

  await syncManager.init(state);
}

init();
