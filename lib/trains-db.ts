// Lightweight train database for client-side search.
// Uses stripped index (640KB) instead of full DB (24.5MB).
// Route geometry loaded on-demand from server only.

import trainIndex from '../data/train-index.json';
import { buildTrie, searchTrie, TrieNode } from './search-trie';

// ─── Types ───
export interface TrainIndexEntry {
  n: string;   // number
  nm: string;  // name
  f: string;   // from station name
  fc: string;  // from station code
  t: string;   // to station name
  tc: string;  // to station code
  ty: string;  // type (Rajdhani, Express, etc.)
  d: number;   // distance km
}

// Backward-compatible type (used by data-sources.ts fallback)
export interface TrainEntry {
  number: string;
  name: string;
  from: string;
  fromCode: string;
  to: string;
  toCode: string;
  type?: string;
  distance?: number;
  routeCoords?: [number, number][];
}

// ─── Load stripped index ───
const INDEX: TrainIndexEntry[] = trainIndex as TrainIndexEntry[];

// ─── Build search indexes ───
const byNumber = new Map<string, TrainIndexEntry>();
let trie: TrieNode | null = null;

// Build number index
for (const train of INDEX) {
  byNumber.set(train.n, train);
}

// Build trie lazily (on first search)
function getTrie(): TrieNode {
  if (!trie) {
    trie = buildTrie(INDEX);
  }
  return trie;
}

/**
 * Search trains from the lightweight index.
 * O(k) trie lookup — instant even with 5000+ trains.
 */
export function searchLocalTrains(query: string): TrainIndexEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    // Return popular trains (Rajdhani, Shatabdi, Vande Bharat)
    return INDEX.filter(t => {
      const n = t.n;
      return n.startsWith('12') || n.startsWith('22') || n.startsWith('20');
    }).slice(0, 12);
  }

  // Direct number match (O(1))
  const exact = byNumber.get(q);
  if (exact) return [exact];

  // Trie prefix search (O(k))
  const indices = searchTrie(getTrie(), q, 15);
  if (indices.length > 0) {
    return indices.map(i => INDEX[i]);
  }

  // Fallback: from/to station name scan
  const results: TrainIndexEntry[] = [];
  for (const train of INDEX) {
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
 * Get a train by number (O(1) lookup).
 */
export function getTrainByNumber(number: string): TrainIndexEntry | undefined {
  return byNumber.get(number);
}

/**
 * Convert index entry to backward-compatible TrainEntry.
 * Used by data-sources.ts static fallback.
 */
export function indexToEntry(index: TrainIndexEntry): TrainEntry {
  return {
    number: index.n,
    name: index.nm,
    from: index.f,
    fromCode: index.fc,
    to: index.t,
    toCode: index.tc,
    type: index.ty,
    distance: index.d,
  };
}

/**
 * Get total train count.
 */
export function getTrainCount(): number {
  return INDEX.length;
}
