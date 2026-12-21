'use client';

import { useQuery } from '@tanstack/react-query';
import { getStationCoordsClient } from '@/lib/client-stations-db';
import { loadTrains } from '@/lib/client-trains-db';
import type { LiveJourney, Station } from '@/types/train';

async function build(trainId: string): Promise<LiveJourney | null> {
  const train = (await loadTrains()).get(trainId);
  if (!train) return null;
  const [from, to] = await Promise.all([getStationCoordsClient(train.fc), getStationCoordsClient(train.tc)]).catch(() => [null, null]);

  const stop = (code: string, name: string, at: typeof from, distanceKm: number): Station => ({
    code,
    name,
    lat: at?.lat ?? 0,
    lng: at?.lng ?? 0,
    scheduledArrival: '--:--',
    scheduledDeparture: '--:--',
    delayMinutes: null,
    distanceKm,
    status: 'upcoming',
  });

  return {
    trainId: train.n,
    number: train.n,
    name: train.nm,
    origin: { code: train.fc, name: train.f },
    destination: { code: train.tc, name: train.t },
    currentLocation: { lat: from?.lat ?? 0, lng: from?.lng ?? 0 },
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
    stations: [stop(train.fc, train.f, from, 0), stop(train.tc, train.t, to, train.d)],
    dataFreshness: 'fallback',
    positionSource: 'fallback',
    isFallback: true,
  };
}

/** Train name and end stations from the local list, shown while live data loads. */
export function useStaticTrain(trainId: string): LiveJourney | null {
  const { data } = useQuery({
    queryKey: ['staticTrain', trainId],
    queryFn: () => build(trainId),
    networkMode: 'always',
    staleTime: Infinity,
  });
  return data ?? null;
}
