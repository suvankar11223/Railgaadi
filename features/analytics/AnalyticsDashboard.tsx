'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, BarChart3, Clock, Route } from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import type { AnalyticsResponse } from '@/types/analytics';
import type { LiveJourney } from '@/types/train';
import { cn } from '@/utils/cn';
import { ElevationProfile } from './ElevationProfile';

export function AnalyticsDashboard({ journey }: { journey: LiveJourney }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['elevation', journey.trainId],
    queryFn: () => apiGet<AnalyticsResponse>(`/api/analytics/${journey.trainId}`),
    staleTime: Infinity,
    retry: false,
  });

  // Only stops the train has reached have a real delay.
  const delays = journey.isFallback
    ? []
    : journey.stations.flatMap((s) => (s.status !== 'upcoming' && s.delayMinutes !== null ? [{ ...s, delayMinutes: s.delayMinutes }] : []));
  const maxDelay = Math.max(1, ...delays.map((s) => s.delayMinutes));

  const cards = [
    { icon: Route, label: 'Total distance', value: `${journey.totalDistanceKm} km` },
    { icon: BarChart3, label: 'Covered', value: journey.isFallback ? '–' : `${journey.distanceCoveredKm} km` },
    { icon: Clock, label: 'Delay', value: journey.isFallback ? '–' : `${journey.delayMinutes} min` },
    { icon: Activity, label: 'Highest point', value: data?.highestElevationM == null ? '–' : `${data.highestElevationM} m` },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {cards.map(({ icon: Icon, label, value }) => (
          <div key={label} className="glass-panel rounded-2xl p-4">
            <Icon className="h-4 w-4 text-rail-blue" />
            <p className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-400">{label}</p>
            <p className="font-mono text-xl font-extrabold text-slate-900 dark:text-white">{value}</p>
          </div>
        ))}
      </div>

      {data && <ElevationProfile data={data.elevationProfile} highestElevationM={data.highestElevationM ?? 0} />}
      {(isLoading || isError) && (
        <p className="glass-panel rounded-2xl p-5 text-sm text-slate-600 dark:text-slate-300">
          {isLoading ? 'Loading elevation…' : 'Elevation data is unavailable right now.'}
        </p>
      )}

      <section className="glass-panel rounded-3xl p-6 shadow-glass">
        <h3 className="font-bold text-slate-900 dark:text-white">Delay at each stop so far</h3>
        {delays.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
            {journey.isFallback ? 'No live data for this train.' : 'The train has not reached any stops yet.'}
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {delays.map((s) => (
              <li key={s.code} className="flex items-center gap-3 text-xs">
                <span className="w-14 flex-shrink-0 text-right font-mono text-slate-600 dark:text-slate-400" title={s.name}>{s.code}</span>
                <span className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <span
                    className={cn('block h-full rounded-full', s.delayMinutes <= 0 ? 'bg-emerald-500' : s.delayMinutes < 15 ? 'bg-amber-400' : 'bg-rose-500')}
                    style={{ width: `${Math.max(3, (s.delayMinutes / maxDelay) * 100)}%` }}
                  />
                </span>
                <span className="w-16 flex-shrink-0 text-right font-mono text-slate-800 dark:text-slate-200">
                  {s.delayMinutes > 0 ? `+${s.delayMinutes} min` : 'On time'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
