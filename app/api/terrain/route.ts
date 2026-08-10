import { NextRequest, NextResponse } from 'next/server';
import { getTerrainFeatures, TerrainFeature } from '@/lib/overpass';
import { getTrainData } from '@/lib/data-sources';
import { getCached, setCached, coalesceRequest, CACHE_TTL } from '@/lib/cache';
import { applyCorsHeaders } from '@/lib/cors';
import { ApiResponse } from '@/types/api';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const trainId = searchParams.get('trainId');

  if (!trainId) {
    return applyCorsHeaders(NextResponse.json<ApiResponse<never>>(
      { success: false, error: 'trainId is required', timestamp: new Date().toISOString() },
      { status: 400 }
    ), request);
  }

  const cacheKey = `terrain:${trainId}`;
  const cached = await getCached<TerrainFeature[]>(cacheKey);
  if (cached) {
    return applyCorsHeaders(NextResponse.json<ApiResponse<TerrainFeature[]>>({
      success: true,
      data: cached,
      cached: true,
      timestamp: new Date().toISOString(),
    }), request);
  }

  try {
    const journey = await coalesceRequest(`live:${trainId}`, () => getTrainData(trainId));
    if (!journey) {
      return applyCorsHeaders(NextResponse.json<ApiResponse<TerrainFeature[]>>({
        success: true,
        data: [],
        cached: false,
        timestamp: new Date().toISOString(),
      }), request);
    }

    const routeCoords =
      journey.routeGeometry ||
      journey.stations.filter((s) => s.lat && s.lng).map((s) => [s.lng, s.lat] as [number, number]);

    const features = await getTerrainFeatures(routeCoords);

    const origin = journey.stations[0];
    if (origin?.lat && origin?.lng) {
      features.forEach((f) => {
        const dlat = f.lat - origin.lat;
        const dlng = f.lng - origin.lng;
        f.distanceKm = Math.round(Math.sqrt(dlat * dlat + dlng * dlng) * 111);
      });
    }

    features.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));

    await setCached(cacheKey, features, CACHE_TTL.terrain);

    return applyCorsHeaders(NextResponse.json<ApiResponse<TerrainFeature[]>>({
      success: true,
      data: features,
      cached: false,
      timestamp: new Date().toISOString(),
    }), request);
  } catch (err: any) {
    return applyCorsHeaders(NextResponse.json<ApiResponse<never>>(
      { success: false, error: err.message || 'Terrain fetch failed', timestamp: new Date().toISOString() },
      { status: 500 }
    ), request);
  }
}
