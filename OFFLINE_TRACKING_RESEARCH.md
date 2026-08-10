# Offline Train Tracking for Rural India — Architecture Research

**Date:** 2026-08-09
**Status:** Research-only, no implementation

---

## 1. WhereIsMyTrain — The Gold Standard

### Overview
WhereIsMyTrain (now Google-acquired, originally by Sigmoid Labs) is India's most popular train tracking app with 50M+ downloads. Its core differentiator: **works without internet and without GPS**.

### Cell Tower Triangulation Without Internet

**How it works:**
- The phone's modem reports visible cell tower IDs (MCC, MNC, LAC, CID) — this is radio-level data, no data connection needed
- These tower IDs are compared against a **locally stored database** mapping tower locations to approximate geographic coordinates
- By comparing signal strength from multiple visible towers, the app triangulates position to ~200m accuracy
- This is pure cellular radio API access — no internet, no GPS hardware needed

**Key insight:** On Android, the `TelephonyManager` API exposes `getAllCellInfo()` and `getNeighboringCellInfo()` which work even when mobile data is OFF and no SIM data plan is active. The phone's radio always connects to towers for voice/SMS.

### Architecture Decisions

| Component | Technology | Rationale |
|-----------|-----------|-----------|
| Local DB | SQLite (Android native) | Efficient queries over 13,000+ trains |
| Data sync | Delta updates on connect | Only changed schedules/stations |
| Train schedule | Pre-downloaded timetables | Full timetable is ~15-20MB compressed |
| Cell tower DB | ~5-8MB local file | All Indian cell tower locations |
| Position calc | Client-side triangulation | No server roundtrip needed |

### Data Stored Locally
1. **Full Indian railway timetable** — all 13,000+ trains, all stations, all schedules
2. **Station coordinates** — lat/lng of every railway station
3. **Cell tower location database** — mapping tower IDs to coordinates
4. **Route geometry** — track paths between stations
5. **Platform layouts** — station platform information

### Sync Strategy
- On first launch: downloads full timetable (~15-20MB compressed)
- Subsequent updates: delta sync (only changed trains, typically <1MB)
- Sync triggered on WiFi connection or when user explicitly requests
- Cell tower DB updated quarterly (new towers are built slowly)

---

## 2. Service Worker / PWA Patterns for Train Tracking

### Service Worker Fundamentals
- Service workers act as **programmable network proxies** between browser and server
- Run on a separate thread — don't block main thread
- Can intercept ALL fetch requests via the `fetch` event
- Have access to the Cache API (separate from HTTP cache)
- Can run even when no tab is open (with Background Sync)

