/**
 * Rebuilds the bundled train and station data from datameet/railways (CC0).
 * Writes public/train-index.json, public/stations-coords.json and data/train-routes.json.
 *
 * Run: npm run data
 */
import { writeFileSync } from 'node:fs';

const SOURCE = 'https://raw.githubusercontent.com/datameet/railways/master';

interface Feature<P> {
  properties: P;
  geometry: { coordinates: unknown } | null;
}

interface TrainProps {
  number?: string | number;
  name?: string;
  from_station_name?: string;
  from_station_code?: string;
  to_station_name?: string;
  to_station_code?: string;
  type?: string;
  distance?: number;
}

async function load<P>(file: string): Promise<Feature<P>[]> {
  const res = await fetch(`${SOURCE}/${file}`);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return ((await res.json()) as { features: Feature<P>[] }).features;
}

function save(path: string, value: unknown) {
  const text = JSON.stringify(value);
  writeFileSync(path, text);
  console.log(`${path}: ${Math.round(text.length / 1024)} KB`);
}

async function main() {
  const [stations, trains] = await Promise.all([load<{ code?: string }>('stations.json'), load<TrainProps>('trains.json')]);

  const coords: Record<string, [number, number]> = {};
  for (const { properties, geometry } of stations) {
    const [lng, lat] = (geometry?.coordinates as [number, number] | undefined) ?? [0, 0];
    if (properties.code && lat && lng) coords[properties.code.toUpperCase()] = [lat, lng];
  }

  const named = trains
    .filter((t) => t.properties.number && t.properties.name)
    .sort((a, b) => String(a.properties.number).localeCompare(String(b.properties.number)));

  save('public/stations-coords.json', coords);
  save(
    'public/train-index.json',
    named.map(({ properties: p }) => ({
      n: String(p.number),
      nm: p.name,
      f: p.from_station_name ?? '',
      fc: p.from_station_code ?? '',
      t: p.to_station_name ?? '',
      tc: p.to_station_code ?? '',
      ty: p.type ?? '',
      d: p.distance ?? 0,
    })),
  );
  save(
    'data/train-routes.json',
    named.flatMap(({ properties, geometry }) => {
      const line = geometry?.coordinates;
      return Array.isArray(line) && line.length > 0 ? [{ n: String(properties.number), rc: line }] : [];
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
