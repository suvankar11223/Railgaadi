import { beforeEach, expect, it, vi } from 'vitest';
import { getElevationProfile } from '@/lib/elevation';
import { distanceKm, pointAlong, sampleLine, type LngLat } from '@/lib/geo';
import { buildQuery, getTerrainFeatures, toFeatures } from '@/lib/terrain';

const LINE: LngLat[] = [[72.8, 19], [75, 23], [77.2, 28.6]];

beforeEach(() => {
  vi.resetModules();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

// These three used to return invented values when the service failed.
it('elevation, terrain and weather fail instead of inventing data', async () => {
  vi.stubEnv('OPENWEATHER_API_KEY', 'test');
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
  await expect(getElevationProfile(LINE)).rejects.toThrow();
  await expect(getTerrainFeatures(LINE)).rejects.toThrow();

  const { GET } = await import('@/app/api/weather/route');
  const res = await GET(new Request('http://test/api/weather?lat=28.6&lng=77.2'));
  expect(res.status).toBe(503);
  expect((await res.json()).data).toBeUndefined();
});

it('elevation pairs each reading with its distance along the route', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ elevation: [10, 500, 216] })));
  const profile = await getElevationProfile(LINE);
  expect(profile.map((p) => p.elevationM)).toEqual([10, 500, 216]);
  expect(profile[0].distanceKm).toBe(0);
  expect(profile[2].distanceKm).toBeGreaterThan(profile[1].distanceKm);
});

it('places are ordered along the route, named, and not repeated', () => {
  const peak = (name: string | undefined, lat: number, lon: number) => ({ lat, lon, tags: { natural: 'peak', ...(name && { name }) } });
  const features = toFeatures([peak('North', 28.5, 77.1), peak('South', 19.1, 72.9), peak('South', 19.1, 72.9), peak(undefined, 23, 75)], LINE);
  expect(features.map((f) => f.name)).toEqual(['South', 'North']);
  expect(buildQuery(LINE)).toContain('around:');
});

it('measures distances and points on a line', () => {
  expect(distanceKm([72.8777, 19.076], [77.209, 28.6139])).toBeCloseTo(1148, -1);
  expect(pointAlong(LINE, 0)).toEqual(LINE[0]);
  expect(pointAlong(LINE, 100)).toEqual(LINE[2]);
  expect(pointAlong([], 50)).toBeNull();
  expect(sampleLine(Array.from({ length: 500 }, (_, i): LngLat => [70 + i / 100, 20]), 100)).toHaveLength(100);
});
