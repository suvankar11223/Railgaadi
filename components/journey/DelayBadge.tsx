import React from 'react';
import { Clock } from 'lucide-react';
import { formatDelay } from '@/utils/format';
import { cn } from '@/utils/cn';

interface DelayBadgeProps {
  /** Null when there is no live data. */
  delayMinutes: number | null;
  className?: string;
}

export function DelayBadge({ delayMinutes, className }: DelayBadgeProps) {
  const { text, badgeBg } =
    delayMinutes === null
      ? { text: 'Delay unknown', badgeBg: 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20' }
      : formatDelay(delayMinutes);

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-bold tracking-tight backdrop-blur-md transition-colors',
        badgeBg,
        className
      )}
    >
      <Clock className="h-3.5 w-3.5" />
      {text}
    </span>
  );
}
