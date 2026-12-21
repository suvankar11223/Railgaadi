import type { RRLive } from '@/lib/railradar';

const at = (code: string, name: string, lat: number, lng: number) => ({ code, name, lat, lng });

export function liveTrain(overrides: Partial<RRLive> = {}): RRLive {
  return {
    trainNumber: '12951',
    trainName: 'Mumbai Rajdhani',
    status: 'running',
    delayMinutes: 25,
    lastUpdatedAt: new Date().toISOString(),
    train: { source: at('BCT', 'Mumbai Central', 18.97, 72.82), destination: at('NDLS', 'New Delhi', 28.64, 77.22), distance: 1384, avgSpeed: 88 },
    currentLocation: { isActualPosition: false },
    route: [
      { stationCode: 'BCT', stationName: 'Mumbai Central', distance: 0, status: 'departed', scheduledDeparture: '17:00', delayDeparture: 0 },
      { stationCode: 'ST', stationName: 'Surat', distance: 263, status: 'departed', scheduledArrival: '19:43', delayArrival: 20 },
      { stationCode: 'RTM', stationName: 'Ratlam', distance: 653, status: 'upcoming', scheduledArrival: '23:50' },
      { stationCode: 'NDLS', stationName: 'New Delhi', distance: 1384, status: 'upcoming', scheduledArrival: '08:32' },
    ],
    ...overrides,
  };
}
