'use client';

import React, { useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

export function OfflineIndicator() {
  const isOffline = useSyncExternalStore(subscribe, () => !navigator.onLine, () => false);

  if (!isOffline) return null;

  return (
    <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 glass-panel flex items-center gap-2 rounded-xl border border-orange-500/20 bg-orange-500/10 px-4 py-2 shadow-lg transition-opacity duration-300" role="status" aria-live="polite">
      <WifiOff className="h-4 w-4 text-orange-500" />
      <span className="text-xs font-semibold text-orange-700 dark:text-orange-400">
        You&apos;re offline — live updates are paused
      </span>
    </div>
  );
}
