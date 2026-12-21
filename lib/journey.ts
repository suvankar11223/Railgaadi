import 'server-only';
import { env } from '@/config/env';
import type { LiveJourney, Station } from '@/types/train';
import { coalesceRequest, getCached, setCached } from './cache';
import { fetchLive, QuotaExceededError, toJourney } from './railradar';
import { getRouteGeometry } from './routes';
import { getStationCoords, trains } from './trains-db';

const QUOTA_KEY = 'railradar:quota-exceeded';
const QUOTA_PAUSE_SECONDS = 15 * 60;
const FALLBACK_SECONDS = 60; // short, so live data returns soon after an outage

/** Live data failed and the train is not in the local list, so nothing can be shown. */
export class LiveUnavailableError extends Error {}

export const isTrainNumber = (id: string) => /^\d{4,5}$/.test(id);

async function timetableOnly(number: string, reason: LiveJourney['fallbackReason']): Promise<LiveJourney | null> {
  const train = trains.get(number);
  if (!train) return null;

  const stop = (code: string, name: string, distance: number): Station => ({
    code,
    name,
    lat: getStationCoords(code)?.lat ?? 0,
    lng: getStationCoords(code)?.lng ?? 0,
    scheduledArrival: '--:--',
    scheduledDeparture: '--:--',
    delayMinutes: 0,
    distanceKm: distance,
    status: 'upcoming',
  });
  const stations = [stop(train.fc, train.f, 0), stop(train.tc, train.t, train.d)];

  return {
    trainId: number,
    number,
    name: train.nm,
    origin: { code: train.fc, name: train.f },
    destination: { code: train.tc, name: train.t },
    currentLocation: { lat: stations[0].lat, lng: stations[0].lng },
    status: 'unknown',
    delayMinutes: 0,
    averageSpeedKmh: null,
    distanceCoveredKm: 0,
    remainingDistanceKm: train.d,
    totalDistanceKm: train.d,
    completionPercentage: 0,
    lastUpdated: new Date().toISOString(),
    ETA: 'Not available',
    stations,
    routeGeometry: await getRouteGeometry(number),
    dataFreshness: 'fallback',
    positionSource: 'fallback',
    isFallback: true,
    fallbackReason: reason,
  };
}

async function timetableOrThrow(number: string, reason: 'quota' | 'unavailable') {
  const journey = await timetableOnly(number, reason);
  if (!journey) throw new LiveUnavailableError(`No live or timetable data for ${number}`);
  return journey;
}

async function load(number: string): Promise<LiveJourney | null> {
  if (!env.RAILRADAR_API_KEY) return timetableOrThrow(number, 'unavailable');
  if (await getCached<boolean>(QUOTA_KEY)) return timetableOrThrow(number, 'quota');
  try {
    const raw = await fetchLive(number);
    if (raw) return toJourney(raw, await getRouteGeometry(number));
    return timetableOnly(number, 'unavailable');
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      // Stop calling for a while instead of spending every visit on a refused request.
      await setCached(QUOTA_KEY, true, QUOTA_PAUSE_SECONDS);
      return timetableOrThrow(number, 'quota');
    }
    console.warn(`[journey] live data failed for ${number}:`, err instanceof Error ? err.message : err);
    return timetableOrThrow(number, 'unavailable');
  }
}

/** Live journey, or timetable details when live data is unavailable. Null for an unknown train. */
export async function getJourney(number: string): Promise<{ journey: LiveJourney | null; cached: boolean }> {
  const key = `live:v2:${number}`;
  const cached = await getCached<LiveJourney>(key);
  if (cached) return { journey: cached, cached: true };

  const journey = await coalesceRequest(key, async () => {
    const fresh = await load(number);
    if (fresh) await setCached(key, fresh, fresh.isFallback ? FALLBACK_SECONDS : env.LIVE_CACHE_SECONDS);
    return fresh;
  });
  return { journey, cached: false };
}

/** Route line without calling the live API. */
export async function getRouteLine(number: string): Promise<[number, number][]> {
  const line = await getRouteGeometry(number);
  if (line) return line;
  const train = trains.get(number);
  const ends = train ? [getStationCoords(train.fc), getStationCoords(train.tc)] : [];
  return ends.flatMap((c) => (c ? [[c.lng, c.lat] as [number, number]] : []));
}
