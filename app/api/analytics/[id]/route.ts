import { NextRequest, NextResponse } from 'next/server';
import { getTrainData } from '@/lib/data-sources';
import { getElevationProfile, ElevationPoint } from '@/lib/opentopography';
import { getCached, setCached, coalesceRequest, CACHE_TTL } from '@/lib/cache';
import { applyCorsHeaders } from '@/lib/cors';
import { ApiResponse } from '@/types/api';

import { AnalyticsResponse } from '@/types/analytics';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const trainId = params.id;
  const cacheKey = `analytics:${trainId}`;

  const cached = await getCached<AnalyticsResponse>(cacheKey);
  if (cached) {
    return applyCorsHeaders(NextResponse.json<ApiResponse<AnalyticsResponse>>({
      success: true,
      data: cached,
      cached: true,
      timestamp: new Date().toISOString(),
    }), request);
  }

  try {
    const journey = await coalesceRequest(`live:${trainId}`, () => getTrainData(trainId));
    if (!journey) {
      return applyCorsHeaders(NextResponse.json<ApiResponse<never>>(
        { success: false, error: 'Journey not found', timestamp: new Date().toISOString() },
        { status: 404 }
      ), request);
    }

    const routeCoords = journey.routeGeometry || journey.stations.map((s) => [s.lng, s.lat]);
    const elevationProfile = await getElevationProfile(routeCoords, journey.totalDistanceKm);

    const highestElevationM = Math.max(...elevationProfile.map((e) => e.elevationM), 520);

    const delayHistory = journey.stations.map((s) => ({
      stationCode: s.code,
      stationName: s.name,
      delayMinutes: s.delayMinutes,
    }));

    const result: AnalyticsResponse = {
      trainId,
      totalDistanceKm: journey.totalDistanceKm,
      distanceCoveredKm: journey.distanceCoveredKm,
      remainingDistanceKm: journey.remainingDistanceKm,
      completionPercentage: journey.completionPercentage,
      highestElevationM,
      elevationProfile,
      delayHistory,
    };

    await setCached(cacheKey, result, CACHE_TTL.analytics);

    return applyCorsHeaders(NextResponse.json<ApiResponse<AnalyticsResponse>>({
      success: true,
      data: result,
      cached: false,
      timestamp: new Date().toISOString(),
    }), request);
  } catch (err: any) {
    return applyCorsHeaders(NextResponse.json<ApiResponse<never>>(
      { success: false, error: err.message || 'Failed to compute analytics', timestamp: new Date().toISOString() },
      { status: 500 }
    ), request);
  }
}
