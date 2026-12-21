import type { RRLive } from '@/lib/railradar';

const day = (time: string, date = '21') => `2026-12-${date}T${time}:00+05:30`;

/** Follows https://railradar.in/docs/live-train-status, with times from a real run of train 12951. */
export function liveTrain(overrides: Partial<RRLive> = {}): RRLive {
  return {
    trainNumber: '12951',
    trainName: 'Mumbai Central - New Delhi Tejas Rajdhani Express',
    status: 'running',
    delayMinutes: 14,
    lastUpdatedAt: new Date().toISOString(),
    train: {
      source: { code: 'MMCT', name: 'Mumbai Central', lat: 18.970784, lng: 72.819403 },
      destination: { code: 'NDLS', name: 'New Delhi', lat: 28.64177, lng: 77.22027 },
      distance: 1386.5,
      avgSpeed: 89,
    },
    currentLocation: { stationCode: 'MRL', stationName: 'Maroli', status: 'departed', distanceFromOriginKm: 242.3, speedKmh: 104.4 },
    route: [
      { stationCode: 'MMCT', stationName: 'Mumbai Central', isHalt: true, status: 'departed', scheduledDeparture: day('17:00'), actualDeparture: day('17:05'), delayDeparture: 6, platform: '5', distance: 0 },
      { stationCode: 'BVI', stationName: 'Borivali', isHalt: true, status: 'departed', scheduledArrival: day('17:20'), scheduledDeparture: day('17:22'), actualArrival: day('17:32'), delayArrival: 13, distance: 30 },
      { stationCode: 'MRL', stationName: 'Maroli', isHalt: false, status: 'departed', scheduledArrival: day('19:30'), distance: 242 },
      { stationCode: 'SCH', stationName: 'Sachin', isHalt: false, status: 'upcoming', scheduledArrival: day('19:34'), distance: 249 },
      { stationCode: 'ST', stationName: 'Surat', isHalt: true, status: 'upcoming', scheduledArrival: day('19:43'), scheduledDeparture: day('19:48'), actualArrival: day('20:00'), delayArrival: 17, platform: '1', distance: 264 },
      { stationCode: 'RTM', stationName: 'Ratlam Jn', isHalt: true, status: 'upcoming', scheduledArrival: day('00:25', '22'), actualArrival: day('00:56', '22'), delayArrival: 31, distance: 654 },
      { stationCode: 'NDLS', stationName: 'New Delhi', isHalt: true, status: 'upcoming', scheduledArrival: day('08:32', '22'), actualArrival: day('08:57', '22'), delayArrival: 25, distance: 1386.5 },
    ],
    exceptions: [],
    ...overrides,
  };
}
