# Tiered Data Loading / Progressive Data Loading Architecture Analysis

## Overview

Tiered data loading is an architectural pattern where data is loaded in multiple stages based on visibility, user interaction, and priority. Instead of loading everything upfront (over-fetching) or loading everything on-demand (under-fetching), apps use a multi-tier strategy: lightweight data first, full data on interaction.

---

## 1. Google Maps

### Architecture Pattern: Spatial Tile Pyramid + Vector Tiles

**Tier 1 — App Start (Lightweight)**
- **Location data**: User's GPS coordinates (lat/lng)
- **Base map**: Low-zoom vector tiles covering the visible viewport
- **Minimal metadata**: City names, major roads, borders
- **Tile format**: Mapbox Vector Tile (MVT) specification — Protocol Buffer binary encoding
- **Tile size**: Typically 10-50KB per tile at low zoom levels
- **Tile grid**: Mercator projection divided into 256x256 pixel tiles using quadtree indexing (zoom levels 0-22)

**Tier 2 — User Interaction (Zoom/Pan)**
- **Higher zoom tiles**: Fetched dynamically as user zooms in
- **Detail layers**: Building footprints, minor roads, POI markers
- **Label density increases**: More text labels appear at higher zoom
- **Traffic overlay**: Fetched separately only when traffic layer is enabled
- **Transit overlay**: On-demand when transit mode selected

**Tier 3 — Search/Action**
- **POI details**: Restaurant hours, reviews, photos — fetched on tap
- **Route data**: Directions computed server-side, streamed to client
- **Street View**: Panoramic imagery loaded on-demand as separate tile pyramid
- **Offline maps**: Pre-downloaded tile regions stored locally (SQLite database)

**Compression Format**
- Vector tiles use Protocol Buffers (protobuf) — binary, ~10-100x smaller than equivalent GeoJSON
- Protocol buffers encode geometry as delta-encoded integers
- Tiles are served gzipped over HTTP

**Caching Strategy**
- **In-memory tile cache**: LRU cache holds recently viewed tiles
- **Disk cache**: SQLite database stores downloaded tiles
- **Offline regions**: User-selected areas stored permanently
- **Cache invalidation**: Tiles have version timestamps; stale tiles re-fetched

**Data Flow**
```
User Location → Fetch viewport tiles (zoom level N)
  → Render vector data client-side
    → User zooms in → Calculate new tile coordinates (zoom N+1)
      → Fetch higher-detail tiles for visible area only
        → Discard tiles outside viewport (LRU eviction)
```

**Key Insight**: Google Maps never loads "all map data." It loads exactly the tiles visible in the current viewport at the current zoom level. The quadtree tile index ensures O(1) lookup for which tiles to fetch.

---

## 2. Amazon

### Architecture Pattern: Index-Detail Split + Virtual Scroll

**Tier 1 — App Start (Index/List View)**
- **Search results**: Paginated list (typically 20-48 items per page)
- **Lightweight product cards**: 
  - Product ID
  - Title (truncated)
  - Price
  - Thumbnail image (50-100KB, WebP format)
  - Star rating (aggregated number)
  - Prime badge (boolean)
  - ASIN (Amazon Standard Identification Number)
- **Payload**: ~2-5KB per product in compact JSON

**Tier 2 — Scroll/Interaction**
- **Infinite scroll**: New pages loaded as user scrolls (lazy pagination)
- **Virtual scrolling**: Only visible DOM nodes rendered (React/Vue virtual lists)
- **Pre-fetching**: Next page fetched when user is 3-5 items from boundary
- **Image lazy loading**: `<img loading="lazy">` or Intersection Observer

**Tier 3 — Product Detail Page (PDP)**
- **Full product data**: Description, specifications, multiple images, videos
- **Reviews**: Paginated, loaded on-demand
- **Q&A section**: Lazy-loaded
- **Related products**: "Frequently bought together" loaded after main content
- **Seller information**: On-demand

**Tier 4 — Action (Add to Cart/Buy)**
- **Inventory check**: Real-time server call
- **Price verification**: Fresh price fetched (prices change frequently)
- **Delivery estimate**: Computed based on user location + inventory location
- **Payment options**: Loaded on checkout initiation

**Compression Format**
- Images: WebP/AVIF with responsive `srcset` (multiple resolutions)
- JSON responses: Minified, gzip-compressed
- Protocol Buffers not used (REST/JSON preferred for flexibility)

**Caching Strategy**
- **Browser cache**: Product images cached aggressively (CDN, long TTL)
- **Service worker**: Offline page shells for previously visited products
- **Session storage**: Search results cached for back-navigation
- **Server-side**: Product data cached in ElastiCache (Redis), invalidated on price/stock changes

