import 'server-only';
import { NextResponse } from 'next/server';
import type { ApiResponse } from '@/types/api';
import { corsHeaders } from './cors';

export function ok<T>(request: Request, data: T, cached = false) {
  const body: ApiResponse<T> = { success: true, data, cached, timestamp: new Date().toISOString() };
  return NextResponse.json(body, { headers: corsHeaders(request.headers.get('origin')) });
}

export function fail(request: Request, status: number, error: string) {
  const body: ApiResponse<never> = { success: false, error, timestamp: new Date().toISOString() };
  return NextResponse.json(body, { status, headers: corsHeaders(request.headers.get('origin')) });
}

const hits = new Map<string, { count: number; resetAt: number }>();

/**
 * Basic per-visitor limit that protects the upstream API quotas.
 * It is kept in memory, so on serverless hosting each instance counts separately.
 */
export function isRateLimited(request: Request, max = 60, windowMs = 60_000, scope = 'all'): boolean {
  const now = Date.now();
  const ip = `${scope}:${request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local'}`;
  if (hits.size > 5000) for (const [key, hit] of hits) if (now > hit.resetAt) hits.delete(key);
  const hit = hits.get(ip);
  if (!hit || now > hit.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + windowMs });
    return false;
  }
  return ++hit.count > max;
}
