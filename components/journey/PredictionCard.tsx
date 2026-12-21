'use client';

import React from 'react';
import { TrendingUp } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { predictDelay } from '@/lib/prediction';
import type { WeatherData } from '@/lib/weather';
import type { LiveJourney } from '@/types/train';

export function PredictionCard({ journey, weather }: { journey: LiveJourney; weather: WeatherData | null }) {
  const { t } = useI18n();
  const estimate = predictDelay(journey, weather);
  if (!estimate) return null;

  return (
    <section className="glass-panel rounded-2xl p-4 border border-slate-100 dark:border-slate-800">
      <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
        <TrendingUp className="h-4 w-4 text-rail-blue" />
        {t('prediction.title')}
      </h3>
      <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">
        <strong className="font-mono text-2xl">{estimate.predictedDelayMinutes} min</strong> late at the destination. Now {journey.delayMinutes} min.
      </p>
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{estimate.factors.join(' · ')}</p>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        A rough estimate from simple rules, not checked against past delays.
      </p>
    </section>
  );
}
