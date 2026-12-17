import type { StateStorage } from 'zustand/middleware';

const IDB_NAME = 'inbook-storage-v1';
const IDB_STORE = 'kv';
const IDB_MARKER = '__inbook_stored_in_idb__';
// Batas aman localStorage (~1.8 MB) agar tidak pernah memicu QuotaExceededError
const LOCAL_STORAGE_SAFE_LIMIT = 1_800_000;

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

async function idbGet(key: string): Promise<string | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () =>
        resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

const lastWrittenByKey = new Map<string, string>();
const pendingTimers = new Map<string, ReturnType<typeof setTimeout>>();

async function flushPersistValue(name: string, value: string): Promise<void> {
  if (value.length <= LOCAL_STORAGE_SAFE_LIMIT) {
    try {
      window.localStorage.setItem(name, value);
      void idbDelete(name);
      return;
    } catch {
      // Jatuh ke IndexedDB bila kuota localStorage sudah penuh
    }
  }

  await idbSet(name, value);
  try {
    window.localStorage.setItem(name, IDB_MARKER);
  } catch {
    // Abaikan bila localStorage penuh; IndexedDB tetap menyimpan state penuh
  }
}

/**
 * Storage hibrida aman untuk Zustand persist:
 * - Melewati penulisan ulang identik & men-debounce penulisan berat agar klik/zoom selalu instan.
 * - Data kecil (<1.8 MB) disimpan di localStorage; dokumen besar hasil impor PDF otomatis
 *   disimpan di IndexedDB tanpa pernah melempar QuotaExceededError.
 */
export const safePersistStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    try {
      const localVal = window.localStorage.getItem(name);
      if (localVal === IDB_MARKER) {
        const val = await idbGet(name);
        if (val !== null) lastWrittenByKey.set(name, val);
        return val;
      }
      if (localVal !== null) {
        lastWrittenByKey.set(name, localVal);
        return localVal;
      }
      const fallback = await idbGet(name);
      if (fallback !== null) lastWrittenByKey.set(name, fallback);
      return fallback;
    } catch {
      return await idbGet(name);
    }
  },

  setItem: (name: string, value: string): void => {
    if (lastWrittenByKey.get(name) === value) return;
    lastWrittenByKey.set(name, value);

    const existing = pendingTimers.get(name);
    if (existing) clearTimeout(existing);

    const delay = value.length > 250_000 ? 350 : 60;
    const timer = setTimeout(() => {
      pendingTimers.delete(name);
      void flushPersistValue(name, value);
    }, delay);
    pendingTimers.set(name, timer);
  },

  removeItem: async (name: string): Promise<void> => {
    const existing = pendingTimers.get(name);
    if (existing) {
      clearTimeout(existing);
      pendingTimers.delete(name);
    }
    lastWrittenByKey.delete(name);
    try {
      window.localStorage.removeItem(name);
    } catch {
      // Abaikan
    }
    await idbDelete(name);
  },
};
