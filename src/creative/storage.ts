import { CreativeProject } from './types';

const DB_NAME = 'oa_creative_studio_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const LS_FALLBACK_KEY = 'oa_creative_studio_projects_v1';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
          db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listCreativeProjects(): Promise<CreativeProject[]> {
  const db = await openDb();
  if (db) {
    try {
      const result = await new Promise<CreativeProject[]>((resolve, reject) => {
        const tx = db.transaction(STORE_PROJECTS, 'readonly');
        const store = tx.objectStore(STORE_PROJECTS);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result as CreativeProject[]) || []);
        req.onerror = () => reject(req.error);
      });
      return result.sort((a, b) => b.updatedAt - a.updatedAt);
    } catch {
      // fall through to localStorage
    }
  }
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CreativeProject[];
    return Array.isArray(parsed) ? parsed.sort((a, b) => b.updatedAt - a.updatedAt) : [];
  } catch {
    return [];
  }
}

export async function saveCreativeProject(project: CreativeProject): Promise<void> {
  const record: CreativeProject = {
    ...project,
    updatedAt: Date.now(),
  };
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_PROJECTS, 'readwrite');
        tx.objectStore(STORE_PROJECTS).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return;
    } catch {
      // fall through
    }
  }
  try {
    const list = await listCreativeProjects();
    const next = [record, ...list.filter((p) => p.id !== record.id)].slice(0, 25);
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(next));
  } catch {
    // ignore quota
  }
}

export async function deleteCreativeProject(id: string): Promise<void> {
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_PROJECTS, 'readwrite');
        tx.objectStore(STORE_PROJECTS).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return;
    } catch {
      // fall through
    }
  }
  try {
    const list = await listCreativeProjects();
    const next = list.filter((p) => p.id !== id);
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export async function duplicateCreativeProject(project: CreativeProject): Promise<CreativeProject> {
  const copy: CreativeProject = {
    ...JSON.parse(JSON.stringify(project)),
    id: `oa_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: `${project.name} (Copy)`,
    updatedAt: Date.now(),
  };
  await saveCreativeProject(copy);
  return copy;
}

export function exportProjectJsonFile(project: CreativeProject): void {
  const payload = {
    app: 'OA Creative Studio',
    version: 1,
    exportedAt: new Date().toISOString(),
    project,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = project.name.toLowerCase().replace(/[^a-z0-9-_]+/g, '-') || 'oa-project';
  a.href = url;
  a.download = `${slug}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatDurationShort(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function newLayerId(prefix = 'layer'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function isFirebaseStorageAvailable(): boolean {
  // Automatically reports true only if an actual Firebase app config is injected at runtime
  return typeof window !== 'undefined' && Boolean((window as unknown as Record<string, unknown>).__FIREBASE_CONFIG__);
}
