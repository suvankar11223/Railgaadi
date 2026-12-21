import 'server-only';
import trainIndex from '../public/train-index.json';
import stationCoords from '../public/stations-coords.json';
import { TrainSearch, type TrainIndexEntry } from './train-search';

export const trains = new TrainSearch(trainIndex as TrainIndexEntry[]);

export function getStationCoords(code: string): { lat: number; lng: number } | null {
  const pair = (stationCoords as unknown as Record<string, [number, number]>)[code.toUpperCase()];
  return pair ? { lat: pair[0], lng: pair[1] } : null;
}
