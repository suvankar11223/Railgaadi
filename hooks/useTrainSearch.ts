'use client';

import { useQuery } from '@tanstack/react-query';
import { loadTrains } from '@/lib/client-trains-db';
import { toSearchResult } from '@/lib/train-search';

export function useTrainSearch(query: string, enabled = true) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['trainSearch', query.trim().toLowerCase()],
    queryFn: async () => (await loadTrains()).search(query).map(toSearchResult),
    networkMode: 'always',
    staleTime: Infinity,
    enabled,
  });
  return { data: data ?? [], isLoading, isError };
}
