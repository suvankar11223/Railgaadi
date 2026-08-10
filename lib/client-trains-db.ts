// Client-side lazy train database.
//
// The full train index (640KB) lives in /public/train-index.json and is fetched
// lazily + cached in memory. This keeps it OUT of the JS bundle: previously the
// static JSON import in lib/trains-db.ts got inlined into every client chunk
// (home page AND /train/[id]), forcing the browser to parse ~640KB of JSON on
// the main thread during navigation — the main cause of the "laggy select train"
// feeling.
//
// Only a type is imported from lib/trains-db, which is erased at compile time,
// so the server-only JSON import never enters the client bundle.

import { buildTrie, searchTrie, TrieNode } from './search-trie';
import type { TrainIndexEntry } from './trains-db';

let indexPromise: Promise<TrainIndexEntry[]> | null = null;

function loadIndex(): Promise<TrainIndexEntry[]> {
  if (!indexPromise) {
    indexPromise = fetch('/train-index.json')
      .then((res) => {
        if (!res.ok) throw new Error(`train-index fetch failed: ${res.status}`);
        return res.json();
      })
      .catch((err) => {
        indexPromise = null; // allow retry
        throw err;
      });
  }
  return indexPromise;
}

let ready = false;
let byNumber = new Map<string, TrainIndexEntry>();
let trie: TrieNode | null = null;
let indexList: TrainIndexEntry[] = [];

async function ensureReady(): Promise<TrainIndexEntry[]> {
  if (!ready) {
    indexList = await loadIndex();
    byNumber = new Map();
    for (const train of indexList) byNumber.set(train.n, train);
    trie = buildTrie(indexList);
    ready = true;
  }
  return indexList;
}

/**
 * Search trains from the lazy-loaded client index.
 * O(k) trie lookup — instant once the index is in memory.
 */
export async function searchLocalTrainsClient(query: string): Promise<TrainIndexEntry[]> {
  const index = await ensureReady();
  const q = query.trim().toLowerCase();

  if (!q) {
    // Popular trains (Rajdhani, Shatabdi, Vande Bharat)
    return index
      .filter((t) => t.n.startsWith('12') || t.n.startsWith('22') || t.n.startsWith('20'))
      .slice(0, 12);
  }

  // Direct number match (O(1))
  const exact = byNumber.get(q);
  if (exact) return [exact];

  // Trie prefix search (O(k))
  const indices = searchTrie(trie!, q, 15);
  if (indices.length > 0) {
    return indices.map((i) => index[i]);
  }

  // Fallback: from/to station name scan
  const results: TrainIndexEntry[] = [];
  for (const train of index) {
    if (
      train.f.toLowerCase().includes(q) ||
      train.t.toLowerCase().includes(q) ||
      train.fc.toLowerCase() === q ||
      train.tc.toLowerCase() === q
    ) {
      results.push(train);
      if (results.length >= 15) break;
    }
  }

  return results;
}

/**
 * Get a train by number (O(1) lookup once index is loaded).
 */
export async function getTrainByNumberClient(number: string): Promise<TrainIndexEntry | undefined> {
  await ensureReady();
  return byNumber.get(number);
}

/**
 * Warm the in-memory index during idle so navigation/search is instant.
 * Safe to call multiple times; resolves when ready.
 */
export function preloadTrainIndex(): Promise<void> {
  return loadIndex()
    .then(() => ensureReady())
    .then(() => undefined);
}

export function isTrainIndexReady(): boolean {
  return ready;
}
