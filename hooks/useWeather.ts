'use client';

import { queryOptions, useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/client-api';
import type { WeatherData } from '@/lib/weather';
import type { Station } from '@/types/train';

export const weatherQuery = (station: Station | undefined) =>
  queryOptions({
    queryKey: ['weather', station?.code],
    queryFn: () => apiGet<WeatherData>(`/api/weather?lat=${station!.lat}&lng=${station!.lng}`),
    enabled: Boolean(station?.lat && station.lng),
    staleTime: 15 * 60_000,
    retry: false,
  });

export const useWeather = (station: Station | undefined) => useQuery(weatherQuery(station));
