// CORS helper for Next.js 14 route handlers.
//
// In Next.js 14, middleware runs BEFORE route handlers but cannot modify
// the route handler's response — the route handler's NextResponse.json()
// replaces the middleware's response entirely.
//
// Solution: middleware handles OPTIONS preflight (returns directly).
// Route handlers call this helper to add CORS headers to their responses.

import { NextResponse } from 'next/server';

function getAllowedOrigins(): string[] {
  const envOrigins = process.env.ALLOWED_ORIGINS || '';
  const origins = envOrigins
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (process.env.NODE_ENV === 'development') {
    origins.push('http://localhost:3000');
    origins.push('http://localhost:3111');
  }

  return origins;
}

const ALLOWED_ORIGINS = getAllowedOrigins();

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
  'Access-Control-Max-Age': '86400',
};

/**
 * Add CORS headers to a NextResponse.
 * Call this in every route handler before returning the response.
 *
 * @example
 *   const res = NextResponse.json({ data: ... });
 *   return applyCorsHeaders(res, request);
 */
export function applyCorsHeaders(
  response: NextResponse,
  request: Request
): NextResponse {
  const origin = request.headers.get('origin');

  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    response.headers.set('Access-Control-Allow-Origin', origin);
    // Append Origin to Vary for CDN cache correctness
    const existing = response.headers.get('Vary') || '';
    if (!existing.toLowerCase().includes('origin')) {
      response.headers.append('Vary', 'Origin');
    }
  }

  Object.entries(CORS_HEADERS).forEach(([key, value]) => {
    response.headers.set(key, value);
  });

  return response;
}
