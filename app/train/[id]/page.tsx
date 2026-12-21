'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Share2, Check, MapPin, CloudSun, Mountain, AlertCircle } from 'lucide-react';
import { useLiveJourney } from '@/hooks/useLiveJourney';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorCard } from '@/components/ui/ErrorCard';
import { FavoriteButton } from '@/features/favorites/FavoriteButton';
import { useStaticTrain } from '@/hooks/useStaticTrain';
import { useWeather } from '@/hooks/useWeather';
import { ApiError } from '@/lib/client-api';
import { shareLink } from '@/utils/share';
import { cn } from '@/utils/cn';
import type { JourneyStatus } from '@/types/train';
import dynamic from 'next/dynamic';

const JourneyCard = dynamic(() => import('@/components/journey/JourneyCard').then((m) => m.JourneyCard), {
  loading: () => <Skeleton className="h-40 w-full rounded-3xl" />,
});

const Timeline = dynamic(() => import('@/components/journey/Timeline').then((m) => m.Timeline), {
  loading: () => (
    <div className="space-y-3">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <Skeleton key={i} className="h-16 w-full rounded-xl" />
      ))}
    </div>
  ),
});

const MobileJourneySummary = dynamic(
  () => import('@/components/layout/MobileJourneySummary').then((m) => m.MobileJourneySummary),
  { loading: () => <Skeleton className="h-32 w-full rounded-2xl" /> }
);

const MapView = dynamic(() => import('@/features/maps/MapView'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[480px] w-full items-center justify-center rounded-3xl bg-slate-900/30">
      <Skeleton className="h-full w-full rounded-3xl" />
    </div>
  ),
});

const WeatherPanel = dynamic(() => import('@/features/weather/WeatherPanel').then((m) => m.WeatherPanel), {
  loading: () => <Skeleton className="h-72 w-full rounded-3xl" />,
});

const AnalyticsDashboard = dynamic(
  () => import('@/features/analytics/AnalyticsDashboard').then((m) => m.AnalyticsDashboard),
  {
    loading: () => <Skeleton className="h-96 w-full rounded-3xl" />,
  }
);

const TerrainPanel = dynamic(() => import('@/features/terrain/TerrainPanel').then((m) => m.TerrainPanel), {
  loading: () => <Skeleton className="h-80 w-full rounded-3xl" />,
});

const PredictionCard = dynamic(() => import('@/components/journey/PredictionCard').then((m) => m.PredictionCard), {
  loading: () => <Skeleton className="h-24 w-full rounded-2xl" />,
});

const SafetyPanel = dynamic(() => import('@/components/safety/SafetyPanel').then((m) => m.SafetyPanel), {
  loading: () => <Skeleton className="h-20 w-full rounded-2xl" />,
});

const TABS = [
  { id: 'map', label: 'Map', icon: MapPin },
  { id: 'weather', label: 'Weather', icon: CloudSun },
  { id: 'analytics', label: 'Route & Delays', icon: Mountain },
] as const;

type TabId = typeof TABS[number]['id'];

const STATUS_CONFIG: Record<JourneyStatus, { label: string; color: string; dot: string }> = {
  running: {
    label: 'Running',
    color: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-400',
    dot: 'bg-emerald-500 animate-pulse',
  },
  unknown: {
    label: 'No live data',
    color: 'bg-slate-500/15 text-slate-600 border-slate-500/30 dark:text-slate-300',
    dot: 'bg-slate-400',
  },
  not_started: {
    label: 'Not Started',
    color: 'bg-slate-500/15 text-slate-600 border-slate-500/30 dark:text-slate-300',
    dot: 'bg-slate-400',
  },
  completed: {
    label: 'Journey Complete',
    color: 'bg-sky-500/15 text-sky-700 border-sky-500/30 dark:text-sky-400',
    dot: 'bg-sky-500',
  },
  cancelled: {
    label: 'Cancelled',
    color: 'bg-rose-500/15 text-rose-700 border-rose-500/30 dark:text-rose-400',
    dot: 'bg-rose-500',
  },
  delayed: {
    label: 'Delayed',
    color: 'bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-400',
    dot: 'bg-amber-500 animate-pulse',
  },
  on_time: {
    label: 'On Time',
    color: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-400',
    dot: 'bg-emerald-500',
  },
};

