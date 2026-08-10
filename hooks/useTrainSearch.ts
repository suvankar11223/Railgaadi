'use client';

import { useEffect, useState } from 'react';
import { searchLocalTrainsClient } from '@/lib/client-trains-db';
import { SearchResult } from '@/types/train';

/**
 * Client-side search hook using the lazily-fetched train index.
 * The index is fetched from /train-index.json once and cached in memory,
 * so it never blocks the JS bundle — results resolve as soon as it's ready.
 */
export function useTrainSearch(query: string) {
  const [data, setData] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    searchLocalTrainsClient(query)
      .then((results) => {
        if (cancelled) return;
        setData(
          results.map((t) => ({
            id: t.n,
            number: t.n,
            name: t.nm,
            origin: { code: t.fc, name: t.f },
            destination: { code: t.tc, name: t.t },
          }))
        );
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setIsError(true);
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query]);

  return {
    data,
    isLoading,
    isError,
    error: null,
  };
}
