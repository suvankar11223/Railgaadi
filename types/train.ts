export interface Station {
  code: string;
  name: string;
  lat: number;
  lng: number;
  scheduledArrival: string;
  scheduledDeparture: string;
  actualArrival?: string;
  actualDeparture?: string;
  delayMinutes: number;
  distanceKm: number;
  status: 'passed' | 'current' | 'upcoming';
  platform?: string;
}

export interface SearchResult {
  id: string;
  number: string;
  name: string;
  origin: { code: string; name: string };
  destination: { code: string; name: string };
}

export type DataFreshness = 'live' | 'recent' | 'estimated' | 'stale' | 'fallback';
export type PositionSource = 'gps' | 'station' | 'interpolated' | 'fallback';
export type JourneyStatus = 'running' | 'delayed' | 'on_time' | 'cancelled' | 'not_started' | 'completed' | 'unknown';

export interface LiveJourney {
  trainId: string;
  number: string;
  name: string;
  origin: { code: string; name: string };
  destination: { code: string; name: string };
  currentLocation: { lat: number; lng: number };
  /** 'unknown' when only the timetable database is available. */
  status: JourneyStatus;
  delayMinutes: number;
  /** Average speed from the timetable. The data source does not report current speed. */
  averageSpeedKmh: number | null;
  distanceCoveredKm: number;
  remainingDistanceKm: number;
  totalDistanceKm: number;
  completionPercentage: number;
  /** Next stop with its expected arrival, including the current delay. */
  ETA: string;
  previousStation?: Station;
  currentStation?: Station;
  nextStation?: Station;
  stations: Station[];
  routeGeometry?: [number, number][]; // [lng, lat]
  dataFreshness: DataFreshness;
  positionSource: PositionSource;
  /** When the data source last updated this train (ISO). */
  lastUpdated: string;
  /** True when there is no live data and only origin, destination and distance are known. */
  isFallback: boolean;
  /** Why live data is missing, when it is. */
  fallbackReason?: 'quota' | 'unavailable';
}
