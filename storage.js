// SOPAN v10 Persistent Local Store (IndexedDB + localStorage with Legacy Migration & Custom Exam Pattern)

import { getStarterChaptersForExam, buildDefaultExamPattern } from './data.js?v=11';

const DB_NAME = 'sopan_study_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const STATE_KEY = 'sopan_state_v10';

export function createFreshState() {
  return {
    schemaVersion: 10,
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
    xp: 500, // Iron 3 (500 Elo) -> Legend 3 (10,000+ Elo)
    coins: 100,
    awardedXpIds: {},
    customChapters: [],
    activeChapterId: 'p1-phy-units',
    activeStep: 0,
    chapterStartedAt: {},
    chapterSnoozedUntil: {},
    chapterSteps: {
      'p1-phy-mathtools': { steps: [true, true, true, true, true, true, true], completed: true },
      'p1-math-basic':    { steps: [true, true, true, true, true, true, true], completed: true }
    },
    lectures: {},
    exercises: [],
    mistakes: [],
    revisions: {},
    mockTests: [],
    focusSessions: [],
    bounties: {},
    activeBoosters: {
      coin2x: false,
      elo15x: false,
      bountyDouble: false,
      mock2x: false
    },
    notifications: [],
    store: {
      owned: ['cr-1', 'bn-1', 'fr-1', 'tl-1', 'sd-1'],
      equippedCrest: 'cr-1',
      equippedBanner: 'bn-1',
      equippedFrame: 'fr-1',
      equippedTitle: 'Initiate',
      equippedSound: 'Classic Chime'
    },
    activityLog: [],
    streakMeta: {
      claimedMilestones: [],
      lastOpenDate: '',
      comebackClaimedDate: ''
    },
    settings: {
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
  return (typeof val === 'string' && /^bn-(10|[1-9])$/.test(val)) ? val : 'bn-1';
}
function sanitizeFrame(val) {
  return (typeof val === 'string' && /^fr-[1-8]$/.test(val)) ? val : 'fr-1';
}
function sanitizeCrest(val) {
  return (typeof val === 'string' && /^cr-(10|[1-9])$/.test(val)) ? val : 'cr-1';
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

  return {
    ...base,
    ...val,
    schemaVersion: 10,
    appName: 'SOPAN',
    xp: Math.max(100, Number(val.xp ?? base.xp)),
    coins: Math.max(0, Number(val.coins ?? base.coins)),
    profile: prof,
    chapterSteps: { ...base.chapterSteps, ...(val.chapterSteps || {}) },
    chapterStartedAt: { ...(val.chapterStartedAt || {}) },
    chapterSnoozedUntil: { ...(val.chapterSnoozedUntil || {}) },
    customChapters: Array.isArray(val.customChapters) ? val.customChapters : [],
    lectures: { ...(val.lectures || {}) },
    exercises: Array.isArray(val.exercises) ? val.exercises : [],
    mistakes: Array.isArray(val.mistakes) ? val.mistakes : [],
    revisions: { ...(val.revisions || {}) },
    mockTests: Array.isArray(val.mockTests) ? val.mockTests : [],
    focusSessions: Array.isArray(val.focusSessions) ? val.focusSessions : [],
    bounties: { ...(val.bounties || {}) },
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

export async function loadLocalState() {
  const v10 = await readIdbKey(DB_NAME, STATE_KEY);
  if (v10 && typeof v10 === 'object') return mergeWithDefaults(v10);

  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) return mergeWithDefaults(JSON.parse(raw));
  } catch {}

  for (const [db, key] of [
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
  try {
    const db = await openDB(DB_NAME);
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(state, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {}
}

export function clearLocalState() {
  try {
    ['sopan_state_v10', 'sopan_state_v9', 'sopan_state_v8', 'sopan_state_v1', 'ascend_state_v1']
      .forEach((k) => localStorage.removeItem(k));
  } catch {}
  try { indexedDB.deleteDatabase(DB_NAME); } catch {}
  try { indexedDB.deleteDatabase('ascend_jee_db'); } catch {}
}