export default function TrainJourneyPage() {
  const { id: trainId } = useParams<{ id: string }>();
  const staticData = useStaticTrain(trainId);
  const { data: liveData, isLoading, isError, error, refetch, isRefetching } = useLiveJourney(trainId);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('map');

  // Use live data if available, otherwise show static data immediately
  const journey = liveData || staticData;

  const { data: weather } = useWeather(journey?.isFallback ? undefined : (journey?.currentStation ?? journey?.previousStation));

  const handleShare = async () => {
    const url = `${window.location.origin}/share/${trainId}`;
    if (await shareLink(url, `RailGaadi – ${journey?.name ?? `Train #${trainId}`}`)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // Show skeleton only if we have NO data at all (not even static)
  if (isLoading && !staticData) {
    return (
      <div className="space-y-6 py-4">
        <Skeleton className="h-10 w-48 rounded-xl" />
        <Skeleton className="h-40 w-full rounded-3xl" />
        <Skeleton className="h-12 w-80 rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="lg:col-span-7 h-[480px] rounded-3xl" />
          <Skeleton className="lg:col-span-5 h-[480px] rounded-3xl" />
        </div>
      </div>
    );
  }

  // Only show error if we have NO data at all
  if (isError && !journey) {
    const status = error instanceof ApiError ? error.status : 0;
    const notFound = status === 404 || status === 400;

    return (
      <div className="py-12 max-w-xl mx-auto space-y-4">
        <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-rail-blue dark:text-slate-300">
          <ArrowLeft className="h-4 w-4" /> Back to Search
        </Link>
        <ErrorCard
          title={notFound ? 'Train not found' : status ? 'Live data unavailable' : 'No connection'}
          message={
            notFound
              ? `There is no train ${trainId}. Check the number and try again.`
              : status
              ? error!.message
              : 'Check your internet connection. This train has no copy saved on this device.'
          }
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  // If we get here, journey is guaranteed to be non-null
  if (!journey) return null;

  const loadingLive = !liveData && !isError;

  const statusCfg = STATUS_CONFIG[journey.status];

  // Build a lean SearchResult-compatible object for FavoriteButton
  const trainForFavorite = {
    id: journey.trainId,
    number: journey.number,
    name: journey.name,
    origin: journey.origin,
    destination: journey.destination,
  };

  return (
    <div className="space-y-4 py-2">
      {/* ─── Top Bar ─── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>

        <div className="flex items-center gap-2">
          {/* Status badge */}
          <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold', statusCfg.color)}>
            <span className={cn('h-1.5 w-1.5 rounded-full', statusCfg.dot)} />
            {loadingLive ? 'Checking…' : statusCfg.label}
          </span>

          {/* Favorite */}
          <FavoriteButton train={trainForFavorite} />

          {/* Share */}
          <button
            onClick={handleShare}
            className="inline-flex items-center gap-2 rounded-xl bg-rail-blue px-3.5 py-2 text-xs font-semibold text-white shadow-glow transition-all hover:bg-sky-600 active:scale-95"
          >
            {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
            <span className="hidden sm:inline">{copied ? 'Copied!' : 'Share'}</span>
          </button>
        </div>
      </div>

      {/* ─── Mobile Journey Summary ─── */}
      <MobileJourneySummary journey={journey} />

      {/* ─── Hero Journey Card (desktop) ─── */}
      <div className="hidden md:block">
        <JourneyCard journey={journey} onRefresh={() => refetch()} isRefreshing={isRefetching} />
      </div>

      <PredictionCard journey={journey} weather={weather ?? null} />

      <SafetyPanel journey={journey} />

      {/* ─── Not-Started / Cancelled Banner ─── */}
      {(journey.status === 'not_started' || journey.status === 'cancelled') && (
        <div className="glass-panel flex items-center gap-3 rounded-2xl p-4 border border-amber-500/20">
          <AlertCircle className="h-5 w-5 text-amber-500 flex-shrink-0" />
          <p className="text-sm text-slate-700 dark:text-slate-200">
            {journey.status === 'not_started'
              ? `Train #${journey.number} hasn't departed yet. Live tracking activates once the journey begins (scheduled departure: ${journey.stations[0]?.scheduledDeparture || 'check timetable'}).`
              : `Train #${journey.number} has been cancelled. Check with Indian Railways for other options.`}
          </p>
        </div>
      )}

      {/* ─── Fallback Data Banner ─── */}
      {journey.isFallback && !loadingLive && (
        <div className="glass-panel flex items-center gap-3 rounded-2xl p-4 border border-orange-500/20">
          <AlertCircle className="h-5 w-5 text-orange-500 flex-shrink-0" />
          <p className="text-sm text-slate-700 dark:text-slate-200">
            {journey.fallbackReason === 'quota'
              ? 'The live data limit has been reached for now. '
              : 'Live data is unavailable for this train right now. '}
            Only the route and end stations are shown, not where the train is.
          </p>
        </div>
      )}

      {/* ─── Tab Selector ─── */}
      <div className="flex items-center gap-1.5 rounded-2xl glass-panel p-1.5 shadow-glass w-fit flex-wrap">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={cn(
              'flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all duration-200 whitespace-nowrap',
              activeTab === id
                ? 'bg-rail-blue text-white shadow-glow'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* ─── Main Content ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Active feature panel */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-6">
          {activeTab === 'map' && <MapView journey={journey} className="h-[480px] w-full" />}
          {activeTab === 'weather' && <WeatherPanel journey={journey} />}
          {activeTab === 'analytics' && (
            <>
              <AnalyticsDashboard journey={journey} />
              <TerrainPanel trainId={journey.trainId} />
            </>
          )}
        </div>

        {/* Route Timeline */}
        <div className="lg:col-span-5 xl:col-span-4">
          <Timeline
            stations={journey.stations}
            currentStationCode={journey.currentStation?.code}
            dataFreshness={journey.dataFreshness}
          />
        </div>
      </div>
    </div>
  );
}
