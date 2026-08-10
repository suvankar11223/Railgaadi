import React from 'react';
import { Radio, Clock, AlertTriangle, WifiOff } from 'lucide-react';
import { DataFreshness } from '@/types/train';
import { cn } from '@/utils/cn';
import { formatTimeAgo } from '@/utils/format';

interface FreshnessBadgeProps {
  freshness: DataFreshness;
  lastActualUpdate: string;
  className?: string;
}

const FRESHNESS_CONFIG: Record<DataFreshness, {
  label: string;
  dotColor: string;
  textColor: string;
  icon: React.ComponentType<{ className?: string }>;
}> = {
  live: {
    label: 'Live',
    dotColor: 'bg-emerald-500',
    textColor: 'text-emerald-700 dark:text-emerald-400',
    icon: Radio,
  },
  recent: {
    label: 'Recent',
    dotColor: 'bg-amber-500',
    textColor: 'text-amber-700 dark:text-amber-400',
    icon: Clock,
  },
  estimated: {
    label: 'Estimated',
    dotColor: 'bg-orange-500',
    textColor: 'text-orange-700 dark:text-orange-400',
    icon: AlertTriangle,
  },
  stale: {
    label: 'Stale',
    dotColor: 'bg-rose-500',
    textColor: 'text-rose-700 dark:text-rose-400',
    icon: AlertTriangle,
  },
  fallback: {
    label: 'Schedule-based',
    dotColor: 'bg-slate-400',
    textColor: 'text-slate-600 dark:text-slate-400',
    icon: WifiOff,
  },
};

export function FreshnessBadge({ freshness, lastActualUpdate, className }: FreshnessBadgeProps) {
  const config = FRESHNESS_CONFIG[freshness] || FRESHNESS_CONFIG.stale;
  const Icon = config.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-slate-200/60 bg-white/60 px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-sm dark:border-slate-700/60 dark:bg-slate-900/60',
        config.textColor,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', config.dotColor, freshness === 'live' && 'animate-pulse')} />
      <Icon className="h-3 w-3" />
      {config.label}
      {freshness !== 'fallback' && (
        <span className="text-slate-400 dark:text-slate-500">
          {formatTimeAgo(lastActualUpdate)}
        </span>
      )}
    </span>
  );
}
