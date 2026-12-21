'use client';

import React from 'react';
import { Gauge, MapPin, RefreshCw, ArrowRight } from 'lucide-react';
import { LiveJourney } from '@/types/train';
import { DelayBadge } from './DelayBadge';
import { ProgressRing } from './ProgressRing';
import { ETAChip } from './ETAChip';
import { formatDistance, formatTimeAgo } from '@/utils/format';
import { cn } from '@/utils/cn';
import { useI18n } from '@/lib/i18n';
import { FreshnessBadge } from '@/components/ui/FreshnessBadge';

interface JourneyCardProps {
  journey: LiveJourney;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  className?: string;
}

export function JourneyCard({
  journey,
  onRefresh,
  isRefreshing,
  className,
}: JourneyCardProps) {
  const { t } = useI18n();
  return (
    <div
      className={cn(
        'glass-panel relative overflow-hidden rounded-3xl p-6 shadow-glass transition-all duration-300',
        className
      )}
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-rail-blue/10 px-2.5 py-1 font-mono text-xs font-bold text-rail-blue">
              #{journey.number}
            </span>
            <DelayBadge delayMinutes={journey.isFallback ? null : journey.delayMinutes} />
          </div>
          <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {journey.name}
          </h2>
          <div className="mt-1.5 flex items-center gap-2">
            <FreshnessBadge
              freshness={journey.dataFreshness}
              lastUpdated={journey.lastUpdated}
            />
            {journey.isFallback && (
              <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                Timetable details only
              </span>
            )}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{journey.origin.name} ({journey.origin.code})</span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            <span>{journey.destination.name} ({journey.destination.code})</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <ETAChip eta={journey.ETA} />
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100/80 text-slate-600 transition-colors hover:bg-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700"
              title="Refresh" aria-label="Refresh live status"
            >
              <RefreshCw
                className={cn('h-4 w-4', isRefreshing && 'animate-spin text-rail-blue')}
              />
            </button>
          )}
        </div>
      </div>

      {/* Primary Live Status Grid */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {/* Current / Last Passed Station */}
        <div className="flex items-center gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800/60 dark:bg-slate-900/50">
          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <MapPin className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {t('train.last_station')}
            </span>
            <p className="font-semibold text-slate-900 dark:text-white">
              {journey.lastSeenAt ?? 'Not known'}
            </p>
            {journey.currentStation?.platform && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Platform {journey.currentStation.platform}
              </span>
            )}
          </div>
        </div>

        {/* Speed & Motion */}
        <div className="flex items-center gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800/60 dark:bg-slate-900/50">
          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-rail-blue/10 text-rail-blue">
            <Gauge className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {journey.speedKmh === null ? t('train.speed') : t('train.speed_now')}
            </span>
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-xl font-bold text-slate-900 dark:text-white">
                {journey.speedKmh ?? journey.averageSpeedKmh ?? '–'}
              </span>
              {(journey.speedKmh ?? journey.averageSpeedKmh) !== null && <span className="text-xs font-semibold text-slate-500">km/h</span>}
            </div>
          </div>
        </div>

        {/* Journey Progress Ring */}
        <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800/60 dark:bg-slate-900/50">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {t('train.distance')}
            </span>
            <p className="font-mono text-base font-bold text-slate-900 dark:text-white">
              {journey.isFallback ? 'Not known' : formatDistance(journey.distanceCoveredKm)} / {formatDistance(journey.totalDistanceKm)}
            </p>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {!journey.isFallback && `${formatDistance(journey.remainingDistanceKm)} remaining`}
            </span>
          </div>
          {!journey.isFallback && <ProgressRing progress={journey.completionPercentage} size={54} strokeWidth={5} />}
        </div>
      </div>

      {/* Footer Meta */}
      <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
        <span>Checks for updates every 2 minutes</span>
        {!journey.isFallback && <span>Updated {formatTimeAgo(journey.lastUpdated)}</span>}
      </div>
    </div>
  );
}