**Data Flow**
```
Search Query → API returns paginated product IDs + lightweight fields
  → Client renders virtual list (only visible items in DOM)
    → User scrolls → Fetch next page → Append to list
      → User taps product → Fetch full PDP data
        → Render detail page with lazy-loaded sections
```

**Key Insight**: Amazon separates the "catalog index" (search/browse) from "product detail" completely. The index API returns ~2KB per product; the detail API returns ~50KB+. This 25x difference is the core of their tiered loading.

---

## 3. Netflix

### Architecture Pattern: Row-Based Lazy Loading + Progressive Image Rendering

**Tier 1 — App Start (Browse View)**
- **Homepage structure**: ~30-50 content rows (e.g., "Trending Now", "Because you watched X")
- **Row metadata**: Row title, row ID, algorithm context
- **Visible thumbnails only**: Only first 5-6 items per row loaded initially (above fold)
- **Thumbnail format**: AVIF/WebP, ~15-30KB per image
- **Title metadata**: Just ID + title + maturity rating (no synopsis, no cast)

**Tier 2 — Scroll Interaction**
- **Row horizontal scroll**: New thumbnails loaded as user scrolls right within a row
- **Off-screen rows**: Rows below fold load thumbnails when ~200px from viewport
- **Pre-fetching**: Next 2 rows pre-loaded in background
- **Hover preview**: On mouse hover/tap, load 30-second trailer video (lazy)

**Tier 3 — Title Detail (Modal/Page)**
- **Full metadata**: Synopsis, cast, director, genres, maturity details
- **Multiple artwork**: Hero image, poster, still frames
- **Video preview**: Auto-playing trailer (adaptive bitrate streaming)
- **Related titles**: "More like this" row loaded on-demand
- **Audio/subtitle options**: Loaded on detail view

**Tier 4 — Playback**
- **Manifest file**: DASH/HLS manifest fetched (defines quality levels)
- **Adaptive bitrate chunks**: 2-10 second video segments loaded progressively
- ** DRM keys**: Decryption keys fetched per-session
- **Subtitle files**: WebVTT loaded on-demand

**Compression Format**
- **Images**: AVIF (primary), WebP (fallback), JPEG (legacy) — responsive sizes
- **Video**: H.264/H.265/AV1 codecs, DASH manifest (MPD) or HLS playlist (M3U8)
- **JSON**: Minified, gzip/brotli compressed
- **Thumbnail sprite sheets**: Multiple thumbnails composited into single image (for scrub preview)

**Caching Strategy**
- **Image CDN**: Thumbnails served from Netflix CDN with aggressive caching
- **Video chunks**: CDN edge caching, adaptive to connection speed
- **Metadata**: Client-side cache with TTL (5-10 minutes for "fresh" recommendations)
- **Pre-download**: Mobile app can pre-download content for offline viewing

**Data Flow**
```
App Launch → Fetch homepage layout (row IDs + visible thumbnails)
  → Render rows with placeholder skeletons
    → User scrolls down → Lazy-load off-screen row thumbnails
      → User scrolls right → Lazy-load additional thumbnails in row
        → User taps title → Fetch full metadata + trailer
          → User plays → Fetch DRM keys + video manifest + chunks
```

**Key Insight**: Netflix's "skeleton loading" pattern is critical. They render the entire row structure immediately (titles, layout) with gray placeholder rectangles, then fill in images progressively. This gives instant perceived performance while images load.

---

## 4. Uber/Lyft

### Architecture Pattern: Map Tiles + Dynamic POI Clustering

**Tier 1 — App Start (Map View)**
- **User location**: GPS coordinates
- **Map tiles**: Vector tiles at city-level zoom (similar to Google Maps)
- **Vehicle availability**: Count of nearby drivers (not individual positions)
- **Heat map overlay**: Aggregate density of drivers in area
- **No POIs loaded**: Restaurants/businesses hidden at this zoom level

**Tier 2 — Map Interaction (Zoom/Pan)**
- **Higher zoom tiles**: More detailed streets, building outlines
- **Driver positions**: Real-time GPS updates via WebSocket (~2-5 second interval)
- **POI clustering**: At medium zoom, POIs grouped into cluster markers (e.g., "12 restaurants here")
- **Cluster click**: Zooms in and disaggregates cluster into individual pins

**Tier 3 — Search/POI Detail**
- **Restaurant/business search**: Bounding-box query returns POIs in viewport
- **POI data**: Name, category, rating, distance, delivery time estimate
- **Thumbnail images**: Lazy-loaded per POI
- **Menu/offerings**: On-demand when POI tapped

**Tier 4 — Booking/Action**
- **Full restaurant details**: Menu, reviews, photos, delivery fees
- **Route calculation**: Server computes ETA for available drivers
- **Price estimation**: Surge pricing computed in real-time
- **Payment processing**: On booking confirmation

