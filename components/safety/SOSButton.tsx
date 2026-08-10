'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { cn } from '@/utils/cn';

interface SOSButtonProps {
  onActivate: () => void;
  className?: string;
}

export function SOSButton({ onActivate, className }: SOSButtonProps) {
  const [holding, setHolding] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(0);

  useEffect(() => {
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  const startHold = useCallback(() => {
    startTimeRef.current = Date.now();
    setHolding(true);
    setCountdown(3);

    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const remaining = Math.ceil((3000 - elapsed) / 1000);
      if (remaining <= 0) {
        clearInterval(timerRef.current!);
        timerRef.current = null;
        setHolding(false);
        setCountdown(0);
        onActivate();
      } else {
        setCountdown(remaining);
      }
    }, 100);
  }, [onActivate]);

  const cancelHold = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
    setCountdown(0);
  }, []);

  return (
    <button
      onMouseDown={startHold}
      onMouseUp={cancelHold}
      onMouseLeave={cancelHold}
      onTouchStart={startHold}
      onTouchEnd={cancelHold}
      className={cn(
        'relative inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all',
        holding
          ? 'bg-red-500 text-white scale-95'
          : 'bg-red-500/10 text-red-600 border border-red-500/20 hover:bg-red-500/20 dark:text-red-400 dark:border-red-500/30',
        className
      )}
      title="Hold for 3 seconds to activate SOS"
    >
      {holding && (
        <span className="absolute inset-0 rounded-xl bg-red-500 animate-ping opacity-30" />
      )}
      <AlertTriangle className="h-4 w-4 relative z-10" />
      <span className="relative z-10 hidden sm:inline">
        {holding ? `Hold ${countdown}...` : 'SOS'}
      </span>
    </button>
  );
}
