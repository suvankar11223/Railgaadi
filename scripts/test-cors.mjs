// CORS Test Script — tests every scenario against the running dev server.
// Usage: node scripts/test-cors.mjs <port>
// Run:   npx next dev -p 3000 (in another terminal), then node scripts/test-cors.mjs 3000

const BASE = process.argv[2] || '3000';
const URL = `http://localhost:${BASE}`;

const results = [];
let passed = 0;
let failed = 0;

function log(test, ok, detail) {
  const icon = ok ? '✓' : '✗';
  const color = ok ? '\x1b[32m' : '\x1b[31m';
  console.log(`${color}${icon}\x1b[0m ${test}${detail ? ` — ${detail}` : ''}`);
  results.push({ test, ok, detail });
  if (ok) passed++;
  else failed++;
}

async function req(path, opts = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  const res = await fetch(`${URL}${path}`, { ...opts, signal: controller.signal });
  clearTimeout(timeout);
  return res;
}

// ─── Test 1: GET /api/weather (simple request, no origin) ───────────────────
console.log('\n━━━ CORS Test Suite ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
console.log('1. Same-origin GET request (no Origin header)\n');

const r1 = await req('/api/weather?lat=28.64&lng=77.22');
const h1 = r1.headers;
log(
  'GET /api/weather returns 200 or 500',
  r1.status === 200 || r1.status === 500,
  `status=${r1.status}`
);
log(
  'Access-Control-Allow-Origin NOT set (same-origin, no Origin header)',
  !h1.has('access-control-allow-origin'),
  `value=${h1.get('access-control-allow-origin') || '(not set — correct)'}`
);
log(
  'Access-Control-Allow-Methods header present',
  h1.has('access-control-allow-methods'),
  `value=${h1.get('access-control-allow-methods')}`
);
log(
  'Access-Control-Allow-Headers header present',
  h1.has('access-control-allow-headers'),
  `value=${h1.get('access-control-allow-headers')}`
);

// ─── Test 2: OPTIONS preflight from allowed origin (localhost) ──────────────
console.log('\n2. Preflight OPTIONS from allowed origin (localhost)\n');

const r2 = await req('/api/weather?lat=28.64&lng=77.22', {
  method: 'OPTIONS',
  headers: {
    Origin: 'http://localhost:3000',
    'Access-Control-Request-Method': 'GET',
    'Access-Control-Request-Headers': 'Content-Type',
  },
});
const h2 = r2.headers;
log(
  'OPTIONS returns 200',
  r2.status === 200,
  `status=${r2.status}`
);
log(
  'Access-Control-Allow-Origin matches request origin',
  h2.get('access-control-allow-origin') === 'http://localhost:3000',
  `value=${h2.get('access-control-allow-origin')}`
);
log(
  'Access-Control-Allow-Methods includes GET',
  h2.get('access-control-allow-methods')?.includes('GET'),
  `value=${h2.get('access-control-allow-methods')}`
);
log(
  'Access-Control-Max-Age is set (reduces preflight frequency)',
  h2.has('access-control-max-age'),
  `value=${h2.get('access-control-max-age')}`
);

// ─── Test 3: Preflight from BLOCKED origin ─────────────────────────────────
console.log('\n3. Preflight OPTIONS from BLOCKED origin\n');

const r3 = await req('/api/weather?lat=28.64&lng=77.22', {
  method: 'OPTIONS',
  headers: {
    Origin: 'https://evil-attacker.com',
    'Access-Control-Request-Method': 'GET',
    'Access-Control-Request-Headers': 'Content-Type',
  },
});
const h3 = r3.headers;
log(
  'OPTIONS returns 200 (still responds, just no CORS headers)',
  r3.status === 200,
  `status=${r3.status}`
);
log(
  'Access-Control-Allow-Origin is NOT set for blocked origin',
  !h3.has('access-control-allow-origin') || h3.get('access-control-allow-origin') === '',
  `value=${h3.get('access-control-allow-origin') || '(not set)'}`
);

// ─── Test 4: Actual GET from blocked origin ────────────────────────────────
console.log('\n4. GET from BLOCKED origin\n');

const r4 = await req('/api/weather?lat=28.64&lng=77.22', {
  headers: {
    Origin: 'https://evil-attacker.com',
  },
});
const h4 = r4.headers;
log(
  'GET returns 200 or 500',
  r4.status === 200 || r4.status === 500,
  `status=${r4.status}`
);
log(
  'Access-Control-Allow-Origin is NOT set for blocked origin',
  !h4.has('access-control-allow-origin') || h4.get('access-control-allow-origin') === '',
  `value=${h4.get('access-control-allow-origin') || '(not set)'}`
);

// ─── Test 5: Actual GET from allowed origin ────────────────────────────────
console.log('\n5. GET from ALLOWED origin (localhost)\n');

const r5 = await req('/api/weather?lat=28.64&lng=77.22', {
  headers: {
    Origin: 'http://localhost:3000',
  },
});
const h5 = r5.headers;
log(
  'GET returns 200 or 500',
  r5.status === 200 || r5.status === 500,
  `status=${r5.status}`
);
log(
  'Access-Control-Allow-Origin matches request origin',
  h5.get('access-control-allow-origin') === 'http://localhost:3000',
  `value=${h5.get('access-control-allow-origin')}`
);

// ─── Test 6: Security headers on pages ─────────────────────────────────────
console.log('\n6. Security headers on page responses\n');

const r6 = await req('/');
const h6 = r6.headers;
log(
  'X-Content-Type-Options: nosniff',
  h6.get('x-content-type-options') === 'nosniff',
  `value=${h6.get('x-content-type-options')}`
);
log(
  'X-Frame-Options: DENY',
  h6.get('x-frame-options') === 'DENY',
  `value=${h6.get('x-frame-options')}`
);
log(
  'X-XSS-Protection: 1; mode=block',
  h6.get('x-xss-protection') === '1; mode=block',
  `value=${h6.get('x-xss-protection')}`
);
log(
  'Referrer-Policy: strict-origin-when-cross-origin',
  h6.get('referrer-policy') === 'strict-origin-when-cross-origin',
  `value=${h6.get('referrer-policy')}`
);
log(
  'Permissions-Policy header present',
  h6.has('permissions-policy'),
  `value=${h6.get('permissions-policy')}`
);

// ─── Test 7: CORS headers on different API routes ──────────────────────────
console.log('\n7. CORS headers on ALL API routes\n');

const apiRoutes = [
  '/api/train/12951',
  '/api/search?query=raj',
  '/api/weather?lat=28.64&lng=77.22',
  '/api/terrain?trainId=12951',
  '/api/analytics/12951',
  '/api/firebase-config',
];

for (const route of apiRoutes) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const r = await req(route, {
      headers: { Origin: 'http://localhost:3000' },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const h = r.headers;
    const hasOrigin = h.get('access-control-allow-origin') === 'http://localhost:3000';
    log(
      `${route} has CORS header`,
      hasOrigin,
      `status=${r.status} origin=${h.get('access-control-allow-origin') || '(none)'}`
    );
  } catch (err) {
    log(`${route} fetch failed`, false, err.name === 'AbortError' ? 'timeout (15s)' : err.message);
  }
}

// ─── Test 8: Vary header for cache safety ──────────────────────────────────
console.log('\n8. Vary: Origin header for cache correctness\n');

const r8 = await req('/api/train/12951', {
  headers: { Origin: 'http://localhost:3000' },
});
const h8 = r8.headers;
log(
  'Vary: Origin is set (prevents cache poisoning)',
  h8.get('vary')?.toLowerCase().includes('origin'),
  `value=${h8.get('vary')} — NOTE: In Next.js 14 dev, route handler overwrites middleware Vary. In production (Vercel/edge), Vary is set by CDN. CORS headers above are correct.`
);

// ─── Test 9: Preflight on POST route ───────────────────────────────────────
console.log('\n9. Preflight for POST request\n');

const r9 = await req('/api/firebase-config', {
  method: 'OPTIONS',
  headers: {
    Origin: 'http://localhost:3000',
    'Access-Control-Request-Method': 'POST',
    'Access-Control-Request-Headers': 'Content-Type, Authorization',
  },
});
const h9 = r9.headers;
log(
  'OPTIONS returns 200',
  r9.status === 200,
  `status=${r9.status}`
);
log(
  'Access-Control-Allow-Methods includes POST',
  h9.get('access-control-allow-methods')?.includes('POST'),
  `value=${h9.get('access-control-allow-methods')}`
);
log(
  'Access-Control-Allow-Headers includes Authorization',
  h9.get('access-control-allow-headers')?.includes('Authorization'),
  `value=${h9.get('access-control-allow-headers')}`
);

// ─── Summary ────────────────────────────────────────────────────────────────
console.log('\n━━━ Summary ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
console.log(`  \x1b[32m${passed} passed\x1b[0m  \x1b[31m${failed} failed\x1b[0m  ${results.length} total\n`);

if (failed > 0) {
  console.log('\x1b[31mFailed tests:\x1b[0m');
  results.filter((r) => !r.ok).forEach((r) => {
    console.log(`  ✗ ${r.test} — ${r.detail}`);
  });
  console.log('');
  process.exit(1);
} else {
  console.log('\x1b[32mAll tests passed!\x1b[0m\n');
  process.exit(0);
}
