import { Redis } from '@upstash/redis';

// ─── Tier 1: In-memory (per-invocation, ~0ms) ───
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}
const memoryCache = new Map<string, CacheEntry<any>>();
const MAX_MEMORY_CACHE = 10_000;

// ─── Tier 2: Upstash Redis (shared, ~5-20ms) ───
let redis: Redis | null = null;

function getRedis(): Redis | null {
  if (redis) return redis;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    redis = new Redis({ url, token });
    return redis;
  } catch (e) {
    console.warn('[cache] Failed to init Upstash Redis:', e);
    return null;
  }
}

// ─── Request Coalescing ───
const inflight = new Map<string, Promise<any>>();

/**
 * Deduplicate concurrent requests for the same key.
 * If 200 users request Train #12951 within 1 second,
 * only 1 API call is made.
 */
export async function coalesceRequest<T>(key: string, fn: () => Promise<T>): Promise<T> {
  if (inflight.has(key)) return inflight.get(key)!;
  const promise = fn();
  inflight.set(key, promise);
  try {
    return await promise;
  } finally {
    inflight.delete(key);
  }
}

// ─── Tiered TTLs ───
export const CACHE_TTL = {
  live: 30,           // Live train position — 30s
  schedule: 86400,    // Train schedule — 24 hours
  route: 86400,       // Route geometry — 24 hours
  search: 300,        // Search results — 5 minutes
  weather: 900,       // Weather data — 15 minutes
  terrain: 86400,     // Terrain POIs — 24 hours
  analytics: 300,     // Analytics — 5 minutes
  station: 604800,    // Station data — 7 days
} as const;

// ─── 3-Tier Cache Get ───
export async function getCached<T>(key: string): Promise<T | null> {
  // Tier 1: In-memory (instant)
  const mem = memoryCache.get(key);
  if (mem && Date.now() < mem.expiresAt) {
    return mem.value as T;
  }
  // Don't delete — might still be useful as stale data
  const isStale = mem && Date.now() < mem.expiresAt + 60_000; // 1 min grace

  // Tier 2: Upstash Redis
  const r = getRedis();
  if (r) {
    try {
      // Upstash auto-parses JSON — don't double-parse
      const raw = await r.get<T>(key);
      if (raw) {
        // Re-populate in-memory cache (short TTL for request coalescing)
        memoryCache.set(key, { value: raw, expiresAt: Date.now() + 30_000 });
        return raw;
      }
    } catch (e) {
      console.warn('[cache] Redis GET failed:', e);
    }
  }

  // Return stale in-memory data if available (stale-while-revalidate)
  if (isStale && mem) {
    return mem.value as T;
  }

  return null;
}

// ─── 3-Tier Cache Set ───
export async function setCached<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
  // Tier 1: In-memory (with LRU eviction)
  if (memoryCache.size >= MAX_MEMORY_CACHE) {
    // Evict oldest 10% instead of clearing everything
    const entries = Array.from(memoryCache.entries())
      .sort((a, b) => a[1].expiresAt - b[1].expiresAt);
    const toDelete = entries.slice(0, Math.floor(MAX_MEMORY_CACHE * 0.1));
    for (const [k] of toDelete) memoryCache.delete(k);
  }
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });

  // Tier 2: Upstash Redis
  const r = getRedis();
  if (r) {
    try {
      await r.set(key, value, { ex: ttlSeconds });
    } catch (e) {
      console.warn('[cache] Redis SET failed:', e);
    }
  }
}

// ─── Cache Delete ───
export async function deleteCached(key: string): Promise<void> {
  memoryCache.delete(key);
  const r = getRedis();
  if (r) {
    try {
      await r.del(key);
    } catch (e) {
      console.warn('[cache] Redis DEL failed:', e);
    }
  }
}

// ─── Cache Stats (for debugging) ───
export function getCacheStats() {
  return {
    memoryEntries: memoryCache.size,
    redisConnected: !!getRedis(),
    inflightRequests: inflight.size,
  };
}
