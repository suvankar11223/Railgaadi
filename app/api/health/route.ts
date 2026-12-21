import { env } from '@/config/env';
import { ok } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** Shows which optional services are configured, without exposing any values. */
export function GET(request: Request) {
  return ok(request, {
    status: 'ok',
    configured: {
      liveTracking: Boolean(env.RAILRADAR_API_KEY),
      weather: Boolean(env.OPENWEATHER_API_KEY),
      sharedCache: Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN),
    },
  });
}
