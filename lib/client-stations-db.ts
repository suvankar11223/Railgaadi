// Client-side lazy station coordinate lookup.
//
// Full stations.json is 1.2MB; inlining it via a static import bloated the
// /train/[id] client chunk. Instead we fetch a compact code -> [lat, lng] map
// (285KB) from /public/stations-coords.json, lazily, and cache it in memory.

export type StationCoords = { lat: number; lng: number };

let coordsPromise: Promise<Record<string, [number, number]>> | null = null;
let coords: Record<string, [number, number]> = {};

function loadCoords(): Promise<Record<string, [number, number]>> {
  if (!coordsPromise) {
    coordsPromise = fetch('/stations-coords.json')
      .then((res) => {
        if (!res.ok) throw new Error(`stations-coords fetch failed: ${res.status}`);
        return res.json();
      })
      .then((data: Record<string, [number, number]>) => {
        coords = data;
        return data;
      })
      .catch((err) => {
        coordsPromise = null; // allow retry
        throw err;
      });
  }
  return coordsPromise;
}

/**
 * Look up station coordinates by code (e.g., "NDLS").
 * Returns { lat, lng } or null if not found.
 */
export async function getStationCoordsClient(code: string): Promise<StationCoords | null> {
  await loadCoords();
  const pair = coords[code.toUpperCase()];
  if (!pair) return null;
  return { lat: pair[0], lng: pair[1] };
}

export function isStationsReady(): boolean {
  return Object.keys(coords).length > 0;
}
