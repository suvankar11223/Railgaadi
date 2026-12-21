export interface Station {
  code: string;
  name: string;
  lat: number;
  lng: number;
  scheduledArrival: string;
  scheduledDeparture: string;
  /** Reported time for stops already reached, expected time for later ones. */
  actualArrival?: string;
  actualDeparture?: string;
  /** Null when the source has no delay for this stop. */
  delayMinutes: number | null;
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
  /** Speed reported with the latest position, when there is one. */
  speedKmh: number | null;
  /** Timetable average, shown when the current speed is unknown. */
  averageSpeedKmh: number | null;
  /** Station the train is at or last passed. It may not be a scheduled stop. */
  lastSeenAt?: string;
  /** True when this run has a cancellation, diversion or reschedule. */
  hasExceptions: boolean;
  distanceCoveredKm: number;
  remainingDistanceKm: number;
  totalDistanceKm: number;
  completionPercentage: number;
  /** Next scheduled stop with its expected arrival. */
  ETA: string;
  previousStation?: Station;
  currentStation?: Station;
  nextStation?: Station;
  /** Scheduled stops only, not every station the train passes. */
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
