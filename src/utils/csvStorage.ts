export interface SavedCSVRecord {
  name: string;
  csvText: string;
  savedAt: number;
}

const DB_NAME = 'ibkr_ledger_storage';
const DB_VERSION = 1;
const STORE_NAME = 'csv_cache';
const RECORD_KEY = 'latest_csv';
const FALLBACK_LS_KEY = 'ibkr_saved_csv_v1';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

function saveFallbackLocalStorage(record: SavedCSVRecord): void {
  try {
    localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(record));
  } catch {
    // 忽略超出 localStorage 配额等异常
  }
}

function loadFallbackLocalStorage(): SavedCSVRecord | null {
  try {
    const raw = localStorage.getItem(FALLBACK_LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedCSVRecord>;
    if (typeof parsed.csvText === 'string' && parsed.csvText.length > 0) {
      return {
        name: typeof parsed.name === 'string' && parsed.name ? parsed.name : 'saved.csv',
        csvText: parsed.csvText,
        savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now()
      };
    }
  } catch {
    // 忽略损坏的本地缓存
  }
  return null;
}

/**
 * 将导入的 CSV 原文与文件名持久化到本地存储（优先 IndexedDB，降级 localStorage）
 */
export async function saveCSVToStorage(name: string, csvText: string): Promise<void> {
  if (!csvText) return;
  const record: SavedCSVRecord = { name, csvText, savedAt: Date.now() };
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
    });
    db.close();
  } catch {
    saveFallbackLocalStorage(record);
  }
}

/**
 * 从本地存储读取上次保存的 CSV 原文与文件名
 */
export async function loadCSVFromStorage(): Promise<SavedCSVRecord | null> {
  try {
    const db = await openDatabase();
    const record = await new Promise<SavedCSVRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      req.onsuccess = () => resolve((req.result as SavedCSVRecord | undefined) || null);
      req.onerror = () => reject(req.error || new Error('IndexedDB read failed'));
    });
    db.close();
    if (record?.csvText) return record;
  } catch {
    // IndexedDB 不可用时尝试读取降级存储
  }
  return loadFallbackLocalStorage();
}

/**
 * 清除本地保存的 CSV 缓存
 */
export async function clearCSVFromStorage(): Promise<void> {
  try {
    localStorage.removeItem(FALLBACK_LS_KEY);
  } catch {
    // 忽略
  }
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB delete failed'));
    });
    db.close();
  } catch {
    // 忽略
  }
}
