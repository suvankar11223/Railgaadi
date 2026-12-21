import 'server-only';
import { env } from '@/config/env';
import type { LiveJourney, Station } from '@/types/train';
import { coalesceRequest, getCached, setCached } from './cache';
import { fetchLive, freshnessOf, QuotaExceededError, toJourney } from './railradar';
import { getRouteGeometry } from './routes';
import { getStationCoords, trains } from './trains-db';

const QUOTA_KEY = 'railradar:quota-exceeded';
const LOW_QUOTA = 100;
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
    delayMinutes: null,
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
    speedKmh: null,
    averageSpeedKmh: null,
    hasExceptions: false,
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

/** How long to reuse a live result. Longer when it will not change soon or few requests are left. */
export function liveSeconds(journey: LiveJourney, remaining: number | null): number {
  if (journey.status === 'completed' || journey.status === 'cancelled') return 30 * 60;
  const base = remaining !== null && remaining < LOW_QUOTA ? env.LIVE_CACHE_SECONDS * 3 : env.LIVE_CACHE_SECONDS;
  return journey.status === 'not_started' ? Math.max(base, 15 * 60) : base;
}

async function load(number: string): Promise<{ journey: LiveJourney | null; seconds: number }> {
  const fallback = async (reason: 'quota' | 'unavailable') => ({ journey: await timetableOrThrow(number, reason), seconds: FALLBACK_SECONDS });

  if (!env.RAILRADAR_API_KEY) return fallback('unavailable');
  if (await getCached<boolean>(QUOTA_KEY)) return fallback('quota');
  try {
    const { data, remaining } = await fetchLive(number);
    // RailRadar has nothing for this train, so asking again soon would waste requests.
    if (!data) return { journey: await timetableOnly(number, 'unavailable'), seconds: 30 * 60 };
    const journey = toJourney(data, await getRouteGeometry(number));
    return { journey, seconds: liveSeconds(journey, remaining) };
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      await setCached(QUOTA_KEY, true, err.retryAfterSeconds);
      return fallback('quota');
    }
    console.warn(`[journey] live data failed for ${number}:`, err instanceof Error ? err.message : err);
    return fallback('unavailable');
  }
}

interface Result {
  journey: LiveJourney | null;
  cached: boolean;
}

/**
 * Live journey, or timetable details when live data is unavailable. Null for an unknown train.
 * `mayFetch` is asked only when a new RailRadar request is needed, so one visitor cannot use up the quota.
 */
export async function getJourney(number: string, mayFetch: () => boolean = () => true): Promise<Result> {
  const key = `live:v3:${number}`;
  const cached = await getCached<{ journey: LiveJourney | null }>(key);
  if (cached) {
    const { journey } = cached;
    // A saved result gets older while it waits, so work out its age again.
    const aged = journey && !journey.isFallback ? { ...journey, dataFreshness: freshnessOf(journey.lastUpdated) } : journey;
    return { journey: aged, cached: true };
  }
  if (!mayFetch()) return { journey: await timetableOrThrow(number, 'quota'), cached: false };

  const journey = await coalesceRequest(key, async () => {
    const { journey, seconds } = await load(number);
    await setCached(key, { journey }, seconds);
    return journey;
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
