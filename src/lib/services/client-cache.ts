/** Client-side 5-minute TTL cache for public GET JSON responses. */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const DEFAULT_TTL_MS = 5 * 60 * 1000;

export function cacheGet<T>(key: string): T | null {
  const entry = cache.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

export function cacheSet<T>(key: string, value: T, ttlMs = DEFAULT_TTL_MS): void {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export async function cachedFetchJson<T>(
  key: string,
  url: string,
  init?: RequestInit,
  ttlMs = DEFAULT_TTL_MS
): Promise<T> {
  const cached = cacheGet<T>(key);
  if (cached !== null) return cached;

  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`fetch failed: ${response.status}`);
  const value = (await response.json()) as T;
  cacheSet(key, value, ttlMs);
  return value;
}

export function clearClientCache(): void {
  cache.clear();
}
