'use client';

import React, { useEffect, useState } from 'react';
import { Brain, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { LiveJourney } from '@/types/train';
import { WeatherData } from '@/lib/openweather';
import { predictDelay, Prediction } from '@/lib/prediction';
import { cn } from '@/utils/cn';

interface PredictionCardProps {
  journey: LiveJourney;
  weather: WeatherData | null;
  className?: string;
}

export function PredictionCard({ journey, weather, className }: PredictionCardProps) {
  const [prediction, setPrediction] = useState<Prediction | null>(null);

  useEffect(() => {
    setPrediction(predictDelay(journey, weather));
  }, [journey.delayMinutes, journey.remainingDistanceKm, weather]);

  if (!prediction) return null;

  const diff = prediction.predictedDelayMinutes - journey.delayMinutes;
  const isWorse = diff > 3;
  const isBetter = diff < -3;

  const confidenceColor = {
    high: 'text-emerald-600 dark:text-emerald-400',
    medium: 'text-amber-600 dark:text-amber-400',
    low: 'text-rose-600 dark:text-rose-400',
  }[prediction.confidence];

  return (
    <div className={cn('glass-panel rounded-2xl p-4 border border-slate-100 dark:border-slate-800', className)}>
      <div className="flex items-center gap-2 mb-3">
        <Brain className="h-4 w-4 text-rail-blue" />
        <h4 className="text-sm font-bold text-slate-900 dark:text-white">Delay Prediction</h4>
        <span className={cn('text-[10px] font-semibold ml-auto', confidenceColor)}>
          {prediction.confidence} confidence
        </span>
      </div>

      <div className="flex items-baseline gap-2 mb-2">
        <span className="font-mono text-2xl font-bold text-slate-900 dark:text-white">
          {prediction.predictedDelayMinutes > 0 ? `+${prediction.predictedDelayMinutes}m` : '0m'}
        </span>
        <span className="text-xs text-slate-500">predicted delay</span>
        {isWorse && <TrendingUp className="h-4 w-4 text-rose-500" />}
        {isBetter && <TrendingDown className="h-4 w-4 text-emerald-500" />}
        {!isWorse && !isBetter && <Minus className="h-4 w-4 text-slate-400" />}
      </div>

      <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
        Official: +{journey.delayMinutes}m · Our prediction: +{prediction.predictedDelayMinutes}m
        {diff !== 0 && (
          <span className={cn('ml-1 font-semibold', isWorse ? 'text-rose-500' : 'text-emerald-500')}>
            ({diff > 0 ? '+' : ''}{diff}m)
          </span>
        )}
      </div>

      {prediction.factors.length > 0 && (
        <div className="space-y-1">
          {prediction.factors.map((f, i) => (
            <div key={i} className="flex items-start gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
              <span className="text-slate-300 dark:text-slate-600">·</span>
              {f}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
