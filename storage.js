// SOPAN v13 (Complete — Half 1 + Half 2) Persistent Local Store
// Zero-Loss Migration, Permanent Store Ownership (8 Categories), Resume-Last-View,
// User-Scoped 3-Way Offline Merge, Social/Quests Persistence, Local/Cloud Undo & Focus Runtime

import { getStarterChaptersForExam, buildDefaultExamPattern } from './data.js?v=14';

const DB_NAME = 'sopan_study_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const STATE_KEY = 'sopan_state_v13';
const LOCAL_UNDO_KEY = 'sopan_local_undo_v13';
const CLOUD_UNDO_FALLBACK_KEY = 'sopan_cloud_undo_v13';
const SYNC_BASE_KEY = 'sopan_sync_base_v13';
const LAST_UID_KEY = 'sopan_last_uid_v13';
const FOCUS_RUNTIME_KEY = 'sopan_focus_runtime_v13';
const LAST_VIEW_KEY = 'sopan_last_view_v13';

function clone(val) {
  try { return structuredClone(val); }
  catch { return JSON.parse(JSON.stringify(val)); }
}

export function generateReferralCode(name = '') {
  const clean = String(name || 'SPN').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) || 'SPN';
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `SOPAN-${clean}${rand}`;
}

export function createFreshState() {
  return {
    schemaVersion: 14,
    appName: 'SOPAN',
    updatedAt: new Date().toISOString(),
    lastView: 'workspace',
    profile: {
      name: '',
      collegeName: '',
      referralCode: generateReferralCode(''),
      referredBy: '',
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
    playerXp: 0,    // Cumulative RPG Player Level XP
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
    lectureUndoLog: [],
    exercises: [],
    mistakes: [],
    revisions: {},
    mockTests: [],
    focusSessions: [],
    bounties: {},        // Daily quests per dateKey
    weeklyQuests: {},    // Weekly quests per ISO weekKey
    dailyLogin: {
      lastClaimDate: '',
      dayCount: 0
    },
    social: {
      friends: [],
      challenges: [],
      coopGoals: [],
      referralsCount: 0,
      claimedReferralBonuses: 0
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
      owned: ['et-1', 'bn-1', 'cs-1', 'fr-1', 'cr-1', 'tl-1', 'sd-1'],
      equippedExamTheme: 'et-none',
      equippedBanner: 'bn-1',
      equippedCardStyle: 'cs-1',
      equippedFrame: 'fr-1',
      equippedCrest: 'cr-1',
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
      theme: 'light', // 'light' | 'dark' | 'obsidian' | 'mint' | 'indigo' | 'paper' | 'graphite'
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
  return (typeof val === 'string' && /^bn-(1[0-6]|[1-9])$/.test(val)) ? val : 'bn-1';
}
function sanitizeFrame(val) {
  return (typeof val === 'string' && /^fr-(1[0-4]|[1-9])$/.test(val)) ? val : 'fr-1';
}
function sanitizeCrest(val) {
  return (typeof val === 'string' && /^cr-(1[0-4]|[1-9])$/.test(val)) ? val : 'cr-1';
}
function sanitizeCardStyle(val) {
  return (typeof val === 'string' && /^cs-(10|[1-9])$/.test(val)) ? val : 'cs-1';
}
function sanitizeExamTheme(val) {
  return (typeof val === 'string' && /^et-[a-z0-9]+$/.test(val)) ? val : 'et-none';
}

export function mergeWithDefaults(val = {}) {
  const base = createFreshState();
  const prof = { ...base.profile, ...(val.profile || {}) };
  if (!prof.name && prof.nickname && prof.nickname !== 'Aspirant') prof.name = prof.nickname;
  if (!prof.referralCode) prof.referralCode = generateReferralCode(prof.name);
  if (typeof val.onboarded === 'boolean' && !val.profile?.onboarded) prof.onboarded = val.onboarded;
  if (prof.state === 'Delhi') prof.state = 'Delhi (NCT)';
  if (prof.state === 'Jammu & Kashmir') prof.state = 'Jammu and Kashmir';
  if (prof.state === 'All India') prof.state = 'Tripura';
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
  stStore.equippedCardStyle = sanitizeCardStyle(stStore.equippedCardStyle);
  stStore.equippedExamTheme = sanitizeExamTheme(stStore.equippedExamTheme);

  const ownedSet = new Set(Array.isArray(stStore.owned) ? stStore.owned : []);
  for (const freeId of base.store.owned) ownedSet.add(freeId);
  stStore.owned = [...ownedSet];

  let migratedPlayerXp = Number(val.playerXp);
  if (!Number.isFinite(migratedPlayerXp)) {
    const acts = Array.isArray(val.activityLog) ? val.activityLog.length : 0;
    const prevElo = Number(val.xp || 500);
    migratedPlayerXp = Math.max(0, acts * 18 + Math.max(0, prevElo - 500));
  }

  return {
    ...base,
    ...val,
    schemaVersion: 14,
    appName: 'SOPAN',
    lastView: val.lastView || base.lastView,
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
    weeklyQuests: { ...(val.weeklyQuests || {}) },
    dailyLogin: { ...base.dailyLogin, ...(val.dailyLogin || {}) },
    social: {
      ...base.social,
      ...(val.social || {}),
      friends: Array.isArray(val.social?.friends) ? val.social.friends : [],
      challenges: Array.isArray(val.social?.challenges) ? val.social.challenges : [],
      coopGoals: Array.isArray(val.social?.coopGoals) ? val.social.coopGoals : []
    },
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
      if (existing.status && item.status && existing.status !== item.status) {
        if (existing.status === 'resolved' || item.status === 'resolved') {
          map.set(k, existing.status === 'resolved' ? existing : clone(item));
        } else {
          map.set(k, tsOf(item) >= tsOf(existing) ? clone(item) : existing);
        }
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
  if (!mergedProfile.collegeName) mergedProfile.collegeName = local.profile.collegeName || remote.profile.collegeName || '';
  mergedProfile.onboarded = Boolean(local.profile.onboarded || remote.profile.onboarded);

  let mergedXp, mergedPlayerXp, mergedCoins;
  if (base) {
    mergedXp = Math.max(100, base.xp + (local.xp - base.xp) + (remote.xp - base.xp));
    mergedPlayerXp = Math.max(local.playerXp, remote.playerXp, base.playerXp + Math.max(0, local.playerXp - base.playerXp) + Math.max(0, remote.playerXp - base.playerXp));
    mergedCoins = Math.max(0, base.coins + (local.coins - base.coins) + (remote.coins - base.coins));
  } else {
    mergedXp = Math.max(local.xp, remote.xp);
    mergedPlayerXp = Math.max(local.playerXp, remote.playerXp);
    mergedCoins = Math.max(local.coins, remote.coins);
  }

  const mergedChapterSteps = {};
  const chIds = new Set([...Object.keys(local.chapterSteps), ...Object.keys(remote.chapterSteps)]);
  for (const cid of chIds) {
    const ls = local.chapterSteps[cid], rs = remote.chapterSteps[cid];
    if (!ls) mergedChapterSteps[cid] = clone(rs);
    else if (!rs) mergedChapterSteps[cid] = clone(ls);
    else {
      const steps = [0, 1, 2, 3, 4, 5, 6].map((i) => Boolean(ls.steps?.[i] || rs.steps?.[i]));
      mergedChapterSteps[cid] = { steps, completed: Boolean(ls.completed || rs.completed), updatedAt: tsOf(ls) >= tsOf(rs) ? ls.updatedAt : rs.updatedAt };
    }
  }

  const mergedLectures = {};
  const lecIds = new Set([...Object.keys(local.lectures), ...Object.keys(remote.lectures)]);
  for (const cid of lecIds) {
    const ll = local.lectures[cid], rl = remote.lectures[cid];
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

  const mergedRevisions = {};
  const revIds = new Set([...Object.keys(local.revisions), ...Object.keys(remote.revisions)]);
  for (const cid of revIds) {
    const lr = local.revisions[cid], rr = remote.revisions[cid];
    if (!lr) mergedRevisions[cid] = clone(rr);
    else if (!rr) mergedRevisions[cid] = clone(lr);
    else {
      const win = new Date(lr.lastReviewedAt || 0).getTime() >= new Date(rr.lastReviewedAt || 0).getTime() ? clone(lr) : clone(rr);
      win.history = mergeArrayById(lr.history || [], rr.history || [], 100);
      mergedRevisions[cid] = win;
    }
  }

  const mergeQuestMap = (locMap, remMap) => {
    const out = { ...clone(remMap || {}) };
    for (const [k, arr] of Object.entries(locMap || {})) {
      if (!out[k]) out[k] = clone(arr);
      else {
        out[k] = arr.map((lb) => {
          const rb = out[k].find((x) => x.id === lb.id);
          return { ...lb, claimed: Boolean(lb.claimed || rb?.claimed) };
        });
      }
    }
    return out;
  };

  // PERMANENT Store Ownership Union + 3-way equipped slot resolution
  const ownedSet = new Set([
    ...(base?.store?.owned || []),
    ...(local.store.owned || []),
    ...(remote.store.owned || [])
  ]);
  const mergedStore = { ...clone(newer.store), owned: [...ownedSet] };
  if (base?.store) {
    for (const slot of ['equippedExamTheme', 'equippedBanner', 'equippedCardStyle', 'equippedFrame', 'equippedCrest', 'equippedTitle', 'equippedSound']) {
      if (local.store[slot] !== base.store[slot] && remote.store[slot] === base.store[slot]) mergedStore[slot] = local.store[slot];
      else if (remote.store[slot] !== base.store[slot] && local.store[slot] === base.store[slot]) mergedStore[slot] = remote.store[slot];
    }
  }

  const mergedDailyLogin = (local.dailyLogin.lastClaimDate || '') >= (remote.dailyLogin.lastClaimDate || '')
    ? clone(local.dailyLogin) : clone(remote.dailyLogin);
  const mergedClaimedMs = [...new Set([...(local.streakMeta.claimedMilestones || []), ...(remote.streakMeta.claimedMilestones || [])])];

  return mergeWithDefaults({
    ...newer,
    lastView: local.lastView || newer.lastView,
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
    bounties: mergeQuestMap(local.bounties, remote.bounties),
    weeklyQuests: mergeQuestMap(local.weeklyQuests, remote.weeklyQuests),
    dailyLogin: mergedDailyLogin,
    social: {
      friends: mergeArrayById(local.social.friends, remote.social.friends, 300),
      challenges: mergeArrayById(local.social.challenges, remote.social.challenges, 200),
      coopGoals: mergeArrayById(local.social.coopGoals, remote.social.coopGoals, 100),
      referralsCount: Math.max(local.social.referralsCount || 0, remote.social.referralsCount || 0),
      claimedReferralBonuses: Math.max(local.social.claimedReferralBonuses || 0, remote.social.claimedReferralBonuses || 0)
    },
    notifications: mergeArrayById(local.notifications, remote.notifications, 40),
    store: mergedStore,
    activityLog: mergeArrayById(local.activityLog, remote.activityLog, 1500),
    streakMeta: { ...newer.streakMeta, claimedMilestones: mergedClaimedMs },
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
  } catch { return null; }
}

async function writeIdbKey(key, value) {
  try {
    const db = await openDB(DB_NAME);
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      if (value === null) tx.objectStore(STORE_NAME).delete(key);
      else tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function loadLocalState() {
  let lsState = null;
  try { const raw = localStorage.getItem(STATE_KEY); if (raw) lsState = JSON.parse(raw); } catch {}
  const idbState = await readIdbKey(DB_NAME, STATE_KEY);

  if (lsState && idbState) {
    const lsT = new Date(lsState.updatedAt || 0).getTime();
    const idbT = new Date(idbState.updatedAt || 0).getTime();
    return mergeWithDefaults(lsT >= idbT ? lsState : idbState);
  }
  if (idbState && typeof idbState === 'object') return mergeWithDefaults(idbState);
  if (lsState && typeof lsState === 'object') return mergeWithDefaults(lsState);

  for (const [db, key] of [
    ['sopan_study_db', 'sopan_state_v12'],
    ['sopan_study_db', 'sopan_state_v10'],
    ['sopan_study_db', 'sopan_state_v9'],
    ['sopan_study_db', 'sopan_state_v8'],
    ['sopan_study_db', 'sopan_state_v1'],
    ['ascend_jee_db',  'ascend_state_v1']
  ]) {
    const legacy = await readIdbKey(db, key);
    if (legacy && typeof legacy === 'object') return mergeWithDefaults(legacy);
    try { const raw = localStorage.getItem(key); if (raw) return mergeWithDefaults(JSON.parse(raw)); } catch {}
  }
  return createFreshState();
}

export async function saveLocalState(state) {
  state.updatedAt = new Date().toISOString();
  try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch {}
  await writeIdbKey(STATE_KEY, state);
}

export function saveLastView(view) { try { localStorage.setItem(LAST_VIEW_KEY, String(view || 'workspace')); } catch {} }
export function loadLastView() { try { return localStorage.getItem(LAST_VIEW_KEY) || ''; } catch { return ''; } }

export function getLastSignedInUid() { try { return localStorage.getItem(LAST_UID_KEY) || ''; } catch { return ''; } }
export function setLastSignedInUid(uidStr) {
  try { if (!uidStr) localStorage.removeItem(LAST_UID_KEY); else localStorage.setItem(LAST_UID_KEY, String(uidStr)); } catch {}
}

export async function saveLocalUndoSnapshot(state) {
  const snap = clone(state);
  try { localStorage.setItem(LOCAL_UNDO_KEY, JSON.stringify(snap)); } catch {}
  await writeIdbKey(LOCAL_UNDO_KEY, snap);
}
export async function loadLocalUndoSnapshot() {
  const idb = await readIdbKey(DB_NAME, LOCAL_UNDO_KEY);
  if (idb && typeof idb === 'object') return mergeWithDefaults(idb);
  try { const raw = localStorage.getItem(LOCAL_UNDO_KEY); if (raw) return mergeWithDefaults(JSON.parse(raw)); } catch {}
  return null;
}

export async function saveCloudUndoFallback(state) {
  const snap = clone(state);
  try { localStorage.setItem(CLOUD_UNDO_FALLBACK_KEY, JSON.stringify(snap)); } catch {}
  await writeIdbKey(CLOUD_UNDO_FALLBACK_KEY, snap);
}
export async function loadCloudUndoFallback() {
  const idb = await readIdbKey(DB_NAME, CLOUD_UNDO_FALLBACK_KEY);
  if (idb && typeof idb === 'object') return mergeWithDefaults(idb);
  try { const raw = localStorage.getItem(CLOUD_UNDO_FALLBACK_KEY); if (raw) return mergeWithDefaults(JSON.parse(raw)); } catch {}
  return null;
}

export async function saveSyncBaseSnapshot(state, userId = '') {
  const payload = { userId: String(userId || ''), data: clone(state) };
  try { localStorage.setItem(SYNC_BASE_KEY, JSON.stringify(payload)); } catch {}
  await writeIdbKey(SYNC_BASE_KEY, payload);
}
export async function loadSyncBaseSnapshot(expectedUserId = '') {
  let obj = await readIdbKey(DB_NAME, SYNC_BASE_KEY);
  if (!obj) { try { const raw = localStorage.getItem(SYNC_BASE_KEY); if (raw) obj = JSON.parse(raw); } catch {} }
  if (!obj) return null;
  if (obj.data && typeof obj.userId === 'string') {
    if (expectedUserId && obj.userId && obj.userId !== expectedUserId) return null;
    return obj.data;
  }
  return obj;
}
export async function clearSyncBaseSnapshot() {
  try { localStorage.removeItem(SYNC_BASE_KEY); } catch {}
  await writeIdbKey(SYNC_BASE_KEY, null);
}

export function saveFocusRuntime(obj) {
  try {
    if (!obj) localStorage.removeItem(FOCUS_RUNTIME_KEY);
    else localStorage.setItem(FOCUS_RUNTIME_KEY, JSON.stringify(obj));
  } catch {}
}
export function loadFocusRuntime() {
  try { const raw = localStorage.getItem(FOCUS_RUNTIME_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

export async function clearLocalState(keepUndo = false) {
  try {
    ['sopan_state_v13', 'sopan_state_v12', 'sopan_state_v10', 'sopan_state_v9', 'sopan_state_v8', 'sopan_state_v1', 'ascend_state_v1', SYNC_BASE_KEY, FOCUS_RUNTIME_KEY, LAST_VIEW_KEY]
      .forEach((k) => localStorage.removeItem(k));
    if (!keepUndo) {
      localStorage.removeItem(LOCAL_UNDO_KEY);
      localStorage.removeItem(CLOUD_UNDO_FALLBACK_KEY);
      localStorage.removeItem(LAST_UID_KEY);
    }
  } catch {}
  if (!keepUndo) {
    await Promise.all([
      new Promise((res) => { try { const r = indexedDB.deleteDatabase(DB_NAME); r.onsuccess = r.onerror = r.onblocked = () => res(); } catch { res(); } }),
      new Promise((res) => { try { const r = indexedDB.deleteDatabase('ascend_jee_db'); r.onsuccess = r.onerror = r.onblocked = () => res(); } catch { res(); } })
    ]);
  } else {
    await writeIdbKey(STATE_KEY, null);
    await writeIdbKey(SYNC_BASE_KEY, null);
  }
}
