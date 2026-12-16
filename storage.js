// SOPAN v12 Persistent Local Store (IndexedDB + localStorage + Legacy Migration + Undo Snapshots + 3-Way Offline Merge)

import { getStarterChaptersForExam, buildDefaultExamPattern } from './data.js?v=12';

const DB_NAME = 'sopan_study_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const STATE_KEY = 'sopan_state_v12';
const LOCAL_UNDO_KEY = 'sopan_local_undo_v12';
const SYNC_BASE_KEY = 'sopan_sync_base_v12';
const FOCUS_RUNTIME_KEY = 'sopan_focus_runtime_v12';

function clone(val) {
  try { return structuredClone(val); }
  catch { return JSON.parse(JSON.stringify(val)); }
}

export function createFreshState() {
  return {
    schemaVersion: 12,
    appName: 'SOPAN',
    updatedAt: new Date().toISOString(),
    profile: {
      name: '',
      avatarPhoto: '',
      examId: 'jee-main',
      examName: 'JEE Main',
      stageLabel: 'Dropper',
      attemptLabel: 'Jan 2027',
      prepEndDate: '2027-01-10',
      targetDate: '2027-01-20',
      subjects: ['Physics', 'Chemistry', 'Mathematics'],
      examPattern: buildDefaultExamPattern('jee-main', ['Physics', 'Chemistry', 'Mathematics']),
      state: 'Tripura',
      district: 'North Tripura',
      bio: 'Consistent daily execution.',
      onboarded: false
    },
    xp: 500,        // Competitive Elo rating (scales to 15,000+ Legend 3)
    playerXp: 0,    // Cumulative RPG Player Level XP (drives Level 1, 2, 3...)
    coins: 100,
    awardedXpIds: {},
    customChapters: [],
    activeChapterId: 'p1-phy-units',
    activeStep: 0,
    chapterStartedAt: {},
    chapterSnoozedUntil: {},
    chapterSteps: {
      'p1-phy-mathtools': { steps: [true, true, true, true, true, true, true], completed: true, updatedAt: '2026-11-30T00:00:00.000Z' },
      'p1-math-basic':    { steps: [true, true, true, true, true, true, true], completed: true, updatedAt: '2026-11-30T00:00:00.000Z' }
    },
    lectures: {},
    lectureUndoLog: [], // [{ id, chapterId, secDelta, eloDelta, coinDelta, lvlXpDelta, prevHalf, prevFull, prevStep2, ts }]
    exercises: [],
    mistakes: [],
    revisions: {},      // { [chId]: { nextDate, stability, difficulty, reps, lapses, lastReviewedAt, history: [] } }
    mockTests: [],
    focusSessions: [],
    bounties: {},
    dailyLogin: {
      lastClaimDate: '',
      dayCount: 0
    },
    activeBoosters: {
      coin2x: false,
      elo15x: false,
      lvlXp2x: false,
      bountyDouble: false,
      mock2x: false,
      mockCoin2x: false
    },
    notifications: [],
    store: {
      owned: ['cr-1', 'bn-1', 'fr-1', 'tl-1', 'sd-1'],
      equippedCrest: 'cr-1',
      equippedBanner: 'bn-1',
      equippedFrame: 'fr-1',
      equippedTitle: 'Initiate',
      equippedSound: 'Crystal Glass'
    },
    activityLog: [],
    streakMeta: {
      claimedMilestones: [],
      lastOpenDate: '',
      comebackClaimedDate: ''
    },
    settings: {
      theme: 'light', // Fresh White & Sky Blue primary theme ('light' | 'dark')
      soundEnabled: true,
      defaultBatchSize: 15,
      defaultCountdownSec: 144
    }
  };
}

export function getChaptersForState(st) {
  const base = getStarterChaptersForExam(st.profile?.examId || 'jee-main', st.profile?.subjects || []);
  const custom = Array.isArray(st.customChapters) ? st.customChapters : [];
  return [...base, ...custom];
}

