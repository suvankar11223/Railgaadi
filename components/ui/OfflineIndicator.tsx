'use client';

import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    setIsOffline(!navigator.onLine);
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 glass-panel flex items-center gap-2 rounded-xl border border-orange-500/20 bg-orange-500/10 px-4 py-2 shadow-lg transition-opacity duration-300" role="status" aria-live="polite">
      <WifiOff className="h-4 w-4 text-orange-500" />
      <span className="text-xs font-semibold text-orange-700 dark:text-orange-400">
        You&apos;re offline — showing cached data
      </span>
    </div>
  );
}
