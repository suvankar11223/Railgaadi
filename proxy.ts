import { NextResponse, type NextRequest } from 'next/server';
import { corsHeaders } from '@/lib/cors';

/** Answers CORS preflight requests. Route handlers add the headers to real responses. */
export function proxy(request: NextRequest) {
  if (request.method !== 'OPTIONS') return NextResponse.next();
  return new NextResponse(null, { status: 204, headers: corsHeaders(request.headers.get('origin')) });
}

export const config = { matcher: '/api/:path*' };
