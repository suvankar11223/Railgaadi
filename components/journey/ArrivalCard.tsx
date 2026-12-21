'use client';

import React from 'react';
import { Flag } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { LiveJourney } from '@/types/train';
import { formatDelay } from '@/utils/format';
import { cn } from '@/utils/cn';

/** Expected arrival at the last stop, as predicted by RailRadar. Hidden when there is no prediction. */
export function ArrivalCard({ journey }: { journey: LiveJourney }) {
  const { t } = useI18n();
  const last = journey.stations[journey.stations.length - 1];
  if (journey.isFallback || !last?.actualArrival || last.delayMinutes === null) return null;
  const arrived = last.status !== 'upcoming';

  return (
    <section className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
      <div>
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Flag className="h-4 w-4 text-rail-blue" /> {t('arrival.title')}
        </h3>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          {last.name} · scheduled {last.scheduledArrival}
        </p>
      </div>
      <p className="text-right">
        <span className="font-mono text-2xl font-bold text-slate-900 dark:text-white">{last.actualArrival}</span>
        <span className={cn('block text-xs font-semibold', formatDelay(last.delayMinutes).color)}>
          {arrived ? 'Arrived' : 'Expected'} · {last.delayMinutes > 0 ? `${last.delayMinutes} min late` : 'On time'}
        </span>
      </p>
    </section>
  );
}
