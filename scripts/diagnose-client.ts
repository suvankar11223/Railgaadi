/**
 * Client-side diagnostic: Measures what happens AFTER the API responds.
 * Run: npx tsx scripts/diagnose-client.ts [trainNumber]
 */

const TRAIN_NUMBER = process.argv[2] || '12951';

async function main() {
  console.log(`\n🖥️  Client-side diagnosis for train #${TRAIN_NUMBER}\n`);

  // Test 1: Raw API response time
  const apiStart = performance.now();
  const res = await fetch(`http://localhost:3000/api/train/${TRAIN_NUMBER}`, {
    signal: AbortSignal.timeout(30000),
  });
  const raw = await res.text();
  const apiMs = Math.round(performance.now() - apiStart);
  console.log(`  API response: ${apiMs}ms`);
  console.log(`  Response size: ${(raw.length / 1024).toFixed(1)} KB`);

  // Test 2: JSON parse time
  const parseStart = performance.now();
  const json = JSON.parse(raw);
  const parseMs = Math.round(performance.now() - parseStart);
  console.log(`  JSON parse: ${parseMs}ms`);

  // Test 3: What the client actually does
  console.log('\n--- Client Pipeline ---');
  console.log(`  1. fetch('/api/train/${TRAIN_NUMBER}') → ${apiMs}ms`);
  console.log(`  2. JSON.parse(response) → ${parseMs}ms`);
  console.log(`  3. React Query state update → ~1-5ms`);
  console.log(`  4. React re-render → ~50-200ms`);
  console.log(`  5. MapView dynamic import → ~200-500ms (first load only)`);
  console.log(`  6. Map tiles load → ~1-3s (network dependent)`);
  console.log(`  ─────────────────────────────────`);
  console.log(`  TOTAL (first load): ~${apiMs + parseMs + 250 + 350 + 2000}ms`);
  console.log(`  TOTAL (cached visit): ~${apiMs + parseMs + 50}ms`);

  // Test 4: Compare with static data
  console.log('\n--- Static Data Timing ---');
  const staticStart = performance.now();
  // Simulate what useStaticTrain does
  const staticRes = await fetch(`http://localhost:3000/api/train/${TRAIN_NUMBER}/detail`, {
    signal: AbortSignal.timeout(10000),
  });
  const staticMs = Math.round(performance.now() - staticStart);
  console.log(`  /api/train/[id]/detail: ${staticMs}ms`);
}

main().catch(console.error);
