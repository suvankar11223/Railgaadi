import type { LngLat } from './geo';
import { cumulativeKm, sampleLine } from './geo';

export interface ElevationPoint {
  distanceKm: number;
  elevationM: number;
}

/** Ground elevation along a route (Copernicus DEM via Open-Meteo). Throws when unavailable. */
export async function getElevationProfile(route: LngLat[]): Promise<ElevationPoint[]> {
  if (route.length < 2) return [];
  const points = sampleLine(route, 100); // the API accepts 100 points per request
  const params = new URLSearchParams({
    latitude: points.map((p) => p[1].toFixed(5)).join(','),
    longitude: points.map((p) => p[0].toFixed(5)).join(','),
  });
  const res = await fetch(`https://api.open-meteo.com/v1/elevation?${params}`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Elevation service responded ${res.status}`);
  const { elevation } = (await res.json()) as { elevation?: number[] };
  if (!Array.isArray(elevation) || elevation.length !== points.length) throw new Error('Unexpected elevation response');
  const km = cumulativeKm(points);
  return elevation.map((m, i) => ({ distanceKm: Math.round(km[i]), elevationM: Math.round(m) }));
}
