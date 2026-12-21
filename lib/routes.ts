import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { sampleLine, type LngLat } from './geo';

let routes: Promise<Map<string, LngLat[]>> | null = null;

function load() {
  routes ??= readFile(join(process.cwd(), 'data', 'train-routes.json'), 'utf8')
    .then((text) => new Map((JSON.parse(text) as { n: string; rc: LngLat[] }[]).map((r) => [r.n, r.rc])))
    .catch((err) => {
      routes = null;
      throw err;
    });
  return routes;
}

/** Track shape from the local database, so it never costs a RailRadar request. */
export async function getRouteGeometry(trainNumber: string): Promise<LngLat[] | undefined> {
  try {
    const line = (await load()).get(trainNumber);
    return line && line.length > 1 ? sampleLine(line, 300) : undefined;
  } catch (err) {
    console.warn('[routes] could not load route geometry:', err);
    return undefined;
  }
}
