'use client';

import { useQuery } from '@tanstack/react-query';
import { LiveJourney } from '@/types/train';
import { ApiResponse } from '@/types/api';
import { useJourneyStore } from '@/store/journey';
import { cacheJourney, getCachedJourney } from '@/lib/offline-db';

async function fetchLiveJourney(trainId: string): Promise<LiveJourney> {
  // Client-side timeout (10s total)
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(`/api/train/${trainId}`, { signal: controller.signal });
    clearTimeout(timeout);

    // Check HTTP status first
    if (!res.ok) {
      const json: ApiResponse<LiveJourney> = await res.json().catch(() => ({ success: false, error: `HTTP ${res.status}` }));
      throw new Error(json.error || `HTTP ${res.status}`);
    }

    const json: ApiResponse<LiveJourney> = await res.json();
    if (json.success && json.data) {
      // Cache successful response for offline use
      cacheJourney(trainId, json.data).catch(() => {});
      return json.data;
    }

    throw new Error(json.error || 'Failed to fetch');
  } catch (err: any) {
    clearTimeout(timeout);

    // Network failure or timeout — try IndexedDB cache
    if (err.name === 'AbortError' || err instanceof TypeError) {
      const cached = await getCachedJourney(trainId);
      if (cached) return cached;
      throw new Error('Network timeout — showing offline data if available');
    }

    throw err;
  }
}

export function useLiveJourney(trainId: string) {
  const autoRefresh = useJourneyStore((state) => state.autoRefresh);

  return useQuery({
    queryKey: ['liveJourney', trainId],
    queryFn: () => fetchLiveJourney(trainId),
    enabled: Boolean(trainId),
    refetchInterval: autoRefresh ? 30 * 1000 : false,
    refetchIntervalInBackground: false, // Pause polling when tab hidden
    staleTime: 10 * 1000,
    retry: 1,
    refetchOnReconnect: true,
  });
}
