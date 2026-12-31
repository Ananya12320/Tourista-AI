import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLIENT_CACHE_TTL_MS,
  clearClientCacheForTests,
  getCachedValue,
  setCachedValue,
} from './clientCache';

function createMockLocalStorage() {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

test('caches values in memory and localStorage for 30 minutes', () => {
  const mockStorage = createMockLocalStorage();
  (globalThis as unknown as { localStorage?: Storage }).localStorage =
    mockStorage as unknown as Storage;
  clearClientCacheForTests();

  const t0 = 1_000_000;
  setCachedValue('chat', 'en::mysore', { reply: 'Visit Mysore Palace' }, t0);

  // Within 30 minutes -> hit
  const hit = getCachedValue<{ reply: string }>(
    'chat',
    'en::mysore',
    CLIENT_CACHE_TTL_MS,
    t0 + 29 * 60 * 1000,
  );
  assert.deepEqual(hit, { reply: 'Visit Mysore Palace' });

  // After 30 minutes -> expired
  const expired = getCachedValue<{ reply: string }>(
    'chat',
    'en::mysore',
    CLIENT_CACHE_TTL_MS,
    t0 + CLIENT_CACHE_TTL_MS + 1,
  );
  assert.equal(expired, null);

  clearClientCacheForTests();
  delete (globalThis as unknown as { localStorage?: Storage }).localStorage;
});
