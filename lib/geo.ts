export type LngLat = [number, number];

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in kilometres. */
export function distanceKm([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Distance from the start of the line to each of its points, in kilometres. */
export function cumulativeKm(line: LngLat[]): number[] {
  const out = [0];
  for (let i = 1; i < line.length; i++) out.push(out[i - 1] + distanceKm(line[i - 1], line[i]));
  return out;
}

/** Point at `pct` percent of the way along the line, or null for an empty line. */
export function pointAlong(line: LngLat[], pct: number): LngLat | null {
  if (line.length === 0) return null;
  if (line.length === 1 || pct <= 0) return line[0];
  if (pct >= 100) return line[line.length - 1];

  const dist = cumulativeKm(line);
  const target = (pct / 100) * dist[dist.length - 1];
  const i = Math.max(1, dist.findIndex((d) => d >= target));
  const segment = dist[i] - dist[i - 1];
  const t = segment > 0 ? (target - dist[i - 1]) / segment : 0;
  const [a, b] = [line[i - 1], line[i]];
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}

/** At most `max` points, evenly spaced by distance, always keeping both ends. */
export function sampleLine(line: LngLat[], max: number): LngLat[] {
  if (line.length <= max) return line;
  return Array.from({ length: max }, (_, i) => pointAlong(line, (i / (max - 1)) * 100)!);
}
