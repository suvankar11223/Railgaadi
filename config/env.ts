// Server-only settings. Never import this file from a client component.
export const env = {
  RAILRADAR_API_KEY: process.env.RAILRADAR_API_KEY || '',
  RAILRADAR_BASE_URL: process.env.RAILRADAR_BASE_URL || 'https://api.railradar.in/v1',
  OPENWEATHER_API_KEY: process.env.OPENWEATHER_API_KEY || '',
  // The RailRadar free tier allows about 50 requests a day, so live results are shared between visitors for a while.
  LIVE_CACHE_SECONDS: Math.max(30, Number(process.env.LIVE_CACHE_SECONDS) || 120),
};
