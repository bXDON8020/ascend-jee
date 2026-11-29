// ASCEND IndexedDB Persistent Local Store
// Offline-first buffer that syncs automatically with Supabase when online.

const DB_NAME = 'ascend_jee_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const STATE_KEY = 'ascend_state_v1';
const CLOUD_CFG_KEY = 'ascend_cloud_cfg_v1';

export function createFreshState() {
  return {
    schemaVersion: 2,
    appName: 'ASCEND',
    updatedAt: new Date().toISOString(),
    xp: 0,
    awardedXpIds: {},
    activeChapterId: 'phy-units',
    lectures: {},       // { [chapterId]: { totalSec, intervalMin, checkpoints: [{id, durSec, done, doneAt, xpAwarded}] } }
    exercises: [],      // [{ id, chapterId, subject, source, name, yearRange, notes, totalQ, batchSize, mode, targetSec, createdAt, finishedAt, questions: [...] }]
    bosses: [],         // [{ id, chapterId, subject, type, totalQ, correct, incorrect, unattempted, accuracy, timeSec, dateIso, exerciseId }]
    mistakes: [],       // [{ id, chapterId, subject, exerciseName, qNum, originalResult, solveSec, reasons, independence, notes, status, retries: [] }]
    reviewLater: [],    // [{ id, chapterId, subject, exerciseName, qNum, addedAt, done, notes }]
    revisions: {},      // { [chapterId]: { nextDate, history: [{dateIso, note, xpAwarded}] } }
    mockTests: [],      // [{ id, name, source, dateIso, examType, pattern, schemeId, customPos, customNeg, totalMarks, score, correct, incorrect, unattempted, accuracy, timeMin, subjects: {Physics, Chemistry, Mathematics}, notes }]
    chapterMeta: {},    // { [chapterId]: { confidence: 0..5, manualNotes: '' } }
    objectives: [],     // [{ id, dateKey, text, type, chapterId, status: 'open'|'done'|'dismissed', xpAwarded }]
    achievements: [],   // [{ id, title, desc, unlockedAt }]
    activityLog: [],    // [{ id, type, title, chapterId, ts }]
    settings: {
      theme: 'dark',
      accent: 'emerald',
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
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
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
    if (val && typeof val === 'object') {
      return { ...createFreshState(), ...val };
    }
  } catch (err) {
    console.warn('IndexedDB read fallback:', err);
  }
  // Fallback to localStorage if IndexedDB was empty or blocked
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) return { ...createFreshState(), ...JSON.parse(raw) };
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
    supabaseUrl: 'https://lggghsqmapwojtkgxcrl.supabase.co',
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
