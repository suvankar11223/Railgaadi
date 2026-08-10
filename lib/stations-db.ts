// Static database of Indian railway stations with GPS coordinates.
// Seeded from datameet/railways (CC0 license).
// Used for: map markers, station info, coordinate lookups.

import stationsData from '../data/stations.json';

export interface StationEntry {
  code: string;
  name: string;
  lat: number;
  lng: number;
  state: string;
  zone: string;
}

// Load seeded data (8989 stations)
export const STATIONS_DB: StationEntry[] = (stationsData as any[]).map((s) => ({
  code: s.code,
  name: s.name,
  lat: s.lat || 0,
  lng: s.lng || 0,
  state: s.state || '',
  zone: s.zone || '',
}));

// Build indexes for fast lookup
const byCode = new Map<string, StationEntry>();
const byName = new Map<string, StationEntry[]>();

for (const station of STATIONS_DB) {
  byCode.set(station.code.toUpperCase(), station);

  // Index by name words
  const words = station.name.toLowerCase().split(/\s+/);
  for (const word of words) {
    if (word.length < 2) continue;
    const existing = byName.get(word) || [];
    existing.push(station);
    byName.set(word, existing);
  }
}

/**
 * Look up a station by code (e.g., "NDLS", "MAS").
 * Returns null if not found.
 */
export function getStationByCode(code: string): StationEntry | null {
  return byCode.get(code.toUpperCase()) || null;
}

/**
 * Search stations by name or code.
 * Returns up to 10 results.
 */
export function searchStations(query: string): StationEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  // Direct code match
  const exact = byCode.get(q.toUpperCase());
  if (exact) return [exact];

  // Name search using index
  const matches = new Set<StationEntry>();
  for (const [word, stations] of byName) {
    if (word.includes(q) || q.includes(word)) {
      for (const s of stations) {
        matches.add(s);
        if (matches.size >= 10) break;
      }
    }
    if (matches.size >= 10) break;
  }

  return Array.from(matches);
}

/**
 * Get coordinates for a station code.
 * Returns [lng, lat] or null.
 */
export function getStationCoords(code: string): [number, number] | null {
  const station = byCode.get(code.toUpperCase());
  if (!station || !station.lat || !station.lng) return null;
  return [station.lng, station.lat];
}
