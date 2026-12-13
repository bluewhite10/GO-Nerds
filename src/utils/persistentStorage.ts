import type { OutboxMutation, PersistedWorkspaceSnapshot } from '../types/koda';

const DB_NAME = 'dragao_azul_persistent_v1';
const DB_VERSION = 1;
const STORE_KV = 'kv';
const STORE_OUTBOX = 'outbox';

const FALLBACK_SNAPSHOT_KEY = 'dragao_idb_fallback_snapshot_v1';
const FALLBACK_OUTBOX_KEY = 'dragao_idb_fallback_outbox_v1';
const PORTAL_ENTERED_KEY = 'dragao_portal_entered_v1';
const ACTIVE_SESSION_ID_KEY = 'dragao_active_session_id_v1';
const ACTIVE_FILE_ID_KEY = 'dragao_active_file_id_v1';
const ACTIVE_PREVIEW_KEY = 'dragao_active_preview_v1';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openPersistentDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
        if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
          db.createObjectStore(STORE_OUTBOX, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

export async function saveSnapshotToIndexedDB(
  snapshot: PersistedWorkspaceSnapshot,
): Promise<boolean> {
  try {
    const db = await openPersistentDb();
    if (db) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_KV, 'readwrite');
        tx.objectStore(STORE_KV).put(snapshot, 'workspace_snapshot');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return true;
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    localStorage.setItem(FALLBACK_SNAPSHOT_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export async function loadSnapshotFromIndexedDB(): Promise<PersistedWorkspaceSnapshot | null> {
  try {
    const db = await openPersistentDb();
    if (db) {
      const fromDb = await new Promise<PersistedWorkspaceSnapshot | null>((resolve) => {
        const tx = db.transaction(STORE_KV, 'readonly');
        const req = tx.objectStore(STORE_KV).get('workspace_snapshot');
        req.onsuccess = () => resolve((req.result as PersistedWorkspaceSnapshot) || null);
        req.onerror = () => resolve(null);
      });
      if (fromDb) return fromDb;
    }
  } catch {
    // Try localStorage fallback
  }

  try {
    const raw = localStorage.getItem(FALLBACK_SNAPSHOT_KEY);
    return raw ? (JSON.parse(raw) as PersistedWorkspaceSnapshot) : null;
  } catch {
    return null;
  }
}

export async function saveOutboxToIndexedDB(queue: OutboxMutation[]): Promise<void> {
  try {
    const db = await openPersistentDb();
    if (db) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_OUTBOX, 'readwrite');
        const store = tx.objectStore(STORE_OUTBOX);
        store.clear();
        for (const item of queue) {
          store.put(item);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return;
    }
  } catch {
    // Fallback below
  }

  try {
    localStorage.setItem(FALLBACK_OUTBOX_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadOutboxFromIndexedDB(): Promise<OutboxMutation[]> {
  try {
    const db = await openPersistentDb();
    if (db) {
      const items = await new Promise<OutboxMutation[]>((resolve) => {
        const tx = db.transaction(STORE_OUTBOX, 'readonly');
        const req = tx.objectStore(STORE_OUTBOX).getAll();
        req.onsuccess = () =>
          resolve(Array.isArray(req.result) ? (req.result as OutboxMutation[]) : []);
        req.onerror = () => resolve([]);
      });
      if (items.length > 0) return items;
    }
  } catch {
    // Fallback below
  }

  try {
    const raw = localStorage.getItem(FALLBACK_OUTBOX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OutboxMutation[]) : [];
  } catch {
    return [];
  }
}

export function loadPortalEnteredPreference(): boolean {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return true;
    }
    return localStorage.getItem(PORTAL_ENTERED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function savePortalEnteredPreference(entered: boolean): void {
  try {
    localStorage.setItem(PORTAL_ENTERED_KEY, entered ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function loadPersistedString(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function savePersistedString(key: string, value: string | null): void {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage errors
  }
}

export const PERSISTENCE_KEYS = {
  ACTIVE_SESSION_ID_KEY,
  ACTIVE_FILE_ID_KEY,
  ACTIVE_PREVIEW_KEY,
} as const;
