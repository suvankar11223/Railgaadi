import { openDB, IDBPDatabase } from 'idb';
import { LiveJourney } from '@/types/train';

const DB_NAME = 'railgaadi-offline';
const DB_VERSION = 2; // raise this when the shape of LiveJourney changes
const STORE_NAME = 'journeys';
const MAX_ENTRIES = 50;

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB() {
  if (typeof indexedDB === 'undefined') throw new Error('IndexedDB not available');
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // Saved journeys from an older version have a different shape, so start again.
        if (db.objectStoreNames.contains(STORE_NAME)) db.deleteObjectStore(STORE_NAME);
        db.createObjectStore(STORE_NAME);
      },
    });
  }
  return dbPromise;
}

export async function cacheJourney(trainId: string, journey: LiveJourney): Promise<void> {
  try {
    const db = await getDB();
    await db.put(STORE_NAME, { data: journey, ts: Date.now() }, trainId);

    // Evict oldest if over limit
    const keys = await db.getAllKeys(STORE_NAME);
    if (keys.length > MAX_ENTRIES) {
      // Get all entries to sort by timestamp
      const entries = await Promise.all(keys.map(async (key) => {
        const val = await db.get(STORE_NAME, key);
        return { key, ts: val?.ts || 0 };
      }));
      entries.sort((a, b) => a.ts - b.ts);
      const toDelete = entries.slice(0, keys.length - MAX_ENTRIES);
      for (const { key } of toDelete) {
        await db.delete(STORE_NAME, key);
      }
    }
  } catch {
    // IndexedDB unavailable — silent fail
  }
}

export async function getCachedJourney(trainId: string): Promise<LiveJourney | null> {
  try {
    const db = await getDB();
    const entry = await db.get(STORE_NAME, trainId);
    if (!entry) return null;

    const journey = entry.data as LiveJourney;
    // Mark as stale if data is older than 5 minutes
    const dataAge = Date.now() - new Date(journey.lastUpdated).getTime();
    const isStale = dataAge > 5 * 60_000;

    // Clone to avoid mutating cached object
    return { ...journey, dataFreshness: isStale ? 'stale' : journey.dataFreshness };
  } catch {
    return null;
  }
}

export async function getAllCachedTrainIds(): Promise<string[]> {
  try {
    const db = await getDB();
    return (await db.getAllKeys(STORE_NAME)) as string[];
  } catch {
    return [];
  }
}
