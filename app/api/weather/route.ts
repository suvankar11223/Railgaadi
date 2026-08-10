import { NextRequest, NextResponse } from 'next/server';
import { getWeatherForLocation, WeatherData } from '@/lib/openweather';
import { getCached, setCached, CACHE_TTL } from '@/lib/cache';
import { applyCorsHeaders } from '@/lib/cors';
import { ApiResponse } from '@/types/api';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const lat = parseFloat(searchParams.get('lat') || '0');
  const lng = parseFloat(searchParams.get('lng') || '0');
  const name = searchParams.get('name') || '';
  const code = searchParams.get('code') || '';

  if (!lat || !lng) {
    return applyCorsHeaders(NextResponse.json<ApiResponse<never>>(
      { success: false, error: 'lat and lng parameters are required', timestamp: new Date().toISOString() },
      { status: 400 }
    ), request);
  }

  const cacheKey = `weather:${lat.toFixed(2)}:${lng.toFixed(2)}`;
  const cached = await getCached<WeatherData>(cacheKey);
  if (cached) {
    return applyCorsHeaders(NextResponse.json<ApiResponse<WeatherData>>({
      success: true,
      data: cached,
      cached: true,
      timestamp: new Date().toISOString(),
    }), request);
  }

  try {
    const weather = await getWeatherForLocation(lat, lng, name, code);
    await setCached(cacheKey, weather, CACHE_TTL.weather);

    return applyCorsHeaders(NextResponse.json<ApiResponse<WeatherData>>({
      success: true,
      data: weather,
      cached: false,
      timestamp: new Date().toISOString(),
    }), request);
  } catch (err: any) {
    return applyCorsHeaders(NextResponse.json<ApiResponse<never>>(
      { success: false, error: err.message || 'Weather request failed', timestamp: new Date().toISOString() },
      { status: 500 }
    ), request);
  }
}
