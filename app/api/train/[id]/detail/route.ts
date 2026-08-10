import { NextRequest, NextResponse } from 'next/server';
import { readFileSync } from 'fs';
import { join } from 'path';
import { getTrainByNumber, indexToEntry } from '@/lib/trains-db';
import { getStationByCode } from '@/lib/stations-db';
import { getCached, setCached, CACHE_TTL } from '@/lib/cache';
import { applyCorsHeaders } from '@/lib/cors';
import { ApiResponse } from '@/types/api';

export interface TrainDetail {
  number: string;
  name: string;
  type: string;
  from: string;
  fromCode: string;
  to: string;
  toCode: string;
  distance: number;
  routeCoords?: [number, number][];
  originCoords?: [number, number];
  destCoords?: [number, number];
}

// Load routes on-demand (server-side only, ~10MB)
let routesData: Record<string, [number, number][]> | null = null;

function getRoutes(): Record<string, [number, number][]> {
  if (routesData) return routesData;
  try {
    const filePath = join(process.cwd(), 'data', 'train-routes.json');
    const data = JSON.parse(readFileSync(filePath, 'utf8')) as { n: string; rc: [number, number][] }[];
    routesData = {};
    for (const entry of data) {
      routesData[entry.n] = entry.rc;
    }
    return routesData;
  } catch {
    return {};
  }
}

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

  const cacheKey = `train:detail:${trainId}`;

  // Check Redis cache
  const cached = await getCached<TrainDetail>(cacheKey);
  if (cached) {
    return applyCorsHeaders(NextResponse.json<ApiResponse<TrainDetail>>({
      success: true,
      data: cached,
      cached: true,
      timestamp: new Date().toISOString(),
    }), request);
  }

  // Get train from index
  const indexEntry = getTrainByNumber(trainId);
  if (!indexEntry) {
    return applyCorsHeaders(NextResponse.json<ApiResponse<never>>(
      { success: false, error: 'Train not found', timestamp: new Date().toISOString() },
      { status: 404 }
    ), request);
  }

  // Get route geometry from routes file
  const routes = getRoutes();
  const routeCoords = routes[trainId];

  // Get station coordinates
  const fromStation = getStationByCode(indexEntry.fc);
  const toStation = getStationByCode(indexEntry.tc);

  const detail: TrainDetail = {
    number: indexEntry.n,
    name: indexEntry.nm,
    type: indexEntry.ty,
    from: indexEntry.f,
    fromCode: indexEntry.fc,
    to: indexEntry.t,
    toCode: indexEntry.tc,
    distance: indexEntry.d,
    routeCoords,
    originCoords: fromStation ? [fromStation.lng, fromStation.lat] : undefined,
    destCoords: toStation ? [toStation.lng, toStation.lat] : undefined,
  };

  // Cache for 24 hours (static data)
  await setCached(cacheKey, detail, CACHE_TTL.schedule);

  return applyCorsHeaders(NextResponse.json<ApiResponse<TrainDetail>>({
    success: true,
    data: detail,
    cached: false,
    timestamp: new Date().toISOString(),
  }), request);
}
