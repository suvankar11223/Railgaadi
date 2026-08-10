/**
 * Diagnostic script: Measures where time is spent in the train data loading pipeline.
 * Run: npx tsx scripts/diagnose-delay.ts [trainNumber]
 */

const TRAIN_NUMBER = process.argv[2] || '12951';
const API_BASE = 'http://localhost:3000';

async function measure(label: string, fn: () => Promise<any>): Promise<{ label: string; ms: number; result: any; error?: string }> {
  const start = performance.now();
  try {
    const result = await fn();
    const ms = Math.round(performance.now() - start);
    return { label, ms, result };
  } catch (err: any) {
    const ms = Math.round(performance.now() - start);
    return { label, ms, result: null, error: err.message };
  }
}

async function main() {
  console.log(`\n🔍 Diagnosing delay for train #${TRAIN_NUMBER}\n`);

  // Test 1: Direct RailRadar API (bypass our server)
  const railradarKey = process.env.RAILRADAR_API_KEY;
  if (railradarKey) {
    const r1 = await measure('RailRadar /live (direct)', async () => {
      const res = await fetch(`https://api.railradar.in/v1/trains/${TRAIN_NUMBER}/live`, {
        headers: { Authorization: `Bearer ${railradarKey}` },
        signal: AbortSignal.timeout(10000),
      });
      return { status: res.status, ok: res.ok };
    });
    console.log(`  ${r1.label}: ${r1.ms}ms ${r1.error ? '❌ ' + r1.error : '✅'}`);
  }

  // Test 2: Our API endpoint (full pipeline)
  const r2 = await measure('GET /api/train/[id] (our API)', async () => {
    const res = await fetch(`${API_BASE}/api/train/${TRAIN_NUMBER}`, {
      signal: AbortSignal.timeout(30000),
    });
    const json = await res.json();
    return { status: res.status, freshness: json.freshness, source: json.source, cached: json.cached };
  });
  console.log(`  ${r2.label}: ${r2.ms}ms ${r2.error ? '❌ ' + r2.error : '✅'}`);
  if (r2.result) console.log(`    → freshness: ${r2.result.freshness}, source: ${r2.result.source}, cached: ${r2.result.cached}`);

  // Test 3: Second call (should hit cache)
  const r3 = await measure('GET /api/train/[id] (cache hit)', async () => {
    const res = await fetch(`${API_BASE}/api/train/${TRAIN_NUMBER}`, {
      signal: AbortSignal.timeout(30000),
    });
    const json = await res.json();
    return { status: res.status, freshness: json.freshness, source: json.source, cached: json.cached };
  });
  console.log(`  ${r3.label}: ${r3.ms}ms ${r3.error ? '❌ ' + r3.error : '✅'}`);
  if (r3.result) console.log(`    → freshness: ${r3.result.freshness}, source: ${r3.result.source}, cached: ${r3.result.cached}`);

  // Test 4: Search endpoint
  const r4 = await measure('GET /api/search (search)', async () => {
    const res = await fetch(`${API_BASE}/api/search?query=${TRAIN_NUMBER}`, {
      signal: AbortSignal.timeout(30000),
    });
    const json = await res.json();
    return { status: res.status, count: json.data?.length || 0 };
  });
  console.log(`  ${r4.label}: ${r4.ms}ms ${r4.error ? '❌ ' + r4.error : '✅'}`);

  // Test 5: Static DB lookup (no network)
  const r5 = await measure('Static DB lookup (no network)', async () => {
    // This measures how fast the client-side search would be
    // We simulate by checking if the train exists in our data
    const res = await fetch(`${API_BASE}/api/train/${TRAIN_NUMBER}/detail`, {
      signal: AbortSignal.timeout(10000),
    });
    return { status: res.status };
  });
  console.log(`  ${r5.label}: ${r5.ms}ms ${r5.error ? '❌ ' + r5.error : '✅'}`);

  // Summary
  console.log('\n📊 Summary:');
  console.log(`  First load (cache miss): ${r2.ms}ms`);
  console.log(`  Second load (cache hit): ${r3.ms}ms`);
  console.log(`  Cache speedup: ${r2.ms > 0 ? Math.round((1 - r3.ms / r2.ms) * 100) : 0}%`);
}

main().catch(console.error);
