import { NextRequest, NextResponse } from 'next/server';
import { getTrainData } from '@/lib/data-sources';
import { getCached, setCached, coalesceRequest, CACHE_TTL } from '@/lib/cache';
import { applyCorsHeaders } from '@/lib/cors';
import { ApiResponse } from '@/types/api';
import { LiveJourney } from '@/types/train';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const trainId = params.id;
  if (!trainId) {
    return applyCorsHeaders(NextResponse.json<ApiResponse<never>>(
      { success: false, error: 'Train ID is required', timestamp: new Date().toISOString() },
      { status: 400 }
    ), request);
  }

  const cacheKey = `live:${trainId}`;

  // Try cache first (memory → Redis)
  const cached = await getCached<LiveJourney>(cacheKey);
  if (cached) {
    return applyCorsHeaders(NextResponse.json<ApiResponse<LiveJourney>>({
      success: true,
      data: cached,
      cached: true,
      timestamp: new Date().toISOString(),
      freshness: cached.dataFreshness,
      source: cached.positionSource === 'fallback' ? 'static' : cached.positionSource === 'station' ? 'ntes' : 'railradar',
    }), request);
  }

  // Fetch from data sources (RailRadar → NTES → Static) with request coalescing
  try {
    const journey = await coalesceRequest(cacheKey, () => getTrainData(trainId));
    if (!journey) {
      return applyCorsHeaders(NextResponse.json<ApiResponse<never>>(
        { success: false, error: 'Live journey not found for train', timestamp: new Date().toISOString() },
        { status: 404 }
      ), request);
    }

    // Cache with tiered TTL based on data quality
    const ttl = journey.dataFreshness === 'fallback'
      ? CACHE_TTL.schedule    // Static data — cache for 24h
      : journey.dataFreshness === 'stale'
      ? CACHE_TTL.analytics   // Stale data — cache for 5min
      : CACHE_TTL.live;       // Fresh data — cache for 30s

    await setCached(cacheKey, journey, ttl);

    return applyCorsHeaders(NextResponse.json<ApiResponse<LiveJourney>>({
      success: true,
      data: journey,
      cached: false,
      timestamp: new Date().toISOString(),
      freshness: journey.dataFreshness,
      source: journey.positionSource === 'fallback' ? 'static' : journey.positionSource === 'station' ? 'ntes' : 'railradar',
    }), request);
  } catch (err: any) {
    const isQuota = err.message?.includes('QUOTA_EXCEEDED');

    // Try to return stale cache on error
    const staleData = await getCached<LiveJourney>(cacheKey);
    if (staleData) {
      return applyCorsHeaders(NextResponse.json<ApiResponse<LiveJourney>>({
        success: true,
        data: staleData,
        cached: true,
        timestamp: new Date().toISOString(),
      freshness: 'stale',
      source: 'static',
      }), request);
    }

    return applyCorsHeaders(NextResponse.json<ApiResponse<never>>(
      { success: false, error: isQuota ? `QUOTA_EXCEEDED: ${err.message}` : (err.message || 'Failed to fetch'), timestamp: new Date().toISOString() },
      { status: isQuota ? 429 : 500 }
    ), request);
  }
}
