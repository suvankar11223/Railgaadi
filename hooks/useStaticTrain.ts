'use client';

import { useEffect, useState } from 'react';
import { getTrainByNumberClient } from '@/lib/client-trains-db';
import { getStationCoordsClient } from '@/lib/client-stations-db';
import type { TrainIndexEntry } from '@/lib/trains-db';
import { LiveJourney } from '@/types/train';

/**
 * Get instant static data for a train from the lazily-loaded client index.
 * Used to show content immediately while live data loads.
 * Returns null until the lightweight index + coords map are fetched.
 */
export function useStaticTrain(trainId: string): LiveJourney | null {
  const [journey, setJourney] = useState<LiveJourney | null>(null);

  useEffect(() => {
    let cancelled = false;
    setJourney(null);

    (async () => {
      const train = await getTrainByNumberClient(trainId).catch(() => null);
      if (cancelled || !train) return;

      const [originCoords, destCoords] = await Promise.all([
        getStationCoordsClient(train.fc),
        getStationCoordsClient(train.tc),
      ]).catch(() => [null, null]);

      if (cancelled) return;
      setJourney(buildStaticJourney(train, originCoords, destCoords));
    })();

    return () => {
      cancelled = true;
    };
  }, [trainId]);

  return journey;
}

function buildStaticJourney(
  train: TrainIndexEntry,
  originCoords: { lat: number; lng: number } | null,
  destCoords: { lat: number; lng: number } | null
): LiveJourney | null {
  if (!train) return null;

  return {
    trainId: train.n,
    number: train.n,
    name: train.nm,
    origin: { code: train.fc, name: train.f },
    destination: { code: train.tc, name: train.t },
    currentLocation: {
      lat: originCoords?.lat || 0,
      lng: originCoords?.lng || 0,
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
    ETA: 'Loading live data...',
    stations: [
      {
        code: train.fc,
        name: train.f,
        lat: originCoords?.lat || 0,
        lng: originCoords?.lng || 0,
        scheduledArrival: '--:--',
        scheduledDeparture: '--:--',
        delayMinutes: 0,
        distanceKm: 0,
        status: 'passed',
      },
      {
        code: train.tc,
        name: train.t,
        lat: destCoords?.lat || 0,
        lng: destCoords?.lng || 0,
        scheduledArrival: '--:--',
        scheduledDeparture: '--:--',
        delayMinutes: 0,
        distanceKm: train.d || 0,
        status: 'upcoming',
      },
    ],
    dataFreshness: 'fallback',
    positionSource: 'fallback',
    lastActualUpdate: new Date().toISOString(),
    isFallback: true,
  };
}
