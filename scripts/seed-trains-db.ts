/**
 * Seed script: Fetches comprehensive Indian train + station data
 * from free public sources.
 *
 * Sources:
 * 1. datameet/railways (GitHub) — 7000+ stations, 3600+ trains (CC0 license)
 * 2. RailRadar API — current train names (50 req/day free tier)
 *
 * Run: npx tsx scripts/seed-trains-db.ts
 */

import fs from 'fs';
import path from 'path';

const OUTPUT_DIR = path.join(process.cwd(), 'data');
const STATIONS_FILE = path.join(OUTPUT_DIR, 'stations.json');
const TRAINS_FILE = path.join(OUTPUT_DIR, 'trains.json');

// ─── Fetch datameet stations (GeoJSON FeatureCollection) ───
async function fetchDatameetStations(): Promise<any[]> {
  console.log('Fetching stations from datameet/railways...');
  const url = 'https://raw.githubusercontent.com/datameet/railways/master/stations.json';
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch stations: ${res.status}`);
  const geojson = await res.json();

  return geojson.features
    .filter((f: any) => f.properties?.code && f.properties?.name)
    .map((f: any) => ({
      code: f.properties.code,
      name: f.properties.name,
      lat: f.geometry?.coordinates?.[1] || 0,
      lng: f.geometry?.coordinates?.[0] || 0,
      state: f.properties.state || '',
      zone: f.properties.zone || '',
    }));
}

// ─── Fetch datameet trains (GeoJSON FeatureCollection) ───
async function fetchDatameetTrains(): Promise<any[]> {
  console.log('Fetching trains from datameet/railways...');
  const url = 'https://raw.githubusercontent.com/datameet/railways/master/trains.json';
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch trains: ${res.status}`);
  const geojson = await res.json();

  return geojson.features
    .filter((f: any) => f.properties?.number && f.properties?.name)
    .map((f: any) => ({
      number: String(f.properties.number),
      name: f.properties.name,
      from: f.properties.from_station_name || '',
      fromCode: f.properties.from_station_code || '',
      to: f.properties.to_station_name || '',
      toCode: f.properties.to_station_code || '',
      type: f.properties.type || '',
      distance: f.properties.distance || 0,
      routeCoords: f.geometry?.coordinates || [],
    }));
}

// ─── Fetch RailRadar train list (1 API call) ───
async function fetchRailRadarTrains(): Promise<Record<string, string>> {
  const apiKey = process.env.RAILRADAR_API_KEY;
  if (!apiKey) {
    console.warn('RAILRADAR_API_KEY not set — skipping RailRadar fetch');
    return {};
  }

  console.log('Fetching train list from RailRadar API...');
  const res = await fetch('https://api.railradar.in/v1/lookup/trains?q=', {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!res.ok) {
    console.warn(`RailRadar API returned ${res.status} — skipping`);
    return {};
  }
  const json = await res.json();
  if (!json.success || !json.data) return {};
  return json.data as Record<string, string>;
}

// ─── Merge & deduplicate ───
function mergeTrains(datameet: any[], railradar: Record<string, string>): any[] {
  const map = new Map<string, any>();

  for (const t of datameet) {
    map.set(t.number, t);
  }

  for (const [num, name] of Object.entries(railradar)) {
    if (map.has(num)) {
      const existing = map.get(num)!;
      if (name && name !== existing.name) existing.name = name;
    } else {
      map.set(num, { number: num, name, from: '', fromCode: '', to: '', toCode: '', type: '' });
    }
  }

  return Array.from(map.values()).sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
}

// ─── Main ───
async function main() {
  console.log('RailGaadi Database Seed Script\n');

  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const [stations, datameetTrains, railradarTrains] = await Promise.all([
    fetchDatameetStations().catch(err => { console.error('stations failed:', err.message); return []; }),
    fetchDatameetTrains().catch(err => { console.error('trains failed:', err.message); return []; }),
    fetchRailRadarTrains(),
  ]);

  const mergedTrains = mergeTrains(datameetTrains, railradarTrains);

  console.log(`\nResults:`);
  console.log(`  Stations: ${stations.length}`);
  console.log(`  Trains: ${mergedTrains.length} (datameet: ${datameetTrains.length} + RailRadar: ${Object.keys(railradarTrains).length})`);

  fs.writeFileSync(STATIONS_FILE, JSON.stringify(stations, null, 2));
  fs.writeFileSync(TRAINS_FILE, JSON.stringify(mergedTrains, null, 2));

  console.log(`\nWritten:`);
  console.log(`  ${STATIONS_FILE}`);
  console.log(`  ${TRAINS_FILE}`);

  const withCoords = stations.filter((s: any) => s.lat !== 0 && s.lng !== 0);
  console.log(`\n  Stations with GPS: ${withCoords.length}`);
}

main().catch(console.error);
