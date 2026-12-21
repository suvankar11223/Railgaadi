import { cumulativeKm, distanceKm, sampleLine, type LngLat } from './geo';

export interface TerrainFeature {
  type: 'bridge' | 'tunnel' | 'river' | 'mountain' | 'tourist' | 'city';
  name: string;
  lat: number;
  lng: number;
  /** Distance from the origin, measured along the route. */
  distanceKm: number;
}

interface OsmElement {
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const MAX_PER_TYPE = 8;

export function buildQuery(route: LngLat[]): string {
  const line = sampleLine(route, 120).map(([lng, lat]) => `${lat.toFixed(4)},${lng.toFixed(4)}`).join(',');
  return `[out:json][timeout:25];
(
  way(around:300,${line})["railway"="rail"]["bridge"]["bridge:name"];
  way(around:300,${line})["railway"="rail"]["tunnel"="yes"]["name"];
  way(around:200,${line})["waterway"="river"]["name"];
  node(around:5000,${line})["natural"="peak"]["name"];
  node(around:3000,${line})["tourism"="attraction"]["name"];
  node(around:5000,${line})["place"="city"]["name"];
);
out center tags 400;`;
}

function typeOf(tags: Record<string, string>): TerrainFeature['type'] {
  if (tags.bridge) return 'bridge';
  if (tags.tunnel) return 'tunnel';
  if (tags.waterway) return 'river';
  if (tags.natural === 'peak') return 'mountain';
  if (tags.place) return 'city';
  return 'tourist';
}

export function toFeatures(elements: OsmElement[], route: LngLat[]): TerrainFeature[] {
  const line = sampleLine(route, 300);
  const km = cumulativeKm(line);
  const seen = new Set<string>();
  const counts: Record<string, number> = {};
  const features: TerrainFeature[] = [];

  for (const el of elements) {
    const tags = el.tags ?? {};
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    const name = tags['bridge:name'] || tags['name:en'] || tags.name;
    if (lat === undefined || lng === undefined || !name) continue;

    const type = typeOf(tags);
    if (seen.has(`${type}:${name}`)) continue;
    seen.add(`${type}:${name}`);

    let nearest = 0;
    let best = Infinity;
    line.forEach((point, i) => {
      const d = distanceKm(point, [lng, lat]);
      if (d < best) [best, nearest] = [d, i];
    });
    features.push({ type, name, lat, lng, distanceKm: Math.round(km[nearest]) });
  }

  return features
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .filter((f) => (counts[f.type] = (counts[f.type] ?? 0) + 1) <= MAX_PER_TYPE);
}

/** Named places within a few kilometres of the line. Throws when OpenStreetMap's Overpass API is unavailable. */
export async function getTerrainFeatures(route: LngLat[]): Promise<TerrainFeature[]> {
  if (route.length < 2) return [];
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'RailGaadi (github.com/suvankar11223/Railgaadi)' },
    body: new URLSearchParams({ data: buildQuery(route) }),
    signal: AbortSignal.timeout(28_000),
  });
  if (!res.ok) throw new Error(`Overpass responded ${res.status}`);
  const json = (await res.json()) as { elements?: OsmElement[] };
  return toFeatures(json.elements ?? [], route);
}
