import 'server-only';
import { env } from '@/config/env';
import type { DataFreshness, JourneyStatus, LiveJourney, Station } from '@/types/train';
import { pointAlong, type LngLat } from './geo';
import { getStationCoords } from './trains-db';

export class QuotaExceededError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super('RailRadar request limit reached');
  }
}

interface RRStation {
  code: string;
  name: string;
  lat?: number;
  lng?: number;
}

interface RRStop {
  stationCode: string;
  stationName?: string;
  isHalt?: boolean;
  lat?: number;
  lng?: number;
  platform?: string;
  scheduledArrival?: string;
  scheduledDeparture?: string;
  actualArrival?: string;
  actualDeparture?: string;
  delayArrival?: number;
  delayDeparture?: number;
  distance?: number;
  status?: string;
}

/** The parts of the live response this app uses. See https://railradar.in/docs/live-train-status */
export interface RRLive {
  trainNumber: string;
  trainName: string;
  lastUpdatedAt?: string;
  status: string;
  train: { source: RRStation; destination: RRStation; distance?: number; avgSpeed?: number };
  currentLocation?: {
    stationCode?: string;
    stationName?: string;
    status?: string;
    lat?: number;
    lng?: number;
    distanceFromOriginKm?: number;
    speedKmh?: number;
  };
  delayMinutes?: number;
  route: RRStop[];
  exceptions?: unknown[];
}

const NO_TIME = '--:--';

function toClock(value?: string): string | undefined {
  if (!value) return undefined;
  if (!value.includes('T')) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
}

