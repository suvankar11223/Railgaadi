import 'server-only';
import { env } from '@/config/env';
import type { DataFreshness, JourneyStatus, LiveJourney, Station } from '@/types/train';
import { pointAlong, type LngLat } from './geo';
import { getStationCoords } from './trains-db';

export class QuotaExceededError extends Error {
  constructor() {
    super('RailRadar request limit reached');
  }
}

interface RRStation {
  code: string;
  name: string;
  lat: number;
  lng: number;
}

interface RRStop {
  station?: RRStation;
  stationCode?: string;
  stationName?: string;
  isHalt?: boolean;
  platform?: string;
  arrival?: string;
  departure?: string;
  scheduledArrival?: string;
  scheduledDeparture?: string;
  actualArrival?: string;
  actualDeparture?: string;
  delayArrival?: number;
  delayDeparture?: number;
  distance?: number;
  status?: string;
}

export interface RRLive {
  trainNumber: string;
  trainName: string;
  lastUpdatedAt?: string;
  status: string;
  train: { source: RRStation; destination: RRStation; distance?: number; avgSpeed?: number };
  currentLocation?: { isActualPosition?: boolean; lat?: number; lng?: number };
  delayMinutes?: number;
  route: RRStop[];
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

function toStation(stop: RRStop, known: Map<string, RRStation>): Station {
  const code = stop.stationCode || stop.station?.code || '';
  const coords = known.get(code) || stop.station || getStationCoords(code);
  const raw = (stop.status || '').toLowerCase();
  return {
    code,
    name: stop.stationName || stop.station?.name || code,
    lat: coords?.lat || 0,
    lng: coords?.lng || 0,
    scheduledArrival: toClock(stop.scheduledArrival || stop.arrival) || NO_TIME,
    scheduledDeparture: toClock(stop.scheduledDeparture || stop.departure) || NO_TIME,
    actualArrival: toClock(stop.actualArrival),
    actualDeparture: toClock(stop.actualDeparture),
    delayMinutes: stop.delayArrival ?? stop.delayDeparture ?? 0,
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
  const { train } = raw;
  const known = new Map([train.source, train.destination].filter(Boolean).map((s) => [s.code, s]));
  const stops = raw.route.filter((s) => s.stationCode || s.station?.code);
  const totalDistanceKm = Math.round(train.distance || stops[stops.length - 1]?.distance || 0);
  const percentAt = (km: number) => (totalDistanceKm > 0 ? Math.min(100, Math.max(0, (km / totalDistanceKm) * 100)) : 0);

  const stations = stops.map((stop) => {
    const station = toStation(stop, known);
    if ((!station.lat || !station.lng) && routeGeometry && totalDistanceKm > 0) {
      const point = pointAlong(routeGeometry, percentAt(station.distanceKm));
      if (point) [station.lng, station.lat] = point;
    }
    return station;
  });

  const currentStation = stations.find((s) => s.status === 'current');
  const previousStation = stations.findLast((s) => s.status === 'passed');
  const nextStation = stations.find((s) => s.status === 'upcoming');
  const delayMinutes = raw.delayMinutes || 0;
  const status = toStatus(raw.status, delayMinutes);

  const coveredKm = status === 'completed' ? totalDistanceKm : (currentStation ?? previousStation)?.distanceKm ?? 0;
  const completion = percentAt(coveredKm);

  const reported = raw.currentLocation;
  const at = currentStation ?? previousStation;
  let position = { lat: train.source?.lat || 0, lng: train.source?.lng || 0 };
  let positionSource: LiveJourney['positionSource'] = 'station';
  if (reported?.lat && reported?.lng) {
    position = { lat: reported.lat, lng: reported.lng };
    positionSource = reported.isActualPosition ? 'gps' : 'interpolated';
  } else if (at?.lat && at.lng) {
    position = { lat: at.lat, lng: at.lng };
  }

  const ended = status === 'completed' || status === 'cancelled';
  const arrival = nextStation && nextStation.scheduledArrival !== NO_TIME ? addMinutes(nextStation.scheduledArrival, delayMinutes) : null;
  const ETA = ended || !nextStation ? 'Not available' : arrival ? `${nextStation.name} at ${arrival}` : nextStation.name;

  return {
    trainId: raw.trainNumber,
    number: raw.trainNumber,
    name: raw.trainName,
    origin: { code: train.source.code, name: train.source.name },
    destination: { code: train.destination.code, name: train.destination.name },
    currentLocation: position,
    status,
    delayMinutes,
    averageSpeedKmh: train.avgSpeed ? Math.round(train.avgSpeed) : null,
    distanceCoveredKm: coveredKm,
    remainingDistanceKm: Math.max(0, totalDistanceKm - coveredKm),
    totalDistanceKm,
    completionPercentage: Math.round(completion * 10) / 10,
    lastUpdated: raw.lastUpdatedAt || new Date().toISOString(),
    ETA,
    previousStation,
    currentStation,
    nextStation,
    stations,
    routeGeometry,
    dataFreshness: freshnessOf(raw.lastUpdatedAt),
    positionSource,
    isFallback: false,
  };
}

/** One request per call. Returns null when RailRadar does not know the train. */
export async function fetchLive(trainNumber: string): Promise<RRLive | null> {
  const res = await fetch(`${env.RAILRADAR_BASE_URL}/trains/${trainNumber}/live`, {
    headers: { Authorization: `Bearer ${env.RAILRADAR_API_KEY}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(6000),
  });
  const json = await res.json().catch(() => null);
  if (res.status === 429 || json?.error?.code === 'TOO_MANY_REQUESTS') throw new QuotaExceededError();
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`RailRadar responded ${res.status}`);
  const data = json?.data;
  if (!json?.success || !data?.train?.source || !data.train.destination || !Array.isArray(data.route)) return null;
  return data as RRLive;
}
