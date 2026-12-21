import type { ElevationPoint } from '@/lib/elevation';

export interface AnalyticsResponse {
  trainId: string;
  /** Null when the elevation service is unavailable or the route is unknown. */
  highestElevationM: number | null;
  elevationProfile: ElevationPoint[];
}
