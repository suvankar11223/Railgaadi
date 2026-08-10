import { LiveJourney, Station } from '@/types/train';
import { getLiveJourney as getRailRadarJourney } from '@/lib/railradar';
import { getNtesLiveStatus } from '@/lib/ntes';
import { getTrainByNumber } from '@/lib/trains-db';
import { getStationByCode } from '@/lib/stations-db';

// ─── Source interface ───
interface DataSource {
  name: string;
  getJourney(trainNumber: string): Promise<LiveJourney | null>;
}

// ─── RailRadar (primary — GPS coordinates) ───
const railradarSource: DataSource = {
  name: 'railradar',
  getJourney: getRailRadarJourney,
};

// ─── NTES (fallback — station-based) ───
const ntesSource: DataSource = {
  name: 'ntes',
  getJourney: async (trainNumber) => {
    const status = await getNtesLiveStatus(trainNumber);
    if (!status || !status.currentStationCode) return null;

    const train = getTrainByNumber(trainNumber);

    const statusLower = (status.status || '').toLowerCase();
    let mappedStatus: LiveJourney['status'] = 'running';
    if (statusLower.includes('completed') || statusLower.includes('arrived')) mappedStatus = 'completed';
    else if (statusLower.includes('cancelled')) mappedStatus = 'cancelled';
    else if (statusLower.includes('not started') || statusLower.includes('yet to')) mappedStatus = 'not_started';
    else if (statusLower.includes('delay') || status.delayMinutes > 0) mappedStatus = 'delayed';

    const etaParts = [status.nextStationName];
    if (status.scheduledArrival && status.scheduledArrival !== '--:--') {
      etaParts.push(status.scheduledArrival);
    }

    return {
      trainId: trainNumber,
      number: status.trainNumber || trainNumber,
      name: status.trainName || train?.nm || `Train #${trainNumber}`,
      origin: { code: train?.fc || '', name: train?.f || '' },
      destination: { code: train?.tc || '', name: train?.t || '' },
      currentLocation: { lat: 0, lng: 0, heading: 0, speedKmh: 0, isMoving: mappedStatus === 'running' },
      status: mappedStatus,
      delayMinutes: status.delayMinutes,
      speedKmh: 0,
      distanceCoveredKm: 0,
      remainingDistanceKm: 0,
      totalDistanceKm: 0,
      completionPercentage: 0,
      lastUpdated: status.lastUpdated,
      ETA: etaParts.join(' at ') || 'Calculating...',
      stations: [],
      dataFreshness: 'recent',
      positionSource: 'station',
      lastActualUpdate: new Date().toISOString(),
      isFallback: true,
    };
  },
};

// ─── Static DB (last resort — schedule only) ───
const staticSource: DataSource = {
  name: 'static',
  getJourney: async (trainNumber) => {
    const train = getTrainByNumber(trainNumber);
    if (!train) return null;

    const fromStation = getStationByCode(train.fc);
    const toStation = getStationByCode(train.tc);

    const stations: Station[] = [
      {
        code: train.fc,
        name: train.f,
        lat: fromStation?.lat || 0,
        lng: fromStation?.lng || 0,
        scheduledArrival: '--:--',
        scheduledDeparture: '--:--',
        delayMinutes: 0,
        distanceKm: 0,
        status: 'passed',
      },
      {
        code: train.tc,
        name: train.t,
        lat: toStation?.lat || 0,
        lng: toStation?.lng || 0,
        scheduledArrival: '--:--',
        scheduledDeparture: '--:--',
        delayMinutes: 0,
        distanceKm: train.d || 0,
        status: 'upcoming',
      },
    ];

    const originCoords = fromStation ? [fromStation.lng, fromStation.lat] as [number, number] : undefined;
    const destCoords = toStation ? [toStation.lng, toStation.lat] as [number, number] : undefined;

    return {
      trainId: train.n,
      number: train.n,
      name: train.nm,
      origin: { code: train.fc, name: train.f },
      destination: { code: train.tc, name: train.t },
      currentLocation: {
        lat: fromStation?.lat || 0,
        lng: fromStation?.lng || 0,
        heading: 0,
        speedKmh: 0,
        isMoving: false,
      },
      status: 'not_started',
      delayMinutes: 0,
      speedKmh: 0,
      distanceCoveredKm: 0,
      remainingDistanceKm: train.d || 0,
      totalDistanceKm: train.d || 0,
      completionPercentage: 0,
      lastUpdated: new Date().toISOString(),
      ETA: 'Unavailable',
      stations,
      routeGeometry: originCoords && destCoords ? [originCoords, destCoords] : undefined,
      dataFreshness: 'fallback',
      positionSource: 'fallback',
      lastActualUpdate: new Date().toISOString(),
      isFallback: true,
    };
  },
};

// ─── Source chain (order matters) ───
const sources: DataSource[] = [railradarSource, ntesSource, staticSource];

// ─── Public API ───
export async function getTrainData(trainNumber: string): Promise<LiveJourney | null> {
  const clean = trainNumber.replace(/\D/g, '').slice(0, 6);
  if (!clean) return null;

  for (const source of sources) {
    try {
      const data = await source.getJourney(clean);
      if (data) return data;
    } catch (err: any) {
      if (err?.message?.includes('QUOTA_EXCEEDED')) throw err;
      console.warn(`[data-sources] ${source.name} failed for ${clean}:`, err.message);
      continue;
    }
  }
  return null;
}
