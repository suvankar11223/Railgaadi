<div align="center">

# 🚄 RailGaadi

### Real-time Indian Railways Intelligence Platform

**Track any train in India — live on interactive maps, with delay analytics,
weather intelligence, terrain insights, and ETA predictions.**

[![Next.js](https://img.shields.io/badge/Next.js_14-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript_5-blue?style=for-the-badge&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-38bdf8?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![MapLibre GL](https://img.shields.io/badge/MapLibre_GL-vectormap-333?style=for-the-badge&logo=maplibre&logoColor=white)](https://maplibre.org)
[![RailRadar API](https://img.shields.io/badge/RailRadar_API-live_data-22c55e?style=for-the-badge)](https://railradar.in)

<br />

<a href="https://railgaadi.vercel.app" target="_blank">
  <img src="public/railway-hero.jpg" alt="RailGaadi — Live Indian Train Tracker" width="800" style="border-radius:16px; box-shadow: 0 20px 60px rgba(0,0,0,0.4);" />
</a>

</div>

---

## What is RailGaadi?

RailGaadi is a **zero-login, real-time train tracking platform** for Indian Railways. It aggregates GPS data from RailRadar, weather from OpenWeather, terrain from OpenTopography, and elevation profiles from Overpass — all on a single interactive vector map with live-updating markers, delay analytics, and ETA predictions.

> Built for the 13 million daily Indian Railways passengers who want to know
> exactly where their train is, when it'll arrive, and what's happening along
> the route.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CLIENT (Next.js 14)                        │
│                                                                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌───────────────────┐  │
│  │  Search   │  │  Live    │  │  Weather  │  │  Terrain &        │  │
│  │  Trie     │→ │  Journey │→ │  Panel    │  │  Analytics        │  │
│  │  (640KB)  │  │  (30s)   │  │  (API)    │  │  (elevation)      │  │
│  └──────────┘  └──────────┘  └──────────┘  └───────────────────┘  │
│        │              │              │              │               │
│  ┌─────┴──────────────┴──────────────┴──────────────┴───────────┐  │
│  │               Zustand State + React Query                     │  │
│  └─────────────────────────┬────────────────────────────────────┘  │
│                            │                                       │
└────────────────────────────┼───────────────────────────────────────┘
                             │
┌────────────────────────────┼───────────────────────────────────────┐
│                     SERVER (Next.js API Routes)                    │
│                            │                                       │
│  ┌─────────────────────────┴────────────────────────────────────┐  │
│  │                 Tiered Data Sources                          │  │
│  │                                                               │  │
│  │  RailRadar API  ──→  NTES API  ──→  Static DB  ──→  Fallback │  │
│  │  (live GPS)       (station)      (5,207 trains)   (schedule) │  │
│  └─────────────────────────┬────────────────────────────────────┘  │
│                            │                                       │
│  ┌─────────────────────────┴────────────────────────────────────┐  │
│  │            Memory Cache  ──→  Upstash Redis                   │  │
│  │            (in-process)       (shared, 24h TTL)               │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  External APIs                                               │  │
│  │  • RailRadar  • OpenWeather  • Overpass  • OpenTopography    │  │
│  └──────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Features

### 🗺️ Live Map Tracking
Real-time train position on **MapLibre GL** vector maps with animated markers,
route glow effects, and per-station markers with delay indicators.

### 📊 Delay Analytics
Historical delay patterns visualized with elevation profiles, speed charts,
and distance breakdowns. Terrain features mapped via OpenStreetMap Overpass API.

### 🌦️ Weather Intelligence
Per-station live weather conditions fetched from OpenWeather API. Forecasts
along the route to plan your journey around weather disruptions.

### 🏔️ Terrain Insights
Elevation profiles and terrain features along the route using OpenTopography
DEM data. See every climb, descent, and flat stretch your train covers.

### 🧠 ETA Prediction
ML-inspired delay prediction that factors in current speed, delay history,
weather conditions, and route characteristics to estimate arrival times.

### 🔔 Push Notifications
Firebase Cloud Messaging integration for real-time alerts on delay updates,
approaching stations, and journey milestones.

### 🔍 Instant Search
Trie-based autocomplete search over **5,207 trains** with sub-millisecond
lookup. No network call — the entire index lives in the browser.

### 📱 Offline-First PWA
Workbox-powered service worker with intelligent caching. Cached train data
is available even when you lose connectivity.

### 🌐 i18n Ready
English and Hindi language support with instant locale switching.

### 🔐 Safety Features
SOS button with one-tap emergency calling, shareable journey links, and
emergency contact management.

### ⚡ Performance Optimized
- **174 KB** First Load JS (home page)
- **181 KB** First Load JS (train page)
- Lazy-loaded map, weather, analytics, and terrain panels
- Tiered caching: memory → Redis → stale fallback
- Client-side search with no server dependency

---

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Framework** | Next.js 14 (App Router) | SSR/SSG, API routes, file-based routing |
| **Language** | TypeScript 5 | End-to-end type safety |
| **Styling** | Tailwind CSS 3 + shadcn/ui | Utility-first CSS with component library |
| **Maps** | MapLibre GL JS | Vector tile maps with custom styling |
| **State** | Zustand + React Query | Client state + server state management |
| **Search** | Trie (custom implementation) | O(k) autocomplete over 5K+ trains |
| **Cache** | Upstash Redis (free tier) | Server-side caching with stale-while-revalidate |
| **Data** | RailRadar + NTES + Static DB | Tiered data sources with graceful degradation |
| **PWA** | @ducanh2912/next-pwa + Workbox | Service worker, offline support, push notifications |
| **Motion** | Framer Motion | Page transitions, scroll animations, micro-interactions |
| **Weather** | OpenWeather API | Per-station weather conditions |
| **Terrain** | OpenTopography + Overpass | Elevation profiles + terrain features |
| **Push** | Firebase Cloud Messaging | Real-time notifications |

---

## Data Pipeline

RailGaadi maintains a local database of **5,207 trains** and **8,989 stations**
seeded from the [datameet/railways](https://github.com/datameet/railways)
dataset (CC0 license). Route geometry covers 11 MB of coordinate data.

```
datameet/railways (CC0)
        │
        ▼
  seed-trains-db.ts  ──→  trains.json (25 MB, 5207 trains)
        │
        ▼
  build-train-index.ts  ──→  train-index.json (640 KB, stripped for client)
        │                  ──→  train-routes.json (11 MB, server-only)
        │
        ▼
  build-station-coords.ts  ──→  stations-coords.json (285 KB, client coords)
```

---

## Project Structure

```
railgaadi/
├── app/                          # Next.js App Router
│   ├── api/                      # Server-side API routes
│   │   ├── analytics/[id]/       # Elevation & terrain analytics
│   │   ├── search/               # Train search (RailRadar → local fallback)
│   │   ├── terrain/              # Overpass terrain features
│   │   ├── train/[id]/           # Live train data (RailRadar → NTES → static)
│   │   └── weather/              # OpenWeather conditions
│   ├── favorites/                # Saved trains (localStorage)
│   ├── share/[id]/               # Public journey sharing
│   └── train/[id]/               # Live train tracking page
├── components/                   # 30+ reusable UI components
│   ├── journey/                  # JourneyCard, Timeline, PredictionCard
│   ├── layout/                   # Navbar, BottomNav, MobileJourneySummary
│   ├── safety/                   # SOSButton, SafetyPanel, EmergencyContacts
│   └── station/                  # StationInfo with facilities
├── features/                     # Feature-specific components
│   ├── maps/                     # MapView (MapLibre GL)
│   ├── weather/                  # WeatherPanel + WeatherCard
│   ├── analytics/                # AnalyticsDashboard + ElevationProfile
│   └── terrain/                  # TerrainPanel + TerrainCard
├── hooks/                        # Custom React hooks
├── lib/                          # Core utilities & data layer
│   ├── client-trains-db.ts       # Lazy-loaded client-side train index
│   ├── client-stations-db.ts     # Lazy-loaded station coordinates
│   ├── trains-db.ts              # Server-side train database
│   ├── railradar.ts              # RailRadar API client
│   ├── ntes.ts                   # NTES API fallback
│   ├── cache.ts                  # Memory + Redis dual cache
│   └── prediction.ts             # ETA prediction engine
├── store/                        # Zustand state stores
├── data/                         # Seeded train/station/route data
└── scripts/                      # Data generation & diagnostics
```

---

## Getting Started

### Prerequisites
- Node.js 18+
- Upstash Redis account (free tier)
- MapTiler API key (free tier)
- OpenWeather API key (free tier)
- RailRadar API key (free tier)

### Setup

```bash
# Clone the repository
git clone https://github.com/your-username/railgaadi.git
cd railgaadi

# Install dependencies
npm install

# Copy environment variables
cp .env.example .env.local
# Fill in API keys in .env.local

# Seed the database
npx tsx scripts/seed-trains-db.ts

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — you should see the
RailGaadi landing page with search, popular trains, and live tracking.

---

## API Routes

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/train/[id]` | GET | Live train data with tiered fallback |
| `/api/train/[id]/detail` | GET | Static train detail with route geometry |
| `/api/search` | GET | Train search via RailRadar → local DB |
| `/api/weather` | GET | Station weather from OpenWeather |
| `/api/terrain` | GET | Terrain features from Overpass API |
| `/api/analytics/[id]` | GET | Elevation profile + analytics |

All routes use **request coalescing** and **tiered caching** (memory → Redis
→ stale fallback) to minimize API calls and stay within free tier limits.

---

## Performance

| Metric | Value |
|--------|-------|
| Home page First Load JS | **174 KB** |
| Train page First Load JS | **181 KB** |
| Client-side search | **O(k)** trie, instant results |
| Train index (client) | **640 KB** fetched lazily |
| Station coords (client) | **285 KB** fetched lazily |
| API response cache TTL | 30s (live) · 5min (stale) · 24h (static) |
| Map tiles | Vector (MapTiler) with raster fallback (CARTO) |

---

## How Data Flows

```
User searches "Rajdhani"
        │
        ▼
┌─ Client ─────────────────────────────────┐
│  useTrainSearch → client-trains-db.ts     │
│  Trie lookup on cached 640KB index        │
│  Returns 15 results in <1ms               │
└────────────────────┬──────────────────────┘
                     │ user clicks train
                     ▼
┌─ Client ─────────────────────────────────┐
│  useStaticTrain → instant static data     │
│  (origin/dest coords, train name)         │
│  Shows skeleton while live loads          │
└────────────────────┬──────────────────────┘
                     │ navigate to /train/[id]
                     ▼
┌─ Server ─────────────────────────────────┐
│  /api/train/[id]                         │
│  1. Check memory cache                   │
│  2. Check Redis cache                    │
│  3. Hit RailRadar API (live GPS)         │
│  4. Fallback: NTES station data          │
│  5. Fallback: schedule-based estimate    │
│  Cache result with tiered TTL            │
└────────────────────┬──────────────────────┘
                     │
                     ▼
┌─ Client ─────────────────────────────────┐
│  MapView renders on MapLibre GL          │
│  Route line + train marker + stations    │
│  Live updates every 30 seconds           │
│  Weather, terrain, analytics on demand   │
└──────────────────────────────────────────┘
```

---

## Environment Variables

```env
# Required
NEXT_PUBLIC_MAPTILER_API_KEY=your_maptiler_key
RAILRADAR_API_KEY=your_railradar_key
OPENWEATHER_API_KEY=your_openweather_key

# Optional (Upstash Redis for shared caching)
UPSTASH_REDIS_REST_URL=your_redis_url
UPSTASH_REDIS_REST_TOKEN=your_redis_token

# Optional (Firebase for push notifications)
NEXT_PUBLIC_FIREBASE_API_KEY=your_firebase_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
```

---

## License

MIT — Built with data from [datameet/railways](https://github.com/datameet/railways) (CC0).

---

<div align="center">

**RailGaadi** — Because every passenger deserves to know exactly
where their train is.

Made for Indian Railways · Powered by open data

</div>
# Railgaadi
