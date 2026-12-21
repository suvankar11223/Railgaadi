import { TrainSearch, type TrainIndexEntry } from './train-search';

// The 640 KB train list is fetched once, on demand, instead of being part of the JavaScript bundle.
let trains: Promise<TrainSearch> | null = null;

export function loadTrains(): Promise<TrainSearch> {
  trains ??= fetch('/train-index.json')
    .then((res) => {
      if (!res.ok) throw new Error(`Train list failed to load (${res.status})`);
      return res.json() as Promise<TrainIndexEntry[]>;
    })
    .then((list) => new TrainSearch(list))
    .catch((err) => {
      trains = null; // allow a retry
      throw err;
    });
  return trains;
}
