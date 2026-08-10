'use client';

import React from 'react';
import Link from 'next/link';
import { Train, ShieldCheck, AlertCircle, ArrowLeft } from 'lucide-react';
import { useLiveJourney } from '@/hooks/useLiveJourney';
import { JourneyCard } from '@/components/journey/JourneyCard';
import { Timeline } from '@/components/journey/Timeline';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorCard } from '@/components/ui/ErrorCard';
import dynamic from 'next/dynamic';

const MapView = dynamic(() => import('@/features/maps/MapView'), {
  ssr: false,
  loading: () => <Skeleton className="h-[400px] w-full rounded-3xl" />,
});

export default function ShareJourneyPage({ params }: { params: { id: string } }) {
  const { data: journey, isLoading, isError, error } = useLiveJourney(params.id);

  if (isLoading) {
    return (
      <div className="py-8 space-y-6">
        <Skeleton className="h-64 w-full rounded-3xl" />
        <Skeleton className="h-[400px] w-full rounded-3xl" />
      </div>
    );
  }

  if (isError || !journey) {
    const errMsg = (error as Error)?.message || '';
    const isQuota = errMsg.includes('QUOTA_EXCEEDED') || errMsg.includes('TOO_MANY_REQUESTS');

    return (
      <div className="py-12 max-w-xl mx-auto space-y-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-rail-blue transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Search
        </Link>
        <ErrorCard
          title={isQuota ? 'API Quota Reached' : 'Live Data Unavailable'}
          message={
            isQuota
              ? 'The tracking API quota has been exhausted. Please try again later.'
              : `Could not load live data for train #${params.id}.`
          }
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 py-4">
      {/* Banner */}
      <div className="glass-panel flex items-center justify-between rounded-2xl px-6 py-3 border border-rail-blue/30">
        <div className="flex items-center gap-2 text-xs font-semibold text-rail-blue">
          <ShieldCheck className="h-4 w-4" />
          <span>Public Shared Live Journey Stream</span>
        </div>
        <Link
          href="/"
          className="text-xs font-bold text-slate-800 dark:text-white hover:text-rail-blue transition-colors"
        >
          Track another train →
        </Link>
      </div>

      {/* Fallback banner */}
      {journey.isFallback && (
        <div className="glass-panel flex items-center gap-3 rounded-2xl p-4 border border-orange-500/20">
          <AlertCircle className="h-5 w-5 text-orange-500 flex-shrink-0" />
          <p className="text-sm text-slate-700 dark:text-slate-200">
            Live tracking unavailable — showing estimated position based on schedule.
          </p>
        </div>
      )}

      <JourneyCard journey={journey} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <MapView journey={journey} className="h-[420px] w-full" />
        </div>
        <div className="lg:col-span-5">
          <Timeline stations={journey.stations} currentStationCode={journey.currentStation?.code} dataFreshness={journey.dataFreshness} />
        </div>
      </div>
    </div>
  );
}
