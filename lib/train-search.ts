// Train search, shared by the browser and the API.

export interface TrainIndexEntry {
  n: string; // number
  nm: string; // name
  f: string; // from station
  fc: string; // from code
  t: string; // to station
  tc: string; // to code
  ty: string; // type
  d: number; // distance in km
}

const POPULAR = ['12951', '12301', '12621', '12001', '12259', '12002', '12952', '12302'];

const words = (text: string) => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

export class TrainSearch {
  private byNumber: Map<string, TrainIndexEntry>;
  private rows: { train: TrainIndexEntry; name: string[]; place: string[] }[];

  constructor(trains: TrainIndexEntry[]) {
    this.byNumber = new Map(trains.map((train) => [train.n, train]));
    this.rows = trains.map((train) => ({
      train,
      name: words(train.nm),
      place: words(`${train.f} ${train.fc} ${train.t} ${train.tc}`),
    }));
  }

  get(number: string): TrainIndexEntry | undefined {
    return this.byNumber.get(number);
  }

  /** Every word must match the number, name or a station. Closest matches come first. */
  search(query: string, limit = 15): TrainIndexEntry[] {
    const terms = words(query);
    if (terms.length === 0) return POPULAR.flatMap((n) => this.byNumber.get(n) ?? []);

    const scored: { train: TrainIndexEntry; score: number }[] = [];
    for (const { train, name, place } of this.rows) {
      let score = 0;
      for (const term of terms) {
        const best = Math.max(
          train.n === term ? 100 : train.n.startsWith(term) ? 50 : 0,
          name.includes(term) ? 10 : name.some((w) => w.startsWith(term)) ? 6 : 0,
          place.includes(term) ? 5 : place.some((w) => w.startsWith(term)) ? 3 : 0,
        );
        if (best === 0) {
          score = 0;
          break;
        }
        score += best;
      }
      if (score > 0) scored.push({ train, score });
    }
    return scored
      .sort((a, b) => b.score - a.score || a.train.n.localeCompare(b.train.n))
      .slice(0, limit)
      .map(({ train }) => train);
  }
}

export function toSearchResult(t: TrainIndexEntry) {
  return {
    id: t.n,
    number: t.n,
    name: t.nm,
    origin: { code: t.fc, name: t.f },
    destination: { code: t.tc, name: t.t },
  };
}