function openDB(name = DB_NAME) {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(name, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function sanitizeBanner(val) {
  return (typeof val === 'string' && /^bn-(1[0-4]|[1-9])$/.test(val)) ? val : 'bn-1';
}
function sanitizeFrame(val) {
  return (typeof val === 'string' && /^fr-(1[0-2]|[1-9])$/.test(val)) ? val : 'fr-1';
}
function sanitizeCrest(val) {
  return (typeof val === 'string' && /^cr-(1[0-4]|[1-9])$/.test(val)) ? val : 'cr-1';
}

export function mergeWithDefaults(val = {}) {
  const base = createFreshState();
  const prof = { ...base.profile, ...(val.profile || {}) };
  if (!prof.name && prof.nickname && prof.nickname !== 'Aspirant') prof.name = prof.nickname;
  if (typeof val.onboarded === 'boolean' && !val.profile?.onboarded) prof.onboarded = val.onboarded;
  if (!prof.prepEndDate && prof.targetDate) {
    const d = new Date(`${prof.targetDate}T00:00:00`);
    d.setDate(d.getDate() - 10);
    prof.prepEndDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  const defPat = buildDefaultExamPattern(prof.examId, prof.subjects);
  prof.examPattern = {
    ...defPat,
    ...(prof.examPattern || {}),
    perSubjectQ: { ...defPat.perSubjectQ, ...(prof.examPattern?.perSubjectQ || {}) }
  };

  const stStore = { ...base.store, ...(val.store || {}) };
  stStore.equippedBanner = sanitizeBanner(stStore.equippedBanner);
  stStore.equippedFrame = sanitizeFrame(stStore.equippedFrame);
  stStore.equippedCrest = sanitizeCrest(stStore.equippedCrest);
  if (!Array.isArray(stStore.owned)) stStore.owned = [...base.store.owned];
  for (const freeId of base.store.owned) {
    if (!stStore.owned.includes(freeId)) stStore.owned.push(freeId);
  }

  // Estimate initial playerXp for migrated users who already had activity/Elo
  let migratedPlayerXp = Number(val.playerXp);
  if (!Number.isFinite(migratedPlayerXp)) {
    const acts = Array.isArray(val.activityLog) ? val.activityLog.length : 0;
    const prevElo = Number(val.xp || 500);
    migratedPlayerXp = Math.max(0, acts * 18 + Math.max(0, prevElo - 500));
  }

  return {
    ...base,
    ...val,
    schemaVersion: 12,
    appName: 'SOPAN',
    xp: Math.max(100, Number(val.xp ?? base.xp)),
    playerXp: Math.max(0, Math.floor(migratedPlayerXp)),
    coins: Math.max(0, Number(val.coins ?? base.coins)),
    profile: prof,
    chapterSteps: { ...base.chapterSteps, ...(val.chapterSteps || {}) },
    chapterStartedAt: { ...(val.chapterStartedAt || {}) },
    chapterSnoozedUntil: { ...(val.chapterSnoozedUntil || {}) },
    customChapters: Array.isArray(val.customChapters) ? val.customChapters : [],
    lectures: { ...(val.lectures || {}) },
    lectureUndoLog: Array.isArray(val.lectureUndoLog) ? val.lectureUndoLog.slice(-25) : [],
    exercises: Array.isArray(val.exercises) ? val.exercises : [],
    mistakes: Array.isArray(val.mistakes) ? val.mistakes : [],
    revisions: { ...(val.revisions || {}) },
    mockTests: Array.isArray(val.mockTests) ? val.mockTests : [],
    focusSessions: Array.isArray(val.focusSessions) ? val.focusSessions : [],
    bounties: { ...(val.bounties || {}) },
    dailyLogin: { ...base.dailyLogin, ...(val.dailyLogin || {}) },
    activeBoosters: { ...base.activeBoosters, ...(val.activeBoosters || {}) },
    notifications: Array.isArray(val.notifications) ? val.notifications : [],
    store: stStore,
    activityLog: Array.isArray(val.activityLog) ? val.activityLog : [],
    streakMeta: {
      claimedMilestones: Array.isArray(val.streakMeta?.claimedMilestones) ? val.streakMeta.claimedMilestones : [],
      lastOpenDate: val.streakMeta?.lastOpenDate || '',
      comebackClaimedDate: val.streakMeta?.comebackClaimedDate || ''
    },
    settings: { ...base.settings, ...(val.settings || {}) }
  };
}

// ===== 3-WAY CONFLICT MERGING FOR OFFLINE DEVICES =====
function tsOf(item) {
  return new Date(item?.updatedAt || item?.ts || item?.createdAt || item?.dateIso || 0).getTime();
}

function mergeArrayById(localArr = [], remoteArr = [], limit = 2000) {
  const map = new Map();
  for (const item of remoteArr || []) {
    if (!item) continue;
    const k = item.id || JSON.stringify(item);
    map.set(k, clone(item));
  }
  for (const item of localArr || []) {
    if (!item) continue;
    const k = item.id || JSON.stringify(item);
    if (!map.has(k)) {
      map.set(k, clone(item));
    } else {
      const existing = map.get(k);
      // For mistakes, resolved wins over open; otherwise newer timestamp wins
      if (existing.status && item.status && existing.status !== item.status) {
        map.set(k, existing.status === 'resolved' ? existing : clone(item));
      } else if (tsOf(item) > tsOf(existing)) {
        map.set(k, clone(item));
      }
    }
  }
  const merged = [...map.values()].sort((a, b) => tsOf(a) - tsOf(b));
  return merged.length > limit ? merged.slice(-limit) : merged;
}

export function threeWayMergeState(baseRaw, localRaw, remoteRaw) {
  const base = baseRaw ? mergeWithDefaults(baseRaw) : null;
  const local = mergeWithDefaults(localRaw || {});
  const remote = mergeWithDefaults(remoteRaw || {});

  const localTs = new Date(local.updatedAt || 0).getTime();
  const remoteTs = new Date(remote.updatedAt || 0).getTime();
  const newer = remoteTs >= localTs ? remote : local;

  // 1. Merge profile field-by-field against base
  const mergedProfile = { ...newer.profile };
  if (base?.profile) {
    for (const k of Object.keys(mergedProfile)) {
      const bStr = JSON.stringify(base.profile[k]);
      const lStr = JSON.stringify(local.profile[k]);
      const rStr = JSON.stringify(remote.profile[k]);
      if (lStr !== bStr && rStr === bStr) mergedProfile[k] = clone(local.profile[k]);
      else if (rStr !== bStr && lStr === bStr) mergedProfile[k] = clone(remote.profile[k]);
    }
  }
  if (!mergedProfile.name) mergedProfile.name = local.profile.name || remote.profile.name || '';
  if (!mergedProfile.avatarPhoto) mergedProfile.avatarPhoto = local.profile.avatarPhoto || remote.profile.avatarPhoto || '';
  mergedProfile.onboarded = Boolean(local.profile.onboarded || remote.profile.onboarded);

  // 2. Merge monotonic / delta-based numeric progress via 3-way diff against base
  let mergedXp, mergedPlayerXp, mergedCoins;
  if (base) {
    const eloDeltaL = local.xp - base.xp;
    const eloDeltaR = remote.xp - base.xp;
    mergedXp = Math.max(100, base.xp + eloDeltaL + eloDeltaR);

    const pxpDeltaL = Math.max(0, local.playerXp - base.playerXp);
    const pxpDeltaR = Math.max(0, remote.playerXp - base.playerXp);
    mergedPlayerXp = Math.max(local.playerXp, remote.playerXp, base.playerXp + pxpDeltaL + pxpDeltaR);

    const coinDeltaL = local.coins - base.coins;
    const coinDeltaR = remote.coins - base.coins;
    mergedCoins = Math.max(0, base.coins + coinDeltaL + coinDeltaR);
  } else {
    mergedXp = Math.max(local.xp, remote.xp);
    mergedPlayerXp = Math.max(local.playerXp, remote.playerXp);
    mergedCoins = Math.max(local.coins, remote.coins);
  }

  // 3. Merge chapterSteps (union of completed steps per chapter)
  const mergedChapterSteps = {};
  const chIds = new Set([...Object.keys(local.chapterSteps), ...Object.keys(remote.chapterSteps)]);
  for (const cid of chIds) {
    const ls = local.chapterSteps[cid];
    const rs = remote.chapterSteps[cid];
    if (!ls) mergedChapterSteps[cid] = clone(rs);
    else if (!rs) mergedChapterSteps[cid] = clone(ls);
    else {
      const steps = [0, 1, 2, 3, 4, 5, 6].map((i) => Boolean(ls.steps?.[i] || rs.steps?.[i]));
      mergedChapterSteps[cid] = {
        steps,
        completed: Boolean(ls.completed || rs.completed),
        updatedAt: tsOf(ls) >= tsOf(rs) ? ls.updatedAt : rs.updatedAt
      };
    }
  }

  // 4. Merge lectures per chapter (preserve max watchedSec + newer metadata, unless explicit undo lowered it locally after base)
  const mergedLectures = {};
  const lecIds = new Set([...Object.keys(local.lectures), ...Object.keys(remote.lectures)]);
  for (const cid of lecIds) {
    const ll = local.lectures[cid];
    const rl = remote.lectures[cid];
    if (!ll) mergedLectures[cid] = clone(rl);
    else if (!rl) mergedLectures[cid] = clone(ll);
    else {
      const pick = tsOf(ll) >= tsOf(rl) ? clone(ll) : clone(rl);
      pick.watchedSec = Math.max(Number(ll.watchedSec || 0), Number(rl.watchedSec || 0));
      pick.halfClaimed = Boolean(ll.halfClaimed || rl.halfClaimed);
      pick.fullClaimed = Boolean(ll.fullClaimed || rl.fullClaimed);
      pick.ytUrl = ll.ytUrl || rl.ytUrl || '';
      pick.ytId = ll.ytId || rl.ytId || '';
      mergedLectures[cid] = pick;
    }
  }

  // 5. Merge FSRS revisions per chapter (take newer lastReviewedAt / longer history)
  const mergedRevisions = {};
  const revIds = new Set([...Object.keys(local.revisions), ...Object.keys(remote.revisions)]);
  for (const cid of revIds) {
    const lr = local.revisions[cid];
    const rr = remote.revisions[cid];
    if (!lr) mergedRevisions[cid] = clone(rr);
    else if (!rr) mergedRevisions[cid] = clone(lr);
    else {
      const lRevT = new Date(lr.lastReviewedAt || 0).getTime();
      const rRevT = new Date(rr.lastReviewedAt || 0).getTime();
      const win = lRevT >= rRevT ? clone(lr) : clone(rr);
      win.history = mergeArrayById(lr.history || [], rr.history || [], 100);
      mergedRevisions[cid] = win;
    }
  }

  // 6. Merge bounties per day
  const mergedBounties = { ...clone(remote.bounties) };
  for (const [dk, arr] of Object.entries(local.bounties || {})) {
    if (!mergedBounties[dk]) mergedBounties[dk] = clone(arr);
    else {
      mergedBounties[dk] = arr.map((lb) => {
        const rb = mergedBounties[dk].find((x) => x.id === lb.id);
        return { ...lb, claimed: Boolean(lb.claimed || rb?.claimed) };
      });
    }
  }

  // 7. Merge store ownership (union of owned items, newer equipped selections)
  const ownedSet = new Set([...(local.store.owned || []), ...(remote.store.owned || [])]);
  const mergedStore = { ...clone(newer.store), owned: [...ownedSet] };

  // 8. Merge dailyLogin & streakMeta
  const mergedDailyLogin = (local.dailyLogin.lastClaimDate || '') >= (remote.dailyLogin.lastClaimDate || '')
    ? clone(local.dailyLogin) : clone(remote.dailyLogin);
  const mergedClaimedMs = [...new Set([
    ...(local.streakMeta.claimedMilestones || []),
    ...(remote.streakMeta.claimedMilestones || [])
  ])];

  return mergeWithDefaults({
    ...newer,
    updatedAt: new Date(Math.max(localTs, remoteTs, Date.now())).toISOString(),
    profile: mergedProfile,
    xp: mergedXp,
    playerXp: mergedPlayerXp,
    coins: mergedCoins,
    awardedXpIds: { ...remote.awardedXpIds, ...local.awardedXpIds },
    customChapters: mergeArrayById(local.customChapters, remote.customChapters, 400),
    chapterStartedAt: { ...remote.chapterStartedAt, ...local.chapterStartedAt },
    chapterSnoozedUntil: { ...remote.chapterSnoozedUntil, ...local.chapterSnoozedUntil },
    chapterSteps: mergedChapterSteps,
    lectures: mergedLectures,
    lectureUndoLog: local.lectureUndoLog || [],
    exercises: mergeArrayById(local.exercises, remote.exercises, 1500),
    mistakes: mergeArrayById(local.mistakes, remote.mistakes, 1500),
    revisions: mergedRevisions,
    mockTests: mergeArrayById(local.mockTests, remote.mockTests, 500),
    focusSessions: mergeArrayById(local.focusSessions, remote.focusSessions, 1500),
    bounties: mergedBounties,
    dailyLogin: mergedDailyLogin,
    notifications: mergeArrayById(local.notifications, remote.notifications, 40),
    store: mergedStore,
    activityLog: mergeArrayById(local.activityLog, remote.activityLog, 1500),
    streakMeta: {
      ...newer.streakMeta,
      claimedMilestones: mergedClaimedMs
    },
    settings: { ...remote.settings, ...local.settings }
  });
}

async function readIdbKey(dbName, key) {
  try {
    const db = await openDB(dbName);
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writeIdbKey(key, value) {
  try {
    const db = await openDB(DB_NAME);
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function loadLocalState() {
  const v12 = await readIdbKey(DB_NAME, STATE_KEY);
  if (v12 && typeof v12 === 'object') return mergeWithDefaults(v12);

  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) return mergeWithDefaults(JSON.parse(raw));
  } catch {}

  // Seamless zero-loss migration from every previous SOPAN / ASCEND version
  for (const [db, key] of [
    ['sopan_study_db', 'sopan_state_v10'],
    ['sopan_study_db', 'sopan_state_v9'],
    ['sopan_study_db', 'sopan_state_v8'],
    ['sopan_study_db', 'sopan_state_v1'],
    ['ascend_jee_db',  'ascend_state_v1']
  ]) {
    const legacy = await readIdbKey(db, key);
    if (legacy && typeof legacy === 'object') return mergeWithDefaults(legacy);
    try {
      const raw = localStorage.getItem(key);
      if (raw) return mergeWithDefaults(JSON.parse(raw));
    } catch {}
  }
  return createFreshState();
}

export async function saveLocalState(state) {
  state.updatedAt = new Date().toISOString();
  await writeIdbKey(STATE_KEY, state);
  try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch {}
}

// Local Undo Snapshot (preserves user data before local reset or overwrite)
export async function saveLocalUndoSnapshot(state) {
  const snap = clone(state);
  await writeIdbKey(LOCAL_UNDO_KEY, snap);
  try { localStorage.setItem(LOCAL_UNDO_KEY, JSON.stringify(snap)); } catch {}
}

export async function loadLocalUndoSnapshot() {
  const idb = await readIdbKey(DB_NAME, LOCAL_UNDO_KEY);
  if (idb && typeof idb === 'object') return mergeWithDefaults(idb);
  try {
    const raw = localStorage.getItem(LOCAL_UNDO_KEY);
    if (raw) return mergeWithDefaults(JSON.parse(raw));
  } catch {}
  return null;
}

// Base Sync Snapshot for 3-Way Offline Conflict Merging
export async function saveSyncBaseSnapshot(state) {
  const snap = clone(state);
  await writeIdbKey(SYNC_BASE_KEY, snap);
  try { localStorage.setItem(SYNC_BASE_KEY, JSON.stringify(snap)); } catch {}
}

export async function loadSyncBaseSnapshot() {
  const idb = await readIdbKey(DB_NAME, SYNC_BASE_KEY);
  if (idb && typeof idb === 'object') return idb;
  try {
    const raw = localStorage.getItem(SYNC_BASE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

// Persistent Focus Timer Runtime (survives screen lock / sleep / tab suspend!)
export function saveFocusRuntime(obj) {
  try {
    if (!obj) localStorage.removeItem(FOCUS_RUNTIME_KEY);
    else localStorage.setItem(FOCUS_RUNTIME_KEY, JSON.stringify(obj));
  } catch {}
}
export function loadFocusRuntime() {
  try {
    const raw = localStorage.getItem(FOCUS_RUNTIME_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function clearLocalState(keepUndo = false) {
  try {
    ['sopan_state_v12', 'sopan_state_v10', 'sopan_state_v9', 'sopan_state_v8', 'sopan_state_v1', 'ascend_state_v1', SYNC_BASE_KEY, FOCUS_RUNTIME_KEY]
      .forEach((k) => localStorage.removeItem(k));
    if (!keepUndo) localStorage.removeItem(LOCAL_UNDO_KEY);
  } catch {}
  if (!keepUndo) {
    try { indexedDB.deleteDatabase(DB_NAME); } catch {}
    try { indexedDB.deleteDatabase('ascend_jee_db'); } catch {}
  } else {
    writeIdbKey(STATE_KEY, null);
  }
}
