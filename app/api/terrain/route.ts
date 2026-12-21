import { fail, isRateLimited, ok } from '@/lib/api';
import { CACHE_TTL, coalesceRequest, getCached, setCached } from '@/lib/cache';
import { getRouteLine, isTrainNumber } from '@/lib/journey';
import { getTerrainFeatures, type TerrainFeature } from '@/lib/terrain';

export const maxDuration = 30;

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('trainId') ?? '';
  if (!isTrainNumber(id)) return fail(request, 400, 'Train numbers have 4 or 5 digits');
  if (isRateLimited(request)) return fail(request, 429, 'Too many requests. Try again in a minute.');

  const key = `terrain:v2:${id}`;
  const cached = await getCached<TerrainFeature[]>(key);
  if (cached) return ok(request, cached, true);
  try {
    const features = await coalesceRequest(key, async () => getTerrainFeatures(await getRouteLine(id)));
    await setCached(key, features, CACHE_TTL.terrain);
    return ok(request, features);
  } catch (err) {
    console.warn('[api/terrain]', err instanceof Error ? err.message : err);
    return fail(request, 503, 'Places along the route are unavailable right now');
  }
}
