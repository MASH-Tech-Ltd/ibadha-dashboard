/**
 * Lightweight in-memory + sessionStorage SWR (stale-while-revalidate) cache
 * for IBADAH admin dashboard. Allows 0ms instant rendering on navigation and reload
 * while silently refreshing data in the background.
 */
const cacheStore = new Map<string, { data: unknown; updatedAt: number }>();
const STORAGE_PREFIX = "ibadah_swr:";
const MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes

export function getClientCache<T>(key: string): T | null {
  const entry = cacheStore.get(key);
  if (entry) {
    return entry.data as T;
  }

  if (typeof window !== "undefined") {
    try {
      const raw = sessionStorage.getItem(`${STORAGE_PREFIX}${key}`);
      if (raw) {
        const parsed = JSON.parse(raw) as { data: T; updatedAt: number };
        if (Date.now() - parsed.updatedAt < MAX_AGE_MS) {
          cacheStore.set(key, parsed);
          return parsed.data;
        }
        sessionStorage.removeItem(`${STORAGE_PREFIX}${key}`);
      }
    } catch {
      // Ignore storage errors
    }
  }

  return null;
}

export function setClientCache<T>(key: string, data: T): T {
  if (cacheStore.size > 200) {
    const oldestKey = cacheStore.keys().next().value;
    if (oldestKey) cacheStore.delete(oldestKey);
  }
  const entry = { data, updatedAt: Date.now() };
  cacheStore.set(key, entry);

  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(entry));
    } catch {
      // Ignore quota exceeded
    }
  }
  return data;
}

export function invalidateClientCache(prefix: string): void {
  for (const key of cacheStore.keys()) {
    if (key.startsWith(prefix)) {
      cacheStore.delete(key);
    }
  }
  if (typeof window !== "undefined") {
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(`${STORAGE_PREFIX}${prefix}`)) {
          sessionStorage.removeItem(k);
        }
      }
    } catch {
      // Ignore
    }
  }
}

export function clearAllClientCache(): void {
  cacheStore.clear();
  if (typeof window !== "undefined") {
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX)) {
          sessionStorage.removeItem(k);
        }
      }
    } catch {
      // Ignore
    }
  }
}
