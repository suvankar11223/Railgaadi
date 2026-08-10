/**
 * Build script: Generates lightweight train index for client-side search.
 * Strips routeCoords (24MB) → produces ~500KB index for client.
 *
 * Run: npx tsx scripts/build-train-index.ts
 */

import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const INPUT_FILE = path.join(DATA_DIR, 'trains.json');
const OUTPUT_INDEX = path.join(DATA_DIR, 'train-index.json');
const OUTPUT_ROUTES = path.join(DATA_DIR, 'train-routes.json');

interface TrainFull {
  number: string;
  name: string;
  from: string;
  fromCode: string;
  to: string;
  toCode: string;
  type: string;
  distance: number;
  routeCoords: [number, number][];
}

interface TrainIndexEntry {
  n: string;   // number
  nm: string;  // name
  f: string;   // from
  fc: string;  // fromCode
  t: string;   // to
  tc: string;  // toCode
  ty: string;  // type
  d: number;   // distance
}

interface TrainRouteEntry {
  n: string;              // number
  rc: [number, number][]; // routeCoords
}

function main() {
  console.log('Building train index...\n');

  const raw = fs.readFileSync(INPUT_FILE, 'utf-8');
  const trains: TrainFull[] = JSON.parse(raw);

  console.log(`Input: ${trains.length} trains`);

  // Build stripped index (no routeCoords)
  const index: TrainIndexEntry[] = trains.map(t => ({
    n: t.number,
    nm: t.name,
    f: t.from || '',
    fc: t.fromCode || '',
    t: t.to || '',
    tc: t.toCode || '',
    ty: t.type || '',
    d: t.distance || 0,
  }));

  // Build routes-only file (server-side only)
  const routes: TrainRouteEntry[] = trains
    .filter(t => t.routeCoords && t.routeCoords.length > 0)
    .map(t => ({
      n: t.number,
      rc: t.routeCoords,
    }));

  // Write files
  fs.writeFileSync(OUTPUT_INDEX, JSON.stringify(index));
  fs.writeFileSync(OUTPUT_ROUTES, JSON.stringify(routes));

  const indexSize = fs.statSync(OUTPUT_INDEX).size;
  const routesSize = fs.statSync(OUTPUT_ROUTES).size;
  const rawSize = fs.statSync(INPUT_FILE).size;

  console.log(`\nOutput:`);
  console.log(`  train-index.json: ${(indexSize / 1024).toFixed(0)} KB (${index.length} trains)`);
  console.log(`  train-routes.json: ${(routesSize / 1024 / 1024).toFixed(1)} MB (${routes.length} routes)`);
  console.log(`\nReduction: ${(rawSize / 1024 / 1024).toFixed(1)} MB → ${(indexSize / 1024).toFixed(0)} KB (${((1 - indexSize / rawSize) * 100).toFixed(1)}% smaller)`);
}

main();