**Source:** [web.dev/articles/offline-cookbook](https://web.dev/articles/offline-cookbook)

### Caching Strategies for Train Data

#### 1. Cache First, Network Fallback — Static Assets
```
Best for: App shell, CSS, JS, fonts, icons
- Precache on install
- Serve from cache always
- Update in background
```

#### 2. Network First, Cache Fallback — Live Train Status
```
Best for: Real-time train position, delay updates
- Try network first
- Fall back to cached version if offline
- Show "last updated X minutes ago" indicator
```

#### 3. Stale-While-Revalidate — Station Data, Schedules
```
Best for: Timetables, station info, fare data
- Serve cached version immediately
- Fetch fresh version in background
- Update cache when fresh data arrives
```

**Source:** [developer.chrome.com/docs/workbox/caching-strategies-overview](https://developer.chrome.com/docs/workbox/caching-strategies-overview)

### Next.js Offline Architecture

```
1. Install Service Worker via next-pwa or manual registration
2. Precache app shell on install event:
   - /index.html (or _next/static/* chunks)
   - /manifest.json
   - Critical CSS/JS bundles
   - Offline fallback page
3. Runtime cache different request types:
   - API calls → Network first
   - Static assets → Cache first
   - Map tiles → Cache first with background refresh
4. Store train data in IndexedDB (not cache)
5. Register for Background Sync for deferred writes
```

### Precaching vs Runtime Caching
- **Precaching** (install event): Cache assets needed for app shell. Guarantees instant load on repeat visits.
- **Runtime caching** (fetch event): Cache API responses as they're requested. Good for data you can't predict.

---

## 3. Local Data Storage Patterns

### IndexedDB — The Right Choice

| Feature | localStorage | IndexedDB |
|---------|-------------|-----------|
| Storage limit | 5MB | Hundreds of MB to GB |
| Data types | Strings only | Structured clone (any type) |
| Synchronous | Yes (blocks thread) | Async (non-blocking) |
| Query capability | None (get/set only) | Indexes, cursors, ranges |
| Worker access | No | Yes (from service workers) |
| Performance | Degrades with size | Handles large datasets |

**Verdict:** IndexedDB is the only viable option for storing train timetables.

**Source:** [web.dev/articles/indexeddb](https://web.dev/articles/indexeddb), [web.dev/articles/storage-for-the-web](https://web.dev/articles/storage-for-the-web)

### Indian Railway Timetable Data Sizes

| Data | Raw JSON | Compressed | Notes |
|------|----------|------------|-------|
| Station list (7,000+) | ~2MB | ~500KB | Station name, code, lat/lng, zone |
| Full timetable (13,000+ trains) | ~50-80MB | ~15-20MB | All trains, all stops, all times |
| Route geometry | ~20MB | ~5MB | Track paths as polylines |
| Cell tower DB | ~10MB | ~5MB | All Indian cell tower locations |
| **Total initial download** | **~100MB** | **~25MB** | Acceptable on 2G with patience |

### Data Format Optimization

**Protocol Buffers (protobuf):**
- 3-10x smaller than JSON for structured data
- Binary format — no parsing overhead
- Schema evolution support (add fields without breaking clients)
- Libraries available for JS (protobufjs) and all platforms
- **Recommended for:** Timetable data, station data

**MessagePack:**
- 30-50% smaller than JSON
- Drop-in replacement for JSON serialization
- Simpler than protobuf, no schema needed
- **Good for:** API responses, runtime data

**JSON with compression:**
- Brotli: ~70-80% compression ratio
- Gzip: ~60-70% compression ratio
- **Good for:** API responses, initial data load

### Optimal Data Architecture

```
IndexedDB Schema:
├── trains/
│   ├── key: trainNumber (e.g., "12951")
│   ├── value: { trainName, type, days, routes[] }
│   └── index: byName, byRoute
├── stations/
│   ├── key: stationCode (e.g., "NDLS")
│   ├── value: { name, lat, lng, zone, platforms }
│   └── index: byZone, byLocation (geospatial)
├── liveStatus/
│   ├── key: trainNumber
│   ├── value: { lastUpdate, position, delay, speed }
│   └── index: byLastUpdate (for cleanup)
├── cellTowers/
│   ├── key: towerId
│   └── value: { lat, lng, range }
├── syncQueue/
│   └── pending operations for when online
└── meta/
    └── { lastTimetableUpdate, version, syncStatus }
```

### Storage Persistence
- Use `navigator.storage.persist()` to request persistent storage
- Without persistence, browser may evict data under storage pressure
- Safari 7-day cap on non-persistent storage (doesn't affect installed PWAs)

---

## 4. Low-Bandwidth Optimization

### Data Transfer Minimization

| Technique | Savings | Implementation |
|-----------|---------|----------------|
| Protobuf over JSON | 3-10x | Define .proto schemas |
| Delta updates | 90%+ | Only send changed trains |
| Field pruning | 50%+ | Send only needed fields per request |
| Gzip/Brotli | 60-80% | Server-side compression |
| Binary WebSocket | 30%+ | Replace JSON WS messages |
| Request batching | 40%+ | Batch multiple queries into one |

### 2G/EDGE Performance Profile
- **Bandwidth:** 50-200 kbps
- **Latency:** 300-1000ms per request
- **Practical:** Can transfer ~100KB in 5 seconds
- **Constraint:** Each request has high overhead; minimize request count

### Map Tiles on Low Bandwidth

**Vector tiles (PBF/MBTiles):**
- 10-50KB per tile vs 200-400KB for raster
- Rendered client-side with MapLibre GL JS
- Scale-independent (sharp at any zoom)
- Can be cached per-route

**Offline map strategy:**
1. Download tiles for user's common routes on WiFi
2. Store in Cache API or IndexedDB
3. Serve from cache when offline
4. Progressive enhancement: show simplified line map when no tiles available

**MapLibre GL JS specifics:**
- Uses `addProtocol()` to register custom tile sources
- Can intercept tile requests and serve from IndexedDB
- Vector tile sources: `VectorTileSource` with PBF tiles
- Raster fallback for very old devices

**PMTiles (recommended):**
- Single-file tile archive
- HTTP range requests for partial access
- No tile server needed — serve from any static host
- Excellent for offline: download one file, get all tiles

---

## 5. SMS-Based Train Tracking

### IRCTC SMS System Architecture

**How it works:**
1. User sends SMS to IRCTC short code (e.g., 139) with train number
2. SMS gateway receives and parses the message
3. Gateway queries train status from Indian Railway's FOIS (Fare and Inventory Operational System)
4. Response SMS sent back with current status

**Available queries:**
- `SPACE<Train Number>` → Current running status
- `SPACE<Train Number>SPACE<Station Code>` → Arrival/departure at station
- `PNR<10-digit PNR>` → PNR status

**Data received via SMS:**
- Current location (last reported station)
- Expected arrival time at upcoming stations
- Delay in minutes
- Platform number (sometimes)

### SMS Gateway Integration Architecture

```
User Phone → SMS → SMSC → SMS Gateway → IRCTC API → Response
                                   ↓
                            Message Queue
                                   ↓
                            Parser Service
                                   ↓
                            Response Builder
                                   ↓
                            SMSC → User Phone
```

**For a web app integration:**
- Cannot directly send/receive SMS from a web page
- Could integrate via third-party SMS APIs (Twilio, MSG91)
- Better approach: Use SMS as **fallback notification** channel
  - Web app tracks train normally
  - When offline detected + user has opted in → send SMS alert
  - User replies with keyword to get status

### SMS Limitations
- 160 characters per message (GSM-7 encoding)
- No rich formatting
- Delivery delays (5-30 seconds typical)
- Cost per message (Rs 1-2 per SMS)
- No real-time streaming

---

## 6. Background Sync Patterns

### Service Worker Background Sync

**Basic Sync (one-shot):**
```javascript
// Register sync event
navigator.serviceWorker.ready.then(reg => {
  reg.sync.register('sync-train-data');
});

// Handle in service worker
self.addEventListener('sync', event => {
  if (event.tag === 'sync-train-data') {
    event.waitUntil(syncTrainData());
  }
});
```

**Periodic Background Sync:**
- Allows periodic data updates even when app isn't open
- **Browser support:** Chrome only (with flag), limited on Android
- Interval is browser-controlled (not developer-controlled)
- Minimum interval ~15 minutes on Android

**Limitations:**
- Not supported in all browsers
- Safari: No periodic sync
- Firefox: No periodic sync
- iOS: Limited to push notifications
- Chromium: Requires installed PWA

### Push Notification Architecture

**Flow:**
1. User subscribes to push via `PushManager.subscribe()`
2. Browser sends subscription to your server
3. Server stores subscription (endpoint + keys)
4. When train status changes → server sends web push
5. Push service routes to device
6. Service worker `push` event fires
7. Show notification to user

**Data in push notification (max 4KB):**
```json
{
  "trainNumber": "12951",
  "trainName": "Mumbai Rajdhani",
  "status": "delayed",
  "delay": 45,
  "nextStation": "Vadodara",
  "eta": "14:30"
}
```

**Encryption:** Messages must be encrypted with VAPID keys before sending to push service. Push service cannot read content.

**Best practices for train alerts:**
- Use notification `tag` to group updates for same train
- Set notification `renotify: true` to update existing notification
- Include action buttons: "View Details", "Dismiss"
- Update caches before showing notification (user may tap while offline)

---

## 7. Recommended Architecture for RailGaadi

### Technology Stack

| Layer | Choice | Rationale |
|-------|--------|-----------|
| Framework | Next.js (static export) | PWA support, React ecosystem |
| Offline DB | IndexedDB via `idb` library | 1.19kB, promise-based, typed |
| Service Worker | Workbox (via next-pwa) | Battle-tested caching strategies |
| Map rendering | MapLibre GL JS | Open source, vector tiles, PMTiles |
| Data format | Protocol Buffers | 3-10x smaller than JSON |
| Notifications | Web Push API | Cross-platform push alerts |
| State management | Zustand + IndexedDB persistence | Lightweight, offline-friendly |

### Data Flow Architecture

```
┌─────────────────────────────────────────────────┐
│                    USER DEVICE                   │
│                                                  │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐   │
│  │  React   │◄──►│  Zustand │◄──►│ IndexedDB│   │
│  │   UI     │    │  Store   │    │  (train  │   │
│  └──────────┘    └──────────┘    │  data)   │   │
│       │              │            └──────────┘   │
│       │              │               ▲          │
│       ▼              ▼               │          │
│  ┌──────────────────────────────────┐│          │
│  │         Service Worker           ││          │
│  │  ┌─────────┐  ┌──────────────┐  ││          │
│  │  │  Cache  │  │   Background │──┘│          │
│  │  │  API    │  │     Sync     │   │          │
│  │  └─────────┘  └──────────────┘   │          │
│  └───────────────────────────────────┘          │
│       │                                          │
│       ▼                                          │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐      │
│  │  Cell    │  │   GPS    │  │   SMS    │      │
│  │  Tower   │  │  (if     │  │ (fallback│      │
│  │  API     │  │  avail)  │  │  channel)│      │
│  └──────────┘  └──────────┘  └──────────┘      │
└─────────────────────────────────────────────────┘
                      │
                      │ (when online)
                      ▼
┌─────────────────────────────────────────────────┐
│                 SERVER                           │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐      │
│  │   API    │  │  Push    │  │  Train   │      │
│  │ Gateway  │  │ Service  │  │  Status  │      │
│  │          │  │ (FCM/    │  │ Provider │      │
│  │          │  │  WebPush)│  │          │      │
│  └──────────┘  └──────────┘  └──────────┘      │
└─────────────────────────────────────────────────┘
```

### Initial Data Download Strategy

**Tier 1 — Essential (~5MB):**
- App shell (HTML/CSS/JS)
- Station list with coordinates
- Common routes (top 100 trains by ridership)
- Offline fallback page

**Tier 2 — Full Timetable (~20MB):**
- Complete train schedule for all 13,000+ trains
- All route geometries
- Station platform layouts

**Tier 3 — Map Tiles (varies):**
- Vector tiles for user's state/region
- PMTiles archive for offline map
- Downloaded on WiFi, ~2-5MB for a state

### Offline Sync Protocol

```
1. On WiFi connection:
   a. Check server for timetable version
   b. If newer version available:
      - Download delta (only changed trains)
      - Update IndexedDB
      - Update service worker cache
   c. Download map tiles for recently viewed areas

2. When going offline:
   a. Mark sync timestamp
   b. Queue any user actions (favorites, reports)
   c. Continue serving from local data

3. When coming back online:
   a. Flush sync queue
   b. Check for push notification subscription updates
   c. Incremental data refresh
```

### Storage Budget

| Data Type | Estimated Size | Storage Method |
|-----------|---------------|----------------|
| App shell | 2MB | Cache API (precached) |
| Train timetable | 15-20MB | IndexedDB (protobuf) |
| Station data | 500KB | IndexedDB |
| Cell tower DB | 5MB | IndexedDB |
| Map tiles (1 state) | 2-5MB | Cache API |
| User preferences | 10KB | IndexedDB |
| Sync queue | 100KB | IndexedDB |
| **Total** | **~30-35MB** | **Within PWA limits** |

### Performance Targets

| Metric | Target | Strategy |
|--------|--------|----------|
| First load (online) | <3s | Precache app shell |
| First load (offline) | <1s | Cache-first for shell |
| Train search | <500ms | IndexedDB indexed queries |
| Status update | <1s | Network-first, cache fallback |
| Data refresh | Background | Periodic background sync |
| Storage usage | <50MB | Delta updates, LRU eviction |

---

## Sources

1. [Service Worker Overview - Google Developers](https://developers.google.com/web/fundamentals/primers/service-workers)
2. [Offline Cookbook - web.dev](https://web.dev/articles/offline-cookbook) (Jake Archibald)
3. [Caching Strategies Overview - Workbox](https://developer.chrome.com/docs/workbox/caching-strategies-overview)
4. [IndexedDB Guide - web.dev](https://web.dev/articles/indexeddb)
5. [Storage for the Web - web.dev](https://web.dev/articles/storage-for-the-web)
6. [Push Notifications Overview - web.dev](https://web.dev/articles/push-notifications-overview)
7. [MapLibre GL JS API](https://maplibre.org/maplibre-gl-js/docs/API/)
8. [idb library - npm](https://www.npmjs.com/package/idb)
9. WhereIsMyTrain official site: https://whereismytrain.in
