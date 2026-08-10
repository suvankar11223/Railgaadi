import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// ─── Allowed Origins ─────────────────────────────────────────────────────────
// Configurable via ALLOWED_ORIGINS env var (comma-separated).
// In development, localhost is always allowed.
// In production, set ALLOWED_ORIGINS to your domain(s).

function getAllowedOrigins(): string[] {
  const envOrigins = process.env.ALLOWED_ORIGINS || '';
  const origins = envOrigins
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  // Always allow localhost in development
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
  'Access-Control-Max-Age': '86400', // 24 hours — reduce preflight frequency
};

// ─── CORS Handler ───────────────────────────────────────────────────────────

function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return false;

  // Exact match
  if (ALLOWED_ORIGINS.includes(origin)) return true;

  // Allow same-origin requests (no origin header = same-origin)
  return false;
}

function handlePreflight(request: NextRequest): NextResponse {
  const origin = request.headers.get('origin');
  const allowed = isOriginAllowed(origin);

  const headers: Record<string, string> = { ...CORS_HEADERS };

  if (allowed && origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Vary'] = 'Origin'; // Cache per-origin
  }

  // Return empty 200 — browser accepts preflight and sends actual request
  return NextResponse.json({}, { status: 200, headers });
}

function handleCorsHeaders(
  response: NextResponse,
  request: NextRequest
): NextResponse {
  const origin = request.headers.get('origin');
  const allowed = isOriginAllowed(origin);

  if (allowed && origin) {
    response.headers.set('Access-Control-Allow-Origin', origin);

    // Append Origin to existing Vary header (Next.js sets RSC, etc.)
    const existingVary = response.headers.get('Vary') || '';
    if (!existingVary.toLowerCase().includes('origin')) {
      response.headers.append('Vary', 'Origin');
    }
  }

  Object.entries(CORS_HEADERS).forEach(([key, value]) => {
    response.headers.set(key, value);
  });

  return response;
}

// ─── Middleware ──────────────────────────────────────────────────────────────

export function middleware(request: NextRequest) {
  // Only handle API routes
  if (!request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  // Handle CORS preflight (OPTIONS) — return immediately, don't hit the route
  if (request.method === 'OPTIONS') {
    return handlePreflight(request);
  }

  // For actual requests, let the route handler run, then add CORS headers
  const response = NextResponse.next();
  return handleCorsHeaders(response, request);
}

export const config = {
  matcher: '/api/:path*',
};
