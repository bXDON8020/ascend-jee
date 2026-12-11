// SOPAN Persistent State Store (Seamless Cloud-First + Offline IndexedDB Fallback)

import { DEFAULT_CAMPAIGN_START, DEFAULT_CAMPAIGN_END, getStarterChaptersForExam } from './data.js';

const DB_NAME = 'sopan_study_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const STATE_KEY = 'sopan_state_v1';

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function createFreshState() {
  return {
    schemaVersion: 4,
    appName: 'SOPAN',
    updatedAt: new Date().toISOString(),
    onboarded: false,
    tourDone: false,
    profile: {
      nickname: 'Aspirant',
      avatar: '🎯',
      avatarPhoto: '',
      state: 'All India',
      district: 'General',
      examId: 'jee-main',
      examName: 'JEE Main',
      subjects: ['Physics', 'Chemistry', 'Mathematics'],
      prepStart: todayIso(),
      prepEnd: DEFAULT_CAMPAIGN_END,
      activeBanner: 'emerald',
      activeBadge: ''
    },
    xp: 0,
    coins: 50,
    awardedXpIds: {},
    ownedItems: {
      accents: ['emerald'],
      banners: ['emerald'],
      badges: [],
      cards: ['kalam', 'vivekananda']
    },
    customChapters: [],
    activeChapterId: 'phy-units',
    lectures: {},
    subtopicsDone: {},
    customFormulas: {},
    exercises: [],
    bosses: [],
    mistakes: [],
    reviewLater: [],
    revisions: {},
    mockTests: [],
    chapterMeta: {},
    objectives: [],
    achievements: [],
    activityLog: [],
    localFeed: [],
    wellbeing: {
      activeSecToday: 0,
      driftSecToday: 0,
      driftDate: todayIso(),
      distractionLogs: []
    },
    streakMeta: {
      shields: 0,
      lastShieldDayCount: 0,
      shieldUsedDates: []
    },
    settings: {
      theme: 'dark',
      accent: 'emerald',
      wallpaper: 'auto',
      fontSize: 'normal',
      soundEnabled: true,
      showInspirationCards: true,
      breathingEnabled: true,
      defaultBatchSize: 15,
      defaultCountdownSec: 120,
      remindersEnabled: false,
      driftNudgeEnabled: true,
      sleepBedtime: '23:00',
      sleepWake: '06:00',
      sleepReminderEnabled: false,
      appLockPin: '',
      language: 'en',
      lastReminderSlots: {}
    }
  };
}

export function getAllChaptersForState(st) {
  const base = getStarterChaptersForExam(st.profile?.examId || 'jee-main', st.profile?.subjects || []);
  const custom = Array.isArray(st.customChapters) ? st.customChapters : [];
  return [...base, ...custom];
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

export function mergeWithDefaults(val = {}) {
  const base = createFreshState();
  return {
    ...base,
    ...val,
    profile: { ...base.profile, ...(val.profile || {}) },
    ownedItems: {
      accents: val.ownedItems?.accents || base.ownedItems.accents,
      banners: val.ownedItems?.banners || base.ownedItems.banners,
      badges: val.ownedItems?.badges || base.ownedItems.badges,
      cards: val.ownedItems?.cards || base.ownedItems.cards
    },
    wellbeing: { ...base.wellbeing, ...(val.wellbeing || {}) },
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
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {}
}

export function clearLocalState() {
  try { localStorage.removeItem(STATE_KEY); } catch {}
  try { indexedDB.deleteDatabase(DB_NAME); } catch {}
}

export function migrateLegacyBackup(parsed, currentState) {
  if (parsed.appName === 'SOPAN') return mergeWithDefaults(parsed);
  if (parsed.appName === 'ASCEND') {
    const merged = mergeWithDefaults({
      ...currentState,
      ...parsed,
      appName: 'SOPAN',
      onboarded: true,
      profile: {
        ...currentState.profile,
        examId: 'jee-main',
        examName: 'JEE Main',
        subjects: ['Physics', 'Chemistry', 'Mathematics'],
        prepStart: DEFAULT_CAMPAIGN_START,
        prepEnd: DEFAULT_CAMPAIGN_END
      }
    });
    merged.coins = Math.max(merged.coins || 0, Math.round((merged.xp || 0) * 0.5) + 50);
    return merged;
  }
  const merged = structuredClone(currentState);
  if (typeof parsed.xp === 'number' && parsed.xp > merged.xp) merged.xp = parsed.xp;
  return merged;
}
