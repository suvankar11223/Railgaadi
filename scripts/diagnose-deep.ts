/**
 * Deep diagnostic: Breaks down where time is spent in the API pipeline.
 * Run: npx tsx scripts/diagnose-deep.ts [trainNumber]
 */

const TRAIN_NUMBER = process.argv[2] || '12951';
const RR_KEY = process.env.RAILRADAR_API_KEY || '';

async function time(label: string, fn: () => Promise<any>): Promise<number> {
  const start = performance.now();
  try {
    await fn();
  } catch {}
  const ms = Math.round(performance.now() - start);
  console.log(`  ${label}: ${ms}ms`);
  return ms;
}

async function main() {
  console.log(`\n🔬 Deep diagnosis for train #${TRAIN_NUMBER}\n`);

  // Test each component separately
  console.log('--- Component Timing ---');

  const rrLive = await time('RailRadar /live API', async () => {
    if (!RR_KEY) throw new Error('No API key');
    const res = await fetch(`https://api.railradar.in/v1/trains/${TRAIN_NUMBER}/live`, {
      headers: { Authorization: `Bearer ${RR_KEY}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  });

  const rrRoute = await time('RailRadar /route API', async () => {
    if (!RR_KEY) throw new Error('No API key');
    const res = await fetch(`https://api.railradar.in/v1/trains/${TRAIN_NUMBER}/route`, {
      headers: { Authorization: `Bearer ${RR_KEY}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  });

  const upstashPing = await time('Upstash Redis ping', async () => {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) throw new Error('No Redis config');
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
    });
    return res.json();
  });

  // Test our API with timing headers
  console.log('\n--- Our API Timing ---');

  const ourApi = await time('GET /api/train/[id] (full)', async () => {
    const res = await fetch(`http://localhost:3000/api/train/${TRAIN_NUMBER}`, {
      signal: AbortSignal.timeout(30000),
    });
    const json = await res.json();
    console.log(`    → freshness: ${json.freshness}, source: ${json.source}`);
    return json;
  });

  // Test with cache bypass
  const ourApiNoCache = await time('GET /api/train/[id] (no cache)', async () => {
    const res = await fetch(`http://localhost:3000/api/train/${TRAIN_NUMBER}?t=${Date.now()}`, {
      signal: AbortSignal.timeout(30000),
      cache: 'no-store',
    });
    return res.json();
  });

  // Summary
  console.log('\n--- Analysis ---');
  console.log(`  RailRadar live: ${rrLive}ms`);
  console.log(`  RailRadar route: ${rrRoute}ms`);
  console.log(`  RailRadar parallel: ${Math.max(rrLive, rrRoute)}ms`);
  console.log(`  Redis latency: ${upstashPing}ms`);
  console.log(`  Our API (cached): ${ourApi}ms`);
  console.log(`  Our API (uncached): ${ourApiNoCache}ms`);
  console.log(`  Server overhead: ${ourApiNoCache - Math.max(rrLive, rrRoute)}ms`);
}

main().catch(console.error);
