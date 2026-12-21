import { fail, isRateLimited, ok } from '@/lib/api';
import { CACHE_TTL, coalesceRequest, getCached, setCached } from '@/lib/cache';
import { getWeather, type WeatherData } from '@/lib/weather';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const lat = Number.parseFloat(params.get('lat') ?? '');
  const lng = Number.parseFloat(params.get('lng') ?? '');
  // India and its neighbours. This stops the API key being used for the rest of the world.
  if (!(lat >= 5 && lat <= 38 && lng >= 66 && lng <= 99)) return fail(request, 400, 'lat and lng must be a location in India');
  if (isRateLimited(request)) return fail(request, 429, 'Too many requests. Try again in a minute.');

  const key = `weather:v2:${lat.toFixed(1)}:${lng.toFixed(1)}`;
  const cached = await getCached<WeatherData>(key);
  if (cached) return ok(request, cached, true);
  try {
    const weather = await coalesceRequest(key, () => getWeather(lat, lng));
    await setCached(key, weather, CACHE_TTL.weather);
    return ok(request, weather);
  } catch (err) {
    console.warn('[api/weather]', err instanceof Error ? err.message : err);
    return fail(request, 503, 'Weather is unavailable right now');
  }
}
