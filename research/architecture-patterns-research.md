# Architecture Patterns Research: RailGaadi Feature Deep-Dive

**Research Date:** August 2026  
**Status:** Research-only — no implementation  
**Codebase Context:** Next.js 14, React 18, Zustand, TanStack Query, MapLibre GL, Tailwind CSS

---

## Table of Contents

1. [Smart Caching Layer](#1-smart-caching-layer)
2. [Multi-Source Data Fetching](#2-multi-source-data-fetching)
3. [Real-time Map with Train Position](#3-real-time-map-with-train-position)
4. [Data Freshness Indicators](#4-data-freshness-indicators)
5. [Offline Support (PWA)](#5-offline-support-pwa)
6. [Push Notifications](#6-push-notifications)
7. [ETA Prediction](#7-eta-prediction)
8. [Safety/SOS Features](#8-safety-sos-features)

---

## 1. Smart Caching Layer

### 1.1 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     CLIENT (Browser)                         │
│                                                              │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │  React UI    │◄──►│ TanStack     │◄──►│  Service     │  │
│  │  Components  │    │ Query Cache  │    │  Worker      │  │
│  └──────────────┘    └──────────────┘    │  (Cache API) │  │
│                                          └──────┬───────┘  │
│                                                  │          │
└──────────────────────────────────────────────────┼──────────┘
                                                   │
                                                   ▼
┌─────────────────────────────────────────────────────────────┐
│                    NEXT.JS API ROUTE                         │
│                    /api/train/[id]                           │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Request Coalescing Layer                 │   │
│  │  Map<cacheKey, Promise> — single-flight dedup         │   │
│  └──────────────────────────────────────────────────────┘   │
│                           │                                  │
│                           ▼                                  │
│  ┌──────────────────────────────────────────────────────┐   │
│  │           Stale-While-Revalidate Cache               │   │
│  │                                                       │   │
│  │  ┌─────────┐   ┌──────────┐   ┌─────────────────┐   │   │
│  │  │ In-Mem  │──►│ Upstash  │──►│  RailRadar API  │   │   │
│  │  │ (30s)   │   │ Redis    │   │  (origin)       │   │   │
│  │  └─────────┘   │ (5min)   │   └─────────────────┘   │   │
│  │                └──────────┘                           │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 Data Flow

```
1. Client hits /api/train/12951
2. Request coalescing check:
   - If in-flight Promise exists → return same Promise (dedup)
   - If not → create new Promise, store in Map, proceed
3. Check in-memory cache (Map with TTL):
   - Hit → return immediately (sub-ms)
   - Miss → continue
4. Check Upstash Redis:
   - Hit → return (10-50ms), backfill in-memory cache
   - Miss → continue
5. Fetch from RailRadar API (4s timeout):
   - Success → normalize → store in Redis (5min TTL) → store in memory (30s)
   - Failure → return stale Redis data or generate fallback
6. Return to client with freshness metadata
```

### 1.3 Key Components Needed

| Component | Purpose | Tech |
|-----------|---------|------|
| **In-memory cache** | Hot path, sub-ms reads | `Map<string, CacheEntry<T>>` (already exists in `lib/cache.ts`) |
| **Upstash Redis** | Distributed cache across serverless instances | `@upstash/redis` REST SDK |
| **Request coalescing** | Prevent duplicate in-flight requests | `Map<string, Promise<T>>` with cleanup |
| **SWR handler** | Serve stale while refreshing | Custom middleware wrapping cache checks |
| **Cache tags** | Selective invalidation | `tag: "live:12951"` pattern |

### 1.4 Integration Points with Existing Code

- **`lib/cache.ts`**: Extend the existing `getCached`/`setCached` with Upstash Redis as L2 cache
- **`app/api/train/[id]/route.ts`**: Add request coalescing before `getCached` call
- **`config/env.ts`**: Already has `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` placeholders
- **`hooks/useLiveJourney.ts`**: Already uses TanStack Query with `staleTime: 10s` and `refetchInterval: 30s`

### 1.5 Key Patterns

**Request Coalescing (Single-Flight):**
```typescript
// Pattern: store in-flight promises, return same promise for duplicate requests
const inflight = new Map<string, Promise<T>>();

function getWithCoalesce<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  if (inflight.has(key)) return inflight.get(key)!;
  const promise = fetcher().finally(() => inflight.delete(key));
  inflight.set(key, promise);
  return promise;
}
```

**Stale-While-Revalidate:**
```typescript
// Pattern: return cached immediately, refresh in background
async function swrCache<T>(key: string, fetcher: () => Promise<T>, ttl: number): Promise<T> {
  const cached = await redis.get(key);
  if (cached && !isStale(cached, ttl)) return cached.value;
  
  // Return stale immediately, refresh async
  const freshPromise = fetcher().then(data => {
    redis.set(key, { value: data, fetchedAt: Date.now() });
    return data;
  });
  
  return cached?.value ?? freshPromise;
}
```

### 1.6 Free API/Service Dependencies

| Service | Free Tier | Purpose |
|---------|-----------|---------|
| **Upstash Redis** | 10,000 commands/day, 256MB | Distributed cache |
| **Vercel KV** | 30MB, 1M ops/month | Alternative to Upstash (Vercel-native) |

### 1.7 Next.js ISR for API Routes

Next.js App Router API routes do NOT support ISR via `revalidate` option like pages do. Instead, the pattern is:
- Use `NextResponse` with `Cache-Control` headers for HTTP caching
- Use in-process memory cache (existing `lib/cache.ts`)
- Use external cache (Upstash Redis) for serverless cold-start resilience
- The `next: { revalidate: 86400 }` on fetch only works for `fetch()` calls, not custom cache layers

---

## 2. Multi-Source Data Fetching

### 2.1 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                  DataSourceAdapter                           │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │                 Fallback Chain                        │   │
│  │                                                       │   │
│  │  Source 1: RailRadar API (primary)                    │   │
│  │     │                                                 │   │
│  │     ▼ (on failure/timeout)                           │   │
│  │  Source 2: NTES API (secondary)                       │   │
│  │     │                                                 │   │
│  │     ▼ (on failure/timeout)                           │   │
│  │  Source 3: Static DB (fallback)                       │   │
│  │     │                                                 │   │
│  │     ▼ (on failure)                                   │   │
│  │  Source 4: Generated Fallback (last resort)           │   │
│  └──────────────────────────────────────────────────────┘   │
│                           │                                  │
│                           ▼                                  │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Response Normalizer                       │   │
│  │  RailRadar JSON ──┐                                   │   │
│  │  NTES XML ────────┼──► Unified LiveJourney type       │   │
│  │  Static DB ───────┘                                   │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 Data Flow

```
1. Request arrives for train 12951
2. Try RailRadar API (4s timeout):
   - Success → normalize RRLiveResponse → return
   - 429 rate limit → immediately try next source
   - Network error → try next source
3. Try NTES API (3s timeout):
   - Success → normalize NTES format → return
   - Failure → try next source
4. Try Static DB (sub-ms):
   - Found → return static schedule (no live data)
   - Not found → generate synthetic journey
5. All sources return normalized LiveJourney type
```

### 2.3 Key Components Needed

| Component | Purpose | Pattern |
|-----------|---------|---------|
| **DataSourceAdapter** | Interface for all sources | Adapter pattern |
| **FallbackChain** | Sequential fallback with timeouts | Chain of Responsibility |
| **ResponseNormalizer** | Convert different formats to unified type | Adapter/Transformer |
| **CircuitBreaker** | Skip failing sources temporarily | Circuit Breaker pattern |

### 2.4 Integration Points

- **`lib/railradar.ts`**: Already implements fallback to `generateFallbackJourney()` — formalize this into a chain
- **`lib/trains-db.ts`**: Static DB source already exists, used as search fallback
- **`types/train.ts`**: `LiveJourney` is the unified target type

### 2.5 Fallback Chain Pattern

```typescript
interface DataSource<T> {
  name: string;
  timeout: number;
  fetch(trainNumber: string): Promise<T | null>;
}

async function fallbackChain<T>(
  sources: DataSource<T>[],
  trainNumber: string
): Promise<T | null> {
  for (const source of sources) {
    try {
      const result = await withTimeout(source.fetch(trainNumber), source.timeout);
      if (result) return result;
    } catch (err) {
      console.warn(`[${source.name}] failed:`, err.message);
    }
  }
  return null;
}
```

### 2.6 Free API Dependencies

| Source | Auth | Rate Limit | Notes |
|--------|------|------------|-------|
| **RailRadar API** | Bearer token | ~100 req/day | Primary (already integrated) |
| **NTES (indianrail.gov.in)** | None | Unofficial, scraping | Secondary (not yet integrated) |
| **Static DB** | None | Unlimited | Already in `lib/trains-db.ts` |

---

## 3. Real-time Map with Train Position

### 3.1 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    MapView Component                         │
│                    features/maps/MapView.tsx                  │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │                MapLibre GL JS                         │   │
│  │                                                       │   │
│  │  ┌─────────┐  ┌──────────────┐  ┌───────────────┐   │   │
│  │  │  Map    │  │  Route       │  │  Markers      │   │   │
│  │  │  Init   │  │  GeoJSON     │  │               │   │   │
│  │  │         │  │  Source+Layer│  │  ┌─────────┐  │   │   │
│  │  │ center  │  │  ┌────────┐  │  │  │ Train   │  │   │   │
│  │  │ zoom    │  │  │ route  │  │  │  │ Marker  │  │   │   │
│  │  │ pitch   │  │  │ glow   │  │  │  │ (animated)│ │   │   │
│  │  │         │  │  │ line   │  │  │  └─────────┘  │   │   │
│  │  │         │  │  └────────┘  │  │  ┌─────────┐  │   │   │
│  │  │         │  │              │  │  │ Station │  │   │   │
│  │  │         │  │              │  │  │ Markers │  │   │   │
│  │  │         │  │              │  │  └─────────┘  │   │   │
│  │  └─────────┘  └──────────────┘  └───────────────┘   │   │
│  └──────────────────────────────────────────────────────┘   │
│                           │                                  │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Position Interpolation                   │   │
│  │                                                       │   │
│  │  Known position ──► getPolylinePoint(route, pct%)     │   │
│  │  + completion %   ──► [lng, lat] interpolated         │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 Data Flow

```
1. MapView receives journey prop (LiveJourney type)
2. On mount: Initialize MapLibre GL map with MapTiler style
3. On journey update:
   a. Extract route coordinates from journey.routeGeometry
   b. Create/update GeoJSON LineString source
   c. Add route-glow (blur) and route-line (solid) layers
   d. Calculate train position:
      - If GPS coords available → use directly
      - Else → interpolate along route using completionPercentage
   e. Create/update train marker (🚄 emoji in pulsing circle)
   f. Create/update station markers (color-coded by status)
   g. If followTrainMode → easeTo new center
```

### 3.3 Smooth Marker Interpolation Pattern

```typescript
// Already implemented in lib/railradar.ts:interpolatePolyline()
// and features/maps/MapView.tsx:getPolylinePoint()

function getPolylinePoint(coords: [number, number][], pct: number): [number, number] {
  // 1. Calculate cumulative distances along polyline
  // 2. Find target distance = (pct / 100) * totalDistance
  // 3. Find segment containing target distance
  // 4. Linear interpolate within that segment
  // Returns [lng, lat]
}
```

**For smooth animation between updates (requestAnimationFrame):**
```
1. Store previousPosition and nextPosition
2. On each frame: t = elapsed / interval
3. Interpolate: pos = lerp(prev, next, easeInOut(t))
4. Update marker.setLngLat(pos)
```

### 3.4 Key Components Needed

| Component | Purpose | Status |
|-----------|---------|--------|
| **MapLibre GL map** | Base map rendering | ✅ Exists in `MapView.tsx` |
| **Route GeoJSON layer** | Draw train route | ✅ Exists |
| **Train marker** | Animated train position | ✅ Exists |
| **Station markers** | Status-colored dots | ✅ Exists |
| **Follow mode** | Camera tracks train | ✅ Exists |
| **Heading indicator** | Show train direction | ❌ Missing |
| **Smooth lerp animation** | Interpolate between updates | ❌ Missing |
| **Speed-based prediction** | Predict position between API updates | ❌ Missing |

### 3.5 MapLibre GL + Next.js Integration

**Challenge:** MapLibre GL uses `window` and DOM APIs — must be client-only.

**Pattern:**
```typescript
'use client';
import maplibregl from 'maplibre-gl';
// Dynamic import not needed with 'use client' directive
// SSR is skipped for the entire component

// Ensure CSS is loaded:
// import 'maplibre-gl/dist/maplibre-gl.css';
```

**Already working in the codebase** — `MapView.tsx` uses `'use client'` and directly imports `maplibregl`.

### 3.6 Free API Dependencies

| Service | Free Tier | Purpose |
|---------|-----------|---------|
| **MapTiler** | 100,000 tile loads/month | Vector tile style |
| **MapLibre GL JS** | Open source, free | Map rendering |
| **CARTO basemaps** | Free raster tiles | Fallback if no MapTiler key |

---

## 4. Data Freshness Indicators

### 4.1 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│              Data Freshness System                           │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Timestamp Tracking                       │   │
│  │                                                       │   │
│  │  fetchedAt:  when API returned data                   │   │
│  │  updatedAt:  when source data last changed            │   │
│  │  expiresAt:  fetchedAt + maxAge                       │   │
│  └──────────────────────────────────────────────────────┘   │
│                           │                                  │
│                           ▼                                  │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Freshness Calculator                     │   │
│  │                                                       │   │
│  │  age = now - fetchedAt                                │   │
│  │  staleness = age / maxAge                             │   │
│  │                                                       │   │
│  │  staleness < 0.5  → 🟢 FRESH                         │   │
│  │  staleness < 0.8  → 🟡 STALE                         │   │
│  │  staleness >= 0.8 → 🔴 EXPIRED                       │   │
│  └──────────────────────────────────────────────────────┘   │
│                           │                                  │
│                           ▼                                  │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              UI Components                            │   │
│  │                                                       │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌───────────┐  │   │
│  │  │ FreshnessBadge│  │ LastUpdated  │  │ Stale     │  │   │
│  │  │ (colored dot) │  │ "2m ago"     │  │ Overlay   │  │   │
│  │  └──────────────┘  └──────────────┘  └───────────┘  │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 4.2 Data Flow

```
1. API response includes metadata:
   { data: LiveJourney, fetchedAt: ISO, source: "railradar" }

2. TanStack Query stores with timestamp

3. FreshnessBadge component:
   - Reads query's dataUpdatedAt
   - Calculates age in human-readable format
   - Renders colored indicator

4. Auto-refresh behavior:
   - staleTime controls when refetch triggers
   - refetchInterval polls every 30s
   - Background refetch keeps data fresh
```

### 4.3 FlightRadar24 Patterns (Reference)

FlightRadar24 shows data freshness through:
- **"LIVE" badge** — green pulsing dot for real-time data
- **"X min ago"** — timestamp below aircraft info
- **Color-coded trails** — recent path is bright, older path fades
- **"No data" state** — gray indicator when GPS lost

### 4.4 Key Components Needed

| Component | Props | Behavior |
|-----------|-------|----------|
| `FreshnessBadge` | `fetchedAt`, `maxAge` | Colored dot + "Xm ago" |
| `DataAge` | `fetchedAt` | Human-readable "2 min ago" |
| `StaleOverlay` | `isStale` | Semi-transparent overlay when data is old |
| `SourceIndicator` | `source` | Shows which API provided the data |

### 4.5 Integration Points

- **`types/api.ts`**: Add `fetchedAt` and `source` to `ApiResponse<T>`
- **`hooks/useLiveJourney.ts`**: TanStack Query already tracks `dataUpdatedAt`
- **`app/api/train/[id]/route.ts`**: Already returns `cached: boolean` — extend with timestamp

### 4.6 Free API Dependencies

None — this is purely client-side computation.

---

## 5. Offline Support (PWA)

### 5.1 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    PWA Architecture                          │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Service Worker (Workbox)                 │   │
│  │                                                       │   │
│  │  ┌────────────┐  ┌────────────┐  ┌──────────────┐   │   │
│  │  │ Precache   │  │ Runtime    │  │ Background   │   │   │
│  │  │ (install)  │  │ Cache      │  │ Sync         │   │   │
│  │  │            │  │            │  │              │   │   │
│  │  │ App shell  │  │ API: NW→C  │  │ Queue writes │   │   │
│  │  │ JS/CSS     │  │ Tiles: C→NW│  │ Flush on     │   │   │
│  │  │ Offline    │  │ Static: C  │  │ reconnect    │   │   │
│  │  │ fallback   │  │            │  │              │   │   │
│  │  └────────────┘  └────────────┘  └──────────────┘   │   │
│  └──────────────────────────────────────────────────────┘   │
│                           │                                  │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              IndexedDB (via idb library)              │   │
│  │                                                       │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────────────┐   │   │
│  │  │ trains/  │  │ stations/│  │ liveStatus/      │   │   │
│  │  │ (schedule│  │ (coords, │  │ (last known      │   │   │
│  │  │  data)   │  │  names)  │  │  position)       │   │   │
│  │  └──────────┘  └──────────┘  └──────────────────┘   │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 5.2 Service Worker Caching Strategies

| Data Type | Strategy | Rationale |
|-----------|----------|-----------|
| **App shell** (HTML/CSS/JS) | Cache First | Immutable after deploy |
| **Map tiles** | Cache First + Background Refresh | Heavy assets, cacheable |
| **Train schedules** | Stale-While-Revalidate | Rarely change, show cached fast |
| **Live train status** | Network First, Cache Fallback | Need freshness, but work offline |
| **Search results** | Network First | Must be current when online |

### 5.3 IndexedDB Schema (from existing research)

```
IndexedDB:
├── trains/
│   ├── key: trainNumber (e.g., "12951")
│   ├── value: { trainName, type, days, routes[] }
│   └── index: byName, byRoute
├── stations/
│   ├── key: stationCode (e.g., "NDLS")
│   ├── value: { name, lat, lng, zone, platforms }
│   └── index: byZone, byLocation
├── liveStatus/
│   ├── key: trainNumber
│   ├── value: { lastUpdate, position, delay, speed }
│   └── index: byLastUpdate
└── meta/
    └── { lastTimetableUpdate, version, syncStatus }
```

### 5.4 Key Components Needed

| Component | Package | Purpose |
|-----------|---------|---------|
| Service Worker | `next-pwa` or manual Workbox | Offline caching |
| IndexedDB wrapper | `idb` (1.19kB) | Promise-based IDB API |
| Sync manager | Custom | Queue writes, flush on reconnect |
| Offline indicator | Custom | Show connection status |
| Manifest | `public/manifest.json` | PWA install prompt |

### 5.5 Integration Points

- **`public/manifest.json`**: Already exists
- **`OFFLINE_TRACKING_RESEARCH.md`**: Comprehensive existing research on offline patterns
- **`lib/cache.ts`**: Client-side cache could be backed by IndexedDB

### 5.6 next-pwa Configuration for App Router

```typescript
// next.config.mjs
import withPWA from 'next-pwa';

export default withPWA({
  dest: 'public',
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
  runtimeCaching: [
    {
      urlPattern: /^https:\/\/api\.railradar\.in\/.*/i,
      handler: 'NetworkFirst',
      options: {
        cacheName: 'railradar-api',
        expiration: { maxEntries: 100, maxAgeSeconds: 300 },
      },
    },
    {
      urlPattern: /^https:\/\/.*\.maptiler\.com\/.*/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'map-tiles',
        expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 },
      },
    },
  ],
});
```

### 5.7 Free API/Service Dependencies

| Service | Free Tier | Purpose |
|---------|-----------|---------|
| **next-pwa** | Open source | PWA setup for Next.js |
| **idb** | Open source | IndexedDB wrapper |
| **Workbox** | Open source | Service worker toolkit |

---

## 6. Push Notifications

### 6.1 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                 Push Notification System                     │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Client (Browser)                         │   │
│  │                                                       │   │
│  │  ┌──────────────┐    ┌──────────────┐               │   │
│  │  │  Permission  │───►│  FCM SDK     │               │   │
│  │  │  Request     │    │  getToken()  │               │   │
│  │  └──────────────┘    └──────┬───────┘               │   │
│  │                              │                        │   │
│  │  ┌──────────────────────────▼──────────────────────┐ │   │
│  │  │  firebase-messaging-sw.js                        │ │   │
│  │  │  - push event → show notification                │ │   │
│  │  │  - notificationclick → open app                  │ │   │
│  │  └─────────────────────────────────────────────────┘ │   │
│  └──────────────────────────────────────────────────────┘   │
│                           │                                  │
│                           ▼                                  │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Server (Next.js API)                     │   │
│  │                                                       │   │
│  │  ┌──────────────────────────────────────────────┐    │   │
│  │  │  Subscription Store (DB/Redis)                │    │   │
│  │  │  { userId, trainNumber, fcmToken }            │    │   │
│  │  └──────────────────────────────────────────────┘    │   │
│  │                         │                             │   │
│  │                         ▼                             │   │
│  │  ┌──────────────────────────────────────────────┐    │   │
│  │  │  Notification Trigger                        │    │   │
│  │  │  - Train delay > threshold                   │    │   │
│  │  │  - Train approaching station                 │    │   │
│  │  │  - Status change (departed/arrived)          │    │   │
│  │  └──────────────────────────────────────────────┘    │   │
│  │                         │                             │   │
│  │                         ▼                             │   │
│  │  ┌──────────────────────────────────────────────┐    │   │
│  │  │  Firebase Admin SDK                          │    │   │
│  │  │  admin.messaging().sendEachForMulticast()    │    │   │
│  │  └──────────────────────────────────────────────┘    │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 6.2 Data Flow

```
1. User enables notifications for train 12951
2. Browser requests permission → FCM SDK gets token
3. Token sent to server → stored in subscriptions DB
4. Server polls RailRadar for train status
5. On delay change > threshold:
   a. Query subscriptions for train 12951
   b. Build notification payload (title, body, data)
   c. Send via Firebase Admin SDK
   d. FCM routes to all subscribed devices
   e. Service worker shows notification
6. User taps notification → opens app to train page
```

### 6.3 Targeted Notification Pattern

```typescript
// Server-side: only notify users tracking a specific train
async function notifyTrainDelay(trainNumber: string, delayMinutes: number) {
  // 1. Find all subscriptions for this train
  const subscriptions = await db.subscriptions.findAll({ trainNumber });
  
  // 2. Build multicast message
  const tokens = subscriptions.map(s => s.fcmToken);
  const message = {
    notification: {
      title: `${trainNumber} Delayed`,
      body: `Train is running ${delayMinutes} minutes late`,
    },
    data: { trainNumber, delay: String(delayMinutes) },
    tokens, // FCM handles routing to each device
  };
  
  // 3. Send via Firebase Admin
  const response = await admin.messaging().sendEachForMulticast(message);
  
  // 4. Clean up invalid tokens
  response.responses.forEach((resp, idx) => {
    if (!resp.success && resp.error?.code === 'messaging/registration-token-not-registered') {
      db.subscriptions.delete(tokens[idx]);
    }
  });
}
```

### 6.4 Key Components Needed

| Component | Purpose |
|-----------|---------|
| **FCM setup** | Firebase project + VAPID keys |
| **Service worker** | `firebase-messaging-sw.js` for push events |
| **Permission UI** | Request notification permission |
| **Subscription API** | Store/unsubscribe tokens |
| **Trigger logic** | Detect delay changes, send notifications |
| **Notification templates** | Reusable message formats |

### 6.5 Integration Points

- **`app/api/train/[id]/route.ts`**: Add notification trigger when delay changes
- **`hooks/useLiveJourney.ts`**: Compare old vs new delay to detect changes
- **`types/train.ts`**: `LiveJourney.delayMinutes` already exists

### 6.6 Free API Dependencies

| Service | Free Tier | Purpose |
|---------|-----------|---------|
| **Firebase Cloud Messaging** | Unlimited messages, free | Push delivery |
| **Firebase Admin SDK** | Free | Server-side send |
| **Firebase project** | Free (Spark plan) | Infrastructure |

### 6.7 FCM + Next.js Integration

1. Create Firebase project at console.firebase.google.com
2. Add web app, get config
3. Install `firebase` package: `npm install firebase`
4. Create `public/firebase-messaging-sw.js`
5. Initialize FCM in client code with `getMessaging()`
6. Use `getToken()` to get FCM registration token
7. Send tokens to your API, store them
8. Use `firebase-admin` on server to send messages

---

## 7. ETA Prediction

### 7.1 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                 ETA Prediction System                        │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Data Pipeline                            │   │
│  │                                                       │   │
│  │  ┌─────────┐  ┌──────────┐  ┌──────────────────┐    │   │
│  │  │ GPS     │  │ Weather  │  │ Historical       │    │   │
│  │  │ Position│  │ Data     │  │ Delay Patterns   │    │   │
│  │  └────┬────┘  └────┬─────┘  └────────┬─────────┘    │   │
│  │       │            │                  │               │   │
│  │       ▼            ▼                  ▼               │   │
│  │  ┌──────────────────────────────────────────────┐    │   │
│  │  │           Feature Engineering                 │    │   │
│  │  │  - currentSpeed, distanceRemaining            │    │   │
│  │  │  - weatherSeverity, visibility               │    │   │
│  │  │  - historicalDelayAtStation, timeOfDay        │    │   │
│  │  │  - trackType, singleTrack sections            │    │   │
│  │  └──────────────────────────────────────────────┘    │   │
│  └──────────────────────────────────────────────────────┘   │
│                           │                                  │
│                           ▼                                  │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Prediction Models                        │   │
│  │                                                       │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────────────┐   │   │
│  │  │Rule-Based│  │ XGBoost  │  │ GNN              │   │   │
│  │  │(baseline)│  │(client)  │  │(server, future)  │   │   │
│  │  └──────────┘  └──────────┘  └──────────────────┘   │   │
│  └──────────────────────────────────────────────────────┘   │
│                           │                                  │
│                           ▼                                  │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Output                                   │   │
│  │  { predictedArrival, confidence, delayEstimate }      │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 7.2 Data Flow

```
1. Train 12951 is between Kota and Delhi
2. Gather features:
   - Current speed: 80 km/h
   - Distance to next station: 150 km
   - Historical average delay at Delhi: 18 min
   - Current weather: fog, visibility 200m
   - Time: 03:00 (night)
   - Track: single track section ahead
3. Rule-based prediction:
   - ETA = distance / speed + historical_delay + weather_penalty
   - = 150/80 + 18 + 12 = 19.875 + 18 + 12 = ~50 min
4. (Future) ML model:
   - XGBoost trained on 1M+ journeys
   - Features: [speed, distance, weather, time, historical, track_type]
   - Output: predicted_delay_minutes + confidence_interval
```

### 7.3 TensorFlow.js Client-Side Pattern

```typescript
// Pattern: Load pre-trained model in browser
import * as tf from '@tensorflow/tfjs';

async function loadModel() {
  // Model hosted on your CDN/public folder
  const model = await tf.loadLayersModel('/models/eta-predictor/model.json');
  return model;
}

async function predictETA(model: tf.LayersModel, features: number[]) {
  const input = tf.tensor2d([features]);
  const prediction = model.predict(input) as tf.Tensor;
  const delayMinutes = (await prediction.data())[0];
  input.dispose();
  prediction.dispose();
  return delayMinutes;
}
```

### 7.4 Key Components Needed

| Component | Purpose | Complexity |
|-----------|---------|------------|
| **Rule-based predictor** | Baseline with weather/historical data | Low |
| **Feature store** | Aggregate features for ML | Medium |
| **XGBoost model** | Client-side inference via TF.js | Medium |
| **Model hosting** | Serve .json + weight files | Low |
| **Confidence scoring** | Show prediction reliability | Medium |
| **Kalman filter** | Smooth GPS position between updates | Low |

### 7.5 Integration Points

- **`lib/railradar.ts`**: Already calculates `completionPercentage` and `ETA` — extend with prediction
- **`components/journey/ETAChip.tsx`**: Display predicted vs scheduled ETA
- **`features/analytics/AnalyticsDashboard.tsx`**: Add prediction accuracy tracking
- **`RESEARCH_TRAIN_DELAY_PREDICTION.md`**: Comprehensive ML research already exists

### 7.6 Free API Dependencies

| Service | Free Tier | Purpose |
|---------|-----------|---------|
| **TensorFlow.js** | Open source | Client-side ML |
| **XGBoost (via TF.js)** | Open source | Gradient boosting |
| **OpenWeatherMap** | 1,000 calls/day | Weather features |
| **IMD API** | Free | Indian weather data |

---

## 8. Safety/SOS Features

### 8.1 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                 Emergency/SOS System                         │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Passenger App                            │   │
│  │                                                       │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────────────┐   │   │
│  │  │ SOS      │  │ Location │  │ Emergency        │   │   │
│  │  │ Button   │  │ Sharing  │  │ Contacts         │   │   │
│  │  │          │  │          │  │                  │   │   │
│  │  │ Hold 3s  │  │ GPS +    │  │ Phone numbers    │   │   │
│  │  │ Confirm  │  │ PNR auto │  │ + relationship   │   │   │
│  │  └────┬─────┘  └────┬─────┘  └────────┬─────────┘   │   │
│  │       │             │                  │               │   │
│  │       ▼             ▼                  ▼               │   │
│  │  ┌──────────────────────────────────────────────┐    │   │
│  │  │              Offline Queue                    │    │   │
│  │  │  { type: "sos", location, pnr, timestamp }   │    │   │
│  │  │  Priority: SOS > Location > Reports           │    │   │
│  │  └──────────────────────────────────────────────┘    │   │
│  └──────────────────────────────────────────────────────┘   │
│                           │                                  │
│                           ▼                                  │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Server                                   │   │
│  │                                                       │   │
│  │  ┌──────────────────────────────────────────────┐    │   │
│  │  │  Emergency Service                            │    │   │
│  │  │  - Validate SOS                               │    │   │
│  │  │  - Attach PNR, coach, seat, location          │    │   │
│  │  │  - Broadcast to emergency contacts            │    │   │
│  │  │  - Log for RPF                                │    │   │
│  │  └──────────────────────────────────────────────┘    │   │
│  │                         │                             │   │
│  │                         ▼                             │   │
│  │  ┌──────────────────────────────────────────────┐    │   │
│  │  │  Notification Channels                        │    │   │
│  │  │  - Push notification to contacts              │    │   │
│  │  │  - SMS via Twilio (fallback)                  │    │   │
│  │  │  - WhatsApp API (if available)                │    │   │
│  │  └──────────────────────────────────────────────┘    │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 8.2 Data Flow

```
1. User holds SOS button for 3 seconds
2. Confirmation dialog: "Send SOS alert to emergency contacts?"
3. On confirm:
   a. Get GPS location (high accuracy)
   b. Get current train PNR/journey details from local storage
   c. Build SOS payload:
      {
        type: "sos",
        userId: "user_123",
        trainNumber: "12951",
        pnr: "4521678901",
        coach: "B3",
        seat: "24",
        location: { lat: 25.21, lng: 75.86 },
        timestamp: "2026-08-10T03:15:00Z",
        message: "Emergency assistance needed"
      }
   d. Try to send to server
   e. If offline → queue in IndexedDB with high priority
4. Server receives SOS:
   a. Validate and store
   b. Query emergency contacts for user
   c. Send push notification + SMS to each contact
   d. Include location map link and train details
5. Emergency contacts receive:
   - "SOS from [Name] on Train 12951"
   - Current location: [lat, lng] → Google Maps link
   - Train running 45 min late, next station: Kota
   - Button to call directly
```

### 8.3 Live Location Sharing Pattern

```typescript
// Background location tracking
class LocationTracker {
  private watchId: number | null = null;
  private locationQueue: Location[] = [];
  
  start() {
    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        this.locationQueue.push({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        });
        this.flushIfNeeded();
      },
      (err) => console.error('GPS error:', err),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 5000 }
    );
  }
  
  async flushIfNeeded() {
    if (this.locationQueue.length >= 5 || navigator.onLine) {
      const batch = this.locationQueue.splice(0);
      await fetch('/api/location', {
        method: 'POST',
        body: JSON.stringify({ locations: batch }),
      });
    }
  }
}
```

### 8.4 Key Components Needed

| Component | Purpose | Complexity |
|-----------|---------|------------|
| **SOS button** | Long-press to activate with confirmation | Low |
| **Location tracker** | Background GPS with queue | Medium |
| **Offline queue** | Store SOS offline, send when connected | Medium |
| **Emergency contacts** | CRUD for contact list | Low |
| **Notification dispatch** | Push + SMS to contacts | Medium |
| **Privacy controls** | Time-limited sharing, revocation | Medium |

### 8.5 Integration Points

- **`types/train.ts`**: `LiveLocation` type already has lat/lng/heading/speed
- **`store/journey.ts`**: Add emergency state management
- **`hooks/useLiveJourney.ts`**: Attach PNR/journey context to SOS
- **`research/safety-emergency-features-analysis.md`**: Comprehensive existing research

### 8.6 Free API Dependencies

| Service | Free Tier | Purpose |
|---------|-----------|---------|
| **Web Geolocation API** | Free, browser-native | GPS coordinates |
| **Twilio** | $15 trial credit | SMS fallback |
| **WhatsApp Business API** | Free tier available | Rich notifications |
| **Web Push (VAPID)** | Free | Push to contacts |

---

## Summary: Cross-Cutting Concerns

### Shared Infrastructure

| Component | Used By | Recommended Tech |
|-----------|---------|------------------|
| **Redis cache** | Features 1, 2, 6 | Upstash Redis |
| **IndexedDB** | Features 5, 6, 8 | `idb` library |
| **Service Worker** | Features 5, 6 | Workbox via next-pwa |
| **Firebase** | Features 6, 8 | Firebase (Spark plan) |
| **TanStack Query** | Features 1, 4 | Already integrated |
| **Zustand store** | Features 5, 8 | Already integrated |

### Dependency Summary (All Free)

| Package | Size | Purpose |
|---------|------|---------|
| `@upstash/redis` | ~5KB | Distributed cache |
| `idb` | 1.19KB | IndexedDB wrapper |
| `next-pwa` | ~10KB | PWA configuration |
| `firebase` | ~30KB | Push notifications |
| `firebase-admin` | ~100KB | Server-side send |
| `@tensorflow/tfjs` | ~1MB | Client-side ML |
| `workbox-*` | ~50KB | Service worker toolkit |

### Priority Matrix

| Feature | Impact | Effort | Priority |
|---------|--------|--------|----------|
| Smart Caching (Upstash) | High | Low | P0 |
| Data Freshness UI | Medium | Low | P0 |
| Multi-Source Fallback | High | Medium | P1 |
| Push Notifications | High | Medium | P1 |
| Offline PWA | High | High | P2 |
| SOS Features | Critical | High | P2 |
| ETA Prediction | Medium | Very High | P3 |
| Smooth Map Animation | Low | Low | P3 |

---

*Research compiled from codebase analysis, web documentation, and architectural patterns.*
*No implementation was performed.*
