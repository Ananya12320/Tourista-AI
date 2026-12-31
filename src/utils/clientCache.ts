export const CLIENT_CACHE_TTL_MS = 30 * 60 * 1000;
const STORAGE_PREFIX = 'tourista_cache_v1::';
const MAX_MEMORY_ENTRIES = 60;
const MAX_STORAGE_ENTRIES = 30;

interface CacheEnvelope<T> {
  value: T;
  timestamp: number;
}

const memoryCache = new Map<string, CacheEnvelope<unknown>>();

function getStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Storage disabled or unavailable
  }
  return null;
}

function trimMemoryCache() {
  while (memoryCache.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (!oldestKey) break;
    memoryCache.delete(oldestKey);
  }
}

function trimStorageCache(storage: Storage) {
  try {
    const keys: Array<{ key: string; timestamp: number }> = [];
    for (let i = 0; i < storage.length; i += 1) {
      const k = storage.key(i);
      if (!k || !k.startsWith(STORAGE_PREFIX)) continue;
      let timestamp = 0;
      try {
        const raw = storage.getItem(k);
        if (raw) {
          const parsed = JSON.parse(raw) as { timestamp?: unknown };
          if (typeof parsed.timestamp === 'number') timestamp = parsed.timestamp;
        }
      } catch {
        // Corrupt entry gets evicted first
      }
      keys.push({ key: k, timestamp });
    }
    if (keys.length < MAX_STORAGE_ENTRIES) return;
    keys.sort((a, b) => a.timestamp - b.timestamp);
    const toDelete = keys.length - MAX_STORAGE_ENTRIES + 1;
    for (let i = 0; i < toDelete; i += 1) {
      storage.removeItem(keys[i].key);
    }
  } catch {
    // Ignore storage cleanup errors
  }
}

export function getCachedValue<T>(
  namespace: string,
  key: string,
  ttlMs = CLIENT_CACHE_TTL_MS,
  now = Date.now(),
): T | null {
  const fullKey = `${STORAGE_PREFIX}${namespace}::${key}`;
  const mem = memoryCache.get(fullKey) as CacheEnvelope<T> | undefined;
  if (mem) {
    if (now - mem.timestamp < ttlMs) {
      return mem.value;
    }
    memoryCache.delete(fullKey);
  }

  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(fullKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (!parsed || typeof parsed.timestamp !== 'number' || now - parsed.timestamp >= ttlMs) {
      storage.removeItem(fullKey);
      return null;
    }
    trimMemoryCache();
    memoryCache.set(fullKey, parsed);
    return parsed.value;
  } catch {
    return null;
  }
}

export function setCachedValue<T>(
  namespace: string,
  key: string,
  value: T,
  now = Date.now(),
): void {
  const fullKey = `${STORAGE_PREFIX}${namespace}::${key}`;
  const envelope: CacheEnvelope<T> = { value, timestamp: now };
  trimMemoryCache();
  memoryCache.set(fullKey, envelope);

  const storage = getStorage();
  if (!storage) return;

  try {
    trimStorageCache(storage);
    storage.setItem(fullKey, JSON.stringify(envelope));
  } catch {
    // Ignore quota exceeded or private mode storage errors
  }
}

export function clearClientCacheForTests(): void {
  memoryCache.clear();
  const storage = getStorage();
  if (!storage) return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const k = storage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) toRemove.push(k);
    }
    for (const k of toRemove) storage.removeItem(k);
  } catch {
    // Ignore
  }
}
