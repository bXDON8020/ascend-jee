// SOPAN v8 Persistent Local Store (IndexedDB + localStorage with Legacy Migration)

import { getStarterChaptersForExam } from './data.js?v=8';

const DB_NAME = 'sopan_study_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const STATE_KEY = 'sopan_state_v8';

const LEGACY_KEYS = ['sopan_state_v1', 'ascend_state_v1'];

export function createFreshState() {
  return {
    schemaVersion: 8,
    appName: 'SOPAN',
    updatedAt: new Date().toISOString(),
    profile: {
      name: '',
      avatarPhoto: '',
      examId: 'jee-main',
      examName: 'JEE Main',
      attemptLabel: 'Jan 2027 (Dropper)',
      targetDate: '2027-01-22',
      subjects: ['Physics', 'Chemistry', 'Mathematics'],
      state: 'Tripura',
      district: 'North Tripura',
      bio: 'Consistent daily execution.',
      onboarded: false
    },
    xp: 1000,
    coins: 120,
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
      coin2x: false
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
      shields: 1,
      lastShieldDayCount: 0,
      shieldUsedDates: [],
      lastOpenDate: '',
      comebackClaimedDate: ''
    },
    settings: {
      soundEnabled: true,
      defaultBatchSize: 15,
      defaultCountdownSec: 120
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
  if (typeof val === 'string' && /^bn-(10|[1-9])$/.test(val)) return val;
  return 'bn-1';
}
function sanitizeFrame(val) {
  if (typeof val === 'string' && /^fr-[1-8]$/.test(val)) return val;
  return 'fr-1';
}
function sanitizeCrest(val) {
  if (typeof val === 'string' && /^cr-(10|[1-9])$/.test(val)) return val;
  return 'cr-1';
}

export function mergeWithDefaults(val = {}) {
  const base = createFreshState();
  const prof = { ...base.profile, ...(val.profile || {}) };
  if (!prof.name && prof.nickname && prof.nickname !== 'Aspirant') prof.name = prof.nickname;
  if (typeof val.onboarded === 'boolean' && !val.profile?.onboarded) prof.onboarded = val.onboarded;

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
    schemaVersion: 8,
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
    streakMeta: { ...base.streakMeta, ...(val.streakMeta || {}) },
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
  // 1. Primary v8 IndexedDB
  const v8 = await readIdbKey(DB_NAME, STATE_KEY);
  if (v8 && typeof v8 === 'object') return mergeWithDefaults(v8);

  // 2. Primary v8 localStorage
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) return mergeWithDefaults(JSON.parse(raw));
  } catch {}

  // 3. Migrate gracefully from earlier SOPAN / ASCEND builds
  const legacyV6 = await readIdbKey('sopan_study_db', 'sopan_state_v1');
  if (legacyV6 && typeof legacyV6 === 'object') return mergeWithDefaults(legacyV6);

  const legacyV5 = await readIdbKey('ascend_jee_db', 'ascend_state_v1');
  if (legacyV5 && typeof legacyV5 === 'object') return mergeWithDefaults(legacyV5);

  for (const k of LEGACY_KEYS) {
    try {
      const raw = localStorage.getItem(k);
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
  try { localStorage.removeItem(STATE_KEY); } catch {}
  try { indexedDB.deleteDatabase(DB_NAME); } catch {}
}
