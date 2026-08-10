'use client';

import React from 'react';
import { Bell, BellOff, Loader2 } from 'lucide-react';
import { useNotifications } from '@/hooks/useNotifications';
import { cn } from '@/utils/cn';

interface NotificationToggleProps {
  className?: string;
}

export function NotificationToggle({ className }: NotificationToggleProps) {
  const { permission, supported, loading, requestPermission, disable } = useNotifications();

  if (!supported) return null;

  const isEnabled = permission === 'granted';
  const isDenied = permission === 'denied';

  return (
    <button
      onClick={isEnabled ? disable : requestPermission}
      disabled={loading || isDenied}
      aria-label={isDenied ? 'Notifications blocked in browser settings' : isEnabled ? 'Disable notifications' : 'Enable notifications'}
      aria-pressed={isEnabled}
      className={cn(
        'inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all',
        isDenied
          ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed dark:bg-slate-800 dark:text-slate-500 dark:border-slate-700'
          : isEnabled
          ? 'bg-rail-blue/10 text-rail-blue border border-rail-blue/20 hover:bg-rail-blue/20'
          : 'bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 dark:hover:bg-slate-700',
        className
      )}
      title={isDenied ? 'Notifications blocked — enable in browser settings' : isEnabled ? 'Disable notifications' : 'Enable notifications'}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : isEnabled ? (
        <Bell className="h-3.5 w-3.5" />
      ) : (
        <BellOff className="h-3.5 w-3.5" />
      )}
      <span className="hidden sm:inline">
        {isDenied ? 'Blocked' : isEnabled ? 'Notifications On' : 'Notify Me'}
      </span>
    </button>
  );
}
