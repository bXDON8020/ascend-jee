// ASCEND v2 IndexedDB Persistent Local Store
// 100% backward-compatible with existing Supabase cloud rows.

const DB_NAME = 'ascend_jee_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const STATE_KEY = 'ascend_state_v1';
const CLOUD_CFG_KEY = 'ascend_cloud_cfg_v1';

export function createFreshState() {
  return {
    schemaVersion: 3,
    appName: 'ASCEND',
    updatedAt: new Date().toISOString(),
    xp: 0,
    awardedXpIds: {},
    activeChapterId: 'phy-units',
    lectures: {},       // { [chapterId]: { totalSec, intervalMin, ytUrl, ytId, ytTopics: [{id, timeSec, title, done}], checkpoints: [...] } }
    subtopicsDone: {},  // { [chapterId]: { [subtopicIdx]: true } }
    customFormulas: {}, // { [chapterId]: [{ id, text, createdAt }] }
    exercises: [],
    bosses: [],
    mistakes: [],
    reviewLater: [],
    revisions: {},
    mockTests: [],      // includes subjectOrder: 'Chem → Phy → Math' etc.
    chapterMeta: {},
    objectives: [],
    achievements: [],
    activityLog: [],
    streakMeta: {
      shields: 0,
      lastShieldDayCount: 0,
      shieldUsedDates: []
    },
    settings: {
      theme: 'dark',
      accent: 'emerald',
      defaultBatchSize: 15,
      defaultCountdownSec: 120,
      remindersEnabled: false,
      driftNudgeEnabled: false,
      lastReminderSlots: {} // { '2026-12-03-morning': true }
    }
  };
}

function openDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function mergeWithDefaults(val) {
  const base = createFreshState();
  return {
    ...base,
    ...val,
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
  } catch (err) {
    console.warn('IndexedDB read fallback:', err);
  }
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
  } catch (err) {
    console.warn('IndexedDB write fallback:', err);
  }
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {}
}

export function loadCloudConfig() {
  const defaults = {
    supabaseUrl: 'https://gsrvnhfievcdrvccooqc.supabase.co',
    supabaseAnonKey: ''
  };
  try {
    const raw = localStorage.getItem(CLOUD_CFG_KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch {}
  return defaults;
}

export function saveCloudConfig(cfg) {
  localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(cfg));
}

export function migrateLegacyJeeQuest(legacyObj, currentState) {
  const merged = structuredClone(currentState);
  if (typeof legacyObj.xp === 'number' && legacyObj.xp > merged.xp) {
    merged.xp = legacyObj.xp;
  }
  if (Array.isArray(legacyObj.bosses)) {
    for (const b of legacyObj.bosses) {
      const id = `legacy-boss-${b.chapter}-${b.date}-${b.correct}`;
      if (!merged.bosses.some((x) => x.id === id)) {
        merged.bosses.push({
          id,
          chapterId: '',
          subject: 'General',
          type: 'Chapter Boss',
          totalQ: b.q || 0,
          correct: b.correct || 0,
          incorrect: Math.max(0, (b.q || 0) - (b.correct || 0)),
          unattempted: 0,
          accuracy: b.pct || 0,
          timeSec: (b.time || 0) * 60,
          dateIso: new Date().toISOString(),
          legacyChapterName: b.chapter
        });
      }
    }
  }
  merged.updatedAt = new Date().toISOString();
  return merged;
}