/** Adds minutes to an HH:MM time, wrapping past midnight. */
export function addMinutes(clock: string, minutes: number): string {
  const match = /^(\d{1,2}):(\d{2})/.exec(clock);
  if (!match) return clock;
  const total = (((Number(match[1]) * 60 + Number(match[2]) + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function toStation(stop: RRStop, ends: Map<string, RRStation>): Station {
  const coords = stop.lat && stop.lng ? stop : (getStationCoords(stop.stationCode) ?? ends.get(stop.stationCode));
  const raw = (stop.status ?? '').toLowerCase();
  return {
    code: stop.stationCode,
    name: stop.stationName || stop.stationCode,
    lat: coords?.lat || 0,
    lng: coords?.lng || 0,
    scheduledArrival: toClock(stop.scheduledArrival) || NO_TIME,
    scheduledDeparture: toClock(stop.scheduledDeparture) || NO_TIME,
    actualArrival: toClock(stop.actualArrival),
    actualDeparture: toClock(stop.actualDeparture),
    delayMinutes: stop.delayArrival ?? stop.delayDeparture ?? null,
    distanceKm: Math.round(stop.distance || 0),
    status: raw === 'at-station' ? 'current' : ['departed', 'passed', 'arrived'].includes(raw) ? 'passed' : 'upcoming',
    platform: stop.platform,
  };
}

function toStatus(status: string, delay: number): JourneyStatus {
  switch (status) {
    case 'running':
      return delay > 5 ? 'delayed' : 'running';
    case 'not-started':
      return 'not_started';
    case 'completed':
      return 'completed';
    case 'cancelled':
      return 'cancelled';
    default:
      return 'unknown';
  }
}

export function freshnessOf(updatedAt: string | undefined, now = Date.now()): DataFreshness {
  const age = updatedAt ? now - new Date(updatedAt).getTime() : NaN;
  if (Number.isNaN(age)) return 'estimated';
  if (age < 2 * 60_000) return 'live';
  if (age < 10 * 60_000) return 'recent';
  if (age < 30 * 60_000) return 'estimated';
  return 'stale';
}

export function toJourney(raw: RRLive, routeGeometry?: LngLat[]): LiveJourney {
  const { train, currentLocation: here } = raw;
  const ends = new Map([train.source, train.destination].map((s) => [s.code, s]));
  // The request asks for halts only. Filter again so passing stations never look like stops.
  const halts = raw.route.filter((s) => s.stationCode && s.isHalt !== false);
  const totalDistanceKm = Math.round(train.distance || halts[halts.length - 1]?.distance || 0);
  const percentAt = (km: number) => (totalDistanceKm > 0 ? Math.min(100, Math.max(0, (km / totalDistanceKm) * 100)) : 0);

  const stations = halts.map((stop) => {
    const station = toStation(stop, ends);
    if ((!station.lat || !station.lng) && routeGeometry) {
      const point = pointAlong(routeGeometry, percentAt(station.distanceKm));
      if (point) [station.lng, station.lat] = point;
    }
    return station;
  });
  const line = routeGeometry ?? stations.flatMap((s): LngLat[] => (s.lat && s.lng ? [[s.lng, s.lat]] : []));

  const currentStation = stations.find((s) => s.status === 'current');
  const previousStation = stations.findLast((s) => s.status === 'passed');
  const nextStation = stations.find((s) => s.status === 'upcoming');
  const delayMinutes = Math.max(0, raw.delayMinutes ?? 0);
  const status = toStatus(raw.status, delayMinutes);
  const active = status === 'running' || status === 'delayed';

  const lastHalt = currentStation ?? previousStation;
  const coveredKm =
    status === 'completed' ? totalDistanceKm : status === 'not_started' ? 0 : Math.round(here?.distanceFromOriginKm ?? lastHalt?.distanceKm ?? 0);

  let position = { lat: 0, lng: 0 };
  let positionSource: LiveJourney['positionSource'] = 'interpolated';
  const point = pointAlong(line, percentAt(coveredKm));
  if (here?.lat && here.lng) {
    position = { lat: here.lat, lng: here.lng };
    positionSource = 'gps';
  } else if (currentStation?.lat) {
    position = { lat: currentStation.lat, lng: currentStation.lng };
    positionSource = 'station';
  } else if (point) {
    position = { lng: point[0], lat: point[1] };
  }

  let ETA = 'Not available';
  if (nextStation && (active || status === 'not_started')) {
    const { name, actualArrival, scheduledArrival, delayMinutes: own } = nextStation;
    const arrival = actualArrival ?? (scheduledArrival === NO_TIME ? null : addMinutes(scheduledArrival, own ?? delayMinutes));
    ETA = arrival ? `${name} at ${arrival}` : name;
  }

  return {
    trainId: raw.trainNumber,
    number: raw.trainNumber,
    name: raw.trainName,
    origin: { code: train.source.code, name: train.source.name },
    destination: { code: train.destination.code, name: train.destination.name },
    currentLocation: position,
    status,
    delayMinutes,
    speedKmh: active && typeof here?.speedKmh === 'number' ? Math.round(here.speedKmh) : null,
    averageSpeedKmh: train.avgSpeed ? Math.round(train.avgSpeed) : null,
    lastSeenAt: active ? (here?.stationName ?? lastHalt?.name) : lastHalt?.name,
    hasExceptions: Boolean(raw.exceptions?.length),
    distanceCoveredKm: coveredKm,
    remainingDistanceKm: Math.max(0, totalDistanceKm - coveredKm),
    totalDistanceKm,
    completionPercentage: Math.round(percentAt(coveredKm) * 10) / 10,
    lastUpdated: raw.lastUpdatedAt || new Date().toISOString(),
    ETA,
    previousStation,
    currentStation,
    nextStation,
    stations,
    routeGeometry: line.length > 1 ? line : undefined,
    dataFreshness: freshnessOf(raw.lastUpdatedAt),
    positionSource,
    isFallback: false,
  };
}

/**
 * One request per call. `data` is null when RailRadar has nothing for this train.
 * `remaining` is the number of requests left this month, when the plan has a cap.
 */
export async function fetchLive(trainNumber: string): Promise<{ data: RRLive | null; remaining: number | null }> {
  const res = await fetch(`${env.RAILRADAR_BASE_URL}/trains/${trainNumber}/live?haltsOnly=true&includeCoordinates=true`, {
    headers: { Authorization: `Bearer ${env.RAILRADAR_API_KEY}`, 'Accept-Language': 'en' },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  const left = res.headers.get('x-ratelimit-remaining-month');
  const remaining = left === null || Number.isNaN(Number(left)) ? null : Number(left);

  // Out of requests for the month: check again in 6 hours. Otherwise it is the per-minute limit.
  if (res.status === 429) throw new QuotaExceededError(remaining === 0 ? 6 * 3600 : 60);
  if (res.status === 404) return { data: null, remaining };
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`RailRadar responded ${res.status} ${json?.error?.code ?? ''}`.trim());

  const data = json?.data;
  if (!json?.success || !data?.train?.source || !data.train.destination || !Array.isArray(data.route)) {
    throw new Error('Unexpected RailRadar response');
  }
  return { data, remaining };
}
