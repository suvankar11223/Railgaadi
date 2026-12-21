import 'server-only';
import { Redis } from '@upstash/redis';

// Memory first, then Upstash Redis when configured, so server instances share results.

interface Entry {
  value: unknown;
  expiresAt: number;
}

const memory = new Map<string, Entry>();
const MAX_ENTRIES = 5000;

export const CACHE_TTL = { weather: 15 * 60, terrain: 24 * 3600, elevation: 7 * 24 * 3600 } as const;

let redis: Redis | null | undefined;
function getRedis(): Redis | null {
  if (redis === undefined) {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    redis = url && token ? new Redis({ url, token }) : null;
  }
  return redis;
}

function remember(key: string, entry: Entry) {
  memory.delete(key);
  memory.set(key, entry);
  // Map keeps insertion order, so the first key is the oldest.
  if (memory.size > MAX_ENTRIES) memory.delete(memory.keys().next().value!);
}

export async function getCached<T>(key: string): Promise<T | null> {
  const hit = memory.get(key);
  if (hit && Date.now() < hit.expiresAt) return hit.value as T;
  memory.delete(key);

  try {
    // The expiry is stored with the value, so a copy in memory never outlives the original.
    const entry = await getRedis()?.get<Entry>(key);
    if (!entry || Date.now() >= entry.expiresAt) return null;
    remember(key, entry);
    return entry.value as T;
  } catch (err) {
    console.warn('[cache] Redis read failed:', err);
    return null;
  }
}

export async function setCached<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
  const entry = { value, expiresAt: Date.now() + ttlSeconds * 1000 };
  remember(key, entry);
  try {
    await getRedis()?.set(key, entry, { ex: ttlSeconds });
  } catch (err) {
    console.warn('[cache] Redis write failed:', err);
  }
}

const inflight = new Map<string, Promise<unknown>>();

/** Requests for the same key at the same moment share one call. */
export function coalesceRequest<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const running = inflight.get(key);
  if (running) return running as Promise<T>;
  const promise = fn().finally(() => inflight.delete(key));
  inflight.set(key, promise);
  return promise;
}
