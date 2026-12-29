const DB_NAME = "pc-lens-photos";
const STORE_NAME = "photos";
const DB_VERSION = 1;

const memoryFallback = new Map<string, string>();

function hasIndexedDb(): boolean {
  return typeof globalThis !== "undefined" && typeof globalThis.indexedDB !== "undefined";
}

function openPhotoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = globalThis.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open photo storage"));
  });
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) {
      return null;
    }
    const header = dataUrl.slice(0, commaIdx);
    const base64 = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/data:([^;]+);base64/);
    const mimeType = mimeMatch?.[1] ?? "image/jpeg";
    const binary = globalThis.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType });
  } catch {
    return null;
  }
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof FileReader === "undefined") {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === "string" ? reader.result : null);
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

export interface SavePhotoResult {
  ok: boolean;
  degraded: boolean;
}

export async function savePhoto(id: string, dataUrl: string): Promise<SavePhotoResult> {
  if (!hasIndexedDb()) {
    memoryFallback.set(id, dataUrl);
    return { ok: true, degraded: true };
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openPhotoDb();
    const value: Blob | string = dataUrlToBlob(dataUrl) ?? dataUrl;

    await new Promise<void>((resolve, reject) => {
      if (!db) {
        reject(new Error("Database unavailable"));
        return;
      }
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, id);
      req.onerror = () => reject(req.error ?? new Error("Failed to write photo"));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to commit photo write"));
    });

    return { ok: true, degraded: false };
  } catch {
    memoryFallback.set(id, dataUrl);
    return { ok: true, degraded: true };
  } finally {
    db?.close();
  }
}

export async function loadPhoto(id: string): Promise<string | null> {
  if (!hasIndexedDb()) {
    return memoryFallback.get(id) ?? null;
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openPhotoDb();
    const record = await new Promise<unknown>((resolve, reject) => {
      if (!db) {
        reject(new Error("Database unavailable"));
        return;
      }
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error ?? new Error("Failed to read photo"));
    });

    if (record === null || record === undefined) {
      return null;
    }
    if (typeof record === "string") {
      return record;
    }
    if (typeof Blob !== "undefined" && record instanceof Blob) {
      return await blobToDataUrl(record);
    }
    return null;
  } catch {
    return memoryFallback.get(id) ?? null;
  } finally {
    db?.close();
  }
}

export async function deletePhoto(id: string): Promise<void> {
  memoryFallback.delete(id);
  if (!hasIndexedDb()) {
    return;
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openPhotoDb();
    await new Promise<void>((resolve, reject) => {
      if (!db) {
        reject(new Error("Database unavailable"));
        return;
      }
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onerror = () => reject(req.error ?? new Error("Failed to delete photo"));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to commit photo delete"));
    });
  } catch {
    // Graceful no-op when IndexedDB fails.
  } finally {
    db?.close();
  }
}

export async function clearAllPhotos(): Promise<void> {
  memoryFallback.clear();
  if (!hasIndexedDb()) {
    return;
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openPhotoDb();
    await new Promise<void>((resolve, reject) => {
      if (!db) {
        reject(new Error("Database unavailable"));
        return;
      }
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.clear();
      req.onerror = () => reject(req.error ?? new Error("Failed to clear photos"));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to commit photo clear"));
    });
  } catch {
    // Graceful no-op when IndexedDB fails.
  } finally {
    db?.close();
  }
}
