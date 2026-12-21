import { fail, isRateLimited, ok } from '@/lib/api';
import { CACHE_TTL, coalesceRequest, getCached, setCached } from '@/lib/cache';
import { getElevationProfile } from '@/lib/elevation';
import { getRouteLine, isTrainNumber } from '@/lib/journey';
import type { AnalyticsResponse } from '@/types/analytics';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isTrainNumber(id)) return fail(request, 400, 'Train numbers have 4 or 5 digits');
  if (isRateLimited(request)) return fail(request, 429, 'Too many requests. Try again in a minute.');

  const key = `elevation:v1:${id}`;
  const cached = await getCached<AnalyticsResponse>(key);
  if (cached) return ok(request, cached, true);
  try {
    const profile = await coalesceRequest(key, async () => getElevationProfile(await getRouteLine(id)));
    const result: AnalyticsResponse = {
      trainId: id,
      highestElevationM: profile.length ? Math.max(...profile.map((p) => p.elevationM)) : null,
      elevationProfile: profile,
    };
    await setCached(key, result, CACHE_TTL.elevation);
    return ok(request, result);
  } catch (err) {
    console.warn('[api/analytics]', err instanceof Error ? err.message : err);
    return fail(request, 503, 'Elevation data is unavailable right now');
  }
}
