import { ElevationPoint } from '@/lib/opentopography';

export interface AnalyticsResponse {
  trainId: string;
  totalDistanceKm: number;
  distanceCoveredKm: number;
  remainingDistanceKm: number;
  completionPercentage: number;
  highestElevationM: number;
  elevationProfile: ElevationPoint[];
  delayHistory: { stationCode: string; stationName: string; delayMinutes: number }[];
}
