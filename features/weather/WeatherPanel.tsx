'use client';

import React from 'react';
import { useQueries } from '@tanstack/react-query';
import { CloudSun } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { weatherQuery } from '@/hooks/useWeather';
import type { LiveJourney, Station } from '@/types/train';
import { WeatherCard } from './WeatherCard';

export function WeatherPanel({ journey }: { journey: LiveJourney }) {
  const { t } = useI18n();
  const last = journey.stations[journey.stations.length - 1];
  const here = journey.currentStation ?? journey.previousStation;

  const places: { label: string; station: Station | undefined }[] = [
    { label: here ? 'Current / last station' : 'Origin', station: here ?? journey.stations[0] },
    { label: 'Next station', station: journey.nextStation },
    { label: 'Destination', station: last },
  ];
  const seen = new Set<string>();
  const shown = places.flatMap(({ label, station }) => {
    if (!station || seen.has(station.code)) return [];
    seen.add(station.code);
    return [{ label, station }];
  });
  const results = useQueries({ queries: shown.map(({ station }) => weatherQuery(station)) });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 font-bold text-lg text-slate-900 dark:text-white">
        <CloudSun className="h-5 w-5 text-amber-500" />
        <span>{t('weather.title')}</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {shown.map(({ label, station }, i) =>
          results[i].isLoading ? (
            <div key={station.code} className="glass-panel rounded-2xl p-5 text-xs text-slate-500 dark:text-slate-400">Loading weather…</div>
          ) : (
            <WeatherCard key={station.code} label={label} stationName={station.name} stationCode={station.code} weather={results[i].data ?? null} />
          ),
        )}
      </div>
    </div>
  );
}
