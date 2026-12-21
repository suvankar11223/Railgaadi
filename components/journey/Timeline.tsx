'use client';

import React from 'react';
import { useI18n } from '@/lib/i18n';
import { CheckCircle2, Circle, Radio, WifiOff } from 'lucide-react';
import { Station, DataFreshness } from '@/types/train';
import { formatDelay } from '@/utils/format';
import { cn } from '@/utils/cn';

interface TimelineProps {
  stations: Station[];
  currentStationCode?: string;
  dataFreshness?: DataFreshness;
  className?: string;
}

export function Timeline({ stations, currentStationCode, dataFreshness, className }: TimelineProps) {
  const { t } = useI18n();
  return (
    <div className={cn('glass-panel rounded-3xl p-6 shadow-glass', className)}>
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
          {t('train.route')}
        </h3>
        {dataFreshness && (
          <span className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold',
            dataFreshness === 'live' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' :
            dataFreshness === 'recent' ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400' :
            dataFreshness === 'estimated' ? 'bg-orange-500/10 text-orange-700 dark:text-orange-400' :
            dataFreshness === 'stale' ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400' :
            'bg-slate-500/10 text-slate-600 dark:text-slate-400'
          )}>
            {dataFreshness === 'fallback' && <WifiOff className="h-3 w-3" />}
            {dataFreshness === 'live' ? 'Live Data' :
             dataFreshness === 'recent' ? 'Updated recently' :
             dataFreshness === 'estimated' ? 'Estimated' :
             dataFreshness === 'stale' ? 'Stale Data' : 'No live data'}
          </span>
        )}
      </div>

      <div className="relative pl-6 before:absolute before:bottom-3 before:left-3 before:top-3 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
        <div className="space-y-6">
          {stations.map((st, idx) => {
            const isPassed = st.status === 'passed';
            const isCurrent = st.status === 'current' || st.code === currentStationCode;
            const isUpcoming = st.status === 'upcoming';
            const delayInfo = formatDelay(st.delayMinutes);

            return (
              <div key={st.code + idx} className="relative flex items-start justify-between gap-4">
                {/* Custom Timeline Dot Marker */}
                <div className="absolute -left-6 top-0.5 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full bg-background">
                  {isPassed && !isCurrent && (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500 fill-emerald-500/20" />
                  )}
                  {isCurrent && (
                    <div className="relative flex items-center justify-center">
                      <Radio className="h-5 w-5 text-rail-blue animate-pulse" />
                      <span className="absolute h-8 w-8 rounded-full bg-rail-blue/20 animate-ping" />
                    </div>
                  )}
                  {isUpcoming && !isCurrent && (
                    <Circle className="h-4 w-4 text-slate-300 dark:text-slate-700" />
                  )}
                </div>

                {/* Station Info */}
                <div className="flex-1 pl-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4
                      className={cn(
                        'font-bold',
                        isCurrent
                          ? 'text-rail-blue text-base'
                          : isPassed
                          ? 'text-slate-800 dark:text-slate-200 text-sm'
                          : 'text-slate-500 dark:text-slate-400 text-sm'
                      )}
                    >
                      {st.name} ({st.code})
                    </h4>

                    {isCurrent && (
                      <span className="rounded-md bg-rail-blue/10 px-2 py-0.5 font-mono text-[10px] font-bold text-rail-blue">
                        AT THIS STATION
                      </span>
                    )}

                    {st.platform && (
                      <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                        PF {st.platform}
                      </span>
                    )}
                  </div>

                  <div className="mt-1 flex items-center gap-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span>{st.distanceKm} km</span>
                  </div>
                </div>

                {/* Schedule vs Actual Timing */}
                <div className="text-right font-mono text-xs">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {st.actualArrival || st.scheduledArrival}
                  </div>
                  {dataFreshness === 'fallback' || isUpcoming ? null : st.delayMinutes > 0 ? (
                    <div className={cn('text-[11px] font-bold', delayInfo.color)}>
                      +{st.delayMinutes}m delay
                    </div>
                  ) : (
                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                      On Time
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
