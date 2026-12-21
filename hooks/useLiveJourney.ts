'use client';

import { useQuery } from '@tanstack/react-query';
import { apiGet, ApiError } from '@/lib/client-api';
import { cacheJourney, getCachedJourney } from '@/lib/offline-db';
import { useJourneyStore } from '@/store/journey';
import type { LiveJourney } from '@/types/train';

async function fetchJourney(trainId: string): Promise<LiveJourney> {
  try {
    const journey = await apiGet<LiveJourney>(`/api/train/${encodeURIComponent(trainId)}`);
    if (!journey.isFallback) void cacheJourney(trainId, journey);
    return journey;
  } catch (err) {
    // Offline or timed out: use the last live copy saved on this device.
    if (!(err instanceof ApiError)) {
      const saved = await getCachedJourney(trainId);
      if (saved) return saved;
    }
    throw err;
  }
}

export function useLiveJourney(trainId: string) {
  const autoRefresh = useJourneyStore((state) => state.autoRefresh);
  return useQuery({
    queryKey: ['journey', trainId],
    queryFn: () => fetchJourney(trainId),
    enabled: Boolean(trainId),
    networkMode: 'always', // lets the saved copy load while offline
    refetchInterval: autoRefresh ? 2 * 60_000 : false,
    refetchOnWindowFocus: false,
    staleTime: 30_000,
    retry: (count, err) => !(err instanceof ApiError) && count < 1,
  });
}
