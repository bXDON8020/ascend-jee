// ASCEND v4 IndexedDB Persistent Local Store (Backward-compatible with Supabase)

const DB_NAME = 'ascend_jee_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const STATE_KEY = 'ascend_state_v1';
const CLOUD_CFG_KEY = 'ascend_cloud_cfg_v1';

export function createFreshState() {
  return {
    schemaVersion: 4,
    appName: 'ASCEND',
    updatedAt: new Date().toISOString(),
    profile: {
      name: '',
      exam: 'JEE Main 2027',
      state: 'Tripura',
      district: 'North Tripura',
      avatar: '⚡',
      title: 'Aspirant',
      onboarded: false
    },
    xp: 1000, // Elo-style starting rating
    coins: 120,
    awardedXpIds: {},
    activeChapterId: 'p1-phy-units',
    activeStep: 0, // 0..6 for the 7-step sequential pipeline
    chapterStartedAt: {}, // { [chapterId]: isoString } for 2-day rotation suggestion
    chapterSteps: {
      // Mathematical Tools & Basic Mathematics pre-ticked as prerequisite foundations
      'p1-phy-mathtools': { steps: [true, true, true, true, true, true, true], completed: true },
      'p1-math-basic': { steps: [true, true, true, true, true, true, true], completed: true }
    },
    lectures: {},       // { [chapterId]: { totalSec, watchedSec, speed, mode, ytUrl, ytId, halfClaimed, fullClaimed } }
    exercises: [],      // Question Practice sessions
    mistakes: [],       // Error Notebook
    revisions: {},      // { [chapterId]: { nextDate, history: [] } }
    mockTests: [],
    focusSessions: [],  // Manual standalone Focus Timer logs: [{ id, sec, label, ts }]
    bounties: {},       // { [dateKey]: [{ id, title, rewardCoins, done }] }
    store: {
      owned: ['theme-cyber', 'avatar-bolt', 'title-aspirant'],
      equippedTheme: 'cyber',
      equippedAvatar: '⚡',
      equippedTitle: 'Aspirant'
    },
    activityLog: [],
    streakMeta: {
      shields: 1,
      lastShieldDayCount: 0,
      shieldUsedDates: [],
      lastOpenDate: ''
    },
    settings: {
      accent: 'cyber',
      soundEnabled: true,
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
    profile: { ...base.profile, ...(val.profile || {}) },
    chapterSteps: { ...base.chapterSteps, ...(val.chapterSteps || {}) },
    store: { ...base.store, ...(val.store || {}) },
    streakMeta: { ...base.streakMeta, ...(val.streakMeta || {}) },
    settings: { ...base.settings, ...(val.settings || {}) }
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
