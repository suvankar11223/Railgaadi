import { NextRequest, NextResponse } from 'next/server';
import { applyCorsHeaders } from '@/lib/cors';

export async function GET(request: NextRequest) {
  const config = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
  };

  // Don't return empty config
  if (!config.apiKey) {
    return applyCorsHeaders(NextResponse.json({ error: 'Firebase not configured' }, { status: 404 }), request);
  }

  return applyCorsHeaders(NextResponse.json(config, {
    headers: { 'Cache-Control': 'public, max-age=86400, immutable' },
  }), request);
}
