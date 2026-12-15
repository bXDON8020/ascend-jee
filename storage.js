// SOPAN v5 IndexedDB Persistent Local Store (Backward-compatible with Supabase)

const DB_NAME = 'ascend_jee_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const STATE_KEY = 'ascend_state_v1';
const CLOUD_CFG_KEY = 'ascend_cloud_cfg_v1';

export function createFreshState() {
  return {
    schemaVersion: 5,
    appName: 'SOPAN',
    updatedAt: new Date().toISOString(),
    profile: {
      name: '',
      examId: 'jee-main',
      examName: 'JEE Main',
      attemptLabel: 'Jan 2027 (Dropper)',
      targetDate: '2027-01-13',
      subjects: ['Physics', 'Chemistry', 'Mathematics'],
      state: 'Tripura',
      district: 'North Tripura',
      bio: 'Focused on consistent daily execution.',
      onboarded: false
    },
    xp: 1000, // Automatic performance Elo only
    coins: 120,
    awardedXpIds: {},
    activeChapterId: 'p1-phy-units',
    activeStep: 0,
    chapterStartedAt: {},
    chapterSteps: {
      'p1-phy-mathtools': { steps: [true, true, true, true, true, true, true], completed: true },
      'p1-math-basic': { steps: [true, true, true, true, true, true, true], completed: true }
    },
    lectures: {},
    exercises: [],
    mistakes: [],
    revisions: {},
    mockTests: [],
    focusSessions: [],
    bounties: {}, // { [dateKey]: [{ id, key, title, target, rewardCoins, claimed }] }
    notifications: [
      { id: 'n-welcome', title: 'Welcome to SOPAN', body: 'Your 100-chapter syllabus, 8 Leagues, and Live Mock Arena are ready.', ts: new Date().toISOString(), read: false }
    ],
    store: {
      owned: ['av-1', 'bn-1', 'fr-1', 'tl-1', 'sd-1'],
      equippedAvatar: '⚡',
      equippedBanner: 'Obsidian Grid',
      equippedFrame: 'Standard Ring',
      equippedTitle: 'Initiate',
      equippedSound: 'Classic Chime'
    },
    activityLog: [],
    streakMeta: {
      shields: 1,
      lastShieldDayCount: 0,
      shieldUsedDates: [],
      lastOpenDate: ''
    },
    settings: {
      defaultBatchSize: 15,
      defaultCountdownSec: 120
    }
  };
}

function openDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function mergeWithDefaults(val) {
  const base = createFreshState();
  return {
    ...base,
    ...val,
    appName: 'SOPAN',
    profile: { ...base.profile, ...(val.profile || {}) },
    chapterSteps: { ...base.chapterSteps, ...(val.chapterSteps || {}) },
    store: { ...base.store, ...(val.store || {}) },
    streakMeta: { ...base.streakMeta, ...(val.streakMeta || {}) },
    settings: { ...base.settings, ...(val.settings || {}) },
    notifications: Array.isArray(val.notifications) ? val.notifications : base.notifications
  };
}

export async function loadLocalState() {
  try {
    const db = await openDB();
    const val = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    if (val && typeof val === 'object') return mergeWithDefaults(val);
  } catch {}
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) return mergeWithDefaults(JSON.parse(raw));
  } catch {}
  return createFreshState();
}

export async function saveLocalState(state) {
  state.updatedAt = new Date().toISOString();
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(state, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
  try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch {}
}

export function loadCloudConfig() {
  const defaults = { supabaseUrl: 'https://gsrvnhfievcdrvccooqc.supabase.co', supabaseAnonKey: '' };
  try {
    const raw = localStorage.getItem(CLOUD_CFG_KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch {}
  return defaults;
}

export function saveCloudConfig(cfg) {
  localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(cfg));
}