**Compression Format**
- **Map tiles**: Vector tiles (protobuf), gzipped
- **Driver positions**: Compact binary protocol (lat/lng delta-encoded)
- **POI data**: JSON with aggressive field minimization
- **Images**: WebP thumbnails, lazy-loaded

**Caching Strategy**
- **Map tiles**: LRU memory cache + disk cache (same as Google Maps)
- **Driver positions**: Never cached (real-time, always fresh)
- **POI data**: Short TTL cache (30-60 seconds) — restaurants open/close
- **User preferences**: Cached locally (saved addresses, payment methods)

**Data Flow**
```
App Open → Get GPS location → Fetch viewport map tiles
  → Fetch driver count per region (aggregate, not individual)
    → User zooms in → Fetch higher-zoom tiles
      → Calculate visible area → Fetch POIs in bounding box
        → Cluster POIs by proximity → Render cluster markers
          → User taps cluster → Zoom in, disaggregate
            → User taps POI → Fetch full restaurant details
```

**Key Insight**: Uber's POI clustering is a spatial tiered loading pattern. Instead of loading 500 restaurant pins in a dense area (expensive to render + fetch), they load cluster counts. Only when the user zooms/taps do individual POIs load.

---

## 5. General Patterns & Principles

### Pattern 1: Index-Detail Separation
```
Index:  ID + name + thumbnail + price  (~1-5KB)
Detail: Full description + images + reviews + specs  (~50-500KB)
```
Used by: Amazon, Netflix, Uber, all e-commerce, all content apps

### Pattern 2: Spatial Tiling (Quadtree)
```
Zoom 0:  1 tile (whole world)
Zoom 10: 1,048,576 tiles
Zoom 22: 10^13 tiles (one tile = ~1m x 1m)
```
Load only tiles in viewport. Used by: Google Maps, Uber, Apple Maps, all map apps

### Pattern 3: Virtual Scrolling
```
Total items: 100,000
DOM nodes:   20-50 (visible + buffer)
```
Used by: Amazon (product lists), Netflix (title rows), Twitter (timeline), YouTube (search results)

### Pattern 4: Skeleton Loading → Progressive Fill
```
Step 1: Show layout structure (gray placeholders)
Step 2: Fill text content
Step 3: Fill images (lowest quality → highest quality)
```
Used by: Facebook, Instagram, Netflix, all modern SPAs

### Pattern 5: Pre-fetching / Speculative Loading
```
Visible items: Load immediately
Next page:     Prefetch when 80% scrolled
Next action:   Prefetch based on user behavior prediction
```
Used by: Amazon (next page), Google (next search), Netflix (next episode)

### Pattern 6: Adaptive Quality
```
Slow connection:  Low-res images, fewer pre-fetches
Fast connection:  High-res images, aggressive pre-fetching
Offline:          Cached content only, graceful degradation
```
Used by: Netflix (adaptive bitrate), Google Maps (offline tiles), all PWAs

---

## Compression Format Comparison

| Company | Image Format | Data Format | Transport |
|---------|-------------|-------------|-----------|
| Google Maps | N/A (vector) | Protocol Buffers (MVT) | gzip |
| Amazon | WebP/AVIF | JSON | gzip/brotli |
| Netflix | AVIF/WebP | JSON + DASH/HLS | gzip + chunked streaming |
| Uber | WebP | JSON + protobuf (driver GPS) | gzip + WebSocket |

---

## Cache Architecture Comparison

| Company | Memory Cache | Disk Cache | CDN | Real-time |
|---------|-------------|------------|-----|-----------|
| Google Maps | Tile LRU | SQLite tile DB | Tile CDN | Traffic data |
| Amazon | Session | Service Worker | Image CDN | Price/stock |
| Netflix | Metadata | Offline downloads | Video CDN | Playback |
| Uber | Map tiles | Map tiles | POI images | Driver GPS |

---

## Key Architectural Insights

1. **Never load all data at once** — Every successful app loads ~1-5% of total data at startup
2. **The index is the contract** — A lightweight index defines what's possible; detail is earned through interaction
3. **Spatial data uses tiling** — Maps, POIs, satellite imagery all use quadtree tile pyramids
4. **List data uses virtualization** — Only render what's visible; recycle DOM nodes
5. **Images are the bottleneck** — Progressive image loading (low→high quality) dramatically improves perceived performance
6. **Cache invalidation is domain-specific** — Real-time data (driver positions) = no cache; product prices = short TTL; map tiles = long TTL
7. **Pre-fetching beats on-demand** — Predict what user will need next and fetch it during idle time
8. **Skeleton screens > spinners** — Showing layout structure immediately feels faster than showing nothing

---

*Research compiled from: Mapbox Vector Tile Specification, MDN Lazy Loading docs, TanStack Virtual documentation, and established industry architecture patterns.*
