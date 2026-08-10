import { NextRequest, NextResponse } from 'next/server';
import { searchTrains } from '@/lib/railradar';
import { searchLocalTrains } from '@/lib/trains-db';
import { getCached, setCached, coalesceRequest, CACHE_TTL } from '@/lib/cache';
import { applyCorsHeaders } from '@/lib/cors';
import { ApiResponse } from '@/types/api';
import { SearchResult } from '@/types/train';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('query') || '';
  const cacheKey = `search:${query.toLowerCase().trim()}`;

  // Try cache first
  const cached = await getCached<SearchResult[]>(cacheKey);
  if (cached) {
    return applyCorsHeaders(NextResponse.json<ApiResponse<SearchResult[]>>({
      success: true,
      data: cached,
      cached: true,
      timestamp: new Date().toISOString(),
    }), request);
  }

  // Try RailRadar API with coalescing
  try {
    const results = await coalesceRequest(cacheKey, () => searchTrains(query));
    await setCached(cacheKey, results, CACHE_TTL.search);

    return applyCorsHeaders(NextResponse.json<ApiResponse<SearchResult[]>>({
      success: true,
      data: results,
      cached: false,
      timestamp: new Date().toISOString(),
    }), request);
  } catch (err: any) {
    // Fallback to local offline DB
    const localResults = searchLocalTrains(query).map((t) => ({
      id: t.n,
      number: t.n,
      name: t.nm,
      origin: { code: t.fc, name: t.f },
      destination: { code: t.tc, name: t.t },
    }));

    // Cache local results briefly
    await setCached(cacheKey, localResults, 60);

    return applyCorsHeaders(NextResponse.json<ApiResponse<SearchResult[]>>({
      success: true,
      data: localResults,
      cached: false,
      timestamp: new Date().toISOString(),
    }), request);
  }
}
